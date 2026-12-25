import type { Rule } from './types.js';

export const unmatchedQuote: Rule = {
  id: 'unmatched-quote',
  defaultSetting: 'warning',
  summary: 'A lone quotation mark, which leaves text unchecked',
  check({ scan }) {
    return scan.unmatched.map((offset) => ({
      start: offset,
      end: offset + 1,
      message: 'This quotation mark has no partner, so text beside it was treated as quoted and not checked.',
      suggestion: 'Add the missing quotation mark so that the rest of the paragraph can be checked.',
    }));
  },
};
