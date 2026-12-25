import { parseArgs } from 'node:util';

import { isRuleId, lint } from '../lint.js';
import { RULES } from '../rules/index.js';
import type { RuleId, RuleSetting } from '../types.js';
import { VERSION } from '../version.js';
import { formatHuman, formatJson, printable, totals, type FileReport } from './format.js';

/** Everything the command line touches, so tests can run it in memory. */
export interface Io {
  readonly readFile: (path: string) => Promise<string>;
  readonly readStdin: () => Promise<string>;
  readonly out: (chunk: string) => void;
  readonly err: (chunk: string) => void;
}

export const EXIT_OK = 0;
export const EXIT_FINDINGS = 1;
export const EXIT_USAGE = 2;

const RULE_LIST = RULES.map(
  ({ id, defaultSetting, summary }) => `  ${id.padEnd(19)}${defaultSetting.padEnd(9)}${summary}`,
).join('\n');

export const HELP = `Usage: record-lint [options] [file...]

Checks the wording of school incident records. Reads standard input when no
file is given, or when a file is "-". Text in quotation marks is treated as
speech and is not checked.

Options:
  --rule <id>[=error|warning]  Switch a rule on, or change its severity
  --disable <id>               Switch a rule off
  --format <human|json>        Output format (default: human)
  -h, --help                   Show this help
  --version                    Show the version

Where --rule and --disable name the same rule, the later one wins.

Rules, with their defaults:
${RULE_LIST}

Exit status: 0 no errors, 1 errors found, 2 bad usage or unreadable input.
The report quotes parts of the input, so store it as carefully as the record.
`;

class UsageError extends Error {}

function ruleId(value: string): RuleId {
  if (!isRuleId(value)) throw new UsageError(`unknown rule "${value}"`);
  return value;
}

interface Flag {
  readonly name: string;
  readonly value: string;
}

/** Applies --rule and --disable in the order given, so a later flag wins. */
function ruleSettings(flags: readonly Flag[]): Partial<Record<RuleId, RuleSetting>> {
  const settings = new Map<RuleId, RuleSetting>();
  for (const { name: flag, value } of flags) {
    if (flag === 'disable') {
      settings.set(ruleId(value), 'off');
      continue;
    }
    const [name = '', severity, ...rest] = value.split('=');
    const id = ruleId(name);
    if (rest.length > 0 || (severity !== undefined && severity !== 'error' && severity !== 'warning')) {
      throw new UsageError(`expected --rule ${name}=error or --rule ${name}=warning`);
    }
    // With no severity, the rule is switched on: at its default, or as a warning
    // if it is off by default. A severity given earlier is kept.
    if (severity !== undefined) settings.set(id, severity);
    else if (RULES.some((rule) => rule.id === id && rule.defaultSetting === 'off')) {
      settings.set(id, settings.get(id) === 'error' ? 'error' : 'warning');
    } else if (settings.get(id) === 'off') settings.delete(id);
  }
  return Object.fromEntries(settings);
}

function parse(argv: readonly string[]) {
  try {
    return parseArgs({
      args: [...argv],
      allowPositionals: true,
      tokens: true,
      options: {
        rule: { type: 'string', multiple: true },
        disable: { type: 'string', multiple: true },
        format: { type: 'string', default: 'human' },
        help: { type: 'boolean', short: 'h', default: false },
        version: { type: 'boolean', default: false },
      },
    });
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : 'invalid arguments');
  }
}

async function execute(argv: readonly string[], io: Io): Promise<number> {
  const { values, positionals, tokens } = parse(argv);
  if (values.help) {
    io.out(HELP);
    return EXIT_OK;
  }
  if (values.version) {
    io.out(`${VERSION}\n`);
    return EXIT_OK;
  }
  if (values.format !== 'human' && values.format !== 'json') {
    throw new UsageError('--format must be "human" or "json"');
  }
  const rules = ruleSettings(
    tokens.flatMap((token) =>
      token.kind === 'option' && (token.name === 'rule' || token.name === 'disable')
        ? [{ name: token.name, value: token.value }]
        : [],
    ),
  );

  const reports: FileReport[] = [];
  let unreadable = false;
  for (const path of positionals.length > 0 ? positionals : ['-']) {
    const file = path === '-' ? 'stdin' : path;
    let text: string;
    try {
      text = await (path === '-' ? io.readStdin() : io.readFile(path));
    } catch (error) {
      const reason = error instanceof Error && 'code' in error ? String(error.code) : 'read failed';
      io.err(`record-lint: cannot read ${printable(file)} (${reason})\n`);
      unreadable = true;
      continue;
    }
    reports.push({ file, text, diagnostics: lint(text, { rules }) });
  }

  // "0 errors" under "cannot read" would look like a clean record.
  if (reports.length === 0 && values.format === 'human') return EXIT_USAGE;

  io.out(values.format === 'json' ? formatJson(reports) : formatHuman(reports));
  if (unreadable) return EXIT_USAGE;
  return totals(reports).errorCount > 0 ? EXIT_FINDINGS : EXIT_OK;
}

/** Returns the exit status. Never throws. */
export async function run(argv: readonly string[], io: Io): Promise<number> {
  try {
    return await execute(argv, io);
  } catch (error) {
    if (error instanceof UsageError) {
      io.err(`record-lint: ${printable(error.message)}\nTry "record-lint --help".\n`);
    } else {
      // Only the error's name: a message could contain part of a record.
      io.err(`record-lint: internal error (${error instanceof Error ? error.name : 'unknown'})\n`);
    }
    return EXIT_USAGE;
  }
}
