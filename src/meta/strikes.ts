import type { FighterId } from '../sim/types';

/** What each character fights with at close range, and why it is theirs. The numbers are in `STRIKES` in tuning.ts. */
export const STRIKE_TEXT: Record<FighterId, { tool: string; moves: string; real: string }> = {
  gupta: { tool: 'One free hand', moves: 'Backhand, push kick and roundhouse. The other hand never leaves the pocket.', real: 'Nothing historical about it. He just finds it comfortable.' },
  newton: { tool: 'A glass prism', moves: 'Prism thrust, prism sweep and a downward cut.', real: 'With prisms he showed around 1666 that white light is a mixture of colours.' },
  einstein: { tool: 'A violin bow', moves: 'A light thrust, an up-bow and a long down-bow. Good reach.', real: 'He learned the violin as a child and played it all his life.' },
  galileo: { tool: 'His telescope', moves: 'Poke, swing and a heavy overhead blow. A little slow, with good reach.', real: 'He built his own telescopes from 1609 and saw four moons circle Jupiter.' },
  raman: { tool: 'A pocket spectroscope', moves: 'Three quick, short jabs. The fastest hands, with less behind the last one.', real: 'On the ship home in 1921 he studied the blue of the sea with a pocket spectroscope and a Nicol prism.' },
  archimedes: { tool: 'His sighting rod', moves: 'Thrust, sweep and a two-handed swing. Long, a little slower, and it pushes far.', real: 'In The Sand Reckoner he measures the width of the Sun with a small cylinder on a long rod.' },
  curie: { tool: 'An iron stirring rod', moves: 'Two swings and an overhead blow with the longest reach of all, a shade slower than the rest.', real: 'To find radium she stirred boiling pitchblende with an iron rod, for hours at a time.' },
  tesla: { tool: 'A lamp without wires', moves: 'Two light, quick touches, then nearly all the force in the third hit.', real: 'In his lectures of the 1890s he held glowing tubes that no wire was attached to.' },
  noether: { tool: 'A piece of chalk', moves: 'A stroke, its mirror image and a line through both. Quick.', real: 'She taught by thinking aloud at the blackboard, fast and with passion.' },
  aryabhata: { tool: 'The shanku, a gnomon', moves: 'Straight lines like a shadow at noon, then one long arc.', real: 'The Aryabhatiya works out distances from the shadow of an upright stick, the shanku.' },
  bhaskara: { tool: 'The phalaka, a board instrument', moves: 'Edge, face and a wide turn that pushes far.', real: 'He designed the phalaka yantra, a board with a pin and an arm that reads the time from the height of the Sun.' },
  sushruta: { tool: 'The svastika yantra, cross-shaped forceps', moves: 'Three precise touches of equal weight. Fast, short and with little push.', real: 'The Sushruta Samhita describes 24 of these forceps, with jaws named after animals and birds.' },
  patanjali: { tool: 'Open palms', moves: 'Little damage and a strong push: he moves a rival away more than he hurts them.', real: 'Ahimsa, doing no harm, is the first of the yamas in his Yoga Sutras.' },
  hawking: { tool: 'His wheelchair', moves: 'It drives in, swings its whole weight round, and rises on its back wheels to come down. It pushes far.', real: 'He drove it himself, fast, and friends tell of toes that were in the way. From 1985 he spoke through its computer.' },
  ramanujan: { tool: 'A school slate', moves: 'Edge, face and a stroke from above. Quick, with a lighter finish.', real: 'Paper was expensive, so he worked on a slate, wiped it with his elbow and wrote down only the results.' },
  ravan: { tool: 'Bare hands, twenty of them', moves: 'Jab, backhand and a heavy finish, all with ordinary reach.', real: 'The Ramayana gives him ten heads and twenty arms.' },
};
