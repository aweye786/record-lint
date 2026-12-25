import type { Sentence, Token } from '../text/document.js';
import { findPhrases, indexPhrases, spanOf, words, type Match } from './phrases.js';
import {
  adultPronouns,
  isAdultReference,
  isInstruction,
  isPupilPossessive,
  pupilReferenceLength,
  reportedFrom,
  sentencesWithInitials,
} from './subjects.js';
import type { Finding, Rule } from './types.js';

/**
 * `general` is a claim in any tense. `repeated` and `occasion` can also describe
 * one incident ("was constantly tapping"), so they count in the present only.
 * `forever` counts in "is forever calling out", but not in "took forever".
 */
type Term = 'general' | 'repeated' | 'occasion' | 'never' | 'forever';

const TERMS: readonly (readonly [string, Term])[] = [
  ['always', 'general'],
  ['allways', 'general'],
  ['constantly', 'repeated'],
  ['continually', 'repeated'],
  ['continuously', 'repeated'],
  ['all the time', 'repeated'],
  ['all of the time', 'repeated'],
  ['every single lesson', 'repeated'],
  ['every single day', 'repeated'],
  ...[
    'non stop',
    'nonstop',
    'endlessly',
    'relentlessly',
    'perpetually',
    'day in day out',
    'day after day',
  ].map((phrase) => [phrase, 'repeated'] as const),
  ...['at every opportunity', 'every chance he gets', 'every chance she gets', 'every chance they get'].map(
    (phrase) => [phrase, 'repeated'] as const,
  ),
  // "Uses a laptop every lesson" is a routine, so what happens is part of the phrase.
  ...['this', 'it', 'the same', 'the same thing', 'like this'].flatMap((what) =>
    ['lesson', 'day', 'week', 'morning', 'break', 'lunchtime'].map(
      (when) => [`${what} every ${when}`, 'repeated'] as const,
    ),
  ),
  ['forever', 'forever'],
  ['every time', 'occasion'],
  ['everytime', 'occasion'],
  ['every single time', 'occasion'],
  ['each time', 'occasion'],
  ['never', 'never'],
];
const INDEX = indexPhrases(TERMS.map(([phrase, value]) => ({ words: words(phrase), value })));

const set = (list: string): ReadonlySet<string> => new Set(list.split(' '));

const POSSESSIVES = set('his her their');
/** Weaker than the shared list of reporting verbs, but enough for this rule. */
const ALSO_REPORTING = set('shouted replied asked reminded');
const IRREGULAR_PAST = set(
  'came went sat got left did took gave made ran stood brought put began spoke told said found saw ' +
    'returned threw hit broke wrote read had kept felt knew thought ate drank rang sent paid wore swore held ' +
    'lost heard meant let bit fell caught shook slept woke chose hid hurt cut shut bent spat swung stuck sang ' +
    'drew drove flew grew lay led meant met rode rose sold spent stole swam taught tore understood won ' +
    'fought became bought dealt dug fed forgot froze lent rang slid sought swept wept',
);
const PERFECT = set("has have had he's she's they've they'd hes shes theyve hasn't haven't hadn't");
/** After these, a word such as "told" is a participle and not a past event. */
const PRESENT_AUXILIARIES = set(
  "is are am be been being gets get has have he's she's they're hes shes theyre",
);
const LINKS = set('is are was were has have had been be being');
/** "He must never be left alone": an instruction or a plan. */
const MODALS = set("should must mustn't shouldn't shall ought to");

/** Just before the term, these make it a denial: "is not always", "isn't always". */
const NEGATION =
  /^(?:not|cannot|(?:is|are|was|were|do|does|did|has|have|had|wo|ca|would|could|should)nt)$|n't$/;

/** Present tense despite the ending: "they never need" generalises. */
const PRESENT_ENDING_ED = /(?:need|feed|seed|heed|weed|bleed|breed|speed|ceed)$/;

/** "Actually", "even": words that can sit beside a verb without changing its tense. */
const isAdverb = (word: string): boolean => /^(?:even|once|also|just|then|still)$|\p{L}{2}ly$/u.test(word);

const EVIDENCE = set('register registers records log logs data tracker cpoms sims');
const SHOWING = /^show(?:s|ed|ing)?$/;

/** How far to look for a verb or a subject. Bounds keep a long sentence linear. */
const REACH = 5;

function isPastVerb(sentence: Sentence, at: number): boolean {
  const word = sentence[at]?.norm ?? '';
  if (word === 'was' || word === 'were') return true;
  const regular = /\p{L}{2}ed$/u.test(word) && !PRESENT_ENDING_ED.test(word);
  if (!regular && !IRREGULAR_PAST.has(word)) return false;
  let before = at - 1;
  while (before > at - REACH && isAdverb(sentence[before]?.norm ?? '')) before -= 1;
  return !PRESENT_AUXILIARIES.has(sentence[before]?.norm ?? '');
}

/** "He never sat down" reports one event; "he has never sat down" generalises. */
function isSingleEvent(sentence: Sentence, { first, last }: Match<Term>): boolean {
  const before = sentence[first - 1]?.norm ?? '';
  // "He was never out of my sight."
  if (before === 'was' || before === 'were') return true;
  let verb = last + 1;
  while (verb < last + REACH && isAdverb(sentence[verb]?.norm ?? '')) verb += 1;
  return !PERFECT.has(before) && isPastVerb(sentence, verb);
}

/** "Was constantly tapping", "every time I asked, he laughed". */
function isWithinIncident(sentence: Sentence, { first, last }: Match<Term>): boolean {
  if (PERFECT.has(sentence[first - 1]?.norm ?? '')) return false;
  for (let at = Math.max(0, first - REACH); at <= last + REACH && at < sentence.length; at += 1) {
    if ((at < first || at > last) && isPastVerb(sentence, at)) return true;
  }
  return false;
}

interface Context {
  /** Whether the nearest subject before each token is a pupil. */
  readonly aboutPupil: readonly boolean[];
  /** Tokens that end a reference to a pupil. */
  readonly pupilEnds: ReadonlySet<number>;
  /** Tokens such as "his" and "Pupil A's". */
  readonly owners: ReadonlySet<number>;
  /** Index from which the sentence reports what someone said or a document shows. */
  readonly sourcedFrom: number;
}

function contextOf(sentence: Sentence, adults: ReadonlySet<Token>): Context {
  const aboutPupil: boolean[] = [];
  const pupilEnds = new Set<number>();
  const owners = new Set<number>();
  let current = false;
  let hasSubject = false;
  let hasEvidence = false;
  let sourcedFrom = reportedFrom(sentence);

  for (const [index, token] of sentence.entries()) {
    aboutPupil.push(current);
    if (EVIDENCE.has(token.norm)) hasEvidence = true;
    if (
      (ALSO_REPORTING.has(token.norm) && !isInstruction(sentence, index)) ||
      (hasEvidence && SHOWING.test(token.norm))
    ) {
      sourcedFrom = Math.min(sourcedFrom, index);
    }
    const length = adults.has(token) ? 0 : pupilReferenceLength(sentence, index);
    if (length > 0) {
      pupilEnds.add(index + length - 1);
      current = true;
      hasSubject = true;
    } else if (adults.has(token) || isAdultReference(sentence, index)) {
      current = false;
      hasSubject = true;
    } else if (isPupilPossessive(sentence, index)) {
      owners.add(index);
      current = true;
      hasSubject = true;
    } else if (POSSESSIVES.has(token.norm)) {
      owners.add(index);
      // "Their behaviour is always ...": nobody else has been named.
      if (!hasSubject) current = true;
    }
  }
  return { aboutPupil, pupilEnds, owners, sourcedFrom };
}

/** Whether "is always" and similar belong to the pupil, and not to "the gate, which is always locked". */
function isLinkedToPupil(sentence: Sentence, first: number, { pupilEnds, owners }: Context): boolean {
  let at = first - 1;
  while (at > first - REACH && isAdverb(sentence[at]?.norm ?? '')) at -= 1;
  if (/^(?:which|that|it|there|it's)$/.test(sentence[at]?.norm ?? '')) return false;
  if (!LINKS.has(sentence[at]?.norm ?? '')) return true;
  while (at > first - REACH && LINKS.has(sentence[at]?.norm ?? '')) at -= 1;
  if (pupilEnds.has(at) || /^(?:and|but|or|who)$/.test(sentence[at]?.norm ?? '')) return true;
  return [at, at - 1, at - 2, at - 3].some((index) => owners.has(index));
}

/** Health, disability, faith and diet: reasons that make "never eats nuts" a fact to keep. */
const LASTING_REASONS = set(
  'allergy allergies allergic intolerant intolerance coeliac asthma asthmatic eczema epilepsy epileptic seizures ' +
    'diabetes diabetic autism autistic adhd dyslexia dyspraxia mutism hearing deaf sight vision blind palsy ' +
    'dystrophy condition diagnosis disability medical medication sensory grommets injury surgery operation ' +
    'arthritis hypermobility religion religious faith muslim jewish witnesses hindu sikh christian halal kosher vegetarian ' +
    'vegan ramadan disease syndrome plan',
);
const HAVING = set(
  'wear wears use uses carry carries has have take takes need needs keep keeps bring brings require requires ' +
    'arrives goes go sits sit works work travels travel eats eat walks walk gets get',
);
/** Aids, medicine, religious dress and a supporting adult. */
const AIDS = set(
  'wheelchair frame walker splint splints brace braces hearing glasses band bracelet inhaler epipen autoinjector ' +
    'insulin tablets medication medicine cream pump monitor defenders hijab headscarf turban patka kippah kara ' +
    'lanyard interpreter signer catheter tube cushion makaton overlay overlays pass adult assistant ta lsa keyworker 1 adults',
);
/** How a pupil gets to school and home, and what they eat: a routine and not a fault. */
const ROUTINES = set('home taxi minibus bus dinners sandwiches sister brother siblings');
const NAGGING = set('attention reminding telling chasing nagging to the');
const SUPPORTED = set('supported accompanied supervised escorted assisted helped collected left');
const FACT_REACH = 10;

/** "Always wears a medical band", "never eats nuts because of an allergy": standing facts, to be kept. */
function isStandingFact(sentence: Sentence, { first, last, value }: Match<Term>): boolean {
  if (value !== 'general' && value !== 'never') return false;
  const verb = sentence[last + 1]?.norm ?? '';
  // "Is always supported by a one-to-one", "is never left without an adult".
  if (LINKS.has(sentence[first - 1]?.norm ?? '') && SUPPORTED.has(verb)) return true;
  const after = sentence.slice(last + 1, last + 1 + 2 * FACT_REACH).map(({ norm }) => norm);
  if (after.some((word) => LASTING_REASONS.has(word))) return true;
  // "Always needs two staff for transfers", but not "always needs reminding".
  if (value === 'general' && /^(?:needs?|requires?)$/.test(verb)) return !NAGGING.has(after[1] ?? '');
  if (!HAVING.has(verb)) return false;
  const near = after.slice(0, FACT_REACH);
  return near.some(
    (word, at) =>
      AIDS.has(word) ||
      (ROUTINES.has(word) && !near.includes('late')) ||
      (word === 'one' && near[at + 1] === 'to' && near[at + 2] === 'one'),
  );
}

function applies(sentence: Sentence, match: Match<Term>, context: Context): boolean {
  const { first, last, value } = match;
  if (first > context.sourcedFrom) return false;
  const before = sentence[first - 1]?.norm ?? '';
  if (NEGATION.test(before) || MODALS.has(before) || MODALS.has(sentence[first - 2]?.norm ?? ''))
    return false;
  // "He can always come to me", "he is never to be left alone".
  if (value === 'general' && /^(?:can|could|may)$/.test(before)) return false;
  if (LINKS.has(before) && sentence[last + 1]?.norm === 'to') return false;
  if (isStandingFact(sentence, match)) return false;
  if (value === 'forever' && !(LINKS.has(before) && (sentence[last + 1]?.norm ?? '').endsWith('ing')))
    return false;
  if (value === 'never' && isSingleEvent(sentence, match)) return false;
  if ((value === 'repeated' || value === 'occasion') && isWithinIncident(sentence, match)) return false;
  if (context.aboutPupil[first] === true) return isLinkedToPupil(sentence, first, context);
  // "Every time he is asked": the pupil comes after.
  return (
    value === 'occasion' && sentence[last + 1] !== undefined && pupilReferenceLength(sentence, last + 1) > 0
  );
}

export const absoluteLanguage: Rule = {
  id: 'absolute-language',
  defaultSetting: 'warning',
  summary: '"Always", "never" and similar about a pupil',
  check(document) {
    const findings: Finding[] = [];
    const sentences = sentencesWithInitials(document);
    const adults = adultPronouns(sentences);
    for (const sentence of sentences) {
      const matches = findPhrases(sentence, INDEX);
      if (matches.length === 0) continue;
      const context = contextOf(sentence, adults);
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
