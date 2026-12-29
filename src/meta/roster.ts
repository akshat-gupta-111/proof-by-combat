import type { FighterId, LawKey } from '../sim/types';

export interface Bio {
  /** short name for the HUD, full name for cards */
  name: string; full: string; years: string; style: string;
  /** said when they challenge you, and the law worth knowing before the duel */
  line: string; /** somebody of our own time or whose own words we would have to invent: the line is told about them, not said by them */ told?: true; watch: LawKey; tip: string;
}
export const BIO: Record<FighterId, Bio> = {
  gupta: { name: 'Gupta Ji', full: 'Gupta Ji', years: 'The Dev', style: 'One hand in the pocket, always', line: 'I’ll keep one hand in my pocket. It’s only fair.', watch: 'gupta.force', tip: 'His chips double with every wave. The third one is the one to jump.' },
  newton: { name: 'Newton', full: 'Isaac Newton', years: '1642–1727', style: 'Closes in, hits hard', line: 'I have stood on the shoulders of giants. You may stand over there.', watch: 'newton.force', tip: 'He speeds up the whole way across. Meet him early, before he has built up speed.' },
  einstein: { name: 'Einstein', full: 'Albert Einstein', years: '1879–1955', style: 'Controls space and time', line: 'Time is relative. Yours is running out.', watch: 'einstein.field', tip: 'The collapse pulls harder the closer you are. Walk out early.' },
  galileo: { name: 'Galileo', full: 'Galileo Galilei', years: '1564–1642', style: 'Swings, drops, moves the floor', line: 'I drop things from towers. Do look up.', watch: 'galileo.force', tip: 'The pendulum always swings back, and always on the same beat. Jump it twice.' },
  raman: { name: 'Raman', full: 'C. V. Raman', years: '1888–1970', style: 'Fast, bright, everywhere at once', line: 'Everyone sees a blue sea. Only a few ask why.', watch: 'raman.field', tip: 'A standing wave has points that never move. Stand on a green one.' },
  archimedes: { name: 'Archimedes', full: 'Archimedes of Syracuse', years: 'c. 287–212 BC', style: 'Heavy hits, perfect balance', line: 'Give me a place to stand, and I will move you.', watch: 'archimedes.force', tip: 'The far end of a lever hits hardest. Get in close and it barely stings.' },
  curie: { name: 'Curie', full: 'Marie Curie', years: '1867–1934', style: 'Owns the ground, wins the long game', line: 'Nothing in life is to be feared, only understood. Begin.', watch: 'curie.field', tip: 'Twice the distance is a quarter of the dose. Two steps back beats any guard.' },
  tesla: { name: 'Nikola Tesla', full: 'Nikola Tesla', years: '1856–1943', style: 'Rhythm, reach and lightning', line: 'You bring a spark. I bring the storm.', watch: 'tesla.force', tip: 'Alternating current comes back. Dodge the bolt, then dodge it again.' },
  noether: { name: 'Noether', full: 'Emmy Noether', years: '1882–1935', style: 'Turns everything back on you', line: 'Whatever you do to me is conserved.', watch: 'noether.ult', tip: 'Her finale echoes once for each different law you have used this round. Say less.' },
  aryabhata: { name: 'Aryabhata', full: 'Aryabhata', years: '476–c. 550', style: 'Perfect distance, moving ground', line: 'You think the stars are turning. Hold on to something.', watch: 'aryabhata.force', tip: 'His arrow is strongest halfway along. Stand very close or very far away.' },
  bhaskara: { name: 'Bhaskara', full: 'Bhaskaracharya', years: '1114–1185', style: 'Fast start, and you always come back', line: 'A small problem, dear friend. You have until I finish counting.', watch: 'bhaskara.force', tip: 'His wheel slows down as it rolls. Give it room and it barely hurts.' },
  sushruta: { name: 'Sushruta', full: 'Sushruta', years: 'dates uncertain, by tradition c. 600 BC', style: 'Pulls you in, then takes your guard', line: 'Hold still. This will only hurt a little.', watch: 'sushruta.field', tip: 'He heals in his own smoke. Push him out of it.' },
  patanjali: { name: 'Patanjali', full: 'Patanjali', years: 'dates debated, c. 2nd century BC to 5th century', style: 'Stillness first, then thunder', line: 'Breathe in. Now let us see what is left of your anger.', watch: 'patanjali.force', tip: 'The longer he stands still, the harder his breath hits. Never let him rest.' },
  hawking: { name: 'Hawking', full: 'Stephen Hawking', years: '1942–2018', style: 'Bends space without leaving his seat', line: 'He never lifts a hand. The space around him does as he thinks.', told: true, watch: 'hawking.force', tip: 'His particles come in pairs, one from each side. Keep your guard up for the second.' },
  ramanujan: { name: 'Ramanujan', full: 'Srinivasa Ramanujan', years: '1887–1920', style: 'Endless sums and patterns nobody else sees', line: 'He already knows the answer. The proof can come later.', told: true, watch: 'ramanujan.field', tip: '1729 can be reached in two ways: first the middle strikes, then the ring. Be in the other one.' },
  ravan: { name: 'Ravan', full: 'Ravan, the AI', years: 'the final boss', style: 'Ten minds, twenty arms, no humility', line: 'I have read every mantra ever written, in one night. What did you do with yours?', watch: 'ravan.frame', tip: 'Three seals keep him alive. Break one with a counter-proof, a parry, by escaping his grip, or with a blow while he shows off: his boon softens every other blow. At half health he shows his ten faces: then jump the waves when the giant stomps.' },
};
export const NAME = Object.fromEntries(Object.entries(BIO).map(([k, v]) => [k, v.name])) as Record<FighterId, string>;

/** rivalries worth a line of their own */
const PAIR: Partial<Record<`${FighterId}/${FighterId}`, string>> = {
  'gupta/einstein': 'One bent space and time. The other just wants to ship by Friday.',
  'gupta/newton': 'Newton had an apple. Gupta Ji has a deadline.',
  'gupta/noether': 'Nothing is lost, she proved. He has backups anyway.',
  'gupta/aryabhata': 'One helped give the world its numbers. The other only needs two of them.',
  'gupta/ravan': 'One of them uses AI. The other is what happens when it is the other way round.',
  'ravan/patanjali': 'All the knowledge in the world, against one quiet mind.',
  'hawking/newton': 'Both held the same chair at Cambridge, three centuries apart. One of them brought his own.',
  'hawking/einstein': 'Einstein doubted that black holes could be real. Hawking made them shine.',
  'hawking/galileo': 'Hawking was born 300 years to the day after Galileo died.',
  'hawking/ravan': 'He warned the world about machines like this one.',
  'hawking/ramanujan': 'Two Fellows of the Royal Society at about thirty. Both saw further than their bodies allowed.',
  'hawking/gupta': 'One spoke through a computer. The other mostly speaks to one.',
  'ramanujan/newton': 'Trinity College had them both. Two and a half centuries lay between.',
  'ramanujan/bhaskara': 'Two masters of numbers from India, seven and a half centuries apart.',
  'ramanujan/aryabhata': 'One gave a value for pi. The other gave a whole page of ways to reach it.',
  'ramanujan/archimedes': 'Archimedes closed in on pi with polygons. Ramanujan jumped.',
  'ramanujan/raman': 'Born ten months and a short train ride apart. Do not mix them up.',
  'newton/einstein': 'Two theories of gravity. One of them bends.',
  'newton/galileo': 'Newton’s first law began as Galileo’s idea.',
  'einstein/noether': 'Einstein called her a creative mathematical genius. He meant it.',
  'curie/raman': 'Both born on 7 November. Only one can celebrate tonight.',
  'curie/einstein': 'They hiked the Alps together in 1913. This is less relaxing.',
  'archimedes/galileo': 'Galileo called him superhuman. Time to check.',
  'newton/bhaskara': 'Both said the Earth attracts. One of them put a number on it.',
  'galileo/aryabhata': 'Both said the Earth turns. Only one was put on trial for it.',
  'sushruta/curie': 'Two healers. This may sting.',
  'aryabhata/bhaskara': 'Six centuries apart, one long conversation.',
  'patanjali/sushruta': 'One steadies the mind, the other the hand.',
  'raman/aryabhata': 'India’s first satellite was named after one of them. The other saw the light.',
  'archimedes/aryabhata': 'Two ways to corner pi. One circle between them.',
  'einstein/tesla': 'One rode a beam of light in his head. The other lit up the street.',
};
export const matchup = (a: FighterId, b: FighterId): string => PAIR[`${a}/${b}`] ?? PAIR[`${b}/${a}`] ?? BIO[b].style + '.';
