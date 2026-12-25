import type { Sentence, Token } from '../text/document.js';

const NEGATORS = new Set(
  (
    "not never no non nobody none without neither nor isn't isnt wasn't wasnt weren't werent aren't arent " +
    "didn't didnt doesn't doesnt don't dont hasn't hasnt haven't havent hadn't hadnt won't wont " +
    "wouldn't wouldnt couldn't couldnt can't cant cannot"
  ).split(' '),
);
/** Negators that can be the subject: "nobody was rude", "neither pupil was rude". */
const NEGATIVE_SUBJECTS = new Set(['nobody', 'none', 'neither', 'no']);

/** Words that may sit between a negator and what it negates: "was not being at all rude". */
const FILLERS = new Set(
  (
    'a an the at all in any way be been being very particularly overly physically verbally outwardly really that ' +
    'deliberately intentionally act acted behave behaved seem seemed appear appeared become became get got ' +
    'do it this'
  ).split(' '),
);

/** Words that may sit between a negative subject and what it negates. */
const SUBJECT_FILLERS = new Set(
  'was were is are has had one of them these those pupil pupils child children student students boy boys girl girls'.split(
    ' ',
  ),
);
/** "I do not think he was rude": the denial reaches into what was thought. */
const THINKING = new Set(['think', 'believe', 'sure', 'certain', 'clear']);
const THOUGHT_SUBJECTS = new Set(['he', 'she', 'they', 'it', 'this', 'that']);

const ANSWERING = new Set(['said', 'says', 'replied', 'answered', 'shouted']);

/** Words that end the reach of "did not" towards a later "on purpose". */
const BOUNDARIES = new Set(
  'and but then when while after before until because as so who which time he she they i we'.split(' '),
);
const MAX_OBJECT_WORDS = 3;

/** A bound, so that a long run of fillers cannot cost quadratic time. */
const REACH = 6;

/**
 * Whether the words before `at` negate it. "Not only rude" does not count.
 * With `followsObject`, a verb and its object may come between: "did not push him on purpose".
 */
export function isNegated(sentence: Sentence, at: number, followsObject = false): boolean {
  let objectWords = 0;
  /** Set once a word has been passed that only a negative subject or "not think" can reach over. */
  let needsSubject = false;

  for (let index = at - 1; index >= Math.max(0, at - REACH); index -= 1) {
    const next = sentence[index + 1] as Token;
    if (next.joiner === 'punctuation') return false;
    const word = (sentence[index] as Token).norm;
    const before = sentence[index - 1]?.norm ?? '';

    if (THINKING.has(word)) {
      needsSubject = false;
    } else if (NEGATORS.has(word)) {
      // "He said no in a rude way": an answer, not a negation.
      if (word === 'no' && ANSWERING.has(before)) return false;
      if (!needsSubject || NEGATIVE_SUBJECTS.has(word)) return objectWords === 0 || word !== 'no';
      return false;
    } else if (word === 'or') {
      // "Was not loud or rude": step over the first of the pair.
      if ((sentence[index] as Token).joiner === 'punctuation') return false;
      index -= 1;
    } else if (FILLERS.has(word)) {
      continue;
    } else if (SUBJECT_FILLERS.has(word) || (THOUGHT_SUBJECTS.has(word) && isThought(before))) {
      needsSubject = true;
    } else if (followsObject && !BOUNDARIES.has(word) && objectWords < MAX_OBJECT_WORDS) {
      objectWords += 1;
    } else {
      return false;
    }
  }
  return false;
}

function isThought(word: string): boolean {
  return word === 'that' || THINKING.has(word);
}
