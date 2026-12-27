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
  play(n: 'whoosh' | 'hit' | 'heavy' | 'block' | 'parry' | 'counter' | 'force' | 'field' | 'frame' | 'ult' | 'boom' | 'jump' | 'ui' | 'nope' | 'ko' | 'win' | 'lose' | 'clash' | 'round' | 'right' | 'wrong' | 'train' | 'freeze' | 'photon' | 'tick' | 'smash' | 'zap' | 'splash' | 'chime' | 'clang' | 'geiger'): void {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const T = this.tone.bind(this), H = this.hiss.bind(this);
    switch (n) {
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
