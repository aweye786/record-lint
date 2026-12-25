/**
 * Invented write-ups in the way school staff write them, labelled by hand for
 * mind-reading, absolute-language and vague-time. One person wrote and labelled
 * all of them, so they show what changed and not how the rules do on real records.
 *
 * Labels are written into the text:
 *
 *   [m|He wanted]   mind-reading must flag these words
 *   [a|always]      absolute-language must flag these words
 *   [M|upset]       a known miss: it should be flagged, and is not
 *   [xm|he was sad] a known wrong flag by mind-reading ([xa|...] by absolute-language)
 *   [v] at the start: there is no time in the record, so vague-time must flag it
 *   [V] at the start: the same, but a known miss
 *
 * Anything else that is flagged is a failure. If a known miss or wrong flag gets
 * fixed, the test fails too, so that the label is brought up to date.
 */
import { describe, expect, it } from 'vitest';

import { lint } from '../src/lint.js';
import { AT } from './helpers.js';

/** Whole write-ups. */
const RECORDS = [
  'Child A came in from playtime crying. [m|He was upset] because Child B had taken the ball.',
  'At 10.40 on the playground Child B pushed Child A in the back. Child A fell and grazed their left knee. Child A was crying. I took them to first aid.',
  'Twenty past nine - Student 1 walked out of maths without permission. I followed and asked him to come back. He said he was angry with Student 2 and wanted to go home.',
  "Half ten, corridor outside Room 6. JS pushed the door into KL's arm. JS said it was an accident. KL appeared upset.",
  '9.15ish. Y4 pupil threw a pencil across the table. I asked him to pick it up and he shook his head.',
  'Just after lunch Child C refused to come in off the field. [m|She wanted] to carry on playing. I gave her a 2 min warning.',
  'P3 - Student 4 put his head on the desk. When I asked what was wrong he told me he felt sick.',
  '5th lesson. Pupil B [a|never] brings a pen. I lent him one and he threw it at the bin.',
  'During golden time Child A snatched the lego from Child D. Child D cried for about two minutes.',
  '[v]Student 1 swore at me and left the room. [m|He knew] what he was doing.',
  'At twenty five to three Pupil A left the hall. She told the TA that Pupil B had called her a name and that she was really upset about it.',
  'Lunch duty. Two boys fighting by the bins. I separated them. Boy in Y6 had a cut lip. Sent to first aid at 12.50.',
  'Child A was kicking off because [m|he didnt want] to do his writing. This was in the first lesson.',
  'At 11:05 I asked Child A what he wanted and he pointed at the door.',
  'At 11:20 I asked Pupil C why she was upset. She did not answer.',
  '2.10pm. Pupil A knew the answer to question 3 but Pupil B shouted it out first. Pupil A threw his whiteboard pen on the floor.',
  'Period 4. Student 2 was on her phone. I asked for it and she put it in her bag. I asked again and she handed it over. She rolled her eyes.',
  'At about ten past two J.S. ran out of class. [m|J.S. was angry] about the seating plan.',
  'Break time - K. hit L. with a skipping rope. L. had a red mark on her arm. K. said sorry.',
  '1.45 Child A hid under the table. I think he was scared of the noise from the hall.',
  'Child A lay on the floor in the corridor at hometime. [m|He was trying to get attention] from the older ones.',
  'At playtime two Y3 girls were sat cross-legged by the fence. They were cross-legged when Child F jumped over them and caught one on the head.',
  "Mum rang at 3.40. She was worried about Child A's reading book. I said I would check his tray.",
  'Mrs K came to help at 1.15pm and she wanted Child A to sit with her. Child A went to the carpet and sat down.',
  'Dad came to the office at 8.50. He was angry about the letter sent home. I asked him to wait for the head.',
  'I sat with Pupil A and was worried about the bump on his head so I called first aid at 12:20.',
  'I spoke to Pupil A and felt that a break would help. We walked to the library at 10:05.',
  'Period 2: Student 1 thought about it for a minute and then handed me the lighter.',
  'At 2pm the mother of the boy was upset and asked to see the class teacher.',
  'Child A wanted to know why he had lost his golden time. I showed him the chart.',
  'P5. Student 3 was asked to move seats. [m|She got really annoyed] and kicked the chair over.',
  '9:40 Child B ripped up his work. [m|He was frustrated] as he could not do the sum.',
  'Child B ripped up his work at 9:40. He was red in the face and breathing fast.',
  'At 1330 Pupil A threw a chair [m|out of frustration]. No one was hurt.',
  'After break Child A was tapping his ruler. He was constantly tapping it through the input and I asked him to stop three times.',
  'At 11.15 every time I asked Child A to sit down he shook his head and said "no".',
  'Lesson 3. Student 5 is [a|constantly] late to my lessons. Today he came in at 11.25.',
  'I reminded Child A to always walk in the corridor. This was at 10.55 on the way back from play.',
  'Agreed with mum at 3.20 that Child A must never be left alone with Child B.',
  'At afternoon registration Pupil D would not take his coat off. The coat has a rip in the sleeve.',
  'The register shows they have never been late. Today they arrived at 9.20.',
  'Pupil A ran to the back gate, which is always locked, at 12.35. I walked behind him.',
  'He was never out of my sight. We got back to class at 2.05.',
  'Pupil A never actually hit Pupil B. He swung his bag at 3.10 and missed.',
  'Student 1 does this [a|every single lesson]. P1 today he threw a rubber at Student 2.',
  '[a|Everytime] he is told no he screams. Today at 9.50 he screamed for about 4 minutes.',
  'Student 2 talks [a|all the time]. In P2 I moved her to the front.',
  '[v]Earlier on Child A bit Child B on the arm. There were teeth marks. I put a cold compress on it.',
  '[v]Child A kicked the door. I asked him to stop and he stopped.',
  'Yesterday two students were pushing in the lunch line... I sent them to the back. One of them swore.',
  '[v]Student 4 scored 2.15 metres in the long jump and then pushed Student 5 into the sand.',
  '[v]The boys had been arguing for five to ten minutes. I told them to stop. Student 1 pushed Student 2.',
  '[v]Pupil B called Pupil A "fat". Pupil A cried. I spoke to both of them at some point after.',
  '[v]12/03 - Child C scratched Child A on the cheek. Mark seen by me and Miss P.',
  'In maths Child A tore a page out of his book. I asked why and he shrugged.',
  'During guided reading Child E threw the book at Child B. It hit her on the shoulder.',
  'Start of Y9 science lesson. Student 1 lit a piece of paper with the bunsen. I turned the gas off.',
  "Snack time: Child B took Child A's apple. Child A shouted and cried. I gave Child A another one.",
  'At story time Child D kept getting up. I moved her next to me.',
  "Wet play. Child A drew on Child B's arm in felt tip. Child B said she didn't like it.",
  'Breakfast club - Child A tipped his cereal on the floor. He helped me to clear it up.',
  'At pick up Child C told his nan that he was scared of Child A.',
  'Around 9 Child A came in without shoes on. He said his mum was asleep.',
  'At nine Child A arrived with a bruise on his cheek. He said that he fell off his bike.',
  'Time: 1015 Location: Y5 corridor. Pupil A pushed Pupil B into the pegs.',
  '0945 Student 7 left the exam hall. He looked pale and said he felt sick.',
  'Quarter to twelve. Child A hit himself on the head with a book. He tried to hurt himself twice more and I moved the books away.',
  '2.40pm Student 1 told me Student 2 hit him because Student 2 was jealous of his trainers.',
  '1:55 Child A said Child B pushed him and he was scared and wanted his mum.',
  'Lunch. Child A said that when he got to the table Child B had taken his seat, and that he was angry.',
  'At 10.25 Child A was visibly upset, with tears on his face and his hands shaking.',
  'At 10.25 Child A looked as if he was angry. His fists were clenched.',
  'P6 [m|Student 3 was fuming]. [m|He wanted] to fight Student 1 and two staff stood between them.',
  'At 1.05 the other [m|boy was jealous] and pushed him off the bench.',
  '12.40pm A Y5 [m|girl was scared] of the wasp and ran into Child A, who fell.',
  'Half past one [m|Child A, who was annoyed], kicked the bin.',
  'At 2.20 I told Pupil A to put the scissors down and [m|he got angry].',
  'At 11.50 Miss T asked him to line up. [m|He was angry] and pulled a coat off the peg.',
  '9.05 I said no and [m|she got upset]. She lay on the carpet for 10 mins.',
  'Child B took his turn which [m|made Child A angry]. Child A then tipped the board over (2.15pm).',
  'P2 - Losing the game [m|made him really upset] and he left the pitch.',
  'At 10.10 [m|Child A was getting angry] so I moved the others to the book corner.',
  'At 1.20 [m|Student 1 had become really frustrated] and tore the worksheet.',
  '11am [m|Pupil B was not happy] about the seating plan and moved his table back.',
  "At 11am [m|Pupil B couldn't be bothered] to do any work. He wrote the date only.",
  'Last lesson. [m|Student 6 knew] it was wrong to film Student 7 but did it anyway.',
  "3rd period. Student 1 and Student 2 were passing notes. [m|They thought] I hadn't seen.",
  'At 14:20 HT came to the room. HT was worried about the noise. Student 1 left with HT.',
  '12.15 MDSA was upset as Child A had spat on her shoe. She told me at 1.10.',
  'Lunchtime. Child A was sent in by the dinner lady. She was angry that he had thrown peas.',
  "2pm Child A wasn't angry or upset, he was laughing. Child B was laughing as well.",
  'P1. TA offered him a time out if he wanted one. He shook his head.',
  'At 9.20 Child A pushed the tray off the table. Its not clear whether he was angry or if it was an accident.',
  "Child A's behaviour is [a|always] worse after lunch. Today he threw two pencils and a glue stick.",
  'At 11:30 I explained to Child A that if he feels angry he can use his card.',
  '10.20 In the playground Child A said "I hate you" to Child B. Child B walked away. No one else was near.',
  '1st period cover lesson. Student 1 and 2 swapped names. [m|They were trying to annoy] me.',
  'At lunch Child G was alone on the bench. I asked her if she wanted to join the skipping game. She nodded.',
  'At 10 to 11 Child A bumped his head on the climbing frame. Cold compress applied. Slip sent home.',
  'P4 Student 8 threw a chair at the wall. Hes [a|always] doing this. [m|Hes angry] about his move to set 3.',
  "Lunchtime, KS1 playground. Child H tripped over Child J's foot. [m|Child H thought] Child J did it to be mean.",
  'Ten to one. I was on the field gate. Student 12 climbed the fence and I radioed SLT.',
  'Child B wouldnt share the ipad with Child C at choosing time. Child C hit the table and shouted.',
  'Mrs P said Child A had been anxious all morning. He sat with me from 11 till 11.30.',
  'Student 9 is on report. Lesson 2 he got up 6 times. He told me he hates the seating plan.',
  'P2. Student 3 and Student 4 were arguing about a pencil case. Student 4 was crying and said he felt left out.',
  'Child D is normally calm. Today at 1.40 she tipped her chair over and lay under the table with her hands on her ears.',
  '8.45 Child C arrived with dad. Dad said he hadnt slept and was worried about his test.',
  'After assembly Child A hugged me and said he missed his nan. He was quiet for the rest of the morning.',
  '[v]Two Y8 [m|boys were annoyed] with each other over a game. One of them pushed the other into the lockers.',
  '[v]Student 2 left the classroom without permission later on. I emailed his form tutor.',
  '[v]Child F was found in the toilets with the taps running. Floor was flooded. Caretaker called.',
  '[v]Child A and Child B had a disagreement about who was first in the line. I moved Child B to the back.',
  "At 9.30am Child K spilt paint on L's jumper. [m|L was upset] so I found a clean one.",
  'In PE Child A was hit in the face by the ball. He held his nose and it bled for 5 min.',
  '2.25 Student 1 laughed when Student 2 fell. [m|He thinks] it is funny when people get hurt.',
  '11.30 He had a meltdown in the hall. He was under the bench for 20 mins with his hood up.',
  'At 12.10 Child A pushed in the queue. [m|He gets really angry] if he is not first.',
  'Period 6 [m|Student 5 hated] being moved and tore up the seating plan.',
  'At 10:50 Child A [M|was desperate] to be picked and when he wasnt he kicked the cones over.',
  '1.15pm TA took Child A to the calm corner. She felt he needed some time away from the others.',
  'Breaktime. Child A had upset Child B by calling her names. Child B told me and I spoke to both.',
  'Last period, Student 11 was angry looking and had his fists up.',
  '3.15 Child A never got his coat so I went back in for it. Nan was waiting at the gate.',
  'He [a|never] does as he is asked. 10.15 asked to tidy up, he walked off.',
  "At 1.30 she threw her maths book in the bin. She [a|always] kicks off in maths and [m|doesn't care] who she upsets.",
  'Student 6 has [a|constantly] been on his phone this term. P4 today I took it to the office.',
  'Child A was talking all the time I was reading the story at 2.45 and I moved him to sit by me.',
  'At 2.45 Child A looked at me and then drew on the wall. I have never seen him do this before.',
  'Each time I walked past at lunch, Student 2 stopped talking and hid something under the bench.',
  'Child A has an inhaler which must always be with him. At 11.05 it was not in his bag.',
  'Child A [a|always] has to be first. 12.05 he pushed Child B off the step.',
  'The toilets by the Y7 block are always wet. Student 4 slipped there at 1.35 and hurt his wrist.',
  'At 1.50 I heard shouting. Student 1 was stood over Student 2, who was on the floor. Student 2 said he was scared of him.',
  'Quarter past ten. Child B bit Child A as [m|he wanted] the red bike. No skin broken.',
  '9.55 Child A was sick on the carpet. He felt hot. I rang mum and she was worried so came straight away.',
  'Student 4 refused to give me his name at 13:15. He said "you dont know me". I radioed for help.',
  'P3: Student 2 told Student 3 that he was fed up of him. Student 3 pushed his desk.',
  "At home time Child A's dad was cross that no one had rung him about the bump.",
  '[m|Child E was sad] at 9.10 because his fish had died. We drew a picture of it.',
  'Child M came back from the toilet with wet sleeves at about 10.20. He said he had been washing his hands. [m|He was embarrassed] so I got him a spare jumper.',
  "During lunch I saw Child A take a biscuit from Child B's lunchbox. Child B noticed and shouted at him. I gave the biscuit back and spoke to them both.",
  "Student 14 arrived 10 mins into P2 and slammed the door against the wall. I asked her to go out and come in again. She swore under her breath and [m|didn't want] to sit in her place.",
  'Student 21 vaping in the toilets by the drama block, seen by Mr L at 11.40. Bag searched by two staff. One vape and a lighter taken.',
  '[v]Child A was very rude to the supply teacher today and [m|knew] he was being rude. He was sent to me with his work.',
  '[v]I was covering for a colleague when Student 3 and Student 8 began shoving each other. I stood between them. Student 8 fell backwards onto a chair.',
  '2:35pm. Reception class. Child T bit Child W on the finger over a toy train. [m|T was cross] that W had the red one. Skin not broken.',
  'Child A had a wobble this morning coming in. Mum was in tears at the gate. By 9.15 he was settled and doing his phonics.',
  'Yr 10 geography, lesson 3. Student 1 was on his phone and when challenged said he was texting his mum because she was worried about his nan.',
  'Student 17 kept calling out during the starter. I moved her seat at 9.25. [m|She was trying to get a reaction] from her mates.',
  '[v]Pushing and shoving on the stairs by the science block. Student 6 went over on her ankle. She was limping but said she was ok.',
  'Child R would not come out from behind the shed at the end of lunch. I stayed with her until she was ready. She came in at 1.25.',
  "At 3.05 Child A squeezed Child B round the neck. I moved his hands away. There was a red mark which had gone by hometime. [m|He is jealous] of Child B's new friend.",
  'Pupil in Y11 refused to hand over a hoodie at the gate, 8.35. He told me to get lost. I passed this to HOY.',
  "Tues lunch club: Student 2 tipped a drink over Student 9's art work. Student 9 cried and Student 2 laughed. I asked why he did it and he said he was bored.",
  'Child V [a|always] pushes in the line. 12.10 he pushed Child P and she bumped her chin on the wall.',
  'Child A has been anxious about swimming so I sat with him on the coach at 9.50. He held my hand and did not speak.',
  'Student 5 was asked three times to take her earphones out in English. She said they werent on. I sent for on call.',
  'At playtime Child B told me that Child A never lets her play. I asked Child A about this and he said she could play tomorrow.',
  'Child K spat at me at 11.10 when I helped him with his shoes. [m|He was overwhelmed] by the noise in the cloakroom.',
  '[v]Student 4 was heard using a racist word towards Student 10 in the corridor. Student 10 said this happens every time they have PE together.',
  'Fight at the bus stop at 3.25. Student 1 and Student 7 both had marks on their faces. Students were filming. I walked Student 7 to the office.',
  'Child A shut his fingers in the cupboard at 2.10. He was very brave. Ice pack for ten mins and I told his gran at pick up.',
  'Student 30 asked to leave the exam at 10.45. He was shaking and said he couldnt breathe. He looked frightened. I took him to the medical room.',
  'Child D refused his dinner again. He ate two carrots and left the rest. He was thirsty so I filled his cup up twice.',
  '[v]Child N took off his shoes and threw them over the fence. [m|He thought] it was funny. Caretaker got them back.',
  'P5 Food tech. Student 13 waved a knife around while talking. I took it from him. [m|He didnt think] about the danger.',
  "Child L is [a|constantly] out of her seat. At 9.35 she was under the table pulling Child S's laces.",
  'At 1:10 the ball hit Child A in the stomach. He was winded and [M|upset]. He sat with me on the bench for the rest of play.',
  "Student 2 deleted Student 3's coursework in ICT, P4. [m|Student 3 was very upset] when he found out and his mum has emailed.",
];

/** Sentences chosen to be hard. A clock time is put in front of each. */
const SENTENCES = [
  'Child A was told off and [m|he was upset].',
  'I was told that he was upset at home.',
  'I was told by Miss P he was angry in the last lesson.',
  'Child B told me to go away and [m|he was angry].',
  'Child A swore at Mr B. Mr B asked him to leave. [m|He was angry] and slammed the door.',
  'Child A swore at Mr B. He was angry and told Child A to leave.',
  'Staff asked Child A and Child B to wait. [m|They were annoyed] about it.',
  'The girls ran in. They said they were scared.',
  'The TA with Child A was worried about his breathing.',
  'Child A was calm and not upset. He was not bothered by the noise.',
  'Child A got upset stomach pains and went to the office.',
  'Class B were cross country runners.',
  'The student teacher was nervous so I stayed.',
  'It was clear [m|he was angry].',
  'We talked about what made him angry and what he could do next time.',
  'Child A drew a picture of a time he was scared.',
  'I read a story about a [xm|boy who was angry]. Child A listened.',
  'In the story [xm|the girl was sad] and Child A cried.',
  'I gave Child A the card for when he is anxious.',
  'Child A chose the angry face on the feelings chart to show he was angry.',
  'Child A pointed to the picture for sad to tell me [xm|he was sad].',
  'Child A signed that he was scared.',
  'Child A wrote that he was worried about Child B.',
  'Child A nodded when I asked if Child B upset him and he was scared.',
  'Child A put his hand up because he knew the answer.',
  'Child A knew where the scissors were kept and got them out.',
  'Child A put his hand up as he wanted the toilet.',
  'Child A thanked me. He wanted a plaster.',
  'Child A wanted to go home, he said.',
  'According to Child B, Child A was angry.',
  "Child B's view is that Child A was jealous.",
  'In my opinion Child A was angry.',
  'To me, [xm|he was upset].',
  'I got the impression he was upset.',
  'Child A was, in my view, upset.',
  'I am concerned that Child A is anxious about home.',
  'The boys changing room is always locked.',
  'Child A has a TA who is always with him.',
  'Child A has his TA with him all the time.',
  'Child A is with an adult at all times and has never been left alone.',
  'Child A is never to be left alone with Child B.',
  'Child A can always come to me if he needs to.',
  'I told Child A he can always talk to me.',
  'Child A knows he can always use his card.',
  'Mum said they are always arguing at home.',
  'Child A will [a|always] lash out.',
  'Child A never apologised. Child B never got the ball back.',
  'Child A never spoke for the whole lesson.',
  'His peg is [xa|always] the one by the door.',
  'Child A [a|never] goes near that dog.',
  'Child A keeps an epipen in the office and [xa|always] wears a medical band.',
  'Child A tried to get out of the door.',
  'Child A was trying to wind the wool round the stick.',
  'Child A was trying to impress on me that it was not him.',
  '[xm|Child A felt that] his arm was broken.',
  'Child A felt like he was going to be sick.',
  'Child A pushed the TA. She was upset and went to the staff room.',
  'Child A kicked the lunchtime supervisor. She was shaken and upset.',
  '[m|Child A was upset] with tears down his face.',
  '[m|Child A became upset] and cried.',
  'parents were called. They were angry.',
  'Child A shut the door in anger management.',
  '[m|Child A is worried] about telling mum. He told me this at the door.',
];

/** Things that are times, and things that only look like them. */
const TIMES = [
  '[v]Child A scored 5 to 3 in the game. Child B kicked him.',
  '[v]Child A looked at 9 books and tore one.',
  '[v]Child A threw half ten of the counters... no more than that.',
  '[v]Child A is struggling after reading a sad letter.',
  '[v]Child A stood by the maths corridor and shouted.',
  '[v]In the art room Child A tipped paint out.',
  '[v]He was out for a period of time.',
  '[v]Child A tried to break free and I let go.',
  '[v]Child A asked to play. Child B said no.',
  '[v]Child A ate a snack on the field and then dropped the bag.',
  '[v]I counted to ten. Child A put the chair down.',
  '[v]Ran around 2 times then stopped.',
  '[v]Child A, aged 7, bit Child B.',
  '[v]Child A moved from 5 to 3 on the anger scale.',
  '[v]We used the 5 to 1 count down. Child A sat down.',
  '[v]Child A wrote 10 out of 10 past the line.',
  '[v]This took 5-10 minutes.',
  '[v]I waited by 3 pupils while the others went in.',
  '[v]Child A was left with 2.5 metres of rope.',
  '[v]His form tutor was informed. Child A had left the site.',
  "[v]Child A was in form 4B's room without permission.",
  '[V]Child A paid 1.20 for a drink and threw it.',
  '[v]On 25/12/26 Child A bit Child B.',
  '[v]See p2 of the log. Child A bit Child B.',
  'Ten past 2 Child A bit Child B.',
  'Five to nine: Child A bit Child B.',
  'approx 11 child A bit Child B',
  'Between 1 and 1:15 Child A bit Child B.',
  '2:05- Child A bit Child B.',
  'Lining up for assembly Child A bit Child B.',
  'Back from play Child A bit Child B.',
  'During double science Student 1 lit a match.',
  'Middle of maths Child A bit Child B.',
  '[v] Child A bit Child B in the dinner queue.',
  'Child A bit Child B at the end of lesson 4.',
  'Child A bit Child B in afternoon reg.',
  'Per 3 Child A bit Child B.',
  'Child A bit Child B at 3.',
  'Child A bit Child B first thing this morning, on arrival.',
  'Child A bit Child B in the literacy lesson.',
  'Child A bit Child B at half 2.',
];

const RULES = { m: 'mind-reading', a: 'absolute-language' } as const;

interface Labelled {
  readonly text: string;
  readonly expected: string[];
  readonly untimed: boolean;
}

function parse(source: string): Labelled {
  const expected: string[] = [];
  const text = source
    .replace(/^\[[vV]\]/, '')
    .replaceAll(/\[(x?)([a-zA-Z])\|([^\]]*)\]/g, (_, _wrong: string, rule: string, words: string) => {
      if (rule === 'm' || rule === 'a') expected.push(`${RULES[rule]}: ${words}`);
      return words;
    });
  return { text, expected, untimed: source.startsWith('[v]') };
}

const claims = (text: string): string[] =>
  lint(text)
    .filter(({ ruleId }) => ruleId === RULES.m || ruleId === RULES.a)
    .map(({ ruleId, excerpt }) => `${ruleId}: ${excerpt}`);
const untimed = (text: string): boolean => lint(text).some(({ ruleId }) => ruleId === 'vague-time');

describe('invented write-ups', () => {
  it.each(RECORDS)('%s', (source) => {
    const { text, expected, untimed: noTime } = parse(source);
    expect(claims(text)).toEqual(expected);
    expect(untimed(text)).toBe(noTime);
  });
});

describe('hard sentences', () => {
  it.each(SENTENCES)('%s', (source) => {
    const { text, expected } = parse(source);
    expect(claims(AT + text)).toEqual(expected);
  });
});

describe('times and things like them', () => {
  it.each(TIMES)('%s', (source) => {
    const { text, untimed: noTime } = parse(source);
    expect(untimed(text)).toBe(noTime);
  });
});

describe('cost', () => {
  it.each([
    ['initials', 'J.S. '],
    ['letters with full stops', 'J.'],
    ['adults and pronouns', 'Mum rang she '],
    ['links and adverbs', 'he was really '],
    ['orders', 'he told him '],
    ['adverbs before a verb', 'he never quickly '],
    ['links before a term', 'has been '],
    ['hours', 'at ten '],
    ['minutes', 'twenty five '],
    ['line breaks', '\n'],
    ['spaces on short lines', 'a \n \t '],
    ['lessons', 'in the my our '],
  ])('stays roughly linear for %s', (_, unit) => {
    const text = `x ${unit.repeat(40_000)} x`;
    const started = performance.now();
    lint(text);
    // Generous: a quadratic path takes far longer at this size.
    expect(performance.now() - started).toBeLessThan(5000);
  });
});
