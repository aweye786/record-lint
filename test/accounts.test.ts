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
