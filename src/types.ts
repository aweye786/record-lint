export type Severity = 'error' | 'warning';

/** `'off'` disables a rule; a severity enables it and reports at that level. */
export type RuleSetting = Severity | 'off';

export type RuleId =
  | 'judgement-word'
  | 'mind-reading'
  | 'vague-time'
  | 'absolute-language'
  | 'possible-name'
  | 'unmatched-quote';

export interface Range {
  /** 0-based offset in UTF-16 code units, so `text.slice(offset, offset + length)` works. */
  readonly offset: number;
  /** Length in UTF-16 code units. Zero for findings about the record as a whole. */
  readonly length: number;
  /** 1-based line. `\n`, `\r\n` and a lone `\r` each end a line. */
  readonly line: number;
  /** 1-based column in Unicode code points. A leading byte order mark is not counted. */
  readonly column: number;
}

export interface Diagnostic {
  readonly ruleId: RuleId;
  readonly severity: Severity;
  readonly message: string;
  readonly suggestion: string;
  readonly range: Range;
  /** The exact source text covered by `range`. */
  readonly excerpt: string;
}

export interface ExtraWord {
  /** One or more words, matched case-insensitively on word boundaries. */
  readonly phrase: string;
  /** What to write instead. */
  readonly suggestion: string;
}

export interface LintOptions {
  readonly rules?: Partial<Record<RuleId, RuleSetting>>;
  /** Additional entries for the `judgement-word` rule. */
  readonly extraWords?: readonly ExtraWord[];
}
