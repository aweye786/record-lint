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
  /** The same, for a word up to three places after: "manipulating the small beads". */
  readonly literalNear?: readonly string[];
  /** The same, for the word before, ignoring "was", "has been" and so on: "the match kicked off". */
  readonly literalAfter?: readonly string[];
  /** The same, for a phrase shortly before in the sentence: "borrowed a ruler and lost it". */
  readonly literalEarlier?: readonly string[];
  /** Comes after a verb and its object, so "did not push him on purpose" negates it. */
  readonly followsObject?: boolean;
}

const OBJECTS = ['a', 'an', 'the', 'his', 'her', 'their', 'my', 'its', 'one', 'both'];

/** "gave attitude", "gave me attitude", "giving staff attitude". */
function giving(what: string): string[] {
  const people = ['', 'me ', 'us ', 'him ', 'her ', 'them ', 'staff '];
  return ['gave', 'gives', 'giving'].flatMap((verb) => people.map((person) => `${verb} ${person}${what}`));
}

/** "lost his temper", "losing her temper". */
function losing(what: string): string[] {
  return ['lost', 'losing'].flatMap((verb) =>
    ['his', 'her', 'their'].map((whose) => `${verb} ${whose} ${what}`),
  );
}

/** "Was a complete nightmare". "Had a complete nightmare getting here" is about the journey. */
const NIGHTMARES = ['is', 'was', 'been', 'being'].flatMap((verb) =>
  ['a', 'a complete', 'a total', 'a real', 'a right', 'an absolute', 'an utter']
    .map((how) => `${verb} ${how} nightmare`)
    .filter((form) => form !== 'is a nightmare'),
);

/** "Acting like a baby", "behaved like a spoilt child". */
const LIKE_SOMEONE_YOUNGER = ['acting', 'acted', 'acts', 'behaving', 'behaved', 'behaves'].flatMap((verb) =>
  [
    ...['baby', 'toddler', 'little kid', 'two year old', '2 year old', 'three year old', '3 year old'],
    ...['five year old', '5 year old', 'spoilt child', 'spoiled child', 'spoilt brat', 'spoiled brat'],
  ]
    .map((who) => `${verb} like a ${who}`)
    .concat(`${verb} like an animal`, `${verb} like animals`),
);

const CENTRE_SPOT = ['centre', 'halfway', 'whistle'];
/** "Before kick-off" is football. */
const BEFORE_KICK_OFF = 'before after at until till since from the for'.split(' ');

const THINGS_THAT_PLAY_UP = (
  'knee ankle leg foot back shoulder wrist hip tummy stomach asthma eczema hearing aid aids laptop ' +
  'computer ipad tablet chromebook printer projector whiteboard board screen wifi internet phone radio door ' +
  'lock alarm bell heating'
).split(' ');

const HANDLED_THINGS = (
  'playdough dough clay putty plasticine beads blocks bricks cubes counters pegs lego objects object shapes ' +
  'numbers letters scissors cutlery buttons zip lock tools equipment materials resources toys data image ' +
  'images photo photos picture pictures video videos screenshot screenshots'
).split(' ');

export const JUDGEMENT_WORDS: readonly JudgementEntry[] = [
  {
    forms: [
      ...['me', 'us', 'him', 'her', 'them', 'staff'].map((listener) => `lied to ${listener}`),
      ...['lied about', 'lied again', 'lying to me', 'lying to us', 'lying to staff', 'lying about it'],
      ...['told lies', 'telling lies', 'full of lies', 'a pack of lies', 'told me lies'],
      ...['lied to the', 'lied to mr', 'lied to mrs', 'lied to miss', 'compulsive liar', 'pathological liar'],
    ],
    kind: 'motive',
    suggestion: 'Write down what the pupil said, and what you saw or heard that did not match it.',
  },
  {
    forms: [
      ...['is spoilt', 'is spoiled', 'so spoilt', 'very spoilt', 'spoilt rotten', 'spoilt little'],
      ...['spoilt child', 'spoilt boy', 'spoilt girl'],
    ],
    kind: 'character',
    suggestion: 'Describe the particular thing the pupil said or did on this occasion.',
    literalAfter: ['milk', 'food', 'work', 'picture', 'painting', 'game', 'surprise'],
  },
  {
    // "Had a go at the puzzle" is a turn, so the listener is part of the phrase.
    forms: [
      ...['me', 'us', 'him', 'staff', 'the ta', 'the lsa', 'the teacher', 'the supervisor'],
      ...['the midday supervisor', 'mr', 'mrs', 'miss'],
    ].map((listener) => `had a go at ${listener}`),
    kind: 'loaded',
    suggestion: 'Write down what the pupil said, in quotation marks, and how loud it was.',
  },
  {
    forms: [
      ...['his', 'her', 'their'].map((whose) => `one of ${whose} moods`),
      ...['a face on him', 'a face on her', 'a face on them'],
    ],
    kind: 'loaded',
    suggestion: 'Say what you saw or heard, such as what their face, voice or hands did.',
  },
  {
    forms: [
      ...['aggressive', 'aggressively', 'aggression'],
      ...['agressive', 'agressively', 'agression', 'aggresive', 'aggresively'],
    ],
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
    literalBefore: ['sick', 'ill', 'shaking', 'shivering', 'coughing', 'vomiting', 'extremism', 'circle'],
    literalNear: [
      'video',
      'videos',
      'game',
      'games',
      'film',
      'films',
      'content',
      'images',
      'footage',
      'thoughts',
    ],
    literalAfter: ['vomited', 'vomiting', 'coughing', 'coughed', 'shaking', 'shivering'],
  },
  {
    forms: [
      'threatening manner',
      'threatening way',
      'threatening tone',
      'threatening behaviour',
      ...[
        'threatening towards',
        'threatening toward',
        'threatening to staff',
        'threatening to me',
        'threatening to everyone',
      ],
      ...['threatening to the', 'very threatening', 'really threatening', 'quite threatening'],
      ...['so threatening', 'threatening stare', 'threatening body language'],
      'intimidating manner',
      'was intimidating',
      'were intimidating',
      'being intimidating',
      'intimidating way',
      'intimidating tone',
      'intimidating stare',
      'intimidating behaviour',
    ],
    kind: 'loaded',
    suggestion: 'Say how close they stood, what they did with their hands and the words they used.',
  },
  {
    forms: ['defiant', 'defiantly', 'defiance', 'disobedient', 'disobedience', 'insubordinate', 'insolent'],
    kind: 'character',
    suggestion: 'Say what was asked and what the pupil did or said instead.',
    literalBefore: ['disorder'],
  },
  {
    forms: [
      'non compliant',
      'non compliance',
      'noncompliant',
      'uncooperative',
      'obstructive',
      'unco operative',
    ],
    kind: 'character',
    suggestion: 'Say which instruction was given and what happened next.',
  },
  {
    forms: [
      ...[
        'refused to listen',
        'refuses to listen',
        'refusing to listen',
        "wouldn't listen",
        'wouldnt listen',
      ],
      ...['would not listen', 'chose not to listen', 'choosing not to listen'],
      ...['chose to ignore', 'choosing to ignore', 'chooses to ignore'],
    ],
    kind: 'motive',
    suggestion: 'Say what was said to the pupil and what they did, such as "continued talking".',
    literalNear: ['story', 'music', 'song', 'recording', 'audio', 'radio'],
  },
  {
    forms: [
      ...['refused to cooperate', 'refused to co operate', 'refusing to cooperate', 'refusing to co operate'],
      ...['refused to behave', 'refusing to behave'],
    ],
    kind: 'loaded',
    suggestion: 'Say which instruction was given and what the pupil did next.',
  },
  {
    forms: [
      ...['pretended not to hear', 'pretending not to hear', 'pretended not to notice'],
      ...['pretended not to understand', 'pretending not to understand', "pretended he couldn't hear"],
      ...["pretended she couldn't hear", "pretended they couldn't hear", 'faking it', 'crocodile tears'],
    ],
    kind: 'motive',
    suggestion: 'Say what was said to the pupil, how far away you were and what they did next.',
  },
  {
    forms: [
      ...[
        'rude',
        'rudely',
        'rudley',
        'rudeness',
        'disrespectful',
        'disrespectfull',
        'disrespecful',
        'disrespectfully',
      ],
      ...[
        'disrespect',
        'disrespected',
        'disrespecting',
        'no respect for',
        'showed no respect',
        'lack of respect',
      ],
    ],
    kind: 'character',
    suggestion: 'Write down the words or gesture used.',
  },
  {
    forms: [
      'cheeky',
      'cheekily',
      'argumentative',
      'confrontational',
      'hostile',
      'belligerent',
      'obnoxious',
      'verbally abusive',
      ...['abusive', 'bitchy', 'bitching', 'catty', 'insufferable', 'ungrateful', 'two faced', 'whiny'],
      ...[
        'whingy',
        'snotty with',
        'over the top',
        'a waste of space',
        'pathetic',
        'pathetically',
        'a menace',
        'a little terror',
        'a right terror',
        'a big mouth',
      ],
    ],
    kind: 'character',
    suggestion: 'Write down what was said or done, and to whom.',
    // "An abusive relationship" is wording used in safeguarding.
    literalBefore: [
      ...['relationship', 'relationships', 'home', 'household', 'parent', 'partner', 'father', 'marriage'],
      ...['images', 'content'],
      'writing',
      'essay',
      'essays',
      'text',
      'texts',
      'speech',
      'piece',
      'paragraph',
    ],
  },
  {
    forms: [
      ...['cocky', 'smug', 'smugly', 'arrogant', 'arrogantly', 'arrogance', 'dismissive', 'dismissively'],
      ...['condescending', 'patronising', 'sarcastic', 'sarcastically', 'sarky', 'snide'],
      ...['full of himself', 'full of herself', 'full of themselves'],
    ],
    kind: 'character',
    suggestion: 'Write down the exact words, or say what their face, voice or hands did.',
    literalEarlier: ['understand', 'understanding', 'understands'],
  },
  {
    forms: [
      ...['lippy', 'mouthy', 'gobby', 'mouthing off', 'mouthed off', 'backchat', 'back chat', 'backchatting'],
      ...[
        'answering back',
        'had the cheek to',
        'had the nerve to',
        'full of attitude',
        'with attitude',
        'with an attitude',
        'attitude problem',
        'had an attitude',
      ],
      ...giving('attitude'),
      ...giving('lip'),
      ...giving('cheek'),
      ...giving('backchat'),
    ],
    kind: 'loaded',
    suggestion: 'Write down what the pupil said, in quotation marks.',
  },
  {
    // "Snapped at" alone also fits a dog, so the listener is part of the phrase.
    forms: ['snapped at me', 'snapped at him', 'snapped at her', 'snapped at them', 'snapped at staff'],
    kind: 'loaded',
    suggestion: 'Write down what the pupil said, in quotation marks, and how loud it was.',
    literalAfter: ['dog', 'puppy'],
  },
  {
    forms: [
      'nasty',
      'nastily',
      'vile',
      'horrible',
      'horrid',
      'well out of order',
      'bang out of order',
      'totally out of order',
    ],
    kind: 'loaded',
    suggestion: 'Quote the words or describe the action and let the reader judge.',
    literalBefore: ['histories'],
    literalNear: (
      'cut graze grazed bump bruise fall scratch scrape cough cold shock burn gash injury knock bang mark rash ' +
      'sting splinter headache nosebleed smell taste weather bug wound swelling accident news'
    ).split(' '),
    literalAfter: [
      ...[
        'smell',
        'smelt',
        'smelled',
        'taste',
        'tasted',
        'weather',
        'wind',
        'rain',
        'traffic',
        'journey',
        'food',
        'curry',
        'medicine',
        'cut',
        'graze',
        'bruise',
      ],
      ...['feel', 'feels', 'felt', 'feeling'],
    ],
  },
  {
    forms: [
      ...[
        'spiteful',
        'spitefully',
        'out of spite',
        'malicious',
        'maliciously',
        'vindictive',
        'cruel',
        'cruelly',
      ],
      ...['unkind', 'unkindly', 'being mean', 'was mean to', 'were mean to', 'mean comment', 'mean comments'],
    ],
    kind: 'loaded',
    suggestion: 'Quote the words or describe the action, and say who it was aimed at.',
    literalBefore: ['software', 'link', 'links', 'email', 'emails', 'code', 'communications'],
  },
  {
    forms: [
      ...['naughty', 'naughtiness', 'lazy', 'laziness', 'troublemaker', 'trouble maker', 'stubborn', 'moody'],
      ...['sneaky', 'sneakily', 'sly', 'devious', 'bratty', 'a brat', 'spoilt brat', 'selfish', 'bossy'],
      ...['a bully', 'a liar', 'bad influence', 'easily led', 'drama queen'],
    ],
    kind: 'character',
    suggestion: 'Describe the particular thing done or not done on this occasion.',
    literalBefore: ['eye', 'eyes'],
  },
  {
    forms: [
      ...LIKE_SOMEONE_YOUNGER,
      'childish',
      'childishly',
      'babyish',
      'being immature',
      'acting immature',
      'immature behaviour',
    ],
    kind: 'character',
    suggestion: 'Describe what the pupil did or said, without comparing it with their age.',
  },
  {
    forms: ['ringleader', 'ring leader', 'instigator', 'culprit'],
    kind: 'character',
    suggestion: 'Say what this pupil did or said, and what each of the others did.',
  },
  {
    forms: ['disruptive', 'disruptively', 'disrupted the whole class', 'unruly', 'rowdy'],
    kind: 'character',
    suggestion: 'Say what the pupil did and what others had to stop doing.',
    // "Disruptive mood dysregulation disorder".
    literalBefore: ['mood'],
  },
  {
    forms: [
      ...['being silly', 'acting silly', 'silly behaviour', 'being daft', 'being stupid', 'being difficult'],
      ...[
        'being awkward',
        'acting hard',
        'acting tough',
        'throwing his weight around',
        'throwing her weight around',
        'throwing their weight around',
        ...['being ridiculous', 'ridiculous', 'ridiculously', 'being impossible'],
        'being a pain',
        'being a right pain',
        'a complete pain',
        ...NIGHTMARES,
      ],
      ...['messing about', 'messes about', 'messed about', 'mess about', 'messing around', 'messed around'],
      ...[
        'mucking about',
        'mucking around',
        'mucked about',
        'mucked around',
        'fooling around',
        'clowning around',
      ],
      ...['acting the fool', 'playing the fool', 'acting the clown', 'class clown'],
    ],
    kind: 'loaded',
    suggestion: 'Say what they were doing, such as "rolling on the carpet" or "throwing paper".',
  },
  {
    forms: [
      ...['misbehaved', 'misbehaving', 'misbehaves', 'misbehaviour', 'behaved badly', 'badly behaved'],
      ...['bad behaviour', 'poor behaviour', 'terrible behaviour', 'awful behaviour', 'appalling behaviour'],
      ...[
        'disgusting behaviour',
        'shocking behaviour',
        'shocking attitude',
        'unacceptable',
        'disgraceful',
        'disgracefully',
        'appalling',
        'appallingly',
      ],
    ],
    kind: 'loaded',
    suggestion: 'Say what was done or said, and leave the judgement to the reader.',
  },
  {
    forms: [
      ...[
        'attention seeking',
        'attention seeker',
        'seeking attention',
        'just for attention',
        'did it for attention',
      ],
      ...['doing it for attention', 'trying to get attention', 'trying to get a reaction'],
      ...['tried to get a reaction'],
    ],
    kind: 'motive',
    suggestion: 'Describe what was done and how others responded.',
  },
  {
    forms: ['manipulative', 'manipulatively', 'manipulating', 'manipulated'],
    kind: 'motive',
    suggestion: 'Describe what was asked for or said, and in what order.',
    literalNear: HANDLED_THINGS,
  },
  {
    forms: [
      ...['deliberately', 'deliberate', 'intentionally', 'purposely', 'on purpose', 'wilfully', 'wilful'],
      ...['deliberatly', 'delibrately', 'deliberatley', 'deliberetly', 'intentionaly'],
    ],
    kind: 'motive',
    suggestion:
      'Describe the action. If you think it was meant, say what you saw or heard that made you think so.',
    followsObject: true,
    // The teacher's "deliberate mistake" on the board.
    literalBefore: ['mistake', 'mistakes', 'practice', 'breath', 'breaths'],
    // "Deliberate self-harm" is a clinical term.
    literalNear: ['self', 'self-harm', 'self-harmed', 'overdose'],
  },
  {
    forms: ['for no reason', 'for no apparent reason', 'for no obvious reason', 'unprovoked'],
    kind: 'motive',
    // Something that happens to a body has a cause and no motive.
    literalAfter: 'collapsed fainted bled bleeding nosebleed fell breathing vomited shaking twitching'.split(
      ' ',
    ),
    followsObject: true,
    suggestion: 'Say what happened immediately before, or that you did not see what happened before.',
  },
  {
    forms: ['kick off'],
    kind: 'loaded',
    suggestion: 'Say what was done: shouted, pushed a chair, left the room.',
    literalBefore: OBJECTS,
    literalNear: CENTRE_SPOT,
    literalAfter: BEFORE_KICK_OFF,
  },
  {
    forms: ['kicked off'],
    kind: 'loaded',
    suggestion: 'Say what was done: shouted, pushed a chair, left the room.',
    literalBefore: OBJECTS,
    literalNear: CENTRE_SPOT,
    literalAfter: [
      ...['match', 'game', 'tournament', 'football', 'shoe', 'shoes', 'trainers', 'boots'],
      // "The U13s kicked off at 3:15".
      ...['team', 'u9s', 'u10s', 'u11s', 'u12s', 'u13s', 'u14s', 'u15s', 'u16s', 'half'],
      ...['was', 'were', 'been', 'being', 'got', 'get', 'getting'],
    ],
  },
  {
    forms: ['kicks off', 'kicking off'],
    kind: 'loaded',
    suggestion: 'Say what was done: shouted, pushed a chair, left the room.',
    literalBefore: OBJECTS,
    literalNear: CENTRE_SPOT,
    literalAfter: ['match', 'game', 'tournament', 'football'],
  },
  {
    forms: ['stormed out', 'stormed off', 'storming out', 'storming off'],
    kind: 'loaded',
    suggestion: 'Write "left the room" and add anything observable, such as the door closing loudly.',
  },
  {
    forms: ['stormed', 'storming'],
    kind: 'loaded',
    suggestion: 'Write "left the room" and add anything observable, such as the door closing loudly.',
    literalBefore: OBJECTS,
    literalAfter: ['brain', 'mind'],
  },
  {
    forms: ['lost it'],
    kind: 'loaded',
    suggestion: 'List what was seen and heard, and how long it lasted.',
    literalBefore: ['in', 'on', 'under', 'behind', 'somewhere', 'between', 'down', 'over', 'outside'],
    literalAfter: ['have'],
    literalEarlier: [
      ...['borrowed', 'lent', 'brought', 'given', 'found', 'took', 'wearing'],
      ...['had', 'has', 'got', 'lost'].flatMap((verb) =>
        ['a', 'an', 'the', 'his', 'her', 'their', 'my', 'one'].map((article) => `${verb} ${article}`),
      ),
    ],
  },
  {
    forms: [
      ...['lost the plot', ...losing('temper'), ...losing('rag'), 'flew off the handle'],
      ...['blew his top', 'blew her top', 'flipped out', 'screamed blue murder', 'freaked out'],
      ...[
        'went mental',
        'went mad',
        'went crazy',
        'went nuts',
        'went ballistic',
        'went berserk',
        'went feral',
      ],
      ...['going mental', 'going mad', 'going crazy', 'going nuts', 'going ballistic', 'went off on one'],
    ],
    kind: 'loaded',
    suggestion: 'List what was seen and heard, and how long it lasted.',
    literalBefore: ['health', 'maths', 'arithmetic', 'card', 'cards', 'chart', 'book'],
  },
  {
    // "Meltdown" is not here: it is also a term used in autism support.
    forms: [
      ...['had a tantrum', 'tantrum', 'tantrums', 'threw a strop', 'throwing a strop', 'had a strop'],
      ...[
        'having a strop',
        'in a strop',
        'strop',
        'strops',
        'stropping',
        'stroppy',
        'hissy fit',
        'hissy fits',
      ],
      ...['threw a wobbly', 'throwing a wobbly', 'had a paddy', 'threw a paddy', 'toys out of the pram'],
    ],
    kind: 'loaded',
    suggestion: 'List what was seen and heard, and how long it lasted.',
  },
  {
    forms: [
      ...[
        'fuming',
        'seething',
        'raging',
        'in a rage',
        'in an absolute rage',
        'flew into a rage',
        'in a huff',
        'in a bad mood',
        'in a foul mood',
      ],
      ...['in a right mood', 'face like thunder'],
    ],
    kind: 'loaded',
    suggestion: 'Say what you saw or heard, such as clenched fists, a red face or shouting.',
    literalBefore: ['headache', 'toothache', 'temperature', 'fever', 'thirst'],
  },
  {
    // "Clumsy because of his dyspraxia" says why.
    forms: ['clumsy'],
    kind: 'character',
    suggestion: 'Describe what was said or done this time.',
    literalBefore: ['with', 'after'],
    literalNear: ['because', 'due', 'part', 'dyspraxia'],
    literalAfter: ['tripped', 'fell', 'fall', 'stumbled', 'mr', 'hand', 'hands'],
  },
  {
    forms: ['lashed out', 'lashing out', 'lashes out'],
    kind: 'loaded',
    suggestion: 'Say what they did, such as "hit" or "kicked", who or what it touched, and how many times.',
    literalNear: ['seizure', 'seizures', 'fit', 'sleep', 'tic', 'tics', 'anaesthetic'],
  },
  {
    forms: [
      'overreacted',
      'overreacting',
      'over reacted',
      'over reacting',
      'overreaction',
      'being dramatic',
      'overly dramatic',
      'over dramatic',
    ],
    kind: 'loaded',
    suggestion: 'Say what happened first and then what the pupil said or did.',
  },
  {
    forms: ['no remorse', 'showed no remorse', 'lack of remorse'],
    kind: 'motive',
    suggestion: 'Say what you told or asked the pupil and what they said or did in reply.',
  },
  {
    forms: [
      ...[
        'winding him up',
        'winding her up',
        'winding them up',
        'winding each other up',
        'winding others up',
        'winding Pupil A up',
        'winding Pupil B up',
        'winding Pupil C up',
        'winding Pupil D up',
      ],
      ...['wound him up', 'wound her up', 'wound them up', 'goading', 'goaded', 'picking on'],
      ...[
        'ganging up on',
        'ganged up on',
        'stirring up trouble',
        'causing trouble',
        'ran riot',
        'caused trouble',
      ],
    ],
    kind: 'motive',
    suggestion: 'Say what was said or done, to whom, and how many times.',
    literalNear: ['scab', 'scabs', 'spot', 'spots', 'skin', 'nail', 'nails'],
  },
  {
    forms: [
      ...['testing boundaries', 'testing the boundaries', 'pushing boundaries', 'pushing the boundaries'],
      ...['pushing his luck', 'pushing her luck', 'pushing their luck', 'pushing my buttons'],
      ...['taking the mick', 'taking the mickey', 'took the mick', 'took the mickey'],
    ],
    kind: 'motive',
    suggestion: 'Say what was asked, what the pupil did, and how many times.',
  },
  {
    forms: ['played up', 'playing up', 'acted up', 'acting up'],
    kind: 'motive',
    suggestion: 'Describe the actions themselves.',
    literalBefore: ['front', 'as'],
    literalAfter: THINGS_THAT_PLAY_UP,
  },
  {
    forms: ['showing off', 'showed off'],
    kind: 'motive',
    suggestion: 'Describe the actions themselves.',
    literalBefore: OBJECTS,
  },
  {
    forms: [
      ...["couldn't be bothered", 'couldnt be bothered', 'could not be bothered', "can't be bothered"],
      ...['cant be bothered', "couldn't care less", 'couldnt care less', 'could not care less'],
    ],
    kind: 'character',
    suggestion: 'Say what work was or was not done and what the pupil said about it.',
  },
  {
    forms: ['bad attitude', 'poor attitude', 'awful attitude', 'terrible attitude'],
    kind: 'character',
    suggestion: 'Write down what was said or done, and to whom.',
  },
  {
    forms: [
      ...[
        'smirked',
        'smirking',
        'smirk',
        'sneered',
        'sneering',
        'sulked',
        'sulk',
        'sulks',
        'sulking',
        'sulky',
        'sullen',
        'surly',
      ],
      ...['blatantly ignored', 'blatantly'],
    ],
    kind: 'loaded',
    suggestion: 'Describe what was visible, such as "smiled" or "sat with their head on the desk".',
  },
  {
    forms: ['dirty look', 'dirty looks', 'filthy look', 'filthy looks', 'death stare', ...giving('evils')],
    kind: 'loaded',
    suggestion: 'Say who they looked at, for how long, and anything they said or did.',
  },
  {
    forms: [
      ...['up to no good', 'causing bother', 'caused bother', 'putting it on', 'trying it on', 'tried it on'],
      ...['was making it up', 'is making it up', 'were making it up', 'making it up to get'],
      ...['to get back at him', 'to get back at her', 'to get back at them', 'to get his own back'],
      ...['to get her own back', 'to get their own back', 'does it for attention', 'do it for attention'],
      ...['does this for attention', 'stir things up', 'stirring things up', 'stirred things up'],
      ...['pushes his luck', 'pushes her luck', 'pushes their luck', 'pushed his luck', 'pushed her luck'],
      ...['to wind everyone up', 'purely to get a reaction', 'just to get a reaction', 'in order to impress'],
      ...['trying to get out of it', 'enjoying the audience', 'enjoyed the audience', 'loves the sympathy'],
      ...['playing the system', 'loving every minute', 'taking it out on', 'took it out on', 'craves drama'],
      ...['turned on the waterworks', 'obviously lying', 'clearly lying', 'just excuses'],
      ...['heard me perfectly well', 'knew perfectly well', 'the real reason is', 'the real reason was'],
    ],
    kind: 'motive',
    suggestion: 'Say what was said or done that made you think this.',
    // "Trying it on" is also what people do with a costume.
    literalNear: ['costume', 'costumes', 'coat', 'hat', 'jumper', 'size', 'rhyme', 'story', 'song'],
    literalEarlier: ['costume', 'coat', 'jumper', 'blazer', 'shoes', 'hat', 'helmet', 'story', 'song'],
  },
  {
    forms: [
      ...["can't be trusted", 'cant be trusted', 'cannot be trusted', "wasn't sorry", 'wasnt sorry'],
      ...['was not sorry', "isn't sorry", 'isnt sorry', 'gives as good as', 'gave as good as'],
      ...["couldn't have cared less", 'couldnt have cared less', 'could not have cared less'],
      ...['typical behaviour', 'grumpy', 'whingeing', 'whinging', 'neurotic', 'toughen up'],
      ...[
        'unpleasant to',
        'over nothing',
        'bone idle',
        'greedy',
        'petty',
        'wimp',
        'half hearted',
        'immature',
      ],
      ...['typical of him', 'typical of her', 'typical of them', 'zero respect', 'any remorse'],
      ...['no interest in his future', 'no interest in her future', 'no interest in their future'],
      ...['a right pest', 'like idiots', 'like an idiot', 'flounced', 'flouncing', 'very dramatic'],
      ...['chip on his shoulder', 'chip on her shoulder', 'chip on their shoulder'],
    ],
    kind: 'character',
    suggestion: 'Describe what was said or done this time.',
    // "Petty cash", and the film.
    literalBefore: ['cash', 'kid', 'caterpillar', 'dwarf', 'cat', 'hat', 'mask'],
    literalAfter: ['tripped', 'fell', 'fall', 'stumbled', 'mr'],
  },
];
