import type { FighterId } from '../sim/types';
import { SR } from './music';
import { STRIKE_VOICE, type Material } from './voices';

export type Sound = 'roar' | 'stomp' | 'laugh' | 'clap' | 'whoosh' | 'hit' | 'heavy' | 'block' | 'parry' | 'counter' | 'force' | 'field' | 'frame' | 'ult' | 'boom' | 'jump' | 'ui' | 'nope' | 'ko' | 'win' | 'lose' | 'clash' | 'round' | 'right' | 'wrong' | 'train' | 'freeze' | 'photon' | 'tick' | 'smash' | 'zap' | 'splash' | 'chime' | 'clang' | 'geiger' | 'bees' | 'bell' | 'scene' | 'prism' | 'pendulum' | 'coil' | 'rotor' | 'ray' | 'veil' | 'arrow' | 'lute' | 'needle' | 'turning';

/** All sound is synthesised: no downloads. Each place has its own music (music.ts), each character their own blows and breath (voices.ts). */
type Wave = OscillatorType;
export class Audio {
  private ctx: AudioContext | null = null; private out!: GainNode; private music!: GainNode; private filter!: BiquadFilterNode; private noise!: AudioBuffer;
  /** where the sounds being scheduled go: straight out, or to a place left or right on the stage */
  private to!: AudioNode; private pans: StereoPannerNode[] = []; private pi = 0; private wet!: GainNode;
  constructor(public on: boolean) {}

  /** must be called from a user gesture */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0; this.out.connect(comp).connect(c.destination); this.to = this.out;
    // a small room around the effects; the music stays dry
    const conv = c.createConvolver(), imp = c.createBuffer(2, Math.ceil(c.sampleRate * 1.1), c.sampleRate); for (let k = 0; k < 2; k++) { const d = imp.getChannelData(k); let low = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; low += (Math.random() * 2 - 1 - low) * (0.75 - 0.6 * t); d[i] = low * (1 - t) ** 3.2; } }
    conv.buffer = imp; this.wet = c.createGain(); this.wet.gain.value = 0.16; this.wet.connect(conv).connect(this.out);
    for (let i = 0; i < 8; i++) { const p = c.createStereoPanner(), g = c.createGain(); g.gain.value = 1.35; p.connect(g); g.connect(this.out); g.connect(this.wet); // a panner in the middle is quieter
      this.pans.push(p); }
    this.music = c.createGain(); this.music.gain.value = 0.3; this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 700; this.music.connect(this.filter).connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.theme(this.wanted);
  }
  toggle(on: boolean): void { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.03); }
  /** how much the place echoes, 0…1 */
  room(k: number): void { if (this.ctx) this.wet.gain.setTargetAtTime(k * 0.4, this.ctx.currentTime, 0.3); }
  /** run `f` with its sounds coming from `x` on the stage (-7.4…7.4) */
  private at(x: number, f: () => void): void { const p = this.pans[(this.pi = (this.pi + 1) % this.pans.length)]; p.pan.setTargetAtTime(Math.max(-0.7, Math.min(0.7, x / 9)), this.ctx!.currentTime, 0.002); this.to = p; f(); this.to = this.out; }
  private get live(): boolean { return !!this.ctx && this.on && this.ctx.state === 'running'; }
  /** 0 menu (muffled) … 1 full fight */
  intensity(k: number): void { if (this.ctx) this.filter.frequency.setTargetAtTime(Math.min(this.ctx.sampleRate * 0.45, 500 + 13000 * k * k), this.ctx.currentTime, 0.25); }
  suspend(p: boolean): void { if (this.ctx) void (p ? this.ctx.suspend() : this.ctx.resume()); }

  private tone(f0: number, f1: number, dur: number, vol: number, type: Wave = 'sine', delay = 0): void {
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.to); o.start(t); o.stop(t + dur + 0.02);
  }
  private hiss(f0: number, f1: number, dur: number, vol: number, q = 1, type: BiquadFilterType = 'bandpass', delay = 0): void {
    const c = this.ctx!, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(this.to); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  /** a blow through the air: the tool decides the sound, the third one of a combo is bigger and comes with a breath */
  swing(id: FighterId, combo: number, x: number): void {
    if (!this.live) return; const v = STRIKE_VOICE[id], big = combo === 2, j = 0.94 + Math.random() * 0.12;
    this.at(x, () => { const f = v.air * j * (1 + combo * 0.1), d = v.long * (big ? 1.5 : 1); this.hiss(f * 0.6, f * 1.9, d, big ? 0.55 : 0.42, 1.6); if (v.of === 'lamp') this.tone(118, 180, d, 0.1, 'sawtooth'); if (v.of === 'bow') this.tone(440 * j * (1 + combo * 0.125), 445 * j * (1 + combo * 0.125), d, 0.06, 'sawtooth'); if (big) this.breath(v.breath); });
  }
  /** what the tool sounds like when it arrives */
  strike(id: FighterId, heavy: boolean, x: number): void {
    if (!this.live) return; const v = STRIKE_VOICE[id], j = 0.95 + Math.random() * 0.1;
    this.at(x, () => { this.tone((heavy ? 150 : 190) * j, heavy ? 34 : 60, heavy ? 0.3 : 0.12, heavy ? 0.8 : 0.42, heavy ? 'sine' : 'triangle'); this.hiss(heavy ? 2600 : 2000, 300, heavy ? 0.2 : 0.07, heavy ? 0.55 : 0.36, 0.7, 'lowpass'); this.matter(v.of, j, heavy ? 1 : 0.7); });
  }
  private matter(m: Material, j: number, k: number): void {
    const T = this.tone.bind(this), H = this.hiss.bind(this);
    switch (m) {
      case 'glass': for (const [f, d] of [[2093, 0.35], [3136, 0.28], [4699, 0.2]]) T(f * j, f * j, d, 0.1 * k); break;
      case 'bow': for (const f of [440, 660]) T(f * j, f * j * 0.99, 0.22 * k, 0.12 * k, 'sawtooth'); H(3400, 2000, 0.05, 0.2 * k, 3); break;
      case 'tube': T(310 * j, 290 * j, 0.16, 0.22 * k, 'triangle'); T(1240 * j, 1200 * j, 0.1, 0.08 * k); break;
      case 'brass': T(1180 * j, 1170 * j, 0.26, 0.11 * k); T(1770 * j, 1760 * j, 0.18, 0.07 * k); break;
      case 'wood': T(520 * j, 380 * j, 0.06, 0.34 * k, 'triangle'); T(1050 * j, 900 * j, 0.035, 0.14 * k, 'triangle'); H(1300, 800, 0.03, 0.3 * k, 5); break;
      case 'iron': for (const [f, d] of [[392, 0.5], [1037, 0.4], [2113, 0.25]]) T(f * j, f * j * 0.995, d * (0.5 + k / 2), 0.1 * k, 'triangle'); break;
      case 'lamp': for (let i = 0; i < 3; i++) { H(3600 + Math.random() * 3600, 1500, 0.035, 0.34 * k, 2, 'bandpass', i * 0.026); T(120 + i * 40, 60, 0.04, 0.18 * k, 'sawtooth', i * 0.026); } break;
      case 'chalk': H(4200, 5600, 0.05, 0.3 * k, 6); T(1500 * j, 1900 * j, 0.04, 0.06 * k, 'triangle'); H(5200, 3000, 0.09, 0.16 * k, 2, 'bandpass', 0.03); break;
      case 'steel': T(2637 * j, 2630 * j, 0.24, 0.09 * k); T(3951 * j, 3940 * j, 0.16, 0.06 * k); H(6000, 5000, 0.02, 0.24 * k, 3); break;
      case 'palm': H(900, 350, 0.09, 0.4 * k, 0.8); T(98 * j, 70 * j, 0.3, 0.3 * k); break;
      // rubber and an electric motor; a wooden frame with a stone in it
      case 'motor': T(96 * j, 210 * j, 0.22, 0.16 * k, 'sawtooth'); T(74 * j, 48 * j, 0.24, 0.42 * k); H(700, 260, 0.1, 0.34 * k, 0.9); break;
      case 'slate': H(3600, 2400, 0.025, 0.42 * k, 4); T(980 * j, 760 * j, 0.05, 0.2 * k, 'triangle'); T(410 * j, 330 * j, 0.07, 0.24 * k, 'triangle'); break;
      case 'fist': H(1500, 500, 0.05, 0.36 * k, 1); break;
    }
  }
  /** a short, sharp breath out, shaped by a throat of the given size. Nobody shouts. */
  private breath(size: number): void { if (size) this.hiss(620 * size, 430 * size, 0.17, 0.2, 5); this.hiss(1500 * size, 1050 * size, 0.15, 0.13, 6); this.hiss(2700 * size, 2300 * size, 0.1, 0.05, 6); }
  /** gathering breath before a law or an ultimate */
  inhale(id: FighterId, x: number): void { if (this.live) this.at(x, () => { const s = STRIKE_VOICE[id].breath; if (!s) this.tone(58, 116, 0.3, 0.1, 'sawtooth'); else this.hiss(700 * s, 1250 * s, 0.24, 0.1, 4); }); }
  play(n: Sound, x = 0): void { if (this.live) this.at(x, () => this.make(n)); }
  private make(n: Sound): void {
    const T = this.tone.bind(this), H = this.hiss.bind(this);
    switch (n) {
      case 'roar': for (const [m, v] of [[1, 0.5], [1.51, 0.26], [0.5, 0.5], [2.03, 0.12]] as const) { T(58 * m, 104 * m, 0.5, v, 'sawtooth'); T(104 * m, 38 * m, 1.3, v, 'sawtooth', 0.42); } H(420, 1400, 0.6, 0.3, 1.1); H(1400, 160, 1.3, 0.34, 0.9, 'bandpass', 0.42); break;
      case 'stomp': T(74, 18, 0.9, 1); T(40, 24, 1.2, 0.8, 'triangle', 0.03); H(1400, 60, 0.8, 0.9, 0.5, 'lowpass'); H(240, 90, 1.1, 0.4, 0.8, 'lowpass', 0.12); break;
      case 'laugh': for (let i = 0; i < 6; i++) for (const [m, v] of [[1, 0.3], [1.5, 0.16], [0.5, 0.26]] as const) T((168 - i * 11) * m, (118 - i * 8) * m, 0.12, v, 'sawtooth', i * 0.155); H(500, 260, 0.9, 0.12, 2); break;
      case 'clap': for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) H(1500 + k * 260, 900, 0.045, 0.42, 1.3, 'bandpass', 0.12 + i * 0.57 + k * 0.011); break;
      case 'whoosh': H(900, 2600, 0.12, 0.22, 1.4); break;
      case 'hit': T(210, 60, 0.13, 0.55, 'triangle'); H(2400, 500, 0.08, 0.5, 0.8); break;
      case 'heavy': T(150, 32, 0.36, 0.95); T(320, 50, 0.15, 0.4, 'square'); H(3200, 180, 0.28, 0.75, 0.6, 'lowpass'); break;
      case 'block': T(520, 300, 0.07, 0.25, 'square'); H(1500, 900, 0.06, 0.3, 3); break;
      case 'parry': T(1480, 1470, 0.5, 0.3); T(2217, 2210, 0.4, 0.2); T(2960, 2950, 0.3, 0.14); H(6000, 3000, 0.12, 0.35, 1); break;
      case 'counter': for (const [i, f] of [523, 784, 1047, 1568].entries()) T(f, f, 0.26, 0.22, 'triangle', i * 0.045); H(300, 6000, 0.25, 0.4, 1); break;
      case 'force': T(70, 190, 0.6, 0.4, 'sawtooth'); H(200, 1400, 0.65, 0.35, 1.2); break;
      case 'field': T(260, 52, 0.75, 0.5); T(268, 50, 0.75, 0.35, 'triangle'); break;
      case 'frame': for (let i = 0; i < 5; i++) T(1760, 1700, 0.04, 0.2, 'square', i * 0.12); T(440, 880, 0.6, 0.14); break;
      case 'ult': T(55, 440, 1.1, 0.5, 'sawtooth'); T(110, 880, 1.1, 0.25, 'square'); H(200, 7000, 1.1, 0.4, 1); break;
      case 'boom': T(90, 22, 1, 1); H(4000, 70, 1.1, 0.95, 0.4, 'lowpass'); break;
      case 'train': T(311, 305, 0.9, 0.2, 'sawtooth'); T(370, 364, 0.9, 0.2, 'sawtooth'); T(466, 460, 0.9, 0.16, 'sawtooth'); H(500, 300, 1, 0.4, 1); break;
      case 'photon': T(1900, 500, 0.14, 0.2, 'sawtooth'); T(2600, 900, 0.1, 0.14); break;
      case 'freeze': T(2100, 1050, 0.3, 0.2, 'triangle'); H(7000, 2500, 0.25, 0.25, 4); break;
      case 'jump': H(500, 1500, 0.1, 0.16, 1); break;
      case 'ui': T(660, 880, 0.06, 0.16, 'triangle'); break;
      case 'smash': H(1800, 300, 0.16, 0.45, 0.8); T(240, 90, 0.1, 0.3, 'square'); H(2600, 900, 0.09, 0.3, 2, 'bandpass', 0.05); break;
      case 'zap': for (let i = 0; i < 6; i++) { H(3000 + Math.random() * 5000, 1200, 0.05, 0.5, 2, 'bandpass', i * 0.035); T(90 + Math.random() * 120, 60, 0.05, 0.3, 'sawtooth', i * 0.035); } break;
      case 'splash': H(900, 3200, 0.5, 0.6, 0.5); H(400, 120, 0.7, 0.5, 0.6, 'lowpass'); T(180, 60, 0.3, 0.3); break;
      case 'chime': for (const [i, f] of [880, 1109, 1319, 1760].entries()) T(f, f, 0.6, 0.13, 'sine', i * 0.05); break;
      case 'clang': T(420, 410, 0.5, 0.25, 'triangle'); T(1130, 1120, 0.4, 0.16); T(1890, 1870, 0.3, 0.1); T(120, 40, 0.3, 0.7); break;
      case 'geiger': for (let i = 0; i < 9; i++) H(5000, 3500, 0.012, 0.6, 1.5, 'bandpass', Math.random() * 0.4); T(330, 660, 0.4, 0.12); break;
      case 'bees': for (let i = 0; i < 4; i++) { T(210 + i * 17, 250 + i * 13, 1.3, 0.13, 'sawtooth', i * 0.06); T(233 + i * 11, 190 + i * 9, 1.2, 0.09, 'square', i * 0.05); } break;
      case 'bell': for (const [i, f] of [294, 588, 794, 1190, 1600].entries()) T(f, f * 0.997, 2.4 - i * 0.35, 0.24 / (1 + i * 0.6)); break;
      case 'scene': T(41, 82, 1.4, 0.7, 'sawtooth'); H(150, 5000, 1.35, 0.4, 0.8); T(147, 147, 3.6, 0.13, 'triangle', 1.3); T(220, 220, 3.4, 0.1, 'triangle', 1.35); T(294, 294, 3.2, 0.09, 'sine', 1.4); T(60, 1100, 1.1, 0.25, 'sawtooth', 3.15); H(300, 8000, 1.1, 0.5, 1, 'bandpass', 3.2); break;
      // one voice for each kind of law, so that a familiar ear knows what is coming
      case 'prism': for (const [i, f] of [1047, 1175, 1319, 1568, 1760, 2093].entries()) T(f, f * 1.01, 0.22, 0.09, 'sine', i * 0.028); H(3000, 7000, 0.24, 0.12, 3); break;
      case 'pendulum': T(196, 98, 0.5, 0.3, 'triangle'); H(300, 1600, 0.24, 0.3, 1.4); H(1600, 300, 0.24, 0.2, 1.4, 'bandpass', 0.24); break;
      case 'coil': for (let i = 0; i < 5; i++) { H(2600 + i * 700, 1400, 0.045, 0.36, 2.4, 'bandpass', i * 0.04); T(100 * (1 + i * 0.5), 100, 0.05, 0.2, 'square', i * 0.04); } T(60, 62, 0.45, 0.24, 'sawtooth'); break;
      case 'rotor': for (let i = 0; i < 3; i++) T(120, 240, 0.5, 0.16, 'sawtooth', i * 0.055); H(400, 1500, 0.5, 0.2, 2); break;
      case 'ray': T(1400, 1420, 0.3, 0.1, 'triangle'); for (let i = 0; i < 6; i++) H(5200, 3600, 0.012, 0.5, 1.5, 'bandpass', Math.random() * 0.26); break;
      case 'veil': T(185, 178, 0.7, 0.2); T(277, 262, 0.7, 0.13); H(2400, 900, 0.6, 0.12, 0.7); break;
      case 'arrow': T(330, 165, 0.12, 0.3, 'triangle'); H(1600, 5200, 0.2, 0.32, 2.2, 'bandpass', 0.03); break;
      case 'lute': for (const [i, f] of [220, 330, 440, 554].entries()) T(f, f * 0.998, 0.45, 0.14, 'triangle', i * 0.035); break;
      case 'needle': T(3136, 3130, 0.3, 0.1); H(5200, 7600, 0.1, 0.24, 5); break;
      case 'turning': T(147, 294, 0.6, 0.16, 'triangle'); T(220, 440, 0.6, 0.1, 'triangle'); H(260, 900, 0.6, 0.22, 1.2); break;
      case 'tick': T(1200, 1100, 0.03, 0.12, 'square'); break;
      case 'nope': T(170, 130, 0.12, 0.2, 'square'); break;
      case 'clash': T(80, 240, 2.4, 0.3, 'sawtooth'); H(400, 3000, 2.4, 0.25, 0.7); break;
      case 'round': T(196, 196, 0.5, 0.3, 'triangle'); T(294, 294, 0.5, 0.25, 'triangle', 0.02); break;
      case 'ko': T(120, 24, 1.4, 1); H(5000, 80, 1.3, 0.7, 0.5, 'lowpass'); T(1046, 1040, 1.2, 0.15, 'triangle'); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => T(f, f, 0.42, 0.24, 'triangle', i * 0.09)); break;
      case 'lose': [440, 415, 349, 294].forEach((f, i) => T(f, f * 0.99, 0.4, 0.2, 'triangle', i * 0.14)); break;
      case 'right': T(784, 784, 0.12, 0.25, 'triangle'); T(1175, 1175, 0.3, 0.25, 'triangle', 0.09); break;
      case 'wrong': T(233, 220, 0.3, 0.22, 'triangle'); break;
    }
  }

  private voices: { stop(t?: number): void }[] = [];
  /**
   * Chants a transliterated verse: a male voice made of a glottal buzz through moving vowel resonances, over a tanpura-like drone.
   * It is a synthesiser, not a recording, so it carries the rhythm and vowels of the words rather than perfect speech.
   * Long vowels (ā ī ū e o ai au) last twice as long as short ones, as they do in Sanskrit verse.
   */
  chant(say: string, who: string, delay = 0): void {
    if (!this.live) return;
    const c = this.ctx!, t0 = c.currentTime + 0.02 + delay; for (const v of this.voices) try { v.stop(); } catch { /* already over */ } this.voices = [];
    const F: Record<string, [number, number, number]> = { a: [660, 1180, 2450], i: [310, 2150, 2850], u: [340, 800, 2300], e: [430, 1920, 2600], o: [450, 830, 2400], r: [430, 1320, 1700], m: [240, 1000, 2150] };
    const deep = { ravan: 0.7, patanjali: 0.86, sushruta: 0.94, bhaskara: 1, aryabhata: 1.14 }[who] ?? 1, base = 131 * deep, syl: { v: string; d: number; c: string }[] = [], text = say.toLowerCase().replace(/ai/g, 'e').replace(/au/g, 'o').replace(/[^\p{L} ]/gu, ' ');
    let cons = ''; for (const ch of text) { const long = 'āīūeo'.includes(ch), v = ({ ā: 'a', ī: 'i', ū: 'u', ṛ: 'r' } as Record<string, string>)[ch] ?? ch; if (ch === ' ') continue; if ('aiueo'.includes(v) || ch === 'ṛ') { syl.push({ v, d: long ? 0.3 : 0.165, c: cons }); cons = ''; } else { cons = ch; if ('ṃ'.includes(ch) && syl.length) syl.push({ v: 'm', d: 0.18, c: '' }); } } if (!syl.length) return; if (/[mṃ]$/.test(text.trim())) syl.push({ v: 'm', d: 0.55, c: '' });
    const all = syl.reduce((s, q) => s + q.d, 0), k = Math.min(1.1, 2.9 / all), len = all * k + 0.35, out = c.createGain(), src = c.createGain(); out.gain.setValueAtTime(0.0001, t0); out.gain.linearRampToValueAtTime(0.85, t0 + 0.07); out.gain.setValueAtTime(0.85, t0 + len - 0.3); out.gain.linearRampToValueAtTime(0.0001, t0 + len + 0.1); out.connect(this.out);
    // a short echo gives the voice a room to stand in
    const dl = c.createDelay(0.5), fb = c.createGain(); dl.delayTime.value = 0.17; fb.gain.value = 0.28; out.connect(dl).connect(fb).connect(this.out);
    const osc = [1, 1.006, 0.5].map((m, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = base * m; g.gain.value = i === 2 ? 0.35 : 0.5; o.connect(g).connect(src); o.start(t0); o.stop(t0 + len + 0.15); this.voices.push(o); return { o, m }; }), vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5.2; vg.gain.value = base * 0.011; vib.connect(vg); for (const { o } of osc) vg.connect(o.frequency); vib.start(t0); vib.stop(t0 + len + 0.15);
    const bands = [0, 1, 2].map((i) => { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.Q.value = [6, 9, 11][i]; g.gain.value = [1.5, 0.85, 0.4][i]; src.connect(b).connect(g).connect(out); return b; });
    // three reciting tones, like Vedic chant: home, the step below, the step above
    let t = t0; syl.forEach((q, i) => { const d = q.d * k, f = F[q.v] ?? F.a, end = i === syl.length - 1, step = end ? 1 : q.d > 0.25 && i % 3 === 2 ? 1.122 : i % 4 === 3 ? 0.891 : 1; bands.forEach((b, j) => b.frequency.setTargetAtTime(f[j], t, 0.022)); for (const { o, m } of osc) o.frequency.setTargetAtTime(base * m * step, t, 0.03);
      src.gain.setTargetAtTime(q.c && !'mnṃṇñyrlv'.includes(q.c) ? 0.05 : 0.45, Math.max(t0, t - 0.028), 0.008); src.gain.setTargetAtTime(q.v === 'm' ? 0.6 : 1, t + 0.012, 0.018); if (q.c && 'sśṣhc'.includes(q.c)) this.hiss(q.c === 'h' ? 1500 : 5200, q.c === 'h' ? 1200 : 4200, 0.07, 0.09, 1.2, 'bandpass', Math.max(0, t - c.currentTime - 0.04)); t += d; });
    for (const [m, v] of [[0.5, 0.09], [0.749, 0.05], [1, 0.05]] as const) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = base * m; g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.3); g.gain.linearRampToValueAtTime(0.0001, t0 + len + 0.6); o.connect(g).connect(this.out); o.start(t0); o.stop(t0 + len + 0.65); this.voices.push(o); }
  }

  /* ------------------------------------------------------------ music */
  private songs = new Map<FighterId, Promise<AudioBuffer | null>>(); private song: { id: FighterId; s: AudioBufferSourceNode; g: GainNode } | null = null; private wanted: FighterId = 'newton';
  private composer: Worker | null = null; private waiting = new Map<FighterId, (b: AudioBuffer | null) => void>();
  private compose(id: FighterId): Promise<AudioBuffer | null> {
    return new Promise((done) => {
      try {
        if (!this.composer) {
          this.composer = new Worker(new URL('./music.worker.ts', import.meta.url), { type: 'module' });
          this.composer.onmessage = (e: MessageEvent<{ id: FighterId; L: Float32Array<ArrayBuffer>; R: Float32Array<ArrayBuffer> }>) => { const { id: k, L, R } = e.data, b = this.ctx!.createBuffer(2, L.length, SR); b.copyToChannel(L, 0); b.copyToChannel(R, 1); this.waiting.get(k)?.(b); this.waiting.delete(k); };
          // music is optional: without it the game simply stays quieter
          this.composer.onerror = () => { for (const f of this.waiting.values()) f(null); this.waiting.clear(); };
        }
        this.waiting.set(id, done); this.composer.postMessage(id);
      } catch { done(null); }
    });
  }
  /** The music of the place, faded over from what played before. Rendered in the background; the last few stay in memory. */
  theme(id: FighterId): void {
    this.wanted = id; const c = this.ctx; if (!c || this.song?.id === id) return;
    let made = this.songs.get(id); if (!made) { made = this.compose(id); if (this.songs.size > 2) this.songs.delete([...this.songs.keys()].find((k) => k !== this.song?.id)!); this.songs.set(id, made); }
    void made.then((buf) => {
      if (!buf || this.wanted !== id || this.song?.id === id) return;
      const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime, old = this.song; s.buffer = buf; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (old ? 1.2 : 0.05)); s.connect(g).connect(this.music); s.start();
      if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + 1); old.s.stop(t + 1.1); } this.song = { id, s, g };
    });
  }
}
