import { pattern } from '../combos/hud';
import { COMBO_INFO } from '../meta/combos';
import { ALL } from '../sim/combos';
import { NAME } from '../meta/roster';

/** Extra sections for the shared sheets, kept out of `ui.ts` so that several people can add to one sheet at once. */
export function extend(label: string, sheet: HTMLElement): void {
  if (label !== 'How to play') return;
  const how = sheet.querySelector('.how'); if (!how) return;
  how.querySelector('.stats')?.insertAdjacentHTML('beforebegin', `<p class="spirit-how"><strong>Fighting spirit</strong> is the thin gold bar under your health. It fills as you take hits, and faster when you counter or parry. Once it is full, the ultimate button does one of two things. While you are being hit, you break free. On your feet, you ignite: for six seconds you hit harder, recover energy faster and win back health with every hit. If your ultimate is ready, the button fires that first.</p><p class="spirit-how"><strong>Experience</strong> belongs to Gupta Ji. Every solo fight earns some, wins the most. Each level makes him hit a little harder, up to a quarter more at level 20, and blue light takes him over in stages, from his eyes to all of him. It never counts in two-player matches.</p><div class="combos"><p><strong>Combos</strong>: six are the same for everybody, and some scientists have two of their own. Start with a strike, then press the next button as each blow lands. A guard or a miss ends the pattern. In solo matches time slows down to show you the next button until you have finished a combo twice.</p><ul>${ALL.map((c) => `<li>${pattern(c)}<div><b>${COMBO_INFO[c.id].name}</b>${c.who ? ` <small>only ${NAME[c.who]}</small>` : ''}<br>${COMBO_INFO[c.id].does} <em>${COMBO_INFO[c.id].real}</em></div></li>`).join('')}</ul></div>`);
}
