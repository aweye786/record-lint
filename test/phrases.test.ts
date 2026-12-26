import { describe, expect, it } from 'vitest';

import { expand, JUDGEMENT_PATTERNS } from '../src/rules/judgement-patterns.js';
import { findPhrases, indexPhrases, type Match } from '../src/rules/phrases.js';
import { parseDocument } from '../src/text/document.js';

/** `values` of the matches in one sentence, for patterns given in order of importance. */
function matches(patterns: Readonly<Record<string, string>>, text: string): Match<string>[] {
  const index = indexPhrases(
    Object.entries(patterns).map(([pattern, value]) => ({ words: [pattern], value })),
  );
  return findPhrases(parseDocument(text).sentences[0] ?? [], index);
}

describe('phrase patterns', () => {
  it('takes the longest phrase, and goes back to a shorter one if the rest does not follow', () => {
    const patterns = { '(loving|loves) it': 'short', 'loving it (|all )so much': 'long' };
    expect(matches(patterns, 'loving it all so much')).toEqual([{ first: 0, last: 4, value: 'long' }]);
    expect(matches(patterns, 'loving it all so loudly')).toEqual([{ first: 0, last: 1, value: 'short' }]);
  });

  it('gives a phrase that two patterns share to the first', () => {
    expect(matches({ '(a|the) fuss': 'first', 'the (fuss|row)': 'second' }, 'the fuss')).toEqual([
      { first: 0, last: 1, value: 'first' },
    ]);
  });

  it('reads an empty choice at either end, and a choice inside a word', () => {
    const patterns = { '{very}rude (|again)': 'ends', 'excuse(|s) for': 'inside' };
    expect(matches(patterns, 'really rude')).toEqual([{ first: 0, last: 1, value: 'ends' }]);
    expect(matches(patterns, 'rude again')).toEqual([{ first: 0, last: 1, value: 'ends' }]);
    expect(matches(patterns, 'excuses for')).toEqual([{ first: 0, last: 1, value: 'inside' }]);
  });

  it('finds the same with patterns as with every phrase written out', () => {
    const patterns = JUDGEMENT_PATTERNS.flatMap((entry) => entry.patterns);
    const written = patterns.flatMap((pattern) =>
      expand(pattern).map((form) => ({
        words: form.split(' ').filter((word) => word !== ''),
        value: pattern,
      })),
    );
    const fromPatterns = indexPhrases(patterns.map((pattern) => ({ words: [pattern], value: pattern })));
    const fromWritten = indexPhrases(written);
    // One long sentence holds them all, so matches that run from one phrase into the next are compared too.
    const [sentence = []] = parseDocument(
      written.map((phrase) => phrase.words.join(' ')).join(' '),
    ).sentences;
    const found = findPhrases(sentence, fromPatterns);
    expect(found.length).toBeGreaterThan(patterns.length);
    expect(found).toEqual(findPhrases(sentence, fromWritten));
  });

  it('opens only the branches that a text reaches', () => {
    const index = indexPhrases([{ words: ['(loving|loves) the (attention|drama)'], value: null }]);
    expect(index.next.size).toBe(0);
    findPhrases(parseDocument('loving the garden').sentences[0] ?? [], index);
    expect(index.next.get('loving')?.next.get('the')?.next.size).toBe(2);
    expect(index.next.get('loves')?.next.size).toBe(0);
  });
});
