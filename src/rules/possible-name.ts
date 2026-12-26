import type { Token } from '../text/document.js';
import type { Finding, Rule } from './types.js';

/** Capital first, at least one lower-case letter: "Sam", "O'Neill", "McKay"; not "TA". */
const NAME_LIKE = /^\p{Lu}(?=[\p{L}\p{M}'’]*\p{Ll})[\p{L}\p{M}'’]+$/u;
const TITLES = new Set(['mr', 'mrs', 'ms', 'miss', 'mx', 'dr', 'sir', 'prof', 'rev']);

/** "Mr. Jones": the full stop ends the sentence, so the title is not among its words. */
const DOTTED_TITLE = /(?<!\p{L})(?:mrs?|ms|mx|dr|prof|rev)\.\s?$/iu;

/** Capitalised words that are common in records and are not parts of names. */
const NOT_NAMES = new Set(
  (
    'a an the this that these those he she they we i it his her their our my your you ' +
    'at in on to of for from by with after before when while then later earlier during and but so as if ' +
    'today yesterday tomorrow monday tuesday wednesday thursday friday saturday sunday ' +
    'january february march april may june july august september october november december ' +
    'pupil student child staff teacher class year form tutor head deputy assistant learning support ' +
    'maths english science history geography art music drama french spanish german computing religious ' +
    'education physical food design technology business studies media ' +
    'room block hall library canteen playground corridor office unit centre school academy college ' +
    'period lesson break lunch registration assembly ' +
    'mr mrs ms miss mx dr sir st saint ' +
    'boys girls toilet toilets wet play reading club corner plan parents evening ' +
    'pupils students children lunchtime playtime breaktime key stage aid term team sports pastoral reception ' +
    'one two three four five six seven eight nine ten eleven twelve ' +
    'behaviour incident record log report action note time date name'
  ).split(' '),
);

function isCandidate(token: Token | undefined): token is Token {
  return token !== undefined && NAME_LIKE.test(token.raw) && !NOT_NAMES.has(token.norm.replace(/'s$/, ''));
}

export const possibleName: Rule = {
  id: 'possible-name',
  defaultSetting: 'off',
  summary: 'Capitalised words that may be a full name',
  check(document) {
    const findings: Finding[] = [];
    for (const sentence of document.sentences) {
      for (let index = 0; index < sentence.length; index += 1) {
        const first = sentence[index];
        const second = sentence[index + 1];
        if (!isCandidate(first) || !isCandidate(second) || second.joiner !== 'space') continue;
        // Skip the whole run, so three-part names are reported once.
        let last = index + 1;
        while (sentence[last + 1]?.joiner !== 'punctuation' && isCandidate(sentence[last + 1])) last += 1;
        // "Jean-Paul Smith": the words joined to the first by hyphens belong to it.
        let start = index;
        while (sentence[start]?.joiner === 'hyphen' && isCandidate(sentence[start - 1])) start -= 1;
        const from = (sentence[start] as Token).start;
        const isTitled =
          start === 0
            ? DOTTED_TITLE.test(document.visible.slice(Math.max(0, from - 8), from))
            : TITLES.has(sentence[start - 1]?.norm ?? '');
        if (!isTitled) {
          findings.push({
            start: from,
            end: (sentence[last] as Token).end,
            // The message deliberately does not repeat the words.
            message: 'This may be a full name.',
            suggestion: 'Use initials or the reference your school uses, such as "Pupil A".',
          });
        }
        index = last;
      }
    }
    return findings;
  },
};
