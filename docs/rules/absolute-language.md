# absolute-language

Default severity: warning.

## What it flags

"Always", "never", "constantly", "continually", "continuously", "all the time", "every time" and "each
time", when the nearest subject in the sentence is a pupil.

## Why

A record describes one incident. "He is always late" is a different claim, needs different evidence, and
is easy for a pupil or parent to disprove with one counter-example.

## Flagged

Each line is flagged.

```text
Pupil A is always late.
He constantly shouts out.
She never listens.
He has never sat in that seat.
Every time he is asked, he leaves.
Their behaviour is always like this.
```

## Accepted

No line is flagged by this rule.

```text
Pupil A was late today.
I always greet Pupil A at the door.
Pupil A is not always late.
He never sat down.
Pupil A said "you always pick on me".
Pupil A said he never gets a turn.
```

## Limits

- "Never" followed by a past-tense verb is read as one event ("he never sat down") unless "has",
  "have" or "had" comes before it.
- "Staff" and "I" are recognised as subjects other than the pupil. Other adults named by role may not be.
- Anything after a reporting verb in the same sentence is left alone.
