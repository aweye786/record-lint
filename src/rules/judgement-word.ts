import type { Sentence } from '../text/document.js';
import { JUDGEMENT_WORDS, type JudgementEntry } from './judgement-words.js';
import { isNegated } from './negation.js';
import { findPhrases, indexPhrases, spanOf, words, type Phrase } from './phrases.js';
import { pupilReferenceLength } from './subjects.js';
import type { Finding, Rule } from './types.js';

interface Entry {
  readonly kind: JudgementEntry['kind'] | 'custom';
  readonly suggestion: string;
  readonly literalBefore?: readonly string[];
  readonly literalNear?: readonly string[];
  readonly literalAfter?: readonly string[];
  readonly literalEarlier?: readonly string[];
  readonly followsObject?: boolean;
}

const BUILT_IN: readonly Phrase<Entry>[] = JUDGEMENT_WORDS.flatMap((entry) =>
  entry.forms.map((form) => ({ words: words(form), value: entry })),
);
const BUILT_IN_INDEX = indexPhrases(BUILT_IN);

const EXPLANATION: Record<Entry['kind'], string> = {
  character: 'describes character, not an action',
  motive: 'guesses at a motive',
  loaded: 'colours the action instead of describing it',
  custom: 'is on your list of words to avoid',
};

const setOf = (list: string): ReadonlySet<string> => new Set(list.split(' '));

/** How far back or forward to look for context. A bound, so that long sentences stay cheap. */
const REACH = 14;
const NEAR = 3;

const normAt = (sentence: Sentence, at: number): string => sentence[at]?.norm ?? '';

/** Whether nothing but a space or hyphen comes between the token at `at` and the one before. */
function isJoined(sentence: Sentence, at: number): boolean {
  const token = sentence[at];
  return token !== undefined && token.joiner !== 'punctuation';
}

const HELPERS = setOf('was were is are has have had been being got just really still then also again');

function isLiteral(sentence: Sentence, first: number, last: number, entry: Entry): boolean {
  const { literalBefore = [], literalNear = [], literalAfter = [], literalEarlier = [] } = entry;
  if (isJoined(sentence, last + 1) && literalBefore.includes(normAt(sentence, last + 1))) return true;

  for (let at = last + 1; at <= last + NEAR && isJoined(sentence, at); at += 1) {
    if (literalNear.includes(normAt(sentence, at))) return true;
  }
  if (literalAfter.length > 0) {
    for (let at = first - 1; at >= Math.max(0, first - NEAR) && isJoined(sentence, at + 1); at -= 1) {
      if (literalAfter.includes(normAt(sentence, at))) return true;
      if (!HELPERS.has(normAt(sentence, at))) break;
    }
  }
  if (literalEarlier.length === 0) return false;
  const earlier = sentence.slice(Math.max(0, first - REACH), first).map((token) => token.norm);
  return literalEarlier.some((phrase) => ` ${earlier.join(' ')} `.includes(` ${phrase} `));
}

const TOPIC_NOUNS = setOf(
  'policy policies assembly lesson workshop book story poster leaflet unit training ' +
    'talk session time display rule rules',
);
const FILED = setOf('logged recorded coded categorised listed filed');
const TOPIC_FILLERS = setOf('physical verbal violent aggressive managing the and');
const BEHAVIOUR = setOf('behaviour behaviours behavior');

/** The word names a subject or a category: "the policy on aggression", "logged as defiance". */
function isTopic(sentence: Sentence, first: number, last: number): boolean {
  let after = last + 1;
  if (isJoined(sentence, after) && BEHAVIOUR.has(normAt(sentence, after))) after += 1;
  if (isJoined(sentence, after) && TOPIC_NOUNS.has(normAt(sentence, after))) return true;

  // A count from a behaviour log: "1x defiance".
  if (isJoined(sentence, first) && /^\d+x$/u.test(normAt(sentence, first - 1))) return true;

  let at = first - 1;
  while (at > first - NEAR && isJoined(sentence, at + 1) && TOPIC_FILLERS.has(normAt(sentence, at))) at -= 1;
  if (!isJoined(sentence, at + 1)) return false;
  const link = normAt(sentence, at);
  if (link === 'on' || link === 'about') return TOPIC_NOUNS.has(normAt(sentence, at - 1));
  if (link === 'of') return normAt(sentence, at - 1) === 'risk';
  if (link !== 'as' && link !== 'under') return false;
  // "Logged on the system as defiance".
  return sentence.slice(Math.max(0, at - 5), at).some(({ norm }) => FILED.has(norm));
}

/** These need a new subject after them: "said he was rude", but not "said it rudely". */
export const SAYING = setOf(
  'said says saying stated states claimed claims reported reports explained explains alleged alleges ' +
    'confirmed confirms agreed agrees disclosed discloses whispered whispers wrote writes texted typed signed ' +
    'replied sobbed mumbled shouted indicated revealed shared',
);
const FEELING = setOf('felt feels thought thinks');
/** The same, but with a listener first: "told me he was rude", but not "told him rudely". */
export const TELLING = setOf('told tells telling informed reminded warned asked asks');
/** Whatever follows these is somebody's account or a question, with or without a subject. */
const HEDGING = setOf(
  'whether if denied denies denying admitted admits accused accuses accusing apologised apologises apologized ' +
    'apologising complained complains',
);
const CLAUSE_ENDS = setOf('and but then when while after before until which who');
const LISTENERS = setOf('me us him her them staff');
const POINTERS = setOf('it that this');
const DETERMINERS = setOf('the his her their my');
const COPULAS = setOf("was were is are wasn't isn't had");

const ANSWERS = setOf('no yes ok okay sorry');
const PEOPLE = setOf(
  'i we there everyone everybody someone somebody nobody people dad daddy mum mummy mom nan grandad ' +
    'stepdad stepmum brother sister uncle aunt auntie cousin parents staff',
);
const OPINION_HOLDERS = setOf('i we staff');

/** Number of tokens at `at` that could be who or what a new clause is about. */
function subjectLength(sentence: Sentence, at: number): number {
  const word = normAt(sentence, at);
  if (ANSWERS.has(word)) return 0;
  if (POINTERS.has(word)) return COPULAS.has(normAt(sentence, at + 1)) ? 1 : 0;
  if (PEOPLE.has(word)) return 1;
  const pupil = pupilReferenceLength(sentence, at);
  if (pupil > 0) return pupil;
  if (DETERMINERS.has(word) || (word.endsWith("'s") && word !== "it's")) return 2;
  return /^\p{Lu}/u.test(sentence[at]?.raw ?? '') ? 1 : 0;
}

/** "Deliberately burned", but not "deliberately false". */
function isAdverbBeforeVerb(sentence: Sentence, at: number): boolean {
  return (
    normAt(sentence, at).endsWith('ly') &&
    isJoined(sentence, at + 1) &&
    /(?:ed|hurt|hit|cut|broke|threw|bit|left|put|shut|burnt|did|made|took|got|let|pushes|hits|hurts)$/u.test(
      normAt(sentence, at + 1),
    )
  );
}

/** Whether a clause with its own subject starts between a verb of saying and the match. */
function hasNewSubject(sentence: Sentence, verb: number, first: number): boolean {
  let at = verb + 1;
  if (TELLING.has(normAt(sentence, verb))) {
    const listener = LISTENERS.has(normAt(sentence, at)) ? 1 : subjectLength(sentence, at);
    // "Told his behaviour was rude" names no listener.
    if (!COPULAS.has(normAt(sentence, at + listener))) at += listener;
    // "Told to leave for being rude" and "told off because he was rude" are the writer's words.
    // "Told me he had to hide because the man was vile" is a child's account, so there it ends at the subject.
    const end = tellerIsPupil(sentence, verb) ? at + 1 : first;
    if (sentence.slice(verb + 1, end).some(({ norm }) => ['to', 'off', 'for'].includes(norm))) return false;
  }
  for (; at < first; at += 1) {
    // "Explained that hitting is unacceptable", but not "said that in a rude way".
    if (
      normAt(sentence, at) === 'that' &&
      sentence.slice(at + 1, first).some(({ norm }) => COPULAS.has(norm))
    ) {
      return true;
    }
    const length = subjectLength(sentence, at);
    // "Said sorry to Pupil B": somebody spoken to, not a new subject.
    if (['to', 'at'].includes(normAt(sentence, at - 1))) continue;
    if (length > 0 && at + length < first) return true;
    // "Said dad deliberately burned him": the adverb comes straight after the subject.
    if (length > 0 && at + length === first && isAdverbBeforeVerb(sentence, first)) return true;
  }
  return false;
}

/** Whether a pupil is named, not just called "he", as the subject of a clause after the verb at `verb`. */
function namesPupil(sentence: Sentence, verb: number, end: number): boolean {
  let at = verb + 1;
  if (LISTENERS.has(normAt(sentence, at))) at += 1;
  if (normAt(sentence, at) === 'that') at += 1;
  if (at >= end) return false;
  const length = pupilReferenceLength(sentence, at);
  return at + length < end && (length === 2 || (length === 1 && /^\p{Lu}{2}/u.test(sentence[at]?.raw ?? '')));
}

function tellerIsPupil(sentence: Sentence, verb: number): boolean {
  return [1, 2].some((length) => verb >= length && pupilReferenceLength(sentence, verb - length) === length);
}

function isToldToStop(sentence: Sentence, verb: number, first: number): boolean {
  return sentence
    .slice(verb + 1, first)
    .some(({ norm }, index, rest) => norm === 'to' && rest[index + 1]?.norm === 'stop');
}

/**
 * The word is part of what somebody else said, reported without quotation marks: "he said it was
 * deliberate", "asked whether it was deliberate". Rewording it would change what was said.
 */
function isReported(sentence: Sentence, first: number, followsObject = false): boolean {
  /** Where an "and" that may join two reported actions was passed. */
  let joinedAt = -1;
  // "According to Pupil B, he did it on purpose."
  if (
    normAt(sentence, 0) === 'according' &&
    first < REACH &&
    !sentence.slice(0, first).some(({ norm }) => CLAUSE_ENDS.has(norm))
  ) {
    return true;
  }
  for (let at = first - 1; at >= Math.max(0, first - REACH) && isJoined(sentence, at + 1); at -= 1) {
    const word = normAt(sentence, at);
    if (word === 'and' && followsObject && joinedAt === -1 && subjectLength(sentence, at + 1) === 0) {
      joinedAt = at;
      continue;
    }
    if (CLAUSE_ENDS.has(word)) return false;
    // "Said no so stormed out" ends the speech. "Said he was so rude" does not.
    if ((word === 'so' || word === 'as') && at < first - 1) return false;
    if (joinedAt !== -1) {
      // "He said Pupil B came over and pushed him on purpose": Pupil B did both. In "he said he was
      // going and deliberately pushed him", the second half may be the writer's, so it is checked.
      if (SAYING.has(word) || TELLING.has(word)) return namesPupil(sentence, at, joinedAt);
      continue;
    }
    // "If challenged he gets rude" is a claim. "Asked if he was rude" is not.
    if (word === 'if' && subjectLength(sentence, at + 1) === 0) continue;
    if (HEDGING.has(word)) return normAt(sentence, at - 1) !== 'as';
    if (word === 'sorry' && normAt(sentence, at + 1) === 'for') return true;
    // "Pupil B told him to stop being rude".
    if (TELLING.has(word) && tellerIsPupil(sentence, at) && isToldToStop(sentence, at, first)) return true;
    // "I felt he was rude" is still the writer's opinion.
    const feeling = FEELING.has(word) && !OPINION_HOLDERS.has(normAt(sentence, at - 1));
    if ((SAYING.has(word) || TELLING.has(word) || feeling) && hasNewSubject(sentence, at, first)) return true;
  }
  return false;
}

export const FAMILY = setOf(
  'dad daddy mum mummy mom nan nanny grandad grandma stepdad stepmum brother sister uncle aunt auntie cousin ' +
    'parents carer foster father mother stepfather stepmother stepbrother stepsister gran granny grandpa ' +
    'grandfather grandmother boyfriend girlfriend partner',
);
/** "Talked about his uncle", "described her stepmum as cruel", "his account was". */
export const TALKING = setOf('talked talks talking described describes spoke account');
const WRITERS = setOf('i we');
const BECOMING = setOf('gets get got');
const ADVERBS = setOf('so very really always often sometimes also just quite');
/** "And stormed out" is something the writer saw, not more of the account. */
const VERB_ENDING = /(?:ed|out|off|up|it|ing)$/u;

/** Where the clause holding the match starts: after a comma, or a word such as "and". */
function clauseStart(sentence: Sentence, first: number): number {
  const furthest = Math.max(0, first - 2 * REACH);
  let start = first;
  while (start > furthest && isJoined(sentence, start) && !CLAUSE_ENDS.has(normAt(sentence, start - 1))) {
    start -= 1;
  }
  return start;
}

/** Whether "and that he", "and he" or a bare adjective follows the joining word, and not a comma. */
function startsAfresh(sentence: Sentence, first: number): boolean {
  const start = clauseStart(sentence, first);
  if (!isJoined(sentence, start)) return false;
  return start === first || normAt(sentence, start) === 'that' || subjectLength(sentence, start) > 0;
}

/** Whether the words between a joining "and" or comma and the match carry the account on. */
function carriesOn(sentence: Sentence, first: number, last: number): boolean {
  const start = clauseStart(sentence, first);
  const between = sentence.slice(start, first).map(({ norm }) => norm);
  // "And that he hurt her on purpose" is still the account. "And he stormed out" may not be.
  if (between[0] === 'that') return true;
  if (subjectLength(sentence, start) > 0 && start < first && !VERB_ENDING.test(normAt(sentence, last))) {
    return true;
  }
  if (between.some((word) => COPULAS.has(word) || BECOMING.has(word))) return true;
  return between.every((word) => ADVERBS.has(word)) && !VERB_ENDING.test(normAt(sentence, last));
}

/**
 * "Told me that his uncle was violent and horrible to him": what a child says about their family is
 * the last thing to reword, so the account runs on past "and" and commas.
 */
function isFamilyAccount(sentence: Sentence, first: number, last: number): boolean {
  // "Said he felt sad, and that his dad is horrible": the family member comes later in the account.
  const clause = clauseStart(sentence, first);
  const familyInClause = sentence.slice(clause, first).some(({ norm }) => FAMILY.has(norm));
  for (let verb = first - 1; verb >= Math.max(0, first - 2 * REACH); verb -= 1) {
    const word = normAt(sentence, verb);
    if (TALKING.has(word) && !WRITERS.has(normAt(sentence, verb - 1))) {
      if (sentence.slice(verb + 1, last + 3).some(({ norm }) => FAMILY.has(norm))) return true;
    }
    if (!SAYING.has(word) && !TELLING.has(word)) continue;
    let at = verb + 1;
    if (TELLING.has(word)) {
      at += LISTENERS.has(normAt(sentence, at)) ? 1 : subjectLength(sentence, at);
    }
    if (normAt(sentence, at) === 'that') at += 1;
    if (DETERMINERS.has(normAt(sentence, at))) at += 1;
    // "Her mum's boyfriend", "her older brother".
    const named = sentence.slice(at, Math.min(at + 2, first)).some(({ norm }) => FAMILY.has(norm));
    if (named || familyInClause) return carriesOn(sentence, first, last);
    // "She told me she was scared and he was violent": a pupil's account, though not of family.
    if (
      tellerIsPupil(sentence, verb) &&
      hasNewSubject(sentence, verb, first) &&
      startsAfresh(sentence, first)
    ) {
      return carriesOn(sentence, first, last);
    }
  }
  return false;
}

const LABELS = ['in my opinion', 'in my professional opinion', 'in my view'];

/** An opinion the writer has labelled as one is allowed. */
function isLabelledOpinion(sentence: Sentence, first: number): boolean {
  const earlier = sentence.slice(Math.max(0, first - REACH), first).map(({ norm }) => norm);
  return LABELS.some((label) => ` ${earlier.join(' ')} `.includes(` ${label} `));
}

const CALLING = setOf('called calls calling');
const NAMES = setOf('name names word words');

/** "Called Pupil B lazy" reports a word that was used. "Called Pupil B nasty names" does not. */
function isNameCalled(sentence: Sentence, first: number, last: number): boolean {
  if (NAMES.has(normAt(sentence, last + 1))) return false;
  let at = first - 1;
  if (['a', 'an', 'so', 'really'].includes(normAt(sentence, at))) at -= 1;
  for (let length = 0; length <= 2; length += 1) {
    const verb = at - length;
    if (!isJoined(sentence, verb + 1)) return false;
    if (!CALLING.has(normAt(sentence, verb))) continue;
    return (
      length === 0 || LISTENERS.has(normAt(sentence, at)) || subjectLength(sentence, verb + 1) === length
    );
  }
  return false;
}

export const judgementWord: Rule = {
  id: 'judgement-word',
  defaultSetting: 'error',
  summary: 'Labels and motives instead of observed actions',
  check(document, { extraWords }) {
    const index =
      extraWords.length === 0
        ? BUILT_IN_INDEX
        : indexPhrases<Entry>([
            ...extraWords.map(({ phrase, suggestion }) => ({
              words: words(phrase),
              value: { kind: 'custom' as const, suggestion },
            })),
            ...BUILT_IN,
          ]);

    const findings: Finding[] = [];
    for (const sentence of document.sentences) {
      for (const { first, last, value } of findPhrases(sentence, index)) {
        if (
          isLiteral(sentence, first, last, value) ||
          isTopic(sentence, first, last) ||
          isNegated(sentence, first, value.followsObject) ||
          isReported(sentence, first, value.followsObject) ||
          isFamilyAccount(sentence, first, last) ||
          isLabelledOpinion(sentence, first) ||
          isNameCalled(sentence, first, last)
        ) {
          continue;
        }
        const span = spanOf(sentence, first, last);
        const found = sentence
          .slice(first, last + 1)
          .map((token) => token.raw)
          .join(' ');
        findings.push({
          ...span,
          message: `"${found}" ${EXPLANATION[value.kind]}.`,
          suggestion: value.suggestion,
        });
      }
    }
    return findings;
  },
};
