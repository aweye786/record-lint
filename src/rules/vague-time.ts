import type { Finding, Rule } from './types.js';

const HOUR_WORD = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const HOUR = `(?:${HOUR_WORD}|1[0-2]|0?[1-9])`;
const MINUTES = '(?:twenty[ -]?five|twenty|ten|five|25|20|10|5)(?: ?min(?:ute)?s?)?';
/** "At nine forty-five", "at ten oh five". */
const SPOKEN_MINUTES = '(?:(?:oh|o) five|ten|fifteen|(?:twenty|thirty|forty|fifty)(?:[ -]five)?)';
const ORDINAL = '(?:first|second|third|fourth|fifth|sixth|last|final|[1-8](?:st|nd|rd|th))';
const AROUND =
  '(?:at|about|around|approx\\.?|approximately|roughly|by|until|til|till|since|before|after|just gone|it was|@)';
/** "Shouted at two, both older" and "seen by one" count people. */
const NOT_AIMED =
  '(?<!\\b(?:look|shout|point|laugh|scream|yell|star|kick|aim|swear|throw|spitt)(?:ed|ing) |\\b(?:swore|threw|spat) |' +
  '\\b(?:seen|sat|stood|hit|pushed|followed|watched|joined|surrounded|bitten) (?=by ))';
/** After a number, these make it a count or a measurement and not a time. */
const NOT_UNIT =
  '(?! ?(?:%|p(?!\\.? ?m)|m|cm|mm|km|kg|g|s|secs?|seconds?|mins?|minutes?|hours?|days?|weeks?|months?|years?|yrs?|metres?|' +
  'meters?|miles?|litres?|grams?|points?|marks?|times|children|pupils|students|kids|boys|girls|people|of|another|others?|time)\\b)';
/** After a part of the day, these make it a place or a thing: "the lunch hall". */
const NOT_A_PLACE =
  '(?![ -](?:(?:hall|room|queue|table|desk|area|card|counter|hatch|tray|bar|corner|ticket)s?|box(?:es)?|' +
  'park|point|money|lad(?:y|ies)|dancing)\\b)';
const MEAL = '(?:break|lunch|dinner|play)[ -]?time';
const SCHOOL_PART =
  '(?:(?:morning|afternoon|lunch|first|second|wet|am|pm) ?)?' +
  `(?:${MEAL}|break|lunch|dinners?|play|registration|reg|assembly|collective worship|` +
  '(?:tutor|form|golden|story|carpet|snack|circle|choosing|free flow)[ -]?time|snack|form(?! ?\\d)|' +
  '(?:breakfast|after[ -]?school|lunch) club|home[ -]?time|(?:pick[ -]?up|drop[ -]?off)(?:[ -]?time)?)';
const SUBJECT =
  '(?:maths|english|science|history|geography|music|art|drama|computing|computer science|spanish|french|german|' +
  'biology|chemistry|physics|phonics|literacy|numeracy|spellings?|handwriting|guided reading|' +
  'topic|spag|pshe|psed|rshe|citizenship|food tech|technology|textiles|business studies|sociology|psychology|' +
  '[pr]\\.?e|r\\.?s|d(?:\\.| ?& ?)?t|ict|mfl|swimming)';
/** "The maths corridor" and "his science book" are not lessons. */
const NOT_A_LESSON =
  '(?! (?:(?:class|changing )?rooms?|labs?|studios?|corridors?|blocks?|books?|area|corner|cupboards?|office|' +
  'department|sets?|work|test|folder|kit|fair|poster|' +
  'teacher|staff|club|homework|stairs|toilets)\\b)';
/** "Swore in Spanish" names a language. */
const NOT_A_LANGUAGE =
  '(?<!\\b(?:swore|swears?|swearing|spoke|speaks?|speaking|talked|talking|said|says|saying|shouted|shouting|' +
  'replied|answered|wrote|written|words?|something|it) (?=in (?:english|french|german|spanish)\\b))';
const WHOSE = "(?:(?:the|my|our|his|her|their|a|double|cover|y(?:ea)?r? ?\\d{1,2}(?:['’]s)?) ){0,3}";

/** Each pattern is enough on its own to place the incident in the day. */
const CONCRETE_TIMES: readonly RegExp[] = [
  // 14:05 and 9.15, but not dates (12.05.2026), money, percentages or measurements.
  new RegExp(
    `(?<![\\d.:/£$€])(?:[01]?\\d|2[0-3])(?::[0-5]\\d(?::[0-5]\\d)?(?![\\d%]|[.:/]\\d)|` +
      `[.;][0-5]\\d(?![\\d%]|[.:/]\\d)${NOT_UNIT})`,
    'iu',
  ),
  /(?<![\d.:])(?:1[0-2]|0?[1-9])(?:[.:]?[0-5]\d)? ?[ap]\.?m(?![\p{L}])/iu,
  /\bat (?:around |about |approx\.? |approximately )?(?:[01]\d|2[0-3])[0-5]\d\b|\b(?:[01]\d|2[0-3])[0-5]\d ?(?:hrs|hours)\b/iu,
  /\btime(?: of (?:the )?incident)? ?[:-]? ?(?:[01]?\d|2[0-3])[0-5]\d\b/iu,
  /\bo['’ ]?clock\b|\b(?:noon|midday|midnight)\b|\b(?:1[0-2]|[1-9]) ?-?ish\b/iu,
  new RegExp(`\\b(?:half|quarter|1/4)[ -](?:past|to)[ -](?:${HOUR}|\\d{1,2})\\b`, 'iu'),
  new RegExp(`\\bhalf[ -]${HOUR}\\b${NOT_UNIT}`, 'iu'),
  new RegExp(`\\b${MINUTES} past ${HOUR}\\b${NOT_UNIT}`, 'iu'),
  new RegExp(`\\b(?:at|around|about) ${HOUR_WORD} ${SPOKEN_MINUTES}\\b${NOT_UNIT}`, 'iu'),
  // "Five to ten" is also a range, so it needs a word in front, or to open a line (below).
  new RegExp(`\\b${AROUND} ${MINUTES} to ${HOUR}\\b${NOT_UNIT}`, 'iu'),
  // "At nine Pupil A left", but not "looked at nine books".
  new RegExp(
    `${NOT_AIMED}(?:\\b${AROUND} )${HOUR}(?= ?(?:[,;)\\n]|\\.(?!\\d)|$)| (?:pupil|child|student|i|he|she|they|we) )`,
    'iu',
  ),
  /\b(?:period|lesson)s? ?(?:[1-9]|one|two|three|four|five|six|seven|eight)\b|(?<!\b(?:see|on) )\bP[1-8]\b(?!\.\d)|\bper\.? ?[1-8]\b|\bfirst thing (?:this|in the) morning\b/iu,
  new RegExp(`\\b${ORDINAL} (?:period|lesson)\\b`, 'iu'),
  /\b(?:break|lunch|dinner|play|home|tutor|form|golden|story|carpet|snack|circle)[ -]?time\b/iu,
  new RegExp(`\\bregistration\\b${NOT_A_PLACE}`, 'iu'),
  /\b(?:morning|afternoon) (?:break|play)\b|\b(?:lunch|break|dinner) duty\b|\bwet play\b/iu,
  new RegExp(`\\b(?:breakfast|lunch|after[ -]?school) club\\b${NOT_A_PLACE}`, 'iu'),
  // "Eating his lunch", but not "threw his lunch at Pupil B".
  new RegExp(
    `\\b(?:at|during|before|after|over|for|to|eat(?:ing)?|ate|ha(?:d|ve|ving)|finish(?:ed|ing)?|refus(?:ed|ing)) (?:his|her|their) ` +
      `(?:lunch|dinner)\\b${NOT_A_PLACE}`,
    'iu',
  ),
  new RegExp(
    `\\b(?:at|in|on|during|before|after|over|from|since|until|till) (?:the )?${SCHOOL_PART}\\b${NOT_A_PLACE}`,
    'iu',
  ),
  new RegExp(`\\b(?:to|for) (?:lunch|assembly|dinner)\\b${NOT_A_PLACE}`, 'iu'),
  /\b(?:before|after) (?:the )?school\b|\b(?:start|end) of (?:the )?(?:school ?)?day\b|\bend of school\b/iu,
  new RegExp(`\\b(?:start|end) of (?:the )?${SCHOOL_PART}\\b`, 'iu'),
  // A named lesson is a place in the timetable.
  new RegExp(
    `${NOT_A_LANGUAGE}\\b(?:in|during|before|after|(?:start|end|middle) of) ${WHOSE}${SUBJECT}\\b${NOT_A_LESSON}`,
    'iu',
  ),
  // "In reading, he left", but not "in reading the note he found".
  /\b(?:(?:in|during|after|before) tutor|(?:in|during) reading)(?= ?(?:[,.;:)\n]|$)| (?:pupil|he|she|they|i|we|lesson|time) )/iu,
];

/** Notes often open a line with the time. These need the line breaks. */
const LINE_OPENINGS: readonly RegExp[] = [
  // "0945 Pupil A ..."
  /^[ \t]*(?:0[7-9]|1[0-6])[0-5]\d\b(?! ?\/)/mu,
  new RegExp(`^[ \\t]*${MINUTES} to ${HOUR}\\b${NOT_UNIT}`, 'imu'),
  // "Lunch. Pupil A ..." and "Break - Pupil A ..."
  /^[ \t]*(?:lunch|break|dinner|assembly|snack|reg)(?: ?[-–—:.,]|$)/imu,
  /^[ \t]*play ?[-–—:]/imu,
];

const VAGUE_TIME =
  /\b(?:at\s+(?:some|one)\s+(?:point|stage)|some\s*time\s+ago|the\s+other\s+day|earlier(?:\s+on|\s+today)?|later(?:\s+on|\s+today)?|recently|sometime|yesterday|today|(?:this|in\s+the)\s+(?:morning|afternoon)|during\s+the\s+(?:day|morning|afternoon))\b/iu;

const SUGGESTION = 'Add the clock time, or the lesson or part of the day, such as "10:15" or "period 3".';

function hasTime(visible: string): boolean {
  // The patterns are written with single spaces, and records wrap lines.
  // Single spaces are left alone: there are far too many to be worth replacing.
  const spaced = visible.replaceAll(/\s{2,}|[^\S ]/gu, ' ');
  return (
    CONCRETE_TIMES.some((pattern) => pattern.test(spaced)) ||
    LINE_OPENINGS.some((pattern) => pattern.test(visible))
  );
}

export const vagueTime: Rule = {
  id: 'vague-time',
  defaultSetting: 'warning',
  summary: 'No clock time or school period in the record',
  check({ visible, sentences, scan }): Finding[] {
    if (sentences.length === 0 || hasTime(visible)) return [];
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
