import type { ComboId } from '../sim/combos';

/** What the combos are called and what they teach. `does` describes the code in `Fight.finishCombo`. */
export const COMBO_INFO: Record<ComboId, { name: string; formula: string; does: string; real: string }> = {
  impulse: { name: 'Impulse', formula: 'F · Δt = Δp', does: 'Throws the rival across the arena.', real: 'The same push for longer gives more momentum.' },
  escape: { name: 'Escape velocity', formula: 'v = √(2GM / r)', does: 'Sends the rival high into the air.', real: 'Leave the Earth at 11.2 km/s and you never fall back.' },
  slow: { name: 'Time dilation', formula: 't′ = γ t', does: 'Slows the rival’s clock for two seconds.', real: 'A moving clock runs slow. Satellite navigation has to allow for it.' },
  orbit: { name: 'Centripetal swing', formula: 'F = m v² / r', does: 'Swings the rival round to your other side.', real: 'Anything that turns in a circle is pulled towards the middle.' },
  induct: { name: 'Induction', formula: 'ε = −dΦ/dt', does: 'Moves a quarter of a bar of energy from the rival to you.', real: 'A changing magnetic field drives a current. Every power station uses it.' },
  tidal: { name: 'Spaghettification', formula: 'Δg ≈ 2GMr / d³', does: 'Pulls the rival in and stretches them up into the air.', real: 'Close to a black hole your feet are pulled much harder than your head. Hawking compared the result to spaghetti.' },
  paradox: { name: 'Information paradox', formula: 'S = A / 4', does: 'Swallows some of the rival’s ultimate charge.', real: 'If a black hole evaporates, what happens to the information that fell in? Physicists still argue about it.' },
  partition: { name: 'Partitions', formula: 'p(4) = 5', does: 'Splits the rival’s strength: their blows are weaker for three seconds.', real: 'Four can be written as a sum in five ways. With Hardy, Ramanujan found how fast that number grows.' },
  nested: { name: 'Nested roots', formula: '3 = √(1 + 2√(1 + …))', does: 'Pays for itself: more energy comes back than it costs.', real: 'Ramanujan set this endless root as a puzzle in 1911. The answer is simply 3.' },
  unify: { name: 'Grand unification', formula: 'F ∪ B ∪ S', does: 'All three laws at once: the hardest hit of the six.', real: 'Physicists still look for one theory behind all the forces.' },
};
