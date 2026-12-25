#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { text } from 'node:stream/consumers';

import { run } from './run.js';

// A closed pipe, as in `record-lint notes.txt | head`, is not a failure.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EPIPE') throw error;
});

process.exitCode = await run(process.argv.slice(2), {
  readFile: (path) => readFile(path, 'utf8'),
  readStdin: () => {
    if (process.stdin.isTTY) {
      process.stderr.write('record-lint: reading standard input; end with Ctrl-D (Windows: Ctrl-Z, Enter)\n');
    }
    return text(process.stdin);
  },
  out: (chunk) => void process.stdout.write(chunk),
  err: (chunk) => void process.stderr.write(chunk),
});
