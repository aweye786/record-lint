/** Multi-word matching over tokens, on whole words only. */
import { normalise, type Sentence, type Token } from '../text/document.js';
import { openFirstChoice } from './judgement-patterns.js';

export interface Phrase<T> {
  /** Lower case words, or a whole pattern from judgement-patterns.ts as one item. */
  readonly words: readonly string[];
  readonly value: T;
}

export interface Match<T> {
  /** Index of the first matched token. */
  readonly first: number;
  /** Index of the last matched token. */
  readonly last: number;
  readonly value: T;
}

/**
 * The next word to what can follow it. A tree, so that a long list costs no more to search than a short one.
 *
 * The patterns stand for tens of thousands of phrases and a record uses a handful, so a branch grows when a
 * text first reaches it. Until then it only holds what is left of each pattern that leads there.
 */
export interface PhraseIndex<T> {
  /** In the order given. Emptied into `next` and `end` by `grow`. */
  rest: { readonly pattern: string; readonly value: T }[];
  readonly next: Map<string, PhraseIndex<T>>;
  /** Set where a phrase ends. The first of several equal phrases wins. */
  end?: { readonly value: T };
}

export function words(phrase: string): string[] {
  return phrase
    .split(/[\s\-‐‑]+/u)
    .filter((word) => word !== '')
    .map(normalise);
}

export function indexPhrases<T>(phrases: Iterable<Phrase<T>>): PhraseIndex<T> {
  const rest = Array.from(phrases, ({ words, value }) => ({ pattern: words.join(' '), value }));
  return { rest, next: new Map() };
}

/** A whole first word, and what follows it. In "excuse(|s)" the word runs into a choice, so it is not whole. */
const FIRST_WORD = /^ *([^ ({]+)(?: (.*))?$/u;

/** Sorts what is left of each phrase by its next word, opening choices only as far as that takes. */
function grow<T>(node: PhraseIndex<T>): void {
  const take = (pattern: string, value: T): void => {
    const [, word, rest = ''] = FIRST_WORD.exec(pattern) ?? [];
    if (word !== undefined) {
      let branch = node.next.get(word);
      if (branch === undefined) node.next.set(word, (branch = { rest: [], next: new Map() }));
      branch.rest.push({ pattern: rest, value });
      return;
    }
    const options = openFirstChoice(pattern);
    if (options === null) node.end ??= { value };
    else for (const option of options) take(option, value);
  };
  for (const { pattern, value } of node.rest) take(pattern, value);
  node.rest = [];
}

/** The longest phrase that starts at `at`. A phrase does not run on past a comma or a full stop. */
function longestAt<T>(sentence: Sentence, at: number, index: PhraseIndex<T>): Match<T> | undefined {
  let longest: Match<T> | undefined;
  let node = index;
  for (let last = at; ; last += 1) {
    const token: Token | undefined = sentence[last];
    if (token === undefined || (last > at && token.joiner === 'punctuation')) return longest;
    if (node.rest.length > 0) grow(node);
    const next = node.next.get(token.norm);
    if (next === undefined) return longest;
    node = next;
    if (node.rest.length > 0) grow(node);
    if (node.end !== undefined) longest = { first: at, last, value: node.end.value };
  }
}

/** The "A" in "Pupil A", which is not the start of "a menace". */
function isPupilLabel(sentence: Sentence, at: number): boolean {
  return sentence[at]?.raw === 'A' && /^(?:pupil|student|child)$/.test(sentence[at - 1]?.norm ?? '');
}

/** Leftmost, longest, non-overlapping matches. */
export function findPhrases<T>(sentence: Sentence, index: PhraseIndex<T>): Match<T>[] {
  const matches: Match<T>[] = [];
  for (let at = 0; at < sentence.length; at += 1) {
    if (isPupilLabel(sentence, at)) continue;
    const match = longestAt(sentence, at, index);
    if (match === undefined) continue;
    matches.push(match);
    at = match.last;
  }
  return matches;
}

/** The source span of a match, taken from the tokens so it can never include a quote. */
export function spanOf(sentence: Sentence, first: number, last: number): { start: number; end: number } {
  return { start: (sentence[first] as Token).start, end: (sentence[last] as Token).end };
}
