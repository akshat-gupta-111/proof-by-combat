import './tale.css';
import type { Object3D } from 'three';
import type { Audio, Sound } from '../audio/audio';
import type { Fight } from '../sim/fight';
import type { FighterId, Side } from '../sim/types';
import { STORIES } from '../meta/stories';
import type { Stage } from '../render/stage';
import { click, put } from '../ui/screens';
import type { UI } from '../ui/ui';
import { actPose } from './acts';
import { clearProps, prop, type Prop } from './props';
import { scenesOf, type Act, type Beat } from './scenes';
import { subtitles } from './subtitles';

/**
 * A chapter as a small film on the fight's own stage: the two characters are puppets here, nobody is fighting yet.
 * `before`: where we are, two beats, face to face. `after`: one beat once the rival is beaten.
 * The words are subtitles. Every beat has an act and a thing (scenes.ts), and each new line of words gets a new picture.
 */
export type View = [px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov: number];
interface Shot { kind: 'open' | 'beat' | 'face'; dur: number; line: string; beat: number; j: number }

/** whose face is lower than standing height */
const LOW: Partial<Record<FighterId, number>> = { patanjali: -0.36, hawking: -0.42 };
const HOME = 1.9, OFF = 6.6, clamp = (k: number) => Math.min(1, Math.max(0, k)), ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const pop = (k: number) => { k = clamp(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
/** what a thing sounds like when it appears */
const SOUND: Partial<Record<string, Sound>> = { bolt: 'zap', coil: 'coil', motor: 'rotor', bell: 'bell', pendulum: 'pendulum', prism: 'prism', rays: 'ray', radium: 'geiger', ore: 'geiger', xray: 'photon', bee: 'bees', strings: 'lute', drum: 'clap', drop: 'splash', ship: 'splash', steamer: 'splash', boat: 'splash', bowl: 'splash', clock: 'tick', clocks: 'tick', train: 'train', needle: 'needle', earth: 'turning', crown: 'clang', scales: 'clang', claw: 'clang', mind: 'veil', eclipse: 'veil', bulb: 'photon', waves: 'coil' };

const time = (line: string): number => 1.1 + line.length * 0.05;

export class Tale {
  private shots: Shot[] = []; private i = -1; private t = 0; private e: HTMLElement; private over = false; private now: Prop | null = null; private beats: Beat[]; private foeIn: number; private walk = [0, 0]; private beatT = 0; private at = -1;
  constructor(ui: UI, private audio: Audio, private stage: Stage, private f: Fight, private n: number, private o: { after: boolean; end?: string; done(): void; back?(): void }) {
    const me = f.fighters[0].id, T = STORIES[me], c = T.chapters[n], all = scenesOf(me)[n], pages = o.after ? [c.after] : c.before; this.beats = o.after ? [all[2]] : all.slice(0, 2);
    if (!o.after) this.shots.push({ kind: 'open', dur: 2.7, line: '', beat: -1, j: 0 });
    pages.forEach((p, b) => subtitles(p).forEach((line, j) => this.shots.push({ kind: 'beat', dur: time(line), line, beat: b, j })));
    if (o.end) subtitles(o.end).forEach((line) => this.shots.push({ kind: 'face', dur: time(line), line, beat: -1, j: 1 }));
    if (!o.after) this.shots.push({ kind: 'face', dur: 2, line: '', beat: -1, j: 0 });
    // the rival is there from the start, comes in for their own page, or only for the fight
    this.foeIn = o.after || this.beats[0].foe ? -1 : this.beats[1].foe ? 1 : 2;
    const [a, b] = f.fighters; a.x = o.after ? -HOME : -OFF; b.x = this.foeIn < 0 ? HOME : 12; this.walk = [a.x, b.x]; for (const p of f.fighters) { p.y = p.vx = p.vy = 0; p.state = 'idle'; p.face = p.side ? -1 : 1; }
    this.e = put(ui, 'film2', `<nav>${o.back ? '<button class="ico" data-a="back">Back</button>' : ''}<button class="ico" data-a="skip">Skip</button></nav>${o.after ? '' : `<div class="card2" style="--c:var(--${c.foe})"><b>${c.title}</b><small>${/[a-z]{3}/i.test(c.year) ? c.year : `India, ${c.year}`}</small></div>`}<p class="say" role="status"></p>`);
    click(this.e, 'skip', () => this.finish()); click(this.e, 'back', () => o.back?.());
    this.e.onclick = (ev) => { if (!(ev.target as HTMLElement).closest('button')) this.next(); }; addEventListener('keydown', this.key);
    stage.playing = { view: this.view, dim: 0, hide: [false, false] }; for (const b of this.beats) prop(b.prop); this.next();
  }
  private key = (ev: KeyboardEvent): void => { if (ev.repeat || (ev.target as HTMLElement).closest?.('button') || !['Enter', 'Space', 'ArrowRight'].includes(ev.code)) return; ev.preventDefault(); this.next(); };
  private get shot(): Shot { return this.shots[this.i]; }

  private next(): void {
    if (this.over) return; if (this.i + 1 >= this.shots.length) { this.finish(); return; }
    this.i++; this.t = 0; const s = this.shot, say = this.e.querySelector('.say')!;
    this.e.querySelector('.card2')?.classList.toggle('on', s.kind === 'open'); say.textContent = s.line; say.classList.remove('new'); void (say as HTMLElement).offsetWidth; if (s.line) say.classList.add('new');
    if (s.kind === 'open') this.audio.play('whoosh'); if (s.kind === 'face') { this.place(null); this.settle(0); if (this.foeIn === 2) { this.at = 2; this.f.fighters[1].x = OFF - 2; } else this.settle(1); if (!s.line) this.audio.play('counter'); }
    if (s.beat >= 0 && s.beat !== this.at) { this.at = s.beat; this.beatT = 0; if (s.beat > 0 || this.o.after) this.settle(0); if (s.beat === this.foeIn) { this.f.fighters[1].x = OFF; this.audio.play('whoosh'); } this.place(this.beats[s.beat]); }
  }
  private settle(i: Side): void { const p = this.f.fighters[i]; p.x = this.walk[i] = i ? HOME : -HOME; p.state = 'idle'; p.vx = 0; }
  private arrive(): void { this.settle(0); this.settle(1); }
  private place(b: Beat | null): void {
    if (this.now) this.stage.shelf.remove(this.now.o); this.now = null; if (!b) return;
    const p = prop(b.prop); this.now = p; this.stage.shelf.add(p.o); p.o.scale.setScalar(0.001); this.audio.play(SOUND[b.prop] ?? 'chime');
  }
  /** who acts, which way they look, and where their thing stands */
  private spot(): { a: number; s: number; x: number; y: number; z: number; r: number } {
    const b = this.beats[Math.max(0, this.at)] ?? this.beats[0], s = b.foe ? -1 : 1, a = -s * HOME, p = this.now; if (!p) return { a, s, x: a + s, y: 1.4, z: 0, r: 0.5 };
    const wide = b.prop.startsWith(':') || b.prop.startsWith('board');
    if (p.at === 'sky') return { a, s, x: a + s * 1.75, y: 2.45, z: -1.9, r: p.size };
    if (p.at === 'floor') return { a, s, x: a + s * 1.45, y: p.size * 0.52 + (p.lift ?? 0), z: -0.75, r: p.size };
    return wide ? { a, s, x: a + s * 1.6, y: 1.85, z: -0.7, r: 1.15 } : { a, s, x: a + s * 1.02, y: 1.5, z: 0.12, r: p.size * 0.8 };
  }

  tick(real: number): void {
    if (this.over) return; this.t += real; this.beatT += real; if (this.t >= this.shot.dur) { this.next(); if (this.over) return; }
    const s = this.shot, F = this.f.fighters, b = this.beats[this.at] ?? null;
    // walking in: the player's character during the title, the rival at the start of their page
    F.forEach((p, i) => {
      p.t += real; const to = i ? HOME : -HOME, going = i ? this.at >= this.foeIn && p.x < 11 && p.x > to + 0.01 : p.x < to - 0.01;
      if (going) { const v = i ? -2.9 : 2.0; p.state = 'move'; p.vx = v; p.x = i ? Math.max(to, p.x + v * real) : Math.min(to, p.x + v * real); } else if (p.state === 'move') { p.state = 'idle'; p.vx = 0; p.t = 0; }
      const act: Act | null = s.kind === 'beat' && b && b.foe === !!i ? b.act : null, stance = s.kind === 'face' && !this.o.after, start = this.beatT;
      this.stage.act(i as Side, going || stance ? null : () => actPose(p.id, act, start));
    });
    const P = this.stage.playing!; P.hide[1] = F[1].x > 11;
    if (this.now) {
      const q = this.spot(), o = this.now.o, k = pop(this.beatT / 0.5), sway = Math.sin(this.beatT * 1.1);
      o.position.set(q.x, q.y + (this.now.at === 'floor' ? 0 : Math.sin(this.beatT * 1.7) * 0.03), q.z); o.scale.setScalar(Math.max(0.001, q.r * k)); o.rotation.set(0, this.stage.reduced ? 0.3 * q.s : this.now.spin ? this.beatT * 0.7 : sway * 0.22, 0);
      P.dim += ((this.now.at === 'sky' ? 0.4 : 0.24) - P.dim) * Math.min(1, real * 5);
    } else P.dim += (0 - P.dim) * Math.min(1, real * 6);
  }

  /** the camera: every line of words has its own framing, and none of them stands quite still */
  private view = (aspect: number, still: boolean): View => {
    const s = this.shot, u = still ? 0.5 : clamp(this.t / s.dur), e = ease(u), F = this.f.fighters, tall = aspect < 1, P = tall ? 1.62 : 1;
    // far enough away that so many metres to the left and right are in the picture
    const fit = (half: number, fov: number, least: number) => Math.max(least, half / (Math.tan((fov * Math.PI) / 360) * aspect));
    if (s.kind === 'open') { const x = F[0].x; return [mix(-1.2, x * 0.4 - 0.6, e), mix(3.1, 1.55, e), mix(11, 6.6, e) * (tall ? 1.15 : 1), mix(0, x * 0.75, e), mix(2.6, 1.45, e), -0.5, 38]; }
    if (s.kind === 'face') { const a = this.o.after ? 0.25 - u * 0.5 : 0.12 - u * 0.1, d = fit(2.55, 36, 5.5) + (1 - e) * 0.8; return [Math.sin(a) * d, this.o.after ? 1.5 : 0.75, Math.cos(a) * d, 0, tall ? 1 : 1.25, 0, 36]; }
    const q = this.spot(), mid = (q.a + q.x) / 2, foe = this.at === this.foeIn && F[1].x > HOME + 0.05;
    if (foe) { const x = F[1].x; return [x - 2.3, 1.15, 3.5 * P, x - 0.2, 1.35, 0, 36]; }
    const turn = (this.n + this.at) % 2 ? [0, 2, 1, 3] : [0, 1, 3, 2], v = turn[s.j % 4], sky = this.now?.at === 'sky', big = Math.max(q.r, 0.9);
    switch (v) {
      // both: the one who acts and what they show
      case 0: { const d = fit(Math.abs(q.x - q.a) / 2 + 0.55 + big * 0.35, 35, sky ? 6.3 : 4.5 + Math.max(0, big - 1.2) * 1.3); return [mid + q.s * mix(0.9, 0.35, e), sky ? 1.1 : 1.5, d - e * 0.45, mid, (sky ? 1.85 : Math.max(1.32, q.y * 0.5 + 0.6)) - (tall ? 0.25 : 0), 0, 35]; }
      // the face
      case 1: { const h = LOW[F[q.s < 0 ? 1 : 0].id] ?? 0; return [q.a + q.s * mix(1.15, 0.85, e), 1.62 + h, mix(2.75, 2.45, e) * (tall ? 1.35 : 1), q.a + q.s * 0.28, 1.5 + h - (tall ? 0.1 : 0), 0, 31]; }
      // the thing
      case 2: { const a = q.s * mix(-0.42, 0.3, e), d = big * 2.5 * (tall ? 1.4 : 1) + 0.5; return [q.x + Math.sin(a) * d, Math.max(0.4, q.y - 0.12), q.z + Math.cos(a) * d, q.x, q.y - (tall ? 0.15 : 0.04), q.z, 36]; }
      // from the ground, with the place around them
      default: { const d = mix(7, 6.2, e) * (tall ? 1.4 : 1); return [q.a - q.s * mix(1.5, 0.4, e), 0.55, d, mid + q.s * 0.5, 1.65, -0.4, 40]; }
    }
  };
  stop(): void { if (this.over) return; this.over = true; removeEventListener('keydown', this.key); this.place(null); this.arrive(); this.stage.act(0, null); this.stage.act(1, null); this.stage.playing = null; this.e.remove(); clearProps(); }
  private finish(): void { if (this.over) return; this.stop(); this.o.done(); }
}
/** the pieces of the stage that a story scene moves */
export interface Playing { view: (aspect: number, still: boolean) => View; dim: number; hide: [boolean, boolean] }
export type Shelf = Object3D;
