import { RULES } from './rules/index.js';
import { words } from './rules/phrases.js';
import { isWord, parseDocument } from './text/document.js';
import { createPositionResolver } from './text/position.js';
import type { Diagnostic, ExtraWord, LintOptions, RuleId, RuleSetting, Severity } from './types.js';

export const RULE_IDS: readonly RuleId[] = RULES.map((rule) => rule.id);

export function isRuleId(value: string): value is RuleId {
  return (RULE_IDS as readonly string[]).includes(value);
}

const SETTINGS: readonly string[] = ['off', 'warning', 'error'] satisfies RuleSetting[];

/** Options may come from plain JavaScript or a file, so check them at run time. */
function checkOptions(rules: Readonly<Record<string, unknown>>, extraWords: readonly ExtraWord[]): void {
  for (const [id, setting] of Object.entries(rules)) {
    if (!isRuleId(id)) throw new TypeError(`Unknown rule: ${id}`);
    if (setting !== undefined && !SETTINGS.includes(setting as string)) {
      throw new TypeError(`Invalid setting for ${id}: expected "off", "warning" or "error"`);
    }
  }
  for (const { phrase } of extraWords) {
    const parts = words(phrase);
    // Anything else could never match, which would fail silently.
    if (parts.length === 0 || !parts.every(isWord)) {
      throw new TypeError(`An extra word must be words separated by spaces or hyphens: "${phrase}"`);
    }
  }
}

/**
 * Checks one record. Pure and deterministic: the same text and options always
 * give the same diagnostics, ordered by position.
 */
export function lint(text: string, options: LintOptions = {}): Diagnostic[] {
  const { rules = {}, extraWords = [] } = options;
  checkOptions(rules, extraWords);

  const document = parseDocument(text);
  const found: (Omit<Diagnostic, 'range' | 'excerpt'> & { start: number; end: number })[] = [];

  for (const rule of RULES) {
    const setting = rules[rule.id] ?? rule.defaultSetting;
    if (setting === 'off') continue;
    const severity: Severity = setting;
    for (const finding of rule.check(document, { extraWords })) {
      found.push({ ...finding, ruleId: rule.id, severity });
    }
  }

  found.sort((a, b) => a.start - b.start || a.end - b.end || a.ruleId.localeCompare(b.ruleId, 'en'));
  const positionAt = createPositionResolver(text);

  return found.map(({ ruleId, severity, message, suggestion, start, end }) => ({
    ruleId,
    severity,
    message,
    suggestion,
    range: { offset: start, length: end - start, ...positionAt(start) },
    excerpt: text.slice(start, end),
  }));
}
