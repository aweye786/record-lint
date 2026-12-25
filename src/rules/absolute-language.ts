import type { Sentence, Token } from '../text/document.js';
import { findPhrases, indexPhrases, spanOf, words, type Match } from './phrases.js';
import { isAdultReference, pupilReferenceLength } from './subjects.js';
import type { Finding, Rule } from './types.js';

type Term = 'generalisation' | 'occasion' | 'never';

const TERMS: readonly (readonly [string, Term])[] = [
  ['always', 'generalisation'],
  ['constantly', 'generalisation'],
  ['continually', 'generalisation'],
  ['continuously', 'generalisation'],
  ['all the time', 'generalisation'],
  ['every time', 'occasion'],
  ['every single time', 'occasion'],
  ['each time', 'occasion'],
  ['never', 'never'],
];
const INDEX = indexPhrases(TERMS.map(([phrase, value]) => ({ words: words(phrase), value })));

const POSSESSIVES = new Set(['his', 'her', 'their']);
const REPORTING = new Set(
  'said says told tells stated explained reported shouted replied claimed'.split(' '),
);
const IRREGULAR_PAST = new Set(
  (
    'came went sat got left did took gave made ran stood brought put began spoke told said found saw ' +
    'returned threw hit broke wrote read'
  ).split(' '),
);
const PERFECT = new Set("has have had he's she's they've they'd".split(' '));

/** Just before the term, these make it a denial: "is not always", "isn't always". */
const NEGATION = /^(?:not|cannot)$|n't$/;

/** Present tense despite the ending: "they never need" generalises. */
const PRESENT_ENDING_ED = /(?:need|feed|seed|heed|weed|bleed|breed|speed|ceed)$/;

/** "He never sat down" reports one event; "he has never sat down" generalises. */
function isSingleEvent(sentence: Sentence, { first, last }: Match<Term>): boolean {
  const verb = sentence[last + 1]?.norm ?? '';
  const regularPast = /\p{L}{2}ed$/u.test(verb) && !PRESENT_ENDING_ED.test(verb);
  const past = IRREGULAR_PAST.has(verb) || regularPast;
  return past && !PERFECT.has(sentence[first - 1]?.norm ?? '');
}

interface Context {
  /** Whether the nearest subject before each token is a pupil. */
  readonly aboutPupil: readonly boolean[];
  /** Index of the first reporting verb, or the sentence length. */
  readonly reportedFrom: number;
}

function contextOf(sentence: Sentence): Context {
  const aboutPupil: boolean[] = [];
  let current = false;
  let hasSubject = false;
  let reportedFrom = sentence.length;

  for (const [index, token] of sentence.entries()) {
    aboutPupil.push(current);
    if (REPORTING.has(token.norm)) reportedFrom = Math.min(reportedFrom, index);
    if (isAdultReference(token)) {
      current = false;
      hasSubject = true;
    } else if (pupilReferenceLength(sentence, index) > 0) {
      current = true;
      hasSubject = true;
    } else if (!hasSubject && POSSESSIVES.has(token.norm)) {
      // "Their behaviour is always ...": nobody else has been named.
      current = true;
    }
  }
  return { aboutPupil, reportedFrom };
}

function applies(sentence: Sentence, match: Match<Term>, { aboutPupil, reportedFrom }: Context): boolean {
  const { first, last, value } = match;
  if (first > reportedFrom) return false;
  if (NEGATION.test(sentence[first - 1]?.norm ?? '')) return false;
  if (value === 'never' && isSingleEvent(sentence, match)) return false;
  if (aboutPupil[first] === true) return true;
  // "Every time he is asked": the pupil comes after.
  const next: Token | undefined = sentence[last + 1];
  return value === 'occasion' && next !== undefined && pupilReferenceLength(sentence, last + 1) > 0;
}

export const absoluteLanguage: Rule = {
  id: 'absolute-language',
  defaultSetting: 'warning',
  summary: '"Always", "never" and similar about a pupil',
  check(document) {
    const findings: Finding[] = [];
    for (const sentence of document.sentences) {
      const matches = findPhrases(sentence, INDEX);
      if (matches.length === 0) continue;
      const context = contextOf(sentence);
      for (const match of matches) {
        if (!applies(sentence, match, context)) continue;
        const span = spanOf(sentence, match.first, match.last);
        const found = document.visible.slice(span.start, span.end).replaceAll(/\s+/gu, ' ');
        findings.push({
          ...span,
          message: `"${found}" turns this record into a general claim about the pupil.`,
          suggestion: 'Say what happened this time, or give the number of times and the period you counted.',
        });
      }
    }
    return findings;
  },
};
