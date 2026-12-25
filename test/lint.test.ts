import { describe, expect, it } from 'vitest';

import { lint, RULE_IDS } from '../src/lint.js';
import type { LintOptions } from '../src/types.js';

const rangesOf = (text: string) =>
  lint(text, { rules: { 'vague-time': 'off' } }).map((d) => [d.range.line, d.range.column, d.range.offset]);

describe('positions', () => {
  it.each([
    ['LF', 'one\ntwo rude', [[2, 5, 8]]],
    ['CRLF', 'one\r\ntwo rude', [[2, 5, 9]]],
    ['lone CR', 'one\rtwo rude', [[2, 5, 8]]],
    ['blank lines', '\r\n\r\nrude', [[3, 1, 4]]],
    ['accented letters', 'café naïve rude', [[1, 12, 11]]],
    ['decomposed accent counts as two', 'cafe\u0301 rude', [[1, 7, 6]]],
    // One code point, two UTF-16 units: the column counts 1 and the offset 2.
    ['astral characters', '\u{1F44D} rude', [[1, 3, 3]]],
    ['byte order mark', '\ufeffrude', [[1, 1, 1]]],
    ['tab', '\trude', [[1, 2, 1]]],
  ])('%s', (_, text, expected) => {
    expect(rangesOf(text)).toEqual(expected);
  });

  it('gives a range that covers a phrase wrapped with CRLF', () => {
    const [diagnostic] = lint('at 10:15 for no\r\nreason');
    expect(diagnostic).toMatchObject({ excerpt: 'for no\r\nreason', range: { offset: 9, length: 14 } });
  });
});

describe('options', () => {
  const text = 'He was angry and rude.';

  it('has these defaults', () => {
    expect(lint(text).map((d) => [d.ruleId, d.severity])).toEqual([
      ['vague-time', 'warning'],
      ['mind-reading', 'warning'],
      ['judgement-word', 'error'],
    ]);
  });

  it('can switch rules off and change severity', () => {
    const result = lint(text, {
      rules: { 'vague-time': 'off', 'mind-reading': 'error', 'judgement-word': 'warning' },
    });
    expect(result.map((d) => [d.ruleId, d.severity])).toEqual([
      ['mind-reading', 'error'],
      ['judgement-word', 'warning'],
    ]);
  });

  it.each([
    [{ rules: { nonsense: 'off' } }, 'Unknown rule: nonsense'],
    [{ rules: { 'vague-time': 'loud' } }, 'Invalid setting for vague-time'],
    [{ extraWords: [{ phrase: ' - ', suggestion: '' }] }, 'must be words'],
    [{ extraWords: [{ phrase: 'p.e.', suggestion: '' }] }, 'must be words'],
  ])('rejects %j', (options, message) => {
    expect(() => lint('', options as unknown as LintOptions)).toThrow(message);
  });

  it('does not change what it is given', () => {
    const options: LintOptions = Object.freeze({
      rules: Object.freeze({ 'vague-time': 'off' as const }),
      extraWords: Object.freeze([Object.freeze({ phrase: 'x', suggestion: 'y' })]),
    });
    expect(() => lint(text, options)).not.toThrow();
  });

  it('has unique rule ids', () => {
    expect(new Set(RULE_IDS).size).toBe(RULE_IDS.length);
  });
});

it('orders diagnostics by position', () => {
  const offsets = lint('He was rude, always angry, for no reason.').map((d) => d.range.offset);
  expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
});

it.each(['At 10:15 children were lining up.', '14:05:22 Pupil A left.', 'At around 1415 Pupil A left.'])(
  'reads the time in: %s',
  (text) => {
    expect(lint(text)).toEqual([]);
  },
);
