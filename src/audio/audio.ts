/** All sound is synthesised: no downloads. The music loop is rendered once, offline, then just repeats. */
type Wave = OscillatorType;
export class Audio {
  private ctx: AudioContext | null = null; private out!: GainNode; private music!: GainNode; private filter!: BiquadFilterNode; private noise!: AudioBuffer;
  constructor(public on: boolean) {}

  /** must be called from a user gesture */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0; this.out.connect(comp).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0.3; this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 700; this.music.connect(this.filter).connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    void this.score();
  }
  toggle(on: boolean): void { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.03); }
  /** 0 menu (muffled) … 1 full fight */
  intensity(k: number): void { if (this.ctx) this.filter.frequency.setTargetAtTime(Math.min(this.ctx.sampleRate * 0.45, 500 + 13000 * k * k), this.ctx.currentTime, 0.25); }
  suspend(p: boolean): void { if (this.ctx) void (p ? this.ctx.suspend() : this.ctx.resume()); }

  private tone(f0: number, f1: number, dur: number, vol: number, type: Wave = 'sine', delay = 0): void {
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  private hiss(f0: number, f1: number, dur: number, vol: number, q = 1, type: BiquadFilterType = 'bandpass', delay = 0): void {
    const c = this.ctx!, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  play(n: 'roar' | 'stomp' | 'laugh' | 'clap' | 'whoosh' | 'hit' | 'heavy' | 'block' | 'parry' | 'counter' | 'force' | 'field' | 'frame' | 'ult' | 'boom' | 'jump' | 'ui' | 'nope' | 'ko' | 'win' | 'lose' | 'clash' | 'round' | 'right' | 'wrong' | 'train' | 'freeze' | 'photon' | 'tick' | 'smash' | 'zap' | 'splash' | 'chime' | 'clang' | 'geiger' | 'bees' | 'bell' | 'scene'): void {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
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
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const c = this.ctx, t0 = c.currentTime + 0.02 + delay; for (const v of this.voices) try { v.stop(); } catch { /* already over */ } this.voices = [];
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

  /** Baroque harpsichord figuration (Newton) over a driving synth pulse (Einstein), D minor, 152 bpm. */
  private async score(): Promise<void> {
    const c = this.ctx!, sr = 32000, beat = 60 / 152, bars = 8, len = beat * 4 * bars, off = new OfflineAudioContext(2, Math.ceil(len * sr), sr);
    const hz = (m: number) => 440 * 2 ** ((m - 69) / 12), nb = off.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
    const note = (m: number, t: number, d: number, v: number, type: Wave, cut: number, pan = 0) => { const o = off.createOscillator(), g = off.createGain(), f = off.createBiquadFilter(), p = off.createStereoPanner(); o.type = type; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.25), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); p.pan.value = pan; o.connect(f).connect(g).connect(p).connect(off.destination); o.start(t); o.stop(t + d); };
    const hit = (t: number, d: number, v: number, f0: number, type: BiquadFilterType) => { const s = off.createBufferSource(), f = off.createBiquadFilter(), g = off.createGain(); s.buffer = nb; f.type = type; f.frequency.value = f0; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(f).connect(g).connect(off.destination); s.start(t); s.stop(t + d); };
    const kick = (t: number) => { const o = off.createOscillator(), g = off.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g).connect(off.destination); o.start(t); o.stop(t + 0.2); };
    const chords = [[50, 53, 57], [50, 53, 57], [46, 50, 53], [46, 50, 53], [43, 46, 50], [48, 52, 55], [45, 49, 52], [45, 49, 55]], fig = [0, 1, 2, 3, 2, 1, 2, 3, 4, 3, 2, 3, 1, 2, 3, 2];
    for (let b = 0; b < bars; b++) {
      const t0 = b * beat * 4, ch = chords[b], up = [...ch, ch[0] + 12, ch[1] + 12];
      for (let i = 0; i < 16; i++) { const t = t0 + i * beat / 4; note(up[fig[i]] + 24, t, 0.26, 0.13, 'sawtooth', 5200, i % 2 ? 0.35 : -0.35); note(ch[0] - 12 + (i % 8 === 6 ? 12 : 0), t, 0.16, i % 4 ? 0.2 : 0.3, 'sawtooth', 900); if (i % 2 === 0) hit(t, 0.04, i % 4 === 2 ? 0.16 : 0.08, 7000, 'highpass'); }
      for (let i = 0; i < 4; i++) { kick(t0 + i * beat); if (i % 2) hit(t0 + i * beat, 0.17, 0.42, 1500, 'bandpass'); }
      if (b % 2 === 1) kick(t0 + 3.5 * beat);
      for (const m of ch) note(m + 12, t0, beat * 4, 0.06, 'square', 1500);
    }
    try { const buf = await off.startRendering(), s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(this.music); s.start(); } catch { /* music is optional */ }
  }
}
