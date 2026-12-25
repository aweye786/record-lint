# judgement-word

Default severity: error.

## What it flags

Words and phrases that describe a person's character, guess at why they did something, or colour an
action instead of describing it. The list is a typed table in
[`src/rules/judgement-words.ts`](../../src/rules/judgement-words.ts). Wording that
comes in many near variants is held as patterns in
[`src/rules/judgement-patterns.ts`](../../src/rules/judgement-patterns.ts), such as "(loving|loves) the
(attention|drama)". Every entry carries a suggestion.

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
Pupil A was a complete nightmare on the coach.
Pupil A gave me a pathetic excuse.
Pupil A was acting like a baby.
Pupil A was being bitchy to Pupil B.
Pupil A lied to me about the phone.
Pupil A is spoilt.
Pupil A was threatening towards the caretaker.
Pupil A said his mum was coming. He was rude to staff.
Pupil A was up to no good.
Pupil A is bone idle.
Pupil A was loving the attention.
Pupil A hid the pens just to wind me up.
Pupil A showed no interest in putting it right.
Pupil A had a chip on his shoulder.
Pupil A was charging about like a lunatic.
Pupil A got what he deserved.
Mum makes excuses for him.
Mrs T was unprofessional.
As usual Pupil A was rude.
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
Pupil A scored 12 on the aggression subscale of the questionnaire.
The EHCP lists verbal aggression as a need.
Pupil A has violent seizures.
Pupil B was bitten by an aggressive dog.
Pupil A read a chapter about an evil king and a lazy farmer.
Pupil A had to play an aggressive shopkeeper.
In Pupil A's words, his dad was a vicious drunk.
Pupil A's account was that a rude man followed her.
Pupil A: dad is horrible to me
Petty cash was missing from the drawer.
Pupil A left at 3:15 as usual.
Pupil A enjoyed the drama workshop.
Pupil A asked to get out of the pool.
Pupil A threw a handful of gravel.
Pupil A showed no interest in his lunch.
Pupil A has no control over his left hand.
Pupil A has a demand avoidance profile.
Pupil B said Pupil A loves winding him up.
Mum said dad couldn't care less.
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
- A match is skipped when it names a topic or a category: "the policy on aggression", "logged as defiance",
  or a need, score or symptom: "the EHCP lists verbal aggression as a need", "violent seizures".
- A match is skipped when it describes an animal, a character in a story or a part in a play.
- "As usual", "yet again" and similar are reported only beside another reported word: "as usual he was rude".
- "Doesn't care", "never turns up" and similar are reported only straight after a parent or carer. For a pupil they
  belong to [mind-reading](mind-reading.md) and [absolute-language](absolute-language.md).
- Common misspellings of a few entries are matched, such as "agressive" and "deliberatly".

## Speech without quotation marks

What somebody else said, claimed, denied or was asked is left alone, because rewording it would change what
they said: "Pupil B said Pupil A was rude", "denied being rude", "called Pupil B lazy". The check looks for
a word such as "said" or "told me" followed by a new subject. It stops at a comma, "and", "but", "then" or
"when", so in "Pupil A said he hated me and was rude to the LSA" the word "rude" is still reported.

Openly labelled accounts are left alone by all three wording rules: "In Pupil A's words, ...", "Pupil A's account was
that ...", "What Pupil A told me: ...", "Pupil A: dad is horrible to me", and the list or paragraph under a line such
as "Pupil A said:". "Pupil A: rude to staff" is the writer's note, so it is still reported.

After somebody speaks about home, family or a stranger, sentences starting "he", "she" or "Dad" are left alone too.
They are checked again only when "he" or "she" must be the pupil, nobody else is mentioned and nothing hints at harm:
"Pupil A said his mum was coming. He was rude to staff."

"I felt he was rude" is reported: that is the writer's own opinion. "I told the office he was being rude" is
not, although it may be.

## Words left out on purpose

- Terms used in support plans or by health services, such as "meltdown", "dysregulated", "challenging
  behaviour", "demand avoidance" and "non-verbal". "Meltdown" can also be used as a loaded word, and the
  tool cannot tell which is meant.
- Words with common factual uses that cannot be told apart, such as "purposefully", "hyper", "picked on",
  "is a nightmare" and "snapped" on its own.
- "Bullying" and "inappropriate", which schools also use as the names of categories.

- Praise, such as "a lovely lad". The spec asks for opinion in general, but these rules were written for labels that
  can do harm.

## Known limits

- Idiom has no end. In sentences not used to write the patterns, about half of the opinions were found.
- "Stirring the pot", "spat his dummy out" and "can't be told" are missed, because each also has a plain meaning.

- A character called by name is taken for a person: "explain why Scrooge is selfish".
- Opinion is missed when the pupil and the relative just mentioned could both be "he": "Pupil A said his dad was
  outside. He was defiant."
- "A rude hand gesture (middle finger)" is reported although the gesture is given.
- "Lost it" is missed after "had a", "took" and similar, and before "on" or "in", because these are usually
  about a lost object.
- Opinion after "said he" is missed when it describes how the thing was said: "he said he didn't care in a
  really rude tone".
