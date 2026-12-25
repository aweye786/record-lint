# record-lint

[![CI](https://github.com/aweye786/record-lint/actions/workflows/ci.yml/badge.svg)](https://github.com/aweye786/record-lint/actions/workflows/ci.yml)

**[Try the Incident Record Checker](https://aweye786.github.io/record-lint/)**: a page where school staff paste
an incident write-up and see which words are opinion instead of fact. It works on a phone, with nothing to install.

record-lint is the TypeScript library and command line tool behind that page. It turns a few pieces of writing
guidance, such as "describe actions, not character", into tested checks that always give the same result for the
same text.

- **Who it is for:** teachers, teaching assistants and lunchtime staff who write behaviour records. The library
  and command line are for developers.
- **What it leaves alone:** what somebody said. A child's words should stay as they were spoken, so when the code
  cannot tell whose words they are, it leaves them alone. It does not always get this right, and the
  [known failures](docs/design.md#known-quoting-failures) are listed.
- **What it does not do:** it is not a safeguarding tool, it does not understand the text, it never rewrites it,
  and it does not send it anywhere. Nobody with safeguarding experience has checked its advice yet.

![The page with an invented example: "defiant", "He wanted" and "stormed out" are marked, and a note explains the first.](docs/images/checker.png)

There are no runtime dependencies. The part worth reading first is the
[quote scanner](src/text/quotes.ts), which decides what is speech when quotation marks and apostrophes are the same
character. [docs/design.md](docs/design.md) explains the choices, what was measured and where it still goes wrong.

## Example on the command line

The record, which is invented:

```text
Pupil A was defiant when asked to sit down. He wanted to get a reaction and then stormed out.
Pupil B said, "You're so aggressive," and Pupil A left the room.
```

The report:

```text
$ node dist/cli/bin.js examples/record.txt
examples/record.txt:1:1: warning vague-time: No clock time or school period found.
  help: Add the clock time, or the lesson or part of the day, such as "10:15" or "period 3".

examples/record.txt:1:13: error judgement-word: "defiant" describes character, not an action.
  1 | Pupil A was defiant when asked to sit down. He wante...
    |             ^^^^^^^
  help: Say what was asked and what the pupil did or said instead.

examples/record.txt:1:45: warning mind-reading: "He wanted" states what was in someone's mind as fact.
  1 | ...l A was defiant when asked to sit down. He wanted to get a reaction and then sto...
    |                                            ^^^^^^^^^
  help: Say what you saw or heard that made you think this.

examples/record.txt:1:82: error judgement-word: "stormed out" colours the action instead of describing it.
  1 | ...n. He wanted to get a reaction and then stormed out.
    |                                            ^^^^^^^^^^^
  help: Write "left the room" and add anything observable, such as the door closing loudly.

2 errors, 2 warnings
```

"Aggressive" on the second line is not reported, because a pupil said it.

## Install

Running it needs Node 22 or later. There is no published package, so it is built from a clone, which needs the
development tools. Installing the development tools needs Node 22.13 or later.

```sh
git clone https://github.com/aweye786/record-lint.git
cd record-lint
npm install
npm run build
```

## Use

```sh
node dist/cli/bin.js record.txt                      # one or more files
node dist/cli/bin.js < record.txt                    # or standard input
node dist/cli/bin.js --format json record.txt
node dist/cli/bin.js --disable vague-time record.txt
node dist/cli/bin.js --rule possible-name --rule mind-reading=error record.txt
```

Where `--rule` and `--disable` name the same rule, the later one wins.

`npm link` puts it on your path as `record-lint`. Exit status is 0 when there are no errors (warnings are
allowed), 1 when there are errors, and 2 for bad usage, an unreadable file or a report that could not be written.
Input must be UTF-8 text; a file in another encoding, such as UTF-16, is refused.

### As a library

```js
import { lint } from './dist/index.js';

const diagnostics = lint('At 10:15 Pupil A was defiant.', {
  rules: { 'mind-reading': 'off', 'judgement-word': 'warning' },
  extraWords: [{ phrase: 'silly', suggestion: 'Say what was done.' }],
});
// [{ ruleId: 'judgement-word', severity: 'warning', message, suggestion,
//    range: { offset: 21, length: 7, line: 1, column: 22 }, excerpt: 'defiant' }]
```

`lint` is pure: no input or output, and no state between calls. `offset` and `length` are UTF-16 code
units. `line` and `column` are 1-based, with columns counted in code points.

## Incident Record Checker

The [page](https://aweye786.github.io/record-lint/) is for school staff, on a phone or a computer. Paste a
write-up, or try the invented example, and each word worth another look is highlighted, numbered and explained
in plain language. It uses the default rules. A box, unticked to begin with, adds `possible-name`. The spec is in [docs/incident-record-checker.md](docs/incident-record-checker.md).

It runs the same compiled modules as the command line; a test compares the two byte for byte. After the page
has loaded it makes no requests and stores nothing. Its content security policy tells the browser to block
scripts from other sites and background connections. It cannot guard against browser extensions or anything
else on your computer.

It needs a browser from roughly 2023 or later; Safari needs 16.4, because the quote scanner uses regular
expression lookbehind. In an older browser, or with JavaScript off, the page says that the checker has not
started.

To build it and serve it locally (it does not work opened straight from disk):

```sh
npm run build:site                      # writes site/
python3 -m http.server --directory site --bind 127.0.0.1
```

The source is in [`playground/`](playground/). There is no bundler and no framework. Pushes to `main` publish
it with [GitHub Pages](.github/workflows/pages.yml).

## Rules

| Rule                                                   | Default | Flags                                                                                    |
| ------------------------------------------------------ | ------- | ---------------------------------------------------------------------------------------- |
| [`judgement-word`](docs/rules/judgement-word.md)       | error   | Words that describe character or guess at motive: "defiant", "on purpose", "kicked off". |
| [`mind-reading`](docs/rules/mind-reading.md)           | warning | A pupil's thoughts or feelings stated as fact: "he wanted to", "she was angry".          |
| [`vague-time`](docs/rules/vague-time.md)               | warning | No clock time or school period anywhere in the record.                                   |
| [`absolute-language`](docs/rules/absolute-language.md) | warning | "Always", "never", "every time" about a pupil.                                           |
| [`possible-name`](docs/rules/possible-name.md)         | off     | Two or more capitalised words that may be a name.                                        |
| [`unmatched-quote`](docs/rules/unmatched-quote.md)     | warning | A quotation mark with no partner, which leaves text unchecked.                           |

## Limits and non-goals

- It checks wording only. A clean result does not mean a record is accurate, fair or complete.
- Prefer double quotation marks for speech. A single mark can also be an apostrophe, so it is more often
  misread.
- **It is not a safeguarding tool.** It does not detect risk, harm or disclosures. If something worries
  you, follow your school's safeguarding procedure.
- Your school's own recording policy comes first. Where it asks for something different, follow it.
- Do not paste real pupil names into any tool, including this one. Use initials or "Pupil A".
- It works on English, written in the UK style.
- It has no parser and no understanding. It misses things and sometimes flags what is fine. The known
  cases are listed in [docs/design.md](docs/design.md#known-false-positives).

## Privacy

- No network access and no telemetry.
- It writes nothing to disk. There is no cache, log or history.
- Its report, on your terminal or wherever you redirect it, quotes parts of the input. Treat that output
  with the same care as the record itself. CI logs are usually not an appropriate place for it.

A test checks that the source imports only the few Node modules it needs and calls no function that sends
or writes files. Your terminal, shell or
editor may keep their own history, which this tool cannot control.

## Speed

On a cloud virtual machine (4 logical CPUs, Intel Xeon at 2.10 GHz, Node 22.24.0, Linux), `lint` took about
460 microseconds for a record of 1,000 characters, roughly 3 million characters per second. This is the
median of 15 passes over 2,000 invented records after warm-up, with default rules, and excludes process
start-up. Run `npm run bench` to measure your own.

## Development

```sh
npm ci
npm run lint          # ESLint with type information
npm run format:check  # Prettier
npm run typecheck
npm test              # builds dist/ and site/, then runs Vitest
npm run bench
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/design.md](docs/design.md).

## Licence

[MIT](LICENSE).
