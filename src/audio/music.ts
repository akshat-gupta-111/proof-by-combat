import type { FighterId } from '../sim/types';

/*
 * The music of each place: eight bars, computed once in a worker and then looped. Plain arithmetic instead of an
 * OfflineAudioContext, which took many seconds of processor time for the same notes and would have slowed the fight.
 * Original little pieces in the colours of a time and region, not reconstructions of historical music.
 */
type Lead = 'harpsichord' | 'violin' | 'lute' | 'veena' | 'lyre' | 'piano' | 'synth' | 'bells' | 'chip' | 'flute';
type Drums = 'kit' | 'hand' | 'frame' | 'soft' | 'none';
interface Theme {
  bpm: number; /** sixteenths in a bar */ steps: number; /** MIDI note of the first degree */ root: number; scale: number[];
  /** the degree each bar stands on */ bars: number[]; /** figure of the accompaniment, in degrees above the bar */ fig: (number | null)[];
  /** two bars of melody, played in bars 3 and 4 and again, a little higher, in 7 and 8 */ tune: (number | null)[];
  figure: Lead; lead: Lead; drums: Drums; drone?: boolean; bass?: boolean;
}
const _ = null, MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
/** five or seven notes, named after the raga each is close to; only the notes are borrowed */
const BHUPALI = [0, 2, 4, 7, 9], BHAIRAVI = PHRYGIAN, HAMSADHVANI = [0, 2, 4, 7, 11], YAMAN = [0, 2, 4, 6, 7, 9, 11], MALKAUNS = [0, 3, 5, 8, 10], CARNATIC = [0, 1, 4, 5, 7, 8, 11];
export const THEMES: Record<Exclude<FighterId, 'newton'>, Theme> = {
  gupta: { bpm: 148, steps: 16, root: 45, scale: MINOR, bars: [0, 0, 5, 5, 3, 3, 4, 6], fig: [0, 2, 4, 7, 4, 2, 0, 4, 0, 2, 4, 9, 7, 4, 2, 4], tune: [7, _, _, 9, _, _, 8, _, 7, _, 4, _, 5, _, 4, _, 7, _, _, 9, _, _, 11, _, 10, _, 9, _, 8, _, 6, _], figure: 'chip', lead: 'synth', drums: 'kit', bass: true },
  einstein: { bpm: 144, steps: 16, root: 43, scale: MINOR, bars: [0, 0, 3, 3, 5, 6, 4, 4], fig: [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 4, 9, 11, 9, 7], tune: [7, _, 9, 8, 7, _, 4, _, 5, 6, 7, _, _, _, 4, _, 8, _, 9, 10, 11, _, 9, _, 8, 7, 6, _, 7, _, _, _], figure: 'violin', lead: 'violin', drums: 'kit', bass: true },
  galileo: { bpm: 132, steps: 12, root: 50, scale: DORIAN, bars: [0, 6, 0, 4, 0, 6, 3, 0], fig: [0, _, 4, 2, 7, _, 4, _, 2, 4, 2, _], tune: [7, _, 8, 9, _, 8, 7, _, 6, 4, _, _, 5, _, 6, 7, _, 5, 4, _, 3, 4, _, _], figure: 'lute', lead: 'lute', drums: 'frame', bass: true },
  raman: { bpm: 138, steps: 16, root: 48, scale: CARNATIC, bars: [0, 0, 0, 3, 0, 0, 4, 0], fig: [0, _, 4, 2, _, 4, 7, _, 4, _, 5, 4, 2, _, 1, _], tune: [7, 8, 7, 5, 4, _, 5, 4, 2, _, 4, 5, 7, _, _, _, 9, 8, 7, 8, 5, _, 4, _, 2, 1, 2, 4, 0, _, _, _], figure: 'veena', lead: 'veena', drums: 'hand', drone: true },
  archimedes: { bpm: 126, steps: 14, root: 52, scale: PHRYGIAN, bars: [0, 0, 1, 0, 3, 1, 6, 0], fig: [0, _, 4, _, 7, 4, _, 2, _, 4, _, 1, 2, _], tune: [7, _, 8, _, 7, 5, _, 4, _, 5, _, 4, 2, _, 4, _, 5, _, 7, 8, _, 7, _, 4, _, 1, 0, _], figure: 'lyre', lead: 'flute', drums: 'frame' },
  curie: { bpm: 150, steps: 12, root: 45, scale: MINOR, bars: [0, 0, 3, 0, 5, 3, 4, 0], fig: [0, _, _, _, 4, 7, 4, _, 7, _, 4, _], tune: [9, _, _, 8, 7, _, 8, _, _, _, 4, _, 6, _, _, 7, 8, _, 7, _, _, _, _, _], figure: 'piano', lead: 'piano', drums: 'soft', bass: true },
  tesla: { bpm: 156, steps: 16, root: 40, scale: MINOR, bars: [0, 0, 0, 5, 3, 3, 6, 4], fig: [0, 7, 0, 9, 0, 11, 0, 9, 0, 7, 0, 9, 0, 6, 0, 4], tune: [7, _, _, _, 11, _, _, _, 10, _, 9, _, 7, _, _, _, 8, _, _, _, 12, _, _, _, 11, _, 10, _, 9, _, 8, _], figure: 'synth', lead: 'synth', drums: 'kit', bass: true },
  // the figure and the melody read the same from both ends
  noether: { bpm: 140, steps: 16, root: 47, scale: MAJOR, bars: [0, 5, 3, 4, 4, 3, 5, 0], fig: [0, 2, 4, 7, 9, 7, 4, 2, 2, 4, 7, 9, 7, 4, 2, 0], tune: [7, _, 9, _, 11, _, 8, _, 9, _, 7, _, 4, _, 5, 6, 6, 5, _, 4, _, 7, _, 9, _, 8, _, 11, _, 9, _, 7], figure: 'bells', lead: 'violin', drums: 'soft', bass: true },
  aryabhata: { bpm: 124, steps: 16, root: 50, scale: BHUPALI, bars: [0, 0, 2, 0, 3, 3, 2, 0], fig: [0, _, 2, 3, _, 5, _, 3, 2, _, 3, _, 1, 2, _, 1], tune: [5, _, _, 6, 7, _, 6, _, 5, _, 3, _, 4, 3, 2, _, 3, _, _, 5, 6, _, 5, _, 3, _, 2, _, 1, _, 0, _], figure: 'veena', lead: 'flute', drums: 'hand', drone: true },
  bhaskara: { bpm: 130, steps: 14, root: 48, scale: YAMAN, bars: [0, 0, 1, 0, 4, 4, 1, 0], fig: [0, _, 2, 4, _, 6, _, 4, _, 2, 3, _, 1, _], tune: [6, _, 7, 8, _, 7, _, 6, _, 4, 3, _, 4, _, 8, _, 9, 8, _, 6, _, 4, _, 3, 2, _, 1, _], figure: 'veena', lead: 'veena', drums: 'hand', drone: true },
  sushruta: { bpm: 116, steps: 16, root: 47, scale: BHAIRAVI, bars: [0, 0, 5, 0, 3, 3, 1, 0], fig: [0, _, _, 4, _, _, 7, _, 5, _, _, 4, _, _, 2, _], tune: [7, _, _, _, 8, _, 7, _, 5, _, _, _, 4, _, _, _, 5, _, _, _, 4, _, 2, _, 1, _, _, _, 0, _, _, _], figure: 'lyre', lead: 'flute', drums: 'hand', drone: true },
  patanjali: { bpm: 108, steps: 16, root: 45, scale: MALKAUNS, bars: [0, 0, 0, 0, 2, 2, 0, 0], fig: [0, _, _, _, 3, _, _, _, 5, _, _, _, 3, _, 2, _], tune: [5, _, _, _, _, _, 7, _, 6, _, _, _, 5, _, _, _, 3, _, _, _, _, _, 4, _, 2, _, _, _, 0, _, _, _], figure: 'bells', lead: 'flute', drums: 'hand', drone: true },
  // wide open fifths over a slow, turning bass
  hawking: { bpm: 136, steps: 16, root: 42, scale: YAMAN, bars: [0, 0, 1, 1, 5, 5, 4, 0], fig: [0, 4, 7, 11, 7, 4, 9, 4, 0, 4, 7, 11, 13, 11, 7, 4], tune: [7, _, _, 11, _, _, 10, _, 9, _, _, _, 8, _, 7, _, 6, _, _, 9, _, _, 8, _, 7, _, _, _, _, _, 4, _], figure: 'bells', lead: 'synth', drums: 'kit', bass: true },
  // Hamsadhvani, a raga of the south: a figure inside a figure, each half as long as the one before
  ramanujan: { bpm: 132, steps: 16, root: 49, scale: HAMSADHVANI, bars: [0, 0, 2, 0, 3, 3, 2, 0], fig: [0, _, _, _, 2, _, 3, _, 5, _, 3, 2, 3, 2, 1, 2], tune: [5, _, _, _, 7, _, 8, _, 7, _, 6, 7, 6, 5, 4, 3, 4, _, _, _, 5, _, 7, _, 6, _, 5, 4, 3, 2, 1, 0], figure: 'veena', lead: 'flute', drums: 'hand', drone: true },
  // seven beats, low strings and the machine's kit
  ravan: { bpm: 144, steps: 14, root: 38, scale: CARNATIC, bars: [0, 0, 1, 0, 5, 5, 1, 0], fig: [0, 7, 0, 4, 7, 0, 8, 7, 0, 5, 4, 0, 1, 2], tune: [7, _, 8, 7, _, 5, 4, _, 5, 7, 8, _, 11, _, 12, _, 11, 9, _, 8, 7, _, 8, 5, 4, _, 1, _], figure: 'veena', lead: 'synth', drums: 'kit', drone: true, bass: true },
};

export const SR = 32000;
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12), TAU = Math.PI * 2;
type Wave = 'sine' | 'triangle' | 'sawtooth' | 'square' | 'noise';
type Pass = 'low' | 'band' | 'high';
interface Voice { wave: Wave; f: number; t: number; d: number; v: number; /** where the pitch goes, and in how many seconds */ to?: number; slide?: number; attack?: number; /** keep the level up, for bowed and blown notes */ hold?: boolean; cut?: number; cutTo?: number; q?: number; pass?: Pass; pan?: number; vib?: number; depth?: number }

/** a mixing desk that instruments write into; whatever runs over the end lands at the beginning, so the loop has no seam */
class Desk {
  readonly L: Float32Array; readonly R: Float32Array; private seed = 1;
  constructor(seconds: number) { const n = Math.round(seconds * SR); this.L = new Float32Array(n); this.R = new Float32Array(n); }
  add(o: Voice): void {
    const N = this.L.length, n = Math.floor(o.d * SR), start = Math.round(o.t * SR), { wave } = o, a = Math.max(1, Math.floor((o.attack ?? 0.003) * SR)), free = o.hold ? Math.floor(n * 0.65) : a, fall = Math.exp(Math.log(0.0008 / o.v) / Math.max(1, n - free));
    const slide = (o.slide ?? o.d) * SR, bend = o.to ? Math.log(o.to / o.f) / slide : 0, ang = ((o.pan ?? 0) + 1) * Math.PI / 4, gl = Math.cos(ang) * 1.414, gr = Math.sin(ang) * 1.414;
    const c0 = o.cut ?? 0, c1 = Math.log((o.cutTo ?? c0) / (c0 || 1)) / n, r = 1 / (o.q ?? 0.7), pass = o.pass ?? 'low'; let env = 0, ph = 0, s1 = 0, s2 = 0, g = 0, h = 1, step = o.f / SR, at = start % N;
    for (let i = 0; i < n; i++) {
      // pitch and filter move slowly enough to be set every 32 samples
      if ((i & 31) === 0) {
        let f = o.f; if (bend) f *= Math.exp(bend * Math.min(i, slide)); if (o.vib) f *= 1 + (o.depth ?? 0.007) * Math.min(1, i / (0.25 * SR)) * Math.sin((TAU * o.vib * i) / SR); step = f / SR;
        if (c0) { g = Math.tan(Math.PI * Math.min(0.45, (c0 * Math.exp(c1 * i)) / SR)); h = 1 / (1 + g * (g + r)); }
      }
      env = i < a ? (o.v * i) / a : i < free ? o.v : env * fall;
      let x: number;
      switch (wave) {
        case 'sine': x = Math.sin(TAU * ph); break;
        case 'triangle': x = 1 - 4 * Math.abs(ph - 0.5); break;
        case 'sawtooth': x = 2 * ph - 1 - blep(ph, step); break;
        case 'square': x = (ph < 0.5 ? 1 : -1) + blep(ph, step) - blep(ph < 0.5 ? ph + 0.5 : ph - 0.5, step); break;
        default: this.seed = (this.seed * 16807) % 2147483647; x = this.seed / 1073741824 - 1;
      }
      ph += step; if (ph >= 1) ph -= 1;
      if (c0) { const hi = (x - s1 * (g + r) - s2) * h, b = g * hi + s1; s1 = g * hi + b; const l = g * b + s2; s2 = g * b + l; x = pass === 'low' ? l : pass === 'band' ? b * r : hi; }
      x *= env; this.L[at] += x * gl; this.R[at] += x * gr; if (++at === N) at = 0;
    }
  }
  /** all pieces come out equally loud */
  level(): { L: Float32Array; R: Float32Array } { const { L, R } = this, n = L.length; let sum = 0; for (let i = 0; i < n; i += 7) sum += L[i] * L[i] + R[i] * R[i]; const k = Math.min(4, 0.17 / Math.sqrt((sum * 7) / (2 * n) + 1e-9)); for (let i = 0; i < n; i++) { L[i] *= k; R[i] *= k; } return { L, R }; }
}
/** rounds off the jump of a sawtooth, which would otherwise sound harsh */
function blep(p: number, s: number): number { if (p < s) { const t = p / s; return t + t - t * t - 1; } if (p > 1 - s) { const t = (p - 1) / s; return t * t + t + t + 1; } return 0; }

const kick = (D: Desk, t: number, v = 0.9) => D.add({ wave: 'sine', f: 140, to: 42, slide: 0.12, t, d: 0.2, v });
const hit = (D: Desk, t: number, d: number, v: number, cut: number, pass: Pass, q = 0.7) => D.add({ wave: 'noise', f: 1, t, d, v, cut, pass, q, attack: 0.001 });
/** a skin drum: `deep` is the left hand, otherwise the ringing right */
function skin(D: Desk, t: number, v: number, deep: boolean): void {
  if (deep) D.add({ wave: 'sine', f: 92, to: 66, slide: 0.2, t, d: 0.34, v, pan: -0.3 }); else { D.add({ wave: 'sine', f: 292, t, d: 0.2, v: v * 0.55, pan: 0.3 }); D.add({ wave: 'sine', f: 584, t, d: 0.12, v: v * 0.22, pan: 0.3 }); }
  hit(D, t, 0.03, v * 0.35, deep ? 700 : 2600, 'band', 1.4);
}
function play(D: Desk, who: Lead, m: number, t: number, d: number, v: number, pan: number): void {
  const f = hz(m), add = (o: Partial<Voice> & { wave: Wave; d: number; v: number }) => D.add({ f, t, pan, ...o });
  switch (who) {
    case 'harpsichord': add({ wave: 'sawtooth', d: 0.26, v, cut: 5200, cutTo: 1300 }); break;
    case 'lute': add({ wave: 'triangle', d: 0.55, v: v * 1.5 }); add({ wave: 'triangle', f: f * 2, d: 0.3, v: v * 0.4 }); break;
    case 'lyre': add({ wave: 'triangle', d: 0.8, v: v * 1.3 }); add({ wave: 'sine', f: f * 3, d: 0.2, v: v * 0.2 }); break;
    // a slide into the note and a bright buzz that closes slowly
    case 'veena': add({ wave: 'sawtooth', f: f * 0.944, to: f, slide: 0.05, d: 0.75, v: v * 1.05, cut: 3600, cutTo: 420, q: 2.5 }); add({ wave: 'triangle', d: 0.75, v: v * 0.6 }); break;
    case 'piano': add({ wave: 'triangle', d: 0.9, v: v * 1.3 }); add({ wave: 'sine', f: f * 2.003, d: 0.5, v: v * 0.45 }); add({ wave: 'sine', f: f * 3.01, d: 0.2, v: v * 0.25 }); break;
    case 'bells': add({ wave: 'sine', f: f * 2, d: 1.1, v: v * 0.9 }); add({ wave: 'sine', f: f * 5.4, d: 0.35, v: v * 0.2 }); break;
    case 'chip': add({ wave: 'square', d: 0.12, v: v * 0.6, cut: 3800, cutTo: 1800 }); break;
    case 'synth': for (const k of [1, 1.006]) add({ wave: 'sawtooth', f: f * k, d: d + 0.12, v: v * 0.6, attack: 0.008, hold: true, cut: 2600, cutTo: 700, q: 1.6 }); break;
    case 'violin': add({ wave: 'sawtooth', d: d + 0.08, v: v * 0.75, attack: 0.03, hold: true, cut: 2900, cutTo: 2300, q: 1.2, vib: 5.8 }); break;
    case 'flute': add({ wave: 'triangle', d: d + 0.08, v: v * 1.5, attack: 0.05, hold: true, vib: 4.8 }); D.add({ wave: 'noise', f: 1, t, d: 0.12, v: v * 0.25, cut: f * 2, pass: 'band', q: 3, pan }); break;
  }
}

export function score(id: FighterId): { L: Float32Array; R: Float32Array } { return id === 'newton' ? baroque() : piece(THEMES[id]); }

function piece(T: Theme): { L: Float32Array; R: Float32Array } {
  const step = 15 / T.bpm, bar = step * T.steps, D = new Desk(bar * 8), n = T.scale.length, note = (deg: number) => { const o = Math.floor(deg / n); return T.root + T.scale[deg - o * n] + 12 * o; };
  T.bars.forEach((deg, b) => {
    const sing = b % 4 >= 2, high = b >= 4;
    for (let i = 0; i < T.steps; i++) {
      const t = b * bar + i * step, q = T.fig[i]; if (q !== null) play(D, T.figure, note(deg + q) + 12, t, step * 1.6, sing ? 0.085 : 0.12, i % 2 ? 0.35 : -0.35);
      if (sing) { const k = (b % 2) * T.steps + i, m = T.tune[k]; if (m !== null) { let d = 1; while (d < 6 && k + d < T.tune.length && T.tune[k + d] === null) d++; play(D, T.lead, note(m + (high && T.lead !== 'flute' ? 1 : 0)) + 12, t, d * step, 0.15, 0); } }
      if (T.bass && i % 2 === 0) D.add({ wave: 'sawtooth', f: hz(note(deg) - (note(deg) > 46 ? 12 : 0)), t, d: step * 1.7, v: i % 4 ? 0.2 : 0.3, cut: 900, cutTo: 220 });
      drums(T, D, t, i, b);
    }
    // the drone of a tanpura: fifth, octave, octave, ground
    if (T.drone) [7, 12, 12, 0].forEach((s, k) => D.add({ wave: 'sawtooth', f: hz(T.root - 12 + s), t: b * bar + (k * bar) / 4, d: bar / 2, v: 0.075, attack: 0.02, cut: 700, cutTo: 1500, q: 3, pan: k % 2 ? 0.35 : -0.35 }));
  });
  return D.level();
}
function drums(T: Theme, D: Desk, t: number, i: number, b: number): void {
  const last = b % 4 === 3 && i >= T.steps - 4;
  switch (T.drums) {
    case 'kit': if (i % 4 === 0) kick(D, t); if (i % 8 === 4) hit(D, t, 0.17, 0.42, 1500, 'band'); if (i % 2 === 0) hit(D, t, 0.04, i % 4 === 2 ? 0.16 : 0.08, 7000, 'high'); if (last && i % 2) hit(D, t, 0.08, 0.2, 1800, 'band'); break;
    case 'hand': if (i === 0 || i === T.steps - 6 || (b % 2 && i === 7)) skin(D, t, 0.8, true); if (i % 4 === 0 || i % 7 === 3 || last) skin(D, t, i % 4 ? 0.4 : 0.6, false); break;
    case 'frame': if (i === 0 || i === (T.steps === 14 ? 8 : 6)) kick(D, t, 0.75); if (i % 4 === 2 || i === T.steps - 2) hit(D, t, 0.09, 0.22, 900, 'band'); if (i % 2 === 0) hit(D, t, 0.05, 0.07, 5200, 'high'); break;
    case 'soft': if (i === 0) kick(D, t, 0.8); if (i % 4 === 0 && i) hit(D, t, 0.07, 0.16, 2600, 'band'); if (i % 4 === 2) hit(D, t, 0.03, 0.06, 7000, 'high'); break;
    case 'none': break;
  }
}

/** Baroque harpsichord figuration over a driving pulse, D minor, 152 bpm: Newton's garden and the menus. */
function baroque(): { L: Float32Array; R: Float32Array } {
  const beat = 60 / 152, D = new Desk(beat * 32), chords = [[50, 53, 57], [50, 53, 57], [46, 50, 53], [46, 50, 53], [43, 46, 50], [48, 52, 55], [45, 49, 52], [45, 49, 55]], fig = [0, 1, 2, 3, 2, 1, 2, 3, 4, 3, 2, 3, 1, 2, 3, 2];
  chords.forEach((ch, b) => {
    const t0 = b * beat * 4, up = [...ch, ch[0] + 12, ch[1] + 12];
    for (let i = 0; i < 16; i++) { const t = t0 + (i * beat) / 4; play(D, 'harpsichord', up[fig[i]] + 24, t, 0, 0.13, i % 2 ? 0.35 : -0.35); D.add({ wave: 'sawtooth', f: hz(ch[0] - 12 + (i % 8 === 6 ? 12 : 0)), t, d: 0.16, v: i % 4 ? 0.2 : 0.3, cut: 900, cutTo: 225 }); if (i % 2 === 0) hit(D, t, 0.04, i % 4 === 2 ? 0.16 : 0.08, 7000, 'high'); }
    for (let i = 0; i < 4; i++) { kick(D, t0 + i * beat); if (i % 2) hit(D, t0 + i * beat, 0.17, 0.42, 1500, 'band'); }
    if (b % 2 === 1) kick(D, t0 + 3.5 * beat);
    for (const m of ch) D.add({ wave: 'square', f: hz(m + 12), t: t0, d: beat * 4, v: 0.06, cut: 1500, cutTo: 375 });
  });
  return D.level();
}
