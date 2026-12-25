# absolute-language

Default severity: warning.

## What it flags

"Always", "never", "constantly", "continually", "continuously", "all the time", "every time", "each time",
"every single lesson", "every single day", "this every lesson", "at every opportunity", "is forever" and similar, when the nearest subject in the sentence is a pupil.

## Why

A record describes one incident. "He is always late" is a different claim, needs different evidence, and
is easy for a pupil or parent to disprove with one counter-example.

## Flagged

Each line is flagged.

```text
Pupil A is always late.
He constantly shouts out.
She never listens.
He has never sat in that seat.
Every time he is asked, he leaves.
Their behaviour is always like this.
Pupil A's behaviour is always worse after lunch.
Hes always doing this.
Everytime he is told no he screams.
Student 1 does this every single lesson.
Pupil A does this every day.
Pupil A is forever calling out.
```

## Accepted

No line is flagged by this rule.

```text
Pupil A was late today.
I always greet Pupil A at the door.
Pupil A is not always late.
He never sat down.
Pupil A said "you always pick on me".
Pupil A said he never gets a turn.
He was constantly tapping his ruler during the input.
Every time I asked him to sit down he shook his head.
Pupil A was never out of my sight.
Pupil A must never be left alone with Pupil B.
I reminded Pupil A to always walk in the corridor.
He can always come and talk to me.
Pupil A ran to the back gate, which is always locked.
The register shows they have never been late.
Pupil A never eats nuts because of an allergy.
Pupil A is always supported by a one-to-one.
Pupil A always wears a medical band.
Pupil A uses a laptop every lesson.
It took Pupil A forever to find his shoes.
```

## Limits

- "Never" followed by a past-tense verb is read as one event ("he never sat down") unless "has", "have" or
  "had" comes before it. So is "was never".
- "Constantly", "all the time", "every time" and similar near a past-tense verb are read as part of one
  incident. "He was constantly late" is missed for that reason. "Always" is flagged in any tense.
- "Must never", "should always", "to always" and "can always" are read as instructions or plans.
- Standing facts are left alone when the sentence gives a health, disability or faith reason, or names an aid, medicine,
  a supporting adult or a routine such as a taxi home. Other standing facts are flagged. Leave them if they are right.
- For the same reason a general claim is missed when a condition follows it: "he always shouts out because of his ADHD".
- Family members and common school roles are recognised as people other than the pupil. Others may not be.
- Anything after a reporting verb in the same sentence, or after "the register shows", is left alone.
