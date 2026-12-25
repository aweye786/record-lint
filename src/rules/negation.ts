import type { Sentence, Token } from '../text/document.js';

const NEGATORS = new Set(
  (
    "not never no non nobody without neither nor isn't isnt wasn't wasnt weren't werent aren't arent " +
    "didn't didnt doesn't doesnt don't dont hasn't hasnt haven't havent hadn't hadnt won't wont " +
    "wouldn't wouldnt couldn't couldnt can't cant cannot"
  ).split(' '),
);

/** Words that may sit between a negator and what it negates: "was not being at all rude". */
const FILLERS = new Set(
  (
    'a an the at all in any way be been being very particularly overly physically verbally outwardly really that ' +
    'deliberately intentionally act acted behave behaved seem seemed appear appeared become became get got ' +
    'do it this'
  ).split(' '),
);

/** A bound, so that a long run of fillers cannot cost quadratic time. */
const REACH = 6;
/** How many words may stand between "or" and the negator it carries: "swear at staff or". */
const BEFORE_OR = 3;
/** Verbs that may stand between a negative subject and the word: "Nobody had been". */
const AUXILIARIES = new Set('was were is are has have had would will could can'.split(' '));
/** Words that start a new clause, or turn "not" into something else, before an "or". */
const ENDS_SCOPE = new Set([...AUXILIARIES, 'and', 'but', 'only', 'he', 'she', 'they']);
/** What "no" or "neither" may be said of: "no other pupil was". */
const PEOPLE = new Set(
  (
    'one pupil pupils student students child children boy boys girl girls adult adults person people ' +
    'staff other others them'
  ).split(' '),
);
const NONE = new Set(['none', 'neither']);

/** The word at `index`, or "" if punctuation parts it from the word after it. */
function wordBefore(sentence: Sentence, index: number): string {
  const next = sentence[index + 1] as Token;
  return next.joiner === 'punctuation' ? '' : (sentence[index]?.norm ?? '');
}

/** "not loud or rude", "no shouting or swearing": the negator covers both halves. */
function otherHalfIsNegated(sentence: Sentence, or: number): boolean {
  for (let index = or - 1; index >= Math.max(0, or - BEFORE_OR - 1); index -= 1) {
    const word = wordBefore(sentence, index);
    if (NEGATORS.has(word)) return true;
    if (word === '' || ENDS_SCOPE.has(word)) return false;
  }
  return false;
}

/**
 * Whether the subject of the verb at `verb` is "nobody", "no one", "no pupil",
 * "none of the pupils" or similar.
 */
function hasNegativeSubject(sentence: Sentence, verb: number): boolean {
  let index = verb - 1;
  while (AUXILIARIES.has(wordBefore(sentence, index))) index -= 1;
  const head = wordBefore(sentence, index);
  if (head === 'nobody' || NONE.has(head)) return true;
  if (!PEOPLE.has(head)) return false;
  index -= 1;
  if (wordBefore(sentence, index) === 'other') index -= 1;
  const determiner = wordBefore(sentence, index);
  if (determiner === 'no' || determiner === 'neither') return true;
  if (['the', 'these', 'those'].includes(determiner)) index -= 1;
  return wordBefore(sentence, index) === 'of' && NONE.has(wordBefore(sentence, index - 1));
}

/**
 * Whether the word at `at` is negated. Three forms are read: a negator just
 * before it, allowing some words between ("was not being at all rude"); one
 * carried across "or" ("not loud or rude"); and a negative subject ("Nobody was
 * rude"). "Not only rude" does not count.
 */
export function isNegated(sentence: Sentence, at: number): boolean {
  for (let index = at - 1; index >= Math.max(0, at - REACH); index -= 1) {
    const word = wordBefore(sentence, index);
    if (NEGATORS.has(word)) return true;
    if (word === 'or') return otherHalfIsNegated(sentence, index);
    if (AUXILIARIES.has(word)) return hasNegativeSubject(sentence, index);
    if (!FILLERS.has(word)) return false;
  }
  return false;
}
