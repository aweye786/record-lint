import { absoluteLanguage } from './absolute-language.js';
import { judgementWord } from './judgement-word.js';
import { mindReading } from './mind-reading.js';
import { possibleName } from './possible-name.js';
import type { Rule } from './types.js';
import { unmatchedQuote } from './unmatched-quote.js';
import { vagueTime } from './vague-time.js';

export const RULES: readonly Rule[] = [
  judgementWord,
  mindReading,
  vagueTime,
  absoluteLanguage,
  possibleName,
  unmatchedQuote,
];
