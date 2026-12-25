/** Recognising who a sentence is about, without a parser. */
import type { Sentence, Token } from '../text/document.js';

const PRONOUNS = new Set(
  "he she they he's she's they're he'd she'd they'd they've he'll she'll they'll".split(' '),
);
const PUPIL_NOUNS = new Set(['pupil', 'student', 'child']);
const ARTICLE_NOUNS = new Set(['pupil', 'student', 'child', 'boy', 'girl']);
/** Capitalised abbreviations found in school records that are not initials. */
const ACRONYMS = new Set(
  (
    'TA LSA HLTA SEN SEND SENCO SLT DSL DDSL PE RE IT ICT DT PSHE HOY HOD EHCP EP CP PRU AP ADHD ASD ' +
    'ASC ID OK TV PC AM PM UK KS GCSE BTEC EWO LAC CAMHS PEP IEP'
  ).split(' '),
);

/**
 * Number of tokens, starting at `at`, that refer to a pupil: "he", "Pupil A",
 * "the boy" or initials such as "JS". Zero if none does.
 */
export function pupilReferenceLength(sentence: Sentence, at: number): number {
  const token = sentence[at] as Token;
  const next = sentence[at + 1];
  if (PRONOUNS.has(token.norm)) return 1;
  if (PUPIL_NOUNS.has(token.norm) && next !== undefined && /^(?:\p{Lu}|\p{N}{1,3})$/u.test(next.raw)) {
    return 2;
  }
  if (token.norm === 'the' && next !== undefined && ARTICLE_NOUNS.has(next.norm)) return 2;
  if (/^\p{Lu}{2,3}$/u.test(token.raw) && !ACRONYMS.has(token.raw)) return 1;
  return 0;
}

const ADULTS = new Set(
  (
    "i we i'm we're i've we've i'd we'd i'll we'll staff teacher teachers ta tas adult adults mr mrs ms " +
    'miss mx sir'
  ).split(' '),
);

export function isAdultReference(token: Token): boolean {
  return ADULTS.has(token.norm);
}
