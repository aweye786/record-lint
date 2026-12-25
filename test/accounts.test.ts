/** A child's account must never be marked for rewording. Every sentence is invented. */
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
