import type { Sentence, Token } from '../text/document.js';

const setOf = (list: string): ReadonlySet<string> => new Set(list.split(' '));

const NEGATORS = setOf(
  "not never no non nobody none without neither nor isn't isnt wasn't wasnt weren't werent aren't arent " +
    "didn't didnt doesn't doesnt don't dont hasn't hasnt haven't havent hadn't hadnt won't wont " +
    "wouldn't wouldnt couldn't couldnt can't cant cannot shouldn't shouldnt mustn't mustnt",
);

/** Verbs that may stand between a subject and the word: "nobody got rude". */
const LINKING = setOf(
  'be been being act acted behave behaved seem seemed appear appeared become became get got',
);
/** Words that may sit between a negator and what it negates: "was not being at all rude". */
const FILLERS = new Set([
  ...LINKING,
  ...setOf(
    'a an the at all in any way very particularly overly physically verbally outwardly really that ' +
      'deliberately intentionally do it this ' +
      // "Was not trying to be rude", "did not mean to be rude".
      'to trying try mean meant meaning intend intending should',
  ),
]);
const AUXILIARIES = setOf('was were is are has have had would will could can did does');

/** "Said no rudely": an answer, not a negation. */
const ANSWERING = setOf(
  'said says saying replied answered shouted yelled screamed screeched muttered mumbled whispered repeated',
);
/** "No" is an answer before these, too: "told me no in a rude way". */
const NOT_AFTER_NO = setOf('a an the at in it this that do');

/** "I do not think he was rude": the denial reaches into what was thought. */
const THINKING = setOf('think believe sure certain clear');
/** "I can't believe he was rude" says that he was. */
const UNABLE = setOf("can't cant cannot couldn't couldnt");

/** Words that start something new, which an earlier "not" does not reach. */
const BOUNDARIES = setOf(
  'and but or then when while after before until because as so who which time why how what he she they i we',
);
/** Words that start a new clause, or turn "not" into something else, before an "or". */
const ENDS_SCOPE = setOf('and but only he she they');
/** "Did not bring it on purpose" is a guess at a motive. "Did not push him on purpose" denies one. */
const LEFT_UNDONE = setOf('bring answer listen reply respond wear attend sit come');

/** What "no" or "neither" may be said of: "no other pupil was". */
const PEOPLE = setOf(
  'one pupil pupils student students child children boy boys girl girls adult adults person people ' +
    'staff other others them',
);

/** Bounds, so that a long run of words cannot cost quadratic time. */
const REACH = 6;
const MAX_OBJECT_WORDS = 3;
const MAX_SUBJECT_WORDS = 3;
/** How many words may stand between "or" and the negator it carries: "swear at staff or". */
const BEFORE_OR = 3;

/** The word at `index`, or "" if punctuation parts it from the word after it. */
function wordBefore(sentence: Sentence, index: number): string {
  if (index < 0 || (sentence[index + 1] as Token).joiner === 'punctuation') return '';
  return (sentence[index] as Token).norm;
}

/** Whether the negator at `index` denies what follows it, and does not answer or strengthen it. */
function denies(sentence: Sentence, index: number): boolean {
  const word = wordBefore(sentence, index);
  const before = wordBefore(sentence, index - 1);
  // "Sarcastic if not rude".
  if (before === 'if') return false;
  const next = sentence[index + 1] as Token;
  // "Apology given: no", then "Rude to staff" on the next line of a form.
  const isAnswer = word === 'none' || word === 'nobody' || (word === 'no' && index > 0);
  if (isAnswer && /^\p{Lu}[^\p{Lu}]/u.test(next.raw)) return false;
  if (word === 'no') return !ANSWERING.has(before) && !NOT_AFTER_NO.has(next.norm);
  if (word === 'without') {
    // "Did not leave without being rude".
    for (let at = index - 1; at >= Math.max(0, index - REACH); at -= 1) {
      const earlier = wordBefore(sentence, at);
      if (NEGATORS.has(earlier)) return false;
      if (earlier === '' || BOUNDARIES.has(earlier)) break;
    }
  }
  return true;
}

/** Whether the subject ending at `end` is "nobody", "no one", "no other pupil", "none of the pupils" or similar. */
function isNegativeSubject(sentence: Sentence, end: number): boolean {
  let index = end;
  while (AUXILIARIES.has(wordBefore(sentence, index))) index -= 1;
  if (['nobody', 'none', 'neither'].includes(wordBefore(sentence, index))) return true;
  if (!PEOPLE.has(wordBefore(sentence, index))) return false;
  index -= 1;
  if (wordBefore(sentence, index) === 'other') index -= 1;
  const determiner = wordBefore(sentence, index);
  if (determiner === 'no' || determiner === 'neither') return true;
  if (['the', 'these', 'those'].includes(determiner)) index -= 1;
  return (
    wordBefore(sentence, index) === 'of' && ['none', 'neither'].includes(wordBefore(sentence, index - 1))
  );
}

/** Whether the clause whose subject ends at `end` is one that somebody does not think: "I do not think he". */
function isDoubted(sentence: Sentence, end: number): boolean {
  for (let index = end; index >= Math.max(0, end - MAX_SUBJECT_WORDS); index -= 1) {
    const word = wordBefore(sentence, index);
    if (index < end && THINKING.has(word)) {
      let at = index - 1;
      while (at > index - 3 && FILLERS.has(wordBefore(sentence, at))) at -= 1;
      const negator = wordBefore(sentence, at);
      if (word === 'believe' && UNABLE.has(negator)) return false;
      return negator !== 'no' && NEGATORS.has(negator);
    }
    if (word === '' || (index < end && BOUNDARIES.has(word))) return false;
  }
  return false;
}

/** Whether the clause with its verb just after `end` is denied as a whole. */
function isDeniedClause(sentence: Sentence, end: number): boolean {
  return isNegativeSubject(sentence, end) || isDoubted(sentence, end);
}

/** "Not loud or rude", "no shouting or swearing", "nobody was loud or rude": both halves are covered. */
function isOtherHalfDenied(sentence: Sentence, or: number): boolean {
  for (let index = or - 1; index >= Math.max(0, or - BEFORE_OR - 1); index -= 1) {
    const word = wordBefore(sentence, index);
    if (NEGATORS.has(word)) return denies(sentence, index);
    if (AUXILIARIES.has(word)) return isDeniedClause(sentence, index - 1);
    if (word === '' || ENDS_SCOPE.has(word)) return false;
  }
  return false;
}

/**
 * Whether the words before `at` negate it. This walks back over words that may sit
 * in between, and the first word of any other kind decides: a negator ("was not
 * being rude"), "or" ("not loud or rude"), or the verb of a clause with a negative
 * or doubted subject ("nobody was rude", "I do not think he was rude"). "Not only
 * rude" does not count. With `followsObject`, a verb and its object may come
 * between as well: "did not push him on purpose".
 */
export function isNegated(sentence: Sentence, at: number, followsObject = false): boolean {
  let objectWords = 0;
  for (let index = at - 1; index >= Math.max(0, at - REACH); index -= 1) {
    const word = wordBefore(sentence, index);
    if (word === '') return false;
    if (NEGATORS.has(word)) {
      if (objectWords > 0 && (word === 'no' || LEFT_UNDONE.has((sentence[index + 1] as Token).norm)))
        return false;
      return denies(sentence, index);
    }
    if (word === 'or') return isOtherHalfDenied(sentence, index);
    if (AUXILIARIES.has(word)) return isDeniedClause(sentence, index - 1);
    // "Nobody got rude", "no pupil stormed out": the subject stands straight before the verb.
    const beforeVerb = index === at - 1 || LINKING.has((sentence[index + 1] as Token).norm);
    if (beforeVerb && isDeniedClause(sentence, index)) return true;
    if (FILLERS.has(word)) continue;
    if (!followsObject) return false;
    // "Nobody pushed him on purpose", "I do not think he pushed him on purpose".
    if (objectWords > 0 && isDeniedClause(sentence, index)) return true;
    if (BOUNDARIES.has(word) || objectWords === MAX_OBJECT_WORDS) return false;
    objectWords += 1;
  }
  return false;
}
