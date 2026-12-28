import type { ComboId } from '../sim/combos';

/** What the six combos are called and what they teach. `does` describes the code in `Fight.finishCombo`. */
export const COMBO_INFO: Record<ComboId, { name: string; formula: string; does: string; real: string }> = {
  impulse: { name: 'Impulse', formula: 'F · Δt = Δp', does: 'Throws the rival across the arena.', real: 'The same push for longer gives more momentum.' },
  escape: { name: 'Escape velocity', formula: 'v = √(2GM / r)', does: 'Sends the rival high into the air.', real: 'Leave the Earth at 11.2 km/s and you never fall back.' },
  slow: { name: 'Time dilation', formula: 't′ = γ t', does: 'Slows the rival’s clock for two seconds.', real: 'A moving clock runs slow. Satellite navigation has to allow for it.' },
  orbit: { name: 'Centripetal swing', formula: 'F = m v² / r', does: 'Swings the rival round to your other side.', real: 'Anything that turns in a circle is pulled towards the middle.' },
  induct: { name: 'Induction', formula: 'ε = −dΦ/dt', does: 'Moves a quarter of a bar of energy from the rival to you.', real: 'A changing magnetic field drives a current. Every power station uses it.' },
  unify: { name: 'Grand unification', formula: 'F ∪ B ∪ S', does: 'All three laws at once: the hardest hit of the six.', real: 'Physicists still look for one theory behind all the forces.' },
};
