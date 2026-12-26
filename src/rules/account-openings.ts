/** Where somebody else's words start, when a write-up reports them without speech marks. */
import type { Sentence, Token } from '../text/document.js';
import { PERSONS, SAYING, TALKING, TELLING } from './judgement-word.js';
import {
  DETERMINERS,
  GENDER,
  has,
  isAnotherChild,
  isPause,
  isRelative,
  isTime,
  isWriterAt,
  norm,
  OUTSIDERS,
  OWNERS,
  PASSIVES,
  type Person,
  personAt,
  PLURALS,
  PRESENT,
  REACH,
  SCHOOL,
  setOf,
  subjectOf,
  WRITERS,
} from './people.js';
import { endsWithSpeaker, isInstruction, isPronoun, pupilReferenceLength } from './subjects.js';

// How somebody's words are reported.
/** Verbs of saying that are only read here, with common misspellings. */
const MORE_SAYING = setOf(
  'sed siad sais sayin argued argues muttered mutters repeated repeating repeats maintained maintains protested ' +
    'yelled screamed commented remarked raised alleging thinks reckons apparently allegedly heard overheard ' +
    'dictated told responded responds suggested suggests expressed declared announced added remembered remembers',
);
const CALLING_OUT = setOf('shouting screaming yelling muttering mumbling whispering sobbing repeating');
const MORE_TELLING = setOf('tld tole');
/** "They feel the school does not care": an opinion that is openly theirs. */
const HOLDING = setOf('feel feels think believe believes write');
/** What follows is a claim, with or without a clause: "accused G of being a liar", "described him as cocky". */
const CLAIMING = setOf(
  'accused accuses accusing blamed blames described describes according apparently allegedly',
);
const NOT_TELLING = setOf('asked asks slip signed');
const DISCLOSING = setOf(
  'disclosed discloses described describes confided recalled recounted mentioned remembered complained complain complains',
);
const ANSWERS = setOf('yes no ok okay nothing');
const CONTACT = setOf('phone phoned rang emailed texted messaged email voicemail');
const CLAUSE = setOf(
  "that was were is are been being be had has always never keeps there it's would could will can wants hates " +
    "didn't doesn't don't wasn't isn't didnt doesnt dont wasnt isnt seeing hearing",
);

/** Something that holds a person's words: "Pupil A's account", "email from Miss R", "in Mum's view". */
const SOURCES = setOf(
  'account words version statement recollection disclosure testimony voice side view opinion explanation reason ' +
    'complaint concern concerns message email letter note notes voicemail reflection call witness heard feedback comment comments story text handover',
);
/** Without an owner, these are titles of the writer's own notes. */
const TITLES = setOf('account words version statement recollection disclosure testimony voice witness');
/** "My statement" and "the teacher's account" hold the writer's own wording, or a colleague's. */
const STAFF_LABELS = /^(?:my|our|staff|(?:teacher|ta|lsa|supervisor|staff)'s)$/;
const FROM = setOf('from of by with');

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

const RECORDING = setOf('recorded logged noted');
const WISHING = setOf('like asked wants wanted');
export const TO_ME = setOf('me us');
const CAME = setOf('came come went ran rang phoned called emailed wrote stopped managed tried');

/** Whether the verb at `at` can report somebody's words. */
function isReporting(sentence: Sentence, at: number): boolean {
  const word = norm(sentence, at);
  // "Came to tell me that", but not "went to say sorry", which has no clause after it.
  if (/^(?:tell|complain|report)$/.test(word)) {
    return norm(sentence, at - 1) === 'to' && has(sentence.slice(Math.max(0, at - 10), at), CAME);
  }
  // "Asked me to note that he had been rude".
  if (word === 'asked')
    return norm(sentence, at + 2) === 'to' && /^(?:note|record)$/.test(norm(sentence, at + 3));
  // "Came to find me, she was worried".
  if (word === 'came') return has(sentence.slice(at + 1, at + 5), TO_ME);
  // "Dad would like it recorded that".
  if (RECORDING.has(word)) return has(sentence.slice(Math.max(0, at - 6), at), WISHING);
  if (word === 'passed') return norm(sentence, at + 1) === 'on' && norm(sentence, at + 2) === 'that';
  if (NOT_TELLING.has(word)) return false;
  // "Was shouting that he hates school", but not "was shouting and he was rude".
  if (CALLING_OUT.has(word)) return norm(sentence, at + 1) === 'that';
  const isVerb = SAYING.has(word) || TELLING.has(word) || MORE_SAYING.has(word) || MORE_TELLING.has(word);
  return isVerb || HOLDING.has(word) || CLAIMING.has(word) || isOtherSource(sentence, at);
}

/** "Dad on phone, he feels", "Per J, he", "Nan let the office know that". */
function isOtherSource(sentence: Sentence, at: number): boolean {
  const word = norm(sentence, at);
  if (word === 'per') return at < 4 && personAt(sentence, at + 1) !== null;
  if (word === 'know') {
    const from = Math.max(0, at - 5);
    const near = sentence.slice(from, at);
    return near.some(
      ({ norm: before }, step) => /^let(?:s|ting)?$/.test(before) && !isWriterAt(near, step - 1),
    );
  }
  // "Mum rang and Pupil A was rude to her".
  if (norm(sentence, at + 1) === 'and' && pupilReferenceLength(sentence, at + 2) > 1) return false;
  if (!CONTACT.has(word) || /^(?:by|as|because|to)$/.test(norm(sentence, at + 1))) return false;
  const isCaller = [1, 2, 3].some((step) => isRelative(norm(sentence, at - step)));
  return isCaller && !/^(?:was|were|i|we)$/.test(norm(sentence, at - 1));
}

const TELLER_UNKNOWN: Person = { kind: 'other', length: 0, name: '' };

/** Who says what the verb at `verb` reports: the nearest person before it who is not spoken to. */
function tellerOf(sentence: Sentence, verb: number): Person | null {
  if (
    (PASSIVES.has(norm(sentence, verb - 1)) &&
      !RECORDING.has(norm(sentence, verb)) &&
      // "Pupil A was telling me that".
      !/^(?:telling|saying|talking|explaining)$/.test(norm(sentence, verb)) &&
      !CALLING_OUT.has(norm(sentence, verb))) ||
    (verb === 0 && (norm(sentence, 1) === 'by' || norm(sentence, 3) === 'by'))
  ) {
    const next = norm(sentence, verb + 1);
    // "Reported to me by the supervisor".
    if (next === 'to' && norm(sentence, verb + 3) === 'by')
      return personAt(sentence, verb + 4) ?? TELLER_UNKNOWN;
    if (next === 'by') return personAt(sentence, verb + 2) ?? TELLER_UNKNOWN;
    return next === 'that' ? TELLER_UNKNOWN : null;
  }
  // "According to the taxi driver", "I heard from the art teacher that".
  if (/^(?:according|heard)$/.test(norm(sentence, verb)) && /^(?:to|from)$/.test(norm(sentence, verb + 1))) {
    for (let at = verb + 2; at < verb + 6; at += 1) {
      const person = personAt(sentence, at);
      if (person !== null) return person;
    }
  }
  for (let at = verb - 1; at >= Math.max(0, verb - REACH); at -= 1) {
    if (/^(?:to|at|for|with|about|of)$/.test(norm(sentence, at - 1))) continue;
    // "Pupil A" is met at "A" first.
    const isLabel = pupilReferenceLength(sentence, at - 1) === 2;
    const person = personAt(sentence, isLabel ? at - 1 : at);
    if (person !== null) return person.kind === 'writer' ? null : person;
  }
  // "Told mum he was late" leaves out the writer, and "Told me he was late" the child.
  const isToWriter = /^(?:me|us|staff|that)$/.test(norm(sentence, verb + 1));
  return TELLING.has(norm(sentence, verb)) && !isToWriter ? null : TELLER_UNKNOWN;
}

/** "Said that he was", but not "said that in a rude tone". */
function isClauseAfter(sentence: Sentence, that: number): boolean {
  const next = sentence[that + 1];
  return next !== undefined && next.joiner !== 'punctuation' && !/^(?:in|to|at|with|and|so)$/.test(next.norm);
}

/** "R tripped", "he hurt", "her mum hits": somebody, and then a verb. */
function isSubjectAt(sentence: Sentence, at: number): boolean {
  if (/^(?:to|at|for|with|off)$/.test(norm(sentence, at - 1))) return false;
  const person = personAt(sentence, at);
  if (person?.kind === 'writer') return false;
  // "Her tummy hurt".
  const isThing = /^(?:it|there)$/.test(norm(sentence, at));
  if (isThing && norm(sentence, at + 1).endsWith('ly')) return false;
  if (person === null && !isThing && !DETERMINERS.has(norm(sentence, at))) return false;
  const verb = norm(sentence, at + (person?.length ?? (isThing ? 1 : 2)));
  return /(?:ed|ly|s|hit|hurt|bit|threw|took|kept|made|did|got|put|ran|went|came|rang|said|told|sat|stood|fell|broke|left|gave|ate|lost)$/.test(
    verb,
  );
}

/** Whether a verb of saying is followed by a claim. A time may come between: "told me at 12.50 that he". */
function hasClause(sentence: Sentence, verb: number): boolean {
  const word = norm(sentence, verb);
  if (CLAIMING.has(word) || /^(?:came|asked|(?:over)?heard)$/.test(word)) return true;
  if (isOtherSource(sentence, verb)) return true;
  const after = sentence[verb + 1];
  // "When told, he was" is the writer's own.
  if (TELLING.has(word) && after?.joiner === 'punctuation' && isPronoun(after)) return false;
  for (let at = verb + 1; at < Math.min(verb + REACH, sentence.length); at += 1) {
    if (norm(sentence, at) === 'that') return isClauseAfter(sentence, at);
    if (CLAUSE.has(norm(sentence, at)) || (at < verb + 6 && isSubjectAt(sentence, at))) return true;
  }
  return false;
}

/** Where somebody else's words start in a sentence, and who says them. */
export interface Opening {
  /** -1 if the sentence only says that there was something to tell: "Pupil A told me about home." */
  readonly from: number;
  readonly teller: Person;
  readonly loose?: boolean;
  readonly verbatim?: boolean;
  /** The writer asked for it: "I asked what happened." */
  readonly asked?: boolean;
}

/** "The office were rude to her, she says, and nobody rings". */
function hasSpeakerInside(sentence: Sentence): boolean {
  return sentence.some(({ norm: word }, verb) => {
    if (!/^(?:said|says|told|reckons|explained|claims)$/.test(word)) return false;
    // "..., he told the TA."
    const isLast = sentence.length - verb <= 4 && !has(sentence.slice(verb), CLAUSE);
    if (!isLast && !isPause(sentence, verb + 1)) return false;
    return [1, 2].some(
      (length) =>
        verb > length &&
        isPause(sentence, verb - length) &&
        personAt(sentence, verb - length)?.length === length &&
        !isWriterAt(sentence, verb - 1),
    );
  });
}

const MESSAGES = setOf('message email note letter call text voicemail');

export function reportIn(sentence: Sentence, visible: string): Opening | null {
  // In 'he was rude, he said "no"' the speaker belongs to the speech that follows.
  const end = sentence.at(-1)?.end ?? 0;
  const isBeforeSpeech = /^[\s,:]{0,3}\0/.test(visible.slice(end, end + 4));
  const isRest =
    /^(?:and|but)$/.test(norm(sentence, 0)) &&
    norm(sentence, 1) === 'that' &&
    !/^(?:was|is|made|kind|sort|type|behaviour)$/.test(norm(sentence, 2));
  // Speech, and then "and that her uncle is violent". Or "..., he said".
  const hasSpeaker = !isBeforeSpeech && (endsWithSpeaker(sentence) || hasSpeakerInside(sentence));
  if (isRest || hasSpeaker) return { from: 0, teller: TELLER_UNKNOWN };
  // "Message from the support worker, 14:55, that J is".
  const message = sentence
    .slice(0, 8)
    .findIndex(({ norm: word }, at) => MESSAGES.has(word) && /^from$/.test(norm(sentence, at + 1)));
  if (message !== -1) {
    const that = sentence.slice(message, message + REACH + 4).findIndex((token) => token.norm === 'that');
    if (that > 0 && isClauseAfter(sentence, message + that))
      return { from: message + that + 1, teller: personAt(sentence, message + 2) ?? TELLER_UNKNOWN };
  }
  for (const at of sentence.keys()) {
    if (!isReporting(sentence, at)) continue;
    const word = norm(sentence, at);
    if ((word !== 'asked' && isInstruction(sentence, at)) || !hasClause(sentence, at)) continue;
    const teller = tellerOf(sentence, at);
    if (teller === null) continue;
    // "Pupil M heard Pupil N call him". What staff heard is the writer's own.
    if (word.endsWith('heard') && teller.kind !== 'pupil' && !/^from$/.test(norm(sentence, at + 1))) continue;
    if (/^(?:thinks|reckons)$/.test(word) && teller.kind === 'pronoun') continue;
    // "Explained rudely that he was busy": the account starts after "that".
    const words = sentence.slice(at + 1, at + 6);
    const that = words.findIndex((token) => token.norm === 'that');
    const isHow = that > 0 && words.slice(0, that).some((token) => token.norm.endsWith('ly'));
    return { from: isHow ? at + 2 + that : at + 1, teller };
  }
  return null;
}

/** "Social worker called 10.30.": what follows is likely what they said. */
function isCall(sentence: Sentence, verb: number): boolean {
  if (!/^(?:called|rang|phoned|emailed)$/.test(norm(sentence, verb)) || verb === 0) return false;
  const next = sentence[verb + 1];
  if (next !== undefined && !isTime(next) && !/^(?:at|reception|school|in)$/.test(next.norm)) return false;
  const caller = tellerOf(sentence, verb);
  return caller !== null && caller.kind !== 'pupil' && caller.kind !== 'pronoun';
}

/** "Told me about the weekend", "it all came out", "read me the messages". */
const SOMETHING_TOLD =
  /^(?:(?:told|tells) (?:me|us|staff)|came out|(?:showed|show|read) me|(?:talked|talks|talking|spoke|opened|mentioned) (?:about|up))$/;

/** "Began to talk", "asked if she could tell me something", "it came from her cousin that". */
function startsToTalk(sentence: Sentence, verb: number): boolean {
  // Checked first, because it is quick and almost always false.
  if (!/^(?:talk|speak|tell|came)$/.test(norm(sentence, verb))) return false;
  const phrase = [-2, -1, 0, 1].map((step) => norm(sentence, verb + step)).join(' ');
  return /^(?:began|started) \S+ talk|^(?:asked|wanted|needed) to (?:talk|speak|tell) (?:to|with|me|us|staff|someone)$|^\S+ could (?:talk|speak|tell) (?:to|me|us|someone)$|^\S* it came from/.test(
    phrase,
  );
}

const QUESTION =
  /(?:^| )(?:why|what (?:had )?happened|what was (?:wrong|the matter|up)|what the matter was|what (?:had )?(?:gone|went) on)$/;

/** "I asked Pupil A what happened.": the answer may follow with nothing to show that it is one. */
export function askedIn(sentence: Sentence): Opening | null {
  const verb = sentence.findIndex(({ norm: word }) => word === 'asked');
  if (verb === -1 || (verb > 0 && !isWriterAt(sentence, verb - 1))) return null;
  const end = sentence.slice(-5).map(({ norm: word }) => word);
  if (!QUESTION.test(end.join(' '))) return null;
  return { from: -1, teller: personAt(sentence, verb + 1) ?? TELLER_UNKNOWN, asked: true };
}

/** "Pupil A told me about the weekend", "she said yes": something may follow. */
export function tellingIn(sentence: Sentence): Opening | null {
  // Found once, so that a long sentence full of such verbs stays cheap.
  const home = sentence.findLastIndex(
    ({ norm: word }, at) =>
      isRelative(word) || word === 'home' || PERSONS.has(word) || isAnotherChild(sentence, at),
  );
  let loosely: Opening | null = null;
  for (const [verb, { norm: word }] of sentence.entries()) {
    if (isCall(sentence, verb)) return { from: -1, teller: tellerOf(sentence, verb) ?? TELLER_UNKNOWN };
    if (word === 'came' && norm(sentence, verb + 1) === 'in') {
      const visitor = tellerOf(sentence, verb);
      if (visitor?.kind === 'relative') loosely ??= { from: -1, teller: visitor, loose: true };
    }
    const next = norm(sentence, verb + 1);
    const isTold =
      DISCLOSING.has(word) || SOMETHING_TOLD.test(`${word} ${next}`) || startsToTalk(sentence, verb);
    const isTelling = TELLING.has(word);
    if (!isTold && !isTelling && !SAYING.has(word) && !TALKING.has(word)) continue;
    const teller = isWriterAt(sentence, verb - 1) ? null : tellerOf(sentence, verb);
    if (teller === null) continue;
    const isListener = /^(?:me|us|him|her|them|staff)$/.test(next) && !isRelative(norm(sentence, verb + 2));
    // The listener is not who the account is about: "told his mum to go away".
    const listener = !isTelling ? 0 : !isListener && DETERMINERS.has(next) ? 2 : 1;
    if (isTold || verb + 1 + listener <= home) return { from: -1, teller };
    if (ANSWERS.has(next) || verb === sentence.length - 1) loosely ??= { from: -1, teller, loose: true };
  }
  return loosely;
}

/**
 * "His brother is violent.", "It was his stepdad.": what goes on at home is known only from being told, so a
 * sentence about it in the present is part of an account even if nobody is named as the teller.
 */
export function homeIn(sentence: Sentence): Opening | null {
  if (has(sentence, SCHOOL) || sentence.some((_, at) => isWriterAt(sentence, at))) return null;
  const isNamed = /^(?:it|it's)$/.test(norm(sentence, 0)) && personAt(sentence, 2)?.kind === 'relative';
  const kind = subjectOf(sentence)?.kind;
  const isHome =
    (kind === 'relative' || kind === 'other') && (has(sentence, PRESENT) || has(sentence, HAVING));
  return isNamed || isHome ? { from: 0, teller: TELLER_UNKNOWN } : null;
}
const HAVING = setOf('has had');

/** Whether the words before a label's colon name somebody other than the writer: "from Miss R". */
function namesSource(sentence: Sentence, from: number, end: number): boolean {
  // "Notes of a call with the transport office", "Heard at the gate from B's mum".
  const isContact = has(sentence.slice(0, end), CONTACTS);
  for (let at = from; at < Math.min(end, from + 7); at += 1) {
    if (!FROM.has(norm(sentence, at))) continue;
    const next = norm(sentence, at + 1);
    if (/^(?:my|our|me)$/.test(next)) return false;
    if (
      /^from$/.test(norm(sentence, at)) &&
      sentence.slice(at, at + REACH).some((token) => token.norm === 'that')
    )
      return true;
    if (isContact && /^(?:from|with)$/.test(norm(sentence, at))) return true;
    // "Message from the swimming teacher", "notes from chat with V", "notes of what he said".
    for (let step = 1; step <= 4; step += 1) {
      const person = personAt(sentence, at + step);
      if (person !== null) return person.kind !== 'writer';
    }
  }
  return false;
}

/** "From the TA's notes", but not "From my notes". */
function isTakenFrom(before: readonly Token[]): boolean {
  return (
    before.some(({ norm: word }) => /^from$/.test(word)) &&
    !before.some(({ norm: word }) => /^(?:my|our)$/.test(word))
  );
}

const CONTACTS = setOf('call conversation chat meeting heard');

/** The colon or spaced dash that ends a label: "Q's version - P was". */
function endOfLabel(sentence: Sentence, colon: number, visible: string): number {
  const end = Math.min(sentence.length, colon === -1 ? REACH : colon);
  for (let at = 1; at < end; at += 1) {
    if (
      isPause(sentence, at) &&
      /^\s[-–—]\s$/.test(visible.slice(sentence[at - 1]?.end, sentence[at]?.start))
    )
      return at;
  }
  return colon;
}

/**
 * Index from which the sentence is somebody's words because it says so, or -1: "in her own words",
 * "Pupil A's account", "Email from Miss R:", "what Pupil A told me", "as Pupil A put it". It is the
 * sentence length for a title that stands alone, such as "Statement of Pupil X (taken at 11.30)."
 */
function labelEnd(sentence: Sentence, end: number): number {
  for (let at = 0; at < Math.min(sentence.length, REACH); at += 1) {
    const word = norm(sentence, at);
    // "N's was that M was being ridiculous".
    if (word.endsWith("'s") && norm(sentence, at + 1) === 'was' && norm(sentence, at + 2) === 'that') {
      if (!/^(?:it|that|he|she)'s$/.test(word)) return at + 3;
    }
    if (SOURCES.has(word)) {
      // "In her exact words".
      const back = /^(?:exact|own|actual)$/.test(norm(sentence, at - 1)) ? 2 : 1;
      const owner = norm(sentence, at - back);
      const isOwned =
        !/^(?:my|our)$/.test(owner) && (OWNERS.has(owner) || owner.endsWith("'s") || owner === 'pupil');
      const isTaken =
        (at < 4 && namesSource(sentence, at + 1, end === -1 ? sentence.length : end)) ||
        isTakenFrom(sentence.slice(Math.max(0, at - 4), at)) ||
        (/^(?:witness|reflection)$/.test(word) && at === 0) ||
        // "Note found in Pupil A's bag."
        (word === 'note' && /^(?:found|left|written|handed)$/.test(norm(sentence, at + 1))) ||
        // "The twins gave the same story:"
        sentence.slice(Math.max(1, at - 3), at).some((token) => token.norm === 'gave');
      if (!isOwned && !isTaken) continue;
      if (isOwned && [1, 2, 3, 4].some((step) => norm(sentence, at - step) === 'in')) return at + 1;
      // "From the cover teacher's note, he was", "the cover teacher's note reads he was".
      if (isOwned && isPause(sentence, at + 1) && isTakenFrom(sentence.slice(Math.max(0, at - 4), at)))
        return at + 1;
      if (isOwned && norm(sentence, at + 1) === 'reads') return at + 2;
      // "Pupil A's account of the walk home was that", "her account was as follows".
      for (let that = at + 2; that < at + REACH; that += 1) {
        // "Her words were he is a bully".
        const isBare = that === at + 2 && word === 'words' && personAt(sentence, that) !== null;
        if (isBare && /^were$/.test(norm(sentence, at + 1))) return that;
        if (!/^(?:that|as)$/.test(norm(sentence, that))) continue;
        if (/^(?:was|is|were)$/.test(norm(sentence, that - 1))) return that + 1;
      }
      if (end > at) return end;
      const isTitle =
        isTaken && sentence.length <= REACH && !sentence.some((token) => FINITE.has(token.norm));
      if (isTitle) return sentence.length;
    }
    // "Pupil M put it like this:".
    if (word === 'put' && norm(sentence, at + 1) === 'it' && end > at && !isWriterAt(sentence, at - 1))
      return end;
    if (at < 4 && (word === 'what' || word === 'as')) {
      const length = personAt(sentence, at + 1)?.length ?? 0;
      const verb = at + 1 + length;
      if (length === 0 || isWriterAt(sentence, at + 1)) continue;
      if (word === 'what' && (isReporting(sentence, verb) || norm(sentence, verb) === 'told'))
        return verb + 1;
      if (word === 'as' && norm(sentence, verb) === 'put' && norm(sentence, verb + 1) === 'it')
        return verb + 2;
    }
  }
  return -1;
}
export const FINITE = setOf('was were is are has had says said rang came did shows');

/** Whether somebody other than the writer is telling something in the first `end` tokens. */
export function hasTeller(sentence: Sentence, end: number): boolean {
  return sentence.slice(0, end).some(({ norm: word }, verb) => {
    if (verb === 0 || word === 'asked' || word === 'asks') return false;
    if (
      !SAYING.has(word) &&
      !TELLING.has(word) &&
      !TALKING.has(word) &&
      !MORE_SAYING.has(word) &&
      !HOLDING.has(word)
    )
      return false;
    if (isWriterAt(sentence, verb - 1) || PASSIVES.has(norm(sentence, verb - 1))) return false;
    if (norm(sentence, verb + 1) === 'for') return false;
    // "Behaviours reported:" heads the writer's own list.
    if (word !== 'reported') return true;
    return [1, 2].some((length) => personAt(sentence, verb - length)?.length === length);
  });
}

/**
 * "Pupil A: dad is horrible to me" and "Mum: he is always late" are what they said. "Pupil A: rude to
 * staff" is the writer's note about Pupil A.
 */
function speakerLabel(sentence: Sentence, colon: number): boolean {
  if (colon < 1) return false;
  const first = norm(sentence, 0);
  if (colon <= 3 && (isRelative(first) || OUTSIDERS.test(first) || /^(?:mr|mrs|ms|miss)$/.test(first)))
    return true;
  // "Three girls, separately, at 12.15: E is two faced".
  const isGroup = sentence.slice(0, 3).some(({ norm: word }) => PLURALS.has(word));
  if (isGroup && colon < REACH && isSubjectAt(sentence, colon)) return true;
  // In an interview, "A:" is the answer.
  if (colon === 1 && sentence[0]?.raw === 'A') return true;
  const speaker = pupilReferenceLength(sentence, 0);
  const isLetter = colon === 1 && /^\p{Lu}$/u.test(sentence[0]?.raw ?? '');
  if ((speaker === 0 && !isLetter) || colon > speaker + 2) return false;
  // "Pupil A: rude to me" starts with no subject, so only "I", "my" or a relative can make it speech.
  const start = sentence[colon];
  if (start !== undefined && (GENDER.has(start.norm) || isPronoun(start) || /^it$/.test(start.norm)))
    return true;
  // "K: L was being horrible".
  if (DETERMINERS.has(norm(sentence, colon)) || isSubjectAt(sentence, colon)) return true;
  return sentence
    .slice(colon)
    .some(({ norm: word }) => WRITERS.has(word) || /^(?:my|me|our|us)$/.test(word) || isRelative(word));
}

export function labelIn(sentence: Sentence, visible: string): Opening | null {
  const colon = afterColon(sentence, visible);
  // "Reported to me by the supervisor at 1:05: the boys were".
  if (
    /^(?:reported|told|passed)$/.test(norm(sentence, 0)) &&
    sentence.slice(1, 5).some(({ norm: word }) => word === 'by') &&
    colon > 0
  )
    return { from: colon, teller: TELLER_UNKNOWN };
  // "Taken from the lunchtime book, 12.50:", "From talking to the group, it seems".
  const isFrom = /^from$/.test(norm(sentence, 0)) && /^(?:talking|what)$/.test(norm(sentence, 1));
  const isTaken = isTakenFrom(sentence.slice(0, 2)) && norm(sentence, 0) === 'taken';
  if (isFrom || (colon > 3 && isTaken)) {
    return { from: isFrom ? 2 : colon, teller: TELLER_UNKNOWN, verbatim: true };
  }
  const label = labelEnd(sentence, endOfLabel(sentence, colon, visible));
  if (label !== -1) return { from: label, teller: firstPupil(sentence, label), verbatim: true };
  // "Mrs T rang from the breakfast club at 8.20: two of ours were".
  const isCalled = sentence.slice(0, Math.max(0, colon)).some((_, at) => isCallBefore(sentence, at));
  const isLabel = colon !== -1 && (isCalled || hasTeller(sentence, colon) || speakerLabel(sentence, colon));
  return isLabel ? { from: colon, teller: firstPupil(sentence, colon), verbatim: true } : null;
}

function isCallBefore(sentence: Sentence, at: number): boolean {
  if (at > REACH) return false;
  const isWish = RECORDING.has(norm(sentence, at)) && isReporting(sentence, at);
  if (!isWish && !/^(?:called|rang|phoned|emailed|wrote)$/.test(norm(sentence, at))) return false;
  const caller = tellerOf(sentence, at);
  return caller !== null && caller.kind !== 'pupil' && caller.kind !== 'pronoun';
}

function firstPupil(sentence: Sentence, end: number): Person {
  for (let at = 0; at < Math.min(end, REACH); at += 1) {
    const person = personAt(sentence, at);
    if (person?.kind === 'pupil') return person;
  }
  return TELLER_UNKNOWN;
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
export function headedBlock(sentence: Sentence, visible: string): number {
  const last = sentence.at(-1);
  if (last === undefined) return -1;
  // A bound: nothing but a little space comes between the heading and its line break.
  const heading = /^[\s)]{0,3}:[ \t]{0,8}(?:\r\n|\r|\n)/u.exec(visible.slice(last.end, last.end + 16));
  if (sentence.slice(0, 5).some(({ norm: word }) => STAFF_LABELS.test(word))) return -1;
  const isLabel = sentence.length <= 5 && sentence.some(({ norm: word }) => TITLES.has(word));
  if (heading === null) {
    // "Pupil A's disclosure" on a line of its own.
    const isTitle = isLabel && TITLES.has(last.norm);
    const lineBreak = /^[ \t]{0,8}(?:\r\n|\r|\n)\s{0,8}/u.exec(visible.slice(last.end, last.end + 18));
    return isTitle && lineBreak !== null ? endOfBlock(visible, last.end + lineBreak[0].length) : -1;
  }
  if (!isLabel && !hasTeller(sentence, sentence.length) && labelEnd(sentence, sentence.length) === -1) {
    const person = personAt(sentence, 0);
    const isSpeaker = person?.kind === 'pupil' || person?.kind === 'pronoun' || person?.kind === 'relative';
    if (!isSpeaker || person.length !== sentence.length) return -1;
  }
  return endOfBlock(visible, last.end + heading[0].length);
}
