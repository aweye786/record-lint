import type { Document, Sentence } from '../text/document.js';
import type { Span } from '../text/paragraphs.js';
import { FAMILY, SAYING, TALKING, TELLING } from './judgement-word.js';

const setOf = (list: string): ReadonlySet<string> => new Set(list.split(' '));
const WRITERS = setOf('i we');
const LISTENERS = setOf('me us him her them staff');
const DETERMINERS = setOf('the his her their my');
const LINKS = setOf('and but also then sometimes once when');
const PRONOUNS = setOf('he she they it his her their this');

/** "Pupil A told me about his uncle": someone other than the writer speaks about family or home. */
function opensAccount(sentence: Sentence): boolean {
  // Found once, so that a long sentence full of such verbs stays cheap.
  const home = sentence.findLastIndex(({ norm }) => FAMILY.has(norm) || norm === 'home');
  if (home === -1) return false;
  return sentence.some(({ norm }, verb) => {
    if (!SAYING.has(norm) && !TELLING.has(norm) && !TALKING.has(norm)) return false;
    if (WRITERS.has(sentence[verb - 1]?.norm ?? '')) return false;
    let at = verb + 1;
    if (TELLING.has(norm)) {
      // The listener is not who the account is about: "told his mum to go away".
      if (LISTENERS.has(sentence[at]?.norm ?? '') && !FAMILY.has(sentence[at + 1]?.norm ?? '')) at += 1;
      else at += DETERMINERS.has(sentence[at]?.norm ?? '') ? 2 : 1;
    }
    return at <= home;
  });
}

function carriesAccount(sentence: Sentence): boolean {
  const start = LINKS.has(sentence[0]?.norm ?? '') ? 1 : 0;
  const word = sentence[start]?.norm ?? '';
  return PRONOUNS.has(word) || FAMILY.has(word);
}

/**
 * The sentences that carry on somebody's account of home: "Pupil A told me about his uncle. He is
 * horrible to her." Without a parser, "he" could also be the pupil in the room, and then a note is
 * missed. That is the smaller harm: rewording a disclosure could damage it.
 */
export function continuedAccounts({ sentences }: Document): Span[] {
  const spans: Span[] = [];
  let open = false;
  for (const sentence of sentences) {
    const [first] = sentence;
    const last = sentence.at(-1);
    if (open && carriesAccount(sentence) && first !== undefined && last !== undefined) {
      spans.push({ start: first.start, end: last.end });
    } else {
      open = opensAccount(sentence);
    }
  }
  return spans;
}
