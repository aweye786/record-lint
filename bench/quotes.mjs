// Measures how the quote scanner trades exposed speech against hidden findings.
// Seeded, so two builds are compared on the same records.
//
//   npm run build && node bench/quotes.mjs [directory holding a build of lint.js]
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const build = resolve(process.argv[2] ?? 'dist');
const { lint } = await import(pathToFileURL(`${build}/lint.js`).href);

const RECORDS = 5000;

/** mulberry32, as in test/random.ts. */
function random(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (below) => Math.floor(next() * below);
  return {
    int,
    chance: (p) => next() < p,
    pick: (items) => items[int(items.length)],
  };
}

/** A judgement word that only the writer uses, and one that only speech uses. */
const WRITER = 'rude';
const SPOKEN = 'defiant';

const SINGLE = [
  ["'", "'"],
  ['‘', '’'],
];
const DOUBLE = [
  ['"', '"'],
  ['“', '”'],
];

const PLAIN = ['you', 'are', 'so', 'go', 'away', 'leave', 'me', 'it', 'that', 'not', 'mine', 'now'];
const ENDINGS = ['', ' kids', ' lot', ' again', ' Miss', ' boy', ' teachers', ' you', ' mate', ' in'];
const POSSESSIVES = ["boys'", "girls'", 'pupils’', "Jones'", "teachers'"];
const CONTRACTIONS = ["you're", "don't", "can't", 'isn’t', "it's", "I'm"];
/** Dropped letters the scanner has in a table, and ones it may not. */
const KNOWN_DROPS = ["nothin'", "bein'", "o'", "an'", '’em', "'cause"];
const OTHER_DROPS = ["wi'", "gi'", "ha'", "fo'", "de'", "mo'", "jus'", "mus'", "ol'", "kep'"];
/** Writer's possessives with nothing owned straight after them, the awkward kind. */
const AWKWARD = [
  " He waited by the boys' and girls' toilets.",
  " The coat was the boys'.",
  " The idea was the girls', not Pupil A's.",
  " He took the pupils' bags.",
];
/** What the writer puts straight after speech. */
const AFTER = [
  ' and left.',
  '.',
  ', then left.',
  ' to me.',
  ' before leaving.',
  ' loudly.',
  ' again.',
  ' Staff stepped in.',
  ' as they left.',
];
const SHORT_SPEECH = ['no', 'yes', 'stop', 'shut up', 'go away', 'whatever', 'this', 'fine', 'what'];

function some(r, pool, min, max) {
  return Array.from({ length: min + r.int(max - min + 1) }, () => r.pick(pool)).join(' ');
}

/** Text built from the writer's words and speech, remembering which is which. */
function builder() {
  let text = '';
  const speech = [];
  const writer = [];
  return {
    write(words) {
      text += words;
    },
    judge() {
      writer.push(text.length);
      text += WRITER;
    },
    say(words) {
      speech.push([text.length, text.length + words.length]);
      text += words;
    },
    done: () => ({ text, speech, writer }),
  };
}

function utterance(r, extra = [], end = r.pick(ENDINGS)) {
  const words = [some(r, PLAIN, 0, 3), SPOKEN, some(r, [...PLAIN, ...extra], 0, 3)];
  return words.filter(Boolean).join(' ') + end;
}

/** A writer's sentence with one judgement word that ought to be reported. */
function comment(r, b) {
  b.write(r.pick([' Pupil A was ', ' He was ', ' and was ', ' Then Pupil B was ']));
  b.judge();
  if (r.chance(0.35)) b.write(` to the ${r.pick(POSSESSIVES)} friends`);
  b.write(r.pick(['.', '.', ' and left.', ',']));
}

const SCENARIOS = {
  'everyday single quotes'(r, b) {
    const [open, close] = r.pick(SINGLE);
    for (let count = r.int(3); count >= 0; count -= 1) {
      b.write(r.pick([' Pupil A said ', ' Staff heard ', ' He shouted ']));
      const words = r.chance(0.5) ? r.pick(SHORT_SPEECH) : utterance(r, CONTRACTIONS);
      b.say(open + words + r.pick(['', '', '.', ',', '!']) + close);
      comment(r, b);
    }
    if (r.chance(0.5)) b.write(r.pick(AWKWARD));
  },
  'dropped letters in the table'(r, b) {
    const [open, close] = r.pick(SINGLE);
    b.write('Pupil A said ');
    b.say(`${open}${utterance(r, KNOWN_DROPS)} ${r.pick(KNOWN_DROPS)} ${utterance(r)}${close}`);
    b.write(r.pick(AFTER));
    comment(r, b);
  },
  'other dropped letters'(r, b) {
    const [open, close] = r.pick(SINGLE);
    b.write('Pupil A said ');
    const drop = r.pick(OTHER_DROPS).replace("'", close);
    b.say(`${open}${some(r, PLAIN, 0, 3)} ${drop} ${utterance(r)}${close}`);
    b.write(r.pick(AFTER));
    comment(r, b);
  },
  'two paragraphs'(r, b) {
    const [open, close] = r.pick(SINGLE);
    b.write('Pupil A shouted ');
    const middle = r.chance(0.5) ? ` ${r.pick(POSSESSIVES)} ${r.pick(PLAIN)}` : '';
    b.say(`${open}${utterance(r)}${middle}.\n\n${utterance(r)}${close}`);
    b.write(r.pick(AFTER));
    comment(r, b);
  },
  'speech quoting speech after a shortening'(r, b) {
    const [open, close] = r.pick(SINGLE);
    b.write('Pupil A said ');
    const inner = `${open}${r.pick(SHORT_SPEECH)}${close}`;
    // Sometimes the judgement comes before the inner quotation, not only after it.
    const before = r.chance(0.5) ? `are ${SPOKEN} and ` : '';
    const start = r.pick(['’cause', "'til", "'cos", "'er,"]);
    b.say(`${open}${start.slice(1)} you ${before}said ${inner} ${utterance(r, CONTRACTIONS)}${close}`);
    b.write(r.pick(AFTER));
    comment(r, b);
  },
  'stray mark before a double quotation'(r, b) {
    const [open, close] = r.pick(DOUBLE);
    b.write(r.pick(['x ’y ', "He gave 'em back and ", "Note 'a. "]));
    b.write('Pupil A said ');
    const gap = r.chance(0.5) ? '.\n\n' : ', ';
    b.say(`${open}the ${r.pick(POSSESSIVES)} bags ${utterance(r)}${gap}${utterance(r)}${close}`);
    b.write(r.pick(AFTER));
    comment(r, b);
  },
  'double quotes only'(r, b) {
    const [open, close] = r.pick(DOUBLE);
    for (let count = r.int(3); count >= 0; count -= 1) {
      b.write(' Pupil A said ');
      b.say(open + utterance(r, [...CONTRACTIONS, ...KNOWN_DROPS, ...POSSESSIVES]) + close);
      comment(r, b);
    }
  },
};

const percent = (part, whole) => `${((100 * part) / whole).toFixed(1)}%`.padStart(6);

console.log(`${RECORDS} records for each row; the build is in ${build}`);
console.log('scenario'.padEnd(42), 'speech exposed', 'findings hidden', 'unmatched');

for (const [index, [name, make]] of Object.entries(SCENARIOS).entries()) {
  let exposed = 0;
  let hidden = 0;
  let writerWords = 0;
  let warned = 0;
  for (let record = 0; record < RECORDS; record += 1) {
    const b = builder();
    make(random(index * RECORDS + record + 1), b);
    const { text, speech, writer } = b.done();
    const found = lint(text, { rules: { 'vague-time': 'off' } });
    const reported = new Set(found.filter((d) => d.ruleId === 'judgement-word').map((d) => d.range.offset));
    // Exposed: the record has a finding somewhere inside what was said.
    const inside = [...reported].some((at) => speech.some(([from, to]) => at >= from && at < to));
    if (inside) exposed += 1;
    writerWords += writer.length;
    hidden += writer.filter((at) => !reported.has(at)).length;
    if (found.some((d) => d.ruleId === 'unmatched-quote')) warned += 1;
  }
  console.log(
    name.padEnd(42),
    percent(exposed, RECORDS).padStart(14),
    percent(hidden, writerWords).padStart(15),
    percent(warned, RECORDS).padStart(9),
  );
}
