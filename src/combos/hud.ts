import './combos.css';
import type { Audio } from '../audio/audio';
import { COMBO_INFO } from '../meta/combos';
import type { Fight } from '../sim/fight';
import { ALL, open, type Btn, type Combo, type ComboId } from '../sim/combos';
import type { FighterId, GameEvent, Side } from '../sim/types';
import { touch, type UI } from '../ui/ui';

/** how often each combo has been finished; a combo counts as learned after LEARN times */
export type Learned = Partial<Record<ComboId, number>>;
const LEARN = 2;
export const known = (l: Learned, id: ComboId): boolean => (l[id] ?? 0) >= LEARN;
export const icon = (k: Btn): string => (k === 'strike' ? '<span class="g fist"></span>' : `<span class="g ${k}"></span>`);
export const pattern = (c: Combo): string => `<span class="combo-keys">${c.keys.map(icon).join('')}</span>`;

/**
 * Shows the combo being played and the button that comes next. While a combo is still new, time almost stops after each blow
 * so that there is time to read. That help is for solo matches only; the Fight itself never knows about it.
 */
export class ComboHud {
  private box: HTMLElement; private cells: HTMLElement[]; private title: HTMLElement; private btn: Record<Btn, HTMLElement>;
  private key = ''; private next: Btn | null = null; private held = 0; private rest = 0; private step = ''; private showT = 0;

  constructor(private ui: UI, private audio: Audio, private learned: () => Learned, private keyOf: (k: Btn) => string) {
    this.box = document.createElement('div'); this.box.className = 'combo'; this.box.setAttribute('aria-hidden', 'true'); this.box.innerHTML = `<b></b><div>${'<i></i>'.repeat(4)}</div>`; document.querySelector('.hud')!.append(this.box);
    this.title = this.box.querySelector('b')!; this.cells = [...this.box.querySelectorAll('i')]; const q = (k: string) => document.querySelector<HTMLElement>(`#pad [data-k=${k}]`)!;
    this.btn = { strike: q('strike'), force: q('force'), field: q('field'), frame: q('frame') };
  }

  /** the combo to teach: one that still fits, the least practised first */
  private aim(chain: readonly Btn[], energy: number, id: FighterId): Combo | null { const l = this.learned(); return open(chain, id).filter((c) => energy >= c.cost - 10).sort((a, b) => (l[a.id] ?? 0) - (l[b.id] ?? 0) || ALL.indexOf(a) - ALL.indexOf(b))[0] ?? null; }

  /** Called every frame. Returns true while time should crawl. */
  tick(f: Fight, you: Side, real: number, teach: boolean): boolean {
    const me = f.fighters[you], live = f.phase === 'fight' && !f.clash && !f.scene, linked = live && me.link > 0 && me.landed && me.chain.length > 0;
    const c = linked ? this.aim(me.chain, me.energy, me.id) : null, step = c ? c.id + me.chain.length + ':' + me.castId : '';
    this.rest = Math.max(0, this.rest - real); this.showT = Math.max(0, this.showT - real);
    if (c) this.draw(c, me.chain.length); else if (this.showT <= 0) this.hide();
    if (!c || !teach || known(this.learned(), c.id) || this.rest > 0) { if (this.held > 0 && !linked) this.miss(me.chain.length); this.step = step; return false; }
    if (step !== this.step) { this.step = step; this.held = 0; this.audio.play('tick'); }
    this.held += real; if (this.held > 2.4) { this.miss(0); return false; }
    return true;
  }
  /** the hint was not taken: leave the player in peace for a while */
  private miss(n: number): void { this.held = 0; if (!n) this.rest = 7; }

  private draw(c: Combo, n: number): void {
    const key = c.id + n; if (key === this.key) return; this.key = key; this.showT = 0.35; const l = this.learned()[c.id] ?? 0;
    this.title.textContent = COMBO_INFO[c.id].name; this.box.classList.add('on'); this.box.classList.toggle('new', l < LEARN); this.box.classList.remove('done');
    this.cells.forEach((e, i) => { e.innerHTML = icon(c.keys[i]) + (touch.matches ? '' : `<kbd>${this.keyOf(c.keys[i])}</kbd>`); e.className = i < n ? 'hit' : i === n ? 'next' : ''; });
    this.mark(c.keys[n]);
  }
  private mark(k: Btn | null): void { if (this.next === k) return; if (this.next) this.btn[this.next].classList.remove('link'); this.next = k; if (k) this.btn[k].classList.add('link'); }
  private hide(): void { if (!this.key) return; this.key = ''; this.mark(null); this.box.classList.remove('on', 'done'); }
  reset(): void { this.showT = 0; this.held = this.rest = 0; this.step = ''; this.hide(); }

  on(e: GameEvent, you: Side, count: boolean): void {
    if (e.type === 'round') this.reset();
    if (e.type !== 'combo') return; const I = COMBO_INFO[e.id], mine = e.side === you; this.audio.play('counter'); this.audio.play('heavy');
    const l = this.learned(), n = (l[e.id] ?? 0) + (mine && count ? 1 : 0), fresh = mine && count && n === LEARN;
    this.ui.caption(fresh ? 'Combo learned!' : I.formula, I.name, '#ffc531', e.side);
    if (mine) { if (count) l[e.id] = n; this.held = 0; this.rest = 0; this.key = 'done'; this.showT = 0.8; this.mark(null); this.box.classList.add('done'); this.cells.forEach((q) => { q.className = 'hit'; }); navigator.vibrate?.(35); }
  }
}
