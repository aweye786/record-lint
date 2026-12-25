# Contributing

## Invented records only

Never put a real record, a real pupil's name or anything that could identify a child into an issue, a pull
request, a test or a commit message. Rewrite the wording with "Pupil A" and "Pupil B" and change the
details.

## Setting up

Node 22.13 or later is needed for the development tools.

```sh
npm ci
npm run lint
npm run format:check
npm run typecheck
npm run build
npm run build:site
npm test
```

CI runs the same commands.

## What makes a good change

- **A false positive or false negative:** open with the shortest invented sentence that shows it. Add that
  sentence as a test first.
- **A new word:** say why it describes character or motive and not an action, and what to write instead.
  See "Adding a word" in [docs/design.md](docs/design.md).
- **A new rule:** say what the false-positive rate looks like on ordinary records. See "Adding a rule".
- **A change to quote handling:** it must not cause any quoted text to be checked. Add cases to
  `test/quotes.test.ts` and keep the property tests passing.

## Principles

- No runtime dependencies.
- No network access, and nothing written to disk.
- Deterministic: the same input gives the same output.
- When unsure whether text is quoted, treat it as quoted.
- Documented limits are better than guesses.
