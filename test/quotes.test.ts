import { describe, expect, it } from 'vitest';

import { lint } from '../src/lint.js';
import { scanQuotes } from '../src/text/quotes.js';
import { AT, flagged } from './helpers.js';

/** The source with each quoted character shown as "#". */
function masked(text: string): string {
  const units = text.split('');
  for (const { start, end } of scanQuotes(text).quoted) units.fill('#', start, end);
  return units.join('');
}

/** Records whose only judgement words are inside speech. */
const SPEECH_ONLY: readonly [string, string][] = [
  ['straight double', 'Pupil A said "you are rude" to me.'],
  ['curly double', 'Pupil A said “you are rude” to me.'],
  ['straight single', "Pupil A said 'you are rude' to me."],
  ['curly single', 'Pupil A said ‘you are rude’ to me.'],
  ['guillemets', 'Pupil A said «you are rude» to me.'],
  ['low opening mark', 'Pupil A said „you are rude“ to me.'],
  ['single guillemets', 'Pupil A said ‹you are rude› to me.'],
  ['single guillemets, pointing inwards', 'Pupil A said ›you are rude‹ to me.'],
  ['reversed high mark', 'Pupil A said ‟you are rude” to me.'],
  ['full-width marks', 'Pupil A said ＂you are rude＂ to me.'],
  ['mixed curly and straight', 'Pupil A said “you are rude" to me.'],
  ['two apostrophes as one mark', "Pupil A said ''you are rude'' to me."],
  ['no space before', 'Pupil A said"you are rude" to me.'],
  ['no space after', 'Pupil A said "you are rude"and left.'],
  ['spaces inside', 'Pupil A said " you are rude " to me.'],
  ['mark at the start', '"You are rude," said Pupil A.'],
  ['after a colon', "Pupil A said:'you are rude'."],
  ['in brackets', "Pupil A spoke ('you are rude') and left."],
  ['contraction inside single', "Pupil A said 'you're rude' to me."],
  ['contraction inside curly single', 'Pupil A said ‘you’re rude’ to me.'],
  ['possessive inside single', "Pupil A said 'I hate the teachers' rules, you're rude' to me."],
  ['possessive inside curly single', 'Pupil A said ‘I hate the teachers’ rules, you’re rude’ to me.'],
  ['possessive of a name', "Pupil A said 'that is James' chair, you rude boy' to me."],
  ['dropped g', "Pupil A said 'stop bein' so rude' to me."],
  ['shortened of', "Pupil A said 'a cup o' tea, how rude' to me."],
  ['leading elision', "Pupil A said 'cause you're rude' to me."],
  ['elision in the middle', "Pupil A said 'give 'em back, rude boy' to me."],
  ['curly elision', 'Pupil A said ‘give ’em back, rude boy’ to me.'],
  ['leading elision, ending in s', "Pupil A said 'cause you're a rude lass' to me."],
  ['leading filler, ending in Miss', "Pupil A said 'er, you are rude, Miss' and left."],
  ['leading elision, ending in in', "Pupil A said 'til you stop being rude again' to me."],
  ['elision and double quotes inside', `Pupil A said 'cause you're a "rude" rude lass' to me.`],
  ['closing after a full stop', "Pupil A said 'You are rude.' and left."],
  ['full stop outside', "Pupil A said 'you are rude'."],
  ['double inside single', 'Pupil A said \'she called me "rude" again\' to me.'],
  ['single inside double', 'Pupil A said "she called me \'rude\' again" to me.'],
  ['double inside double', 'Pupil A said "she called me "rude" again" to me.'],
  ['curly inside curly', 'Pupil A said “she called me “rude” again” to me.'],
  ['single inside single', "Pupil A said 'she called me 'rude' again' to me."],
  ['three levels', 'Pupil A said "he said \'she said "rude"\' then" to me.'],
  ['wrapped over two lines', 'Pupil A said "you are\nrude" to me.'],
  ['wrapped with CRLF', 'Pupil A said "you are\r\nrude" to me.'],
  ['curly marks the wrong way round', 'Pupil A said ”you are rude“ to me.'],
  ['wrong-way single marks', 'Pupil A said ’you are rude‘ to me.'],
  ['two paragraphs of speech', 'Pupil A said "you are\n\nrude" to me.'],
  ['two paragraphs, single, ending in s', "Pupil A shouted 'go away.\n\nYou are all rude kids' and left."],
  [
    'two paragraphs, curly single, ending in in',
    'Pupil A shouted ‘go away.\n\nYou are rude again’ and left.',
  ],
  ['two paragraphs, single, ending in a digit', "Pupil A shouted 'go away.\n\nYou rude year 9' and left."],
  [
    'two paragraphs, a possessive in the first',
    "Pupil A shouted 'the boys' ball.\n\nYou rude kids' and left.",
  ],
  [
    'two paragraphs, a possessive in the first, after a shortening',
    "Pupil A shouted 'cause the boys' ball went.\n\nYou rude kids'.",
  ],
  ['speech with no opening mark', 'you are rude" said Pupil A.'],
  ['speech with no closing mark', 'Pupil A said "you are rude'],
  ['opening glued to a word', "Pupil A said'you are rude' to me."],
  ['closing glued to a word', "Pupil A said 'you are rude'and left."],
  ['inch mark inside speech', 'Pupil A said "the 5" ruler is rude" to me.'],
  ['a dropped letter that is not in the table', "Pupil A said 'wi' you, rude kids' and left."],
  ['a dropped letter, closing before a full stop', "Pupil A said 'gi' it here, you rude lot'."],
  ['a dropped letter, with a possessive in between', "Pupil A said 'wi' the boys' rude mates' and left."],
  ['a dropped letter, curly marks', 'Pupil A said ‘ha’ you seen these rude kids’, then left.'],
  [
    'a stray mark before a double quotation that runs on',
    'x \'y said "the boys\' bags, you rude lot.\n\nGo." and left.',
  ],
  ['a clear closer inside a double quotation', 'x \'y said "the boys\', you rude lot.\n\nGo." and left.'],
  ['a nested quotation after a shortening', "Pupil A said 'cause you said 'no' you're rude to us' and left."],
  [
    'two nested quotations after a shortening',
    "Pupil A said 'cause I said 'no' and 'stop' you rude kids' and left.",
  ],
  ['non-ASCII around the marks', 'Pupil A said \u{1F44D}"tu es rude, café"\u{1F44D} to me.'],
];

describe('speech is never checked', () => {
  it.each(SPEECH_ONLY)('%s', (_, text) => {
    expect(flagged(AT + text, 'judgement-word')).toEqual([]);
    expect(masked(text)).not.toContain('rude');
  });
});

describe("the writer's words around speech are checked", () => {
  it.each([
    ['after double quotes', 'Pupil A said "go away" and was rude.'],
    ['after single quotes', "Pupil A said 'go away' and was rude."],
    ['before quotes', 'Pupil A was rude and said "go away".'],
    ['between quotes', 'Pupil A said "no", was rude, then said "no".'],
    ['between single quotes', "Pupil A said 'no', was rude, then said 'no'."],
    ['after a possessive', "Pupil A took the boys' bags and was rude."],
    ['after a contraction', "Pupil A didn't sit and was rude."],
    ['after a leading elision', "Pupil A said give 'em here and was rude."],
    [
      'after an elision, before a possessive in speech',
      `Pupil A took 'em, was rude and said "the boys' bags".`,
    ],
    ['after an elision, before speech', "Pupil A took 'em, was rude and said 'no'."],
    ['after a short quotation, before a possessive', "Pupil A said 'no' and was rude to the boys' friends."],
    [
      'before two possessives joined by and',
      "Pupil A said 'no' and was rude by the girls' and boys' lockers.",
    ],
    [
      'before two possessives with an article',
      "Pupil A said 'no' and was rude near the pupils' and the teachers' doors.",
    ],
    [
      'after punctuated speech, before a bare possessive',
      "Pupil A said 'no.' He was rude. It was the boys'.",
    ],
    ['between an elision and two quotations', "Pupil A took 'em, said 'no', was rude and said 'stop'."],
    ['after quoted speech with inner quotes', 'Pupil A said "he said "no" to me" and was rude.'],
    ['in the next paragraph', 'Pupil A said "go away\n\nPupil A was rude.'],
  ])('%s', (_, text) => {
    expect(flagged(AT + text, 'judgement-word')).toEqual(['rude']);
  });

  it('does not let a phrase join up across a quotation', () => {
    expect(flagged(`${AT}Pupil A refused "please" to listen.`, 'judgement-word')).toEqual([]);
    expect(flagged(`${AT}He kicked "it" off.`, 'judgement-word')).toEqual([]);
  });
});

describe('unmatched marks', () => {
  it.each([
    ['opening double protects forwards', 'Before. He said "rude and more', 'Before. He said ##############'],
    ['closing double protects backwards', 'you are rude" he said', '############# he said'],
    ['a mark facing neither way protects the paragraph', 'a " b', '#####'],
    ['opening single protects forwards', "He said 'rude and more", 'He said ##############'],
    ['missing outer mark around a nested pair', 'She said "no "x" rude.', 'She said #############'],
    ['missing outer single mark', "She said 'no 'x' rude.", 'She said #############'],
    ['stops at the paragraph', 'He said "rude\n\nrude', 'He said #####\n\nrude'],
  ])('%s', (_, text, expected) => {
    expect(masked(text)).toBe(expected);
    expect(scanQuotes(text).unmatched).toHaveLength(1);
  });

  it('still reads the marks after a double quotation that single marks cut into', () => {
    // The last mark has no opening one, so everything before it may be speech.
    const text = "you '“' ’";
    expect(masked(text)).toBe('#'.repeat(text.length));
  });

  it('still reads the marks between a shortening and a closer past an inner quotation', () => {
    // The last opening mark has no partner, so the rest of the paragraph may be speech.
    const text = "'cause ‘'''cause";
    expect(masked(text)).toBe('#'.repeat(text.length));
  });

  it('reports both halves of speech that runs over a paragraph break', () => {
    expect(scanQuotes("He shouted 'go.\n\nRude kids' and left.").unmatched).toHaveLength(2);
  });

  it('says so where only the second paragraph shows that speech ran on', () => {
    const text = "He shouted 'the boys' ball.\n\nRude kids' and left.";
    expect(scanQuotes(text).unmatched).toEqual([text.indexOf("' and")]);
  });

  it.each([
    [
      'a possessive with something to possess',
      "He said 'no' to me.\n\nPupil A was rude to the boys' friends.",
    ],
    ['a full stop inside the quotation', "He said 'no.' Then left.\n\nPupil A was rude. It was the boys'."],
    ['a paragraph in between', "He said 'no' to me.\n\nFine.\n\nPupil A was rude. It was the boys'."],
    ['a quotation of its own first', "He said 'no' to me.\n\nPupil A was rude, said 'no.' Not the boys'."],
  ])('does not carry a quotation into the next paragraph past %s', (_, text) => {
    expect(flagged(AT + text, 'judgement-word')).toEqual(['rude']);
  });

  it('reads a possessive as before once the next paragraph has passed', () => {
    const text = "He said 'go\n\nFine.\n\nPupil A was rude by the boys' bags.";
    expect(flagged(text, 'judgement-word')).toEqual(['rude']);
  });

  it('reports the mark itself', () => {
    const [diagnostic] = lint(`${AT}he said "go`);
    expect(diagnostic).toMatchObject({ ruleId: 'unmatched-quote', excerpt: '"', range: { column: 18 } });
  });

  it.each(["the boys' bags", "nothin' doing", "a cup o' tea", "James' coat", "5' tall", "'em", "the '90s"])(
    'treats %s as an apostrophe',
    (text) => {
      expect(scanQuotes(text)).toEqual({ quoted: [], unmatched: [] });
    },
  );
});

/**
 * Behaviour that is wrong but accepted. These pin it down, so that a change in
 * it is noticed and docs/design.md can be kept honest.
 */
describe('known limits of the scanner', () => {
  it('over-quotes: a later plural possessive extends speech ending in s', () => {
    // "yes'" could be a possessive, so the later "boys'" wins and "rude" is missed.
    expect(flagged(`${AT}he said 'yes' and was rude to the boys' friends.`, 'judgement-word')).toEqual([]);
  });

  it('over-quotes: a shortening can be closed by a later plural possessive', () => {
    expect(flagged(`${AT}he gave 'em back, was rude and took the boys' bags.`, 'judgement-word')).toEqual([]);
  });

  it('over-quotes: a shortening and a quotation can be closed by a later plural possessive', () => {
    const text = "he gave 'em back, was rude, said 'no' and took the boys' bags.";
    expect(flagged(AT + text, 'judgement-word')).toEqual([]);
  });

  it('is not led on by a shortening when a quotation inside drops a g', () => {
    const text = "he gave 'em back, was rude and said 'you nothin' nothin'.' to Pupil B.";
    expect(flagged(AT + text, 'judgement-word')).toEqual(['rude']);
  });

  it('over-quotes: a possessive with nothing after it can end an earlier quotation', () => {
    const text = "he said 'no' and was rude. It was the boys'.";
    expect(flagged(AT + text, 'judgement-word')).toEqual([]);
  });

  it('over-quotes: a bare possessive in the next paragraph can reopen a quotation', () => {
    const text = "he said 'no' and was rude.\n\nIt was the boys'.";
    expect(flagged(AT + text, 'judgement-word')).toEqual([]);
    expect(flagged(AT + text, 'unmatched-quote')).toHaveLength(1);
  });

  it('under-quotes: a dropped letter, where a noun could follow the last mark', () => {
    const text = "he said 'wi' you, rude kids' loudly.";
    expect(flagged(AT + text, 'judgement-word')).toEqual(['rude']);
  });

  it('under-quotes: a possessive in the first paragraph, after a full stop inside the speech', () => {
    const text = "he said 'give me the boys'.\n\nyou rude kids' and left.";
    expect(flagged(AT + text, 'judgement-word')).toEqual(['rude']);
  });

  it('under-quotes: an opening mark glued to a word, with a closer after s', () => {
    expect(flagged(`${AT}he said'very rude kids' and left.`, 'judgement-word')).toEqual(['rude']);
  });

  it('keeps speech with a missing opening mark, because "he said" protects it', () => {
    expect(flagged(`${AT}he said you are rude kids' and left.`, 'judgement-word')).toEqual([]);
  });

  it('under-quotes: speech over three or more paragraphs with marks only at the ends', () => {
    expect(flagged(`${AT}he said "one\n\nrude\n\nthree"`, 'judgement-word')).toEqual(['rude']);
  });

  it('under-quotes: a missing opening mark with nothing to say that it is speech', () => {
    expect(flagged(`${AT}you are rude kids' and left.`, 'judgement-word')).toEqual(['rude']);
    expect(flagged(`${AT}he said you are rude year 9' and left.`, 'judgement-word')).toEqual([]);
  });

  it('under-quotes: after a shortening, a nested quotation ending like a possessive', () => {
    const text = "he said 'cause you're rude you said 'yes' to us' and left.";
    expect(flagged(AT + text, 'judgement-word')).toEqual(['rude']);
  });

  it('under-quotes: marks that are not recognised', () => {
    expect(flagged(`${AT}he said 「rude」.`, 'judgement-word')).toEqual(['rude']);
  });
});

describe('marks as phones and word processors really produce them', () => {
  it.each([
    ['backticks', '`you are rude`'],
    ['acute accents', '´you are rude´'],
    ['a backtick and an apostrophe', "`you are rude'"],
    ['single primes', '′you are rude′'],
    ['double primes', '″you are rude″'],
    ['double prime quotation marks', '〝you are rude〞'],
    ['a wrong curly mark at each end', '”you are rude“'],
    ['mixed kinds', '"you are rude\''],
  ])('protects speech in %s', (_name, speech) => {
    expect(flagged(`${AT}he said ${speech} and left.`, 'judgement-word')).toEqual([]);
  });

  it('protects speech when the spaces are on the wrong side of both double marks', () => {
    const text = `${AT}he said" you are rude "and left.`;
    expect(flagged(text, 'judgement-word')).toEqual([]);
    expect(flagged(text, 'unmatched-quote')).toEqual(['"', '"']);
  });

  it.each(['wasn`t', 'wasn´t', 'wasn′t', 'wasn’t', 'wasn\u02bct'])('reads %s as one word', (word) => {
    expect(flagged(`${AT}Pupil A ${word} rude.`, 'judgement-word')).toEqual([]);
    expect(flagged(`${AT}Pupil A ${word} there. He was rude.`, 'judgement-word')).toEqual(['rude']);
  });

  it('gives the same findings with Windows line endings', () => {
    const text = "At 10:15 he said 'you are rude\n\nand defiant' and left.\n\nHe was rude.";
    expect(flagged(text, 'judgement-word')).toEqual(['rude']);
    expect(flagged(text.replaceAll('\n', '\r\n'), 'judgement-word')).toEqual(['rude']);
  });
});

it('protects a double quotation that a pair of single marks cuts into, with more quotations inside', () => {
  expect(masked(`'a "b' c "d" e" f rude`)).toMatch(/^#+ f rude$/);
  expect(masked(`'a "b" c' d rude`)).toBe('######### d rude');
});
