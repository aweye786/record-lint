import type { Sentence } from '../text/document.js';
import { JUDGEMENT_WORDS, type JudgementEntry } from './judgement-words.js';
import { isNegated } from './negation.js';
import { findPhrases, indexPhrases, spanOf, words, type Phrase } from './phrases.js';
import type { Finding, Rule } from './types.js';

interface Entry {
  readonly kind: JudgementEntry['kind'] | 'custom';
  readonly suggestion: string;
  readonly literalBefore?: readonly string[];
}

const BUILT_IN: readonly Phrase<Entry>[] = JUDGEMENT_WORDS.flatMap((entry) =>
  entry.forms.map((form) => ({ words: words(form), value: entry })),
);
const BUILT_IN_INDEX = indexPhrases(BUILT_IN);

const EXPLANATION: Record<Entry['kind'], string> = {
  character: 'describes character, not an action',
  motive: 'guesses at a motive',
  loaded: 'colours the action instead of describing it',
  custom: 'is on your list of words to avoid',
};

function isLiteral(sentence: Sentence, last: number, { literalBefore }: Entry): boolean {
  const next = sentence[last + 1];
  if (next === undefined || next.joiner === 'punctuation') return false;
  return literalBefore?.includes(next.norm) ?? false;
}

export const judgementWord: Rule = {
  id: 'judgement-word',
  defaultSetting: 'error',
  summary: 'Labels and motives instead of observed actions',
  check(document, { extraWords }) {
    const index =
      extraWords.length === 0
        ? BUILT_IN_INDEX
        : indexPhrases<Entry>([
            ...extraWords.map(({ phrase, suggestion }) => ({
              words: words(phrase),
              value: { kind: 'custom' as const, suggestion },
            })),
            ...BUILT_IN,
          ]);

    const findings: Finding[] = [];
    for (const sentence of document.sentences) {
      for (const { first, last, value } of findPhrases(sentence, index)) {
        if (isLiteral(sentence, last, value) || isNegated(sentence, first)) continue;
        const span = spanOf(sentence, first, last);
        const found = sentence
          .slice(first, last + 1)
          .map((token) => token.raw)
          .join(' ');
        findings.push({
          ...span,
          message: `"${found}" ${EXPLANATION[value.kind]}.`,
          suggestion: value.suggestion,
        });
      }
    }
    return findings;
  },
};
