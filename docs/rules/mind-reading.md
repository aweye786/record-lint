# mind-reading

Default severity: warning.

## What it flags

A pupil's thoughts, feelings or intentions written as fact. The rule needs two things together: a
reference to a pupil ("he", "she", "they", "Pupil A", "the boy", "two girls", initials such as "JS" or
"J.S.") and a phrase that claims to know their state ("wanted", "had become angry", "was trying to wind
... up", "made him upset", "out of spite").

## Why

The writer can see a red face and hear a raised voice. They cannot see anger. Writing "appeared angry",
or writing only what was seen, keeps the difference visible to whoever reads the record later.

## Flagged

Each line is flagged.

```text
He wanted to leave.
She was trying to wind him up.
Pupil A was clearly angry.
Pupil A sat down and was upset.
They didn't want to join in.
JS thought the task was too hard.
He's frustrated with the work.
J.S. was angry about the seating plan.
Child A kicked the bin because he didnt want to write.
Losing the game made him really upset.
Student 1 threw the chair out of frustration.
Student 2 knew it was against the rules.
I said no and she got upset.
Pupil A, who was annoyed, left the room.
Pupil A enjoyed upsetting the younger ones.
Pupil A didn't like being told no.
She couldn't handle losing the game.
Pupil B resents being moved.
Pupil A was hoping I would send him home.
```

## Accepted

No line is flagged by this rule.

```text
He appeared angry.
Pupil A said "I am angry".
Pupil A said he was angry.
I asked if he wanted a break.
I was worried about Pupil A.
He tried to open the window.
The TA felt that the room was hot.
Pupil A was crying and his hands were shaking.
Pupil A was visibly upset.
Pupil A told me that Pupil B pushed him and he was scared.
Pupil A signed that he was scared.
I asked Pupil A why he was upset.
Pupil A knew the answer to question 3.
Pupil A wanted to know why he had lost his break.
He tried to hurt himself.
They were sitting cross-legged on the carpet.
Mum rang the office. She was worried about the trip.
Pupil A enjoyed his lunch.
Pupil A does not like loud hand dryers.
Pupil A was desperate to go to the toilet.
```

## Limits

- Only third-person subjects in the list above are recognised. "Jayden wanted to leave" is missed.
- Everything after "said", "told me", "explained", "signed" and similar in the same sentence is taken as
  someone else's account. "He said no and was angry" is missed for that reason. "I said", "told him to"
  and "was told off" do not count.
- An openly labelled account ("In Pupil A's words, ...", or the list under "Pupil A said:") is left alone. See
  [judgement-word](judgement-word.md).
- Other reporting or hedging words ("asked if", "appeared", "I think") cover the next three words. A comma,
  "and", "but" or "so" ends that reach.
- "She" and "he" are taken to be an adult if the last person mentioned was one: "Mum rang. She was
  worried." After "Pupil A swore at Mr B. He was angry" it could be either, so nothing is flagged.
- "Knew" is flagged only before words that make it a claim about awareness ("knew it was", "knew he",
  "knew what she"). "Knew the answer" is left alone.
- "Visibly upset" is left alone, because it says how the pupil looked. What was seen is still more useful.
- "Enjoyed" is flagged only before an unkind act, and "didn't like" and "couldn't handle" only before being told,
  losing and similar. Noise, touch and food may be a need, so they are left alone.
- Negated states ("he was not angry") are not flagged. "Didn't want to" and "was not happy" are.
- A feeling after another description is missed: "he was winded and upset".
- "Distressed", "excited", "confused" and "tired" are not on the list. They are often used for what can be
  seen.
- A pupil in a story is not told apart from a pupil in the room.
