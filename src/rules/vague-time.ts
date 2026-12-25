import type { Finding, Rule } from './types.js';

const HOUR_WORD = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\d{1,2})';
const ORDINAL = '(?:first|second|third|fourth|fifth|sixth|last|final|[1-8](?:st|nd|rd|th))';
const SCHOOL_PART =
  '(?:(?:morning|afternoon|lunch)[ -]?)?(?:break|lunch|registration|assembly|tutor[ -]?time|form[ -]?time|dinner)';

/** Each pattern is enough on its own to place the incident in the day. */
const CONCRETE_TIMES: readonly RegExp[] = [
  // 14:05 and 9.15, but not dates (12.05.2026), money or percentages.
  /(?<![\d.:/£$€])(?:[01]?\d|2[0-3])[:.][0-5]\d(?![\d%]|[.:/]\d)/u,
  /(?<![\d.:])(?:1[0-2]|0?[1-9])(?:[.:][0-5]\d)? ?[ap]\.?m(?![\p{L}])/iu,
  /\bat (?:[01]\d|2[0-3])[0-5]\d\b|\b(?:[01]\d|2[0-3])[0-5]\d ?(?:hrs|hours)\b/iu,
  /\bo['’]clock\b|\b(?:noon|midday|midnight)\b/iu,
  new RegExp(`\\b(?:half|quarter) (?:past|to) ${HOUR_WORD}\\b`, 'iu'),
  /\b(?:period|lesson) ?(?:[1-9]|one|two|three|four|five|six|seven|eight)\b|\bP[1-8]\b/iu,
  new RegExp(`\\b${ORDINAL} (?:period|lesson)\\b`, 'iu'),
  /\b(?:break|lunch|home|tutor|form)[ -]?time\b|\bregistration\b|\b(?:morning|afternoon) break\b/iu,
  new RegExp(`\\b(?:at|in|during|before|after|over) (?:the )?${SCHOOL_PART}\\b`, 'iu'),
  /\b(?:before|after) (?:the )?school\b|\b(?:start|end) of (?:the )?(?:school )?day\b/iu,
  new RegExp(`\\b(?:start|end) of (?:the )?${SCHOOL_PART}\\b`, 'iu'),
];

const VAGUE_TIME =
  /\b(?:at\s+(?:some|one)\s+(?:point|stage)|some\s*time\s+ago|the\s+other\s+day|earlier(?:\s+on|\s+today)?|later(?:\s+on|\s+today)?|recently|sometime|yesterday|today|(?:this|in\s+the)\s+(?:morning|afternoon)|during\s+the\s+(?:day|morning|afternoon))\b/iu;

const SUGGESTION = 'Add the clock time, or the lesson or part of the day, such as "10:15" or "period 3".';

export const vagueTime: Rule = {
  id: 'vague-time',
  defaultSetting: 'warning',
  summary: 'No clock time or school period in the record',
  check({ visible, sentences, scan }): Finding[] {
    // The patterns are written with single spaces, and records wrap lines.
    // Single spaces are left alone: there are far too many to be worth replacing.
    const spaced = visible.replaceAll(/\s{2,}|[^\S ]/gu, ' ');
    if (sentences.length === 0 || CONCRETE_TIMES.some((pattern) => pattern.test(spaced))) return [];
    // With a stray quotation mark, the time may be in the part we could not read.
    if (scan.unmatched.length > 0) return [];

    const vague = VAGUE_TIME.exec(visible);
    if (vague === null) {
      return [{ start: 0, end: 0, message: 'No clock time or school period found.', suggestion: SUGGESTION }];
    }
    const phrase = vague[0].replaceAll(/\s+/gu, ' ');
    return [
      {
        start: vague.index,
        end: vague.index + vague[0].length,
        message: `"${phrase}" does not say when, and nothing else in the record does.`,
        suggestion: SUGGESTION,
      },
    ];
  },
};
