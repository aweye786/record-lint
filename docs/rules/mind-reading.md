# mind-reading

Default severity: warning.

## What it flags

A pupil's thoughts, feelings or intentions written as fact. The rule needs two things together: a
reference to a pupil ("he", "she", "they", "Pupil A", "the boy", initials such as "JS") and a phrase
that claims to know their state ("wanted", "was angry", "was trying to wind ... up").

## Why

The writer can see a red face and hear a raised voice. They cannot see anger. Writing "appeared angry",
or writing only what was seen, keeps the difference visible to whoever reads the record later.

## Flagged

Each line is flagged.

```text
He wanted to leave.
She was trying to wind him up.
Pupil A was clearly angry.
Pupil A sat down and was upset.
They didn't want to join in.
JS thought the task was too hard.
He's frustrated with the work.
```

## Accepted

No line is flagged by this rule.

```text
He appeared angry.
Pupil A said "I am angry".
Pupil A said he was angry.
I asked if he wanted a break.
I was worried about Pupil A.
He tried to open the window.
The TA felt that the room was hot.
```

## Limits

- Only third-person subjects in the list above are recognised. "Jayden wanted to leave" is missed.
- A reporting or hedging word within three words before the subject ("said", "asked if", "appeared",
  "I think") stops the check, so indirect speech is not flagged. A comma ends that reach.
- Negated states ("he was not angry") are not flagged. "Didn't want to" is, because it gives a reason.
