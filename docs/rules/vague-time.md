# vague-time

Default severity: warning. At most one finding for each record.

## What it flags

A record with no clock time, school period or named lesson anywhere in the writer's own words. If the record has
only a vague phrase ("earlier", "at some point"), the finding points at it. Otherwise it is reported at
line 1, column 1 with a length of zero.

## Why

Records are read weeks later, alongside other records. Without a time they cannot be put in order.

## Flagged

Each line is flagged.

```text
Pupil A left the room.
Earlier Pupil A left the room.
At some point Pupil A left the room.
On 12.05.2026 Pupil A left the room.
Pupil A said "it happened at 2pm".
Pupil A scored 2.15 metres and then pushed Pupil B.
They argued for five to ten minutes.
Pupil A was shouting in the maths corridor.
```

## Accepted

No line is flagged by this rule.

```text
At 10:15 Pupil A left the room.
At 2pm Pupil A left the room.
Pupil A left the room in period 3.
Pupil A left the room during lunch.
Pupil A left the room after school.
At half past nine Pupil A left the room.
Twenty past nine - Pupil A left the room.
At half ten Pupil A left the room.
9.15ish Pupil A left the room.
At ten to three Pupil A left the room.
0945 Pupil A left the room.
Pupil A left the room during golden time.
In maths Pupil A left the room.
Lunch. Pupil A left the table.
```

## Limits

- A date is not a time.
- A named lesson ("in maths", "during phonics") is read as a time, because a timetable can place it. If a
  class has the lesson more than once that day, the record still needs the clock time.
- "Five to ten" is also a range, so it is read as a time only after a word such as "at" or "about", or at the
  start of a line.
- "At nine" on its own is read as a time only before a pupil, "I", a pronoun or the end of a phrase.
- "9.15" is read as a time. So is any other figure of that shape with no unit after it ("he paid 1.20 for a
  drink"), which hides the finding.
- "On arrival" and "at the end of the lesson" are not enough.
- The rule does not check that the time belongs to the incident.
- A record with an unmatched quotation mark is not reported by this rule, because the time may be in
  the part that could not be read.
