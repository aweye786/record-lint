// Times lint() on invented records. Run with: npm run bench
import { cpus } from 'node:os';

import { lint } from '../dist/index.js';

const SENTENCES = [
  'At 10:15 Pupil A was asked to move to the front table.',
  'Pupil A said "you can\'t make me" and put their head on the desk.',
  "Pupil B told the TA 'he's always like that' and carried on working.",
  'Pupil A was defiant and stormed out of the room.',
  'He wanted to get a reaction.',
  "Staff followed Pupil A to the corridor and waited by the boys' coat pegs.",
  'Pupil A sat on the floor for four minutes, then returned to the lesson.',
  'She never listens.',
];

/** A record of about 1,000 characters, different for each index. */
function record(index) {
  let text = '';
  for (let at = index; text.length < 1000; at += 3) text += `${SENTENCES[at % SENTENCES.length]} `;
  return text;
}

const records = Array.from({ length: 2000 }, (_, index) => record(index));
const characters = records.reduce((sum, text) => sum + text.length, 0);

function pass() {
  const started = performance.now();
  let found = 0;
  for (const text of records) found += lint(text).length;
  return { milliseconds: performance.now() - started, found };
}

for (let warmUp = 0; warmUp < 3; warmUp += 1) pass();
const runs = Array.from({ length: 15 }, pass).sort((a, b) => a.milliseconds - b.milliseconds);
const median = runs[7];
const fastest = runs[0];
const slowest = runs.at(-1);

console.log(`Node ${process.version}, ${process.platform} ${process.arch}`);
console.log(`${cpus()[0].model.trim()}, ${cpus().length} logical CPUs`);
console.log(`${records.length} records, ${characters} characters, ${median.found} findings`);
console.log(
  `median of 15 passes: ${median.milliseconds.toFixed(0)} ms ` +
    `(range ${fastest.milliseconds.toFixed(0)} to ${slowest.milliseconds.toFixed(0)} ms)`,
);
console.log(
  `${((median.milliseconds / records.length) * 1000).toFixed(0)} microseconds per record, ` +
    `${(characters / median.milliseconds / 1000).toFixed(1)} million characters per second`,
);
