import type { Document } from '../text/document.js';
import type { ExtraWord, RuleId, RuleSetting } from '../types.js';

/** A rule's result. The engine adds severity, position and excerpt. */
export interface Finding {
  readonly start: number;
  readonly end: number;
  readonly message: string;
  readonly suggestion: string;
}

export interface RuleContext {
  readonly extraWords: readonly ExtraWord[];
}

export interface Rule {
  readonly id: RuleId;
  readonly defaultSetting: RuleSetting;
  readonly summary: string;
  readonly check: (document: Document, context: RuleContext) => Finding[];
}
