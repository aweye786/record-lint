import type { Sentence, Token } from '../text/document.js';
import { findPhrases, indexPhrases, spanOf, words } from './phrases.js';
import {
  adultPronouns,
  isAdultReference,
  isInstruction,
  isPronoun,
  modifiesAdult,
  pupilReferenceLength,
  reportedFrom,
  sentencesWithInitials,
} from './subjects.js';
import type { Finding, Rule } from './types.js';

const set = (list: string): ReadonlySet<string> => new Set(list.split(' '));

export const EMOTIONS: readonly string[] = (
  'angry upset frustrated anxious jealous bored annoyed furious scared frightened worried embarrassed ' +
  'irritated agitated stressed overwhelmed cross enraged livid fuming seething unhappy sad disappointed ' +
  'nervous terrified petrified humiliated ashamed miserable gutted devastated resentful bitter offended insulted ' +
  'irate peeved narked miffed lonely homesick heartbroken disgusted mortified remorseful insecure'
).split(' ');
const EMOTION_SET = new Set(EMOTIONS);

/** Words that can link a pupil to a feeling: "was", "had become", "started to get". */
const COPULAS = set(
  'was were is are got gets became becomes felt feels been being become becoming get getting feel feeling',
);
/** "Has been anxious lately" is background, so "has" is left out. */
const AUXILIARIES = set('had started starts starting began to');
/** "Had really started to get": a bound, so that long runs cannot cost quadratic time. */
const CHAIN_REACH = 8;

/**
 * "Visibly" and "appeared" are left out on purpose: they say how the pupil looked.
 */
const ADVERBS = set(
  'clearly obviously evidently just really then also so very definitely now still quite extremely ' +
    'deliberately increasingly more only too secretly genuinely actually desperately simply always still',
);

const PROVOCATIONS = [
  ...['wind', 'annoy', 'provoke', 'upset', 'hurt', 'intimidate', 'embarrass', 'distract', 'impress'],
  ...['get attention', 'get a reaction', 'get a rise', 'show off', 'cause trouble', 'start trouble'],
  ...['cause a fight', 'start a fight'],
];

/** Being corrected, or losing: "didn't like being told no". Noise or touch may be a need, so they are left out. */
const SETBACKS = [
  ...['told', 'asked', 'corrected', 'challenged', 'wrong', 'ignored', 'moved', 'beaten', 'questioned'].map(
    (what) => `being ${what}`,
  ),
  ...['losing', 'having to', 'the fact', 'that i', 'that he', 'that she', 'that they', 'it when', 'the idea'],
];
/** What a pupil is said to have enjoyed: "enjoyed upsetting the others", but not "enjoyed his lunch". */
const UNKINDNESS = (
  'upsetting annoying winding hurting causing scaring intimidating humiliating teasing provoking bullying pushing ' +
  'getting making seeing watching disrupting arguing bossing'
).split(' ');
const NOT = ["didn't", 'didnt', 'did not', "doesn't", 'doesnt', 'does not', "don't", 'dont', 'do not'];
const CANNOT = ["couldn't", 'couldnt', 'could not', "can't", 'cant', 'cannot'];
const pairs = (first: readonly string[], second: readonly string[]): string[] =>
  first.flatMap((start) => second.map((end) => `${start} ${end}`));

/** Claims that follow the pupil directly. */
const STATES: readonly string[] = [
  ...['wanted', 'wants', 'intended', 'intends', 'meant to', 'means to', 'thought', 'thinks'],
  ...pairs(NOT, [
    'really want',
    'even want',
    'really care',
    'even care',
    'want',
    'care',
    'think',
    ...SETBACKS.map((what) => `like ${what}`),
  ]),
  ...pairs(
    CANNOT,
    pairs(
      ['handle', 'cope with', 'stand', 'bear', 'accept', 'take', 'deal with'],
      [...SETBACKS, 'no for an answer'],
    ),
  ),
  ...pairs(['enjoyed', 'enjoys', 'loved', 'loves', 'likes', 'liked'], UNKINDNESS),
  ...pairs(['finds it', 'found it'], ['funny', 'hilarious', 'amusing', 'fun to']),
  ...['resented', 'resents', 'regretted', 'regrets', 'hoped to', 'hoped that', 'despises', 'despised'],
  ...pairs(
    ['felt', 'feels'],
    ['sorry for himself', 'sorry for herself', 'sorry for themselves', 'hard done by'],
  ),
  ...pairs(
    ['felt', 'feels'],
    pairs(
      ['he', 'she', 'they'],
      ['had been', 'was being', 'were being', 'should have', 'should be', 'deserved'],
    ),
  ),
  ...pairs(['feels'], ['that', 'like', 'threatened', 'guilty', 'left out', 'picked on']),
  ...pairs(
    ['expected', 'expects'],
    ['everyone', 'everybody', 'everything', 'people', 'others', 'special', 'me to', 'staff to'],
  ),
  ...['misses his mum', 'misses her mum', 'misses his dad', 'misses her dad'],
  // "Knew the answer" can be observed. "Knew it was wrong" cannot.
  ...['knew', 'knows'].flatMap((verb) =>
    [
      ...[
        'that',
        'he',
        'she',
        'they',
        'i',
        'we',
        'it was',
        'it is',
        "it's",
        'it would',
        'this was',
        'better',
        'fine well',
        'damn well',
        'very well',
        'perfectly well',
        'the consequences',
      ],
      ...['exactly', 'full well', 'what he', 'what she', 'what they', 'the rule', 'the rules'],
    ].map((object) => `${verb} ${object}`),
  ),
  ...['felt that', 'felt like', 'felt threatened', 'felt guilty', 'felt left out', 'felt picked on'],
  ...['hated', 'hates', "couldn't be bothered", 'couldnt be bothered', 'could not be bothered'],
  ...["couldn't care less", 'could not care less', 'had it in for', 'has it in for'],
  ...["wasn't happy", 'wasnt happy', 'was not happy', "weren't happy", 'werent happy', 'were not happy'],
  ...["wasn't bothered", 'wasnt bothered', 'was not bothered', 'did it for attention'],
  ...['tried to', 'tries to'].flatMap((attempt) => PROVOCATIONS.map((verb) => `${attempt} ${verb}`)),
];
/** Claims that need "was", "is" and so on before them. */
const CONTINUATIONS: readonly string[] = [
  ...[
    'in a mood',
    'in a bad mood',
    'in a foul mood',
    'fed up',
    'doing it for attention',
    'doing this for attention',
  ],
  ...['attention', 'a reaction', 'a fight', 'trouble'].map((aim) => `looking for ${aim}`),
  ...PROVOCATIONS.map((verb) => `trying to ${verb}`),
  ...['desperate', 'itching', 'dying', 'hoping', 'plotting', 'planning'].map((state) => `${state} to`),
  ...[
    'hoping for',
    'hoping i',
    'hoping that',
    'hoping we',
    'hoping he',
    'hoping she',
    'hoping they',
    'hoping someone',
  ],
  ...pairs(
    ['pleased with', 'proud of', 'delighted with', 'feeling sorry for', 'embarrassed for'],
    ['himself', 'herself', 'themselves'],
  ),
  ...pairs(['missing'], ['his mum', 'her mum', 'their mum', 'his dad', 'her dad', 'their dad']),
];
/** Motives given after the action: "threw the chair out of frustration". */
const MOTIVES: readonly string[] = [
  ...['frustration', 'anger', 'spite', 'jealousy', 'boredom', 'rage'].map((motive) => `out of ${motive}`),
  ...['frustration', 'anger', 'rage'].map((motive) => `in ${motive}`),
];

const index = (phrases: readonly string[]) =>
  indexPhrases<null>(phrases.map((phrase) => ({ words: words(phrase), value: null })));
const STATE_INDEX = index(STATES);
const CONTINUATION_INDEX = index(CONTINUATIONS);
const MOTIVE_INDEX = index(MOTIVES);

/** "he's angry", "hes angry": the copula is inside the subject token. */
const CONTRACTED_COPULA = /'(?:s|re)$|^(?:hes|shes|theyre)$/;

/** Words that, just before the subject, show the writer is reporting or hedging. */
const GUARDS = set(
  'said says say told tells stated explained reported shouted replied asked if whether think thinks ' +
    'believe seemed seems appeared appears looked looks maybe perhaps possibly thought felt feel guess ' +
    'assume assumed suspect suspected imagine heard wondered like unsure unclear sign signs case unless ' +
    'view opinion impression concerned show shows showed showing',
);
/** Straight before the subject, these ask or refer to a reason: "asked why he was upset". */
const QUESTION_WORDS = set('what why how who');
const GUARD_REACH = 3;
/** The writer's own next step ends a guard's reach: "I said no and she got upset". */
const NEW_CLAUSE = set('and but so');

/** Index of the first token from `from` on that is not an adverb. */
function skipAdverbs(sentence: Sentence, from: number): number {
  let index = from;
  while (index < from + CHAIN_REACH && ADVERBS.has(sentence[index]?.norm ?? '')) index += 1;
  return index;
}

function isGuarded(sentence: Sentence, subject: number): boolean {
  const before = sentence[subject - 1]?.norm ?? '';
  if (QUESTION_WORDS.has(before)) return true;
  // "A card for when he is anxious" is a plan and not this incident.
  if (/^when(?:ever)?$/.test(before)) {
    const present = /^(?:is|are|gets|get|feels|feel|becomes|become|wants|want)$/;
    if (present.test(sentence[subject + 1]?.norm ?? '')) return true;
  }
  for (let index = subject - 1; index >= Math.max(0, subject - GUARD_REACH); index -= 1) {
    // A comma ends the guard's reach: "When asked, he was angry" is still a claim.
    if ((sentence[index + 1] as Token).joiner === 'punctuation') return false;
    const word = (sentence[index] as Token).norm;
    if (NEW_CLAUSE.has(word)) return false;
    if (GUARDS.has(word) && !isInstruction(sentence, index)) return true;
    if (word === 'though' && sentence[index - 1]?.norm === 'as') return true;
  }
  return false;
}

interface Phrases {
  readonly states: ReadonlyMap<number, number>;
  readonly continuations: ReadonlyMap<number, number>;
  readonly motives: ReadonlyMap<number, number>;
}

function phrasesIn(sentence: Sentence): Phrases {
  const find = (phrases: typeof STATE_INDEX): ReadonlyMap<number, number> =>
    new Map(findPhrases(sentence, phrases).map(({ first, last }) => [first, last]));
  return {
    states: find(STATE_INDEX),
    continuations: find(CONTINUATION_INDEX),
    motives: find(MOTIVE_INDEX),
  };
}

/** Whether one of the next few words matches. */
function hasWithin(sentence: Sentence, from: number, pattern: RegExp): boolean {
  return sentence.slice(from + 1, from + 7).some(({ norm }) => pattern.test(norm));
}

const NOT_LIVING =
  /^(?:to )?(?:not )?(?:(?:be )?(?:alive|dead|here)|live|exist|wake up|die|disappear|end (?:it|his|her|their)|take (?:his|her|their|his own|her own|their own) (?:own )?life)\b/;
const SELF_HARM = /^(?:killing|hurting|harming|cutting|ending|dying|jumping|not (?:living|being|waking))\b/;

/** "Wanted to talk to me about her dad" is how a child asks to be heard. */
const ASKING_TO_TELL =
  /^to (?:tell|show|(?:talk|speak) (?:to|with)) (?:me|us|staff|someone|somebody|miss|mr|mrs|the ta)\b/;

/** The next few words after a match, as plain text. */
function following(sentence: Sentence, last: number): string {
  return sentence
    .slice(last + 1, last + 7)
    .map(({ norm }) => norm)
    .join(' ');
}

/** Uses of a listed phrase that report something seen, by the word after it. */
function isObservable(sentence: Sentence, last: number): boolean {
  const word = (sentence[last] as Token).norm;
  const next = sentence[last + 1]?.norm ?? '';
  // Never ask anyone to soften a record of not wanting to live.
  if (/^(?:want|wanted|wants)$/.test(word) && NOT_LIVING.test(following(sentence, last))) return true;
  if (word === 'like' && SELF_HARM.test(following(sentence, last))) return true;
  // "Thought about it for a minute" is a pause.
  if (word === 'thought' || word === 'thinks') return /^(?:about|for|of|carefully|hard)$/.test(next);
  // "Wanted to know why" is a question that was asked, and so is a drink or the toilet.
  if (word === 'wanted' || word === 'wants') {
    return (
      ASKING_TO_TELL.test(following(sentence, last)) ||
      (next === 'to' && /^(?:know|die|kill|harm|cut|end)$/.test(sentence[last + 2]?.norm ?? '')) ||
      // Never ask anyone to soften a record of self-harm.
      (next === 'to' && /sel(?:f|ves)$/.test(sentence[last + 3]?.norm ?? '')) ||
      hasWithin(sentence, last, /^(?:word|toilet|loo|drink|water|plaster|tissue)$/)
    );
  }
  if (word === 'to') return hasWithin(sentence, last, /^(?:word|toilet|loo|drink|water|die)$/);
  if (word === 'bothered') return next === 'by';
  if (word === 'like') return hasWithin(sentence, last, /^(?:sick|faint)$/);
  if (word === 'he' || word === 'she' || word === 'they') return /^(?:can|could|may)$/.test(next);
  if (word === 'wind') return !hasWithin(sentence, last, /^up$/);
  if (word === 'impress') return next === 'on';
  if (word === 'anger') return next === 'management';
  // Never ask anyone to soften a record of self-harm.
  return word === 'hurt' && /^(?:him|her|them)sel(?:f|ves)$/.test(next);
}

/** "Cross country", "made them cross the road". */
function isCrossing(sentence: Sentence, at: number): boolean {
  const next = sentence[at + 1]?.norm ?? '';
  if (/^(?:legged|country|over)$/.test(next)) return true;
  return next === 'the' && !/^(?:whole|entire|rest)$/.test(sentence[at + 2]?.norm ?? '');
}

/** Index of the feeling at `at`, or -1. "Cross-legged" and "cross country" are not feelings. */
function feelingAt(sentence: Sentence, at: number): number {
  const token = sentence[at];
  if (token === undefined || token.joiner === 'punctuation' || !EMOTION_SET.has(token.norm)) return -1;
  const next = sentence[at + 1];
  if (next?.joiner === 'hyphen' || /^(?:looking|stomach|tummy)$/.test(next?.norm ?? '')) return -1;
  return token.norm === 'cross' && isCrossing(sentence, at) ? -1 : at;
}

/** Index of the last token of a mental-state claim starting at `at`, or -1. */
function claimEnd(sentence: Sentence, at: number, phrases: Phrases, contracted: boolean): number {
  const stateEnd = phrases.states.get(at);
  if (stateEnd !== undefined) {
    // "He's meant to be in the hall", "she's wanted in the office": what is planned, by somebody else.
    if (contracted && /^(?:meant|wanted)$/.test((sentence[at] as Token).norm)) return -1;
    if (isObservable(sentence, stateEnd)) return -1;
    // "He knew" reads better in a message than "He knew what he".
    return /^kn(?:ew|ows)$/.test((sentence[at] as Token).norm) ? at : stateEnd;
  }

  let linked = contracted;
  let index = at;
  for (; index < at + CHAIN_REACH; index += 1) {
    const word = sentence[index]?.norm ?? '';
    if (COPULAS.has(word)) linked = true;
    // "Had upset Pupil B" is something done to someone else.
    else if (AUXILIARIES.has(word)) linked = false;
    else if (!ADVERBS.has(word)) break;
  }
  if (!linked) return -1;
  const end = phrases.continuations.get(index);
  if (end !== undefined) return isObservable(sentence, end) ? -1 : end;
  return feelingAt(sentence, index);
}

/** "Made him really angry": index of the feeling, or -1. */
function madeFeeling(sentence: Sentence, at: number): number {
  if (!/^ma(?:de|kes)$/.test((sentence[at] as Token).norm) || sentence[at + 1] === undefined) return -1;
  const object = /^(?:him|her|them)$/.test(sentence[at + 1]?.norm ?? '')
    ? 1
    : pupilReferenceLength(sentence, at + 1);
  if (object === 0) return -1;
  const next = at + 1 + object;
  return feelingAt(sentence, skipAdverbs(sentence, sentence[next]?.norm === 'feel' ? next + 1 : next));
}

/** A single letter used as a pupil's name: "K was angry". Too weak to carry any further than that. */
function isLetterName(sentence: Sentence, at: number): boolean {
  const token = sentence[at] as Token;
  if (!/^[A-HJ-Z]$/.test(token.raw)) return false;
  return (
    at === 0 ||
    token.joiner === 'punctuation' ||
    /^(?:and|but|so|then|when|while|because|as|after|before)$/.test(sentence[at - 1]?.norm ?? '')
  );
}

/** Words that start a clause with its own subject. */
const CLAUSE_START = set('because when while as so then but after before until');

function claimsIn(sentence: Sentence, adults: ReadonlySet<Token>): { first: number; last: number }[] {
  const phrases = phrasesIn(sentence);
  const reported = reportedFrom(sentence);
  const claims: { first: number; last: number }[] = [];
  /** Whether the subject is an unguarded pupil, which can carry over "and" or "but". */
  let carried = false;
  /** Whether the clause has a subject yet. Later people in it are objects. */
  let hasSubject = false;

  for (let at = 0; at < reported; at += 1) {
    const token = sentence[at] as Token;
    if (token.joiner === 'punctuation' || CLAUSE_START.has(token.norm)) hasSubject = false;
    const claim = (first: number, last: number): void => {
      if (last === -1) return;
      claims.push({ first, last });
      at = last;
    };

    const length = adults.has(token) ? 0 : pupilReferenceLength(sentence, at);
    if (length > 0) {
      const guarded = isGuarded(sentence, at);
      if (isPronoun(token) || !hasSubject) carried = !guarded;
      hasSubject = true;
      // "Friends of Pupil A were worried" is not about Pupil A.
      const isOwner = /^(?:friends?|mates?|sister|brother)$/.test(sentence[at - 2]?.norm ?? '');
      if (guarded || modifiesAdult(sentence, at) || (isOwner && sentence[at - 1]?.norm === 'of')) continue;
      const contracted = CONTRACTED_COPULA.test(token.norm);
      // "Pupil A, who was angry, left" and "the boy who wanted".
      const relative = sentence[at + length]?.norm === 'who' ? 1 : 0;
      const verb = skipAdverbs(sentence, at + length + relative);
      const last = claimEnd(sentence, verb, phrases, contracted);
      if (last === -1) at += length - 1;
      else claim(at, last);
    } else if (adults.has(token) || isAdultReference(sentence, at)) {
      if (!hasSubject) carried = false;
      hasSubject = true;
    } else if (isLetterName(sentence, at)) {
      if (!isGuarded(sentence, at))
        claim(at, claimEnd(sentence, skipAdverbs(sentence, at + 1), phrases, false));
    } else if (carried && (token.norm === 'and' || token.norm === 'but')) {
      const verb = skipAdverbs(sentence, at + 1);
      claim(verb, claimEnd(sentence, verb, phrases, false));
    } else if (
      carried &&
      phrases.motives.has(at) &&
      !isObservable(sentence, phrases.motives.get(at) ?? at) &&
      sentence[at - 1]?.norm !== 'not'
    ) {
      claim(at, phrases.motives.get(at) ?? -1);
    } else if (!isGuarded(sentence, at)) {
      claim(at, madeFeeling(sentence, at));
    }
  }
  return claims;
}

export const mindReading: Rule = {
  id: 'mind-reading',
  defaultSetting: 'warning',
  summary: "A pupil's thoughts or feelings stated as fact",
  check(document) {
    const findings: Finding[] = [];
    const sentences = sentencesWithInitials(document);
    const adults = adultPronouns(sentences);
    for (const sentence of sentences) {
      for (const { first, last } of claimsIn(sentence, adults)) {
        const span = spanOf(sentence, first, last);
        const found = document.visible.slice(span.start, span.end).replaceAll(/\s+/gu, ' ');
        findings.push({
          ...span,
          message: `"${found}" states what was in someone's mind as fact.`,
          suggestion: 'Say what you saw or heard that made you think this.',
        });
      }
    }
    return findings;
  },
};
