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
Pupil A left the room in the lunch hall.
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
At half ten Pupil A left the room.
Pupil A left the room at twenty past nine.
Pupil A left the room at ten to two.
Pupil A left the room at playtime.
```

## What counts as a time

A form counts if a reader could place the incident in the school day from it, give or take a lesson.

| Form                                                                 | Counted when                                                   |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| `10:15`, `2pm`, `2 o'clock`, `noon`, `midday`, `midnight`            | Always.                                                        |
| `period 3`, `P4`, `third lesson`                                     | Always.                                                        |
| `half past nine`, `quarter to three`, `twenty past nine`, `5 past 2` | Always, unless the number goes on to count something.          |
| `half ten`, `ten to nine`                                            | After "at", "around", "by", "it was" and similar.              |
| `at ten thirty`, `about nine fifteen`                                | After "at", "around" or "about".                               |
| `breaktime`, `lunchtime`, `playtime`, `home time`, `registration`    | Always, unless a place or thing follows ("registration desk"). |
| `at break`, `since lunch`, `until assembly`, `before school`         | With such a word in front. "Break" alone is usually the verb.  |
| `first thing`, `mid-morning`, `this afternoon`, `later`              | Never: too wide to order records by.                           |

## Limits

- A date is not a time.
- Only the forms above are read. "Just gone ten" and "ten-ish" are not.
- "Half ten" and "ten to nine" need the word in front, so "Half ten, Pupil A left" is still reported.
- A range after such a word can pass for a time: "he was told to wait for about five to ten".
- A time inside quotation marks does not count, because it is part of what someone said.
- "9.15" is read as a time. So is any other figure of that shape, which hides the finding.
- The rule does not check that the time belongs to the incident.
- A record with an unmatched quotation mark is not reported by this rule, because the time may be in
  the part that could not be read.
