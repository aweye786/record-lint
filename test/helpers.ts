import { lint } from '../src/lint.js';
import type { LintOptions, RuleId } from '../src/types.js';

/** A clock time, so that vague-time stays out of the way of other rules. */
export const AT = 'At 10:15 ';

/** What one rule reported, as source excerpts. */
export function flagged(text: string, ruleId: RuleId, options: LintOptions = {}): string[] {
  const rules = { ...(ruleId === 'possible-name' ? { [ruleId]: 'warning' as const } : {}), ...options.rules };
  return lint(text, { ...options, rules })
    .filter((diagnostic) => diagnostic.ruleId === ruleId)
    .map((diagnostic) => diagnostic.excerpt);
}
