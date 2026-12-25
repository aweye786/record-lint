# judgement-word

Default severity: error.

## What it flags

Words and phrases that describe a person's character, guess at why they did something, or colour an
action instead of describing it. The list is a typed table in
[`src/rules/judgement-words.ts`](../../src/rules/judgement-words.ts). Every entry carries a suggestion.

## Why

"Pupil A was aggressive" tells the next reader what the writer concluded. "Pupil A shouted and pushed a
chair over" tells them what happened, and lets them reach their own conclusion. A label also tends to be
copied from one record into the next.

## Flagged

Each line is flagged.

```text
Pupil A was defiant.
Pupil A spoke aggressively to Pupil B.
This was attention-seeking behaviour.
He kicked off.
She stormed out of the room.
He threw the ruler on purpose.
Pupil B hit him for no reason.
Pupil A refused to listen.
Pupil A was cocky and gave me attitude.
Pupil A was fuming when he came in.
Pupil A threw a strop and sat by the fence.
Pupil A went mental when he was told to stop.
Pupil A lost it when I asked him to move.
Pupil A was being silly on the carpet.
Pupil A was manipulating the TA.
Pupil A lashed out at Pupil B.
Pupil A said no in a rude way.
```

## Accepted

No line is flagged by this rule.

```text
Pupil A shouted and pushed a chair over.
Pupil A said "you're rude" to Pupil B.
He kicked off his shoes.
She was not rude.
He did not do it on purpose.
Pupil A was not loud or rude.
Nobody was rude.
None of the pupils were aggressive.
Pupil B left the room and the door banged.
Pupil A was prudent with the glue.
Pupil B said that Pupil A was rude.
Pupil A said it was not on purpose.
Staff asked whether the damage was deliberate.
Pupil A called Pupil B lazy.
Pupil A did not push him on purpose.
The behaviour policy on aggression was read to Pupil A.
Logged on the system as defiance.
The match kicked off at 12:30.
Pupil A borrowed a ruler and lost it.
Pupil A had a nasty graze on his knee.
His knee was playing up.
Pupil A was manipulating the playdough.
Pupil A has oppositional defiant disorder.
Pupil A had a meltdown after the fire alarm.
```

## Matching

- Whole words, case-insensitive. "rude" does not match "prude".
- An accented letter matches whether it is stored as one character or as a letter and a combining accent,
  which matters for words you add yourself.
- A space and a hyphen are the same, so "attention seeking" and "attention-seeking" both match.
- The longest entry wins, so "passive aggressive" is reported once.
- A phrase may wrap onto the next line, but does not match across a comma or a full stop.
- A match directly negated ("was not rude", "wasn't being aggressive", "nobody was rude", "was not loud or
  rude", "did not push him on purpose") is not reported. "Not only rude" is.
- Negation does not cross a comma, so "not loud, rude or aggressive" is still reported.
- A match is skipped when a word near it shows a literal meaning: "kicked off his shoes", "the match kicked
  off", "a nasty graze", "borrowed a ruler and lost it".
- A match is skipped when it names a topic or a category: "the policy on aggression", "logged as defiance".
- Common misspellings of a few entries are matched, such as "agressive" and "deliberatly".

## Speech without quotation marks

What somebody else said, claimed, denied or was asked is left alone, because rewording it would change what
they said: "Pupil B said Pupil A was rude", "denied being rude", "called Pupil B lazy". The check looks for
a word such as "said" or "told me" followed by a new subject. It stops at a comma, "and", "but", "then" or
"when", so in "Pupil A said he hated me and was rude to the LSA" the word "rude" is still reported.

"I felt he was rude" is reported: that is the writer's own opinion. "I told the office he was being rude" is
not, although it may be.

## Words left out on purpose

- Terms used in support plans or by health services, such as "meltdown", "dysregulated", "challenging
  behaviour", "demand avoidance" and "non-verbal". "Meltdown" can also be used as a loaded word, and the
  tool cannot tell which is meant.
- Words with common factual uses that cannot be told apart, such as "purposefully", "hyper", "picked on",
  "a nightmare" and "snapped" on its own.
- "Bullying" and "inappropriate", which schools also use as the names of categories.

## Known limits

- A listed word used in a story or a role is reported: "he had to play an aggressive shopkeeper".
- "A rude hand gesture (middle finger)" is reported although the gesture is given.
- "Lost it" is missed after "had a", "took" and similar, and before "on" or "in", because these are usually
  about a lost object.
- Opinion after "said he" is missed when it describes how the thing was said: "he said he didn't care in a
  really rude tone".
