import type { Document, Sentence, Token } from '../text/document.js';
import type { Span } from '../text/paragraphs.js';
import {
  FINITE,
  hasTeller,
  headedBlock,
  homeIn,
  labelIn,
  type Opening,
  reportIn,
  tellingIn,
  TO_ME,
} from './account-openings.js';
import { FAMILY, hasJudgement, PERSONS, SAYING, TELLING } from './judgement-word.js';
import {
  type Gender,
  GENDER,
  has,
  isAnotherChild,
  isPause,
  isRelative,
  isTime,
  isWriterAt,
  LEAD_INS,
  MEN,
  norm,
  OUTSIDERS,
  personAt,
  PLURALS,
  PRESENT,
  REACH,
  relative,
  SCHOOL,
  setOf,
  subjectOf,
  WOMEN,
} from './people.js';
import { isObjectPronoun, sentencesWithInitials } from './subjects.js';

// Whose words the next sentence is.
/** Hints that an account is about harm. After one, "he" and "she" are never read as the writer's own. */
const HARM = setOf(
  'hit hits hitting hurt hurts hurting punched punches kicked kicks smacked smacks slapped slaps pushed pushes ' +
    'burned burnt burns bruise bruised bruises belt grabbed grabs locked locks chased followed follows attacked ' +
    'touched touches touching abused abuse drunk drinks drinking drugs high angry shouts shouting shouted ' +
    'screams scared frightened afraid terrified worried unsafe safe hate hates hated cries crying cried night bed ' +
    'sleep sleeps slept hungry feeds fed alone police always never fighting fights fight died secret cuts',
);
const FEAR = setOf(
  'scared frightened afraid terrified worried hurt drunk drinking crying sad hid ashamed upset jealous angry',
);
/** "Logged.", "Passed to DSL.", "Spoke to Z": the writer's own next step. */
const NOTING = setOf('logged noted passed recorded written dsl cpoms slt aware');
const STEPS = setOf('spoke sent gave phoned moved reminded');
/** What the writer does while listening, after which the account goes on. */
const LISTENING = setOf(
  'asked waited listened nodded said explained thanked reassured repeated wrote stayed sat checked told',
);

/** What is known about an account while it is being carried on. */
interface Account {
  /** Set by harm, a judgement or a label. "He" is then never read as the writer's own. */
  strong: boolean;
  /** Nobody has said anything about home yet: "She said ok." Only a relative carries it on. */
  loose: boolean;
  /** Their own words, in which "I" is the teller: "Statement of Pupil X. I was in the line." */
  readonly verbatim: boolean;
  /** Told by a grown-up, so that "he" is more likely the pupil whom it is about. */
  readonly byAdult: boolean;
  /** Told by somebody outside school, so that whatever happens in school is the writer's. */
  readonly byOutsider: boolean;
  readonly tellers: Set<string>;
  readonly teller: Set<Gender>;
  /** Everybody else in it. */
  readonly people: Set<Gender>;
  readonly pupils: Set<string>;
}

function note(account: Account, clause: Sentence, isOpening: boolean): void {
  // "He shouted that he was going home" is how he said it.
  const isHarm = (word: string): boolean => HARM.has(word) && !(isOpening && SAYING.has(word));
  if (clause.some((token) => isHarm(token.norm)) || hasJudgement(clause)) account.strong = true;
  const wantsAway =
    clause.some((token) => /^want(?:s|ed)?$/.test(token.norm)) &&
    clause.some((token) => token.norm === 'not' || token.norm.endsWith("n't"));
  if (wantsAway) account.strong = true;
  for (const [at, token] of clause.entries()) {
    const word = relative(token.norm);
    if (MEN.has(word)) account.people.add('he');
    else if (WOMEN.has(word)) account.people.add('she');
    else if (PLURALS.has(word) && !(isOpening && at < 4)) account.people.add('they');
    else if (FAMILY.has(word) || PERSONS.has(word) || isAnotherChild(clause, at)) account.people.add('any');
    const gender = GENDER.get(word);
    if (isOpening && gender !== undefined) account.teller.add(gender);
    const person = personAt(clause, at);
    if (person?.kind === 'pupil' && !isOpening && !account.tellers.has(person.name))
      account.pupils.add(person.name);
  }
}

/** Reads the sentence that opens an account, up to where the account itself starts. */
function noteTeller(account: Account, sentence: Sentence, from: number): void {
  note(account, from === -1 ? sentence : sentence.slice(0, from), true);
  for (const { norm: word } of sentence.slice(Math.max(0, from))) {
    const gender = GENDER.get(relative(word));
    if (gender !== undefined) account.teller.add(gender);
  }
}

function accountFrom({ teller, loose = false, verbatim = false }: Opening): Account {
  return {
    strong: verbatim,
    loose,
    verbatim,
    byAdult: teller.kind === 'relative' || teller.kind === 'adult' || OUTSIDERS.test(teller.name),
    byOutsider: teller.kind === 'relative' || OUTSIDERS.test(teller.name),
    tellers: new Set(teller.kind === 'pupil' ? [teller.name] : []),
    teller: new Set(),
    people: new Set(),
    pupils: new Set(),
  };
}

/** "I asked what he meant", "I waited": after it, the account goes on. */
function isListening(clause: Sentence): boolean {
  const isStart = isWriterAt(clause, 0) || norm(clause, 0) === 'asked';
  if (!isStart || clause.slice(2, 8).some((token) => token.norm === 'to')) return false;
  return clause.slice(0, 5).some(({ norm: word }) => word === 'ask' || LISTENING.has(word));
}

/** "Passed to DSL.", "Merit sheet checked, 4 this week.", "This was 10.45." */
function isNote(clause: Sentence): boolean {
  if (norm(clause, 0) === 'this') return clause.length <= 6 && clause.some(isTime);
  if (STEPS.has(norm(clause, 0))) return true;
  if (has(clause, FINITE) || has(clause, PRESENT)) return false;
  return has(clause, NOTING) && !clause.some((_, at) => subjectKinds.has(personAt(clause, at)?.kind ?? ''));
}
const subjectKinds = setOf('pronoun pupil relative other');

/** "8.55.", "Told me at 1.05 outside the hall.", "Table wiped.": the writer has stopped to log it. */
function isLogged(clause: Sentence): boolean {
  const last = clause.at(-1);
  if (last !== undefined && isTime(last)) return true;
  if (has(clause, FINITE) || has(clause, PRESENT)) return false;
  if (clause.length < REACH && clause.some(isTime)) return true;
  const isAction = clause
    .slice(1)
    .some(({ norm: word }) => /(?:ed|put|given|taken|found|sent|rung)$/.test(word));
  return isAction && !clause.some((_, at) => subjectKinds.has(personAt(clause, at)?.kind ?? ''));
}

/** "In maths he was", "At 11.10 he put": back at a place or a time in the school day. */
function setsScene(clause: Sentence): boolean {
  if (/^\d/.test(norm(clause, 0))) return true;
  if (!LEAD_INS.has(norm(clause, 0))) return false;
  return clause
    .slice(1, 8)
    .some((token) => SCHOOL.has(token.norm) || /^p\d$/.test(token.norm) || /^\d{1,2}$/.test(token.raw));
}

/**
 * Whether the writer is back, and `clause` is no longer the account. An account runs on unless something
 * shows that it has ended: "I", a note, the teller by name, or a scene in school. Failing those, "he" has
 * to be the teller and can be nobody else in the account, and nothing in it may hint at harm.
 */
function isWriterBack(clause: Sentence, account: Account, next: Sentence | undefined): boolean {
  const subject = subjectOf(clause);
  if (!account.verbatim) {
    if (norm(clause, 0) === 'me') return true;
    const writer = clause.findIndex((_, at) => isWriterAt(clause, at));
    if (writer !== -1 && !hasTeller(clause, writer)) return true;
  }
  const isPresent = has(clause, PRESENT);
  const isPupil = subject?.kind === 'pronoun' || subject?.kind === 'pupil';
  // "He then was rude to me": nobody but the writer is "me" when a pupil is "he".
  const isToWriter = has(clause, TO_ME) && !hasTeller(clause, clause.length);
  if (!account.verbatim && isPupil && isToWriter && !isPresent && !mentionsOthers(clause)) {
    if (!account.people.has(genderAtStart(clause))) return true;
  }
  if (account.loose) {
    const isOther = subject?.kind === 'pronoun' && !account.teller.has(genderAtStart(clause));
    if (account.byOutsider && isPresent && subject?.kind === 'pronoun') return false;
    return !(subject?.kind === 'relative' || (isOther && isPresent && account.teller.size > 0));
  }
  if (subject?.kind === 'pupil' && account.tellers.has(subject.name)) {
    // "A was scared" is still about what was told.
    return !(account.strong && has(clause, FEAR) && !has(clause, SCHOOL));
  }
  if (isPupil && !isPresent && setsScene(clause)) {
    if (!account.strong || account.byAdult || (!account.verbatim && clause.slice(1, 8).some(isTime)))
      return true;
  }
  // "Mum rang to say he was tired. She was rude to the TA."
  if (
    account.byOutsider &&
    isPupil &&
    !isPresent &&
    (has(clause, SCHOOL) || clause.some(isTime) || isNext(clause))
  )
    return true;
  if (account.strong) return false;
  // "This was unacceptable."
  if (norm(clause, 0) === 'this') return !clause.some((token) => isRelative(token.norm));
  if (isPresent) return false;
  // "G had twisted it" looks back at what was told.
  const isEarlier = norm(clause, subject?.length ?? 0) === 'had';
  if (subject?.kind === 'pupil')
    return has(clause, SCHOOL) || !(isEarlier || account.pupils.has(subject.name));
  if (subject?.kind !== 'pronoun') return false;
  return isTellerAgain(clause, account, next);
}

/** "He then had a tantrum." */
function isNext(clause: Sentence): boolean {
  return norm(clause, 0) === 'then' || norm(clause, 1) === 'then';
}

function genderAtStart(clause: Sentence): Gender {
  for (const { norm: word } of clause.slice(0, REACH)) {
    const gender = GENDER.get(relative(word));
    if (gender !== undefined) return gender;
  }
  return 'any';
}

/** Somebody outside school, a feeling, or a "him" or "her": more likely what was told than what was seen. */
function mentionsOthers(clause: Sentence): boolean {
  return clause.some(
    ({ norm: word }, at) =>
      isRelative(word) ||
      PERSONS.has(word) ||
      PLURALS.has(word) ||
      FEAR.has(word) ||
      isObjectPronoun(clause, at),
  );
}

/** "Pupil A said his mum was coming. He was rude to staff." */
function isTellerAgain(clause: Sentence, account: Account, next: Sentence | undefined): boolean {
  const pronoun = genderAtStart(clause);
  if (account.people.has(pronoun) || account.people.has('any')) return false;
  if (account.teller.size > 1) return account.byOutsider && has(clause, SCHOOL);
  const isInSchool = has(clause, SCHOOL);
  // "They" are not the one pupil who told it.
  const isOneTeller = account.tellers.size > 0 && ![...account.tellers].some((name) => PLURALS.has(name));
  if (pronoun === 'they' && isOneTeller && !account.teller.has('they') && !isInSchool) return false;
  const isTeller =
    !account.byAdult &&
    account.pupils.size === 0 &&
    (account.teller.size === 0 || account.teller.has(pronoun));
  if (!isTeller && ((!account.byAdult && account.teller.size > 0) || !isInSchool)) return false;
  if (mentionsOthers(clause)) return false;
  // "He was naughty. She hit him.": what comes next shows that it was still the account.
  if (next === undefined) return true;
  const follows = GENDER.has(norm(next, 0)) || isRelative(norm(next, 0));
  return !(follows && next.some((token, at) => HARM.has(token.norm) || isObjectPronoun(next, at)));
}

/** What an "and", "but" or "then" is followed by when the writer takes over: "said no and was rude". */
const WRITER_VERB =
  /^(?:was|were|had|left|got|did|began|became|ran|went|threw|hit|told|said|still|just|continued|(?:\p{L}{2,}ed))$/u;
const JOINS = setOf('and but then so before while');

/** The clause from `start` to `end`. "Told Pupil B his mum was late" is not about Pupil B. */
function afterListener(sentence: Sentence, start: number, from: number, end: number): Sentence {
  const isTold = start === from && TELLING.has(norm(sentence, from - 1));
  return sentence.slice(isTold ? start + (personAt(sentence, from)?.length ?? 0) : start, end);
}

/** Index in the sentence at which the writer takes over from the account that is open from `from` on. */
function endOfAccount(sentence: Sentence, from: number, account: Account, isOpening: boolean): number {
  let start = from;
  let subject = sentence[from + 1] === undefined ? null : subjectOf(sentence.slice(from, from + REACH));
  for (let at = from + 1; at < sentence.length; at += 1) {
    const isJoined = JOINS.has(norm(sentence, at - 1));
    const pause = isPause(sentence, at);
    if (!isJoined && !pause) continue;
    // "..., then she was rude to me".
    const isThen = pause && norm(sentence, at) === 'then';
    const person = personAt(sentence, isThen ? at + 1 : at);
    if (person?.kind === 'writer' && !account.verbatim && !isListening(sentence.slice(at, at + 8))) return at;
    if (!isOpening) continue;
    // "Told the TA she was fat, which was cruel."
    if (pause && norm(sentence, at) === 'which') return at;
    // "He said he was busy and was rude", but not "said R came over and was rude".
    const verb = norm(sentence, at) === 'then' ? at + 1 : at;
    const isTellers =
      !account.byAdult && !account.verbatim && subject?.kind !== 'pupil' && subject?.kind !== 'other';
    if (isJoined && isTellers && WRITER_VERB.test(norm(sentence, verb))) return at;
    if (person === null) continue;
    subject = person;
    if (!pause || person.kind !== 'pronoun' || at < from + 2) continue;
    // "Told me he was leaving, he was aggressive with the door."
    note(account, afterListener(sentence, start, from, at), false);
    start = at;
    let end = at + 1;
    while (end < sentence.length && !isPause(sentence, end)) end += 1;
    const clause = sentence.slice(at, end);
    // "Dad on phone 3.50, he feels that": still the caller.
    if (!hasTeller(clause, clause.length) && isWriterBack(clause, account, undefined)) return at;
  }
  note(account, afterListener(sentence, start, from, sentence.length), false);
  return sentence.length;
}

const LINE_BREAK = /\r\n|\r|\n/g;

/** Whether the writer starts afresh here: a new paragraph, or a line that begins with a time. */
function isNewEntry(sentence: Sentence, gap: string, account: Account): boolean {
  const breaks = gap.match(LINE_BREAK)?.length ?? 0;
  if (breaks === 0) return false;
  if (/^\d/.test(sentence[0]?.raw ?? '') && isTime(sentence[0] as Token)) return true;
  if (breaks === 1) return false;
  const kind = subjectOf(sentence)?.kind;
  return account.verbatim || !(kind === 'relative' || kind === 'pronoun' || kind === 'other');
}

/**
 * The parts of a record that are somebody's account: "In Pupil A's words, ...", the list under
 * "Pupil A said:", what follows "Pupil A said that", and the sentences that carry it on. Without a
 * parser, "he" could also be the pupil in the room, and then a note is missed. That is the smaller harm:
 * rewording a disclosure could damage it.
 *
 * The spans are in order and do not overlap, because each sentence gives at most one.
 */
export function continuedAccounts(document: Document): Span[] {
  const { visible } = document;
  const sentences = sentencesWithInitials(document);
  const spans: Span[] = [];
  let account: Account | null = null;
  let blockEnd = -1;
  let previousEnd = 0;
  for (const [number, sentence] of sentences.entries()) {
    const [first] = sentence;
    const last = sentence.at(-1);
    if (first === undefined || last === undefined) continue;
    const gap = visible.slice(previousEnd, first.start);
    previousEnd = last.end;
    if (first.start < blockEnd) {
      spans.push({ start: first.start, end: last.end });
      continue;
    }
    if (account !== null && isNewEntry(sentence, gap, account)) account = null;

    const label = labelIn(sentence, visible);
    if (label === null && account !== null && !account.verbatim && isNote(sentence)) {
      account = null;
      continue;
    }
    let from = 0;
    let isOpening = false;
    if (label !== null || account === null || isWriterBack(sentence, account, sentences[number + 1])) {
      // The writer's question, after which the account goes on.
      if (label === null && account !== null && isListening(sentence)) continue;
      const opening: Opening | null =
        label ?? reportIn(sentence, visible) ?? tellingIn(sentence) ?? homeIn(sentence);
      // "She said all of them."
      const isMore = subjectOf(sentence)?.kind !== 'writer' && hasTeller(sentence, sentence.length);
      if (opening === null && account !== null && !account.loose && isMore) continue;
      account = opening === null ? null : accountFrom(opening);
      from = opening?.from ?? -1;
      isOpening = true;
      if (account !== null) noteTeller(account, sentence, from);
    } else {
      account.loose = false;
      const again = reportIn(sentence, visible)?.teller;
      if (again?.kind === 'pupil') account.tellers.add(again.name);
    }
    if (account !== null && from !== -1 && from < sentence.length) {
      const to = endOfAccount(sentence, from, account, isOpening);
      const start = sentence[from];
      const end = sentence[to - 1];
      if (start !== undefined && end !== undefined && to > from)
        spans.push({ start: start.start, end: end.end });
      if (to < sentence.length) account = null;
    }
    if (account !== null && !account.verbatim && isLogged(sentence)) account.strong = false;
    const block = headedBlock(sentence, visible);
    if (block !== -1) {
      blockEnd = block;
      account = null;
    }
  }
  return spans;
}
