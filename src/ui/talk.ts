import type { Fight } from '../sim/fight';
import type { FighterId, GameEvent, Side } from '../sim/types';
import { argument, Deck, LINES } from '../meta/banter';
import { NAME } from '../meta/roster';
import { INTRO } from '../sim/tuning';

/** Seconds: how long a bubble stays, the pause between two during a fight, and when the second line of an argument follows. */
const STAY = 2.7, REST = 6.5, REPLY = INTRO.each;
/** Speech bubbles for the trash talk in meta/banter.ts. There is one bubble a side, made once; the page is touched only when somebody speaks. */
export class Talk {
  private box: HTMLElement[]; private quiet = 0; private queue: { at: number; side: Side; line: string }[] = []; private n = Math.floor(Math.random() * 8); private deck = new Deck(); private low = [false, false];
  /** `hud` is the part of the page over the picture, so that on a phone the bubbles stay clear of the buttons */
  constructor(hud: HTMLElement) { this.box = [0, 1].map((i) => { const e = document.createElement('p'); e.className = `talk ${i ? 'r' : 'l'}`; e.setAttribute('aria-live', 'off'); hud.append(e); return e; }); }

  /** settles what they will argue about; gives the side that begins */
  begin(f: Fight): Side { this.plan = argument(f.fighters[0].id, f.fighters[1].id, this.n++); this.hush(); this.quiet = 0; this.low = [false, false]; return this.plan[0][0]; }
  private plan: [Side, string][] = [];
  hush(): void { this.queue.length = 0; for (const b of this.box) for (const a of b.getAnimations()) a.cancel(); }
  /** a line about the rival is on screen in the same corner */
  hold(s: number): void { this.quiet = Math.max(this.quiet, s); }
  /** the argument follows the fight's own clock, so that it stays with the close-ups on a slow computer too */
  tick(real: number, f: Fight): void { this.quiet -= real; if (this.queue.length && this.queue[0].at <= f.phaseT) { const q = this.queue.shift()!; this.show(q.side, q.line); this.box[q.side].classList.add('near'); } }

  on(e: GameEvent, f: Fight): void {
    const id = (s: Side): FighterId => f.fighters[s].id, one = (s: Side, k: 'hit' | 'hurt'): void => { if (this.quiet > 0 || this.queue.length || f.phase !== 'fight' || f.scene || f.clash || f.boss.wake || f.boss.grip) return; this.say(s, this.deck.next(`${id(s)}.${s}.${k}`, LINES[id(s)][k])); };
    switch (e.type) {
      case 'round':
        this.hush(); this.low = [false, false];
        if (e.n === 1) { this.plan.forEach(([side, line], i) => this.queue.push({ at: 0.1 + i * REPLY, side, line })); this.quiet = 8; }
        else this.quiet = 4;
        break;
      case 'fight': this.queue.length = 0; break;
      case 'counter': one(e.side, 'hit'); break;
      case 'parry': one(e.side, 'hit'); break;
      case 'hit': {
        if (e.ko) { this.hush(); break; }
        const s = e.side, low = !this.low[s] && f.fighters[s].hp < 30; if (low) this.low[s] = true;
        if (low && this.quiet < REST - STAY) { this.quiet = 0; one(s, 'hurt'); } else if (/\.(ult|special)$/.test(e.key) || e.dmg > 11) one(e.by, 'hit'); else if (e.heavy && e.dmg > 7) one(s, 'hurt');
        break;
      }
      case 'scene': case 'clash': case 'wake': case 'grab': this.hush(); break;
      default: break;
    }
  }
  private say(side: Side, line: string): void { this.quiet = REST; this.show(side, line); }
  private show(side: Side, line: string): void {
    const b = this.box[side], from = side ? 24 : -24; b.textContent = line; b.classList.remove('near', 'loud'); for (const a of b.getAnimations()) a.cancel();
    b.animate([{ opacity: 0, transform: `translateX(${from}px) scale(.8)` }, { opacity: 1, transform: 'scale(1.04)', offset: 0.05 }, { opacity: 1, transform: 'none', offset: 0.09 }, { opacity: 1, transform: 'none', offset: 0.93 }, { opacity: 0, transform: 'scale(.95)' }], { duration: STAY * 1000, easing: 'ease-out' });
  }
  /** a line in a film, for everybody to hear: large, in the middle */
  shout(side: Side, line: string): void { this.hush(); this.quiet = REST; this.show(side, line); this.box[side].classList.add('loud'); }
  /** the last word on the result sheet: the winner's, and the loser's answer */
  last(winner: FighterId, loser: FighterId): string { const w = this.deck.next(`${winner}.win`, LINES[winner].win); return `<div class="lastword"><p style="--c:var(--${winner})"><b>${NAME[winner]}</b>${w}</p><p style="--c:var(--${loser})"><b>${NAME[loser]}</b>${LINES[loser].lose}</p></div>`; }
}
