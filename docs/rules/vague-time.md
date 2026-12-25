# vague-time

Default severity: warning. At most one finding for each record.

## What it flags

A record with no clock time and no school period anywhere in the writer's own words. If the record has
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
```

## Limits

- A date is not a time.
- Only some ways of writing a time are read. "Half past nine" and "quarter to three" are; "half ten" and
  "twenty past nine" are not.
- A time inside quotation marks does not count, because it is part of what someone said.
- "9.15" is read as a time. So is any other figure of that shape, which hides the finding.
- The rule does not check that the time belongs to the incident.
- A record with an unmatched quotation mark is not reported by this rule, because the time may be in
  the part that could not be read.
