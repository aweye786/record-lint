/** Turns claims made in the documentation into checks. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { run } from '../src/cli/run.js';
import { lint, RULE_IDS } from '../src/lint.js';
import { RULES } from '../src/rules/index.js';
import type { RuleId } from '../src/types.js';

const root = new URL('../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, root), 'utf8').replaceAll('\r\n', '\n');

/** The fenced block under a heading. */
function block(markdown: string, heading: string): string {
  const match = new RegExp(`^## ${heading}$[\\s\\S]*?^\`\`\`\\w*\\n([\\s\\S]*?)\\n\`\`\`$`, 'm').exec(
    markdown,
  );
  if (match?.[1] === undefined) throw new Error(`No code block under "${heading}"`);
  return match[1];
}

it('has one page for each rule', () => {
  expect(readdirSync(new URL('docs/rules/', root)).sort()).toEqual(RULE_IDS.map((id) => `${id}.md`).sort());
});

describe.each(RULE_IDS)('docs/rules/%s.md', (id: RuleId) => {
  const page = read(`docs/rules/${id}.md`);
  const found = (text: string): boolean =>
    lint(text, id === 'possible-name' ? { rules: { [id]: 'warning' } } : {}).some((d) => d.ruleId === id);

  it.each(block(page, 'Flagged').split('\n'))('flags: %s', (line) => {
    expect(found(line)).toBe(true);
  });

  it.each(block(page, 'Accepted').split('\n'))('accepts: %s', (line) => {
    expect(found(line)).toBe(false);
  });
});

describe('docs/design.md', () => {
  const design = read('docs/design.md').replaceAll(/ +/g, ' ');
  /** The rows of a table of known mistakes. */
  const rows = (heading: string): string[][] =>
    design
      .slice(design.indexOf(`\n## ${heading}\n`) + 1)
      .replace(/\n## [\s\S]*/, '')
      .split('\n')
      .filter((line) => line.startsWith('| `'))
      .map((line) => line.split('|').map((cell) => cell.trim().replaceAll('`', '')));

  // With a heading renamed, the checks below would have no cases and would pass.
  it.each(['Known false positives', 'Known false negatives'])('has a table under "%s"', (heading) => {
    expect(design).toContain(`\n## ${heading}\n`);
    expect(rows(heading).length).toBeGreaterThan(3);
  });

  it.each(rows('Known false positives'))('%s"%s" is reported by %s', (_start, text, rule) => {
    expect(lint(text).map((d) => d.ruleId)).toContain(rule);
  });

  it.each(rows('Known false negatives').map((cells) => cells[1] ?? ''))('"%s" is missed', (text) => {
    expect(lint(text).filter((d) => d.ruleId !== 'vague-time')).toEqual([]);
  });
});

/** Turns a heading into the anchor GitHub gives it. */
const anchor = (heading: string): string =>
  heading
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N} _-]/gu, '')
    .replaceAll(' ', '-');

describe('links', () => {
  const pages = [
    'README.md',
    'CONTRIBUTING.md',
    ...readdirSync(new URL('docs/', root), { recursive: true, encoding: 'utf8' })
      .filter((path) => path.endsWith('.md'))
      .map((path) => `docs/${path.replaceAll('\\', '/')}`),
  ];
  const links = pages.flatMap((page) =>
    [...read(page).matchAll(/\]\(([^)\s]+)\)/g)]
      .map((match) => match[1] ?? '')
      .filter((target) => !target.startsWith('https://'))
      .map((target) => [page, target] as const),
  );

  it.each(links)('%s links to something that exists: %s', (page, target) => {
    const url = new URL(target, new URL(page, root));
    const { hash } = url;
    url.hash = '';
    expect(existsSync(url)).toBe(true);
    if (hash === '') return;
    const headings = [...readFileSync(url, 'utf8').matchAll(/^#+ (.+)$/gm)].map((match) => match[1] ?? '');
    expect(headings.map(anchor)).toContain(hash.slice(1));
  });
});

describe('README', () => {
  const readme = read('README.md');

  it('shows the output the program really gives for the example record', async () => {
    const example = read('examples/record.txt');
    expect(block(readme, 'Example on the command line')).toBe(example.trimEnd());

    let out = '';
    await run(['examples/record.txt'], {
      readFile: () => Promise.resolve(example),
      readStdin: () => Promise.resolve(''),
      out: (chunk) => (out += chunk),
      err: () => undefined,
    });
    expect(readme).toContain(`\`\`\`text\n$ node dist/cli/bin.js examples/record.txt\n${out}\`\`\``);
  });

  it('states the Node versions for running and for developing', () => {
    const { engines } = JSON.parse(read('package.json')) as { engines: { node: string } };
    const minimum = engines.node.replace('>=', '');
    expect(readme).toContain(`Running it needs Node ${minimum} or later.`);
    expect(readme).toContain('Installing the development tools needs Node 22.13 or later.');
  });

  it('lists every rule with its default', () => {
    // Prettier pads table cells, so compare without the padding.
    const rows = readme.replaceAll(/ +/g, ' ');
    for (const rule of RULES) {
      expect(rows).toContain(`| [\`${rule.id}\`](docs/rules/${rule.id}.md) | ${rule.defaultSetting} |`);
    }
  });
});

/**
 * "No network access and never writes the input anywhere", as a property of the
 * imports: without these modules and globals there is nothing to do it with.
 */
describe('privacy', () => {
  const sources = readdirSync(new URL('src/', root), { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.ts'))
    .map((path) => [path.replaceAll('\\', '/'), read(`src/${path}`)] as const);
  const ALLOWED = ['node:fs/promises', 'node:process', 'node:stream/consumers', 'node:util'];

  it.each(sources)('%s imports nothing that can send or store text', (path, source) => {
    const imports = [...source.matchAll(/(?:from|import\()\s*'([^']+)'/g)].map((match) => match[1] ?? '');
    const external = imports.filter((specifier) => !specifier.startsWith('.'));
    for (const specifier of external) expect(ALLOWED).toContain(specifier);
    if (!path.startsWith('cli/')) expect(external).toEqual([]);
    expect(source).not.toMatch(/\b(?:fetch|WebSocket|XMLHttpRequest|require)\s*\(/);
    expect(source).not.toMatch(/\b(?:writeFile|appendFile|createWriteStream|console\.)/);
  });

  it('has no runtime dependencies', () => {
    expect(JSON.parse(read('package.json'))).not.toHaveProperty('dependencies');
  });
});
