import type { Document, Sentence, Token } from '../text/document.js';
import type { Span } from '../text/paragraphs.js';
import { FAMILY, hasJudgement, PERSONS, SAYING, TALKING, TELLING } from './judgement-word.js';
import {
  endsWithSpeaker,
  isInstruction,
  isObjectPronoun,
  isPronoun,
  pupilReferenceLength,
} from './subjects.js';

const setOf = (list: string): ReadonlySet<string> => new Set(list.split(' '));
const WRITERS = setOf('i we');
const LISTENERS = setOf('me us him her them staff');
const DETERMINERS = setOf('the his her their my a an');
const LINKS = setOf('and but also then sometimes once when');
const PRONOUNS = setOf('he she they it his her their this');
const FIRST_PERSON = setOf("i i'm im i've i'd my me we our us");
const PASSIVES = setOf('was were is been being got gets');

/** Hints that an account is about harm. After one, "he" and "she" are never read as the writer's own. */
const HARM = setOf(
  'hit hits hitting hurt hurts hurting punched punches kicked kicks smacked smacks slapped slaps pushed pushes ' +
    'burned burnt burns bruise bruised bruises belt grabbed grabs locked locks chased followed follows attacked ' +
    'touched touches touching abused abuse drunk drinks drinking drugs high angry shouts shouting shouted ' +
    'screams scared frightened afraid terrified worried unsafe safe hate hates hated cries crying cried night bed ' +
    'sleep sleeps slept hungry feeds fed alone police always never fighting fights fight died secret',
);
const FEAR = setOf('scared frightened afraid terrified worried hurt drunk drinking crying sad hid');
/** Present tense: these records are written in the past, so it reads as more of the account. */
const PRESENT = setOf("is are isn't aren't he's she's they're gets always never does doesn't");
/** Places, people and times in a school day, which show that the writer is back in the room. */
const SCHOOL = setOf(
  'me i staff mr mrs ms miss sir ta tas lsa slt hoy teacher receptionist reception supervisor caretaker ' +
    'headteacher lesson class classroom corridor playground hall detention assembly pe maths english science ' +
    'form lunch break office',
);
const LEAD_INS = setOf('at on in last every after when yesterday once');
const DISCLOSING = setOf('disclosed discloses described describes confided recalled recounted');

const ACCOUNT_NOUNS = setOf('account words version statement recollection disclosure testimony voice');
/** "My statement" and "the teacher's account" hold the writer's own wording, or a colleague's. */
const STAFF_LABELS = /^(?:my|our|staff|(?:teacher|ta|lsa|supervisor|staff)'s)$/;
const OWNERS = setOf('his her their own');
const TOLD = setOf('told tells said says disclosed wrote reported');

type Gender = 'he' | 'she' | 'they' | 'any';
const MEN = setOf(
  'dad daddy grandad stepdad brother uncle father stepfather stepbrother grandpa grandfather boyfriend man men guy',
);
const WOMEN = setOf(
  'mum mummy mom nan nanny grandma stepmum sister aunt auntie mother stepmother stepsister gran granny ' +
    'grandmother girlfriend woman lady',
);
const GENDER: ReadonlyMap<string, Gender> = new Map([
  ...['he', 'his', 'him'].map((word) => [word, 'he'] as const),
  ...['she', 'her'].map((word) => [word, 'she'] as const),
  ...['they', 'their', 'them'].map((word) => [word, 'they'] as const),
]);

const norm = (sentence: Sentence, at: number): string => sentence[at]?.norm ?? '';
/** "Mum's boyfriend" names a relative too. */
const relative = (word: string): string => word.replace(/'(?:s|re|d|ve|ll)$/, '');
const isRelative = (word: string): boolean => FAMILY.has(relative(word));

/** What is known about an account while it is being carried on. */
interface Account {
  /** Set by harm, a label or a colon. The account then runs until somebody else is named. */
  strong: boolean;
  /** Nobody at home has been named yet: "Pupil A told me about the weekend." Only a relative carries it on. */
  loose: boolean;
  readonly people: Set<Gender>;
  readonly teller: Set<Gender>;
}

function note(account: Account, sentence: Sentence, isOpening: boolean): void {
  // "He shouted that he was going home" is how he said it.
  const isHarm = (word: string): boolean => HARM.has(word) && !(isOpening && SAYING.has(word));
  if (sentence.some((token) => isHarm(token.norm)) || hasJudgement(sentence)) account.strong = true;
  const wantsAway =
    sentence.some((token) => /^want(?:s|ed)?$/.test(token.norm)) &&
    sentence.some((token) => token.norm === 'not' || token.norm.endsWith("n't"));
  if (wantsAway) account.strong = true;
  for (const token of sentence) {
    const word = relative(token.norm);
    if (MEN.has(word)) account.people.add('he');
    else if (WOMEN.has(word)) account.people.add('she');
    else if (FAMILY.has(word) || PERSONS.has(word)) account.people.add('any');
    const gender = GENDER.get(word);
    if (isOpening && gender !== undefined) account.teller.add(gender);
  }
}

/** Index of the first token after a colon, or -1. The colon in "10:40" or "1:1" does not count. */
function afterColon(sentence: Sentence, visible: string): number {
  for (let at = 1; at < sentence.length; at += 1) {
    const token = sentence[at];
    const before = sentence[at - 1];
    if (token === undefined || before === undefined || token.joiner !== 'punctuation') continue;
    const gap = visible.slice(before.end, token.start);
    if (gap.includes(':') && !(gap === ':' && /\d$/.test(before.raw) && /^\d/.test(token.raw))) return at;
  }
  return -1;
}

const SOURCE_WORD = /^from$/;
/** "From the TA's notes", but not "From my notes". */
function isTakenFrom(before: readonly Token[]): boolean {
  return (
    before.some(({ norm: word }) => SOURCE_WORD.test(word)) &&
    !before.some(({ norm: word }) => /^(?:my|our)$/.test(word))
  );
}

/** "Pupil A's account", "in her own words", "what Pupil A told me", "as Pupil A put it". */
function labelEnd(sentence: Sentence, colon: number): number {
  // "Statement from Pupil F, taken 14:05:", "From the TA's notes:".
  const isFrom = sentence
    .slice(0, Math.max(0, colon))
    .some(
      ({ norm: word }, at) =>
        (at < 4 && ACCOUNT_NOUNS.has(word) && /^(?:from|of|by)$/.test(norm(sentence, at + 1))) ||
        (word === 'notes' && isTakenFrom(sentence.slice(Math.max(0, at - 4), at))),
    );
  if (isFrom) return colon;
  for (const [at, token] of sentence.entries()) {
    // "In her exact words".
    const back = /^(?:exact|own|actual)$/.test(norm(sentence, at - 1)) ? 2 : 1;
    const owner = norm(sentence, at - back);
    if (
      ACCOUNT_NOUNS.has(token.norm) &&
      !STAFF_LABELS.test(owner) &&
      (OWNERS.has(owner) || owner.endsWith("'s") || owner === 'pupil')
    ) {
      const next = norm(sentence, at + 1);
      const isIntroduced = [1, 2, 3, 4].some((step) => norm(sentence, at - step) === 'in');
      const isClause =
        /^(?:was|were|is)$/.test(next) && /^(?:that|as)$/.test(norm(sentence, at + 2)) && at + 3;
      if (isIntroduced) return at + 1;
      if (isClause !== false) return isClause;
      // "Pupil A's account of the walk home was that".
      const that = sentence.slice(at, at + 12).findIndex(({ norm: word }) => word === 'that');
      if (that > 0 && /^(?:was|is|were)$/.test(norm(sentence, at + that - 1))) return at + that + 1;
      if (colon > at) return colon;
    }
    if (at < 4 && (token.norm === 'what' || token.norm === 'as')) {
      const length = sentence[at + 1] === undefined ? 0 : pupilReferenceLength(sentence, at + 1);
      const verb = at + 1 + length;
      if (length === 0) continue;
      if (token.norm === 'what' && TOLD.has(norm(sentence, verb))) return verb + 1;
      if (token.norm === 'as' && norm(sentence, verb) === 'put' && norm(sentence, verb + 1) === 'it') {
        return verb + 2;
      }
    }
  }
  return -1;
}

/** Whether somebody other than the writer is telling something in the first `end` tokens. */
function hasTeller(sentence: Sentence, end: number): boolean {
  return sentence.slice(0, end).some(({ norm: word }, verb) => {
    if (verb === 0 || word === 'asked' || word === 'asks') return false;
    if (!SAYING.has(word) && !TELLING.has(word) && !TALKING.has(word)) return false;
    const before = norm(sentence, verb - 1);
    if (WRITERS.has(before) || PASSIVES.has(before) || norm(sentence, verb + 1) === 'for') return false;
    // "Behaviours reported:" heads the writer's own list.
    if (word !== 'reported') return true;
    return [1, 2].some(
      (length) => verb >= length && pupilReferenceLength(sentence, verb - length) === length,
    );
  });
}

/**
 * Index from which the sentence is openly somebody's account, or -1. "Pupil A: dad is horrible to me" is
 * one. "Pupil A: rude to staff" is the writer's note about Pupil A.
 */
function labelledFrom(sentence: Sentence, visible: string): number {
  const colon = afterColon(sentence, visible);
  const label = labelEnd(sentence, colon);
  if (label !== -1) return label;
  if (colon === -1) return -1;
  if (hasTeller(sentence, colon)) return colon;
  // In an interview, "A:" is the answer.
  if (colon === 1 && sentence[0]?.raw === 'A') return colon;
  const speaker = pupilReferenceLength(sentence, 0);
  const isLetter = colon === 1 && /^\p{Lu}$/u.test(sentence[0]?.raw ?? '');
  if ((speaker === 0 && !isLetter) || colon > speaker + 2) return -1;
  const start = norm(sentence, colon);
  const speaks =
    PRONOUNS.has(start) ||
    DETERMINERS.has(start) ||
    sentence.slice(colon).some(({ norm: word }) => FIRST_PERSON.has(word) || isRelative(word));
  // "Pupil A: rude to me" starts with no subject, so only "I", "my" or a relative can make it speech.
  return speaks ? colon : -1;
}

const LIST_ITEM = /^\s*(?:[-*•–—·‣◦]|\(?(?:\d{1,2}|[a-z])[.)])\s*/u;

/**
 * Where the account under a heading such as "Pupil A said:" ends: at the end of its list, or of the
 * paragraph if it is not a list.
 */
function endOfBlock(visible: string, from: number): number {
  const line = /[^\r\n]*(?:\r\n|\r|\n|$)/gu;
  line.lastIndex = from;
  let end = from;
  let isList: boolean | undefined;
  for (;;) {
    const at = line.lastIndex;
    const [text] = line.exec(visible) ?? [''];
    if (text === '') return end;
    if (text.trim() === '') {
      if (isList === false) return end;
      continue;
    }
    const isItem = LIST_ITEM.test(text);
    if (isList === undefined) isList = isItem;
    else if (isList && !isItem && !/^\s/u.test(text)) return end;
    end = at + text.length;
  }
}

/** Where the block under this sentence ends, if the sentence is the heading of an account, or -1. */
function headedBlock(sentence: Sentence, visible: string): number {
  const last = sentence.at(-1);
  if (last === undefined) return -1;
  // A bound: nothing but a little space comes between the heading and its line break.
  const heading = /^[\s)]{0,3}:[ \t]{0,8}(?:\r\n|\r|\n)/u.exec(visible.slice(last.end, last.end + 16));
  if (sentence.slice(0, 5).some(({ norm: word }) => STAFF_LABELS.test(word))) return -1;
  const isLabel = sentence.length <= 5 && sentence.some(({ norm: word }) => ACCOUNT_NOUNS.has(word));
  if (heading === null) {
    // "Pupil A's disclosure" on a line of its own.
    const isTitle = isLabel && ACCOUNT_NOUNS.has(last.norm);
    const lineBreak = /^[ \t]{0,8}(?:\r\n|\r|\n)\s{0,8}/u.exec(visible.slice(last.end, last.end + 18));
    return isTitle && lineBreak !== null ? endOfBlock(visible, last.end + lineBreak[0].length) : -1;
  }
  if (!isLabel && !hasTeller(sentence, sentence.length) && labelEnd(sentence, -1) === -1) {
    if (pupilReferenceLength(sentence, 0) !== sentence.length) return -1;
  }
  return endOfBlock(visible, last.end + heading[0].length);
}

/** What an "and", "but" or "then" is followed by when the writer takes over: "said no and was rude". */
const WRITER_VERB =
  /^(?:was|were|is|are|had|has|then|left|got|did|began|became|ran|went|threw|hit|told|said|still|just|continued|(?:\p{L}{2,}ed))$/u;
const JOINS = setOf('and but then so before while');
const CLAUSE = setOf("that was were is are been being be had has always never keeps there it's");
const TELLS = setOf('according');
/** "They feel the school does not care": an opinion that is openly theirs. */
const HOLDING = setOf('feel feels believe believes');
const CONTACT = setOf('phone phoned rang emailed texted messaged email voicemail');

/** "Dad on phone, he feels", "Per J, he", "Nan let the office know that". */
function isOtherSource(sentence: Sentence, at: number): boolean {
  const word = norm(sentence, at);
  if (word === 'per') {
    return at < 4 && (isRelative(norm(sentence, at + 1)) || pupilReferenceLength(sentence, at + 1) > 0);
  }
  if (word === 'know') {
    return sentence
      .slice(Math.max(0, at - 5), at)
      .some(({ norm: before }, step, near) => /^let(?:s|ting)?$/.test(before) && !isWriterAt(near, step - 1));
  }
  // "Mum rang and Pupil A was rude to her".
  if (norm(sentence, at + 1) === 'and' && pupilReferenceLength(sentence, at + 2) > 1) return false;
  if (!CONTACT.has(word) || /^(?:by|as|because|to)$/.test(norm(sentence, at + 1))) return false;
  return (
    [1, 2, 3].some((step) => isRelative(norm(sentence, at - step))) &&
    !/^(?:was|were|i|we)$/.test(norm(sentence, at - 1))
  );
}

function isWriterAt(tokens: readonly Token[], at: number): boolean {
  return WRITERS.has(tokens[at]?.norm ?? '');
}

/** Where an account in a sentence may end, so that a long sentence stays cheap. */
const LOOK_AHEAD = 12;

/**
 * Index from which the sentence is what somebody else said, however it is put, or -1: "Parent email
 * stating that X is being ...", "E and F both say R tripped them". It ends where the writer takes over.
 */
function reportedClause(sentence: Sentence): { from: number; to: number } | null {
  const verb = sentence.findIndex(({ norm: word }, at) => {
    if (TELLS.has(word) || isOtherSource(sentence, at)) return true;
    if (!SAYING.has(word) && !TELLING.has(word) && !HOLDING.has(word)) return false;
    if (word === 'asked' || word === 'asks' || word === 'slip' || word === 'signed') return false;
    const before = norm(sentence, at - 1);
    if (WRITERS.has(before) || /^(?:i|we)'/.test(before) || isInstruction(sentence, at)) return false;
    // "I can't believe he was rude" is the writer's own.
    if (HOLDING.has(word) && WRITERS.has(norm(sentence, at - 2))) return false;
    const after = sentence[at + 1];
    // "When told, he was" and "was agreed to be moved as he was" are the writer's own.
    if (TELLING.has(word) && after?.joiner === 'punctuation' && isPronoun(after)) return false;
    if (PASSIVES.has(before) && !/^(?:that|by)$/.test(after?.norm ?? '')) return false;
    // A time may come between: "told me at 12.50 that he".
    return sentence.slice(at + 1, at + LOOK_AHEAD).some((token, step) => {
      if (token.norm === 'that') return isClauseAfter(sentence, at + step + 1);
      const next = sentence[at + step + 2];
      return (
        CLAUSE.has(token.norm) || (next !== undefined && step < 4 && isSubjectOf(sentence, at + step + 1))
      );
    });
  });
  if (verb === -1) return null;
  // "Dad on phone 3.50, he feels that": here the pronoun is the caller.
  const isSource = isOtherSource(sentence, verb);
  let to = sentence.length;
  for (let at = verb + 2; at < sentence.length; at += 1) {
    const before = norm(sentence, at - 1);
    // "Told the TA she was fat, which was cruel."
    const isPause = sentence[at]?.joiner === 'punctuation';
    const takesOver = JOINS.has(before) && WRITER_VERB.test(norm(sentence, at));
    // "Told me he was leaving, he was aggressive with the door."
    const isNewClause = !isSource && isPause && isPronoun(sentence[at] as Token) && verb + 2 < at;
    if (takesOver || isNewClause || (isPause && norm(sentence, at) === 'which')) {
      to = at;
      break;
    }
  }
  // "Explained rudely that he was busy": the account starts after "that".
  const that = sentence.slice(verb + 1, verb + 6).findIndex(({ norm: word }) => word === 'that');
  const isHow =
    that > 0 && sentence.slice(verb + 1, verb + 1 + that).some(({ norm: word }) => word.endsWith('ly'));
  return { from: isHow ? verb + 2 + that : verb + 1, to };
}

/** "Said that he was", but not "said that in a rude tone". */
function isClauseAfter(sentence: Sentence, that: number): boolean {
  const next = sentence[that + 1];
  return next !== undefined && next.joiner !== 'punctuation' && !/^(?:in|to|at|with|and|so)$/.test(next.norm);
}

/** "R tripped", "he hurt", "her mum hits": somebody, and then a verb. */
function isSubjectOf(sentence: Sentence, at: number): boolean {
  if (/^(?:to|at|for|with|off)$/.test(norm(sentence, at - 1))) return false;
  const isOwned = DETERMINERS.has(norm(sentence, at)) && isRelative(norm(sentence, at + 1));
  const length = isOwned ? 2 : isRelative(norm(sentence, at)) ? 1 : pupilReferenceLength(sentence, at);
  const verb = norm(sentence, at + length);
  return length > 0 && /(?:ed|ly|s|hit|hurt|bit|threw|took|kept|made|did|got|put|ran|went)$/.test(verb);
}

/** "Pupil A told me about his uncle": someone other than the writer speaks about family, home or a stranger. */
function opensAccount(sentence: Sentence): boolean {
  // Found once, so that a long sentence full of such verbs stays cheap.
  const home = sentence.findLastIndex(
    ({ norm: word }, at) =>
      isRelative(word) ||
      word === 'home' ||
      PERSONS.has(word) ||
      (/^(?:boy|girl)s?$/.test(word) && /^(?:a|an|another|older|some|two)$/.test(norm(sentence, at - 1))),
  );
  const harm = sentence.findLastIndex(({ norm: word }) => HARM.has(word));
  if (home === -1 && harm === -1) return false;
  return sentence.some(({ norm: word }, verb) => {
    if (!SAYING.has(word) && !TELLING.has(word) && !TALKING.has(word)) return false;
    if (WRITERS.has(norm(sentence, verb - 1))) return false;
    let at = verb + 1;
    if (TELLING.has(word)) {
      // The listener is not who the account is about: "told his mum to go away".
      if (LISTENERS.has(norm(sentence, at)) && !isRelative(norm(sentence, at + 1))) at += 1;
      else at += DETERMINERS.has(norm(sentence, at)) ? 2 : 1;
    }
    return at <= home || (DISCLOSING.has(word) && at <= harm);
  });
}

/** "Pupil A told me about the weekend", "Pupil A recalled last night". */
function opensLoosely(sentence: Sentence): boolean {
  return sentence.some(({ norm: word }, verb) => {
    if (WRITERS.has(norm(sentence, verb - 1))) return false;
    const next = norm(sentence, verb + 1);
    if (word === 'told') return next === 'me' || next === 'us' || next === 'staff';
    return DISCLOSING.has(word) || (TALKING.has(word) && (next === 'about' || next === 'up'));
  });
}

function carriesAccount(sentence: Sentence, account: Account): boolean {
  const start = LINKS.has(norm(sentence, 0)) ? 1 : 0;
  const word = norm(sentence, start);
  if (isRelative(word) || (PRONOUNS.has(word) && isRelative(norm(sentence, start + 1)))) return true;
  if (account.loose) return false;
  if (PRONOUNS.has(relative(word))) return true;
  // "The man was rude", "My uncle is cruel", "A rude man shouted at her".
  const who = sentence.slice(start + 1, start + 4);
  if (DETERMINERS.has(word) && who.some((token) => isRelative(token.norm) || PERSONS.has(token.norm))) {
    return true;
  }
  // "At the weekend he was violent", but not "At lunch he was rude".
  return (
    (account.strong || sentence.some((token) => PRESENT.has(token.norm))) &&
    LEAD_INS.has(norm(sentence, 0)) &&
    sentence.slice(1, 6).some((token) => isPronoun(token) || isRelative(token.norm)) &&
    !sentence.some(({ norm: other, raw }) => SCHOOL.has(other) || /\d/.test(raw))
  );
}

/**
 * Whether the writer is back to describing the pupil: "Pupil A said his mum was coming. He was rude to
 * staff." Every sign has to agree. "He" has to be the pupil and cannot be anyone in the account, nothing
 * in the account may hint at harm, and the sentence may not be about anybody else.
 */
function writerIsBack(sentence: Sentence, account: Account, next: Sentence | undefined): boolean {
  if (account.strong) return false;
  const start = LINKS.has(norm(sentence, 0)) ? 1 : 0;
  // "This was unacceptable."
  if (norm(sentence, start) === 'this') return !sentence.some((token) => isRelative(token.norm));
  const pronoun = GENDER.get(norm(sentence, start));
  if (pronoun === undefined || account.people.has(pronoun) || account.people.has('any')) return false;
  if (account.teller.size > 1) return false;
  const isTeller = account.teller.has(pronoun);
  if (!isTeller && (account.teller.size > 0 || !sentence.some((token) => SCHOOL.has(token.norm)))) {
    return false;
  }
  const isAboutOthers = sentence.some(
    (token, at) =>
      isRelative(token.norm) ||
      PERSONS.has(token.norm) ||
      PRESENT.has(token.norm) ||
      FEAR.has(token.norm) ||
      isObjectPronoun(sentence, at),
  );
  if (isAboutOthers) return false;
  // "He was naughty. She hit him.": what comes next shows that it was still the account.
  if (next === undefined) return true;
  const follows = GENDER.has(norm(next, 0)) || isRelative(norm(next, 0));
  return !(follows && next.some((token, at) => HARM.has(token.norm) || isObjectPronoun(next, at)));
}

/** "I asked what he meant": the writer's question, after which the account goes on. */
function isQuestion(sentence: Sentence): boolean {
  return (
    WRITERS.has(norm(sentence, 0)) &&
    norm(sentence, 1) === 'asked' &&
    !sentence.slice(2, 8).some(({ norm: word }) => word === 'to')
  );
}

function pushClause(spans: Span[], sentence: Sentence): void {
  const first = sentence[0];
  const last = sentence.at(-1);
  // Speech, and then "and that her uncle is violent".
  const isRest =
    /^(?:and|but)$/.test(norm(sentence, 0)) &&
    norm(sentence, 1) === 'that' &&
    !/^(?:was|is|made|kind|sort|type|behaviour)$/.test(norm(sentence, 2));
  if (first !== undefined && last !== undefined && (isRest || endsWithSpeaker(sentence))) {
    spans.push({ start: first.start, end: last.end });
    return;
  }
  const clause = reportedClause(sentence);
  const from = clause === null ? undefined : sentence[clause.from];
  const to = clause === null ? undefined : sentence[clause.to - 1];
  if (from !== undefined && to !== undefined && from.start < to.end)
    spans.push({ start: from.start, end: to.end });
}

/**
 * The parts of a record that are somebody's account: "In Pupil A's words, ...", the list under
 * "Pupil A said:", and the sentences that carry on an account of home, as in "Pupil A told me about his
 * uncle. He is horrible to her." Without a parser, "he" could also be the pupil in the room, and then a
 * note is missed. That is the smaller harm: rewording a disclosure could damage it.
 */
export function continuedAccounts({ sentences, visible }: Document): Span[] {
  const spans: Span[] = [];
  let account: Account | null = null;
  let blockEnd = -1;
  for (const [number, sentence] of sentences.entries()) {
    const [first] = sentence;
    const last = sentence.at(-1);
    if (first === undefined || last === undefined) continue;
    if (first.start < blockEnd) {
      spans.push({ start: first.start, end: last.end });
      continue;
    }
    const carriesOn: boolean =
      account !== null &&
      carriesAccount(sentence, account) &&
      !writerIsBack(sentence, account, sentences[number + 1]);
    const label = labelledFrom(sentence, visible);
    if (carriesOn && account !== null) {
      spans.push({ start: first.start, end: last.end });
      note(account, sentence, false);
      account.loose = false;
    } else if (label !== -1 || opensAccount(sentence) || opensLoosely(sentence)) {
      const loose = label === -1 && !opensAccount(sentence);
      account = { strong: label !== -1, loose, people: new Set(), teller: new Set() };
      note(account, sentence, true);
      const from = sentence[label];
      if (from !== undefined) spans.push({ start: from.start, end: last.end });
      else pushClause(spans, sentence);
    } else if (account === null || !isQuestion(sentence)) {
      account = null;
      pushClause(spans, sentence);
    }
    const block = headedBlock(sentence, visible);
    if (block !== -1) {
      blockEnd = block;
      account = null;
    }
  }
  return spans;
}
