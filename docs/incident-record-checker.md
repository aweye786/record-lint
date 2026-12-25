# Incident Record Checker: the page

The spec for the page in `playground/`. The checks themselves are described in [design.md](design.md).

## Who it is for

A teaching assistant, teacher or lunchtime supervisor who has just written up an incident and has a minute
to spare, probably on a phone. They have never heard of a linter.

## What it must do

1. Say what it is in one line: "Paste your write-up. See which words sound like opinion instead of fact.
   This page does not send or save what you type."
2. Take a pasted or typed write-up, and have one invented example ready to try with one tap.
3. Mark the words in a copy of the write-up, and explain each one: what it is, why it matters and what to
   write instead.
4. Look for full names too, if the writer ticks a box. It says that it will miss some.
5. Take the writer back to those words in their own text, so they can change them. It never rewrites.

## Words on the page

- No linter words: not "error", "warning", "finding", "rule" or a rule's id.
- It suggests. The writer decides, and the school's own policy comes first.
- A clean result says "Nothing stood out", never that the record is good.
- It says that nobody with safeguarding experience has checked the advice yet. Take that sentence out only
  when somebody has.

- Above the box: if you are worried about a child, tell your safeguarding lead now.
- It never asks for a child's account to be reworded, or for a feeling or an opinion to be deleted. It asks what
  the writer saw or heard. This follows Keeping children safe in education 2026 (paragraph 558 and Annex B), read by
  the authors of this page and not yet confirmed by a safeguarding lead.

## What "does not send or save" rests on

"Nothing leaves your device" was the first wording. It promised for the whole device, and the page can only speak for
itself.

- The page's content security policy blocks background connections, forms and scripts from other sites.
- `autocomplete="off"` stops the browser keeping the text in its session files. A test protects it.
- `test/site.test.ts` fails if the page's own code gains a way to send or store text.
- The page itself says what it cannot control: browser extensions, the browser's own features, keyboard apps, software on the device
  and people looking at the screen.

## Phone quality

- Designed at 390 px wide. Nothing scrolls sideways at 320 px, or with text at 200%.
- Every button is at least 44 px high, with a pressed state and a visible focus ring.
- Typing in the box does not make an iPhone zoom in. The notch and the home bar cover nothing.
- "Check my write-up" puts the keyboard away and moves to the results.
- It says so while it is loading, when there is nothing to check, and if it could not start.

## Not yet

These wait until school staff have tried it: copying the finished text, more examples, a printable guide, and
any change to the advice itself.
