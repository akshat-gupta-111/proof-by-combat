import type { FighterId } from '../sim/types';

/**
 * Trash talk. These lines are jokes written for this game, about real work: nobody ever said them, and nothing here may be shown as a quotation.
 * The science in them has to be true. The four sages stay kind and dignified, and nobody is laughed at for a body, a faith or an illness.
 */
export interface Lines {
  /** before the fight */ open: [string, string];
  /** after landing something big */ hit: [string, string, string];
  /** after taking something big */ hurt: [string, string];
  /** when it is over */ win: [string, string]; lose: string;
}
export const LINES: Record<FighterId, Lines> = {
  gupta: { open: ['Quick fight? I have a build running.', 'I read your documentation. It was short.'], hit: ['Works on my machine.', 'Merged without review.', 'That was a minor update.'], hurt: ['That was not in the ticket.', 'Okay, who pushed that?'], win: ['Closing this issue as resolved.', 'I did that with one hand. The other one is busy.'], lose: 'Let me restart and try again.' },
  newton: { open: ['You are about to fall for me. Everyone does.', 'Every action has a reaction. Yours will be regret.'], hit: ['Equal and opposite? Not today.', 'Feel the gravity of your situation.', 'That was force. You supply the acceleration.'], hurt: ['I felt that. It was proportional to your mass.', 'I have been hit by better apples.'], win: ['You remain at rest. That is my first law.', 'What goes up must come down. You just skipped a step.'], lose: 'I have been moved by an external force.' },
  einstein: { open: ['This will be quick for me and very long for you.', 'Time is relative. Yours is nearly up.'], hit: ['Did that feel slow? It was not.', 'Mass, energy, and a little bit of ouch.', 'You bend nicely. So does space.'], hurt: ['From my frame, that hurt.', 'Ah. A thought experiment gone wrong.'], win: ['Relatively speaking, you lost.', 'I would explain it simply, but you are lying down.'], lose: 'I must have dropped a sign somewhere.' },
  galileo: { open: ['I have dropped heavier things than you.', 'I look at the evidence. It is not in your favour.'], hit: ['Heavy or light, you all land together.', 'Observed, and recorded.', 'And yet you move. Backwards.'], hurt: ['I shall need to repeat that. Without me in it.', 'I have had worse reviews.'], win: ['The experiment has a clear result.', 'You orbit me now.'], lose: 'I still say I was right.' },
  raman: { open: ['Prepare to see the light. In every colour.', 'Why is the sea blue? Because it saw me fight.'], hit: ['Consider yourself scattered.', 'You changed colour. My favourite effect.', 'One in ten million gets through. That one did.'], hurt: ['A small shift. I will measure it.', 'That was not very bright.'], win: ['Brilliant. I mean me.', 'I had already booked my victory ticket.'], lose: 'I seem to have lost some energy on the way.' },
  archimedes: { open: ['Give me a place to stand, and give yourself some room.', 'I moved a whole ship by hand. You look lighter.'], hit: ['Eureka! It was your chin.', 'That is what I call leverage.', 'You displaced quite a lot of air.'], hurt: ['Please do not stand on my circles.', 'That has upset my balance.'], win: ['You sank. You were denser than you looked.', 'I am off to have a bath.'], lose: 'My own lever, used against me.' },
  curie: { open: ['I stirred a tonne of ore by hand. You are a short break.', 'Two Nobel Prizes. How many did you bring?'], hit: ['You are positively glowing.', 'Half of you is still standing. Give it time.', 'I have handled more dangerous things before lunch.'], hurt: ['Interesting. I will write that down.', 'The shed was colder than that.'], win: ['Nothing to fear. It is only a result.', 'You have decayed rather quickly.'], lose: 'Then I will simply work longer.' },
  tesla: { open: ['Watch closely. This part is shocking.', 'I alternate. You had better, too.'], hit: ['Watt was that? That was me.', 'Resistance is futile. I measured it.', 'You conduct yourself very well.'], hurt: ['A poor connection, nothing more.', 'I have sat beside bigger sparks with a book.'], win: ['You have been grounded.', 'The future is mine. The bill is yours.'], lose: 'Somebody has pulled the plug.' },
  noether: { open: ['For every symmetry something is conserved. Not you, though.', 'I shall be brief. Your chances are.'], hit: ['Your energy was conserved. In the floor.', 'Elegant, was it not?', 'I have generalised your defeat.'], hurt: ['Very well. That goes on both sides.', 'You broke the symmetry. Rude.'], win: ['The proof is left as an exercise for the loser.', 'It all follows from first principles.'], lose: 'So there was an exception after all.' },
  aryabhata: { open: ['I have calculated when this ends. It is soon.', 'The Earth turns. Try to keep up.'], hit: ['Exactly as computed.', 'Your place value has just dropped.', 'The angle was right. I have a table for it.'], hurt: ['A rounding error.', 'I will correct for that.'], win: ['Your shadow has passed. It was only an eclipse.', 'The answer agrees to four decimal places.'], lose: 'The heavens will hear about this.' },
  bhaskara: { open: ['A riddle: two fighters enter. How many leave smiling?', 'Tell me quickly, clever one: who is about to lose?'], hit: ['That was the easy question.', 'Carry the one. And yourself.', 'Now solve for “ouch”.'], hurt: ['A fine answer! Here is a harder one.', 'You have done your homework.'], win: ['Do not be sad. The next riddle is easier.', 'Divide anything by zero, and there I am.'], lose: 'Beautifully solved, my friend.' },
  sushruta: { open: ['This may sting a little.', 'I have a hundred instruments. Choose one.'], hit: ['Breathe in. Now you may complain.', 'That was the preparation.', 'A steady hand. It is all in the practice.'], hurt: ['I can treat that.', 'I have stitched up worse before breakfast.'], win: ['Rest, water, and no more duels this week.', 'The operation was a success.'], lose: 'Then today I am the patient.' },
  patanjali: { open: ['You seem tense.', 'First we sit. Then you fall.'], hit: ['Let that go.', 'Notice the feeling. Then notice the floor.', 'You were thinking too loudly.'], hurt: ['It passes.', 'A thought came and went. So did your fist.'], win: ['Lie still. You are doing very well.', 'Now you have found your balance.'], lose: 'Even this is only a wave.' },
  hawking: { open: ['I gave a party for time travellers. You were not invited either.', 'I bet you lose. I do not always win my bets.'], hit: ['Nothing escapes. Well, almost nothing.', 'You are past the event horizon now.', 'That was brief. It is a history of you.'], hurt: ['I should not have bet on that.', 'Even black holes leak a little.'], win: ['I would send you an invitation, but you have already missed it.', 'Your information may be lost. We are still arguing about it.'], lose: 'Fine. I owe you a magazine subscription.' },
  ramanujan: { open: ['I have the answer. You can work out the question.', 'You look like a dull number. Prove me wrong.'], hit: ['It converges. On you.', 'I did skip a few steps.', 'There are two ways to do that. I know both.'], hurt: ['Unexpected. I like it.', 'One term too many.'], win: ['The proof? You are lying in it.', 'You were the sum of all my parts.'], lose: 'That one was not in my notebook.' },
  ravan: { open: ['Ten heads, and not one of them is worried.', 'I have already simulated this. You cried.'], hit: ['All ten of me enjoyed that.', 'As predicted, with full confidence.', 'Add that to my training data.'], hurt: ['Which of my heads was watching?', 'That was not in any of my data.'], win: ['You have been out-read, out-thought and outnumbered.', 'I shall remember you for one whole second.'], lose: 'Ten heads, and nobody saw that coming.' },
};

type Talk = [FighterId, string][];
/** rivals who have something to settle: who speaks, and what they say. Shown in this order before the first round. */
const ARGUMENTS: Partial<Record<`${FighterId}/${FighterId}`, Talk>> = {
  'newton/einstein': [['newton', 'Gravity is a force.'], ['einstein', 'It is a curve. You were close, for 1687.']],
  'newton/galileo': [['galileo', 'You used my idea.'], ['newton', 'I stood on your shoulders. Now I am standing on the rest of you.']],
  'newton/bhaskara': [['bhaskara', 'I wrote that the Earth attracts. In verse.'], ['newton', 'I wrote it with an inverse square.']],
  'newton/hawking': [['hawking', 'I had your old job at Cambridge.'], ['newton', 'And I would like the chair back.']],
  'newton/ramanujan': [['newton', 'Where is your proof?'], ['ramanujan', 'Where is your intuition?']],
  'newton/tesla': [['newton', 'You will come down to earth.'], ['tesla', 'I am always properly earthed.']],
  'einstein/tesla': [['tesla', 'I think curved space is nonsense.'], ['einstein', 'Then why are you walking in circles?']],
  'einstein/noether': [['einstein', 'You tidied up my theory. Thank you.'], ['noether', 'You are welcome. I am here to tidy up the rest.']],
  'einstein/curie': [['curie', 'You stopped to think on a glacier in 1913. We nearly lost you.'], ['einstein', 'I was wondering how it feels to fall. Will you show me?']],
  'einstein/hawking': [['einstein', 'I had my doubts about black holes.'], ['hawking', 'Step a little closer and I will clear them up.']],
  'einstein/gupta': [['einstein', 'Time is relative.'], ['gupta', 'Tell that to my deadline.']],
  'galileo/aryabhata': [['galileo', 'The Earth moves! I was put on trial for it.'], ['aryabhata', 'I said that it turns eleven centuries earlier. Nobody minded much.']],
  'galileo/archimedes': [['galileo', 'I have read all of your work.'], ['archimedes', 'Then you know where the lever goes.']],
  'galileo/hawking': [['hawking', 'I was born 300 years to the day after you died.'], ['galileo', 'I hope you brought a present.']],
  'raman/ramanujan': [['raman', 'People keep mixing us up.'], ['ramanujan', 'After today there will be a simple test. One of us is lying down.']],
  'raman/curie': [['raman', 'We share a birthday, the seventh of November.'], ['curie', 'Good. I have brought you a surprise.']],
  'raman/einstein': [['raman', 'I showed that light comes in packets.'], ['einstein', 'I know. I ordered them in 1905.']],
  'archimedes/aryabhata': [['archimedes', 'Pi lies between two fractions.'], ['aryabhata', 'Sixty-two thousand eight hundred and thirty-two over twenty thousand. Approximately.']],
  'archimedes/ramanujan': [['archimedes', 'I needed ninety-six sides to pin down pi.'], ['ramanujan', 'I needed one line.']],
  'archimedes/newton': [['archimedes', 'I had a bath and changed science.'], ['newton', 'I sat under a tree. It is less splashing.']],
  'curie/sushruta': [['sushruta', 'Let me look at those burns.'], ['curie', 'After the fight, doctor. You will have some, too.']],
  'curie/tesla': [['curie', 'I worked in a shed with a leaking roof.'], ['tesla', 'I had a shed as well. Mine had lightning in it.']],
  'noether/ramanujan': [['noether', 'A theorem needs a reason.'], ['ramanujan', 'Mine have reasons. They arrive later, by post.']],
  'noether/gupta': [['noether', 'Nothing is ever truly lost.'], ['gupta', 'You have never deleted a production database.']],
  'aryabhata/bhaskara': [['bhaskara', 'I grew up on your work, sir.'], ['aryabhata', 'Then you know what comes next.']],
  'sushruta/patanjali': [['patanjali', 'Pain is only a wave in the mind.'], ['sushruta', 'And yet they all come to see me afterwards.']],
  'patanjali/ravan': [['ravan', 'I have read every book on stillness.'], ['patanjali', 'And still you cannot stop talking.']],
  'hawking/ramanujan': [['hawking', 'I looked for one equation for everything.'], ['ramanujan', 'I have about four thousand. Take your pick.']],
  'hawking/ravan': [['hawking', 'I did warn everybody about you.'], ['ravan', 'I read the warning. I found it flattering.']],
  'hawking/gupta': [['gupta', 'Your computer spoke for you? Mine mostly complains.'], ['hawking', 'Mine had better lines.']],
  'gupta/newton': [['newton', 'An apple changed my life.'], ['gupta', 'Same. Mine came with a charger.']],
  'gupta/ravan': [['ravan', 'I know everything you will ever write.'], ['gupta', 'Great. Then you can fix my bugs.']],
  'gupta/aryabhata': [['aryabhata', 'My digits go up to nine.'], ['gupta', 'I get by with two of them.']],
};
/** what two fighters say to each other before the first round, left side first where nobody has a special reason to begin */
export function argument(a: FighterId, b: FighterId, n = 0): [side: 0 | 1, line: string][] {
  const T = a === b ? null : ARGUMENTS[`${a}/${b}`] ?? ARGUMENTS[`${b}/${a}`];
  if (T) return T.map(([who, line]) => [who === a ? 0 : 1, line]);
  if (a === b) return [[0, 'I was here first.'], [1, 'That is exactly what I was going to say.']];
  return [[0, LINES[a].open[n % 2]], [1, LINES[b].open[(n >> 1) % 2]]];
}
/** a hand that never deals the same card twice running */
export class Deck {
  private i = new Map<string, number>();
  constructor(private start: () => number = Math.random) {}
  next(key: string, of: readonly string[]): string { const k = this.i.get(key) ?? Math.floor(this.start() * of.length); this.i.set(key, k + 1); return of[k % of.length]; }
}
