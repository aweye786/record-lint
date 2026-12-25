/** Multi-word matching over tokens, on whole words only. */
import { normalise, type Sentence, type Token } from '../text/document.js';

export interface Phrase<T> {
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

/** The next word to what can follow it. A tree, so that a long list costs no more to search than a short one. */
export interface PhraseIndex<T> {
  next?: Map<string, PhraseIndex<T>>;
  /** Set where a phrase ends. The first of several equal phrases wins. */
  phrase?: Phrase<T>;
}

export function words(phrase: string): string[] {
  return phrase
    .split(/[\s\-‐‑]+/u)
    .filter((word) => word !== '')
    .map(normalise);
}

export function indexPhrases<T>(phrases: Iterable<Phrase<T>>): PhraseIndex<T> {
  const index: PhraseIndex<T> = {};
  for (const phrase of phrases) {
    if (phrase.words.length === 0) continue;
    let node = index;
    for (const word of phrase.words) {
      node.next ??= new Map();
      let next = node.next.get(word);
      if (next === undefined) node.next.set(word, (next = {}));
      node = next;
    }
    node.phrase ??= phrase;
  }
  return index;
}

/** The longest phrase that starts at `at`. A phrase does not run on past a comma or a full stop. */
function longestAt<T>(sentence: Sentence, at: number, index: PhraseIndex<T>): Phrase<T> | undefined {
  let longest: Phrase<T> | undefined;
  let node: PhraseIndex<T> | undefined = index;
  for (let offset = 0; ; offset += 1) {
    const token: Token | undefined = sentence[at + offset];
    if (token === undefined || (offset > 0 && token.joiner === 'punctuation')) return longest;
    node = node.next?.get(token.norm);
    if (node === undefined) return longest;
    longest = node.phrase ?? longest;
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
    const phrase = longestAt(sentence, at, index);
    if (phrase === undefined) continue;
    const last = at + phrase.words.length - 1;
    matches.push({ first: at, last, value: phrase.value });
    at = last;
  }
  return matches;
}

/** The source span of a match, taken from the tokens so it can never include a quote. */
export function spanOf(sentence: Sentence, first: number, last: number): { start: number; end: number } {
  return { start: (sentence[first] as Token).start, end: (sentence[last] as Token).end };
}
