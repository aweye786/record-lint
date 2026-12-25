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

/** Whether the words before `at` negate it. "Not only rude" does not count. */
export function isNegated(sentence: Sentence, at: number): boolean {
  for (let index = at - 1; index >= Math.max(0, at - REACH); index -= 1) {
    const next = sentence[index + 1] as Token;
    if (next.joiner === 'punctuation') return false;
    const word = (sentence[index] as Token).norm;
    if (NEGATORS.has(word)) return true;
    if (!FILLERS.has(word)) return false;
  }
  return false;
}
