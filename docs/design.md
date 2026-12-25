# Design

## The problem

A school incident record is read by people who were not there: pastoral staff, parents, a panel deciding
on a sanction, sometimes months later. Writing guidance for these records is usually prose, along the
lines of "describe actions, not character" and "do not guess what a pupil was thinking". The guidance is
sound, but it has to be remembered at the moment of writing.

record-lint turns the mechanical part of that guidance into checks. It does not judge whether a record is
true, fair or complete.

## Why deterministic checks

**Instead of prose guidance alone.** A check runs every time, names the exact words, and says why.

**Instead of a language model.** A model would catch far more: indirect phrasing, judgements made
without any loaded word, names in any form. This tool gives up that recall for properties that matter
here:

- The same text always gives the same result, so a finding can be discussed, tested and fixed.
- Nothing leaves the machine. The text is about children.
- "Do not reword quoted speech" is handled by code with tests, and where it fails, it fails in the same
  way every time and can be fixed. The known failures are listed below.
- Every behaviour can be traced to a line of code or a row in a table.

The cost is real. A record can pass with no findings and still be badly written.

## Shape

```text
text ─▶ quote scanner ─▶ masked view ─▶ sentences of tokens ─▶ rules ─▶ diagnostics
```

- `src/text/quotes.ts` finds reported speech.
- `src/text/document.ts` replaces every quoted character with NUL, keeping offsets, then splits what is
  left into sentences and tokens.
- `src/rules/` contains one module for each rule. A rule receives the masked view only.
- `src/lint.ts` applies severity, orders findings and computes line and column from the original text.

Rules are never given the original text, so a rule cannot report a quoted word by mistake. A quotation
also ends the sentence it sits in, so a phrase cannot be assembled from the words on either side of it
(`refused "please" to listen` is not `refused to listen`).

## Quote handling

The two ways of being wrong are not equal. Treating the writer's words as speech costs a missed warning.
Treating a child's words as the writer's asks someone to reword what was actually said, which damages the
record. **Every ambiguity is resolved towards "quoted".**

**Which marks.** Straight and curly, single and double, guillemets, low and full-width marks. Marks are
paired by family (single or double), not by glyph, because word processors and phone keyboards mix them.

**Which way a mark faces** is decided by the characters around it, with the glyph as a tie-breaker.

**Apostrophes** are the hard part, because `'` and `’` are both apostrophes and closing quotes.

| Case                                                              | Example                 | Treatment                                                                    |
| ----------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------- |
| Between two letters                                               | `didn't`                | Apostrophe.                                                                  |
| Before a common shortening                                        | `'em`, `’cause`, `'90s` | A quote only if something could close it before any other quote could start. |
| After a word ending in `s` or `in`, or after `o`, `an`, `th`, `y` | `the boys'`, `nothin'`  | Could be either. Inside a single quote, a later clear closer is preferred.   |
| The same, with no quote open                                      | `the boys' bags`        | Apostrophe.                                                                  |

**Nesting** within one family is counted. If the nesting never balances, and no mark after a word such as
`boys'` could be the end, the outer mark is treated as unmatched rather than guessed at. Quotes of the
other family inside a quotation are masked with the rest of it.

**Unmatched marks** protect the side of the paragraph they face, or all of it if they face neither way,
and raise `unmatched-quote` so that the skipped text is not silent.

**Paragraphs** bound every search. A missing mark can hide one paragraph at most. Speech that runs across
two paragraphs is still covered, because each half has an unmatched mark facing the other. For single
marks this needs one more step: after a paragraph that leaves a single quotation open, a mark that would
otherwise pass for an apostrophe (`kids'`, `9'`) is read as the closing mark in the next paragraph.

**Cost.** Marks are collected once for each paragraph. A search that cannot succeed is skipped using the
position of the last possible closing mark, and tests with tens of thousands of unmatched marks guard
against quadratic behaviour.

**Single and double marks are not equally safe.** Property tests delete one double mark from generated
records and require that no speech is exposed. The same guarantee cannot be given for single marks,
because a lone one can be an apostrophe.

## Positions

`offset` and `length` are UTF-16 code units, so they work with `String.prototype.slice`. `line` and
`column` are 1-based, and `column` counts Unicode code points, so an emoji is one column and a letter
followed by a combining accent is two. Some editors count columns differently.

## Rule notes

- **Negation** (`judgement-word`): a match is dropped when a negator precedes it, allowing a few words in
  between, up to six words back. It reaches over "or", from "nobody" or "neither", from "do not think", and over a
  verb and its object for "on purpose" and similar.
- **Reported speech without marks** (`judgement-word`): a match is dropped after a verb of saying with a new subject,
  up to 14 words back, ending at a comma or a word such as "but", "then" or "when". What a child says about a family
  member is followed further, past "and" and commas, to the end of the sentence. The harm is not equal: a missed
  opinion word costs little, and rewording a disclosure could cost a lot.
- **Accounts of home** (`src/rules/accounts.ts`): after a sentence in which somebody other than the writer speaks about
  family or home, the sentences that carry on with "he", "she", "Dad" and similar are left alone by the three wording
  rules.
- **Labelled opinion** (`judgement-word`): "in my opinion" and "in my professional opinion" are left alone.
- **Subjects** (`mind-reading`, `absolute-language`): there is no parser. A pupil is a third-person pronoun, "Pupil A"
  and similar, "the boy" and similar, or initials. A pronoun is read as an adult when an adult was the last person
  mentioned. This is why both rules are warnings.
- **Time** (`vague-time`): the rule looks for any one clock time, school period or named lesson and stays silent if
  there is one.

## Why there is no hearsay-unmarked rule

The intent was to flag things the writer did not witness but states as fact. It was left out.

The harmful case is a sentence such as "Pupil A took the phone", written by someone who only heard this
from another pupil. Nothing in the wording distinguishes it from eyewitness account. What wording can
detect is "apparently", "allegedly" or "I heard", and those already mark the statement as hearsay. A rule
for them would really be "hearsay with no named source", and the source is often named in a neighbouring
sentence, which would make it noisy. A rule with that false-positive rate trains people to ignore the
tool.

## Known false positives

Each of these is reported although it arguably should not be.

| Text                                                | Rule              | Cause                                                                                                  |
| --------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------ |
| `In Pupil A's words, his dad was a vicious drunk.`  | judgement-word    | An account with no verb of saying. The page adds "If a child told you this, leave it as they said it." |
| `Pupil A never eats nuts because of an allergy.`    | absolute-language | A standing fact, not a generalisation.                                                                 |
| `Pupil B was bitten by an aggressive dog.`          | judgement-word    | The word is not about a person.                                                                        |
| `Pupil A had to play an aggressive shopkeeper.`     | judgement-word    | A listed word used for a role.                                                                         |
| `Pupil A made a rude hand gesture (middle finger).` | judgement-word    | The detail that follows is not read.                                                                   |
| `I read a story about a boy who was angry.`         | mind-reading      | A pupil in a story looks like one in the room.                                                         |
| `To me, he was upset.`                              | mind-reading      | A comma ends the reach of a hedge.                                                                     |
| `Pupil A always wears a medical band.`              | absolute-language | A standing fact, not a generalisation.                                                                 |

## Known false negatives

| Text                                                     | Cause                                                                 |
| -------------------------------------------------------- | --------------------------------------------------------------------- |
| `Pupil A said his mum was coming. He was rude to staff.` | Read as still being the pupil's account of home.                      |
| `Pupil A said he was tired and he was rude to staff.`    | "And he" is read as more of what was said.                            |
| `Pupil A lost it on the playground.`                     | "On" after "lost it" is taken to mean a lost object.                  |
| `He said he didn't care in a really rude tone.`          | Taken as part of what he said.                                        |
| `I told the office he was being rude.`                   | Taken as reported speech, although it may be the writer's opinion.    |
| `Pupil A had a meltdown.`                                | Also a term used in autism support, so it is not listed.              |
| `Pupil A was winded and upset.`                          | A feeling joined to another description is not read.                  |
| `Pupil A said no and was angry.`                         | Everything after a reporting verb is taken as someone's account.      |
| `Pupil A swore at Mr B. He was angry.`                   | "He" could be the adult, so nothing is flagged.                       |
| `He was constantly late.`                                | Near a past-tense verb it is read as one incident.                    |
| `Pupil A paid 1.20 for a drink.`                         | Read as a time, which silences vague-time.                            |
| `Jayden wanted to leave.`                                | A first name is not recognised as a pupil.                            |
| `He said he would stop and he always shouts.`            | Everything after a reporting verb is left alone by absolute-language. |
| `Pupil A said 'yes' and was rude to the boys' friends.`  | `yes'` could be a possessive, so the quote is extended to `boys'`.    |
| `Pupil A gave 'em back, was rude and took boys' bags.`   | `'em` could open a quote, and `boys'` could close it.                 |
| `Pupil A kicked off the whole lesson.`                   | \"The\" after \"kicked off\" is taken to mean a literal use.          |

## Known quoting failures

These are the cases found where the scanner checks text that is speech. They are pinned by tests in
`test/quotes.test.ts`.

- A missing opening single mark, where the speech ends in a digit, in a word ending `s` or `in`, or in
  `o`, `an`, `th` or `y` (`you are rude kids'`). What is left looks exactly like a possessive.
- Speech over three or more paragraphs with marks only at the start and end. The middle paragraphs are
  checked. The two marks are reported as unmatched.
- An opening single mark glued to the word before it, where the closing mark follows a word ending in `s`
  (`he said'very rude kids'`).
- A letter dropped from a word that is not in the apostrophe table, in speech that ends like a possessive
  (`'wi' you, rude kids'`). The speech appears to close at `wi'`.
- Speech over two paragraphs in single marks, where the first paragraph holds a word such as `boys'`
  (`'the boys' ball.` then, after a blank line, `rude kids'`). The speech appears to close there.
- Speech that opens with a shortening, holds another single quotation and ends like a possessive
  (`'cause you said 'no' you're rude to us'`).
- A stray single mark, or a shortening, before a double quotation, where an apostrophe inside the
  quotation appears to close it. The double mark left over usually protects the speech, but not if the
  quotation runs over a paragraph break, or if a later single mark pairs past its closing mark.
- Backticks or other characters used as quotation marks.
- Speech with no quotation marks at all.

## Deliberately left out

- Automatic rewriting. Changing a record is the writer's job.
- A score or grade. It would invite writing to the score.
- Configuration files, plugins and editor extensions. The library API is enough to build them.
- Languages other than English.
- Spelling and grammar.
- Any network feature.

## Adding a word

1. Add the form to a row in `src/rules/judgement-words.ts`, or add a row with a `kind` and a
   `suggestion`. If it has a common literal meaning, add one of the
   `literal...` fields.
2. Add an example to the "Flagged" block in `docs/rules/judgement-word.md`, and a literal use to
   "Accepted" if there is one.
3. Run `npm test`. Every form in the table is tested automatically.

## Adding a rule

1. Add its id to `RuleId` in `src/types.ts`.
2. Create `src/rules/<id>.ts` exporting a `Rule`: `id`, `defaultSetting`, `summary` and a `check` function
   that returns ranges in the masked view. Use the tokens so that ranges cannot include a quotation.
3. Add it to `RULES` in `src/rules/index.ts`.
4. Write `docs/rules/<id>.md` with "Flagged" and "Accepted" blocks. The tests run every line of both.
5. Add the row to the table in the README, and unit tests to `test/rules.test.ts`.
