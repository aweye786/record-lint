import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { curly, EXAMPLE, KINDS, mayBeAccount, segments, summaryLine } from '../playground/model.js';
import { lint } from '../src/lint.js';

const range = (offset: number, length: number) => ({ offset, length });

/** Each piece as [text, covering, ending]. */
const cut = (text: string, ...ranges: ReturnType<typeof range>[]) =>
  segments(text, ranges).map((piece) => [piece.text, piece.covering, piece.ending]);

/** What `lint` found, as the pieces the page would mark. */
const marked = (text: string): string[] =>
  segments(
    text,
    lint(text).map((diagnostic) => diagnostic.range),
  )
    .filter((piece) => piece.covering.length > 0)
    .map((piece) => piece.text);

describe('segments', () => {
  it('gives nothing for empty text', () => {
    expect(segments('', [])).toEqual([]);
  });

  it('gives one unmarked piece when there are no ranges', () => {
    expect(cut('abc')).toEqual([['abc', [], []]]);
  });

  it('cuts around a range, including at both ends of the text', () => {
    expect(cut('one two', range(0, 3), range(4, 3))).toEqual([
      ['one', [0], [0]],
      [' ', [], []],
      ['two', [1], [1]],
    ]);
  });

  it('keeps adjacent ranges apart', () => {
    expect(cut('abcd', range(0, 2), range(2, 2))).toEqual([
      ['ab', [0], [0]],
      ['cd', [1], [1]],
    ]);
  });

  it('splits overlapping ranges into pieces', () => {
    expect(cut('abcdef', range(1, 3), range(2, 3))).toEqual([
      ['a', [], []],
      ['b', [0], []],
      ['cd', [0, 1], [0]],
      ['e', [1], [1]],
      ['f', [], []],
    ]);
  });

  it('handles nested and identical ranges', () => {
    expect(cut('abcd', range(0, 4), range(1, 2), range(1, 2))).toEqual([
      ['a', [0], []],
      ['bc', [0, 1, 2], [1, 2]],
      ['d', [0], [0]],
    ]);
  });

  it('does not depend on the order of the ranges', () => {
    expect(cut('abcd', range(2, 2), range(0, 2))).toEqual([
      ['ab', [1], [1]],
      ['cd', [0], [0]],
    ]);
  });

  it('marks nothing for an empty range, but keeps the other indexes', () => {
    expect(cut('ab', range(0, 0), range(1, 1))).toEqual([
      ['a', [], []],
      ['b', [1], [1]],
    ]);
  });

  it('agrees with lint about offsets after astral characters', () => {
    expect(marked('At 10:15 \u{1f600}\u{1d538} Pupil A was rude \u{1f600}')).toEqual(['rude']);
  });

  it('keeps CRLF, and a phrase that wraps across it', () => {
    const text = 'At 10:15\r\nPupil A stormed\r\nout.\r\n';
    expect(marked(text)).toEqual(['stormed\r\nout']);
    expect(
      segments(
        text,
        lint(text).map((diagnostic) => diagnostic.range),
      )
        .map((piece) => piece.text)
        .join(''),
    ).toBe(text);
  });
});

describe('summaryLine', () => {
  it.each([
    [0, 'Nothing stood out'],
    [1, '1 thing to look at'],
    [4, '4 things to look at'],
  ])('%i', (findings, line) => {
    expect(summaryLine(findings)).toBe(line);
  });
});

describe('curly', () => {
  it.each([
    [`"defiant" is someone's view, not "a fact".`, '“defiant” is someone’s view, not “a fact”.'],
    [`A 6" ruler and the boys' bags`, `A 6" ruler and the boys' bags`],
  ])('%s', (plain, expected) => {
    expect(curly(plain)).toBe(expected);
  });
});

describe('mayBeAccount', () => {
  /** Asks about the word marked with a bar. */
  const ask = (text: string): boolean => mayBeAccount(text.replace('|', ''), text.indexOf('|'));

  it.each([
    'Time: 10:15. Pupil A was |defiant.',
    'Date: 1 May\r\n\r\nTime: 13:15\r\nPupil A was |rude.',
    'I told Pupil A to sit down. He was |rude.',
    'Pupil A was told to line up and was |defiant.',
    'When told to move, Pupil A was |defiant.',
    'Pupil A said no and was |rude.',
    'Pupil B said, “You’re so aggressive,” and Pupil A |stormed out.',
    'I reported this to the office. Pupil A was |rude.',
    'Pupil B told me he was tired. We went in. We did maths. Pupil A was |rude.',
  ])('is false for what the writer saw: %s', (text) => {
    expect(ask(text)).toBe(false);
  });

  it.each([
    'Pupil A explained to me what happened. The man was |violent.',
    'Pupil A told me about it. He was scared. The man was |vile.',
    'Pupil A said: he was |vile to me.',
    'Pupil A said:\r\n\r\nhe was |vile to me.',
    'Pupil A: he was |vile to me.',
    'She confided in me. The man was |violent.',
    'Disclosure from Pupil A. The man is |aggressive.',
    'In her words: the man is |horrible.',
    'I sat with Pupil A. We talked for a while. She was calm. Dad is |violent.',
    'He is |violent to mum.',
  ])('is true for what a child may have said: %s', (text) => {
    expect(ask(text)).toBe(true);
  });
});

describe('the words on the page', () => {
  const html = readFileSync(new URL('../playground/index.html', import.meta.url), 'utf8');
  const visible = html
    .slice(html.indexOf('<body>'))
    .replaceAll(/<!--[\s\S]*?-->|<[^>]+>/g, ' ')
    .replaceAll(/\s+/g, ' ');

  it('opens by saying what it does and that it sends and saves nothing', () => {
    expect(visible).toContain(
      'Paste your write-up. See which words sound like opinion instead of fact. This page does not send or save what you type.',
    );
  });

  it('puts telling the safeguarding lead before the box', () => {
    const lead = html.indexOf('Tell your safeguarding lead now.');
    expect(lead).toBeGreaterThan(0);
    expect(lead).toBeLessThan(html.indexOf('<textarea'));
  });

  it('names the safeguarding line as a section, so that lists of landmarks include it', () => {
    expect(html).toMatch(
      /<section class="first" aria-labelledby="worried">\s*<p class="wrap">\s*<strong id="worried">/,
    );
  });

  it('says it is not a safeguarding tool and has not been checked by an expert', () => {
    expect(visible).toContain('It is not a safeguarding tool.');
    expect(visible).toContain('Nobody with safeguarding experience has checked its suggestions yet.');
  });

  it('says which full names it misses, and does miss them', () => {
    expect(visible).toContain('single names, names in speech marks and names all in capitals');
    const names = (text: string) => lint(`At 10:15 ${text}`, { rules: { 'possible-name': 'warning' } });
    expect(names('Jordan Smith left.')).toHaveLength(1);
    for (const text of ['Jordan left.', 'Pupil B said "Jordan Smith left."', 'JORDAN SMITH left.']) {
      expect(names(text), text).toEqual([]);
    }
  });

  it('uses no linter words', () => {
    const kinds = Object.values(KINDS).map(({ name, about }) => `${name} ${about}`);
    expect([visible.replace('record-lint', ''), ...kinds].join(' ')).not.toMatch(
      /\b(?:errors?|warnings?|findings?|lint(?:er)?|rules?)\b/i,
    );
  });
});

it('uses the example record from examples/', () => {
  const file = readFileSync(new URL('../examples/record.txt', import.meta.url), 'utf8');
  expect(EXAMPLE).toBe(file.replaceAll('\r\n', '\n').trimEnd());
});

it('has something in the example for each main kind of note, and speech that is left alone', () => {
  expect(lint(EXAMPLE).map((diagnostic) => diagnostic.ruleId)).toEqual([
    'vague-time',
    'judgement-word',
    'mind-reading',
    'judgement-word',
  ]);
  expect(EXAMPLE).toContain('"You\'re so aggressive,"');
});
