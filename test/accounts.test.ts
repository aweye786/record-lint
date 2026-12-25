/** A child's account must never be marked for rewording. Every sentence is invented. */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { lint } from '../src/lint.js';

const found = (text: string): string[] => lint(`At 10:15 ${text}`).map(({ excerpt }) => excerpt);

describe("a child's account without quotation marks", () => {
  it.each([
    'Pupil A told me that his uncle was violent and horrible to him.',
    'Pupil A told me her brother hit her on purpose.',
    'Pupil A said that Dad is always aggressive.',
    'Pupil A disclosed that Mum is always drunk.',
    'Pupil A stated his dad gets angry and is always violent.',
    'Pupil A told me Mum is horrible and never feeds him, and she is aggressive.',
    'Pupil A said her stepdad is nasty, rude and really vile to her.',
  ])('is left alone: %s', (text) => {
    expect(found(text)).toEqual([]);
  });

  it.each([
    ['Pupil A said his mum was coming and stormed out.', 'stormed out'],
    ['Pupil A said no and was rude to staff.', 'rude'],
    ['Pupil A told Mum to go away and kicked off.', 'kicked off'],
  ])('does not hide what the writer saw: %s', (text, excerpt) => {
    expect(found(text)).toEqual([excerpt]);
  });
});

it('leaves an opinion that is labelled as one', () => {
  expect(found('In my professional opinion this was deliberate.')).toEqual([]);
  expect(found('In my opinion, Pupil A was aggressive.')).toEqual([]);
  expect(found('Pupil A was aggressive.')).toEqual(['aggressive']);
});

it('never advises deleting a feeling or an intention', () => {
  for (const text of ['He was scared.', 'Pupil A hit him on purpose.']) {
    for (const { suggestion } of lint(text)) expect(suggestion).not.toMatch(/remove|leave .* out|delete/i);
  }
});

describe('an account that runs on', () => {
  it.each([
    'Pupil A said dad deliberately burned him.',
    'Pupil A said her father was violent and horrible to her.',
    'Pupil B whispered that her cousin does horrible things to her at night.',
    'He said he wanted to die and that his dad is horrible.',
    'She told me she was scared of her uncle and that he hurt her on purpose.',
    'She told me she was scared and he was violent.',
    'Pupil A told me about home. Dad is aggressive. He is always drunk. She was scared.',
    'Pupil A said dad was mad. He was rude to mum and he hit her.',
    'Pupil A talked about his nasty uncle.',
    'Pupil C described her stepmum as cruel and spiteful.',
  ])('is left alone: %s', (text) => {
    expect(found(text)).toEqual([]);
  });

  it.each([
    'I told his mum about it. He was rude to staff.',
    'Pupil A told his mum to go away. He was rude to staff.',
    'Pupil A told me about home. We went to lunch. He was rude to staff.',
    'Pupil A said he was tired. He was rude to staff.',
  ])('ends where the writer takes over: %s', (text) => {
    expect(found(text)).toEqual(['rude']);
  });
});

it('gives no wording advice about self-harm or wanting to die', () => {
  for (const text of [
    'Pupil A wanted to die.',
    'Pupil A wants to kill himself.',
    'She wanted to hurt herself.',
    'Pupil A has a history of deliberate self-harm.',
  ]) {
    expect(found(text), text).toEqual([]);
  }
});

describe('somebody else telling it, however it is put', () => {
  it.each([
    'Mrs B was told by Pupil A that he was alone and he was scared.',
    'Pupil A told me about his uncle. I asked what he meant. He is violent.',
    'Pupil A told me about his uncle. At night he is violent.',
    'He was scared to go home, he said to me.',
    'Dad on the phone, he feels the office is rude and the teacher is lazy.',
    'Nan let the office know that he was in a vile mood before school.',
    'Per K, the older boy meant to trip him.',
    'Statement from Pupil B, taken 14:20: he was showing off and he was nasty.',
    "From the TA's notes: child was stubborn and wanted the red cup.",
    "They feel the school doesn't care and that he is always blamed.",
    'E and F both say R was horrible to them.',
    'K told me at 12.50 that he was scared of the older boys.',
    'Pupil A said, "I am frightened", and that her uncle is violent.',
  ])('is left alone: %s', (text) => {
    expect(found(text)).toEqual([]);
  });

  it.each([
    ["I can't believe he was rude.", ['rude']],
    ['I asked him to leave. He was rude.', ['rude']],
    ['Mum rang and Pupil A was rude to her.', ['rude']],
    ['And that was rude.', ['rude']],
    ['Nan was rung because he was rude to staff.', ['rude']],
    ['From lunch until 2 he was stubborn.', ['stubborn']],
  ])('does not hide the writer: %s', (text, excerpts) => {
    expect(found(text)).toEqual(excerpts);
  });
});

it('leaves a record of not wanting to live alone', () => {
  for (const text of [
    'Pupil A did not want to be here any more.',
    'Pupil A wanted to not be here any more.',
    'Pupil A wanted to take his own life.',
    'Pupil A felt like killing himself.',
  ]) {
    expect(found(text)).toEqual([]);
  }
});

it('reads plans, places and denials as they are meant', () => {
  for (const text of [
    "He's meant to be in the hall.",
    "She's wanted in the office.",
    'Pupil A made them cross the road.',
    'Pupil A was not trying to be rude.',
    'He did not mean to be rude.',
    'He isnt always late.',
    'He never fought back.',
    'He tripped over nothing and fell.',
    'Counted the petty cash with the office.',
    'Read the greedy caterpillar story.',
  ]) {
    expect(found(text)).toEqual([]);
  }
});

it('finds the everyday phrases staff use', () => {
  expect(found('Two of them were up to no good behind the hall.')).toEqual(['up to no good']);
  expect(found('He pushed Pupil B to get back at him.')).toEqual(['to get back at him']);
  expect(found('Pupil A is bone idle.')).toEqual(['bone idle']);
  expect(found('She was trying it on.')).toEqual(['trying it on']);
  expect(found('He was trying it on in the costume cupboard.')).toEqual([]);
});

it.each(['Mum rang and', 'Per', 'Statement from', 'Pupil A said', 'let me know', 'He was fed up and'])(
  'copes with a record that stops at: %s',
  (text) => {
    expect(() => lint(text)).not.toThrow();
  },
);

it('copes with one enormous sentence', () => {
  expect(() => lint(`JS. ${'a '.repeat(200_000)}`)).not.toThrow();
});

/**
 * Invented write-ups, one on each line, labelled before the rules were run on them. {Braces} hold the writer's
 * own opinion, which should be marked. Nothing else should be, because somebody else said it. A line that
 * starts with "~" is a known mistake, and its test says so if it is ever put right.
 */
describe('invented write-ups with accounts in them', () => {
  const lines = readFileSync(new URL('accounts-corpus.txt', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('#'));

  const check = (line: string): void => {
    const source = line.replaceAll('\\n', '\n');
    const text = source.replaceAll(/[{}]/g, '');
    const opinions = [...source.matchAll(/\{([^}]*)\}/g)].map((match, index) => {
      const start = match.index - 2 * index;
      return { start, end: start + (match[1] ?? '').length };
    });
    const marks = lint(text, { rules: { 'vague-time': 'off' } })
      .filter(({ ruleId }) => ruleId !== 'unmatched-quote')
      .map(({ range }) => ({ start: range.offset, end: range.offset + range.length }));
    const meet = (a: { start: number; end: number }, b: { start: number; end: number }): boolean =>
      a.start < b.end && b.start < a.end;
    expect(marks.filter((mark) => !opinions.some((opinion) => meet(mark, opinion)))).toEqual([]);
    expect(opinions.filter((opinion) => !marks.some((mark) => meet(mark, opinion)))).toEqual([]);
  };

  it.each(lines.filter((line) => !line.startsWith('~')))('%s', check);
  it.fails.each(lines.filter((line) => line.startsWith('~')).map((line) => line.slice(2)))(
    'known: %s',
    check,
  );
});

it('does not take the speaker of the next quotation for the end of an account', () => {
  expect(found('Pupil A was rude, he said "no" and left.')).toEqual(['rude']);
  expect(found('The office was rude to him, he said.')).toEqual([]);
});
