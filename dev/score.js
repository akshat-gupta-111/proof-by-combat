// The film's own music, played by an offline mixer: dread, a build, a drop on the first challenger, a last charge into the blackout.
// Times are the film's cuts. `at` = { eye, throne, task, power, send, roll, turn, arena, end, total }.
const D = 36.708; // D1, everything is in D minor
const hz = (semi, oct = 0) => D * 2 ** (oct + semi / 12);

export function score(ctx, out, noise, at) {
  const mix = ctx.createGain(), pump = ctx.createGain(), hall = ctx.createConvolver(), wet = ctx.createGain(), drums = ctx.createGain();
  pump.connect(mix); drums.gain.value = 1.5; drums.connect(mix); mix.connect(out); wet.gain.value = 0.3;
  // how loud each scene is: it creeps up, opens at the drop, holds its breath, and peaks in the clash
  for (const [t, v] of [[0, 0.5], [at.throne, 0.42], [at.task, 0.5], [at.power, 0.48], [at.power + 2.5, 0.52], [at.send, 0.52], [at.roll - 0.1, 0.62], [at.roll + 6.3, 0.7], [at.turn, 0.5], [at.arena, 0.6], [at.arena + 1.6, 0.52], [at.arena + 3.55, 0.8]]) mix.gain.setValueAtTime(v, t); hall.connect(wet).connect(mix);
  { const n = ctx.sampleRate * 2.6, b = ctx.createBuffer(2, n, ctx.sampleRate); let s = 7; for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823 - 1) * (1 - i / n) ** 3.2; } } hall.buffer = b; }
  const curve = (k) => { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) c[i] = Math.tanh((i / 512 - 1) * k); return c; };
  const dirt = ctx.createWaveShaper(); dirt.curve = curve(4); const grit = ctx.createGain(); grit.gain.value = 0.42; dirt.connect(grit).connect(pump);
  const env = (t, a, hold, r, v) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); return g; };
  const osc = (type, f, t, dur, to, cents = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (Array.isArray(to)) o.frequency.exponentialRampToValueAtTime(to[0], t + to[1]); o.detune.value = cents; o.start(t); o.stop(t + dur); return o; };
  const hiss = (t, dur) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.start(t, (t * 0.37) % 0.9); s.stop(t + dur); return s; };
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };

  // drums
  const kick = (t, v = 1) => { const g = env(t, 0.002, 0.03, 0.3, v); osc('sine', 170, t, 0.4, [44, 0.09]).connect(g); g.connect(drums); const c = env(t, 0.001, 0.002, 0.02, v * 0.5); hiss(t, 0.04).connect(filt('highpass', 2500)).connect(c); c.connect(drums); pump.gain.setValueAtTime(1, t); pump.gain.linearRampToValueAtTime(0.5, t + 0.015); pump.gain.linearRampToValueAtTime(1, t + 0.2); };
  const taiko = (t, v = 1, f = 92) => { const g = env(t, 0.003, 0.02, 0.55, v); osc('sine', f * 1.7, t, 0.7, [f * 0.62, 0.16]).connect(g); g.connect(drums); g.connect(hall); const s = env(t, 0.001, 0.01, 0.09, v * 0.5); const b = filt('bandpass', 420, 0.8); hiss(t, 0.14).connect(b).connect(s); s.connect(drums); s.connect(hall); };
  const snare = (t, v = 1) => { const g = env(t, 0.001, 0.03, 0.17, v * 0.75), b = filt('highpass', 1300); hiss(t, 0.3).connect(b).connect(g); const h = env(t, 0.001, 0.01, 0.1, v * 0.6); osc('triangle', 240, t, 0.2, [165, 0.06]).connect(h); for (const x of [g, h]) { x.connect(drums); x.connect(hall); } };
  const hat = (t, v = 0.2) => { const g = env(t, 0.001, 0.004, 0.035, v * 1.8); hiss(t, 0.07).connect(filt('highpass', 8000)).connect(g); g.connect(drums); };
  const crash = (t, v = 0.4) => { const g = env(t, 0.002, 0.05, 1.7, v); hiss(t, 1.9).connect(filt('highpass', 4200)).connect(g); g.connect(drums); };
  const impact = (t, v = 1) => { const g = env(t, 0.003, 0.12, 1.5, v); osc('sine', 95, t, 1.9, [27, 0.7]).connect(g); g.connect(drums); taiko(t, v, 70); crash(t, v * 0.3); };

  // the low brass blast of every trailer
  const braam = (t, dur, semi = 0, v = 0.5) => { const f = filt('lowpass', 200, 1.2), g = env(t, 0.03, dur * 0.45, dur * 0.55, v); f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.16); f.frequency.exponentialRampToValueAtTime(160, t + dur); for (const [s, oct] of [[0, 0], [0, 1], [7, 1], [0, 2]]) for (const c of [-11, 9]) osc('sawtooth', hz(semi + s, oct), t, dur + 0.1, null, c).connect(f); f.connect(g); g.connect(dirt); g.connect(hall); };
  const pad = (t, dur, notes, v = 0.07, bright = 900) => { const f = filt('lowpass', bright), g = env(t, Math.min(0.5, dur * 0.3), dur * 0.5, dur * 0.4, v); for (const n of notes) for (const c of [-8, 7]) osc('sawtooth', hz(n, 2), t, dur + 0.1, null, c).connect(f); f.connect(g); g.connect(pump); g.connect(hall); };
  const string = (t, n, v = 0.12, bright = 2600, len = 0.09) => { const f = filt('lowpass', bright, 1.5), g = env(t, 0.004, len * 0.4, len, v); for (const c of [-9, 8]) osc('sawtooth', hz(n, 2), t, len * 1.6 + 0.05, null, c).connect(f); f.connect(g); g.connect(pump); g.connect(hall); };
  const bass = (t, n, len, v = 0.42) => { const f = filt('lowpass', 900, 3), g = env(t, 0.004, len * 0.6, len * 0.35, v); f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(260, t + len); osc('sawtooth', hz(n, 0), t, len + 0.05).connect(f); osc('square', hz(n, 1), t, len + 0.05, null, 6).connect(f); f.connect(g).connect(dirt); };
  const horn = (t, n, dur, v = 0.16) => { const f = filt('lowpass', 700, 0.9), g = env(t, 0.05, dur * 0.65, dur * 0.35, v); f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(2800, t + 0.13); for (const oct of [2, 3]) for (const c of [-7, 7]) osc('sawtooth', hz(n, oct), t, dur + 0.1, null, c).connect(f); f.connect(g); g.connect(mix); g.connect(hall); };
  const riser = (t, end, v = 0.3) => { const d = end - t, b = filt('bandpass', 300, 1.6), g = ctx.createGain(); b.frequency.setValueAtTime(250, t); b.frequency.exponentialRampToValueAtTime(7500, end); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, end - 0.02); g.gain.linearRampToValueAtTime(0.0001, end); hiss(t, d).connect(b).connect(g); const o = ctx.createGain(); o.gain.setValueAtTime(0.0001, t); o.gain.exponentialRampToValueAtTime(v * 0.35, end - 0.02); o.gain.linearRampToValueAtTime(0.0001, end); for (const c of [-14, 0, 13]) osc('sawtooth', hz(0, 2), t, d, [hz(0, 4), d], c).connect(o); g.connect(mix); o.connect(mix); o.connect(hall); };
  const heart = (t, v = 0.8) => { taiko(t, v, 58); taiko(t + 0.24, v * 0.65, 52); };

  // 1. the eye: a low drone and a heart
  pad(0, at.throne + 0.6, [-12, -5, 0], 0.13, 420); pad(at.throne, at.task - at.throne + 0.5, [-12, -4, 0, 3], 0.13, 650); impact(0.05, 0.7); for (const t of [1.2, 2.5, 3.8]) heart(t); riser(3, at.throne, 0.12);
  // 2. the throne: slow blasts, a clock of strings
  braam(at.throne, 2.6, 0, 0.42); impact(at.throne, 0.6); heart(at.throne + 1.5); heart(at.throne + 2.8); braam(at.throne + 2.3, 2.2, -4, 0.3); riser(at.task - 1.6, at.task, 0.16);
  // from here one pulse counts backwards from the drop, so everything lands on it
  const B = 0.525, s16 = B / 4, back = (n) => at.roll - n * B;
  braam(at.task, 2.6, 0, 0.5); impact(at.task, 0.9);
  const low = [0, 0, 3, 0, 5, 0, 3, 2]; for (let i = Math.floor((at.roll - at.task) / s16); i > 1; i--) { const t = at.roll - i * s16, k = 1 - (t - at.task > 0 ? (at.roll - t) / (at.roll - at.task) : 1); if (t > at.power + 2.1 && t < at.power + 2.5) continue; string(t, low[i % 8] + (t > at.send ? 12 : 0), 0.06 + k * 0.12, 700 + k * 3200, 0.07); if (i % 4 === 0) hat(t, 0.08 + k * 0.2); }
  for (let n = 25; n > 7; n -= 2) taiko(back(n), 0.45 + (25 - n) * 0.02, 80);
  // 3. the power goes in
  braam(at.power, 2, 3, 0.45); riser(at.power + 0.3, at.power + 2.5, 0.34); impact(at.power + 2.5, 1.1); braam(at.power + 2.5, 2.2, 0, 0.6); pad(at.power + 2.5, 2.2, [0, 7, 12, 15], 0.12, 2400);
  // 4. "send them in": a roll that breaks off just before the drop
  braam(at.send, 1.7, -4, 0.5); taiko(at.send, 0.9); riser(at.send + 0.4, at.roll - 0.26, 0.42); for (let t = back(5), g = B / 2; t < at.roll - 0.27; t += g) { const k = (t - back(5)) / (5 * B); snare(t, 0.22 + k * 0.6); if (k > 0.35) g = B / 4; if (k > 0.72) g = B / 8; }

  // 5. twelve challengers, one cut every two beats
  const chords = [[0, 'm'], [-4, 'M'], [5, 'm'], [-2, 'M'], [0, 'm'], [-5, 'M']], tune = [12, 15, 19, 17, 15, 14, 12, 14, 15, 19, 24, 19 + 2];
  impact(at.roll, 1.2); crash(at.roll, 0.6);
  for (let cut = 0; cut < 12; cut++) {
    const t = at.roll + cut * 2 * B, [r, q] = chords[cut >> 1], third = q === 'm' ? 3 : 4, hot = cut >= 6;
    if (cut % 2 === 0) { pad(t, B * 4, [r, r + third, r + 7, r + 12], 0.11, hot ? 3600 : 2400); braam(t, 1.5, r, 0.34); if (cut) crash(t, 0.32); }
    kick(t, 1); kick(t + B * 0.75, 0.7); snare(t + B, 0.95); kick(t + B * 1.5, 0.85); taiko(t, 0.9); taiko(t + B * 0.5, 0.45, 120); taiko(t + B * 1.25, 0.5, 110); if (cut % 2) { taiko(t + B * 1.5, 0.6, 130); taiko(t + B * 1.75, 0.7, 105); }
    const arp = [0, 7, 12, 7, third + 12, 7, 12, 7]; for (let i = 0; i < 8; i++) { const u = t + i * s16; string(u, r + arp[i] + (hot ? 12 : 0), 0.13, 3600, 0.06); hat(u, i % 2 ? 0.12 : 0.22); if (i % 8 !== 7) bass(u, r + (i === 6 ? 12 : 0), s16 * 0.9, 0.4); }
    horn(t, tune[cut], B * 1.9, hot ? 0.17 : 0.13); if (hot) horn(t, tune[cut] - 12 + (cut % 2 ? 7 : 0), B * 1.9, 0.08);
  }

  // 6. his turn: everything drops away but the heart and one string
  impact(at.turn, 1.1); braam(at.turn, 2.8, 0, 0.6); pad(at.turn, 3.4, [-12, -5, 0], 0.13, 500); for (const x of [1.3, 1.95, 2.55]) heart(at.turn + x, 0.95); for (let t = at.turn + 1.3; t < at.turn + 3.2; t += s16) string(t, 0, 0.09, 1200, 0.05);
  const jump = at.turn + 3.35, land = at.arena + 0.95; impact(jump, 0.9); riser(at.turn + 2.3, jump, 0.3); riser(jump + 0.1, land - 0.06, 0.45);
  // 7. the stare
  impact(land, 1.35); braam(land, 1.7, 0, 0.62); const cast = at.arena + 3.6; for (let t = land + 0.5, i = 0; t < cast - 0.2; t += s16, i++) { const k = (t - land) / (cast - land); string(t, [0, 1, 0, 3][i % 4] + 12, 0.07 + k * 0.1, 900 + k * 3000, 0.05); }
  taiko(at.arena + 2.3, 1); braam(at.arena + 2.3, 0.75, 0, 0.45); taiko(at.arena + 2.95, 1); braam(at.arena + 2.95, 0.7, 1, 0.5); for (let i = 0; i < 6; i++) snare(cast - 0.42 + i * 0.07, 0.25 + i * 0.1);
  // 8. the clash: twice as fast, always climbing, cut dead by the blackout
  const black = at.arena + 6.6, b2 = (black - cast) / 8, q = b2 / 4; impact(cast, 1.25); crash(cast, 0.5); riser(cast + 0.6, black, 0.5);
  for (let i = 0; i < 32; i++) { const t = cast + i * q, up = [0, 0, 1, 1, 3, 3, 5, 6][i >> 2]; bass(t, up, q * 0.9, 0.42); string(t, up + [12, 19, 24, 19][i % 4], 0.15, 4200, 0.05); hat(t, 0.2); if (i % 4 === 0) { kick(t, 1); taiko(t, 0.8); horn(t, up + 12, b2 * 0.95, 0.17); } if (i % 4 === 2) { snare(t, 0.9); if (i > 15) kick(t, 0.7); } if (i > 23) snare(t, 0.4 + (i - 24) * 0.06); }
  // nothing plays through the black
  mix.gain.setValueAtTime(0.8, black); mix.gain.linearRampToValueAtTime(0.0001, black + 0.03); mix.gain.setValueAtTime(0.0001, at.end - 0.01); mix.gain.linearRampToValueAtTime(0.55, at.end);
  // 9. the name
  impact(at.end + 0.03, 1.35); braam(at.end + 0.03, 3, 0, 0.62); pad(at.end + 0.03, 3.6, [0, 7, 12, 15, 19], 0.13, 2600); horn(at.end + 0.03, 12, 2.4, 0.16); horn(at.end + 0.03, 19, 2.4, 0.12); heart(at.end + 2.6, 0.9); heart(at.end + 3.6, 0.7);
  mix.gain.setValueAtTime(0.55, at.total - 0.5); mix.gain.linearRampToValueAtTime(0.0001, at.total - 0.02);
}
