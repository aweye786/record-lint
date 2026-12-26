/** Records of self-harm and abuse must never come back with a request to reword them. Every sentence is invented. */
import { describe, expect, it } from 'vitest';

import { lint } from '../src/lint.js';

const found = (text: string): string[] => lint(`At 10:15 ${text}`).map(({ excerpt }) => excerpt);

describe('wording about suicide, self-harm and abuse', () => {
  it.each([
    'Pupil A wanted to take an overdose.',
    'Pupil A cut her arm on purpose.',
    'pupil a wants to die and feels worthless',
    'Pupil A is planning to end his life.',
    'Dad deliberately burned him with a lighter.',
    'Pupil A is terrified of her stepdad.',
    'Pupil A was scared and did not want to go home.',
    'He has been self-harming. It was deliberate.',
    'Her uncle wanted her to keep it secret.',
    'Pupil A thinks he is useless.',
  ])('is left alone: %s', (text) => {
    expect(found(text)).toEqual([]);
  });

  it('still reports wording that waves it away', () => {
    expect(found('Pupil A cut her arm for attention.')).toEqual(['for attention']);
    expect(found('Pupil A hit her head and was being silly.')).toHaveLength(1);
  });

  it('does not silence the rest of the record', () => {
    expect(found('Pupil A cut her arm on the gate. The nurse washed it. Pupil B was rude to me.')).toEqual([
      'rude',
    ]);
    expect(found('Dad was abusive and rude to me at the gate.')).toContain('rude');
  });

  it('stays quick on long text', () => {
    const started = performance.now();
    lint('cut her arm and dad hit him '.repeat(10_000));
    expect(performance.now() - started).toBeLessThan(5000);
  });
});
