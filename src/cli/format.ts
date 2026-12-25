/**
 * Human and JSON reports. Records are untrusted input, so anything from them or
 * from a file name is stripped of control characters before reaching a terminal.
 */
import type { Diagnostic } from '../types.js';

export interface FileReport {
  readonly file: string;
  readonly text: string;
  readonly diagnostics: readonly Diagnostic[];
}

/** C0, DEL, C1 and the characters that reorder text on screen. Tab is allowed. */
const UNSAFE = /(?!\t)[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
const ZERO_WIDTH = /[\p{Mn}\p{Me}\p{Cf}]/u;
const WIDE =
  /[\p{Emoji_Presentation}\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/u;

/** Widest slice of a line shown either side of the start of a finding, in code points. */
const CONTEXT = 40;

export function printable(value: string): string {
  return value.replaceAll(UNSAFE, '\ufffd');
}

/** Spaces that line up under `prefix` in a terminal. Tabs are kept as tabs. */
function padding(prefix: string): string {
  let result = '';
  for (const character of prefix) {
    if (character === '\t') result += '\t';
    else if (!ZERO_WIDTH.test(character)) result += WIDE.test(character) ? '  ' : ' ';
  }
  return result;
}

function carets(marked: string): string {
  return '^'.repeat(Math.max(1, padding(marked).replaceAll('\t', ' ').length));
}

const isLineBreak = (character: string): boolean => character === '\n' || character === '\r';

/** The line holding the finding, cut to a window, with carets underneath. */
function sourceExcerpt(text: string, diagnostic: Diagnostic): string[] {
  const { offset, length, line } = diagnostic.range;
  if (length === 0) return [];

  // Look no further than the window needs (two UTF-16 units for each code point),
  // or many findings on one long line would cost quadratic time.
  const reach = 2 * (CONTEXT + 1);
  let from = offset;
  while (from > 0 && offset - from < reach && !isLineBreak(text.charAt(from - 1))) from -= 1;
  let to = offset;
  while (to < text.length && to - offset < length + reach && !isLineBreak(text.charAt(to))) to += 1;

  // Cut in code points, so a surrogate pair is never split.
  const head = Array.from(text.slice(from, offset).replace(/^\ufeff/, ''));
  const tail = Array.from(text.slice(offset, to));
  const before = (head.length > CONTEXT ? '...' : '') + head.slice(-CONTEXT).join('');
  const markedLength = Array.from(text.slice(offset, Math.min(offset + length, to))).length;
  const shown = Math.max(markedLength, CONTEXT);
  const marked = tail.slice(0, markedLength).join('');
  const after = tail.slice(markedLength, shown).join('') + (tail.length > shown ? '...' : '');

  const gutter = String(line);
  return [
    `  ${gutter} | ${printable(before + marked + after)}`,
    `  ${' '.repeat(gutter.length)} | ${padding(printable(before))}${carets(printable(marked))}`,
  ];
}

function count(number: number, noun: string): string {
  return `${String(number)} ${noun}${number === 1 ? '' : 's'}`;
}

export function totals(reports: readonly FileReport[]): { errorCount: number; warningCount: number } {
  const all = reports.flatMap((report) => report.diagnostics);
  const errorCount = all.filter((diagnostic) => diagnostic.severity === 'error').length;
  return { errorCount, warningCount: all.length - errorCount };
}

export function formatHuman(reports: readonly FileReport[]): string {
  const output: string[] = [];
  for (const { file, text, diagnostics } of reports) {
    for (const diagnostic of diagnostics) {
      const { line, column } = diagnostic.range;
      output.push(
        `${printable(file)}:${String(line)}:${String(column)}: ${diagnostic.severity} ${diagnostic.ruleId}: ${printable(diagnostic.message)}`,
        ...sourceExcerpt(text, diagnostic),
        `  help: ${printable(diagnostic.suggestion)}`,
        '',
      );
    }
  }
  const { errorCount, warningCount } = totals(reports);
  output.push(`${count(errorCount, 'error')}, ${count(warningCount, 'warning')}`);
  return `${output.join('\n')}\n`;
}

/** What `JSON.stringify` leaves raw that could still act on a terminal. */
const UNESCAPED = /[\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

const escape = (character: string): string => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`;

export function formatJson(reports: readonly FileReport[]): string {
  const files = reports.map(({ file, diagnostics }) => ({ file, diagnostics }));
  const json = JSON.stringify({ files, ...totals(reports) }, null, 2);
  // These can only occur inside strings, where the escape means the same thing.
  return `${json.replaceAll(UNESCAPED, escape)}\n`;
}
