import './boss.css';
import type { Audio } from '../audio/audio';
import type { Fight } from '../sim/fight';
import type { GameEvent } from '../sim/types';
import { BOSS } from '../sim/tuning';
import type { UI } from '../ui/ui';
import { emote } from './emotes';
import { GripHud } from './grip';
import type { Btn } from '../sim/combos';
import { paintFace } from '../ui/faces';

/** The three seals under the final boss's health, his taunts, and the advice his own brother gives. */
export class BossHud {
  private row = document.createElement('div'); private pips: HTMLElement[]; private bubble = document.createElement('div'); private left = 0; private told = 0; private grip: GripHud; private ten = false; private face = [...document.querySelectorAll<HTMLElement>('.pl .face')];
  constructor(private ui: UI, private audio: Audio, keyOf: (k: Btn) => string) {
    this.grip = new GripHud(ui, audio, keyOf);
    this.row.className = 'seals'; this.row.hidden = true; this.row.setAttribute('role', 'img'); this.row.innerHTML = `<span>Nectar</span>${'<i></i>'.repeat(BOSS.seals)}`; this.pips = [...this.row.querySelectorAll('i')];
    this.bubble.className = 'taunt'; this.bubble.innerHTML = '<b></b><em></em>'; document.querySelectorAll('.pl')[1].append(this.row); document.querySelectorAll('.pl')[1].append(this.bubble);
  }
  /** the portrait beside his health: a man, or all ten */
  private portrait(f: Fight, side: number, ten: boolean): void { if (f.fighters[side].id !== 'ravan') return; const e = this.face[side]; if (ten) { delete e.dataset.face; e.style.backgroundImage = 'url(/faces/ravan-ten.webp)'; } else paintFace(e, 'ravan'); }
  begin(f: Fight): void { if (!this.ten && f.fighters.some((p) => p.id === 'ravan')) { this.ten = true; new Image().src = '/faces/ravan-ten.webp'; } this.grip.close(); this.row.hidden = !f.mods.boss; this.told = 0; this.show(BOSS.seals); this.bubble.classList.remove('on'); }
  /** for viewers who came late: what earlier events would have shown */
  catchUp(f: Fight): void { for (const p of f.fighters) this.portrait(f, p.side, p.form > 0); if (f.mods.boss) { this.left = f.boss.seals; this.show(f.boss.seals); } }
  private show(n: number): void { this.pips.forEach((p, i) => { p.classList.toggle('gone', i >= n); p.classList.toggle('pop', i === n && n < this.left); }); this.left = n; this.row.setAttribute('aria-label', `${n} seals left`); }
  tick(f: Fight): void { if (!f.mods.boss) return; this.grip.tick(f); const on = f.fighters[1].state === 'flex' && f.phase === 'fight'; if (this.bubble.classList.contains('on') !== on) this.bubble.classList.toggle('on', on); }
  on(e: GameEvent, f: Fight): void {
    const { ui, audio: A } = this;
    if (e.type === 'round') for (const p of f.fighters) this.portrait(f, p.side, false);
    if (e.type === 'form') { this.portrait(f, e.side, true); A.play('roar'); ui.caption('Kāmarūpa: any shape at will', 'Dashanan', '#ffb03a', e.side); }
    if (!f.mods.boss) return; this.grip.on(e);
    if (e.type === 'wake') { A.play('clap'); A.play('roar'); if (!e.again) { ui.line('नमः शिवाय', 'namaḥ śivāya', 1); A.chant('namaḥ śivāya namaḥ śivāya', 'ravan', 0.5); } setTimeout(() => { if (f.boss.wake || f.fighters[1].form > 0) this.portrait(f, 1, true); }, e.again ? 300 : 700); }
    if (e.type === 'wakeEnd') { A.play('stomp'); A.play('roar'); ui.announce('Dashanan', 'Ten faces, twenty arms', 1500); }
    if (e.type === 'giant') { A.play('roar'); ui.caption('Kāmarūpa: any shape at will', 'Jump the waves', '#ff8a3a', 1); }
    if (e.type === 'impact' && e.kind === 'quake') { A.play('stomp'); navigator.vibrate?.(30); }
    if (e.type === 'round') this.show(BOSS.seals);
    if (e.type === 'fight' && f.round === 1) ui.caption('Vibhishana whispers', 'Strike when he shows off', '#ffd24a', 0);
    if (e.type === 'flex') { const m = emote(e.n); this.bubble.querySelector('b')!.textContent = f.fighters[1].form > 0 ? m.line : m.man ?? m.line; this.bubble.querySelector('em')!.textContent = this.told++ < 4 ? 'He is showing off: hit him now!' : m.name; A.play(e.n % 8 === 1 ? 'clap' : e.n % 8 === 4 ? 'chime' : 'laugh'); }
    if (e.type === 'seal') { this.show(e.left); A.play('smash'); A.play('chime'); ui.caption(e.left ? 'Seal broken' : 'The nectar is gone', e.left ? `${e.left} more and he cannot rise` : 'This time he stays down', '#ffd24a', 0); }
    if (e.type === 'reborn') { this.show(0); A.play('boom'); A.play('scene'); ui.announce('The nectar holds him', 'Break all three seals to stop this', 1900); }
  }
}
