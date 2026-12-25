/**
 * A regression set for `judgement-word`: invented write-ups in the way school staff write them, one on
 * each line. They were written and labelled by the AI assistant that changed the rule, not by school staff,
 * and the rule was tuned on them. They guard against regressions. They do not show how often it is right on
 * real records.
 *
 * Marks: [[opinion wording that is flagged]], {{opinion wording that is missed}} and
 * <<other wording that is wrongly flagged>>. The last two are known limits. If a change fixes one, change
 * the mark.
 */
import { describe, expect, it } from 'vitest';

import { flagged } from './helpers.js';

const WRITE_UPS = `
At 12:20 on the playground Pupil A was playing football. Pupil B took the ball and Pupil A pushed him with both hands. Pupil B fell and grazed his left knee. First aid given, bumped head letter not needed.
Lunch, KS2 yard. Pupil A [[kicked off]] because he was out in dodgeball. He [[threw a strop]] and sat by the fence for 10 mins.
Y9 corridor, after P3. Pupil A was [[cocky]] with me when I asked for his planner. He [[gave me attitude]] and walked off.
Pupil A was [[fuming]] when he came in from break. He threw his bag at the radiator.
Pupil A was [[being silly]] on the carpet and would not cross his legs. Moved to thinking chair for 5 mins.
Supporting Pupil A 1:1 in maths. He tore the worksheet in half and went under the table. I offered his now and next board. He came out after 6 mins and used the fidget toy.
Pupil A [[has no respect]] for staff. He was [[smug]] when SLT arrived.
Child A bit Child B on the forearm during choosing time. Skin not broken. Cold compress applied. Child A said "he took my dinosaur".
Pupil B told me that Pupil A pushed him on purpose. I did not see the push.
Pupil A said Pupil B had been rude about his mum. Both pupils were spoken to separately by HOY.
Spoke to both girls. AB said it was deliberate and CD said it was an accident.
Pupil A denied being rude to the supply teacher.
I asked whether he had done it deliberately and he shrugged.
Not clear if this was deliberate as I was facing the board at the time.
Pupil A apologised for being rude and tidied up the books.
Pupil B said that Pupil A called her lazy and ugly in the dinner queue.
Pupil A called Pupil B vile and spat on the floor near his feet.
Pupil A called Pupil B some [[nasty]] names in the lunch hall.
Pupil A tripped on the kerb and had a nasty graze on his right elbow. Cleaned with water, parent phoned.
Pupil A said his tummy felt horrible. Temperature 38.4. Mum collected at 11:05.
Pupil A was violently sick in the corridor outside the hall. Caretaker called, area cordoned off.
Pupil A showed Pupil B a violent video on his phone at the bus stop. Phone handed in to reception.
Pupil A has a diagnosis of oppositional defiant disorder and has an EHCP. He left the room using his exit card at 10:40.
Pupil A wears a patch for a lazy eye. The patch was pulled off by Pupil B at break.
Pupil A had a meltdown after the fire alarm went off. He covered his ears and lay on the floor. Lights dimmed, back in class after 20 mins.
Pupil A had a sensory meltdown in assembly. LSA took him to the sensory room and he used the weighted blanket.
Pupil A was dysregulated and hit the wall with his fist four times. He showed distressed behaviour for around 15 mins. Challenging behaviour plan followed.
OT session: Pupil A spent ten minutes manipulating the playdough and small beads. No concerns.
Pupil A shared a manipulated image of Pupil B in a group chat. DSL informed 2.10pm.
Pupil A is [[manipulating]] the TA to get extra breaks.
Pupil A is very [[manipulative]] and [[plays staff off]] against each other.
The match kicked off at 12:30. Pupil A tackled Pupil B and both fell over.
Pupil A was kicked off the computer by Pupil B. He shouted and hit the desk.
Pupil A kicked off from the centre spot and Pupil B ran into him.
Two boys had an argument before kick off. No contact made.
Pupil A borrowed my ruler and lost it. He was asked to replace it.
Pupil A had his inhaler at break but lost it on the field. Spare used from the office at 11:20.
Pupil A [[lost it]] when I asked him to take his hood down. Swore 3 times.
Pupil A absolutely [[lost it]] and started throwing chairs. Room cleared.
Pupil A [[lost his temper]] and punched the locker.
Pupil A [[went mental]] when he was told he had missed his break.
Pupil A [[went mad]] at the dinner lady because there was no pizza left.
On his way to mental health support group Pupil A went missing for 5 mins. Found in library.
His knee was playing up so he sat out of PE.
The laptop was playing up and Pupil A hit the keyboard.
Pupil A was playing up front in the match and was fouled by Pupil B.
Pupil A was [[playing up]] all lesson and got moved to the front.
Nobody was rude and all pupils lined up when the whistle went.
No one was being aggressive, the boys were play fighting and stopped when asked.
Pupil A was not loud or rude. He asked to leave and I said yes.
Neither pupil was aggressive when I arrived.
I do not think it was deliberate. Pupil A was looking the other way when he swung his bag.
Pupil A did not hit him on purpose, he was reaching for the ball.
The behaviour policy on aggression was read to Pupil A by the pastoral lead.
Logged on the system as defiance by the class teacher.
Assembly on aggression and kindness was at 9am. Pupil A left halfway through to use the toilet.
Recorded under physical aggression. Pupil A kicked Pupil B once on the shin.
Pupil A was [[messing about]] in the science lab and knocked over a stool.
Pupil A and Pupil B were [[mucking around]] on the stairs. I sent them down.
Pupil A was [[arrogant]] and [[dismissive]] when asked about homework.
Pupil A was [[lippy]] all through form. [[Answering back]] every time I spoke.
Pupil A [[lashed out]] at Pupil B in the line. Mark on Pupil B's cheek.
Pupil A was laughing [[for no reason]] and would not say why.
Pupil A was sent out for being [[disruptive]]. Asked to stop 3 times then a C2 given.
Asked to leave the room because he was being [[rude]] to the LSA.
I told him to stop being [[rude]] and gave a warning.
Pupil A replied [[rudely]] and carried on with his phone.
He said he didn't care in a really {{rude}} tone.
Pupil A [[deliberatly]] tipped water on Pupil B's bag.
Pupil A was [[agressive]] towards the lunchtime supervisor.
Pupil A {{purposefully}} knocked the tray out of Pupil B's hands.
Pupil A [[had no remorse]] and laughed when I told him Pupil B was hurt.
Pupil A was [[in a right mood]] this morning. Came in at 9:15.
Pupil A was [[in a strop]] because mum forgot his PE kit.
Pupil A [[pretended not to hear]] me and carried on running down the corridor.
Pupil A said he was only messing about and that it was an accident.
Pupil A drew a [[rude]] picture on Pupil B's book.
Pupil A gave me a [[dirty look]] and slammed the door.
Pupil A was [[misbehaving]] in the lunch queue so was sent to the back.
Pupil A was [[unkind]] to Pupil B in the home corner. Reminded about kind hands.
Pupil A was pretending to be a cat and scratched Pupil B on the arm by accident.
Pupil A is [[a bully]] and everyone knows it.
Pupil A is the [[ringleader]] of the group behind the gym.
Pupil A showed me a rash on his cheek. No known allergies. Watched for a reaction for 30 mins.
Pupil A lay on the floor and said he was tired. I sat next to him. He got up at 1.40.
Pupil A was [[overreacting]] about a tiny scratch.
Pupil A did it [[just for attention]]. I walked away.
Pupil A was [[trying to get a reaction]] from the class by tapping his pen.
Wet play. Pupil A snatched the lego and snapped the tower in two. Pupil B cried.
Pupil A [[stormed off]] down the corridor and slammed every door.
Pupil A's behaviour was [[unacceptable]] during the fire drill. He ran back into the building.
Pupil A was [[childish]] in PSHE and kept giggling at the diagrams.
Pupil A was [[sarcastic]] to the cover teacher all lesson.
Pupil A [[couldnt be bothered]] to do his work and put his head on the desk.
Pupil A made a [[horrible]] comment about Pupil B's skin.
Pupil B looked upset and said Pupil A had been nasty to her since Monday.
Pupil A was [[naughty]] on the trip. He climbed over the barrier twice.
Pupil A was [[winding him up]] by taking his hat again and again.
Pupil A hit Pupil B's hand away twice with a ruler. Pupil B said stop. TA stepped in between them.
Pupil A stood close to me, pointed and shouted. I felt threatened and asked for SLT on the radio.
Pupil A approached the TA in a [[threatening manner]].
Pupil A was wearing trainers and refused to change them. He was sent to the pastoral office at 8:50.
Argumentative writing was the task. Pupil A wrote one line then drew on the table.
Pupil A [[refused to cooperate]] with the search.
Reception, outdoor area 10.05. Child C pushed the trike into Child D's legs. Child D cried and showed me a red mark on her shin.
Y8 Pupil A was [[being a right pain]] in the canteen.
During handwriting intervention Pupil A snapped her pencil and said it was too hard. We had a movement break.
Pupil A was [[in a vile mood]] after contact with dad at the weekend.
1:1 LSA here. Pupil A became distressed when the timer ran out, he screamed and threw 2 cushions. No one hurt.
Pupil A told the LSA he had been kicking off at home as well.
Mum rang to say Pupil A had been called a liar by Pupil B on the bus.
Yr 5 girls fell out again. Child E says Child F is being mean and leaving her out.
Pupil A walked in late with his hood up and gave a [[cheeky]] grin.
Pupil A was [[taking the mick]] out of Pupil B's accent.
Pupil A threw a pen across the room, whether he meant it to hit Pupil B or not is unclear.
Pupil A was chewing gum. I asked him to bin it. He said make me and turned his chair round to face the wall.
He was asked twice to line up and [[blatantly]] walked the other way.
Pupil A got [[aggressive]] with the premises manager over a confiscated football.
Pupil A was very upset and kept saying it was not on purpose.
Pupil A admitted he deliberately set off the fire alarm.
Both pupils agreed it had been an accident and not deliberate.
Pupil A was [[acting up]] because there was a supply in.
Pupil A was acting up as team captain and argued with the ref.
The tooth was wobbly and there was blood on his shirt. Rinsed mouth.
SEND obs: Pupil A sought attention from an adult 6 times in 20 mins by tapping their arm.
Pupil A put his hand up for attention 4 times and waited each time.
Pupil A was [[seeking attention]] from the TA by calling out.
Pupil A was [[horrid]] to Pupil B about her weight.
Pupil A thinks he is {{above the rules}}.
Pupil A used racist language towards Pupil B. Exact words recorded on the separate form.
Pupil A [[deliberately]] failed his PE kit check so he could sit out.
Pupil B alleges that Pupil A tripped him on purpose near the lockers.
Pupil B came to me crying. He said Pupil A came over and pushed him on purpose.
Pupil A shouted at staff, swore, threw his planner and [[stormed out]] slamming the door.
Pupil A made a [[sarky]] comment to the head of year.
Pupil A was {{hyper}} after lunch and could not settle.
Pupil A was [[totally out of order]] in the way he spoke to the cook.
Pupil A sat in the corridor for all of P2. He told me he was not in the mood.
Pupil A laughed at Pupil B when he fell. I told him this was unkind.
I explained that hitting is unacceptable and we talked about using kind hands.
Pupil A lost a tooth at lunch and lost it again somewhere in the hall!
Pupil A had a phone in lesson, {{lost it}} when I took it off him and called me a name.
Pupil A was being so [[rude]] to Mrs K that I had to step in.
Pupil A was [[obstructive]] when I tried to close the door.
Pupil A put his foot against the door so it would not close. I asked him to move it. He moved it after about a minute.
Pupil A and B were arguing over a chair. No physical contact.
Pupil A kept calling out, tapping and humming. Moved seat. Humming stopped after 5 mins.
Pupil A was humming and tapping which was very [[disruptive]] for the others.
Pupil A can find crowded corridors intimidating so leaves 5 mins early.
Pupil A used an [[intimidating stare]] at the younger pupils.
Pupil A was [[picking on]] a Year 7 by the bike shed.
Pupil A picked on the scab and it bled. Plaster applied.
Pupil A rolled his eyes, tutted and dropped his planner on my desk.
Pupil A [[was a nightmare]] on the coach.
Pupil A walked purposefully to the front and wrote the answer on the board.
Pupil A was cutting with scissors and cut a chunk of Pupil B's hair.
Pupil A did not deliberately trip Pupil B, his bag strap was across the aisle.
Pupil A was rolling on the floor {{to wind up}} the teacher.
Pupil A [[had an attitude]] from the moment he walked in.
Pupil A ate his snack in the calm corner. PDA strategies used, no demands for 10 mins.
Pupil A was non verbal for 30 mins after and used his cards to ask for a drink.
Pupil A was [[messing around]] with a lighter behind the sports hall.
Pupil A and two others were messing with the taps in the boys toilets and water went over the floor.
TA says he was generally vile all day.
Pupil A was told his behaviour was disgraceful by the deputy head.
Pupil A stuck his middle finger up and called me a [[rude]] word beginning with b.
Pupil A told Pupil B to shut up, Pupil B told him to stop being so bossy.
Pupil A [[sulks]] {{like a baby}} when he loses.
Pupil A came in from lunch out of breath. He'd been running from Pupil B who had thrown a stone. No injury seen.
Mrs K asked me to stay with Pupil A while she rang home. He sat with his coat over his head and did not talk.
Pupil B says Pupil A is always unkind to her but would not tell me what was said.
Pupil A pushed past the TA in the doorway and [[sulked]] in the cloakroom.
Circle time about unkind words was planned after the incident.
We read a story about a bully and Pupil A shouted out several times.
Pupil A walked in, [[smirked]] at Pupil B and sat down.
In drama Pupil A had to play an aggressive shopkeeper and pushed Pupil B harder than rehearsed.
Pupil A lost his temper card on the field so used a verbal signal instead.
Pupil A was told to line up. He was [[messing around]] with Pupil B and stood on her foot.
Yr 9 set 4. Pupil A had his headphones in, asked 4 times to remove. C3 issued.
Pupil A gave me his phone and said sorry for being rude earlier.
Pupil A stormed the castle in the playground game and knocked over a Reception child.
Pupil A has a behaviour plan. Triggers: noise, being touched. Risk of lashing out if held.
Pupil A said dad gets violent when he drinks. Reported to DSL straight away 11:42.
Child A told me that her uncle is horrible to her. DSL informed.
Child A disclosed that mum's boyfriend is aggressive and she is scared to go home.
Pupil A was extremely [[rude]] to the bus driver and [[refused to behave]].
Pupil A took the ball off a younger child and would not give it back {{on purpose}}.
Handwashing: the sink overflowed because a paper towel blocked it. Not thought to be deliberate.
It is unclear if Pupil A pushed the display over deliberately or tripped.
Pupil A was stood on the table, arms folded, and told me I couldn't make him get down.
CCTV shows Pupil A take the bag at 13.02. He looks round and then puts it in a bin.
Pupil A was throwing the ball at the wall. It rebounded and hit Pupil B in the face by accident.
Pupil A [[had a massive strop]] in the PE changing rooms over the wrong shorts.
Pupil A [[went off on one]] at the dinner lady.
Pupil A was [[being a pain]] during phonics so I moved him next to me.
Pupil A said he had a pain in his chest and felt sick. Office called home.
Pupil A is on the waiting list for an ADHD assessment. He left his seat 11 times in 30 mins.
Pupil A was stimming by flapping his hands and Pupil B copied him and laughed.
Pupil A has been [[picking on]] Pupil C since they stopped being friends.
Pupil A flicked paint. When I asked why he said he was bored.
Pupil A [[was mean to]] Pupil B and told her she could not play.
Pupil A was swinging on his chair [[to annoy me]].
I overheard Pupil A tell Pupil B he was stupid. Reported to HOY.
Pupil A tried to provoke Pupil B by calling his mum names.
Pupil A was given a detention for [[rudeness]] by his maths teacher.
Pupil A {{thought it was funny}} and carried on.
Pupil A was in the wrong place at the wrong time and got hit by the ball.
Pupil A was [[verbally abusive]] to the site team.
Pupil A was given a warning about his [[poor behaviour]] last week by HOY.
Pupil A squared up to Pupil B, chest to chest, for about 10 seconds. I stood in between.
Pupil A was [[in an absolute rage]] and it took 3 staff to calm him.
Pupil A dropped to the floor and [[screamed blue murder]].
Pupil A was scratching his arm. Horrible rash seen, medical room informed.
Lunch staff reported Pupil A had been silly with his peas and flicked them at Pupil B.
Pupil A put his hands round Pupil B's neck for 2 or 3 secs. Red mark visible. SLT called.
Pupil A wouldn't listen to the story without his ear defenders so I got them from his tray.
Pupil A was found in the toilets with a vape. He handed it over when asked.
There was no aggression from either pupil.
Pupil A showed no aggression and walked away as he has been practising.
Pupil A threw a full on [[tantrum]] when the ipad was put away.
Pupil A's dad was [[aggressive]] at the gate and swore at the crossing patrol.
Pupil A bossed the others about and acted [[like he owned the place]].
Pupil A was laughing with friends. I could not see what had caused it.
Pupil A used his words to tell me he needed space. He came back in 4 mins.
Pupil A was very [[stubborn]] and stayed on the bench until 1.25.
Pupil A [[kicked off]] again after lunch.
Pupil A {{lost it}} on the playground when another boy took his hat.
Pupil A was in the medical room with a nasty looking bump.
Pupil A was asked to take his coat off. He said no in a [[rude]] way and sat down.
I told SLT he had left site. He came back at 11:15 and was [[stroppy]] with the office staff.
Pupil A explained what happened and was calm. Pupil B was [[confrontational]] throughout.
Pupil A told me to go away and then [[rudely]] turned his back.
Pupil A told the TA she was fat, which was [[cruel]].
Pupil A said sorry but in a [[sarcastic]] voice.
Pupil A reported that his bag had gone missing. It was later found in the bin outside D block.
Pupil A was asked if he wanted a break. He was [[argumentative]] and said it was a stupid idea.
Pupil A was reminded of the rules and [[deliberately]] dropped his tray.
Pupil A was warned twice. He [[kicked off]] when I sent the email home.
When told to move, Pupil A was [[defiant]] and sat back down.
Mr T said Pupil A was disruptive in his lesson too.
The supply said he had been messing around since registration.
According to Pupil B, he did it on purpose.
Mum phoned and said Pupil A has been stubborn at home about getting dressed.
Pupil A was asked to stop [[messing about]] with the blinds.
I had to ask Pupil A 5 times to stop [[being silly]] with the water tray.
Pupil A was so [[rude]] I had to ask for a swap out.
Pupil A thought it was his turn and pushed in. Pupil B was [[unkind]] back.
Pupil A chose to sit by himself at the back. He completed 3 of 10 questions.
Pupil A [[chose to ignore]] his key worker's card and [[stormed off]].
Pupil A picked on spag bol for lunch and didn't eat much.
Pupil A was picked on by the bigger boys at the park at the weekend, he says.
Pupil A has been in 4 incidents this half term, all at unstructured times.
The wind blew the door and it slammed on his fingers. It was not deliberate by anyone.
Pupil A was running round the hall with a cape on being a superhero and bumped into the piano.
Pupil A had a nasty nosebleed after the ball hit him. Stopped after 10 mins, ice pack given.
Pupil A hurt his back playing up on the climbing wall.
Pupil A's hearing aid was playing up all morning so he could not hear the instruction.
Wasps nest by the bins, Pupil A got a horrible sting. Piriton given with mums consent.
Pupil A is diabetic. BM was 3.1, he was shaky and tearful. Given juice, retested at 10.50.
Pupil A had a seizure at 1.12pm lasting 90 secs. Recovery position, 999 not needed as per care plan.
Pupil A made a loud noise when touched. Sensory profile says he can react to light touch.
Pupil A masks all day then releases at home, mum says he had a massive tantrum after tea.
Pupil A was in a huddle with 3 others looking at a phone. When I walked over he put it in his pocket.
Y10 girls vaping in the toilets, one was [[mouthy]] with me when I asked them to leave.
Pupil A gave a false name to the member of staff on duty.
Pupil A [[lied about]] where he had been.
Pupil A lied down on the floor and would not get up for the fire drill.
Pupil A is in a low mood. He has said he does not want to be here. DSL told straight away.
Pupil A was wound up after the match and shouted across the yard.
Pupil A threw the counters off the table and tipped the chair. He then hid behind the coats.
Pupil A stamped on the glue stick. Glue on the carpet, table 4.
Pupil A said the food tech teacher picks on him.
Pupil A told his friend to go and hit Pupil B. Pupil B was hit twice on the arm.
Pupil A was [[goading Pupil B]] to jump off the wall.
Pupil A got 12 out of 20 in the spelling test and ripped it up.
Pupil A wrote [[rude]] words on the desk in marker pen.
Pupil A made a <<rude>> hand gesture (middle finger) to the crossing patrol.
Pupil A made fun of Pupil B's lunch, holding his nose and saying it stinks.
Pupil A was cross that the computers were off. He banged his hands on the keyboard.
Pupil A is a lovely lad but can be [[lazy]] and [[easily led]].
Pupil A [[has no respect]] for authority.
Pupil A {{doesn't care}} about consequences.
Pupil A was [[acting hard]] in front of his mates.
Pupil A was [[throwing his weight around]] in the lunch queue.
Pupil A {{had a massive go}} at the TA about his phone.
Pupil A was [[a complete pain]] on the trip.
Pupil A was [[overly dramatic]] about a paper cut.
Pupil A [[snapped at me]] when I offered to help.
Pupil A [[lost his rag]] and booted the bin.
Pupil A kept [[winding Pupil B up]] about his hair.
Pupil A was [[horrible]] to the new boy.
Pupil A walked out [[with an attitude]].
Pupil A was [[disrespecful]] to the cleaner.
Pupil A has been [[aggresive]] all week.
Behaviour log: 3x low level disruption, 1x defiance.
Pupil A was put on report for [[defiance]].
Pupil A is under CAMHS for anxiety and has violent intrusive thoughts. Care plan updated by SENCO.
Pupil A was pushed in the back by someone in the crowd, possibly not on purpose.
Pupil A did not follow the instruction to put his phone away and kept typing.
Pupil A was helping to put away the bikes and trapped his finger.
Pupil A grabbed the scissors and cut the string on Pupil B's kite. Pupil B shouted at him.
Pupil A hid the whiteboard pens in his bag and laughed when I looked for them.
Pupil A and Pupil B had swapped shoes. Both late to P5.
Lunch hall 12.40. Pupil A cut in front of the Year 3s. I asked him to go to the back and he went, muttering.
Pupil A was [[kicking off]] from the minute he came through the door.
Pupil A stole a biscuit from the staffroom. He owned up when asked by the HT.
Pupil B got a paper cut and made a big thing of it.
Pupil A was so [[lazy]] today, he only wrote the date.
Pupil A ripped Pupil B's drawing. He said it was because she had been horrible about his nan.
Pupil A was hiding under the coats. TA sat nearby and read to him till he came out.
Pupil A was [[being mean]] to the younger ones on the trim trail.
On duty by the gate. Two Y11s squared up. Staff stepped in, both walked away. No punches.
Pupil A was struggling with the transition from ipad to carpet and scratched the LSA's hand.
Pupil A told his mum that school staff are horrible to him.
Pupil A has a real [[attitude problem]] with female staff.
Pupil A {{barged}} past me and knocked my coffee.
Pupil A squirted hand gel in Pupil B's eye. Eye washed for 10 mins, optician advised by 111.
Pupil A chucked a chair. It landed about a metre from the TA.
Pupil A was very loud on the bus and wouldn't stay in his seat.
Pupil A stuck his tongue out at the lunchtime supervisor and ran off.
Pupil A [[ran riot]] in the library.
Pupil A was sick after eating play dough.
Pupil A pushed Pupil B off the bench because he wanted to sit there.
Pupil A got told off for being [[cheeky]] to the lollipop man.
Pupil A has been excluded for 2 days following [[aggressive]] behaviour towards a member of staff.
Pupil A was [[smirking]] the whole time I was speaking.
Pupil A and Pupil B were giggling about a [[rude]] joke.
Pupil A was making silly noises during the test.
Pupil A swore at me under his breath. I think it was the f word.
Pupil A took his shoes off and threw one on the roof [[on purpose]].
Pupil A went into the wrong toilets by mistake, not on purpose, and was laughed at.
Pupil A was accused of being a bully by another parent. Meeting booked for Thurs.
Pupil A lost his glasses and {{lost it}} with his friend who had hidden them.
Pupil A was [[in a mard]] all afternoon.
Pupil A [[had a paddy]] when his tower fell.
Pupil A was [[showing off]] to the girls and fell off the wall.
Pupil A was showing off his new trainers when Pupil B stood on them.
Pupil A told me to do one. I gave him a C2.
Pupil A [[is very needy]] and {{clingy}}.
Pupil A was laughing hysterically and could not stop for several mins.
Pupil A was stuck in a loop asking the same question. Visual timetable shown.
Pupil A {{acted out}} at the end of the day, throwing blocks.
The wind was horrible so we came in early and Pupil A tripped on the step.
`;

/** Speech reported without quotation marks is left alone. The writer's own words near it are not. */
const NEAR_REPORTED_SPEECH = `
Pupil A said he hated me and was [[rude]] to the LSA.
Pupil A told me he was leaving, he was [[aggressive]] with the door.
Pupil A told Pupil B [[aggressively]] to move.
I felt he was being [[rude]].
Staff thought he was [[aggressive]].
Pupil A shouted [[aggressively]] at Pupil B.
Pupil A was sent home because he was [[violent]].
Pupil A explained [[rudely]] that he was busy.
Pupil A called me over and was [[rude]].
Pupil A called out [[rude]] comments.
Pupil A called my colleague a rude cow.
Pupil A looked as if he did it [[deliberately]].
This was not the first time he has been [[rude]].
This is not the first time Pupil A has hurt someone [[on purpose]].
Pupil A did not stop when told, he was [[defiant]].
Pupil A did not sit down and [[deliberately]] kicked the table.
Pupil A said it [[rudely]].
Pupil A said that in a [[rude]] tone.
Pupil A was given a time out for being [[rude]].
Pupil A had been told no and he [[lost it]].
Pupil A said nothing, [[smirked]] and left.
There was a [[kick off]] in the corridor.
It all [[kicked off]] after lunch.
Pupil A was [[kicking off]] again.
Pupil A was [[manipulating]] others.
Pupil A had a talk with me about being [[rude]].
Spoke to Pupil A about being [[rude]].
Pupil A thinks he can be {{rude}} to staff.
Pupil A was unsure if it was deliberate.
Pupil A asked for help but was [[rude]] about it.
Pupil A reported to the office and was [[lippy]].
Pupil A had no reason to be [[rude]].
Pupil A was agreed to be moved as he was [[disruptive]].
If challenged he gets [[aggressive]].
`;

const linesOf = (block: string): string[] => block.trim().split('\n');
const plain = (line: string): string => line.replaceAll(/\[\[|\]\]|\{\{|\}\}|<<|>>/g, '');
const marked = (line: string): string[] =>
  [...line.matchAll(/\[\[(.+?)\]\]|<<(.+?)>>/g)].map((match) => match[1] ?? match[2] ?? '');

describe.each([
  ['write-ups', WRITE_UPS],
  ['near reported speech', NEAR_REPORTED_SPEECH],
])('judgement-word on invented %s', (_, block) => {
  it.each(linesOf(block))('%s', (line) => {
    expect(flagged(plain(line), 'judgement-word')).toEqual(marked(line));
  });
});

it('keeps wrong flags rare in the set', () => {
  const lines = [...linesOf(WRITE_UPS), ...linesOf(NEAR_REPORTED_SPEECH)];
  const count = (mark: string): number => lines.join('\n').split(mark).length - 1;
  expect(count('<<') / (count('[[') + count('<<'))).toBeLessThan(0.02);
});
