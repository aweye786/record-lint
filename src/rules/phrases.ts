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

/** First word to the phrases starting with it, longest first. */
export type PhraseIndex<T> = ReadonlyMap<string, readonly Phrase<T>[]>;

export function words(phrase: string): string[] {
  return phrase
    .split(/[\s\-‐‑]+/u)
    .filter((word) => word !== '')
    .map(normalise);
}

export function indexPhrases<T>(phrases: Iterable<Phrase<T>>): PhraseIndex<T> {
  const index = new Map<string, Phrase<T>[]>();
  for (const phrase of phrases) {
    const first = phrase.words[0];
    if (first === undefined) continue;
    const bucket = index.get(first);
    if (bucket === undefined) index.set(first, [phrase]);
    else bucket.push(phrase);
  }
  for (const bucket of index.values()) {
    bucket.sort((a, b) => b.words.length - a.words.length);
  }
  return index;
}

function matchesAt<T>(sentence: Sentence, at: number, phrase: Phrase<T>): boolean {
  return phrase.words.every((word, offset) => {
    const token: Token | undefined = sentence[at + offset];
    return token?.norm === word && (offset === 0 || token.joiner !== 'punctuation');
  });
}

/** Leftmost, longest, non-overlapping matches. */
export function findPhrases<T>(sentence: Sentence, index: PhraseIndex<T>): Match<T>[] {
  const matches: Match<T>[] = [];
  for (let at = 0; at < sentence.length; at += 1) {
    const token = sentence[at] as Token;
    const phrase = index.get(token.norm)?.find((candidate) => matchesAt(sentence, at, candidate));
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
