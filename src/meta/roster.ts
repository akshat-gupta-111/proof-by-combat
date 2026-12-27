import type { FighterId, LawKey } from '../sim/types';

export interface Bio {
  /** short name for the HUD, full name for cards */
  name: string; full: string; years: string; style: string;
  /** said when they challenge you, and the law worth knowing before the duel */
  line: string; watch: LawKey; tip: string;
}
export const BIO: Record<FighterId, Bio> = {
  newton: { name: 'Newton', full: 'Isaac Newton', years: '1642–1727', style: 'Closes in, hits hard', line: 'I have stood on the shoulders of giants. You may stand over there.', watch: 'newton.force', tip: 'He speeds up the whole way across. Meet him early, before he has built up speed.' },
  einstein: { name: 'Einstein', full: 'Albert Einstein', years: '1879–1955', style: 'Controls space and time', line: 'Time is relative. Yours is running out.', watch: 'einstein.field', tip: 'The collapse pulls harder the closer you are. Walk out early.' },
  galileo: { name: 'Galileo', full: 'Galileo Galilei', years: '1564–1642', style: 'Swings, drops, moves the floor', line: 'I drop things from towers. Do look up.', watch: 'galileo.force', tip: 'The pendulum always swings back, and always on the same beat. Jump it twice.' },
  raman: { name: 'Raman', full: 'C. V. Raman', years: '1888–1970', style: 'Fast, bright, everywhere at once', line: 'Everyone sees a blue sea. Only a few ask why.', watch: 'raman.field', tip: 'A standing wave has points that never move. Stand on a green one.' },
  archimedes: { name: 'Archimedes', full: 'Archimedes of Syracuse', years: 'c. 287–212 BC', style: 'Heavy hits, perfect balance', line: 'Give me a place to stand, and I will move you.', watch: 'archimedes.force', tip: 'The far end of a lever hits hardest. Get in close and it barely stings.' },
  curie: { name: 'Curie', full: 'Marie Curie', years: '1867–1934', style: 'Owns the ground, wins the long game', line: 'Nothing in life is to be feared, only understood. Begin.', watch: 'curie.field', tip: 'Twice the distance is a quarter of the dose. Two steps back beats any guard.' },
  tesla: { name: 'Nikola Tesla', full: 'Nikola Tesla', years: '1856–1943', style: 'Rhythm, reach and lightning', line: 'You bring a spark. I bring the storm.', watch: 'tesla.force', tip: 'Alternating current comes back. Dodge the bolt, then dodge it again.' },
  noether: { name: 'Noether', full: 'Emmy Noether', years: '1882–1935', style: 'Turns everything back on you', line: 'Whatever you do to me is conserved.', watch: 'noether.ult', tip: 'Her finale echoes once for each different law you have used this round. Say less.' },
};
export const NAME = Object.fromEntries(Object.entries(BIO).map(([k, v]) => [k, v.name])) as Record<FighterId, string>;

/** rivalries worth a line of their own */
const PAIR: Partial<Record<`${FighterId}/${FighterId}`, string>> = {
  'newton/einstein': 'Two theories of gravity. One of them bends.',
  'newton/galileo': 'Newton’s first law began as Galileo’s idea.',
  'einstein/noether': 'Einstein called her a creative mathematical genius. He meant it.',
  'curie/raman': 'Both born on 7 November. Only one can celebrate tonight.',
  'curie/einstein': 'They hiked the Alps together in 1913. This is less relaxing.',
  'archimedes/galileo': 'Galileo called him superhuman. Time to check.',
  'einstein/tesla': 'One rode a beam of light in his head. The other lit up the street.',
};
export const matchup = (a: FighterId, b: FighterId): string => PAIR[`${a}/${b}`] ?? PAIR[`${b}/${a}`] ?? BIO[b].style + '.';
