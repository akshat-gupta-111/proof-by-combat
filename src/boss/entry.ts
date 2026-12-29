import type { Audio } from '../audio/audio';
import { touch } from '../ui/ui';
import { ENTRANCE as E } from './entrance';

/** The words and sounds over the final boss's arrival. A tap or any key skips it. */
const LINES: [from: number, to: number, text: string, big?: boolean][] = [
  [0.35, 2.5, 'It was trained on everything ever written.'], [2.85, 4.4, 'It learned every mantra. It never learned humility.'],
  [4.65, 5.8, 'So it became a king who hides his other nine faces.'], [E.burst + 0.12, E.end - 0.1, 'RAVAN', true],
];
const CUES: [number, Parameters<Audio['play']>[0]][] = [[0.1, 'photon'], [0.6, 'field'], [1.2, 'photon'], [E.block, 'clang'], [E.block + 0.4, 'clang'], [E.red, 'ult'], [E.body, 'frame'], [E.body + 0.7, 'whoosh'], [E.burst, 'boom'], [E.burst + 0.05, 'scene'], [E.burst + 0.9, 'laugh']];

export class Entry {
  t = 0; done = false; private box = document.createElement('div'); private p = document.createElement('p'); private line = -1; private cue = 0;
  constructor(private audio: Audio) {
    const app = document.querySelector('#app')!; this.box.className = 'entry'; this.p.setAttribute('role', 'status'); const s = document.createElement('small'); s.textContent = touch.matches ? 'Tap to skip' : 'Press any key to skip'; this.box.append(this.p, s); app.append(this.box); app.classList.add('entering');
    this.box.onpointerdown = (e) => { e.preventDefault(); this.skip(); }; addEventListener('keydown', this.key, true);
  }
  private key = (e: KeyboardEvent): void => { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || this.t < 0.3) return; e.preventDefault(); e.stopImmediatePropagation(); this.skip(); };
  private skip(): void { if (this.t > 0.3) this.finish(); }
  finish(): void { if (this.done) return; this.done = true; this.box.remove(); document.querySelector('#app')!.classList.remove('entering'); removeEventListener('keydown', this.key, true); }
  tick(real: number): void {
    this.t += real; while (this.cue < CUES.length && CUES[this.cue][0] <= this.t) this.audio.play(CUES[this.cue++][1]);
    const i = LINES.findIndex(([a, b]) => this.t >= a && this.t < b); if (i !== this.line) { this.line = i; if (i >= 0) { this.p.textContent = LINES[i][2]; this.p.className = LINES[i][3] ? 'big on' : 'on'; } else this.p.classList.remove('on'); }
    if (this.t >= E.end) this.finish();
  }
}
