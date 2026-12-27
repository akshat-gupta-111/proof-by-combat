import './spirit.css';
import type { Audio } from '../audio/audio';
import type { Fight } from '../sim/fight';
import { SPIRIT } from '../sim/spirit';
import type { GameEvent, Side } from '../sim/types';
import { touch, type UI } from '../ui/ui';

/**
 * Everything the player sees and hears of fighting spirit, apart from the 3D effects (`fx.ts`).
 * It adds its own elements next to the HUD's and reads the fight; nothing here changes it.
 */
export class SpiritHud {
  private box: HTMLElement[]; private bar: HTMLElement[]; private word: HTMLElement[]; private ult: HTMLElement; private now: HTMLElement; private ask: HTMLElement;
  private seen: (number | string)[] = ['', '', '', '']; private told = false;

  constructor(private ui: UI, private audio: Audio) {
    const make = (cls: string, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; return e; };
    this.box = [...document.querySelectorAll<HTMLElement>('.pl')].map((p) => { const e = make('spirit', '<div class="tube"><i></i></div><b></b>'); p.querySelector('.hp')!.after(e); return e; });
    this.bar = this.box.map((e) => e.querySelector('i')!); this.word = this.box.map((e) => e.querySelector('b')!);
    this.ult = document.querySelector<HTMLElement>('.lw.ult')!; this.now = document.createElement('em'); this.now.className = 'now'; this.now.setAttribute('aria-hidden', 'true'); this.ult.append(this.now);
    this.ask = make('spirit-ask'); document.querySelector('.hud')!.append(this.ask);
  }

  /** called every frame: touches the page only when something visible changed */
  tick(f: Fight, you: Side): void {
    const s = f.spirit, on = f.phase === 'fight' && !f.clash;
    for (const i of [0, 1] as const) {
      const lit = s.lit(i), k = Math.round((lit ? s.fire[i] / SPIRIT.time : s.full[i] / 100) * 100), st = lit ? 'lit' : s.ready(i) ? 'ready' : '';
      if (this.seen[i] !== k) { this.seen[i] = k; this.bar[i].style.transform = `scaleX(${k / 100})`; }
      if (this.seen[i + 2] !== st) { this.seen[i + 2] = st; this.box[i].className = `spirit ${st}`; this.word[i].textContent = lit ? 'On fire' : st ? 'Spirit' : ''; }
    }
    const me = f.fighters[you], can = on && s.ready(you), held = can && s.pinned(me), show = held || (can && me.ult < 100);
    this.flag(this.ult, 'spirited', show); this.flag(this.ult, 'pinned', held); this.flag(this.ask, 'on', held);
    if (show) { const t = held ? 'Break free' : 'Ignite'; if (this.now.textContent !== t) this.now.textContent = t; }
  }
  private flag(e: HTMLElement, c: string, on: boolean): void { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); }

  on(e: GameEvent, you: Side, two: boolean): void {
    if (e.type === 'round') { const key = this.ult.querySelector('kbd')?.textContent || '4'; this.ask.innerHTML = touch.matches ? 'Break free!' : 'Break free! <kbd></kbd>'; const k = this.ask.querySelector('kbd'); if (k) k.textContent = key; return; }
    if (e.type !== 'spirit') return; const mine = e.side === you, A = this.audio;
    if (e.what === 'ready') { A.play(mine ? 'right' : 'tick'); if (mine && !this.told && !two) { this.told = true; this.ui.caption('Spirit full', 'Ultimate button!', '#ffc531', you); } }
    else if (e.what === 'break') { A.play('boom'); A.play('parry'); this.ui.caption('Unbroken!', 'Breaks free', '#ffd75e', e.side); if (mine) navigator.vibrate?.(60); }
    else if (e.what === 'ignite') { A.play('ult'); A.play('heavy'); this.ui.caption('Fighting spirit!', 'On fire', '#ff9a4a', e.side); }
  }
}
