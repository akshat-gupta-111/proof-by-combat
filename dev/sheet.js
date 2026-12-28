// Dev only: contact sheets. In the console: const s = await import('/dev/sheet.js'); await s.scenes(['newton'], [0.6, 2.2, 3.9])
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const g = () => window.game, K = { W: 426, H: 240 };
function board(cols, rows) { document.getElementById('sheet')?.remove(); const c = document.createElement('canvas'); c.id = 'sheet'; const k = Math.min(1280 / cols, (720 / rows) * 16 / 9); K.W = Math.floor(k); K.H = Math.floor(k * 9 / 16); c.width = 1280; c.height = 720; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#000'; document.body.append(c); return c.getContext('2d'); }
async function setup(me, foe) {
  const s = window.stage, Fight = g().fight.constructor; g().paused = true; await s.fetch(me, foe); s.setVenue(me, 'day'); s.warmUp(me, foe); s.menu = false;
  const f = new Fight(me, foe); while (f.phase !== 'fight') f.step({ move: 0, guard: false }, { move: 0, guard: false }); f.drain(); g().fight = f; s.attach(f, false); s.setVenue(me, 'day'); return { s, f };
}
const prev = (f) => [f.fighters[0].x, f.fighters[0].y, f.fighters[1].x, f.fighters[1].y];
const grab = (c, s, i, cols, text) => { const { W, H } = K, x = (i % cols) * W, y = Math.floor(i / cols) * H; c.drawImage(s.renderer.domElement, x, y, W, H); c.font = '700 13px sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.strokeText(text, x + 6, y + 16); c.fillText(text, x + 6, y + 16); };
export async function scenes(ids, times) {
  const c = board(times.length, ids.length); let i = 0; const all = g().fight.fighters.map((q) => q.id);
  for (const id of ids) {
    const foe = id === 'einstein' ? 'newton' : 'einstein', { s, f } = await setup(id, foe); const [a, b] = f.fighters; a.hp = 40; a.x = -2.2; b.x = 2.2;
    a.state = 'scene'; b.state = 'caught'; a.t = b.t = 0; f.scene = { side: 0, t: 0 }; let k = 0;
    for (let t = 0; t < 4.4 && k < times.length; t += 1 / 30) { f.scene.t = a.t = b.t = t; s.render(f, prev(f), 1, 1 / 30, 16); if (t >= times[k]) { grab(c, s, i++, times.length, `${id} ${t.toFixed(1)}`); k++; } }
    await wait(20);
  }
  return all.length;
}
/** each law and ultimate of one scientist, a few moments after the button */
export async function moves(ids, laws, frames) {
  const c = board(frames.length, ids.length * laws.length); let i = 0; const N = { move: 0, guard: false };
  for (const id of ids) for (const law of laws) {
    const { s, f } = await setup(id, id === 'einstein' ? 'newton' : 'einstein'); f.fighters[0].energy = 100; f.fighters[0].ult = 100; f.fighters[0].x = -2; f.fighters[1].x = 2; if (law === 'special') f.fighters[0].hp = 40; let k = 0;
    for (let n = 0; n <= frames.at(-1); n++) { const p = prev(f); f.step(n === 1 ? { ...N, ...(law === 'ult' || law === 'special' ? { [law]: true } : { law }) } : N, N); for (const e of f.drain()) s.onEvent(e, f); if (n % 2 === 0 || frames.includes(n)) s.render(f, p, 1, 1 / 30, 16); if (n === frames[k]) { grab(c, s, i++, frames.length, `${id} ${law} ${n}`); k++; } }
    await wait(20);
  }
}
/** guard and the three blows of each, close up: await s.blows(['curie']) */
export async function blows(ids) {
  const shots = [[8, 'idle'], [40, 'guard'], [60, '1 up'], [63, '1'], [80, '2'], [94, '3 up'], [101, '3'], [108, '3 end']], c = board(shots.length, 4); let i = 0; const N = { move: 0, guard: false }, W = 160, H = 180;
  for (const id of ids) {
    const { s, f } = await setup(id, id === 'einstein' ? 'newton' : 'einstein'); f.fighters[0].x = -0.8; f.fighters[1].x = 0.7; let k = 0;
    for (let n = 0; n <= 108; n++) { const p = prev(f); f.step({ ...N, guard: n > 26 && n < 42, strike: n === 57 || n === 71 || n === 88 }, N); for (const e of f.drain()) s.onEvent(e, f); s.render(f, p, 1, 1 / 60, 16);
      if (n === shots[k][0]) { const e = s.renderer.domElement, h = e.height * 0.62, w = h * W / H, x = (i % 8) * W, y = Math.floor(i / 8) * H; const q = s.director.heads[0].clone().project(s.cam); c.drawImage(e, Math.max(0, Math.min(e.width - w, (q.x * 0.5 + 0.5) * e.width - w * 0.36)), e.height * 0.3, w, h, x, y, W, H); c.font = '700 12px sans-serif'; c.fillStyle = '#fff'; c.strokeText(`${id} ${shots[k][1]}`, x + 4, y + 14); c.fillText(`${id} ${shots[k][1]}`, x + 4, y + 14); i++; k++; } }
    await wait(20);
  }
}
