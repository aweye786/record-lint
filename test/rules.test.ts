import { describe, expect, it } from 'vitest';

import { lint } from '../src/lint.js';
import { JUDGEMENT_WORDS } from '../src/rules/judgement-words.js';
import { EMOTIONS } from '../src/rules/mind-reading.js';
import { AT, flagged } from './helpers.js';

describe('judgement-word', () => {
  const forms = JUDGEMENT_WORDS.flatMap((entry) => entry.forms);

  it.each(forms)('flags "%s"', (form) => {
    expect(flagged(`${AT}Pupil A ${form}.`, 'judgement-word')).toEqual([form]);
  });

  it('lists each form once', () => {
    expect(new Set(forms).size).toBe(forms.length);
  });

  it('ignores case', () => {
    expect(flagged(`${AT}DEFIANT. Rude.`, 'judgement-word')).toEqual(['DEFIANT', 'Rude']);
  });

  it.each(['prudent', 'rudder', 'deliberation', 'storm', 'offkick', 'crude'])(
    'matches whole words only: %s',
    (word) => {
      expect(flagged(`${AT}${word}.`, 'judgement-word')).toEqual([]);
    },
  );

  it.each([
    'attention-seeking',
    'attention seeking',
    'attention\u2010seeking',
    'attention\nseeking',
    'attention\r\nseeking',
  ])('treats hyphen, space and line wrap alike: %j', (form) => {
    expect(flagged(`${AT}This was ${form}.`, 'judgement-word')).toEqual([form]);
  });

  it.each(['for no, reason', 'for no. Reason', 'for no\n\nreason', 'for no — reason'])(
    'does not join a phrase across %j',
    (text) => {
      expect(flagged(`${AT}${text}`, 'judgement-word')).toEqual([]);
    },
  );

  it('reports the longest entry once', () => {
    expect(flagged(`${AT}He was passive-aggressive.`, 'judgement-word')).toEqual(['passive-aggressive']);
    expect(flagged(`${AT}He stormed out.`, 'judgement-word')).toEqual(['stormed out']);
  });

  it.each([
    'was not rude',
    "wasn't being at all rude",
    'was never aggressive',
    'left without being rude',
    'did not act aggressively',
    'did not do it deliberately, no: not on purpose',
    'was non-aggressive',
  ])('skips a negated match: %s', (text) => {
    const result = flagged(`${AT}He ${text}.`, 'judgement-word');
    expect(result.filter((excerpt) => excerpt !== 'deliberately')).toEqual([]);
  });

  it.each(['was not only rude', 'did not sit down and was rude', 'was not there, rude'])(
    'does not treat as negated: %s',
    (text) => {
      expect(flagged(`${AT}He ${text}.`, 'judgement-word')).toEqual(['rude']);
    },
  );

  it('skips literal uses before an object', () => {
    expect(flagged(`${AT}He kicked off his shoes.`, 'judgement-word')).toEqual([]);
    expect(flagged(`${AT}He kicked off, his face red.`, 'judgement-word')).toEqual(['kicked off']);
  });

  it.each(['had a tantrum in the hall', 'lost the plot and left', 'was playing up the whole lesson'])(
    'is not fooled by a following preposition or article: %s',
    (text) => {
      expect(flagged(`${AT}He ${text}.`, 'judgement-word')).toHaveLength(1);
    },
  );

  it.each([
    ['composed list, decomposed text', 'blas\u00e9', 'blase\u0301'],
    ['decomposed list, composed text', 'blase\u0301', 'blas\u00e9'],
    ['decomposed capital', 'b\u00eate', 'BE\u0302TE'],
  ])('matches an accented extra word however it is encoded: %s', (_, phrase, written) => {
    const options = { extraWords: [{ phrase, suggestion: 'Say what was done.' }] };
    // The excerpt is the source text, untouched.
    expect(flagged(`${AT}He was ${written}.`, 'judgement-word', options)).toEqual([written]);
  });

  it('matches extra words, which win over built-in entries of the same length', () => {
    const [diagnostic] = lint(`${AT}He was a Right-Pain.`, {
      extraWords: [{ phrase: 'right pain', suggestion: 'Say what happened.' }],
    });
    expect(diagnostic).toMatchObject({
      ruleId: 'judgement-word',
      excerpt: 'Right-Pain',
      suggestion: 'Say what happened.',
      message: '"Right Pain" is on your list of words to avoid.',
    });
  });
});

describe('judgement-word negation through "be"', () => {
  it.each([
    'He has not been rude.',
    'He had never been aggressive.',
    'She was told to wait and not be rude.',
    "He won't be violent.",
    'She has not been at all rude.',
  ])('does not flag: %s', (text) => {
    expect(flagged(AT + text, 'judgement-word')).toEqual([]);
  });
});

describe('mind-reading', () => {
  it.each(EMOTIONS)('flags "was %s"', (emotion) => {
    expect(flagged(`${AT}he was ${emotion}.`, 'mind-reading')).toEqual([`he was ${emotion}`]);
  });

  it.each([
    ['he wanted to go', 'he wanted'],
    ['she was trying to wind him up', 'she was trying to wind'],
    ['they were trying to annoy Pupil B', 'they were trying to annoy'],
    ['Pupil A was angry', 'Pupil A was angry'],
    ['the boy was upset', 'the boy was upset'],
    ['JS got really annoyed', 'JS got really annoyed'],
    ["he's angry", "he's angry"],
    ['he sat down and was upset', 'was upset'],
    ['Pupil A got up but clearly wanted to stay', 'wanted'],
    ["she didn't care", "she didn't care"],
    ['he was looking for a reaction', 'he was looking for a reaction'],
    ['when asked, he was angry', 'he was angry'],
  ])('flags: %s', (text, excerpt) => {
    expect(flagged(`${AT}${text}.`, 'mind-reading')).toEqual([excerpt]);
  });

  it.each([
    'he appeared angry',
    'he seemed to want a break',
    'I think he was angry',
    'she said she was upset',
    'Pupil A told me that he was scared',
    'I asked whether he wanted water',
    'I was angry',
    'I sat with him and was upset',
    'Pupil A spoke to staff and staff were worried',
    'the TA was worried',
    'he tried to open the door',
    'he was not angry',
    'the room was hot and he left',
    'SEN was annoyed',
  ])('accepts: %s', (text) => {
    expect(flagged(`${AT}${text}.`, 'mind-reading')).toEqual([]);
  });

  it('does not carry a subject into the next sentence', () => {
    expect(flagged(`${AT}He left. And was upset.`, 'mind-reading')).toEqual([]);
  });
});

describe('vague-time', () => {
  it.each([
    '10:15',
    '9.15',
    '9am',
    '9 a.m.',
    '2.30pm',
    'at 1430',
    '1430 hrs',
    "2 o'clock",
    'noon',
    'half past nine',
    'quarter to 3',
    'period 3',
    'P4',
    'lesson two',
    'the last lesson',
    'in 3rd period',
    '1st lesson',
    'breaktime',
    'lunch time',
    'registration',
    'morning break',
    'during assembly',
    'in form time',
    'after school',
    'the end of the school day',
    'at the end of lunch',
    'at the start of break',
    'near the end of registration',
    'by the end of afternoon break',
    'about 9ish',
    'at 1 o clock',
    'in tutor',
    'during reading',
  ])('accepts "%s"', (time) => {
    expect(flagged(`Pupil A left, ${time}.`, 'vague-time')).toEqual([]);
  });

  it.each(['Play - Pupil A left.', '10:20\nPlay: Pupil A left.', 'Time of incident: 1015. Pupil A left.'])(
    'reads a heading as a time: %j',
    (text) => {
      expect(flagged(text, 'vague-time')).toEqual([]);
    },
  );

  it.each(['in reading the note he cried', 'with his tutor', 'in tutor group 9B'])(
    'does not take a lesson from "%s"',
    (text) => {
      expect(flagged(`Pupil A: ${text}`, 'vague-time')).toEqual(['']);
    },
  );

  it.each(['12.05.2026', '£2.50', '3.45%', 'Room 12', 'he did not break it', 'at school', 'I am here'])(
    'does not count "%s" as a time',
    (text) => {
      expect(flagged(`Pupil A: ${text}`, 'vague-time')).toEqual(['']);
    },
  );

  it.each(['Earlier', 'At some point', 'This morning', 'the other day', 'recently'])(
    'points at the vague phrase "%s"',
    (phrase) => {
      expect(flagged(`${phrase} Pupil A left.`, 'vague-time')).toEqual([phrase]);
    },
  );

  it.each([
    'in period\n3',
    'after\r\nschool',
    'during  lunch',
    'in period\u00a03',
    'at half\npast nine',
    'at 9\npm',
    'at the\rend of the day',
  ])('reads a time written with other white space: %j', (time) => {
    expect(flagged(`Pupil A left ${time}.`, 'vague-time')).toEqual([]);
  });

  it('points at a vague phrase that wraps onto the next line', () => {
    expect(flagged('Pupil A left at some\r\npoint.', 'vague-time')).toEqual(['at some\r\npoint']);
  });

  it('ignores a vague phrase when a time is given', () => {
    expect(flagged('At 10:15 Pupil A left. Earlier he had sat down.', 'vague-time')).toEqual([]);
  });

  it('reports a record with no time at its start, with no length', () => {
    expect(lint('Pupil A left.')).toEqual([
      expect.objectContaining({ ruleId: 'vague-time', range: { offset: 0, length: 0, line: 1, column: 1 } }),
    ]);
  });

  it.each(['', '  \n\n ', '...', '""'])('says nothing about %j', (text) => {
    expect(lint(text)).toEqual([]);
  });

  it('is silent when a stray mark may have hidden the time', () => {
    expect(flagged('Pupil A left. He said "at 10:15', 'vague-time')).toEqual([]);
  });
});

describe('absolute-language', () => {
  it.each([
    ['he is always late', 'always'],
    ['Pupil A constantly shouts', 'constantly'],
    ['she shouts all the time', 'all the time'],
    ['their behaviour is always poor', 'always'],
    ['he never listens', 'never'],
    ['he has never listened', 'never'],
    ["he's never listened", 'never'],
    ['they never need help', 'never'],
    ['they never proceed', 'never'],
    ['every time he is asked, he leaves', 'every time'],
    ['each time Pupil A is asked, the chair moves', 'each time'],
  ])('flags: %s', (text, excerpt) => {
    expect(flagged(`${AT}${text}.`, 'absolute-language')).toEqual([excerpt]);
  });

  it.each([
    'always knock before entering',
    'I always greet him',
    'staff always remind him',
    'he is not always late',
    "he isn't always late",
    'she wasn’t constantly shouting',
    "he doesn't always leave",
    'he cannot always manage',
    'he never sat down',
    'he never agreed',
    'he never came back',
    'he said he never gets a turn',
    'every time the bell rang, staff waited',
    'the fire door is always locked',
  ])('accepts: %s', (text) => {
    expect(flagged(`${AT}${text}.`, 'absolute-language')).toEqual([]);
  });
});

describe('possible-name', () => {
  it('is off unless switched on', () => {
    expect(lint(`${AT}Jordan Smith left.`)).toEqual([]);
  });

  it.each([
    ['Jordan Smith left', 'Jordan Smith'],
    ["Pupil A pushed Aisha O'Neill", "Aisha O'Neill"],
    ['Mary Jane Watson left', 'Mary Jane Watson'],
    ["Jordan Smith's bag", "Jordan Smith's"],
    ['Zoë Müller left', 'Zoë Müller'],
    ['Jordan Smith, Aisha left', 'Jordan Smith'],
    ['They left with Dr. Jones. Jordan Smith stayed', 'Jordan Smith'],
  ])('flags: %s', (text, excerpt) => {
    expect(flagged(`${AT}${text}.`, 'possible-name')).toEqual([excerpt]);
  });

  it.each([
    'Pupil A left',
    'JS and AB left',
    'Mr Jones Smith left',
    'Mr. Jones Smith left',
    'It was Mrs. Jones Smith',
    "Monday's Phonics ran late",
    'Jordan, Smith left',
    'On Monday Maths ran',
  ])('accepts: %s', (text) => {
    expect(flagged(`${AT}${text}.`, 'possible-name')).toEqual([]);
  });

  it('keeps the words out of the message', () => {
    const [diagnostic] = lint(`${AT}Jordan Smith left.`, { rules: { 'possible-name': 'warning' } });
    expect(`${diagnostic?.message ?? ''} ${diagnostic?.suggestion ?? ''}`).not.toMatch(/Jordan|Smith/);
  });
});

describe('judgement-word after a negative subject', () => {
  it.each([
    'Nobody was rude.',
    'No one was rude.',
    'No-one had been aggressive.',
    'No pupil was disrespectful.',
    'No other child was being rude.',
    'None of the pupils were violent.',
    'None of them have been rude.',
    'Neither boy was aggressive.',
  ])('does not flag: %s', (text) => {
    expect(flagged(AT + text, 'judgement-word')).toEqual([]);
  });

  it.each([
    'Nobody knows why he was rude.',
    'Nobody but Pupil A was rude.',
    'No, he was rude.',
    'He said no and was rude.',
    'No pupil moved, Pupil A was rude.',
    'Not one person doubts he was rude.',
  ])('still flags: %s', (text) => {
    expect(flagged(AT + text, 'judgement-word')).toEqual(['rude']);
  });
});

describe('judgement-word negation across "or"', () => {
  it.each([
    'Pupil A was not loud or rude.',
    'He did not shout or behave rudely.',
    'He did not swear at staff or act in a rude way.',
    'There was no shouting or rude language.',
    'She left without slamming the door or being rude.',
    'He was not loud or silly or rude.',
  ])('does not flag: %s', (text) => {
    expect(flagged(AT + text, 'judgement-word')).toEqual([]);
  });

  it.each([
    'He did not sit down and was rude.',
    'He did not sit down or he was rude.',
    'He was not only loud or rude.',
    'He did not answer, or was rude.',
    'He could stay or be rude.',
    'He did not want to sit at the front table or look rude.',
  ])('still flags: %s', (text) => {
    expect(flagged(AT + text, 'judgement-word')).toHaveLength(1);
  });
});

describe('vague-time with spoken times', () => {
  it.each([
    'at half ten',
    'around half 10',
    'just before half one',
    'twenty past nine',
    '5 past 2',
    'twenty-five past nine',
    'at ten to nine',
    'by five to three',
    'it was twenty to two',
    'at ten thirty',
    'about nine fifteen',
    'at playtime',
    'at dinnertime',
    'dinner time',
    'until break',
    'since lunch',
    'till registration',
    'from break',
  ])('accepts "%s"', (time) => {
    expect(flagged(`Pupil A left, ${time}.`, 'vague-time')).toEqual([]);
  });

  it.each([
    'He cut it in half one time',
    'At half ten pupils stood up',
    'About half one of the class left',
    'He counted from five to ten',
    'The ratio was ten to one',
    'He was five to ten minutes late',
    'He walked ten past one another',
    'At ten thirty pupils stood up',
    'first thing',
    'mid-morning',
    'at the dinner table',
    'in the lunch hall',
    'in the break room',
    'by the assembly hall',
    'in the dinner queue',
    'at the registration desk',
  ])('does not count "%s" as a time', (text) => {
    expect(flagged(`Pupil A: ${text}.`, 'vague-time')).toEqual(['']);
  });
});

describe('judgement-word negation, read by one method', () => {
  it.each([
    'Pupil A yelled no in a rude way',
    'Pupil A told me no in a rude way',
    'Pupil A shook his head no in a rude way',
    'Pupil A said no rudely',
    'Pupil A had no reason to be rude',
    'Pupil A was not only rude but loud',
    'Pupil A had no pencil or was rude',
    'Pupil A did not leave without being rude',
    'Pupil A was sarcastic if not rude',
    'None of the rude pupils left',
    "I can't believe he was rude",
    'I am not sure why Pupil A was rude',
    'No it was deliberate',
    'Apology given: no\nRude to staff',
    'Pupil A did not bring his kit on purpose',
    'Pupil A did not answer on purpose',
  ])('is not fooled by: %s', (text) => {
    expect(flagged(`At 10:15 ${text}.`, 'judgement-word')).not.toEqual([]);
  });

  it.each([
    'No other pupil was rude or aggressive',
    'Nobody was loud or rude',
    'Nobody got aggressive',
    'None of the pupils kicked off',
    'No one pushed him on purpose',
    'I do not think he was loud or rude',
    "I don't think Pupil A was rude",
    'I do not think Pupil B did it on purpose',
    'Pupil A did not swear at staff or act in a rude way',
    'Pupil A left without being rude',
    'No aggressive behaviour was seen',
    'It was NOT DELIBERATE',
  ])('accepts: %s', (text) => {
    expect(flagged(`At 10:15 ${text}.`, 'judgement-word')).toEqual([]);
  });
});

describe('vague-time after the two lines of work were joined', () => {
  it.each([
    'Pupil A threw his lunch at Pupil B',
    'Pupil A dropped his lunch box',
    'Pupil A was in the dinner halls',
    'Pupil A queued for dinner tickets',
    'Pupil A was in the breakfast club room',
    'Pupil A said it happened at home',
    'Pupil A was in the home corner',
    'Pupil A shouted at two, both older',
    'Pupil A was seen by one',
    'Pupil A was in the science lab',
    'Pupil A was in the maths classroom',
    'Pupil A swore in Spanish',
    'Pupil A went to assembly point',
    'Pupil A paid 1.20p for it',
  ])('does not take a time from: %s', (text) => {
    expect(flagged(`${text}.`, 'vague-time')).toEqual(['']);
  });

  it.each([
    'Pupil A was eating his lunch',
    'At home time he left',
    'He left at two',
    'By nine he had left',
    '10:15:30 he left',
    'At half-past nine he left',
    'At quarter-to-ten he left',
    'At nine forty he left',
    'At ten oh five he left',
    "In Year 6's maths he left",
    'In D&T he left',
    'In Spanish he left',
  ])('takes a time from: %s', (text) => {
    expect(flagged(`${text}.`, 'vague-time')).toEqual([]);
  });
});

describe('possible-name on school words', () => {
  const named = (text: string) => flagged(text, 'possible-name', { rules: { 'possible-name': 'warning' } });

  it.each([
    'Year Six left',
    'Six Pupils left',
    'Pupil A left',
    'Monday Lunchtime',
    'Miss B left',
    'Key Stage Two left',
    'First Aid was given',
    'Sports Day',
    'Boys Toilets',
    'Wet Play',
    'Reading Corner',
    'Parents Evening',
  ])('accepts: %s', (text) => {
    expect(named(`At 10:15 ${text}.`)).toEqual([]);
  });

  it('includes the first half of a hyphenated first name', () => {
    expect(named('At 10:15 Jean-Paul Smith left.')).toEqual(['Jean-Paul Smith']);
    expect(named('At 10:15 Mr Jean-Paul Smith left.')).toEqual([]);
  });
});
