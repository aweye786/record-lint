# possible-name

Default severity: off. Switch it on with `--rule possible-name`, or with the box on the
[browser page](https://aweye786.github.io/record-lint/).

## What it flags

Two or more capitalised words in a row that may be a person's full name, where a record would normally
use initials or a reference. The message does not repeat the words, but the excerpt contains them.

## Why

A record about one child often should not name another.

## Flagged

Each line is flagged.

```text
At 10:15 Jordan Smith left the room.
At 10:15 Pupil A shouted at Aisha O'Neill.
```

## Accepted

No line is flagged by this rule.

```text
At 10:15 Pupil A left the room.
At 10:15 JS left the room.
At 10:15 Mr Smith opened the door.
At 10:15 Mr. Jones Smith opened the door.
At 10:15 Pupil A sat in the Reading Corner.
On Monday Maths was in Room Four.
At 10:15 Year Six and Miss B went to Key Stage Two.
```

## Limits

This is a prompt to look again. It is not a way of removing personal data, and a clean result does not
mean a record contains no names.

- A single name ("Jordan") is missed.
- Names in lower case, in capitals, or in scripts without capital letters are missed.
- A name with a small word or an initial inside it is missed ("Jordan de Souza", "Jordan S").
- Names containing a word on the rule's ignore list (such as "April" or "Hall") are missed.
- Places, products, events and lesson titles not on that list are flagged ("World Book Day").
- A capitalised word before a name is taken as part of it ("Asked Jordan Smith").
- Names inside quotation marks are never looked at.
