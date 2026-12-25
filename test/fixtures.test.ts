import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { lint } from '../src/lint.js';

const directory = new URL('./fixtures/', import.meta.url);
const read = (name: string): string => readFileSync(new URL(name, directory), 'utf8');

/** Invented records, each with its expected findings as "line:column rule excerpt". */
const EXPECTED: Record<string, string[]> = {
  'labels.txt': [
    '3:13 judgement-word "defiant"',
    '3:55 judgement-word "stormed out"',
    '3:68 mind-reading "Pupil A\\nwas clearly angry"',
    '4:23 absolute-language "always"',
  ],
  'observed.txt': [],
  'unclosed.txt': ['1:23 unmatched-quote "\\""', '3:26 mind-reading "Pupil A wanted"'],
};

describe('fixtures', () => {
  it('has an expectation for every file', () => {
    expect(readdirSync(directory).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  describe.each(Object.entries(EXPECTED))('%s', (name, expected) => {
    const summarise = (text: string): string[] =>
      lint(text).map((d) => {
        const excerpt = JSON.stringify(d.excerpt.replaceAll('\r\n', '\n'));
        return `${String(d.range.line)}:${String(d.range.column)} ${d.ruleId} ${excerpt}`;
      });

    it('gives the expected findings', () => {
      expect(summarise(read(name))).toEqual(expected);
    });

    it('gives the same lines and columns with CRLF endings', () => {
      expect(summarise(read(name).replaceAll('\n', '\r\n'))).toEqual(expected);
    });
  });
});
