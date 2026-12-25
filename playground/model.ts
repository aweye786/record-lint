/** The parts of the page that need no DOM, so that they can be tested. */
import type { Diagnostic, Range } from '../src/types.js';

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

function count(number: number, noun: string): string {
  return `${String(number)} ${noun}${number === 1 ? '' : 's'}`;
}

export function summaryLine(diagnostics: readonly Pick<Diagnostic, 'severity'>[]): string {
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === 'error').length;
  const warnings = diagnostics.length - errors;
  const parts = [
    ...(errors > 0 ? [count(errors, 'error')] : []),
    ...(warnings > 0 ? [count(warnings, 'warning')] : []),
  ];
  return parts.join(', ') || 'No findings';
}
