/**
 * The word list for `judgement-word`. This is data: to add a word, add a row and
 * an example to docs/rules/judgement-word.md.
 */
export interface JudgementEntry {
  /** Every spelling to match. Spaces and hyphens are interchangeable. */
  readonly forms: readonly string[];
  /** `character` labels a person; `motive` guesses why; `loaded` colours an action. */
  readonly kind: 'character' | 'motive' | 'loaded';
  readonly suggestion: string;
  /**
   * Words which, if they come straight after the match, show it was meant
   * literally: "kicked off his shoes".
   */
  readonly literalBefore?: readonly string[];
}

const OBJECTS = ['a', 'an', 'the', 'his', 'her', 'their', 'my', 'its', 'one', 'both'];

export const JUDGEMENT_WORDS: readonly JudgementEntry[] = [
  {
    forms: ['aggressive', 'aggressively', 'aggression'],
    kind: 'character',
    suggestion:
      'Describe what was seen or heard, such as a raised voice, a clenched fist or a thrown object.',
  },
  {
    forms: ['passive aggressive', 'passive aggressively'],
    kind: 'character',
    suggestion: 'Write down the words used, in quotation marks, and what was done.',
  },
  {
    forms: ['violent', 'violently', 'vicious', 'viciously'],
    kind: 'character',
    suggestion: 'Say what made contact with what or whom.',
  },
  {
    forms: ['defiant', 'defiantly', 'defiance'],
    kind: 'character',
    suggestion: 'Say what was asked and what the pupil did or said instead.',
  },
  {
    forms: ['non compliant', 'non compliance', 'noncompliant', 'uncooperative'],
    kind: 'character',
    suggestion: 'Say which instruction was given and what happened next.',
  },
  {
    forms: ['refused to listen', 'refuses to listen', 'refusing to listen'],
    kind: 'motive',
    suggestion: 'Say what was said to the pupil and what they did, such as "continued talking".',
  },
  {
    forms: ['rude', 'rudely', 'rudeness', 'disrespectful', 'disrespectfully', 'disrespect', 'disrespected'],
    kind: 'character',
    suggestion: 'Write down the words or gesture used.',
  },
  {
    forms: ['cheeky', 'argumentative', 'confrontational', 'hostile'],
    kind: 'character',
    suggestion: 'Write down what was said or done, and to whom.',
  },
  {
    forms: ['nasty', 'vile', 'horrible', 'spiteful'],
    kind: 'loaded',
    suggestion: 'Quote the words or describe the action and let the reader judge.',
  },
  {
    forms: ['naughty', 'lazy', 'troublemaker', 'stubborn', 'moody', 'sneaky', 'sly'],
    kind: 'character',
    suggestion: 'Describe the particular thing done or not done on this occasion.',
  },
  {
    forms: ['disruptive', 'disruptively', 'disrupted the whole class'],
    kind: 'character',
    suggestion: 'Say what the pupil did and what others had to stop doing.',
  },
  {
    forms: ['attention seeking', 'attention seeker', 'seeking attention'],
    kind: 'motive',
    suggestion: 'Describe what was done and how others responded.',
  },
  {
    forms: ['manipulative', 'manipulatively', 'manipulating', 'manipulated'],
    kind: 'motive',
    suggestion: 'Describe what was asked for or said, and in what order.',
  },
  {
    forms: ['deliberately', 'deliberate', 'intentionally', 'purposely', 'on purpose', 'wilfully', 'wilful'],
    kind: 'motive',
    suggestion: 'Describe the action. Leave intent out unless the pupil stated it, then quote them.',
  },
  {
    forms: ['for no reason', 'for no apparent reason', 'for no obvious reason', 'unprovoked'],
    kind: 'motive',
    suggestion: 'Say what happened immediately before, or that you did not see what happened before.',
  },
  {
    forms: ['kick off', 'kicks off', 'kicked off', 'kicking off'],
    kind: 'loaded',
    suggestion: 'Say what was done: shouted, pushed a chair, left the room.',
    literalBefore: OBJECTS,
  },
  {
    forms: ['stormed', 'storming', 'stormed out', 'stormed off', 'storming out', 'storming off'],
    kind: 'loaded',
    suggestion: 'Write "left the room" and add anything observable, such as the door closing loudly.',
  },
  {
    forms: ['lost it', 'lost the plot'],
    kind: 'loaded',
    suggestion: 'List what was seen and heard, and how long it lasted.',
    literalBefore: ['in', 'on', 'under', 'behind', 'when'],
  },
  {
    forms: ['had a meltdown', 'meltdown', 'had a tantrum', 'tantrum', 'tantrums'],
    kind: 'loaded',
    suggestion: 'List what was seen and heard, and how long it lasted.',
  },
  {
    forms: ['played up', 'playing up', 'acted up', 'acting up'],
    kind: 'motive',
    suggestion: 'Describe the actions themselves.',
  },
  {
    forms: ['showing off', 'showed off'],
    kind: 'motive',
    suggestion: 'Describe the actions themselves.',
    literalBefore: OBJECTS,
  },
  {
    forms: ["couldn't be bothered", 'could not be bothered', 'bad attitude', 'poor attitude'],
    kind: 'character',
    suggestion: 'Say what work was or was not done and what the pupil said about it.',
  },
  {
    forms: ['smirked', 'smirking', 'sulked', 'sulking', 'blatantly ignored', 'blatantly'],
    kind: 'loaded',
    suggestion: 'Describe what was visible, such as "smiled" or "sat with their head on the desk".',
  },
];
