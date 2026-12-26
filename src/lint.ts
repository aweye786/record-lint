import { continuedAccounts } from './rules/accounts.js';
import { harmSpans, isDismissing } from './rules/harm.js';
import { RULES } from './rules/index.js';
import { words } from './rules/phrases.js';
import { isWord, parseDocument } from './text/document.js';
import type { Span } from './text/paragraphs.js';
import { createPositionResolver } from './text/position.js';
import type { Diagnostic, ExtraWord, LintOptions, RuleId, RuleSetting, Severity } from './types.js';

export const RULE_IDS: readonly RuleId[] = RULES.map((rule) => rule.id);

export function isRuleId(value: string): value is RuleId {
  return (RULE_IDS as readonly string[]).includes(value);
}

/** The rules that ask for wording to change, which must not reach into somebody's account. */
const WORDING: readonly RuleId[] = ['judgement-word', 'mind-reading', 'absolute-language'];

/** `spans` are in order and do not overlap, so this halves the search each time. */
function isWithin(spans: readonly Span[], offset: number): boolean {
  let low = 0;
  let high = spans.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((spans[middle]?.end ?? 0) <= offset) low = middle + 1;
    else high = middle;
  }
  return (spans[low]?.start ?? Infinity) <= offset;
}

/** "She wanted" is followed by what was wanted: "attention". */
const AFTER = 12;

const SETTINGS: readonly string[] = ['off', 'warning', 'error'] satisfies RuleSetting[];

/** Options may come from plain JavaScript or a file, so check them at run time. */
function checkOptions(
  rules: Readonly<Record<string, unknown>>,
  extraWords: readonly Partial<Record<keyof ExtraWord, unknown>>[],
): void {
  for (const [id, setting] of Object.entries(rules)) {
    if (!isRuleId(id)) throw new TypeError(`Unknown rule: ${id}`);
    if (setting !== undefined && !SETTINGS.includes(setting as string)) {
      throw new TypeError(`Invalid setting for ${id}: expected "off", "warning" or "error"`);
    }
  }
  for (const { phrase, suggestion } of extraWords) {
    if (typeof phrase !== 'string' || typeof suggestion !== 'string') {
      throw new TypeError('An extra word needs a phrase and a suggestion, both text');
    }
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
  if (typeof text !== 'string') throw new TypeError('The record to check must be a string');
  checkOptions(rules, extraWords);

  const document = parseDocument(text);
  const found: (Omit<Diagnostic, 'range' | 'excerpt'> & { start: number; end: number })[] = [];

  const accounts = continuedAccounts(document);
  const harm = harmSpans(document);

  for (const rule of RULES) {
    const setting = rules[rule.id] ?? rule.defaultSetting;
    if (setting === 'off') continue;
    const severity: Severity = setting;
    for (const finding of rule.check(document, { extraWords })) {
      if (WORDING.includes(rule.id) && isWithin(accounts, finding.start)) continue;
      // "Cut herself for attention" is reported, and "cut herself on purpose" is not.
      if (WORDING.includes(rule.id) && isWithin(harm, finding.start)) {
        if (!isDismissing(document.visible.slice(finding.start, finding.end + AFTER))) continue;
      }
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
