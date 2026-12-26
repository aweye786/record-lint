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
text ─▶ quote scanner ─▶ masked view ─▶ sentences of tokens ─▶ rules ─▶ accounts left out ─▶ diagnostics
```

- `src/text/quotes.ts` finds reported speech.
- `src/text/document.ts` replaces every quoted character with NUL, keeping offsets, then splits what is
  left into sentences and tokens.
- `src/rules/` contains one module for each rule, and the word lists and helpers they share. A rule receives the masked view only.
- `src/rules/accounts.ts` finds the parts that are somebody's account although no marks show it.
- `src/lint.ts` runs the rules, drops wording findings that fall inside such an account, applies severity, orders
  what is left and computes line and column from the original text.

Rules are never given the original text, so a rule cannot report a quoted word by mistake. A quotation
also ends the sentence it sits in, so a phrase cannot be assembled from the words on either side of it
(`refused "please" to listen` is not `refused to listen`).

## Quote handling

The two ways of being wrong are not equal. Treating the writer's words as speech costs a missed warning.
Treating a child's words as the writer's asks someone to reword what was actually said, which damages the
record. **Every ambiguity is resolved towards "quoted".**

**Which marks.** Straight and curly, single and double, guillemets, low and full-width marks, and the backticks,
acute accents and primes that phones and Word can leave in place of them. Marks are
paired by family (single or double), not by glyph, because word processors and phone keyboards mix them.

**Which way a mark faces** is decided by the characters on both sides of it. The glyph only breaks ties,
because software often inserts the wrong curly one. `'` and `’` are both apostrophes and closing quotes,
so single marks need the most care.

| Before the mark  | After the mark   | Example                   | Read as                                              |
| ---------------- | ---------------- | ------------------------- | ---------------------------------------------------- |
| Letter or digit  | Letter or digit  | `didn't`                  | An apostrophe. A left-hand `‘` still opens.          |
| Anything else    | Letter or digit  | `said 'go`                | Opens. After punctuation, a right-hand `’` closes.   |
| Letter or digit  | Anything else    | `away' and`, `boys' bags` | Closes, or is an apostrophe (see below).             |
| Space or nothing | Punctuation      | `( '...`                  | Opens. The mirror image closes.                      |
| Punctuation      | Space or nothing | `rude.'`                  | Closes. After a bracket, dash or colon, it may open. |

An opening or closing single mark is then read more closely.

| Kind of mark                                                               | Example                 | Treatment                                                                  |
| -------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------- |
| Opening, before a common shortening                                        | `'em`, `’cause`, `'90s` | A quote only if something could close it, stepping over quotations inside. |
| Closing, after a word ending in `s` or `in`, or after `o`, `an`, `th`, `y` | `the boys'`, `nothin'`  | Could be either. Inside a single quote, a later clear closer is preferred. |
| The same, or after a digit, with no quote open                             | `the boys' bags`, `5'`  | Apostrophe.                                                                |
| Any other closing mark with no quote open                                  | `rude boy'`             | The opening mark is missing. The paragraph up to here is protected.        |

**A closing mark that might not be one.** In `'wi' you, rude kids' and left` the mark after `wi` looks
like the end of the speech, and the one after `kids` like a possessive. Two facts settle it. A mark with
a letter before it and more words straight after may stand for a dropped letter. A mark followed by
punctuation, the end of the paragraph or a word such as `and` has nothing to possess. Where both hold, the
quotation runs on to the second mark. `'no' and was rude to the boys' friends` is left alone, because
`friends` can be possessed. The second mark may be in the next paragraph, which covers speech such as
`'the boys' ball.` followed by `rude kids' and left`; that case is also reported as `unmatched-quote`,
so that a whole paragraph is not skipped in silence.

**Double quotations are not cut.** Single marks are the less reliable of the two. If a pair of them ends
part way through a double quotation, or before a double quotation that runs on into another paragraph, the
double quotation is still read and protected to its own end.

**Nesting** within one family is counted. If the nesting never balances, and no mark after a word such as
`boys'` could be the end, the outer mark is treated as unmatched rather than guessed at. Quotes of the
other family inside a quotation are masked with the rest of it.

**Unmatched marks** protect the side of the paragraph they face, or all of it if they face neither way,
and raise `unmatched-quote` so that the skipped text is not silent.

**Paragraphs** bound every search. A missing or misread mark reaches into the next paragraph at most. Speech that runs across
two paragraphs is still covered, because each half has an unmatched mark facing the other. For single
marks this needs one more step: after a paragraph that leaves a single quotation open, a mark that would
otherwise pass for an apostrophe (`kids'`, `9'`) is read as the closing mark in the next paragraph.

**Cost.** Marks are collected once for each paragraph. A search that cannot succeed is skipped using the
position of the last possible closing mark, and tests with tens of thousands of unmatched marks guard
against quadratic behaviour.

**Single and double marks are not equally safe.** Property tests delete one double mark from generated
records and require that no speech is exposed. The same guarantee cannot be given for single marks,
because a lone one can be an apostrophe.

### Measured

`bench/quotes.mjs` builds 5,000 invented records for each row, with known speech and known writer's words,
from a fixed seed. "Exposed" is the share of records with a finding inside speech. "Hidden" is the share
of the writer's judgement words that are not reported. "Before" is the scanner as first published.

| Kind of record                           | Exposed before | Exposed now | Hidden before | Hidden now |
| ---------------------------------------- | -------------- | ----------- | ------------- | ---------- |
| Everyday single quotes                   | 0.0%           | 0.0%        | 7.6%          | 10.6%      |
| Dropped letters in the table             | 0.0%           | 0.0%        | 16.5%         | 16.5%      |
| Other dropped letters                    | 37.6%          | 12.7%       | 3.6%          | 3.6%       |
| Two paragraphs                           | 23.5%          | 7.8%        | 16.8%         | 16.8%      |
| Speech quoting speech after a shortening | 48.7%          | 12.0%       | 3.7%          | 16.8%      |
| Stray mark before a double quotation     | 30.4%          | 0.0%        | 17.9%         | 17.9%      |
| Double quotes only                       | 0.0%           | 0.0%        | 0.0%          | 0.0%       |

The rows are chosen to be hard. They say which cases got better and what that cost, not how often a real
record is misread. The cost is real: in two rows more of the writer's words are now taken for speech.

One simpler rule was measured and rejected: letting any later stray mark carry a doubtful quotation on,
whatever follows it. It exposed nothing in the dropped-letter and two-paragraph rows, but hid 19.9% of
findings in the everyday row, against 10.6%, and 29.4% in the stray-mark row, against 17.9%.

## Positions

`offset` and `length` are UTF-16 code units, so they work with `String.prototype.slice`. `line` and
`column` are 1-based, and `column` counts Unicode code points, so an emoji is one column and a letter
followed by a combining accent is two. Some editors count columns differently.

## Rule notes

- **Negation** (`judgement-word`): one walk back from the match, up to six words, over words that may sit in between.
  The first word of any other kind decides: a negator, an "or" whose other half is negated, or the verb of a clause
  that starts with "nobody", "no other child", "none of them" or "I do not think". For "on purpose" and similar it
  also steps over a verb and its object. "No" as an answer ("said no in a rude way"), "if not rude", "can't believe
  he was rude" and "did not leave without being rude" do not count as negation, and nor does something left undone
  ("did not bring it on purpose").
- **Reported speech without marks** (`judgement-word`): a match is dropped after a verb of saying with a new subject,
  up to 14 words back, ending at a comma or a word such as "but", "then" or "when". What a child says about a family
  member is followed further, past "and" and commas, to the end of the sentence. The harm is not equal: a missed
  opinion word costs little, and rewording a disclosure could cost a lot.
- **Accounts** (`src/rules/accounts.ts`): an openly labelled account ("In Pupil A's words", "Pupil A: dad is ...", the
  list under "Pupil A said:") is left alone by the three wording rules. So is what follows a verb of saying whose subject
  is not the writer, "Dad on the phone, he ..." and "Statement from ...:". An account then runs on into the next sentences
  until something shows that the writer is back: "I", a logging note, the teller named again, or a place or time in the
  school day. After a hint of harm, "he" and "she" alone are never enough.
- **Self-harm and abuse** (`src/rules/harm.ts`): the three wording rules leave the words around such a phrase alone,
  wherever it stands. Only wording that waves it away, such as "for attention", is still reported. This finds wording. It
  does not detect risk, and nothing in the page or this library should be read as saying that it does.
- **Facts** (`judgement-word`, `absolute-language`): a word that belongs to a plan, a scale, a symptom, an animal, a story
  or a part in a play is left alone. So is "always" or "never" with a health, disability or faith reason, an aid, a
  supporting adult or a routine.
- **Labelled opinion** (`judgement-word`): "in my opinion" and "in my professional opinion" are left alone.
- **Subjects** (`mind-reading`, `absolute-language`): there is no parser. A pupil is a third-person pronoun, "Pupil A"
  and similar, "the boy" and similar, or initials. A pronoun is read as an adult when an adult was the last person
  mentioned. This is why both rules are warnings.
- **Time** (`vague-time`): the rule looks for any one clock time, school period or named lesson and stays silent if
  there is one.

### Measured on unseen sentences

An AI agent that had not seen the rules wrote and labelled a set of invented write-ups. The rules were scored on it
once, before anyone else read the sentences. This has been done twice. The second set was longer and harder: 240
write-ups, many with an account that carries on over several sentences.

| Second set, 25 December 2026                      | Before this version | This version |
| ------------------------------------------------- | ------------------- | ------------ |
| Plain facts with a wrong mark                     | 2 of 60             | 2 of 60      |
| Somebody else's account with a wrong mark         | 27 of 60            | 2 of 60      |
| Account and opinion together, with a wrong mark   | 8 of 60             | 1 of 60      |
| Opinions found where there was no account         | 36 of 60            | 43 of 60     |
| The writer's opinion found right after an account | 27 of 60            | 30 of 60     |

On the first set of 160, the version before had wrongly marked 4 accounts of 40. The second set showed that this was too
kind to it. Most of the mistakes on both sets were fixed after scoring, before this version was published, so neither can measure anything any more. The
sentences are invented and labelled by the agent that wrote them. They do not show how the rules do on real records.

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

| Text                                                | Rule              | Cause                                           |
| --------------------------------------------------- | ----------------- | ----------------------------------------------- |
| `Pupil A always reads with a coloured overlay.`     | absolute-language | A standing fact with a verb that is not listed. |
| `Pupil A has a cruel scar on his lip.`              | judgement-word    | The word describes a thing.                     |
| `Pupil A was not loud, rude or aggressive.`         | judgement-word    | A comma ends the reach of "not".                |
| `Neither Pupil A nor Pupil B was rude.`             | judgement-word    | A negative subject with names is not read.      |
| `Pupil A made a rude hand gesture (middle finger).` | judgement-word    | The detail that follows is not read.            |
| `I read a story about a boy who was angry.`         | mind-reading      | A pupil in a story looks like one in the room.  |
| `Pupil A was no longer rude.`                       | judgement-word    | "No longer" is not read as a negation.          |
| `To me, he was upset.`                              | mind-reading      | A comma ends the reach of a hedge.              |

## Known false negatives

| Text                                                    | Cause                                                                 |
| ------------------------------------------------------- | --------------------------------------------------------------------- |
| `Pupil A said his dad was outside. He was defiant.`     | "He" could be the dad, so it is read as the pupil's account.          |
| `He always shouts out because of his ADHD.`             | A condition after "always" is taken as a reason for a standing fact.  |
| `Teacher's account: Pupil A was rude.`                  | Any labelled account is left alone.                                   |
| `Pupil A did not sit down or rudely walked off.`        | "Not" is carried across "or", though the second half happened.        |
| `Pupil A said he was tired and he was rude to staff.`   | "And he" is read as more of what was said.                            |
| `Pupil A lost it on the playground.`                    | "On" after "lost it" is taken to mean a lost object.                  |
| `He said he didn't care in a really rude tone.`         | Taken as part of what he said.                                        |
| `I told the office he was being rude.`                  | Taken as reported speech, although it may be the writer's opinion.    |
| `Pupil A had a meltdown.`                               | Also a term used in autism support, so it is not listed.              |
| `Pupil A was winded and upset.`                         | A feeling joined to another description is not read.                  |
| `Pupil A said no and was angry.`                        | Everything after a reporting verb is taken as someone's account.      |
| `Pupil A swore at Mr B. He was angry.`                  | "He" could be the adult, so nothing is flagged.                       |
| `He was constantly late.`                               | Near a past-tense verb it is read as one incident.                    |
| `Pupil A paid 1.20 for a drink.`                        | Read as a time, which silences vague-time.                            |
| `Dad never turns up to meetings.`                       | A line about home in the present tense is read as a child's account.  |
| `Pupil A was never not rude.`                           | The nearest negator decides.                                          |
| `Nobody is that rude.`                                  | "That" is read as in "was not that rude".                             |
| `Jayden wanted to leave.`                               | A first name is not recognised as a pupil.                            |
| `He said he would stop and he always shouts.`           | Everything after a reporting verb is left alone by absolute-language. |
| `Pupil A said 'yes' and was rude to the boys' friends.` | `yes'` could be a possessive, so the quote is extended to `boys'`.    |
| `Pupil A gave 'em back, was rude and took boys' bags.`  | `'em` could open a quote, and `boys'` could close it.                 |
| `Pupil A kicked off the whole lesson.`                  | "The" after "kicked off" is taken to mean a literal use.              |

## Known quoting failures

These are the cases found where the scanner checks text that is speech. They are pinned by tests in
`test/quotes.test.ts`.

- A missing opening single mark, where the speech ends in a digit, in a word ending `s` or `in`, or in
  `o`, `an`, `th` or `y` (`you are rude kids'`), and no "he said" before it. What is left looks exactly
  like a possessive.
- Speech over three or more paragraphs with marks only at the start and end. The middle paragraphs are
  checked. The two marks are reported as unmatched.
- An opening single mark glued to the word before it, where the closing mark follows a word ending in `s`
  (`he said'very rude kids'`).
- A letter dropped from a word that is not in the apostrophe table, where the speech ends like a
  possessive and more words follow that a possessive could own (`'wi' you, rude kids' loudly`).
- Speech over two paragraphs in single marks, where the last `word'` in the first paragraph is followed by
  punctuation or ends it (`'give me the boys'.` then, after a blank line, `rude kids'`), or where the mark
  closing the second paragraph could be a possessive of what follows.
- Speech that opens with a shortening and holds a quotation that could end in more than one place, such
  as a quoted word ending in `s` (`'cause you said 'yes' you're rude to us'`), or holds a quotation inside
  a quotation. The words before the inner quotation are checked.
- Characters not listed under "Which marks" used as quotation marks, such as `「` or `&quot;`.
- Speech with no quotation marks at all.

## Deliberately left out

- Automatic rewriting. Changing a record is the writer's job.
- A score or grade. It would invite writing to the score.
- Configuration files, plugins and editor extensions. The library API is enough to build them.
- Languages other than English.
- Spelling and grammar.
- Any network feature.

## Adding a word

1. If it has near variants, add a pattern to `src/rules/judgement-patterns.ts`. Otherwise add the form to a row in `src/rules/judgement-words.ts`, or add a row with a `kind` and a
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
5. If it asks for wording to change, add it to `WORDING` in `src/lint.ts`, so that it stays out of accounts.
6. Name it for the page: add it to `KINDS` in `playground/model.ts`.
7. Add the row to the table in the README, and unit tests to `test/rules.test.ts`.
