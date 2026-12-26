/**
 * Wording about suicide, self-harm and abuse, which the other rules must not ask anybody to change: "Pupil A
 * wanted to take an overdose", "Dad deliberately burned him". It is left alone wherever it stands, also when
 * nothing shows that somebody was told it. This finds wording. It does not detect risk, and says nothing about it.
 */
import type { Document, Sentence } from '../text/document.js';
import { isRelative, setOf, subjectOf } from './people.js';
import { isPronoun, sentencesWithInitials } from './subjects.js';

const SELVES = '(?:himself|herself|themselves|themself|hisself|myself)';
const OWN = '(?:his|her|their|my)';
/** Each is matched from the start of a word, over a few words, so that long text stays cheap. */
const SELF_HARM = new RegExp(
  '^(?:' +
    [
      'suicid\\w*|self harm\\w*|overdos\\w*|unalive',
      `(?:kill|hurt|harm|cut|burn|hang|hat|scratch|drown|starv|stab|chok|strangl)\\w* ${SELVES}`,
      'hung himself|hung herself',
      // An injury to oneself: "cut her arm", "deliberate cuts on her forearm", "banged his head".
      `(?:cut|cuts|cutting|scratched|scratches|scratching|burned|burnt|burns|marks|scars) (?:on |to |across |along |up )?${OWN} (?:left |right |own |inner |upper )?(?:arms?|forearms?|wrists?|legs?|thighs?)`,
      `(?:bang|hit|smash)\\w* ${OWN} (?:own )?head`,
      '(?:took|takes|taken|taking|swallow\\w*|drank) (?!(?:his|her|their) (?:own |morning )?(?:tablets|pills))(?:\\S+ ){0,4}(?:tablets|paracetamol|pills|ibuprofen|bleach)',
      '(?:want|wants|wanted|wanting|wishes|wished|hoping|planning|desperate|going|like|about) (?:to )?(?:die|dying|be dead|end it|end it all|ending it|ending it all)',
      `(?:end|ends|ending|ended|take|takes|taking|took) (?:it all|${OWN} (?:own )?life)`,
      '(?:jump|jumps|jumping|jumped|step|stepping|walk|walking) (?:off (?:a|the) (?:bridge|roof|building|balcony|cliff)|in front of|out in front of|under a)',
      '(?:not |never |to not |t )?(?:want|wanted|wants) to (?:not )?(?:be here any|be alive|be here at all|wake up|live|exist|disappear)',
      '(?:better off|happier) (?:dead|without)|(?:it|everything) (?:all )?to (?:stop|end|be over)',
      // What a child thinks of itself.
      "(?:feels|felt|feeling|thinks|thought|believes|says|said) (?:like |that |as if |so |really |completely )?(?:he |she |they |he is |she is |they are |he was |she was |hes |shes |he's |she's )?(?:a |an |just a |just )?(?:useless|worthless|hopeless|pathetic|a waste|waste of space|failure|burden|deserve[sd]? (?:it|this|to die)|ugly|disgusting|unloved|unwanted)",
      `(?:hates|hated|hating|hate) ${OWN} (?:body|life|self|looks)`,
      '(?:plan|plans|planned|planning|want|wants|wanted|going) to run away',
    ].join('|') +
    ')\\b',
);
const ABUSE = new RegExp(
  '^(?:' +
    [
      'rape[sd]?|raping|grooming|groomed|molest\\w*|sexual\\w*|assaulted|fgm|exploit(?:ed|ing|ation)',
      '(?:domestic|physical|emotional) (?:abuse|violence)|(?:is|was|been|being) abused',
      `(?:touch|grab|grop|rubb?)\\w* ${OWN} (?:breasts?|chest|bottom|bum|genitals|private|privates|penis|vagina|crotch|groin|thigh)`,
      '(?:wants?|wanted|asked|told) (?:him|her|them) to (?:meet|send|get in|go to his|keep it)|pressur\\w* (?:him|her|them)',
      '(?:scared|frightened|afraid|terrified) of (?:him|her|them)',
      'touched (?:him|her|them) (?:inappropriately|sexually|there)',
    ].join('|') +
    ')\\b',
);
/** Next to one of the family, these are about home: "dad hit him", "scared of her stepdad". */
const AT_HOME = setOf(
  'hit hits hitting hurt hurts hurting punched punches kicked kicks smacked smacks slapped slaps beat beats beaten ' +
    'burned burnt burns bruise bruises bruised belt choked strangled locked locks touched touches abused abuse ' +
    'abusive violent violence drunk scared frightened afraid terrified threatened threatens',
);
/** Not wanting to go home: "didn't want to go home", "terrified of going home". */
const DREAD = setOf("scared frightened afraid terrified worried not didn't didnt doesn't doesnt never");
const HOME = /^(?:to )?(?:(?:go|going|goes|be|being|get|getting) (?:back )?home|the holidays)\b/;
/** Straight dealings with staff: "Dad was abusive to me at the gate". */
const TO_STAFF =
  /^\S+ (?:\S+ )?(?:to|at|towards|toward|with) (?:me|us|staff|the (?:ta|receptionist|teacher|office|head|staff))\b/;
/** "Dad did it on purpose": what one of the family meant is not for the writer to have seen. */
const MEANT = setOf('purpose deliberately intentionally purposely');
const SPEAKING_AS = setOf('i we me my us our staff');

/** How many words to read from where a phrase starts, and how far its context reaches. */
const PHRASE = 9;
const NEAR = 8;
const CONTEXT = 20;

/** Phrases that say somebody was hurt, or may hurt themselves, as places in the sentence. */
function harmIn(sentence: Sentence): number[] {
  const places: number[] = [];
  let family = -Infinity;
  let act = -Infinity;
  let dread = -Infinity;
  const isAboutHome =
    subjectOf(sentence)?.kind === 'relative' && !sentence.some(({ norm }) => SPEAKING_AS.has(norm));
  for (const [at, { norm: word }] of sentence.entries()) {
    const phrase = sentence
      .slice(at, at + PHRASE)
      .map(({ norm }) => norm)
      .join(' ');
    if (isRelative(word)) family = at;
    if (AT_HOME.has(word) && !TO_STAFF.test(phrase) && !/^kick\w* off/.test(phrase)) act = at;
    if (DREAD.has(word)) dread = at;
    const isAtHome = (family === at || act === at) && Math.abs(family - act) <= NEAR;
    const isDread = at - dread <= NEAR && HOME.test(phrase);
    if (
      isAtHome ||
      isDread ||
      SELF_HARM.test(phrase) ||
      ABUSE.test(phrase) ||
      (isAboutHome && MEANT.has(word))
    )
      places.push(at);
  }
  return places;
}

/** What people say to wave such a thing away. That is the writer's opinion, and it stays reported. */
const DISMISSING =
  /attention|reaction|sympathy|drama|manipulat|lying|lied|lies|faking|making it up|putting it on|excuse|silly|childish|over nothing|overreact|tantrum|strop|trouble|rude|defian|naughty|lazy|stupid|selfish/;

/** Whether wording that a rule reported only waves the harm away: "cut herself for attention". */
export function isDismissing(words: string): boolean {
  return DISMISSING.test(words.toLowerCase());
}

export interface Harm {
  readonly start: number;
  readonly end: number;
}

/**
 * The words around each such phrase, and the next sentence if it carries on: "He has been self-harming. It was
 * deliberate." In order, and never overlapping.
 */
export function harmSpans(document: Document): Harm[] {
  const spans: Harm[] = [];
  const add = (sentence: Sentence, from: number, to: number): void => {
    const start = sentence[Math.max(0, from)]?.start ?? 0;
    const end = sentence[Math.min(sentence.length - 1, to)]?.end ?? 0;
    const last = spans.at(-1);
    if (last !== undefined && start <= last.end)
      spans[spans.length - 1] = { start: last.start, end: Math.max(last.end, end) };
    else spans.push({ start, end });
  };
  let isCarried = false;
  for (const sentence of sentencesWithInitials(document)) {
    const [first] = sentence;
    if (isCarried && first !== undefined && (isPronoun(first) || /^(?:it|this|these)$/.test(first.norm)))
      add(sentence, 0, CONTEXT);
    const places = harmIn(sentence);
    for (const at of places) add(sentence, at - CONTEXT, at + CONTEXT);
    isCarried = places.length > 0;
  }
  return spans;
}
