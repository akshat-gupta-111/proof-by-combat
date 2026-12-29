import type { Audio } from '../audio/audio';
import { icon } from '../combos/hud';
import type { Btn } from '../sim/combos';
import type { Fight } from '../sim/fight';
import type { GameEvent } from '../sim/types';
import { touch, type UI } from '../ui/ui';

/** Held by the neck: the buttons that open his hand, in order, and the time that is left. On a phone the next button also lights up under the thumb. */
export class GripHud {
  private box = document.createElement('div'); private title: HTMLElement; private row: HTMLElement; private bar: HTMLElement; private lit: HTMLElement | null = null; private on_ = false; private shown = -1;
  constructor(private ui: UI, private audio: Audio, private keyOf: (k: Btn) => string) {
    this.box.className = 'combo grip'; this.box.setAttribute('role', 'status'); this.box.innerHTML = '<b></b><div></div><s><u></u></s>'; this.title = this.box.querySelector('b')!; this.row = this.box.querySelector('div')!; this.bar = this.box.querySelector('u')!; document.querySelector('.hud')!.append(this.box);
  }
  tick(f: Fight): void {
    const g = f.boss.grip; if (!g) { if (this.on_) this.close(); return; }
    if (!this.on_) {
      this.on_ = true; this.shown = -1; this.title.textContent = 'Break his grip!'; this.row.innerHTML = g.keys.map((k) => `<i>${icon(k)}${touch.matches ? '' : `<kbd>${this.keyOf(k)}</kbd>`}</i>`).join('');
      this.box.setAttribute('aria-label', `Break his grip. Press ${g.keys.join(', ')}`); this.box.classList.add('on');
    }
    this.bar.style.transform = `scaleX(${Math.max(0, 1 - g.t / g.limit)})`;
    if (g.n !== this.shown) { this.shown = g.n; [...this.row.children].forEach((e, i) => { e.className = i < g.n ? 'hit' : i === g.n ? 'next' : ''; }); this.light(g.keys[g.n]); }
  }
  private light(k: Btn | undefined): void { this.lit?.classList.remove('link'); this.lit = k ? document.querySelector<HTMLElement>(`#pad [data-k=${k}]`) : null; this.lit?.classList.add('link'); }
  close(): void { this.on_ = false; this.light(undefined); this.box.classList.remove('on'); }
  on(e: GameEvent): void {
    const { ui, audio: A } = this;
    if (e.type === 'reach') { A.play('whoosh'); ui.caption('He reaches for your neck', 'Jump, or hit him first', '#ff6a4a', 1); }
    if (e.type === 'grab') { A.play('heavy'); A.play('laugh'); navigator.vibrate?.(60); }
    if (e.type === 'gripkey') { A.play(e.ok ? 'tick' : 'nope'); if (e.ok) navigator.vibrate?.(12); else this.row.animate([{ transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], { duration: 160 }); }
    if (e.type === 'gripend') { A.play(e.free ? 'counter' : 'whoosh'); if (e.free) { A.play('smash'); ui.caption('You broke his grip', 'Now hit him', '#ffc531', 0); } }
  }
}
