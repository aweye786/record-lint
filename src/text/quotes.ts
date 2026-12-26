/**
 * Finds the parts of a text that are reported speech.
 *
 * The two ways of being wrong are not equal. Treating the writer's words as
 * speech means a missed warning. Treating a child's words as the writer's means
 * the tool asks someone to reword what was actually said, which damages the
 * record. So every ambiguity here is resolved towards "this is quoted".
 */
import { paragraphs, type Span } from './paragraphs.js';

export interface QuoteScan {
  /** Sorted, non-overlapping spans, delimiters included. No rule may look inside. */
  readonly quoted: readonly Span[];
  /** Offsets of quotation marks that have no partner. */
  readonly unmatched: readonly number[];
}

type Family = 'single' | 'double';
type Direction = 'open' | 'close' | 'either' | 'apostrophe';

interface Mark {
  readonly offset: number;
  readonly family: Family;
  readonly direction: Direction;
  /** A leading apostrophe, as in 'cause, that might not be a quote at all. */
  readonly elision: boolean;
  /** A closing mark that could equally be an apostrophe: the pupils' bags, nothin'. */
  readonly ambiguous: boolean;
}

/** Backticks, accents and primes are here because phones and Word produce them in place of quotation marks. */
const MARK = /["“”„‟«»＂″〝〞'‘’‚‛‹›＇`´′]/g;
const SINGLE_GLYPHS = new Set(["'", '‘', '’', '‚', '‛', '‹', '›', '＇', '`', '´', '′']);
const OPENING_GLYPHS = new Set(['“', '„', '‟', '«', '‘', '‚', '‛', '‹', '〝']);
const CLOSING_GLYPHS = new Set(['”', '»', '’', '›', '〞']);

const WORD_CHARACTER = /[\p{L}\p{M}\p{N}]/u;
const WHITESPACE = /\s/u;
const SENTENCE_PUNCTUATION = /[.,!?…]/u;
const OPENING_PUNCTUATION = /[([{\-–—:]/u;

/** Words that are commonly written with a leading apostrophe. */
const ELISION =
  /^(?:(?:em|cause|cos|coz|til|till|bout|round|n|twas|tis|ere|ave|e|er|im)(?![\p{L}\p{N}])|\d\ds?(?!\p{N}))/iu;
/** Word endings after which a trailing apostrophe is often not a closing quote. */
const TRAILING_APOSTROPHE_WORD = /(?:s|in|(?<![\p{L}\p{N}])(?:o|an|th|y))$/iu;
/** Another word straight after. */
const WORD_FOLLOWS = /^\s+[\p{L}\p{N}]/u;
/**
 * What can follow the end of speech but not a possessive: the end of the
 * paragraph, punctuation, or a word that cannot start the thing possessed.
 * "The boys' and girls' toilets" is the exception to the last of these.
 */
const NOTHING_POSSESSED =
  /^(?:\s*(?:$|[.,;:!?…()[\]–—])|\s+(?:-|(?:and|or)(?!\s+(?:(?:the|his|her|their)\s+)?\p{L}+['’])|(?:but|then|so|when|while|before|after|as|because|to|at|in|on|from|with|he|she|they|i|we|it)(?![\p{L}\p{N}'’-])))/iu;
/** Enough text after a mark to judge it by. */
const LOOK_AHEAD = 40;

function characterBefore(text: string, offset: number): string {
  if (offset === 0) return '';
  const low = text.charCodeAt(offset - 1);
  const isPair = low >= 0xdc00 && low <= 0xdfff && (text.codePointAt(offset - 2) ?? 0) > 0xffff;
  return text.slice(offset - (isPair ? 2 : 1), offset);
}

function characterAfter(text: string, offset: number): string {
  const code = text.codePointAt(offset + 1);
  return code === undefined ? '' : String.fromCodePoint(code);
}

function glyphDirection(glyph: string): Direction {
  if (OPENING_GLYPHS.has(glyph)) return 'open';
  if (CLOSING_GLYPHS.has(glyph)) return 'close';
  return 'either';
}

/**
 * Decides which way a mark faces. The neighbouring characters are trusted first,
 * because software often inserts the wrong curly glyph; the glyph breaks ties.
 */
function directionOf(glyph: string, before: string, after: string): Direction {
  const wordBefore = WORD_CHARACTER.test(before);
  const wordAfter = WORD_CHARACTER.test(after);
  const spaceBefore = before === '' || WHITESPACE.test(before);
  const spaceAfter = after === '' || WHITESPACE.test(after);

  if (wordBefore && wordAfter) {
    if (SINGLE_GLYPHS.has(glyph)) {
      return OPENING_GLYPHS.has(glyph) ? 'open' : 'apostrophe';
    }
    return glyphDirection(glyph);
  }
  if (wordAfter) {
    const closingAfterPunctuation = SENTENCE_PUNCTUATION.test(before) && CLOSING_GLYPHS.has(glyph);
    return closingAfterPunctuation ? 'close' : 'open';
  }
  if (wordBefore) return 'close';
  if (spaceBefore && !spaceAfter) return 'open';
  if (spaceAfter && !spaceBefore) return 'close';
  if (SENTENCE_PUNCTUATION.test(before)) return 'close';
  if (OPENING_PUNCTUATION.test(before)) return 'open';
  return glyphDirection(glyph);
}

function marksIn(text: string, paragraph: Span): Mark[] {
  const marks: Mark[] = [];
  // Search only the paragraph, or a text of many paragraphs would cost quadratic time.
  for (const match of text.slice(paragraph.start, paragraph.end).matchAll(MARK)) {
    const offset = paragraph.start + match.index;
    const glyph = match[0];
    const family: Family = SINGLE_GLYPHS.has(glyph) ? 'single' : 'double';
    const before = characterBefore(text, offset);
    const direction = directionOf(glyph, before, characterAfter(text, offset));
    const single = family === 'single';

    marks.push({
      offset,
      family,
      direction,
      elision: single && direction === 'open' && ELISION.test(text.slice(offset + 1, offset + 8)),
      ambiguous:
        single &&
        direction === 'close' &&
        TRAILING_APOSTROPHE_WORD.test(text.slice(Math.max(0, offset - 4), offset)),
    });
  }
  return marks;
}

/**
 * Index of the mark closing the single mark `marks[from]`, or -1.
 *
 * Nested quotes of the same family are counted, and nesting that never balances
 * is -1, so a forgotten outer mark is reported and not guessed at.
 *
 * At the outer level an ambiguous closer is skipped in the hope of a clearer
 * one. It is used if a new quote starts first, or if nothing clearer turns up.
 * Where there is a choice, a closer that would cut a quote of the other family
 * in half is passed over.
 */
function findCloser(marks: readonly Mark[], from: number): number {
  let depth = 1;
  let crossing = 0;
  let pending = -1;
  let pendingCrossed = -1;

  for (let index = from + 1; index < marks.length; index += 1) {
    const mark = marks[index] as Mark;
    if (mark.direction === 'apostrophe') continue;

    if (mark.family !== 'single') {
      if (mark.direction === 'open') crossing += 1;
      else if (crossing > 0) crossing -= 1;
    } else if (mark.direction === 'open') {
      if (mark.elision) continue;
      if (pending !== -1) return pending;
      depth += 1;
    } else if (mark.ambiguous && depth === 1) {
      if (crossing === 0) pending = index;
      else pendingCrossed = index;
    } else {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return pending === -1 ? pendingCrossed : pending;
}

/**
 * What `findCloser` gives for a double mark, for every mark at once: entry `n` is the closer of a quotation
 * whose first mark inside is `n`. Double marks are never apostrophes, so pairing them only takes counting.
 * Single marks can cut into many double quotations, and searching from each of them would cost quadratic time.
 */
function doubleClosers(marks: readonly Mark[]): Int32Array {
  const closers = new Int32Array(marks.length + 2).fill(-1);
  for (let index = marks.length - 1; index >= 0; index -= 1) {
    const mark = marks[index] as Mark;
    const after = closers[index + 1] ?? -1;
    if (mark.family !== 'double') closers[index] = after;
    else if (mark.direction !== 'open') closers[index] = index;
    // A quotation inside is stepped over to whatever closes next after its own end.
    else closers[index] = after === -1 ? -1 : (closers[after + 1] ?? -1);
  }
  return closers;
}

/**
 * For a leading elision, looks for a closer: the first clear one as `clear`, and
 * the last that could be an apostrophe as `ambiguous`. Either is -1 if not found.
 *
 * A quotation inside is stepped over only if its first possible closing mark is a
 * clear one. Otherwise an apostrophe inside it (nothin') could pass for its end,
 * and its real closing mark for the end of the outer one. `stop` is how far the
 * answer holds: an elision before it that is not already in speech would find the
 * same. `stepped` says that a quotation inside was passed on the way.
 */
function findElisionCloser(
  marks: readonly Mark[],
  from: number,
): { clear: number; ambiguous: number; stop: number; stepped: boolean } {
  let stepped = false;
  let ambiguous = -1;
  let crossing = 0;
  /** Index of the opening mark of a quotation inside this one, or -1. */
  let inner = -1;
  for (let index = from + 1; index < marks.length; index += 1) {
    const mark = marks[index] as Mark;
    if (mark.direction === 'apostrophe') continue;
    if (mark.family !== 'single') {
      if (mark.direction === 'open') crossing += 1;
      else if (crossing > 0) crossing -= 1;
    } else if (mark.elision) {
      continue;
    } else if (mark.direction === 'open') {
      if (inner !== -1) return { clear: -1, ambiguous, stop: inner, stepped };
      inner = index;
    } else if (inner !== -1) {
      if (mark.ambiguous) return { clear: -1, ambiguous, stop: inner, stepped };
      inner = -1;
      stepped = true;
    } else if (!mark.ambiguous) {
      return { clear: index, ambiguous, stop: index, stepped };
    } else if (crossing === 0) {
      // A possessive inside a double quotation does not close anything out here.
      ambiguous = index;
    }
  }
  return { clear: -1, ambiguous, stop: marks.length, stepped };
}

/**
 * The quotation as one that might run on, if its closing mark might have been a
 * dropped letter, as in wi' you: a letter before it and more words straight
 * after. After punctuation (rude.') there is no letter to have dropped.
 */
function looseQuotation(text: string, opener: number, closer: number): Loose | null {
  const dropped =
    WORD_CHARACTER.test(characterBefore(text, closer)) &&
    WORD_FOLLOWS.test(text.slice(closer + 1, closer + LOOK_AHEAD));
  return dropped ? { opener, closer } : null;
}

/** A mark facing left with nothing to close: is it simply an apostrophe? */
function isBenignApostrophe(text: string, mark: Mark): boolean {
  return mark.family === 'single' && (mark.ambiguous || /\p{N}/u.test(characterBefore(text, mark.offset)));
}

/** Whether the glyph itself does not say which way the mark faces. */
function isPlain(text: string, mark: Mark): boolean {
  return glyphDirection(text.charAt(mark.offset)) === 'either';
}

function lastPossibleCloser(marks: readonly Mark[]): number {
  return marks.findLastIndex(
    (mark) => mark.family === 'single' && (mark.direction === 'close' || mark.direction === 'either'),
  );
}

/** A single quotation whose closing mark might only have been a dropped letter. */
interface Loose {
  readonly opener: number;
  readonly closer: number;
}

/** What one paragraph leaves for the next. */
interface Carried {
  /** A single quotation was left open, which makes a trailing apostrophe a likely closer. */
  readonly open: boolean;
  readonly loose: Loose | null;
}

const NOTHING_CARRIED: Carried = { open: false, loose: null };

/**
 * A double quotation that opens between two single marks and does not close
 * between them is still speech, however the single marks pair. Quotes the first
 * such quotation. This only adds to what is quoted: the single marks are read on
 * as if it were not there, so no mark loses the protection it would give.
 */
function quoteCutDouble(
  marks: readonly Mark[],
  from: number,
  closer: number,
  closers: Int32Array,
  paragraph: Span,
  quoted: Span[],
  unmatched: number[],
): void {
  for (let index = from + 1; index < closer; index += 1) {
    const mark = marks[index] as Mark;
    if (mark.family !== 'double' || mark.direction === 'close') continue;
    const end = closers[index + 1] ?? -1;
    if (end === -1) {
      unmatched.push(mark.offset);
      const start = mark.direction === 'either' ? paragraph.start : mark.offset;
      quoted.push({ start, end: paragraph.end });
      return;
    }
    if (end > closer) {
      quoted.push({ start: mark.offset, end: (marks[end] as Mark).offset + 1 });
      return;
    }
    index = end;
  }
}

function scanParagraph(
  text: string,
  paragraph: Span,
  carried: Carried,
  quoted: Span[],
  unmatched: number[],
): Carried {
  const marks = marksIn(text, paragraph);
  // Precomputed so that many unmatched openers cannot cause a quadratic search.
  const lastSingle = lastPossibleCloser(marks);
  const closers = doubleClosers(marks);

  // Elisions before this index are inside speech already found, or have nothing to
  // close them. This stops a run of them searching the same marks again and again.
  let settledElisionsBefore = 0;
  // The last single quotation that might run on. One from the paragraph before is
  // forgotten once this paragraph has a single quotation of its own.
  let loose = carried.loose;
  // Index of a closing mark already used, by a quotation whose insides are still being read.
  let spent = -1;
  // A plain double mark with no opener, as in: said" go away "and left.
  let loneCloser = -1;

  for (let index = 0; index < marks.length; index += 1) {
    const mark = marks[index] as Mark;
    if (mark.direction === 'apostrophe' || index === spent) continue;

    if (mark.direction === 'close') {
      if (!carried.open && isBenignApostrophe(text, mark)) {
        const after = text.slice(mark.offset + 1, Math.min(mark.offset + LOOK_AHEAD, paragraph.end));
        const reopens = loose !== null && mark.offset > loose.closer && NOTHING_POSSESSED.test(after);
        if (loose !== null && reopens && mark.family === 'single') {
          // "wi' you, rude kids' and left": this is no possessive, so it is the
          // real end of the speech, and the earlier mark was a dropped letter.
          quoted.push({ start: loose.closer, end: mark.offset + 1 });
          // Skipping text in another paragraph on this evidence should not be silent.
          if (loose.closer < paragraph.start) unmatched.push(mark.offset);
          loose = null;
        }
        continue;
      }
      // The opening mark is missing, so anything earlier may be speech.
      unmatched.push(mark.offset);
      quoted.push({ start: paragraph.start, end: mark.offset + 1 });
      if (mark.family === 'double' && isPlain(text, mark)) loneCloser = mark.offset;
      continue;
    }

    const searchable = index < lastSingle;
    let closer = -1;
    if (mark.family === 'double') {
      closer = closers[index + 1] ?? -1;
    } else if (searchable && !mark.elision) {
      closer = findCloser(marks, index);
    } else if (searchable && index >= settledElisionsBefore) {
      const { clear, ambiguous, stop, stepped } = findElisionCloser(marks, index);
      const last = clear === -1 ? ambiguous : clear;
      if (last === -1) {
        settledElisionsBefore = stop;
      } else if (clear !== -1 && !stepped) {
        closer = clear;
      } else {
        // "'cause you're a rude lass'", or a closer past an inner quotation: treat
        // it as speech, but keep reading the marks inside, so that nothing there
        // loses the protection it would give by itself.
        const end = (marks[last] as Mark).offset;
        quoted.push({ start: mark.offset, end: end + 1 });
        loose = looseQuotation(text, mark.offset, end);
        settledElisionsBefore = last;
        // A mark facing neither way could also open speech, so it is still read.
        spent = clear !== -1 && (marks[clear] as Mark).direction === 'close' ? clear : -1;
      }
    }

    if (closer !== -1) {
      const end = (marks[closer] as Mark).offset;
      quoted.push({ start: mark.offset, end: end + 1 });
      if (mark.family === 'single') {
        loose = looseQuotation(text, mark.offset, end);
        quoteCutDouble(marks, index, closer, closers, paragraph, quoted, unmatched);
      }
      index = closer;
    } else if (!mark.elision) {
      unmatched.push(mark.offset);
      let start = mark.direction === 'either' ? paragraph.start : mark.offset;
      // The spaces may be on the wrong side of both marks, so the words between them may be the speech.
      if (mark.family === 'double' && loneCloser !== -1 && isPlain(text, mark)) start = loneCloser;
      quoted.push({ start, end: paragraph.end });
      return { open: mark.family === 'single', loose: null };
    }
  }
  // Only as far as the next paragraph, never further.
  return { open: false, loose: loose !== null && loose.opener >= paragraph.start ? loose : null };
}

function merge(spans: Span[]): Span[] {
  spans.sort((a, b) => a.start - b.start);
  const merged: Span[] = [];
  for (const span of spans) {
    const previous = merged.at(-1);
    if (previous !== undefined && span.start <= previous.end) {
      merged[merged.length - 1] = { start: previous.start, end: Math.max(previous.end, span.end) };
    } else {
      merged.push(span);
    }
  }
  return merged;
}

export function scanQuotes(text: string): QuoteScan {
  const quoted: Span[] = [];
  const unmatched: number[] = [];
  let carried = NOTHING_CARRIED;
  for (const paragraph of paragraphs(text)) {
    carried = scanParagraph(text, paragraph, carried, quoted, unmatched);
  }
  return { quoted: merge(quoted), unmatched };
}
