import { paragraphs, type Span } from './paragraphs.js';
import { scanQuotes, type QuoteScan } from './quotes.js';

/** What separates a token from the one before it in the same sentence. */
export type Joiner = 'space' | 'hyphen' | 'punctuation';

export interface Token extends Span {
  /** As written. */
  readonly raw: string;
  /** Lower case, straight apostrophes, no soft hyphens, composed (NFC). Use this for matching. */
  readonly norm: string;
  readonly joiner: Joiner;
}

/** A run of the writer's own words with no sentence break and no quotation inside. */
export type Sentence = readonly Token[];

export interface Document {
  /**
   * The source with every quoted character replaced by NUL. Offsets are the same
   * as in the source. Rules never receive the source itself.
   */
  readonly visible: string;
  readonly sentences: readonly Sentence[];
  readonly scan: QuoteScan;
}

export const MASK = '\u0000';

const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}\u00ad]*(?:['’`´′][\p{L}\p{N}][\p{L}\p{M}\p{N}\u00ad]*)*/gu;
const ONE_WORD = new RegExp(`^(?:${WORD.source})$`, 'u');
const SENTENCE_BREAK = /[\u0000.!?…;]/u;
const HYPHEN = /^[-‐‑]$/u;
const LINE_BREAK = /\r\n|\r|\n/g;
const COMBINING = /\p{M}/u;

/** Whether the tokeniser would read this as exactly one token. */
export function isWord(value: string): boolean {
  return ONE_WORD.test(value);
}

export function normalise(word: string): string {
  const plain = word
    .toLowerCase()
    .replaceAll(/[’ʼ`´′]/gu, "'")
    .replaceAll('\u00ad', '');
  // An accented letter may be one code point or two, and they must match. Only a
  // word with a combining mark needs composing, and composing every word is slow.
  return COMBINING.test(plain) ? plain.normalize('NFC') : plain;
}

function mask(text: string, quoted: readonly Span[]): string {
  let result = '';
  let copied = 0;
  for (const span of quoted) {
    result += text.slice(copied, span.start) + MASK.repeat(span.end - span.start);
    copied = span.end;
  }
  return result + text.slice(copied);
}

/** `null` means the gap ends the sentence. */
function joinerFor(gap: string): Joiner | null {
  if (SENTENCE_BREAK.test(gap)) return null;
  if (HYPHEN.test(gap)) return 'hyphen';
  const lineBreaks = gap.match(LINE_BREAK)?.length ?? 0;
  const onlySpace = gap.trim() === '';
  if (onlySpace) return lineBreaks > 1 ? null : 'space';
  // A new line that starts with a bullet or other mark starts a new thought.
  return lineBreaks > 0 ? null : 'punctuation';
}

/** "12.50" and "10:15" are one figure, so the mark inside them neither ends a sentence nor pauses it. */
function joinerBetween(visible: string, end: number, start: number): Joiner | null {
  const gap = visible.slice(end, start);
  const isFigure =
    /^[.:]$/.test(gap) && /\d/.test(visible.charAt(end - 1)) && /\d/.test(visible.charAt(start));
  return isFigure ? 'space' : joinerFor(gap);
}

function sentencesIn(visible: string): Sentence[] {
  const sentences: Sentence[] = [];
  let current: Token[] = [];
  let previousEnd = 0;

  for (const block of paragraphs(visible)) {
    for (const match of visible.slice(block.start, block.end).matchAll(WORD)) {
      const start = block.start + match.index;
      const raw = match[0];
      const joiner = current.length === 0 ? null : joinerBetween(visible, previousEnd, start);
      if (joiner === null && current.length > 0) {
        sentences.push(current);
        current = [];
      }
      previousEnd = start + raw.length;
      current.push({
        raw,
        norm: normalise(raw),
        start,
        end: previousEnd,
        joiner: joiner ?? 'space',
      });
    }
    if (current.length > 0) {
      sentences.push(current);
      current = [];
    }
  }
  return sentences;
}

export function parseDocument(text: string): Document {
  const scan = scanQuotes(text);
  const visible = mask(text, scan.quoted);
  return { visible, sentences: sentencesIn(visible), scan };
}
