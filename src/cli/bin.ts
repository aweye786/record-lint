#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { buffer } from 'node:stream/consumers';

import { EXIT_USAGE, run } from './run.js';

// A closed pipe, as in `record-lint notes.txt | head`, is not a failure. Any other
// failure to write must not exit 1, which would read as "errors found".
const writeFailures: string[] = [];
for (const stream of [process.stdout, process.stderr]) {
  stream.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EPIPE' || writeFailures.length > 0) return;
    writeFailures.push(String(error.code));
    process.exitCode = EXIT_USAGE;
    process.stderr.write(`record-lint: cannot write the report (${String(error.code)})\n`);
  });
}

const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/**
 * Guessing at another encoding would be worse than refusing: UTF-16 reads as a
 * clean record, and Windows-1252 quotation marks vanish, so speech gets checked.
 */
function decode(bytes: Buffer): string {
  try {
    if (!bytes.includes(0)) return utf8.decode(bytes);
  } catch {
    // Not valid UTF-8; reported below.
  }
  throw Object.assign(new Error('not text'), { code: 'not UTF-8 text' });
}

const status = await run(process.argv.slice(2), {
  readFile: async (path) => decode(await readFile(path)),
  readStdin: async () => {
    if (process.stdin.isTTY) {
      process.stderr.write('record-lint: reading standard input; end with Ctrl-D (Windows: Ctrl-Z, Enter)\n');
    }
    return decode(await buffer(process.stdin));
  },
  out: (chunk) => void process.stdout.write(chunk),
  err: (chunk) => void process.stderr.write(chunk),
});
process.exitCode = writeFailures.length > 0 ? EXIT_USAGE : status;
