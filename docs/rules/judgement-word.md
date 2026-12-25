# judgement-word

Default severity: error.

## What it flags

Words and phrases that describe a person's character, guess at why they did something, or colour an
action instead of describing it. The list is a typed table in
[`src/rules/judgement-words.ts`](../../src/rules/judgement-words.ts). Every entry carries a suggestion.

## Why

"Pupil A was aggressive" tells the next reader what the writer concluded. "Pupil A shouted and pushed a
chair over" tells them what happened, and lets them reach their own conclusion. A label also tends to be
copied from one record into the next.

## Flagged

Each line is flagged.

```text
Pupil A was defiant.
Pupil A spoke aggressively to Pupil B.
This was attention-seeking behaviour.
He kicked off.
She stormed out of the room.
He threw the ruler on purpose.
Pupil B hit him for no reason.
Pupil A refused to listen.
```

## Accepted

No line is flagged by this rule.

```text
Pupil A shouted and pushed a chair over.
Pupil A said "you're rude" to Pupil B.
He kicked off his shoes.
She was not rude.
He did not do it on purpose.
Pupil A was not loud or rude.
Nobody was rude.
None of the pupils were aggressive.
Pupil B left the room and the door banged.
Pupil A was prudent with the glue.
```

## Matching

- Whole words, case-insensitive. "rude" does not match "prude".
- An accented letter matches whether it is stored as one character or as a letter and a combining accent,
  which matters for words you add yourself.
- A space and a hyphen are the same, so "attention seeking" and "attention-seeking" both match.
- The longest entry wins, so "passive aggressive" is reported once.
- A phrase may wrap onto the next line, but does not match across a comma or a full stop.
- A negated match is not reported: "was not rude", "wasn't being aggressive", "without being rude",
  "not loud or rude", "nobody was rude", "none of them were violent". "Not only rude" is reported.
- Negation does not cross a comma, so "not loud, rude or aggressive" is still reported.
- A few phrases are skipped when the next word shows a literal meaning: "kicked off his shoes".

The list cannot know context. A policy titled "Aggression and violence" will be flagged.
