import { describe, expect, it } from 'vitest';

import { lint, RULE_IDS } from '../src/lint.js';
import { continuedAccounts } from '../src/rules/accounts.js';
import { parseDocument } from '../src/text/document.js';
import { scanQuotes } from '../src/text/quotes.js';
import type { Diagnostic, LintOptions } from '../src/types.js';
import { random, type Random } from './random.js';

const EVERY_RULE: LintOptions = { rules: { 'possible-name': 'warning' } };
const CASES = 3000;

/** Words that trigger rules, mixed with apostrophes that are not quotation marks. */
const PLAIN = [
  'Pupil A',
  'he',
  'she',
  'was',
  'angry',
  'rude',
  'defiant',
  'always',
  'never',
  'wanted',
  'to',
  'the',
  'chair',
  'Jordan',
  'Smith',
  "didn't",
  "isn't",
  "o'clock",
  "teacher's",
  "Pupil B's",
  'café',
  'naïve',
  'attention-seeking',
  'earlier',
  'and',
  'left',
  '\u{1F44D}',
  'kicked off',
];
/** Trailing and leading apostrophes, the hard cases for single quotes. */
const APOSTROPHES = ["pupils'", 'boys’', "nothin'", "James'", "'em", '’cause', "o'"];

const PAIRS = {
  straightDouble: ['"', '"'],
  curlyDouble: ['“', '”'],
  straightSingle: ["'", "'"],
  curlySingle: ['‘', '’'],
} as const;
type Style = keyof typeof PAIRS;
const STYLES = Object.keys(PAIRS) as Style[];
const isSingle = (style: Style): boolean => style.endsWith('Single');

function words(r: Random, pool: readonly string[]): string {
  return r
    .times(1, 6, () => r.pick(pool) + r.pick(['', '', '', '', ',', '.']))
    .join(r.pick([' ', ' ', ' ', '\n', '\r\n']))
    .replace(/[,.]$/, '');
}

/** A well-formed quotation, possibly with a quotation of the other family inside. */
function quotation(r: Random, style: Style, depth: number): string {
  const [open, close] = PAIRS[style];
  const pool = [...PLAIN, ...APOSTROPHES];
  let body = words(r, pool);
  if (depth === 0 && r.int(4) === 0) {
    const inner = r.pick(STYLES.filter((other) => isSingle(other) !== isSingle(style)));
    body += ` ${quotation(r, inner, 1)} ${words(r, pool)}`;
  }
  return `${open}${body}${r.pick(['', '.', ',', '!', '?'])}${close}`;
}

interface Generated {
  readonly text: string;
  readonly speech: [number, number][];
}

/** A record together with the positions of the speech that was put into it. */
function record(r: Random, outsideExtra: readonly string[] = ["pupils'", "'em"]): Generated {
  const speech: [number, number][] = [];
  let text = words(r, PLAIN);
  for (let count = r.int(4); count >= 0; count -= 1) {
    text += r.pick([' ', ', ', ': ', '\n', '\r\n\r\n']);
    const quoted = quotation(r, r.pick(STYLES), 0);
    speech.push([text.length, text.length + quoted.length]);
    text += quoted + r.pick([' ', ', ', '. ']) + words(r, [...PLAIN, ...outsideExtra]);
  }
  return { text, speech };
}

/** Characters chosen to upset a scanner, including halves of surrogate pairs. */
const SOUP = [
  'a',
  's',
  'n',
  'i',
  'A',
  'e',
  ' ',
  ' ',
  ' ',
  '\n',
  '\r',
  '\t',
  '.',
  ',',
  '!',
  '-',
  '(',
  ':',
  "'",
  "'",
  '"',
  '‘',
  '’',
  '“',
  '”',
  '«',
  '»',
  '„',
  '‟',
  '‹',
  '›',
  '1',
  '5',
  'é',
  '\u0301',
  '\u0000',
  '\u001b',
  '\u00ad',
  '\u200b',
  '\u2028',
  '\ufeff',
  '\ud83d',
  '\udc4d',
  '\u{1F44D}',
  '中',
  '\u202e',
  'rude ',
  'he was angry ',
  'always ',
  'Jordan Smith ',
  'for no reason ',
  'earlier ',
  '10:15 ',
];
const soup = (r: Random): string => r.times(0, 80, () => r.pick(SOUP)).join('');

function overlaps(diagnostic: Diagnostic, start: number, end: number): boolean {
  const { offset, length } = diagnostic.range;
  return length > 0 && offset < end && offset + length > start;
}

/** Line and column worked out the slow, obvious way, independently of the engine. */
function naivePosition(text: string, offset: number): { line: number; column: number } {
  const lines = text
    .slice(0, offset)
    .replace(/^\ufeff/, '')
    .split(/\r\n|\r|\n/);
  return { line: lines.length, column: Array.from(lines.at(-1) ?? '').length + 1 };
}

function forEachCase<T>(make: (r: Random) => T, check: (value: T, seed: number) => void): void {
  for (let seed = 1; seed <= CASES; seed += 1) check(make(random(seed)), seed);
}

describe('properties over well-formed records', () => {
  it('protects every character of speech', () => {
    forEachCase(
      (r) => record(r),
      ({ text, speech }, seed) => {
        const { quoted } = scanQuotes(text);
        for (const [start, end] of speech) {
          const covered = quoted.some((span) => span.start <= start && span.end >= end);
          expect(covered, `seed ${String(seed)}: ${JSON.stringify(text.slice(start, end))}`).toBe(true);
        }
      },
    );
  });

  it('never reports anything inside speech', () => {
    forEachCase(
      (r) => record(r),
      ({ text, speech }, seed) => {
        for (const diagnostic of lint(text, EVERY_RULE)) {
          const inside = speech.some(([start, end]) => overlaps(diagnostic, start, end));
          expect(inside, `seed ${String(seed)}: ${JSON.stringify(text)}`).toBe(false);
        }
      },
    );
  });

  // Trailing apostrophes are left out of the writer's words here: one of them can
  // extend a single-quoted span. That limit has its own test in quotes.test.ts.
  it('reports the same wording outside speech whatever was said inside it', () => {
    const plainOutside = (r: Random): Generated => record(r, ["'em"]);
    forEachCase(plainOutside, ({ text, speech }, seed) => {
      let replaced = text;
      for (const [start, end] of [...speech].reverse()) {
        replaced = `${replaced.slice(0, start)}"Go away."${replaced.slice(end)}`;
      }
      // vague-time depends on the whole record; offsets move, so compare wording only.
      const found = (value: string): string[] =>
        lint(value, { rules: { 'vague-time': 'off' } }).map((d) => `${d.ruleId} ${d.excerpt}`);
      expect(found(text), `seed ${String(seed)}: ${JSON.stringify(text)}`).toEqual(found(replaced));
    });
  });
});

/** A record with one double quotation mark deleted, the likeliest typing mistake. */
function forgetful(r: Random): Generated {
  const speech: [number, number][] = [];
  const count = 1 + r.int(3);
  const broken = r.int(count);
  const dropOpening = r.int(2) === 0;
  let text = words(r, PLAIN);
  for (let index = 0; index < count; index += 1) {
    const [open, close] = PAIRS[r.pick(['straightDouble', 'curlyDouble'] as const)];
    text += ' ';
    if (index !== broken || !dropOpening) text += open;
    const start = text.length;
    text += words(r, [...PLAIN, ...APOSTROPHES]);
    speech.push([start, text.length]);
    if (index !== broken || dropOpening) text += close;
    text += ` ${words(r, PLAIN)}`;
  }
  return { text, speech };
}

describe('properties over records with a forgotten double quotation mark', () => {
  it('protects every word of speech and says that a mark is unmatched', () => {
    forEachCase(forgetful, ({ text, speech }, seed) => {
      const { quoted, unmatched } = scanQuotes(text);
      for (const [start, end] of speech) {
        const covered = quoted.some((span) => span.start <= start && span.end >= end);
        expect(covered, `seed ${String(seed)}: ${JSON.stringify(text)}`).toBe(true);
      }
      expect(unmatched.length, `seed ${String(seed)}`).toBeGreaterThan(0);
    });
  });
});

describe('properties over arbitrary input', () => {
  const inputs = (r: Random): string =>
    r.int(2) === 0 ? soup(r) : r.times(0, 40, () => String.fromCharCode(r.int(0x10000))).join('');

  it('never throws', () => {
    forEachCase(inputs, (text) => {
      expect(() => lint(text, EVERY_RULE)).not.toThrow();
    });
  });

  it('is deterministic', () => {
    forEachCase(inputs, (text) => {
      expect(lint(text, EVERY_RULE)).toEqual(lint(text, EVERY_RULE));
    });
  });

  it('gives ranges inside the text that match the excerpt, line and column', () => {
    forEachCase(inputs, (text, seed) => {
      for (const diagnostic of lint(text, EVERY_RULE)) {
        const { offset, length, line, column } = diagnostic.range;
        expect(offset).toBeGreaterThanOrEqual(0);
        expect(length).toBeGreaterThanOrEqual(0);
        expect(offset + length).toBeLessThanOrEqual(text.length);
        expect(diagnostic.excerpt).toBe(text.slice(offset, offset + length));
        expect({ line, column }, `seed ${String(seed)}`).toEqual(naivePosition(text, offset));
        expect(RULE_IDS).toContain(diagnostic.ruleId);
      }
    });
  });

  it('keeps quoted spans sorted, separate and in bounds, and reports outside them', () => {
    forEachCase(inputs, (text, seed) => {
      const { quoted } = scanQuotes(text);
      let previousEnd = -1;
      for (const span of quoted) {
        expect(span.start).toBeGreaterThan(previousEnd);
        expect(span.end).toBeGreaterThan(span.start);
        expect(span.end).toBeLessThanOrEqual(text.length);
        previousEnd = span.end;
      }
      for (const diagnostic of lint(text, EVERY_RULE)) {
        // unmatched-quote points at a delimiter, which is the edge of a span.
        if (diagnostic.ruleId === 'unmatched-quote') {
          expect(diagnostic.excerpt).toMatch(/^["“”„‟«»＂″〝〞'‘’‚‛‹›＇`´′]$/);
          continue;
        }
        const inside = quoted.some((span) => overlaps(diagnostic, span.start, span.end));
        expect(inside, `seed ${String(seed)}: ${JSON.stringify(text)}`).toBe(false);
      }
    });
  });
});

/** Words that start, carry on and end somebody's account, in no order that makes sense. */
const ACCOUNT_WORDS = (
  'Pupil A B I he she they his her mum dad uncle J.S. Mrs K said says told me that asked I we heard from by account ' +
  'statement of in words what as put it own version note email rang came to tell according per know let was were is ' +
  'had always rude violent on purpose and but then which when At 10.15 9 DSL logged this not wanted staff class'
).split(' ');
const ACCOUNT_MARKS = [
  ...[
    ' ',
    ' ',
    ' ',
    ' ',
    ' ',
    '. ',
    ', ',
    ': ',
    ' - ',
    '; ',
    '? ',
    '\n',
    '\n\n',
    '\n- ',
    '\r\n',
    ':\n',
    '...',
  ],
  ...[' "', '" ', " '", '(', ')', '\u0000', '\u2014', '.', '\t'],
];

describe("properties over other people's accounts", () => {
  const mix = (r: Random): string => {
    const text = r.times(0, 40, () => r.pick(ACCOUNT_WORDS) + r.pick(ACCOUNT_MARKS)).join('');
    // Often cut off part way through a word.
    return r.int(2) === 0 ? text : text.slice(0, r.int(text.length + 1));
  };

  it('never throws, and gives spans that are in order, separate, not empty and in bounds', () => {
    let count = 0;
    forEachCase(
      (r) => (r.int(5) === 0 ? soup(r) : mix(r)),
      (text, seed) => {
        let previousEnd = 0;
        for (const { start, end } of continuedAccounts(parseDocument(text))) {
          expect(start, `seed ${String(seed)}: ${JSON.stringify(text)}`).toBeGreaterThanOrEqual(previousEnd);
          expect(end, `seed ${String(seed)}: ${JSON.stringify(text)}`).toBeGreaterThan(start);
          previousEnd = end;
          count += 1;
        }
        expect(previousEnd).toBeLessThanOrEqual(text.length);
        expect(() => lint(text, EVERY_RULE)).not.toThrow();
      },
    );
    // Otherwise this would prove nothing.
    expect(count).toBeGreaterThan(1000);
  });
});

describe('cost of accounts', () => {
  it.each([
    'Pupil A said he ',
    'he told me, he was, ',
    'the account of ',
    'it came out ',
    'I asked and he said, ',
    'J.S. ',
  ])('stays roughly linear for "%s"', (unit) => {
    const started = performance.now();
    lint(unit.repeat(20_000), EVERY_RULE);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

describe('cost', () => {
  it.each([
    ['unclosed openers', "'a "],
    ['unclosed double openers', ' "a'],
    ['apostrophes', "don't "],
    ['possessives', "boys' "],
    ['quotations carried on by a later mark', "'a' b kids' and "],
    ['single marks cutting into double quotations', `'a "b' c" `],
    ['single marks cutting into unclosed double quotations', `'a "b' c `],
    ['leading elisions', "'em "],
    ['many findings on one line', 'rude '],
    ['many short paragraphs', 'he was angry.\n\n'],
    ['one very long sentence', 'he always '],
    ['a run of negation fillers', 'deliberately '],
  ])('stays roughly linear for %s', (_, unit) => {
    const started = performance.now();
    lint(unit.repeat(40_000), EVERY_RULE);
    // Generous: a quadratic path takes minutes at this size.
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

describe('cost of single marks that cut into double quotations', () => {
  // One closing double mark at the end once made every opening one search the whole paragraph.
  it.each([
    ['with one mark to close them', `${`'a "b' `.repeat(60_000)}x"`],
    ['with many marks to close them', `'a "b' `.repeat(30_000) + 'x" '.repeat(60_000)],
  ])('stays roughly linear %s', (_, text) => {
    const started = performance.now();
    scanQuotes(text);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('cost of leading elisions', () => {
  // Each of these once searched the rest of the paragraph from every elision.
  it.each([
    ['with only a possessive to close them', `${"'em ".repeat(100_000)}boys' `],
    ['with a new quotation after them', `${"'em ".repeat(100_000)}'x boys' `],
    ['each before a quotation', "'em 'a a' ".repeat(40_000)],
    ['each before two unclosed openers', "'em kids' 'a 'a ".repeat(40_000)],
    ['each before a quotation and a possessive', "'em 'a a' boys' ".repeat(40_000)],
  ])('stays roughly linear %s', (_, text) => {
    const started = performance.now();
    lint(text);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});
