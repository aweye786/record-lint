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

export function summaryLine(findings: number): string {
  if (findings === 0) return 'Nothing stood out';
  return findings === 1 ? '1 thing to look at' : `${String(findings)} things to look at`;
}
