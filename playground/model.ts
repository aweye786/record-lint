/** The parts of the page that need no DOM, so that they can be tested. */
import type { Range, RuleId } from '../src/types.js';

/** Invented. Kept equal to examples/record.txt by a test. */
export const EXAMPLE = `Pupil A was defiant when asked to sit down. He wanted to get a reaction and then stormed out.
Pupil B said, "You're so aggressive," and Pupil A left the room.`;

export interface Segment {
  readonly text: string;
  /** Indexes of the ranges that cover this piece. */
  readonly covering: readonly number[];
  /** Indexes of the ranges that stop at the end of this piece. */
  readonly ending: readonly number[];
}

function add(map: Map<number, number[]>, key: number, value: number): void {
  const values = map.get(key);
  if (values === undefined) map.set(key, [value]);
  else values.push(value);
}

/**
 * Cuts `text` wherever a range starts or ends, so that overlapping ranges can be
 * drawn without nesting. The pieces join back to `text` exactly. Ranges must lie
 * within the text; empty ones, which are about the whole record, mark nothing.
 */
export function segments(text: string, ranges: readonly Pick<Range, 'offset' | 'length'>[]): Segment[] {
  const starts = new Map<number, number[]>();
  const ends = new Map<number, number[]>();
  for (const [index, { offset, length }] of ranges.entries()) {
    if (length === 0) continue;
    add(starts, offset, index);
    add(ends, offset + length, index);
  }

  const cuts = [...new Set([0, ...starts.keys(), ...ends.keys(), text.length])].sort((a, b) => a - b);
  const active = new Set<number>();
  return cuts.slice(1).map((to, i) => {
    const from = cuts[i] ?? 0;
    for (const index of ends.get(from) ?? []) active.delete(index);
    for (const index of starts.get(from) ?? []) active.add(index);
    return { text: text.slice(from, to), covering: [...active], ending: ends.get(to) ?? [] };
  });
}

/**
 * Signs that someone other than the writer is telling. Left out, because they are in most write-ups: "I told
 * him", "was told to", "said no and", labels such as "Time:", and speech marks, which are not checked anyway.
 */
const TELLING = new RegExp(
  [
    String.raw`(?<!\b(?:I|we|was|were|been|being|got|when)\s+)\b(?:` +
      [
        String.raw`(?:told|tells|telling)(?!\s+(?:to|off)\b)`,
        String.raw`(?:said|says|saying)(?!\s+(?:no|yes|nothing|sorry|ok|okay)(?:[,.;]|\s+(?:and|but|in|so|then)\b)|[\s,:]*["“‘'])`,
        String.raw`reported(?!\s+to\s+(?:the|reception|SLT)\b)`,
        'disclosed|confided|revealed|mentioned|explained|stated|described|wrote|whispered|talked',
      ].join('|') +
      String.raw`)\b`,
    String.raw`\bdisclosures?\b|\baccording to\b|\b(?:his|her|their)\s+(?:own\s+)?(?:words|account|version)\b`,
    String.raw`\b(?:pupil|child|student)\s+\w+:\s`,
  ].join('|'),
  'i',
);
/** Staff seldom see these people at home, so a sentence about them may well be what a child said. */
const FAMILY =
  /\b(?:(?:step)?(?:dad|mum|father|mother|brother|sister)|daddy|mummy|nan|gran|grandad|grandma|uncle|aunt(?:ie)?|cousin|parents?|carer|(?:boy|girl)friend|at home)\b/i;
const SENTENCE_END = /[.!?]["”’']?\s+|\s*[\r\n]\s*/;
/** A bound, so that a long write-up with many notes stays quick. */
const LOOK_BACK = 600;

/** Whether the words at `offset` may be part of what a child said: judged by their sentence and the two before. */
export function mayBeAccount(text: string, offset: number): boolean {
  const before = text
    .slice(Math.max(0, offset - LOOK_BACK), offset)
    .split(SENTENCE_END)
    .slice(-3);
  const after = text.slice(offset, offset + LOOK_BACK).split(SENTENCE_END, 1);
  return TELLING.test(before.join('\n')) || FAMILY.test(`${before.at(-1) ?? ''}${after[0] ?? ''}`);
}

/** What each rule is called on the page, for readers who have never met a linter. */
export const KINDS: Readonly<Record<RuleId, { readonly name: string; readonly about: string }>> = {
  'judgement-word': {
    name: 'Opinion word',
    about: 'Words that judge the pupil or guess why they did it, such as “defiant” or “on purpose”.',
  },
  'mind-reading': {
    name: 'Guess about thoughts or feelings',
    about: 'What a pupil thought or felt, written as fact, such as “he wanted to” or “she was angry”.',
  },
  'absolute-language': {
    name: 'Always or never',
    about: 'Words such as “always” and “never” about a pupil, where one record can only show one event.',
  },
  'vague-time': {
    name: 'Missing time',
    about: 'No clock time, lesson or break anywhere in the write-up.',
  },
  'unmatched-quote': {
    name: 'Missing speech mark',
    about: 'A speech mark with no partner, which leaves some words unchecked.',
  },
  'possible-name': {
    name: 'Possible name',
    about: 'Two words with capital letters that may be a full name.',
  },
};

/** The library writes for a terminal, with straight marks. The rest of the page has curly ones. */
export function curly(text: string): string {
  return text.replaceAll(/"([^"]*)"/g, '“$1”').replaceAll(/(?<=\w)'(?=\w)/g, '’');
}

export function summaryLine(findings: number): string {
  if (findings === 0) return 'Nothing stood out';
  return findings === 1 ? '1 thing to look at' : `${String(findings)} things to look at`;
}
