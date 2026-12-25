# unmatched-quote

Default severity: warning.

## What it flags

A quotation mark with no partner in the same paragraph. Text beside it has been treated as quoted, so
other rules did not look at it.

## Why

Quoted text is never checked. If a mark is missing, the tool cannot tell where the speech stops, so it
leaves the text alone and says so. Without this finding, part of a record would be skipped silently.

- An unmatched opening mark protects the rest of its paragraph.
- An unmatched closing mark protects the paragraph up to it.
- A mark that could face either way protects the whole paragraph.
- If two plain double marks both have the space on the wrong side (`said" go away "and`), the words between them are
  protected as well.
- A single mark that shows a quotation from the paragraph before ran on into this one is reported too, as
  in `'the boys' ball.` followed, after a blank line, by `rude kids' and left`.

## Flagged

Each line is flagged.

```text
At 10:15 Pupil A said "go away and left the room.
At 10:15 Pupil A shouted go away" and left the room.
At 10:15 Pupil A said 'go away and left the room.
```

## Accepted

No line is flagged by this rule.

```text
At 10:15 Pupil A said "go away" and left the room.
At 10:15 Pupil A didn't take the boys' bags.
At 10:15 Pupil A said 'I'm not doin' it'.
```
