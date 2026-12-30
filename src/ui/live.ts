import { NAME } from '../meta/roster';
import type { FighterId } from '../sim/types';
import { click, put } from './screens';
import type { UI } from './ui';

const $ = (s: string) => document.querySelector<HTMLElement>(s)!;

/** The button next to Pause: shares the match, then shows how many are watching. */
export class LiveButton {
  private el = document.createElement('button'); private was = '';
  constructor(press: () => void) { this.el.className = 'livebtn'; this.el.onclick = () => { this.el.blur(); press(); }; $('.hud').append(this.el); this.show(false, 0); }
  show(on: boolean, viewers: number): void {
    const s = on ? `Live ${viewers}` : 'Live'; if (this.was === s + on) return; this.was = s + on;
    this.el.classList.toggle('on', on); this.el.innerHTML = `<span><i></i>${s}</span>`; this.el.setAttribute('aria-label', on ? `Shared live, ${viewers} watching` : 'Share this match live');
  }
}

/** what is shared, and the way to stop it */
export function sharing(ui: UI, o: { link: string; viewers: number }, h: { copy(): void; stop(): void; close(): void }): void {
  const v = ui.sheet('Live', `<h2>You are live</h2><p class="sub">${o.viewers ? `${o.viewers} watching.` : 'Nobody is watching yet.'} Whoever opens this link sees your fights as they happen, until you stop or leave the page.</p><code class="big link">${o.link}</code><div class="acts"><button class="btn" data-a="copy">Copy link</button><button class="btn alt" data-a="stop">Stop sharing</button><button class="btn alt" data-a="back">Back</button></div>`, h.close);
  click(v, 'copy', h.copy); click(v, 'stop', h.stop); click(v, 'back', h.close); v.querySelector<HTMLElement>('[data-a=copy]')!.focus();
}

/** the viewer's screens around the fight */
export function theatre(ui: UI, title: string, text: string, wait: boolean, h: { play(): void; retry?(): void }): void {
  const e = put(ui, 'theatre', `<header><h2>Watch live</h2></header><div class="panels"><section class="panel wide"><h3>${title}${wait ? '<span class="dots"></span>' : ''}</h3><p>${text}</p>${h.retry ? '<button class="btn alt" data-a="retry">Try again</button>' : ''}</section></div><footer><button class="btn" data-a="play">Play yourself</button></footer>`);
  click(e, 'play', h.play); if (h.retry) click(e, 'retry', h.retry);
}

/** the strip under a fight that is being watched */
export class Strip {
  private el = document.createElement('div');
  constructor(play: () => void) {
    this.el.className = 'tvbar'; this.el.innerHTML = '<b><i></i>Live</b><span></span><em>Tap for sound</em><button class="btn">Play yourself</button>'; this.el.querySelector('button')!.onclick = play; $('#app').append(this.el);
    const heard = () => { this.el.querySelector('em')?.remove(); removeEventListener('pointerdown', heard); removeEventListener('keydown', heard); }; addEventListener('pointerdown', heard); addEventListener('keydown', heard);
  }
  names(a: FighterId, b: FighterId): void { this.el.querySelector('span')!.textContent = `${NAME[a]} against ${NAME[b]}`; }
  close(): void { this.el.remove(); }
}
