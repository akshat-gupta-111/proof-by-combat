import './boss.css';
import type { Audio } from '../audio/audio';
import type { Fight } from '../sim/fight';
import type { GameEvent } from '../sim/types';
import { BOSS } from '../sim/tuning';
import type { UI } from '../ui/ui';
import { emote } from './emotes';

/** The three seals under the final boss's health, his taunts, and the advice his own brother gives. */
export class BossHud {
  private row = document.createElement('div'); private pips: HTMLElement[]; private bubble = document.createElement('div'); private left = 0; private told = 0;
  constructor(private ui: UI, private audio: Audio) {
    this.row.className = 'seals'; this.row.hidden = true; this.row.setAttribute('role', 'img'); this.row.innerHTML = `<span>Nectar</span>${'<i></i>'.repeat(BOSS.seals)}`; this.pips = [...this.row.querySelectorAll('i')];
    this.bubble.className = 'taunt'; this.bubble.innerHTML = '<b></b><em></em>'; document.querySelectorAll('.pl')[1].append(this.row); document.querySelectorAll('.pl')[1].append(this.bubble);
  }
  begin(f: Fight): void { this.row.hidden = !f.mods.boss; this.told = 0; this.show(BOSS.seals); this.bubble.classList.remove('on'); }
  private show(n: number): void { this.pips.forEach((p, i) => { p.classList.toggle('gone', i >= n); p.classList.toggle('pop', i === n && n < this.left); }); this.left = n; this.row.setAttribute('aria-label', `${n} seals left`); }
  tick(f: Fight): void { if (!f.mods.boss) return; const on = f.fighters[1].state === 'flex' && f.phase === 'fight'; if (this.bubble.classList.contains('on') !== on) this.bubble.classList.toggle('on', on); }
  on(e: GameEvent, f: Fight): void {
    if (!f.mods.boss) return; const { ui, audio: A } = this;
    if (e.type === 'round') this.show(BOSS.seals);
    if (e.type === 'fight' && f.round === 1) ui.caption('Vibhishana whispers', 'Strike when he shows off', '#ffd24a', 0);
    if (e.type === 'flex') { const m = emote(e.n); this.bubble.querySelector('b')!.textContent = m.line; this.bubble.querySelector('em')!.textContent = this.told++ < 4 ? 'He is showing off: hit him now!' : m.name; A.play(e.n % 8 === 1 ? 'clap' : e.n % 8 === 4 ? 'chime' : 'laugh'); }
    if (e.type === 'seal') { this.show(e.left); A.play('smash'); A.play('chime'); ui.caption(e.left ? 'Seal broken' : 'The nectar is gone', e.left ? `${e.left} more and he cannot rise` : 'This time he stays down', '#ffd24a', 0); }
    if (e.type === 'reborn') { this.show(0); A.play('boom'); A.play('scene'); ui.announce('A new head rises', 'Break all three seals to stop this', 1900); }
  }
}
