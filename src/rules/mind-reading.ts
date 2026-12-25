import type { Sentence, Token } from '../text/document.js';
import { findPhrases, indexPhrases, spanOf, words, type Phrase } from './phrases.js';
import { isAdultReference, pupilReferenceLength } from './subjects.js';
import type { Finding, Rule } from './types.js';

export const EMOTIONS: readonly string[] = (
  'angry upset frustrated anxious jealous bored annoyed furious scared frightened worried embarrassed ' +
  'irritated agitated stressed overwhelmed cross enraged livid'
).split(' ');
const COPULAS = ['was', 'were', 'is', 'are', 'got', 'gets', 'became', 'becomes', 'felt', 'feels'];
const PROVOCATIONS = [
  'wind',
  'annoy',
  'provoke',
  'upset',
  'hurt',
  'intimidate',
  'embarrass',
  'distract',
  'impress',
];
const ATTEMPTS = ['trying to', 'tried to', 'tries to', 'was trying to', 'were trying to', 'is trying to'];
const ADVERBS = new Set(
  (
    'clearly obviously evidently just really then also so very definitely visibly now still getting ' +
    'quite extremely deliberately'
  ).split(' '),
);

const STATES: readonly string[] = [
  ...['wanted', 'wants', 'intended', 'intends', 'meant to', 'means to', 'knew', 'knows', 'thought', 'thinks'],
  ...["didn't want", 'did not want', "doesn't want", 'does not want', "didn't care", 'did not care'],
  ...['felt that', 'felt like', 'hated', 'hates', 'was in a mood', 'was fed up', 'got fed up'],
  ...[
    'was looking for attention',
    'was looking for a reaction',
    'was looking for a fight',
    'was looking for trouble',
  ],
  ...ATTEMPTS.flatMap((attempt) => PROVOCATIONS.map((verb) => `${attempt} ${verb}`)),
];

const STATE_INDEX = indexPhrases<null>(STATES.map((state) => ({ words: words(state), value: null })));
/** Copula and emotion are matched separately so that adverbs can sit between them. */
const EMOTION_SET = new Set(EMOTIONS);
const COPULA_INDEX = indexPhrases<null>(
  COPULAS.map((copula): Phrase<null> => ({ words: [copula], value: null })),
);
/** "he's angry": the copula is inside the subject token. */
const CONTRACTED_COPULA = /'(?:s|re)$/;

/** Words that, just before the subject, show the writer is reporting or hedging. */
const GUARDS = new Set(
  (
    'said says say told tells stated explained reported shouted replied asked if whether think thinks ' +
    'believe seemed seems appeared appears looked looks maybe perhaps possibly'
  ).split(' '),
);
const GUARD_REACH = 3;

function skipAdverbs(sentence: Sentence, from: number): number {
  let index = from;
  while (ADVERBS.has(sentence[index]?.norm ?? '')) index += 1;
  return index;
}

function isGuarded(sentence: Sentence, subject: number): boolean {
  for (let index = subject - 1; index >= Math.max(0, subject - GUARD_REACH); index -= 1) {
    // A comma ends the guard's reach: "When asked, he was angry" is still a claim.
    if ((sentence[index + 1] as Token).joiner === 'punctuation') return false;
    if (GUARDS.has((sentence[index] as Token).norm)) return true;
  }
  return false;
}

/** Index of the last token of a mental-state claim starting at `at`, or -1. */
function claimEnd(
  sentence: Sentence,
  at: number,
  states: ReadonlyMap<number, number>,
  copulas: ReadonlySet<number>,
): number {
  const stateEnd = states.get(at);
  if (stateEnd !== undefined) return stateEnd;
  if (!copulas.has(at)) return -1;
  const emotion = skipAdverbs(sentence, at + 1);
  return EMOTION_SET.has(sentence[emotion]?.norm ?? '') ? emotion : -1;
}

function claimsIn(sentence: Sentence): { first: number; last: number }[] {
  const states = new Map(findPhrases(sentence, STATE_INDEX).map(({ first, last }) => [first, last]));
  const copulas = new Set(findPhrases(sentence, COPULA_INDEX).map(({ first }) => first));
  const claims: { first: number; last: number }[] = [];
  /** Whether an earlier, unguarded pupil reference can carry over "and" or "but". */
  let carried = false;

  for (let at = 0; at < sentence.length; at += 1) {
    const token = sentence[at] as Token;
    const length = pupilReferenceLength(sentence, at);

    if (length > 0) {
      carried = !isGuarded(sentence, at);
      if (!carried) continue;
      const afterSubject = skipAdverbs(sentence, at + length);
      const contracted =
        CONTRACTED_COPULA.test(token.norm) && EMOTION_SET.has(sentence[afterSubject]?.norm ?? '');
      const last = contracted ? afterSubject : claimEnd(sentence, afterSubject, states, copulas);
      if (last !== -1) {
        claims.push({ first: at, last });
        at = last;
      }
    } else if (isAdultReference(token)) {
      carried = false;
    } else if (carried && (token.norm === 'and' || token.norm === 'but')) {
      const verb = skipAdverbs(sentence, at + 1);
      const last = claimEnd(sentence, verb, states, copulas);
      if (last !== -1) {
        claims.push({ first: verb, last });
        at = last;
      }
    }
  }
  return claims;
}

export const mindReading: Rule = {
  id: 'mind-reading',
  defaultSetting: 'warning',
  summary: "A pupil's thoughts or feelings stated as fact",
  check(document) {
    const findings: Finding[] = [];
    for (const sentence of document.sentences) {
      for (const { first, last } of claimsIn(sentence)) {
        const span = spanOf(sentence, first, last);
        const found = document.visible.slice(span.start, span.end).replaceAll(/\s+/gu, ' ');
        findings.push({
          ...span,
          message: `"${found}" states what was in someone's mind as fact.`,
          suggestion: 'Describe what you saw or heard, write "appeared ...", or remove it.',
        });
      }
    }
    return findings;
  },
};
