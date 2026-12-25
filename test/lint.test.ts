import { describe, expect, it } from 'vitest';

import { lint, RULE_IDS } from '../src/lint.js';
import { createPositionResolver } from '../src/text/position.js';
import type { LintOptions } from '../src/types.js';
import { AT, flagged } from './helpers.js';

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

  it('can be asked for an earlier place after a later one', () => {
    const positionAt = createPositionResolver('one\ntwo');
    expect(positionAt(5)).toEqual({ line: 2, column: 2 });
    expect(positionAt(1)).toEqual({ line: 1, column: 2 });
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
    [{ extraWords: ['silly'] }, 'needs a phrase and a suggestion'],
    [{ extraWords: [{ phrase: 'silly' }] }, 'needs a phrase and a suggestion'],
  ])('rejects %j', (options, message) => {
    expect(() => lint('', options as unknown as LintOptions)).toThrow(message);
  });

  it('takes an undefined setting as the default', () => {
    const rules = { 'judgement-word': undefined } as unknown as NonNullable<LintOptions['rules']>;
    expect(lint(`${AT}rude`, { rules }).map((d) => d.severity)).toEqual(['error']);
  });

  it.each([undefined, null, 5, Buffer.from('rude')])(
    'says so when the record is not a string: %j',
    (value) => {
      expect(() => lint(value as unknown as string)).toThrow('must be a string');
    },
  );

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
  const found = lint('He was rude, always angry, for no reason.');
  expect(found.map((d) => d.ruleId)).toEqual([
    'vague-time',
    'judgement-word',
    'absolute-language',
    'judgement-word',
  ]);
});

it.each(['At 10:15 children were lining up.', '14:05:22 Pupil A left.', 'At around 1415 Pupil A left.'])(
  'reads the time in: %s',
  (text) => {
    expect(lint(text)).toEqual([]);
  },
);

describe('where an account begins and ends', () => {
  const words = (text: string) => flagged(AT + text, 'judgement-word');

  it('checks the first word after a list of what was said', () => {
    expect(words('Pupil A said:\n- dad is rude.\nRude behaviour followed.')).toEqual(['Rude']);
  });

  it.each([
    // "He" could be either of them.
    'She told him about his nan. He was rude to staff.',
    'He told her he was going home. She was rude to staff.',
    // The speaker comes last.
    'Her uncle is cruel to her, she said to me.',
    'Dad is violent, he whispered.',
    // A relative turns up only in the second sentence.
    'Pupil A told me about the weekend. His uncle came round. He was cruel.',
    // An interview.
    'Q: Who was there?\nA: horrible man from next door.',
  ])('leaves alone: %s', (text) => {
    expect(words(text)).toEqual([]);
  });
});
