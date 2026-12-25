/** Recognising who a sentence is about, without a parser. */
import type { Document, Sentence, Token } from '../text/document.js';

const set = (list: string): ReadonlySet<string> => new Set(list.split(' '));

/** Includes the forms people type without an apostrophe. */
const PRONOUNS = set(
  "he she they he's she's they're he'd she'd they'd they've he'll she'll they'll hes shes theyre theyve",
);
const PUPIL_NOUNS = set('pupil student child');
const PLURAL_NOUNS = set('pupils students children boys girls kids lads learners');
const SINGLE_NOUNS = set('pupil student child boy girl kid lad learner');
/** Short words and abbreviations found in capitals in school records that are not initials. */
const ACRONYMS = set(
  'TA LSA HLTA SEN SEND SENCO SLT DSL DDSL PE RE IT ICT DT PSHE HOY HOD EHCP EP CP PRU AP ADHD ASD ' +
    'ASC ID OK TV PC AM PM UK KS GCSE BTEC EWO LAC CAMHS PEP IEP ' +
    'HT DHT AHT MDS LSP LSO ECT NQT PPA EAL OT CT FS RS MFL GP NHS FA HR WC ' +
    'AND BUT NOT WAS HIS HER HIM THE NO SO TO IN ON AT IS IT OR IF AS MR MRS MS DR',
);

/** Words that a single capital letter belongs to, so that it is not somebody's initial. */
const BEFORE_LETTER = set(
  'pupil student child mr mrs ms miss mx dr sir room class block group set team table year yr form plan unit option ' +
    'question part door gate hall site section stage key vitamin hepatitis grade level corridor staff ta',
);

/** "Pupil A", "Child 2", "Student JS": the word after the noun. */
const LABEL = /^(?:\p{Lu}{1,3}|\p{N}{1,3})$/u;

/**
 * Number of tokens, starting at `at`, that refer to a pupil: "he", "Pupil A",
 * "the boy", "girls" or initials such as "JS". Zero if none does.
 */
export function pupilReferenceLength(sentence: Sentence, at: number): number {
  const token = sentence[at];
  if (token === undefined) return 0;
  const next = sentence[at + 1];
  if (PRONOUNS.has(token.norm)) return 1;
  if (PUPIL_NOUNS.has(token.norm) && next !== undefined && LABEL.test(next.raw)) return 2;
  if (token.norm === 'the' && next !== undefined && isPupilNoun(next)) return 2;
  if (isPupilNoun(token)) return 1;
  if (/^\p{Lu}{2,3}$/u.test(token.raw) && !ACRONYMS.has(token.raw)) return 1;
  // "K told me", but not "Room K", "Mrs K" or the words "I" and "A".
  if (/^[B-HJ-Z]$/.test(token.raw) && !BEFORE_LETTER.has(sentence[at - 1]?.norm ?? '')) return 1;
  return 0;
}

function isPupilNoun(token: Token): boolean {
  return SINGLE_NOUNS.has(token.norm) || PLURAL_NOUNS.has(token.norm);
}

export function isPronoun(token: Token): boolean {
  return PRONOUNS.has(token.norm);
}

/** "Pupil A's": the pupil owns what comes next. */
export function isPupilPossessive(sentence: Sentence, at: number): boolean {
  const token = sentence[at] as Token;
  const before = sentence[at - 1];
  if (/^(?:pupil|student|child|boy|girl)'s$/.test(token.norm)) return true;
  return (
    before !== undefined &&
    PUPIL_NOUNS.has(before.norm) &&
    /^(?:\p{Lu}{1,3}|\p{N}{1,3})['’]s$/u.test(token.raw)
  );
}

const WRITER = set("i we i'm we're i've we've i'd we'd i'll we'll");
/** Adults, by the pronoun that can stand for them. */
const SHE = set('mrs ms miss mum mother nan gran grandma lady');
const HE = set('mr sir dad father grandad');
const THEY = set('staff teachers tas adults parents carers supervisors');
const ANY_ADULT = set(
  'teacher ta adult mx dr parent carer guardian supervisor headteacher hlta lsa senco mds mdsa ht dht aht nurse ' +
    'caretaker',
);
/** "He had to miss break" is not about Miss anybody. */
const BEFORE_VERB_MISS = set("to will would must can could may might not didn't did");

export function isWriter(token: Token): boolean {
  return WRITER.has(token.norm);
}

function isThirdPersonAdult(sentence: Sentence, at: number): boolean {
  const word = (sentence[at] as Token).norm;
  if (word === 'miss' && BEFORE_VERB_MISS.has(sentence[at - 1]?.norm ?? '')) return false;
  return SHE.has(word) || HE.has(word) || THEY.has(word) || ANY_ADULT.has(word);
}

export function isAdultReference(sentence: Sentence, at: number): boolean {
  return isWriter(sentence[at] as Token) || isThirdPersonAdult(sentence, at);
}

/** What usually follows "her" when it stands for a person and not an owner. */
const AFTER_OBJECT_HER = set(
  'and but to that if why when because so as at in on with from for out off up away',
);

export function isObjectPronoun(sentence: Sentence, at: number): boolean {
  const word = (sentence[at] as Token).norm;
  if (word === 'him' || word === 'them') return true;
  const next = sentence[at + 1];
  return word === 'her' && (next === undefined || AFTER_OBJECT_HER.has(next.norm));
}

function pronounFor(adult: string): 'he' | 'she' | 'they' | 'any' {
  if (SHE.has(adult)) return 'she';
  if (HE.has(adult)) return 'he';
  return THEY.has(adult) ? 'they' : 'any';
}

/**
 * The pronouns that more likely stand for an adult than a pupil: "Mum rang. She
 * was worried." The nearest person mentioned decides. If that is an adult whose
 * pronoun does not match, it is the pupil. If the adult could be either ("the
 * TA"), it is the pupil only when the pupil has already been called the same.
 */
export function adultPronouns(sentences: readonly Sentence[]): ReadonlySet<Token> {
  const adults = new Set<Token>();
  let nearest: { readonly pronoun: string; sentence: number } | null = null;
  let pupilSentence = -1;
  let pupilPronoun = '';

  for (const [number, sentence] of sentences.entries()) {
    for (const [at, token] of sentence.entries()) {
      if (isPronoun(token)) {
        const pronoun = /^(?:she|they|he)/.exec(token.norm)?.[0] ?? '';
        const apart = pupilSentence !== nearest?.sentence;
        const matches: boolean =
          nearest !== null &&
          (nearest.pronoun === pronoun ||
            (nearest.pronoun === 'any' && (apart || pupilPronoun !== pronoun)) ||
            (pronoun === 'they' && apart));
        if (matches && nearest !== null) {
          adults.add(token);
          nearest.sentence = number;
          continue;
        }
        pupilPronoun = pronoun;
      } else if (isThirdPersonAdult(sentence, at)) {
        const pronoun = pronounFor(token.norm);
        // "She missed her mum. She ...": still the pupil.
        const owner = sentence[at - 1]?.norm;
        const same = (owner === 'her' && pronoun === 'she') || (owner === 'his' && pronoun === 'he');
        if (!(same && pupilSentence === number)) nearest = { pronoun, sentence: number };
        continue;
      } else if (pupilReferenceLength(sentence, at) === 0 && !isObjectPronoun(sentence, at)) {
        continue;
      }
      // A pupil: the nearest person from here on.
      pupilSentence = number;
      if (!modifiesAdult(sentence, at)) nearest = null;
    }
  }
  return adults;
}

const PREPOSITIONS = set('of with for');
const DETERMINERS = set('the a an this that other both');

/** "The mother of the boy was upset" is not about the boy. */
export function modifiesAdult(sentence: Sentence, at: number): boolean {
  let before = at - 1;
  while (before >= at - 2 && DETERMINERS.has(sentence[before]?.norm ?? '')) before -= 1;
  return (
    before > 0 && PREPOSITIONS.has(sentence[before]?.norm ?? '') && isThirdPersonAdult(sentence, before - 1)
  );
}

/**
 * The document's sentences with initials put back together. The full stops in
 * "J.S. was" end a sentence as far as the tokeniser can tell.
 */
export function sentencesWithInitials({ sentences, visible }: Document): Sentence[] {
  const joined: Token[][] = [];
  for (const sentence of sentences) {
    const first = sentence[0] as Token;
    const current = joined.at(-1);
    const last = current?.at(-1);
    if (current === undefined || last === undefined || !/^\p{Lu}{1,3}$/u.test(last.raw)) {
      joined.push([...sentence]);
      continue;
    }
    const gap = visible.slice(last.end, first.start);
    if (gap === '.' && /^\p{Lu}$/u.test(first.raw)) {
      current[current.length - 1] = {
        ...last,
        raw: last.raw + first.raw,
        norm: last.norm + first.norm,
        end: first.end,
      };
      for (const token of sentence.slice(1)) current.push(token);
    } else if (/^\.[ \t]?$/.test(gap) && /^\p{Ll}/u.test(first.raw)) {
      for (const token of sentence) current.push(token);
    } else {
      joined.push([...sentence]);
    }
  }
  return joined;
}

const REPORTING = set(
  'said says saying told tells stated states explained explains reported claimed claims disclosed mentioned ' +
    'added admitted alleged confirmed apparently allegedly reportedly ' +
    'say states stating reports reporting reckons reckoned claiming mentions adds complained complains insists ' +
    'insisted revealed answered shared texted emailed messaged ' +
    'described describes confided recalled recounted ' +
    'according signed wrote drew nodded indicated communicated gestured whispered',
);
const INSTRUCTING = set('told tells asked reminded');
/** Meeting one of these before "to" means that a statement or question follows, not an order. */
const NOT_AN_ORDER = set(
  'that if whether why what how when about he she they it and but his her their my dad mum uncle brother sister tried',
);
const ORDER_REACH = 4;

/** "Told him to stop", "told off", "was told no": nobody's account of anything. */
export function isInstruction(sentence: Sentence, at: number): boolean {
  if (!INSTRUCTING.has((sentence[at] as Token).norm)) return false;
  if (sentence[at + 1]?.norm === 'off') return true;
  // "Mrs B was told by Pupil A that".
  if (sentence[at + 1]?.norm === 'by') return false;
  const passive = /^(?:was|were|is|are|being|been|get|got|gets)$/.test(sentence[at - 1]?.norm ?? '');
  if (passive && !WRITER.has(sentence[at - 2]?.norm ?? '')) return true;
  for (let index = at + 1; index <= at + ORDER_REACH; index += 1) {
    const word = sentence[index]?.norm;
    if (word === undefined || NOT_AN_ORDER.has(word)) return false;
    if (word === 'to') return true;
  }
  return false;
}

/** "He wanted to go home, he said", "... he said to me". */
export function endsWithSpeaker(sentence: Sentence): boolean {
  const told = /^(?:me|us|staff)$/.test(sentence.at(-1)?.norm ?? '');
  const isTo = told && sentence.at(-2)?.norm === 'to';
  const verb = sentence.length - (isTo ? 3 : told ? 2 : 1);
  if (!/^(?:said|says|explained|told|claimed|whispered|sobbed|added)$/.test(sentence[verb]?.norm ?? ''))
    return false;
  return [verb - 1, verb - 2].some(
    (at) =>
      at > 0 &&
      (sentence[at] as Token).joiner === 'punctuation' &&
      at + pupilReferenceLength(sentence, at) === verb,
  );
}

/**
 * Index of the verb after which the sentence is someone else's account, or the
 * sentence length. "I said no and he left" is still the writer's own.
 */
export function reportedFrom(sentence: Sentence): number {
  if (endsWithSpeaker(sentence)) return 0;
  const index = sentence.findIndex((token, at) => {
    if (!REPORTING.has(token.norm) || isInstruction(sentence, at)) return false;
    const before = sentence[at - 1];
    const speaker = before?.norm === 'then' || before?.norm === 'also' ? sentence[at - 2] : before;
    return speaker === undefined || !isWriter(speaker);
  });
  return index === -1 ? sentence.length : index;
}
