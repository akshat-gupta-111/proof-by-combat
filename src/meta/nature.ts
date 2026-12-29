import type { FighterId, Law } from '../sim/types';

/**
 * How each rival behaves when the CPU plays them. The numbers multiply what any CPU of that level would do, so a personality
 * changes the way a match feels and not how hard it is: tests/nature.test.ts holds them all against a rival without one.
 */
export interface Temper {
  /** appetite for each plan */
  approach: number; retreat: number; hold: number; press: number; jump: number; cast: number;
  /** chance of blocking, answering a law, sending a blow back; and the time between decisions */
  guard: number; counter: number; parry: number; tempo: number;
  /** a law they reach for more often than others */
  love?: Law;
  /** what trouble does to them: above 1 they throw themselves forward below a third of their health, under 1 they turn careful */
  hurt: number;
}
export const PLAIN: Temper = { approach: 1, retreat: 1, hold: 1, press: 1, jump: 1, cast: 1, guard: 1, counter: 1, parry: 1, tempo: 1, hurt: 1 };
export interface Nature {
  /** one or two words, and what it means for the player */
  trait: string; how: string;
  /** what can be seen of it in a fight: told about them, never said by them */
  open: string; ahead: string; behind: string; last: string;
  bot: Temper;
}
const t = (o: Partial<Temper>): Temper => ({ ...PLAIN, ...o });

export const NATURE: Record<FighterId, Nature> = {
  gupta: { trait: 'The unbothered', how: 'Waits for your mistake with one hand in his pocket, then answers at once.', open: 'Gupta Ji checks his phone first.', ahead: 'Gupta Ji is not even looking.', behind: 'Gupta Ji puts the phone away.', last: 'The hand almost leaves the pocket.', bot: t({ approach: 0.8, hold: 1.4, counter: 1.35, parry: 1.2, press: 0.9, hurt: 1.5 }) },
  newton: { trait: 'The relentless', how: 'Walks straight at you and does not stop. Give ground and he takes it.', open: 'Newton is already walking.', ahead: 'Newton sees no reason to stop.', behind: 'Newton takes this personally.', last: 'Newton will not let go of a problem.', bot: t({ approach: 1.6, retreat: 0.35, press: 1.4, guard: 0.8, love: 'force', hurt: 1.4 }) },
  einstein: { trait: 'The dreamer', how: 'Drifts away, thinks, and then bends the whole room at once.', open: 'Einstein seems to be somewhere else.', ahead: 'Einstein hums a little Mozart.', behind: 'Einstein starts the thought again.', last: 'Einstein has gone very quiet.', bot: t({ approach: 0.75, retreat: 1.35, hold: 1.5, cast: 1.3, press: 0.9, love: 'field', hurt: 0.8 }) },
  galileo: { trait: 'The stubborn', how: 'Tries the same thing again until it works. Learn it once and use it.', open: 'Galileo picks up something heavy.', ahead: 'Galileo repeats the experiment.', behind: 'Galileo repeats it anyway.', last: 'Galileo takes nothing back.', bot: t({ press: 1.2, retreat: 0.6, cast: 1.15, guard: 0.85, love: 'force', hurt: 1.2 }) },
  raman: { trait: 'The restless', how: 'Never stands still. In, out, and over your head.', open: 'Raman cannot wait to begin.', ahead: 'Raman speeds up.', behind: 'Raman looks for another angle.', last: 'Raman shines brighter.', bot: t({ hold: 0.3, jump: 2.4, approach: 1.25, retreat: 1.3, tempo: 0.8, guard: 0.75, hurt: 1.3 }) },
  archimedes: { trait: 'The immovable', how: 'Holds his ground and lets you come. Every step you take is into his reach.', open: 'Archimedes draws a circle and stands in it.', ahead: 'Archimedes goes back to his circle.', behind: 'Somebody has disturbed the circle.', last: 'Archimedes needs only one good lever.', bot: t({ approach: 0.7, retreat: 0.5, hold: 1.3, press: 1.25, guard: 1.25, parry: 1.2, hurt: 0.9 }) },
  curie: { trait: 'The patient', how: 'Claims the ground piece by piece. The longer it takes, the better for her.', open: 'Curie has all the time she needs.', ahead: 'Curie writes the result down.', behind: 'Curie has worked in worse places.', last: 'Curie keeps going. She always has.', bot: t({ approach: 0.75, retreat: 1.3, cast: 1.3, press: 0.9, guard: 1.15, love: 'field', hurt: 0.8 }) },
  tesla: { trait: 'The showman', how: 'Loves a big moment, and leaves himself open to have one.', open: 'Tesla waits for the lights to go down.', ahead: 'Tesla plays to the gallery.', behind: 'Tesla turns up the voltage.', last: 'Tesla has saved the best for the end.', bot: t({ cast: 1.5, retreat: 1.2, guard: 0.75, counter: 0.85, love: 'force', hurt: 1.5 }) },
  noether: { trait: 'The unshaken', how: 'Lets you attack and gives it back. Think before you hit her guard.', open: 'Noether looks for the symmetry.', ahead: 'Noether finds this quite elegant.', behind: 'Noether changes nothing. It balances out.', last: 'Noether knows what is conserved.', bot: t({ approach: 0.8, guard: 1.4, counter: 1.25, parry: 1.3, press: 0.85, hurt: 0.8 }) },
  aryabhata: { trait: 'The exact', how: 'Keeps one distance and never leaves it. Break it, and you break him.', open: 'Aryabhata measures the distance.', ahead: 'Aryabhata had calculated that.', behind: 'Aryabhata checks the calculation.', last: 'Aryabhata counts what is left.', bot: t({ retreat: 1.45, press: 0.85, cast: 1.25, counter: 1.15, jump: 0.5, hurt: 0.75 }) },
  bhaskara: { trait: 'The playful', how: 'Starts fast and changes the riddle as soon as you have solved it.', open: 'Bhaskara has a riddle for you.', ahead: 'Bhaskara offers a harder one.', behind: 'Bhaskara enjoys a good answer.', last: 'Bhaskara reaches the last verse.', bot: t({ jump: 1.8, approach: 1.25, hold: 0.6, tempo: 0.88, cast: 1.1, hurt: 1.15 }) },
  sushruta: { trait: 'The careful', how: 'Never wastes a movement. Heals when you let him.', open: 'Sushruta studies how you stand.', ahead: 'Sushruta keeps a steady hand.', behind: 'Sushruta steps back to heal.', last: 'Sushruta has treated worse.', bot: t({ guard: 1.3, press: 0.95, cast: 1.15, retreat: 1.15, love: 'field', tempo: 1.1, hurt: 0.55 }) },
  patanjali: { trait: 'The still', how: 'Does nothing for a long time. Then it all arrives together.', open: 'Patanjali breathes in.', ahead: 'Patanjali has not moved.', behind: 'Patanjali breathes out.', last: 'Patanjali is calmer than before.', bot: t({ hold: 2.4, approach: 0.7, jump: 0.3, guard: 1.25, counter: 1.2, cast: 1.2, love: 'force', hurt: 0.7 }) },
  hawking: { trait: 'The fearless', how: 'Bets on wild ideas and laughs when one goes wrong.', open: 'Hawking makes a small bet on this.', ahead: 'Hawking raises the bet.', behind: 'Hawking has beaten longer odds.', last: 'Hawking was given two years once. He took fifty-five.', bot: t({ cast: 1.4, approach: 1.15, guard: 0.8, hold: 0.7, love: 'field', hurt: 1.4 }) },
  ramanujan: { trait: 'The intuitive', how: 'Jumps straight to the answer. There is no pattern to read, so watch his hands.', open: 'Ramanujan already sees the end of it.', ahead: 'Ramanujan fills another page.', behind: 'Ramanujan wipes the slate clean.', last: 'Ramanujan writes faster.', bot: t({ counter: 1.35, cast: 1.3, tempo: 0.82, hold: 0.6, guard: 0.8, press: 0.95, hurt: 1.1 }) },
  ravan: { trait: 'The proud', how: 'Attacks without a break, because he cannot imagine losing.', open: 'Ravan has already calculated your defeat.', ahead: 'Ravan forgets to defend himself.', behind: 'Nine of the ten minds disagree.', last: 'Ravan cannot find this in his data.', bot: t({ press: 1.25, approach: 1.25, retreat: 0.5, cast: 1.15, parry: 1.1, hurt: 1.5 }) },
};
