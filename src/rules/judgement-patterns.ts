/**
 * Wording for `judgement-word` that comes in many near variants. Where judgement-words.ts lists spellings one at
 * a time, a row here gives the shape once: "(loving|loves) the (attention|drama)". This is data too. To add a
 * variant, add it to the brackets it belongs in, and add an example to test/wording-corpus.test.ts.
 *
 * - `(a|b)` is a choice, and an empty choice makes it optional: "in a (|foul )mood". Brackets
 *   do not nest.
 * - `{him}` is somebody it was done to, `{his}`, `{he}` and `{himself}` are the matching pronouns.
 * - `{a}` is "a", "an" or "a complete", "a right" and so on. `{very}` is an optional "so", "really" and so on.
 */
import type { JudgementEntry } from './judgement-words.js';

export interface JudgementPattern extends Omit<JudgementEntry, 'forms'> {
  readonly patterns: readonly string[];
  /** Counts only when one of these stands before it: "Mum doesn't care", but not "said he doesn't care". */
  readonly onlyAfter?: readonly string[];
  /** Counts only next to another judgement: "yet again rude", but not "fell yet again". */
  readonly needsCompany?: boolean;
}

const SLOTS: Readonly<Record<string, string>> = {
  him:
    'me|us|him|her|them|staff|people|others|everyone|everybody|someone|each other|the others|the rest|the class|' +
    'the teacher|the ta|the lsa|miss|sir|adults|other pupils|other children|pupil a|pupil b|pupil c|pupil d|' +
    'child a|child b|child c|student 1|student 2',
  his: 'his|her|their',
  he: 'he|she|they',
  himself: 'himself|herself|themselves|themself',
  a: 'a|an|some|such a|a bit of a|a right|a real|a proper|a complete|a total|a little|an absolute|an utter|another',
  very: '|so |very |really |quite |extremely |incredibly |unbelievably |totally |completely |absolutely |just ',
  only: 'just|only|purely|simply|solely|merely|obviously|clearly',
  acting:
    'acting|acted|acts|behaving|behaved|behaves|carrying on|carried on|carries on|going on|went on|' +
    'prancing around|strutting around|swanning around',
  showed: 'showed|shows|showing|show|shown|displayed|had|has|having|made|makes|making|put|puts|putting|felt',
  not: "didn't|didnt|did not|doesn't|doesnt|does not|don't|dont|do not",
  cannot: "couldn't|couldnt|could not|can't|cant|cannot",
  isnot: "wasn't|wasnt|was not|isn't|isnt|is not|weren't|werent|were not|aren't|arent|are not",
};

const CHOICE = /\([^)]*\)|\{\w+\}/u;

/** The pattern once for each option of its first choice, or `null` if it has no choice left. */
export function openFirstChoice(pattern: string): string[] | null {
  const choice = CHOICE.exec(pattern);
  if (choice === null) return null;
  const inside = choice[0].slice(1, -1);
  const options = choice[0].startsWith('(') ? inside : (SLOTS[inside] ?? '');
  const before = pattern.slice(0, choice.index);
  const after = pattern.slice(choice.index + choice[0].length);
  return options.split('|').map((option) => before + option + after);
}

/** Every phrase that a pattern stands for. There are tens of thousands, so only the tests ask for them all. */
export function expand(pattern: string): string[] {
  return openFirstChoice(pattern)?.flatMap(expand) ?? [pattern];
}

const list = (words: string): string[] => words.split(' ');

const PARENTS = list('mum dad mother father parents parent carer carers family nan grandparents home');
const LESSONS = list(
  'lesson lessons club workshop performance production rehearsal game games teacher studio group',
);
const FOOD = list('food lunch eating dinner breakfast snack milk water drinking bottle');
const WEATHER = list('rain weather snow wind storm heat flood fire leak traffic');
const MOVING_THINGS = list(
  'bike bicycle scooter trike car bus van fire pan pot trolley water ball sledge kite seizure seizures bleeding wind ' +
    'weather storm river sea dog dogs horse grass',
);
const DRAMA = list('role drama play sketch scene scenes');
const PRETENDING = list('dressed moved moving danced dancing crawled pretended pretending');

export const JUDGEMENT_PATTERNS: readonly JudgementPattern[] = [
  // Enjoying it, and playing to an audience.
  {
    patterns: [
      '(loving|loved|loves|love|enjoying|enjoyed|enjoys|enjoy|relishing|relished|relishes|craving|craved|craves) ' +
        '(the|all the|every bit of the|having an|being the centre of) (attention|audience|drama|sympathy|limelight|chaos|fuss)',
      '(lapping|lapped|laps) (up the|up all the) (attention|drama|sympathy|fuss)',
      '(lapping|lapped|laps) it up',
      '(thriving on|thrives on|thrived on|feeding off|feeds off|fed off|revelling in|basking in) ' +
        '(the |all the |)(attention|audience|drama|sympathy|chaos|conflict|reaction)',
      // "Loved every minute of it" is what people write after a trip.
      '(loving|enjoying) (every minute|every second|every moment) of it',
      '(playing|played|plays) (up |)to the (gallery|crowd|cameras|camera|audience)',
      '(playing|played|plays|play) up (to|for|in front of) (|{his} |the )(audience|class|friends|mates|peers|others|boys|girls|lads|group|rest)',
      '(playing|played|plays|play) up (to|for) {him}',
      '(playing|played|plays) for (laughs|sympathy|attention)',
      '(milking|milked|milks) it',
      '(has|had|wants|wanted) to be the centre of attention',
      'the centre of attention',
      '(revelling|revelled|basking) in it',
      'to show off',
    ],
    kind: 'motive',
    suggestion: 'Say what the pupil did or said, who was there and what they did in response.',
    literalBefore: LESSONS,
    literalNear: list('work picture model project medal certificate film filming scene circle play'),
    literalAfter: list('chance opportunity band orchestra choir kitten cat dog puppy lamb'),
    literalEarlier: ['cow', 'goat', 'farm', 'climbing', 'trip'],
    followsObject: true,
  },
  {
    patterns: [
      'for attention',
      '(for|to get) a (reaction|rise|laugh|cheap laugh)',
      'for the (fun|hell) of it',
      'for kicks',
    ],
    kind: 'motive',
    suggestion: 'Say what the pupil did or said, who was there and what they did in response.',
    literalBefore: list('deficit difficulties difficulty needs span skills autism assessment and support'),
    literalAfter: list(
      'support supported strategies strategy referred assessed tested medication screened target targets targeted ' +
        'intervention screening call calls asked asks ask waiting plan prompt prompts prompted rang rings pressed ' +
        'watched checked monitored',
    ),
    literalEarlier: ['hand up', 'arm up', 'call button', 'buzzer', 'bleeding', 'joke', 'jokes'],
    followsObject: true,
  },
  // Guesses at why.
  {
    patterns: [
      '{only} to (be|look|seem) (awkward|difficult|annoying|clever|cruel|funny|nasty|mean|naughty|cool|hard|big|tough)',
      '{only} to (annoy|irritate|provoke|spite|upset|embarrass|impress|disrupt|intimidate|humiliate|goad|hurt|scare|distract|bait)',
      '{only} to (get attention|get a reaction|get a rise|get a laugh|get {him} in trouble|get {him} into trouble|show off)',
      '{only} to (cause|start|stir up|make|create) (trouble|drama|a scene|a fuss|a point|a fight|an argument|chaos)',
      '{only} to (get out of|avoid|dodge|skip) ' +
        '(it|work|class|lessons|doing|his|her|their|the work|the lesson|the test|the task|pe|maths|english|science|assembly|writing|reading|homework|detention|a test|having)',
      '{only} to see (how far|what {he} could get away with|if {he} could get away)',
      'to (annoy|irritate|provoke|spite|goad|bait|humiliate) {him}',
      'to get out of (it|doing|work|his work|her work|their work|the work|the task|maths|pe|english|science|homework|writing|the test|the spelling test|the detention|having to)',
      'to (get|have) {his} own (way|back)',
      'to get back at {him}',
      'to get one over on {him}',
      'for {his} own (amusement|entertainment|benefit|ends)',
      '(wants|wanted|gets|got|getting|have|had) {his} own way',
      '(trying|tried|tries) to (look|act|be|seem|sound) (cool|clever|hard|big|tough|funny|smart)',
      '(trying|tried|tries) to get (away with|one over on)',
      '(got|gets|getting) away with (it|this|murder|everything|anything)',
      '(hell bent|hellbent|dead set) on',
      '(bent|intent) on (causing|ruining|making|spoiling|getting|upsetting|disrupting|winding)',
      '(determined|desperate|itching|out) to (cause|ruin|spoil|upset|annoy|disrupt|wreck|start|make trouble|get sent out|be sent out|be excluded|get excluded)',
      '(spoiling|itching|looking|up) for (a fight|a row|trouble|an argument|a confrontation|a reaction)',
      '(picking|picked|picks) (a fight|fights|a row|an argument)',
      '(premeditated|pre meditated)',
      '(obviously|clearly|blatantly) (planned|did it|did this|knew|meant|lying|guilty|faking|not sorry|not bothered|not interested|up to no good|up to something)',
      '(has|have|had|holds|holding|bears) a (vendetta|grudge)',
      '(playing|played|plays) (the victim|innocent|dumb|the innocent|the sympathy card|the big man|the hard man|{him} off)',
      '(acting|acted|acts) (innocent|dumb|superior|big|the big man|the hard man|all innocent|the victim|entitled)',
      '(making|made|makes) out (that |like |)({he}|to be|it was|it is|i|we|staff) ',
      'selective hearing',
      'hoping to be (noticed|sent out|sent home|excluded|caught)',
      'thinking {he} (was|were|is|are) (funny|clever|hard|big|tough|cool)',
      'only (did it|said it|said sorry|apologised|stopped|came back) because',
      "(clearly|obviously) (didn't|did not|doesn't|does not|don't|do not) (believe|care|want|like|think|understand)",
      '(turning|turned|turns) on the charm',
      '(taking|took|takes) sides',
      '(just|only|clearly|obviously) trying to (dodge|avoid|skive|be|cause|look|impress|embarrass|wind|annoy|get out of doing|get attention)',
      'to make {him} (look|feel) (stupid|bad|silly|small|guilty|foolish)',
      "(must have|must've|mustve) (known|wanted|meant|thought|planned|enjoyed)",
      'no doubt',
      '(lives|lived|living) for (the |)(drama|attention)',
      '(knew|knows|knowing) (fine well|full well|damn well|perfectly well|very well|exactly what {he})',
      '(heard|hears) {him} (perfectly|full well)',
      'no intention (of|to)',
      '(chose|chooses|choosing) (to misbehave|to be rude|to disrupt|to be difficult|to argue|not to care|to defy)',
    ],
    kind: 'motive',
    suggestion:
      'Say what was done and said, and what you saw or heard that made you think this was the reason.',
    literalNear: DRAMA.concat(
      list('puddle puddles ice traffic crime murder crowds noise motion debate tug cube charades first'),
    ),
    // "Wanted to annoy Pupil B" is reported by mind-reading.
    // "Asked to get out of PE because of his asthma" is a request.
    literalAfter: list('want wants wanted try tries tried trying asked asks needed needs allowed pass'),
    followsObject: true,
  },
  {
    // A stirring spoon and a clock are wound and stirred too, so the person is part of the phrase.
    patterns: [
      '(winding|winds|wind|wound) {him} (up|all up)',
      '(winding|winds|wound) up {him}',
      '(winding|winds|wound) up {his} (friends|mates|sister|brother)',
      '(egging|egged|eggs) (|{him} )on',
      '(goading|goaded|goads|baiting|baited|baits|needling|provoking|provoked|provokes) {him}',
      '(targeting|targeted|targets) {him}',
      '(ganging|ganged|gangs) up on',
      '(stirring|stirred|stirs|stir) (things|trouble|everyone|everybody) up',
      '(stirring|stirred|stirs|stir) up (trouble|drama|the others)',
      '(shit stirring|shit stirrer|is a stirrer|such a stirrer)',
      '(taking|took|takes) it out on',
      '(taking|took|takes) (the piss|the mick|the mickey|the micky|liberties|advantage of {him})',
      '(sucking up|creeping) to {him}',
      '(round|around) {his} little finger',
    ],
    kind: 'motive',
    suggestion: 'Say what was said or done, to whom, and how many times.',
    literalNear: list('support intervention help questions extra phonics ball migraine sneeze seizure'),
    literalAfter: list('light lights noise smell flashing'),
    literalEarlier: list('thread string tape bandage plaster ring elastic wool template'),
  },
  // Not caring, not trying.
  {
    patterns: [
      '{showed} (no|zero|little|absolutely no|absolutely zero|very little|next to no) ' +
        '(interest|respect|remorse|effort|empathy|regard|consideration|manners|shame|guilt|gratitude|self control|motivation|ambition|discipline|common sense|sense of responsibility)',
      '(showed|shows|showing) (no|little|zero) concern',
      '(no|zero|little) (respect|regard|consideration) for',
      '(no|zero) (remorse|shame|manners|empathy) (|whatsoever|at all)',
      '({not}|without) (showing |show |feel |)(any|an ounce of|a shred of|a hint of|the slightest) ' +
        '(remorse|respect|regard|empathy|guilt|shame|consideration|gratitude|manners)',
      '(not an ounce of|not a shred of|a total lack of|a complete lack of|a lack of|lacks|lacking in|lack of) ' +
        '(remorse|respect|regard|empathy|guilt|shame|consideration|gratitude|manners|discipline|common sense|effort|interest)',
      "({cannot}|{not}) (care less|give a monkeys|give a monkey's|give a damn|give a toss|give a stuff|give a hoot|give two hoots|be bothered)",
      '{isnot} (|remotely |even |at all |in the least |the slightest bit |really |a bit )(sorry|bothered about|interested in)',
      '(without|not) a care in the world',
      'without a second thought',
      '(no|not much of a) (filter|boundaries|patience)',
      'remorse',
      '(not pulling|never pulls|not pulled) {his} weight',
      '({cannot}|{not}) be arsed',
      "(wouldn't|wouldnt|would not|won't|wont|will not|refused to|refuses to|refusing to|fails to|failed to|never) " +
        '(take|takes|accept|accepts) (any |)(responsibility|ownership|the blame|blame)',
      '(refused|refuses|refusing) point blank',
      'point blank (refused|refuses|refusing)',
    ],
    kind: 'loaded',
    suggestion: 'Say what the pupil was asked to do or say, and what they did or said in reply.',
    literalNear: [
      ...FOOD,
      ...list('side left arm eat surgery breathing inhaler spacer ipad tap pitch marked buying'),
      'payment',
      'rate',
      'rates',
      'loan',
      'medication',
      'needed',
      'required',
      'noise',
      'heat',
      'cold',
      'pain',
    ],
    literalAfter: list('machine camera tap we i word'),
    literalEarlier: list('macbeth character spelling poem scene'),
  },
  {
    patterns: [
      "({not}|never|{cannot}|don't seem to|doesn't seem to) (care|cares|be bothered|bother|bothers|back us up|support us|supports us)",
      '(never|rarely) (answers|answer|turn up|turns up|engage|engages|listen|listens|reply|replies|returns our calls)',
      '(makes|make|making|made) excuses (|for)',
      '(has|have|had) no control (over|of)',
      '(lets|let|letting) {him} (get away with|do what|do whatever|run riot|run wild|rule the roost|walk all over)',
      '{isnot} (bothered|interested|supportive|helpful)',
      '(blames|blame|blaming) (the school|us|me|everyone|everybody|everything|staff|the teacher)',
      '(no better|just as bad|as bad as|no help|no use)',
      '(a hopeless|a terrible|a bad|a useless|a poor) (parent|mother|father|mum|dad)',
    ],
    kind: 'character',
    suggestion: 'Say when you spoke or wrote to them, what you asked, and what they said or did.',
    onlyAfter: PARENTS,
    literalNear: list(
      'work birthday physio doctor nurse bladder bowels bowel arm arms leg legs times traffic contact limbs movements muscles hand hands tics bleeding bike',
    ),
  },
  {
    patterns: [
      '(in denial|bad parenting|poor parenting|lack of parenting|lax parenting)',
      '{very}(unprofessional|unprofessionally|incompetent|unhelpful|abrupt|offhand|off hand|curt|unapproachable)',
      '{very}(defensive|demanding|patronizing|over protective|overprotective|high maintenance|irrational|snooty|aloof|frosty|interfering|slapdash|sloppy|spineless|lackadaisical)',
      '(is|was|were|are) no (use|help) (at all|whatsoever|to anyone|to me)',
      '{very}(unsupportive|uninterested in|clueless|out of {his} depth)',
    ],
    kind: 'character',
    suggestion: 'Say what this person said or did, in their own words where you can.',
    literalBefore: list(
      'stop halt end thoughts thinking change midfielder player line wall role joe environment position throw throws ' +
        'shot shots stance half morning day weather number numbers noise',
    ),
    // A steep hill is demanding, and a mix can be sloppy.
    literalNear: list('goal pool lifeguard hearing loop signal picnic netball judo water'),
    literalAfter: list(
      'walk climb hike hill route run course unit text mix dough playdough paint playground path ground grass pi noise ' +
        'bell signal crutches swam bus goalkeeper',
    ),
  },
  // Compared with something insulting.
  {
    patterns: [
      'like (a|an|some|a complete|a total|a right|a bunch of|a pack of|a load of) ' +
        '(lunatic|lunatics|maniac|maniacs|fool|fools|madman|madwoman|savage|savages|psycho|animals|wild animals|big kid|martyr|headless chicken|headless chickens|bull in a china shop|bear with a sore head|stuck record|broken record)',
      'like (headless chickens|lunatics|maniacs|idiots|morons|fools|thugs|yobs|hooligans|savages|wild animals|spoilt children|spoilt brats)',
      '{acting} like (|a |an |the |some )(baby|babies|toddler|toddlers|animal|animals|clown|clowns|king|queen|princess|prince|monster|monsters|little kid|little kids|diva|child|two year old|three year old|teenager|gangster)',
      '(like|as if|as though|thinks|acting like) {he} (owned|owns|own|ran|runs|run|rules|ruled) the (place|school|playground|classroom)',
      "like butter (wouldn't|wouldnt|would not) melt",
    ],
    kind: 'character',
    suggestion:
      'Say what they were doing, such as "running between the tables", without comparing them to anything.',
    literalBefore: ['do', 'does'],
    literalAfter: PRETENDING,
    literalNear: DRAMA.concat(list('circus show story game workshop')),
  },
  {
    patterns: [
      'one of those (children|boys|girls|pupils|students|kids|parents|people|families|mums|dads) (who|that)',
      'the (kind|type|sort) of (child|boy|girl|pupil|student|kid|parent|person|family) (who|that)',
      '(that|this) (kind|type|sort) of (child|boy|girl|pupil|student|kid|parent|person|family)',
      '(chaotic|dysfunctional|rough|problem) (family|home|home life|household|parenting|lifestyle)',
      '(like father like son|like mother like daughter)',
      '(not the sharpest|away with the fairies|in a world of {his} own|in {his} element|in cahoots|thick as thieves|partners in crime)',
      '(needs|need|wants|wanted|had to have|has to have|have to have|got to have) the last word',
      '(as if|as though|like) {he} (was|were|is) (doing|above|better|the boss|royalty|in charge|special|somebody|untouchable)',
    ],
    kind: 'character',
    suggestion: 'Describe what this person did or said this time, and leave out what others like them do.',
    literalBefore: list('seat table group'),
    literalNear: list('spelling play instruction instructions sentence line'),
  },
  // What somebody "is".
  {
    patterns: [
      '(a|an|some|such|little|right|real|proper|complete|total|absolute|utter|another|nasty|silly|bloody|pair of|bunch of) ' +
        '(idiot|idiots|moron|morons|madam|madams|pest|pests|nuisance|diva|divas|coward|cowards|thug|thugs|yob|yobs|brat|brats|hooligan|hooligans|tearaway|show off|know it all|drama queen|troublemaker|trouble maker|toe rag|toerag|toerags|bad apple|bad egg|lost cause|control freak|smart alec|smart arse|jobsworth|sore loser|bad loser|chancer|numpty|muppet|plonker|prat|wally|weirdo|scrounger|nasty piece of work)',
      '(a real|a right) piece of work',
      '(is|was|be|being|been|are|were) (|quite |such |really )(a|a real|a right|a bit of a|a proper) handful',
      '(being|was|is|were) {a} (menace|nightmare to teach|terror|liability)',
      'being {a} pain',
      'acting (clever|smart|all clever)',
      '(being|acting) {very}(petulant|entitled|precious|needy|antisocial|anti social|lazy|nasty|difficult|annoying|irritating|unreasonable|impossible|idiotic)',
      '(being|was|were|is|are) {very}(silly|annoying|irritating|unreasonable|petulant|entitled|idiotic|needy)',
      "(mummy's|mummys) boy",
      "(daddy's|daddys) girl",
      "teacher's pet",
      'a law unto {himself}',
      '(his|her|their) own worst enemy',
      'too big for {his} (own |)boots',
      'ideas above {his} station',
      '(got|gets|getting) above {himself}',
      'full of (it|excuses|nonsense)',
      'cold and calculating',
    ],
    kind: 'character',
    suggestion: 'Describe the particular thing done or said on this occasion.',
    literalBefore: list('of control to attack'),
    literalAfter: list('jug bottle cup bag box tank bin bucket feet shoe shoes sock socks sink toilet nose'),
    literalNear: DRAMA,
  },
  {
    // "Had a pain in the neck after the forward roll."
    patterns: ['{a} pain in the (neck|backside|bum|arse)'],
    kind: 'character',
    suggestion: 'Describe the particular thing done or said on this occasion.',
    literalAfter: list('had has have having got felt with reported described feels there'),
  },
  {
    patterns: [
      '{very}(untrustworthy|deceitful|dishonest|insincere|shifty|evasive|callous|callously|heartless|thoughtless|thoughtlessly)',
      '{very}(inconsiderate|petulant|petulantly|brattish|gormless|feckless|work shy|workshy|big headed|bigheaded|stuck up)',
      '{very}(self centred|self centered|self absorbed|self obsessed|hypocritical|judgemental|overbearing|pushy|narky|snappy|chopsy)',
      '{very}(arsey|mardy|in a mard|huffy|moaning about|moaned about|moans about|ranting|ranted|hysterical|melodramatic|ignorant|useless)',
      '{very}(provocatively|menacingly|menacing|mockingly|begrudgingly|grudgingly|sulkily|recklessly|reckless|selfishly|lazily|stubbornly)',
      '{very}(ill mannered|bad mannered|bad tempered|short tempered|hot headed|foul mouthed|loud mouthed|loudmouth|vulgar|crass)',
      '(very|so|really|too|always|being|was|is|were) (clingy|careless|nosy|gullible|calculating|cunning|crafty|impossible today|impossible all day|impossible to teach|impossible to manage|impossible to work with|impossible to reason with)',
      '(was|were|been|being|is|are|gets|got|went|absolutely|totally|completely|going) (wild|feral|out of control|off the rails|unmanageable|uncontrollable)',
      '(incapable of|cannot be trusted|not to be trusted|{cannot} be told anything|{cannot} be told what to do|{cannot} be trusted|never to be trusted)',
      '(old enough to|should|ought to) know better',
    ],
    kind: 'character',
    suggestion: 'Describe what was said or done this time, and let the reader judge.',
    literalBefore: list('garlic flowers animals birds goose strawberries grass weight driving driver'),
    // What the body cannot do is not a judgement: "incapable of holding a pencil".
    literalNear: list(
      'weight swallowing standing walking speech holding gripping writing eating chewing moving lifting judge allergy ' +
        'stairs pain laughter laughing skis slope hill puppet',
    ),
    literalAfter: list(
      'feel feels felt feeling himself herself themselves arm leg hand foot scissors laptop ipad computer pen pencil ' +
        'glue printer hair clothes puppet asthma sugar sugars diabetes eczema epilepsy bleeding nosebleed ' +
        'laughter crying shaking',
    ),
    literalEarlier: [...MOVING_THINGS, 'footing', 'balance', 'skidded', 'slipped'],
  },
  // Moods, tempers and rows.
  {
    patterns: [
      'in ({a}|a foul|a terrible|a bad|a stinking|a vile|an awful|another of {his}|one of {his}) (|bad |foul )(temper|tempers|strop|strops|huff|sulk|sulks|mard|grump|paddy)',
      'in {a} (foul|terrible|stinking|vile|awful|funny|right old|strange) mood',
      '(got|had|has|having|get) (the|the right|a right) (hump|strop|sulk|cob|nark|mard)',
      '(got|had|has) a (cob|strop|sulk|monk) on',
      '(having|had|has|having|threw|throwing|throws|throw|pulled|pulling) (a|an|a right|a proper|a massive|a huge|a little|another|one of {his}) (paddy|mard|mardy|strop|strops|fit of temper|hissy|wobbly|wobbler|sulk)',
      '(threw|throwing|throws) a fit',
      '(having|had|has) a (pop|dig|go|right go|proper go) at {him}',
      '(|very |quite |really |a bit )short with {him}',
      '(|far |much )too (soft|lenient) (on|with)',
      '(contempt|disdain|scorn)',
      '(embarrassed|embarrassing) {himself}',
      '(having|had|has) a (moan|whinge|rant) (at|about)',
      '(blew up|exploded|flipped|went off) at {him}',
      '(went|going|gone|goes) (|absolutely |completely |totally |proper )(bananas|bonkers|loopy|psycho|ape|postal|off his head|off her head|spare|mental|crazy)',
      '(bit|bites|biting) (my|his|her|their) head off',
      'jumped down my throat',
      '(shouting|shouted) (the odds|{his} mouth off)',
      '(running|ran|runs) {his} mouth',
      '(gobbing off|gobbed off|effing and blinding|effing and jeffing)',
      '(pratting|larking|arsing|faffing|dossing|farting) (|about|around)',
      '(skiving|lurking|skulking|gloating|gloated|bragging|bragged|boasting|boasted|pestering|pestered|badgering|badgered|hassling|hassled)',
      'playing silly (beggars|buggers|games)',
      '(antics|shenanigans|theatrics|histrionics|hysterics|tomfoolery|mayhem|havoc|carnage)',
      '(has|have|had|got) a (|very )short fuse',
      'the red mist',
      '(made|makes|making|kicked up|kicking up) ({a}|a big|a huge) (song and dance|scene|stink|spectacle|drama|meal of|fuss about|fuss over|fuss because)',
      '(made|makes|making) (a mountain|mountains) out of',
      '(blew|blown|blows|blowing) (it|this|things|everything) (|up )(|all )out of (|all )proportion',
      '(making|made|makes) (a show|a fool|an exhibition|a spectacle) of {himself}',
      '(causing|caused|causes|cause|creating|created|creates) (|absolute |complete |total |utter |even more |more )(mayhem|chaos|havoc|carnage|aggro|drama|a scene|ructions|hassle|bother|a nuisance|a stink)',
      '(wreaking|wreaked) (|absolute )havoc',
      '(running|ran|runs) (riot|amok|rings around {him}|rings round {him})',
      '(giving|gave|gives) it (large|the big one|the big i am|all that|the big un)',
      '(giving|gave|gives) ({him} |)(grief|aggro|sass|hassle|jip|gyp|the run around|the runaround|a hard time|the silent treatment|a mouthful about|a mouthful when|a mouthful and|sarcasm)',
      '(slagging|slagged|slags) ({him} |)off',
      '(bad mouthing|badmouthing|bad mouthed|badmouthed)',
      "(ruined|ruining|ruins|spoiled|spoilt|spoiling|spoils|wrecked|wrecking|sabotaged|sabotaging) (the|the whole|the entire|our|everyone's|everybody's) (lesson|trip|game|assembly|party|day|afternoon|morning|activity|match|session|fun)",
      '(ruined|ruining|ruins|spoiled|spoilt|spoiling|spoils) it for',
    ],
    kind: 'loaded',
    suggestion: 'List what was seen and heard, what set it off if you saw that, and how long it lasted.',
    literalBefore: list('chart book card health maths arithmetic counselling support'),
    // Pestered for photos by a stranger is something to record as it is.
    literalNear: list(
      'box shoebox film drama paint camel bridge tap puppets change nativity chocolate ' +
        'gingerbread stranger strangers man men older adult photos pictures money online wasps',
    ),
    // So is a man who was lurking by the fence.
    literalAfter: [
      ...WEATHER,
      ...list(
        'puppy dog swan horse man men stranger strangers woman adult adults person someone people youths pipe roadworks ' +
          'tree bus alarm cut word',
      ),
    ],
    literalEarlier: WEATHER,
  },
  {
    patterns: ['(went|going|goes) into one'],
    kind: 'loaded',
    suggestion: 'List what was seen and heard, what set it off if you saw that, and how long it lasted.',
    // "Went into one of the cubicles".
    literalBefore: list('of to classroom room cubicle group'),
  },
  {
    patterns: [
      '(swanning|swanned|strutting|strutted|prancing|pranced|swaggering|swaggered|waltzed|sauntered) (about|around|off|in|out|past|up|over|down|into|through)',
    ],
    kind: 'loaded',
    suggestion: 'Say how they moved, such as "walked slowly to the door", and anything they said or did.',
    literalNear: DRAMA.concat(list('stage hall ballroom dance warm')),
    literalAfter: ['swan', 'horse', 'pony'],
  },
  {
    // The word on its own, so that any description of the excuse is covered.
    patterns: [
      '({a}|the usual|another|the same old|his|her|their) (excuse|excuses)',
      '(excuse|excuses|sob story|sob stories)',
    ],
    kind: 'loaded',
    suggestion: 'Write down the reason the pupil gave, in their own words.',
    literalBefore: list('me note slip letter him her them us from my the you pupil absence'),
    literalAfter: list('please pathetic'),
  },
  {
    patterns: [
      '(a likely story|some cock and bull story|a cock and bull story|{a} sob story)',
      '(fibbing|fibbed|fibs|telling tales|telling porkies|lied through|lying through)',
      '(economical with the truth|spun me a line|spinning me a line|pulled a fast one|pulling a fast one)',
      '(talking|talks|talked|spouting) (|absolute |complete |utter )(rubbish|nonsense|rot)',
    ],
    kind: 'motive',
    suggestion: 'Write down what the pupil said, and what you saw or heard that did not match it.',
  },
  // Verdicts.
  {
    patterns: [
      '(got|gets|get) what ({he} deserved|{he} deserves|was coming|was coming to {him})',
      '(deserved|deserves) (it|everything {he} got|all {he} got|what {he} got)',
      '(had|has) it coming',
      '(brought|brings|bringing) (it|this) (|all )on {himself}',
      '(only|nobody but) {himself} to blame',
      '(serves|served) {him} right',
      '(is|was|are|were|entirely|all|completely) {his} own (fault|doing)',
      'typical (of {him}|pupil a|pupil b|pupil c|child a|child b|teenager|teenage behaviour|attitude)',
      '(up to|back to) {his} (old|usual) (tricks|ways|nonsense)',
      '(his|her|their|the) usual (|silly |rude |charming |nasty )(antics|tricks|nonsense|rubbish|attitude|silliness|cheek)',
      '(his|her|their|these|such|silly|this) (antics|nonsense|silliness|shenanigans)',
      'at it again',
      'the same (|old )(excuse|excuses|nonsense|rubbish) (|every time|every day|every lesson|as always|again)',
      // "The twins gave the same story" compares two accounts.
      'the same old story',
      'the same (|old )story (every time|every day|every lesson|as always|again)',
      'always the same (two|few|boys|girls|pupils|group|ones|old)',
      '(a|an|some|another|the usual) (|very |really |pretty )(feeble|lame|poor|silly|rubbish|flimsy|ridiculous|weak|pitiful|stupid) (excuse|apology|attempt at an apology)',
      '(a|an) (fake|half hearted|half arsed|grudging|insincere|token|so called|sham|mumbled half) (excuse|apology)',
      '(fake|false) (tears|crying)',
      'turned on the tears',
      '(predictably|unsurprisingly|inevitably|true to form|par for the course|same old same old|no change there)',
      '{very}(outrageous|outrageously|despicable|atrocious|deplorable|abysmal|intolerable|inexcusable|uncalled for|unjustified|shameful|shamelessly|laughable)',
      '(a disgrace|a farce|an absolute joke|a complete joke)',
      'disgusting (language|comment|comments|words|attitude|way|thing|manner)',
      '(being|acting) (weird|creepy)',
      '(surprise surprise|needless to say|hardly surprising|what a surprise|no surprise there)',
      '(poor|terrible|awful|disgusting|appalling|shocking|bad) (attitude|manners)',
      '(sheer|pure) (spite|malice|laziness|cheek|nastiness|badness|bloody mindedness)',
    ],
    kind: 'loaded',
    suggestion: 'Say what happened on this occasion. If it has happened before, give the dates.',
    literalBefore: list('word words rhyme rhymes poem poems verse note'),
    literalNear: list('medal award certificate prize exam play prop costume'),
    literalAfter: list('feels felt feel pain noise heat cold smell light'),
    literalEarlier: list('award medal certificate prize exam'),
  },
  // Sizing somebody up.
  {
    patterns: [
      '(a|an|such a|a right|a real|a proper|a complete|a total|a born|a little|a proper little|a right little|a terrible|a real little) ' +
        '(moaner|whinger|whiner|fibber|gossip|busybody|drama llama|crybaby|cry baby|wrong un|chancer|sneak|time waster)',
      '(a bit of an|an|a right|a proper) (odd one|oddball|odd bod|so and so)',
      '(a|a little|a right|a right little|a proper|a cheeky) so and so',
      '(loves|likes|enjoys) (a moan|a drama|stirring|stirring it|the sound of {his} own voice)',
      '(stirring|stirs|stirred) the pot between',
      '(a waste|waste|a complete waste|a total waste) of (space|oxygen)',
      '(an absolute|a complete|a total|an utter|a living) (nightmare|shambles)',
      '{very}(overprotective|over protective|naive|gullible|soft hearted)',
      'not the (brightest|sharpest)',
      '(babies|babied|mollycoddles|mollycoddled|mollycoddling) {him}',
      '(lets|let|letting) {him} (walk all over|run rings round) (|{him}|everyone)',
      'walks all over {him}',
      '(a|a terrible|a horrible|an awful|a dreadful|a poor) influence',
      'as bad as each other',
      'too soft (for|on|with)',
      'guilty as sin',
    ],
    kind: 'character',
    suggestion: 'Describe what was said or done this time, and leave the reader to judge.',
    literalBefore: list('column eye susan bones river preview peek'),
    literalNear: ['set'],
  },
  {
    patterns: [
      '(laying|laid|lays) it on (thick|a bit)',
      '(all an act|putting on an act|put on an act|acting the innocent|playing the innocent|acting innocent)',
      '(in|into) (a huff|a massive huff|a massive strop|a right strop|a right mood|a sulk)',
      '(feeling|felt|feels) sorry for {himself}',
      "({not}|didn't|didnt) (give two hoots|mean a word of it|give a hoot)",
      '({isnot}) (the slightest bit|the least bit|remotely|in the least|at all|in the slightest) (interested|bothered|sorry|concerned)',
      '(perfectly|quite|more than|fully) capable of (doing it|it|the work|behaving|better|doing the work|sitting)',
      '(clearly|obviously|only|just) after (money|a reaction|attention|sympathy)',
      'a (handy|convenient) excuse',
      '(making|makes|made) (excuses|up excuses)',
      '(covering|covered) for (each other|one another|{him})',
      'for no (good|apparent|obvious) reason',
      "(it's|its|it is) always the same (with|when)",
      'trying to get out of (it|cross country|swimming|games|assembly|the run|the walk|maths|pe|work|lessons|class|the lesson|the work|doing|going)',
    ],
    kind: 'motive',
    suggestion: 'Say what was said or done, so that the reader can see why you thought so.',
    literalNear: list('duty relay register scribe independently unaided show assembly talent concert stage'),
    literalAfter: list(
      'lsa ta cover supervisor teacher prefect asked needed collapsed fainted bled nosebleed',
    ),
  },
  {
    // "Left at 3:15 as usual" is a routine.
    patterns: [
      'as usual',
      'as per usual',
      'as ever',
      'as always',
      'yet again',
      'once again',
      '(here|there) we go again',
    ],
    kind: 'loaded',
    suggestion: 'Say what happened this time. If it has happened before, give the dates.',
    needsCompany: true,
  },
];
