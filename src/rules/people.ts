/** Who is mentioned where in a sentence, for telling an account from the writer's own words. */
import type { Sentence, Token } from '../text/document.js';
import { FAMILY, PERSONS } from './judgement-word.js';
import { isAdultReference, isPronoun, pupilReferenceLength } from './subjects.js';

export const setOf = (list: string): ReadonlySet<string> => new Set(list.split(' '));

// Who a sentence is about.
export const WRITERS = setOf("i we i'd we'd i'm i've we've i'll we'll");
export const DETERMINERS = setOf('the his her their my a an this that these those another');
export const PASSIVES = setOf('was were is been being got gets');
/** Words that may come before the subject: "and he", "then she". */
const LINKS = setOf('and but also then sometimes once when so because apparently');
/** Words that open a phrase before the subject: "On Tuesdays her dad", "When he came back at 1.15 he". */
export const LEAD_INS = setOf(
  'at on in last every after when yesterday once during by before later while until',
);

export type Gender = 'he' | 'she' | 'they' | 'any';
export const GENDER: ReadonlyMap<string, Gender> = new Map([
  ...['he', 'his', 'him', 'hes'].map((word) => [word, 'he'] as const),
  ...['she', 'her', 'shes'].map((word) => [word, 'she'] as const),
  ...['they', 'their', 'them', 'theyre'].map((word) => [word, 'they'] as const),
]);
export const MEN = setOf(
  'dad daddy grandad stepdad brother uncle father stepfather stepbrother grandpa grandfather boyfriend man guy mr sir',
);
export const WOMEN = setOf(
  'mum mummy mom nan nanny grandma stepmum sister aunt auntie mother stepmother stepsister gran granny ' +
    'grandmother girlfriend woman lady mrs miss ms',
);
export const PLURALS = setOf(
  'boys girls kids children pupils students friends parents men women people others brothers sisters carers ' +
    'everyone everybody nobody',
);
/** Grown-ups by what they do: "playworker", "instructor", "parent helper". */
export const OUTSIDERS =
  /^(?:\p{L}*worker|driver|escort|coach|neighbour|childminder|counsellor|landlord|tutor|club|instructor|helper|mentor|officer|leader|visitor|member|grandparents?|prefect)$/u;
const STRANGERS = setOf('nobody everyone everybody friend friends police');

/** "His attitude", "in her own words". */
export const OWNERS = setOf('his her their own');

/** Present tense: these records are written in the past, so it reads as more of the account. */
export const PRESENT = setOf(
  "is are isn't aren't he's she's they're hes shes theyre gets always never does doesn't thinks wants says feels hates",
);
/** Places, people and times in a school day, which show that the writer is back in the room. */
export const SCHOOL = setOf(
  'me my i staff mr mrs ms miss sir ta tas lsa slt hoy teacher receptionist reception supervisor caretaker ' +
    'headteacher lesson class classroom corridor playground hall detention assembly pe maths english science ' +
    'form lunch break office today session',
);
export const norm = (sentence: Sentence, at: number): string => sentence[at]?.norm ?? '';
/** "Mum's boyfriend" names a relative too. */
export const relative = (word: string): string => word.replace(/'(?:s|re|d|ve|ll)$/, '');
export const isRelative = (word: string): boolean => FAMILY.has(relative(word));
export const isWriterAt = (sentence: Sentence, at: number): boolean => WRITERS.has(norm(sentence, at));
export const isPause = (sentence: Sentence, at: number): boolean => sentence[at]?.joiner === 'punctuation';
export const isTime = ({ raw }: Token): boolean => /^\d{1,2}(?:[ap]m)?$/i.test(raw);

/** How far to look for a subject or a clause, so that a long sentence stays cheap. */
export const REACH = 12;

export interface Person {
  readonly kind: 'writer' | 'pronoun' | 'pupil' | 'relative' | 'adult' | 'other';
  readonly length: number;
  /** "A" for "Pupil A", "boy" for "the boy". */
  readonly name: string;
}

/** Who is mentioned at `at`, if anybody. */
export function personAt(sentence: Sentence, at: number): Person | null {
  const token = sentence[at];
  if (token === undefined) return null;
  const word = token.norm;
  if (WRITERS.has(word)) return { kind: 'writer', length: 1, name: '' };
  if (isPronoun(token)) return { kind: 'pronoun', length: 1, name: '' };
  const next = norm(sentence, at + 1);
  if (isRelative(word)) return { kind: 'relative', length: 1, name: relative(word) };
  if (DETERMINERS.has(word) && isRelative(next)) return { kind: 'relative', length: 2, name: relative(next) };
  const length = pupilReferenceLength(sentence, at);
  if (length > 0) return { kind: 'pupil', length, name: sentence[at + length - 1]?.raw ?? '' };
  // "A told me", but not "A boy told me".
  if (token.raw === 'A' && (at === 0 || isPause(sentence, at)) && NAME_VERB.test(next)) {
    return { kind: 'pupil', length: 1, name: 'A' };
  }
  if (isAdultReference(sentence, at)) {
    const isTitled = TITLED.test(word) && /^\p{Lu}/u.test(sentence[at + 1]?.raw ?? '');
    return { kind: 'adult', length: isTitled ? 2 : 1, name: '' };
  }
  return PERSONS.has(word) || STRANGERS.has(word) || OUTSIDERS.test(word)
    ? { kind: 'other', length: 1, name: word }
    : null;
}
const TITLED = /^(?:mr|mrs|ms|miss|mx|dr)$/;
const NAME_VERB = /^(?:was|is|has|had|says|said|told|then|also|always|never|wanted|\p{L}{3,}ed)$/u;

/** The first person in a clause, looking past "and", "then" and a phrase such as "On Tuesdays". */
export function subjectOf(clause: Sentence): Person | null {
  let at = 0;
  while (at < 3 && LINKS.has(norm(clause, at))) at += 1;
  const isLed = LEAD_INS.has(norm(clause, 0));
  const end = isLed ? REACH : at + 4;
  for (; at < end; at += 1) {
    const person = personAt(clause, at) ?? ownerAt(clause, at);
    if (person === null) {
      if (!isLed && !DETERMINERS.has(norm(clause, at)) && /(?:ed|s|was|were)$/.test(norm(clause, at))) break;
      continue;
    }
    return person;
  }
  return null;
}

/** "His attitude", "her table": still about him or her. */
function ownerAt(clause: Sentence, at: number): Person | null {
  const owned = OWNERS.has(norm(clause, at)) ? personAt(clause, at + 1) : null;
  if (owned?.kind === 'other') return owned;
  return OWNERS.has(norm(clause, at)) ? { kind: 'pronoun', length: 1, name: '' } : null;
}

export const has = (clause: Sentence, words: ReadonlySet<string>): boolean =>
  clause.some((token) => words.has(token.norm));

/** "The older boy", "a girl", but not "the boy". */
export function isAnotherChild(clause: Sentence, at: number): boolean {
  return (
    /^(?:boy|girl|lad)s?$/.test(norm(clause, at)) &&
    /^(?:a|an|another|other|older|same|some|two)$/.test(norm(clause, at - 1))
  );
}
