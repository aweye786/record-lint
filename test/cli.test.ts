import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { HELP, run, type Io } from '../src/cli/run.js';
import { VERSION } from '../src/version.js';

async function cli(argv: string[], files: Record<string, string> = {}, stdin = '') {
  let out = '';
  let err = '';
  const io: Io = {
    readFile: (path) => {
      const text = files[path];
      return text === undefined
        ? Promise.reject(Object.assign(new Error('missing'), { code: 'ENOENT' }))
        : Promise.resolve(text);
    },
    readStdin: () => Promise.resolve(stdin),
    out: (chunk) => (out += chunk),
    err: (chunk) => (err += chunk),
  };
  const status = await run(argv, io);
  return { status, out, err };
}

describe('command line', () => {
  it('prints a finding with its source line and carets', async () => {
    const result = await cli(['a.txt'], { 'a.txt': 'At 10:15\nPupil A was rude.\n' });
    expect(result).toEqual({
      status: 1,
      err: '',
      out: [
        'a.txt:2:13: error judgement-word: "rude" describes character, not an action.',
        '  2 | Pupil A was rude.',
        '    |             ^^^^',
        '  help: Write down the words or gesture used.',
        '',
        '1 error, 0 warnings',
        '',
      ].join('\n'),
    });
  });

  it.each([[[]], [['-']]])('reads standard input for %j', async (argv) => {
    const result = await cli(argv, {}, 'At 10:15 rude');
    expect(result.status).toBe(1);
    expect(result.out).toContain('stdin:1:10:');
  });

  it('exits 0 when there are only warnings', async () => {
    const result = await cli([], {}, 'Pupil A left.');
    expect(result.status).toBe(0);
    expect(result.out).toContain('0 errors, 1 warning\n');
    expect(result.out).not.toContain('|');
  });

  it('writes JSON', async () => {
    const result = await cli(['--format', 'json', 'a', 'b'], { a: 'At 10:15 rude', b: 'At 10:15 ok' });
    expect(JSON.parse(result.out)).toMatchObject({
      files: [
        { file: 'a', diagnostics: [{ ruleId: 'judgement-word', excerpt: 'rude' }] },
        { file: 'b', diagnostics: [] },
      ],
      errorCount: 1,
      warningCount: 0,
    });
  });

  it('escapes control characters in JSON without changing what it says', async () => {
    // A C1 escape, a right-to-left override and DEL, which JSON may carry raw.
    const file = 'a\u009b\u202e\u007f.txt';
    const result = await cli(['--format', 'json', file], { [file]: 'At 10:15 he \u009b was angry' });
    expect(result.out).not.toMatch(/[\u007f-\u009f\u202e]/);
    expect(JSON.parse(result.out)).toMatchObject({
      files: [{ file, diagnostics: [{ excerpt: 'he \u009b was angry' }] }],
    });
  });

  it('switches rules on and off and changes severity', async () => {
    const text = 'Jordan Smith was rude.';
    const off = await cli(['--disable', 'judgement-word', '--disable=vague-time'], {}, text);
    expect(off.out).toBe('0 errors, 0 warnings\n');
    const on = await cli(['--rule', 'possible-name', '--rule', 'judgement-word=warning'], {}, text);
    expect(on.status).toBe(0);
    expect(on.out).toContain('warning possible-name');
    expect(on.out).toContain('warning judgement-word');
    const raised = await cli(['--rule=vague-time=error'], {}, 'ok');
    expect(raised.status).toBe(1);
  });

  it.each([
    [['--disable', 'judgement-word', '--rule', 'judgement-word'], 'error judgement-word'],
    [['--disable=judgement-word', '--rule=judgement-word=warning'], 'warning judgement-word'],
    [['--rule', 'judgement-word=warning', '--disable', 'judgement-word'], '0 errors, 0 warnings'],
    [['--rule', 'judgement-word=warning', '--rule', 'judgement-word'], 'warning judgement-word'],
    [['--rule', 'possible-name=error', '--rule', 'possible-name'], 'error possible-name'],
    [['--disable', 'possible-name', '--rule', 'possible-name'], 'warning possible-name'],
  ])('lets the later flag for a rule win: %j', async (argv, expected) => {
    const result = await cli(argv, {}, 'At 10:15 Jordan Smith: rude');
    expect(result.out).toContain(expected);
  });

  it('keeps the default severity when --rule names a rule that is already on', async () => {
    const result = await cli(['--rule', 'judgement-word'], {}, 'At 10:15 rude');
    expect(result.status).toBe(1);
  });

  it.each([
    [['--format', 'xml'], '--format must be'],
    [['--rule', 'nope'], 'unknown rule "nope"'],
    [['--disable', 'nope'], 'unknown rule "nope"'],
    [['--rule', 'vague-time=fatal'], 'expected --rule vague-time=error'],
    [['--rule', 'vague-time=error=x'], 'expected --rule vague-time=error'],
    [['--nonsense'], "Unknown option '--nonsense'"],
    [['--format'], 'argument missing'],
  ])('rejects %j with status 2', async (argv, message) => {
    const result = await cli(argv);
    expect(result.status).toBe(2);
    expect(result.err).toContain(message);
    expect(result.out).toBe('');
  });

  it('reports an unreadable file, checks the others and exits 2', async () => {
    const result = await cli(['missing', 'a'], { a: 'At 10:15 rude' });
    expect(result.status).toBe(2);
    expect(result.err).toBe('record-lint: cannot read missing (ENOENT)\n');
    expect(result.out).toContain('a:1:10:');
  });

  it('does not say "0 errors" when nothing could be read', async () => {
    const result = await cli(['missing\u001b']);
    expect(result).toEqual({ status: 2, out: '', err: 'record-lint: cannot read missing\ufffd (ENOENT)\n' });
    const json = await cli(['--format', 'json', 'missing']);
    expect(json.status).toBe(2);
    expect(JSON.parse(json.out)).toEqual({ files: [], errorCount: 0, warningCount: 0 });
  });

  it('never repeats an error message from inside the linter', async () => {
    let err = '';
    const status = await run([], {
      readFile: () => Promise.resolve(''),
      readStdin: () => Promise.resolve('secret words'),
      out: () => {
        throw new RangeError('secret words');
      },
      err: (chunk) => (err += chunk),
    });
    expect(status).toBe(2);
    expect(err).toBe('record-lint: internal error (RangeError)\n');
  });

  it('keeps terminal control sequences in a record off the screen', async () => {
    const hostile = 'At 10:15 \u001b[2J\u009b31m\u202erude\u0007';
    const result = await cli(['a\u001b.txt'], { 'a\u001b.txt': hostile });
    expect(result.out).not.toMatch(/[\u0007\u001b\u009b\u202e]/);
    expect(result.out).toContain('\ufffd[2J');
  });

  it.each([
    ['tab', '\trude', '    | \t^^^^'],
    ['wide characters', '中文 rude', '    |      ^^^^'],
    ['combining mark', 'e\u0301 rude', '    |   ^^^^'],
  ])('lines carets up after a %s', async (_, line, expected) => {
    const result = await cli(['--disable', 'vague-time'], {}, line);
    expect(result.out.split('\n')).toContain(expected);
  });

  it('shows a window of a long line', async () => {
    const result = await cli([], {}, `At 10:15 ${'word '.repeat(100)}rude ${'word '.repeat(100)}`);
    const lines = result.out.split('\n');
    expect(lines[1]).toMatch(/^ {2}1 \| \.\.\..*rude.*\.\.\.$/);
    expect(lines[1]?.length).toBeLessThan(100);
    expect(lines[2]?.indexOf('^')).toBe(lines[1]?.indexOf('rude'));
  });

  it('marks a line as cut only where it was cut', async () => {
    // 40 code points from the start of the finding to the end of the line, and then 41.
    const whole = await cli([], {}, `At 10:15 rude ${'x'.repeat(35)}`);
    expect(whole.out).toContain(`At 10:15 rude ${'x'.repeat(35)}\n`);
    const cut = await cli([], {}, `At 10:15 rude ${'x'.repeat(36)}`);
    expect(cut.out).toContain(`At 10:15 rude ${'x'.repeat(35)}...\n`);
  });

  it('leaves a byte order mark out of the line it shows', async () => {
    const result = await cli([], {}, '\ufeffAt 10:15 rude');
    expect(result.out).toContain('  1 | At 10:15 rude\n    |          ^^^^\n');
  });

  it('formats many findings on one very long line in reasonable time', async () => {
    const started = performance.now();
    await cli([], {}, 'rude '.repeat(40_000));
    // Generous: a quadratic path takes minutes at this size.
    expect(performance.now() - started).toBeLessThan(5000);
  });

  it('shows the first line of a finding that wraps', async () => {
    const result = await cli([], {}, 'At 10:15 for no\nreason');
    expect(result.out).toContain('  1 | At 10:15 for no\n    |          ^^^^^^\n');
  });

  it('prints help and the version', async () => {
    expect(await cli(['--help'])).toEqual({ status: 0, out: HELP, err: '' });
    expect(await cli(['-h'])).toEqual({ status: 0, out: HELP, err: '' });
    expect(await cli(['--version'])).toEqual({ status: 0, out: `${VERSION}\n`, err: '' });
  });

  it('has the same version as package.json', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    };
    expect(VERSION).toBe(manifest.version);
  });
});

describe('built program', () => {
  const bin = fileURLToPath(new URL('../dist/cli/bin.js', import.meta.url));
  let directory = '';

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'record-lint-'));
  });
  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('reads standard input and sets the exit status', () => {
    const result = spawnSync(process.execPath, [bin], { input: 'At 10:15 rude', encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('stdin:1:10: error judgement-word');
    expect(result.stderr).toBe('');
  });

  it.each([
    ['UTF-16 with a byte order mark', Buffer.from('\ufeffAt 10:15 rude', 'utf16le')],
    ['UTF-16 without one', Buffer.from('At 10:15 rude', 'utf16le')],
    ['Windows-1252 curly quotes', Buffer.from('At 10:15 he said \u0093rude\u0094', 'latin1')],
    ['binary data', Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x00, 0x00])],
  ])('refuses %s rather than guessing at it', (_, bytes) => {
    writeFileSync(join(directory, 'record.txt'), bytes);
    const fromFile = spawnSync(process.execPath, [bin, 'record.txt'], { cwd: directory, encoding: 'utf8' });
    expect(fromFile.status).toBe(2);
    expect(fromFile.stderr).toBe('record-lint: cannot read record.txt (not UTF-8 text)\n');
    const fromStdin = spawnSync(process.execPath, [bin], { input: bytes, encoding: 'utf8' });
    expect(fromStdin.status).toBe(2);
    expect(fromStdin.stderr).toBe('record-lint: cannot read stdin (not UTF-8 text)\n');
  });

  it('keeps a byte order mark, so offsets still match the file', () => {
    const result = spawnSync(process.execPath, [bin, '--format', 'json'], {
      input: '\ufeffAt 10:15 rude',
      encoding: 'utf8',
    });
    expect(JSON.parse(result.stdout)).toMatchObject({
      files: [{ diagnostics: [{ range: { offset: 10, column: 10 } }] }],
    });
  });

  // /dev/full fails every write, as a full disk does.
  it.skipIf(!existsSync('/dev/full'))('exits 2 when the report cannot be written', () => {
    const full = openSync('/dev/full', 'w');
    const result = spawnSync(process.execPath, [bin], {
      input: 'At 10:15 ok',
      encoding: 'utf8',
      stdio: ['pipe', full, 'pipe'],
    });
    closeSync(full);
    expect(result.status).toBe(2);
    expect(result.stderr).toBe('record-lint: cannot write the report (ENOSPC)\n');
  });

  it('keeps its exit status when the error pipe is closed early', async () => {
    const child = spawn(process.execPath, [bin, 'missing'], {
      cwd: directory,
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    child.stderr.destroy();
    const status = await new Promise((resolve) => child.on('close', resolve));
    expect(status).toBe(2);
  });

  it('keeps its exit status when the report pipe is closed early', async () => {
    const child = spawn(process.execPath, [bin], { stdio: ['pipe', 'pipe', 'pipe'] });
    let err = '';
    child.stderr.on('data', (chunk: Buffer) => (err += chunk.toString()));
    child.stdout.destroy();
    child.stdin.end('At 10:15 rude\n'.repeat(5000));
    const status = await new Promise((resolve) => child.on('close', resolve));
    expect([status, err]).toEqual([1, '']);
  });

  it('creates no files', () => {
    writeFileSync(join(directory, 'record.txt'), 'Pupil A was rude.');
    spawnSync(process.execPath, [bin, 'record.txt'], { cwd: directory, env: { HOME: directory } });
    expect(readdirSync(directory)).toEqual(['record.txt']);
  });

  it('prints the version', () => {
    expect(execFileSync(process.execPath, [bin, '--version'], { encoding: 'utf8' })).toBe(`${VERSION}\n`);
  });
});
