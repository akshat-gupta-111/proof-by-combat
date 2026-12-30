import { describe, expect, it } from 'vitest';
import { Bot, newHabits } from '../src/ai/bot';
import { delayFor, Rollback, WINDOW, type Hooks } from '../src/net/rollback';
import { checksum, pack, parse, unpack, type Controls } from '../src/net/protocol';
import { Versus, type Start, type VersusHooks, type Wire } from '../src/net/versus';
import { Fight } from '../src/sim/fight';
import { cos, sin } from '../src/sim/trig';
import { NO_MODS, ROSTER, type FighterId, type GameEvent, type Input } from '../src/sim/types';
import { seeded } from './match';

const N: Input = { move: 0, guard: false };

describe('protocol', () => {
  it('packs every control and gets it back', () => {
    for (const move of [-1, 0, 1]) for (const law of [undefined, 'force', 'field', 'frame'] as const) for (let b = 0; b < 128; b++) {
      const i: Input = { move, law, guard: !!(b & 1), jump: !!(b & 2), strike: !!(b & 4), ult: !!(b & 8), mash: !!(b & 16), special: !!(b & 32), assist: !!(b & 64) }; expect(unpack(pack(i))).toEqual(i);
    }
  });
  it('drops anything malformed', () => {
    for (const s of ['', '{', 'null', '7', '{"t":"pick","id":"hooke"}', '{"t":"mate","id":"hooke"}', '{"t":"in","m":1,"n":-1,"v":[],"a":0,"f":0,"d":0}', '{"t":"in","m":1,"n":1,"v":[99999],"a":0,"f":0,"d":0}', '{"t":"in","m":1,"n":1,"v":5,"a":0,"f":0,"d":0}', `{"t":"in","m":1,"n":1,"v":[${Array(61).fill(1)}],"a":0,"f":0,"d":0}`, '{"t":"start","m":1}', '{"t":"nope"}']) expect(parse(s)).toBeNull();
    expect(parse('{"t":"pick","id":"curie"}')).toEqual({ t: 'pick', id: 'curie' });
  });
  it('has its own cosine that matches the real one', () => { for (let x = -40; x < 40; x += 0.0137) { expect(cos(x)).toBeCloseTo(Math.cos(x), 12); expect(sin(x)).toBeCloseTo(Math.sin(x), 12); } });
});

const hooks = (read: () => Input, seen: GameEvent[] = []): Hooks => ({ read, show: (e) => seen.push(e), snap() {} });
const told = (seen: GameEvent[], ...types: GameEvent['type'][]) => seen.filter((e) => types.includes(e.type)).map((e) => JSON.stringify(e));

describe('going back in time', () => {
  for (const [i, a] of ROSTER.entries()) it(`a saved fight holds everything, so playing on from it gives the same fight again: ${a}`, () => {
      const b = ROSTER[(i + 5) % ROSTER.length], f = new Fight(a, b, { ...NO_MODS, home: ROSTER[i], shared: true, talk: true }, [ROSTER[(i + 2) % ROSTER.length], ROSTER[(i + 3) % ROSTER.length]]), bots = [new Bot(0, 8, newHabits(), seeded(3 + i)), new Bot(1, 8, newHabits(), seeded(8 + i))];
      for (let n = 0; n < 60 * 60 && f.phase !== 'over'; n += 40) {
        const s = f.save(), inputs: [Input, Input][] = []; for (let k = 0; k < 40; k++) { const p: [Input, Input] = [bots[0].think(f), bots[1].think(f)]; inputs.push(p); f.step(...p); }
        const first = JSON.stringify(f), men = [...f.fighters]; f.load(s); expect(JSON.stringify(f.save())).toBe(JSON.stringify(s)); expect(f.fighters[0]).toBe(men[0]); for (const p of inputs) f.step(...p); expect(JSON.stringify(f)).toBe(first); f.drain();
      }
  });
  /** one side of a match whose other side is written by the test */
  const solo = (delay = 1) => { const f = new Fight('newton', 'einstein'), sent: Controls[] = [], r = new Rollback(0, delay, (c) => sent.push(c), () => {}); return { f, r, sent, hear: (n: number, v: Input[]) => r.receive({ n, v: v.map(pack), a: 0, f: n + v.length, d: 0 }) }; };
  it('goes on without the other player for a moment, then waits', () => { const { f, r } = solo(), h = hooks(() => N); for (let i = 0; i < WINDOW; i++) expect(r.frame(f, h)).toBe(true); expect(r.frame(f, h)).toBe(false); expect(f.tick).toBe(WINDOW); });
  it('our own button acts after one tick, however long the line is', () => {
    const { f, r, hear } = solo(); let press = false; const h = hooks(() => ({ ...N, strike: press })); for (let i = 0; i < 125; i++) { hear(i, [N]); r.frame(f, h); } expect(f.phase).toBe('fight');
    press = true; r.frame(f, h); r.frame(f, h); expect(f.fighters[0].state).toBe('strike');
  });
  it('a late button of the other player lands where it belongs, and is told once', () => {
    const { f, r, hear } = solo(), seen: GameEvent[] = [], h = hooks(() => N, seen); for (let i = 0; i < 130; i++) { hear(i, [N]); r.frame(f, h); } for (let i = 0; i < 6; i++) r.frame(f, h); expect(f.fighters[1].state).toBe('idle');
    hear(130, [{ ...N, jump: true }, N, N, N, N, N, N]); r.frame(f, h); expect(r.corrections).toBe(1); expect(f.fighters[1].y).toBeGreaterThan(0.2); for (let i = 137; i < 150; i++) { hear(i, [N]); r.frame(f, h); } expect(told(seen, 'jump')).toHaveLength(1);
    const g = new Fight('newton', 'einstein'); for (let i = 0; i < f.tick; i++) g.step(N, i === 130 ? { ...N, jump: true } : N); expect(checksum(f)).toBe(checksum(g));
  });
  it('sends controls again until they have arrived', () => { const { f, r, sent } = solo(), h = hooks(() => N); for (let i = 0; i < 5; i++) r.frame(f, h); expect(sent.at(-1)).toMatchObject({ n: 0, a: 0 }); expect(sent.at(-1)!.v).toHaveLength(6); r.receive({ n: 0, v: [], a: 4, f: 0, d: 0 }); r.frame(f, h); expect(sent.at(-1)!.n).toBe(4); });
  it('the player who is ahead slows down', () => { const { f, r, hear } = solo(), h = hooks(() => N); for (let i = 0; i < 60; i++) { hear(i, [N]); if (i) r.frame(f, h); } const even = r.pace; r.receive({ n: 60, v: [], a: 0, f: 40, d: -18 }); for (let i = 0; i < 20; i++) r.receive({ n: 60, v: [], a: 0, f: 40, d: -18 }); expect(r.pace).toBeLessThan(even); expect(r.pace).toBeGreaterThanOrEqual(0.94); });
  it('waits longer with our own buttons only on long lines', () => expect([20, 100, 200, 300].map(delayFor)).toEqual([1, 2, 2, 2]));
});

/** two browsers and a line between them: late but in order, except for fast messages, which may also overtake each other or get lost */
function table(a: FighterId = 'newton', b: FighterId = 'einstein', lag = () => 2, lose = () => false) {
  let now = 0; const loose: { at: number; run(): void }[][] = [[], []], post: { at: number; run(): void }[][] = [[], []], wires: Wire[] = [], log: string[][] = [[], []], starts: Start[][] = [[], []], loaded = [false, false];
  const players = ([a, b] as const).map((id, i) => {
    const hooks: VersusHooks = { change() {}, select: (w) => log[i].push(`select:${w}`), start: (s) => { starts[i].push(s); loaded[i] = false; void players[i].whenLoaded().then(() => { loaded[i] = true; }); }, gone: (w) => log[i].push(`gone:${w}`), refused() {} };
    return new Versus(hooks, id, null, () => {
      const w: Wire = { onopen: null, onclose: null, onmessage: null, close() {}, send: (s, fast) => { const q = post[1 - i]; if (fast) { if (!lose()) loose[1 - i].push({ at: now + lag(), run: () => wires[1 - i].onmessage!({ data: s }) }); } else if (s[0] === '>') q.push({ at: Math.max(now + lag(), q.at(-1)?.at ?? 0), run: () => wires[1 - i].onmessage!({ data: s }) }); } };
      wires[i] = w; return w;
    });
  });
  const pump = () => { now++; for (const q of post) while (q.length && q[0].at <= now) q.shift()!.run(); for (const q of loose) for (const x of q.splice(0)) if (x.at <= now) x.run(); else q.push(x); };
  const settle = async () => { for (let i = 0; i < 40; i++) { pump(); await Promise.resolve(); } };
  wires.forEach((w, side) => { w.onmessage!({ data: '{"t":"hello","ips":[],"reachable":true}' }); w.onmessage!({ data: `{"t":"paired","side":${side}}` }); });
  return { players, pump, settle, log, starts, loaded, wires };
}

describe('two-player session', () => {
  it('shares picks, and starts only when both are ready', async () => {
    const t = table('curie', 'tesla'), [p, q] = t.players; await t.settle(); expect(p.picks).toEqual(['curie', 'tesla']); expect(q.picks).toEqual(['curie', 'tesla']);
    p.setReady(true); await t.settle(); expect(t.starts[0].length).toBe(0); p.pick('raman'); expect(p.picks[0]).toBe('curie');
    q.setReady(true); await t.settle(); p.confirm(); await t.settle(); expect(t.starts[0]).toEqual(t.starts[1]); expect(t.loaded).toEqual([true, true]); expect(p.phase).toBe('fight');
  });

  it('agrees on both teammates, and nobody brings themselves', async () => {
    const t = table('curie', 'tesla'), [p, q] = t.players; await t.settle(); p.mate('hawking'); q.mate('tesla'); await t.settle(); expect(p.mates).toEqual(['hawking', '']); expect(q.mates).toEqual(['hawking', '']);
    q.mate('ramanujan'); q.pick('ramanujan'); await t.settle(); expect(p.mates).toEqual(['hawking', '']); q.mate('newton'); await t.settle();
    for (const x of t.players) x.setReady(true); await t.settle(); p.confirm(); await t.settle(); for (const s of t.starts) expect([s[0].c, s[0].d]).toEqual(['hawking', 'newton']);
  });
  it('lets only the host choose the location, while the other player watches', async () => {
    const t = table('curie', 'tesla'), [p, q] = t.players; await t.settle(); for (const x of t.players) x.setReady(true); await t.settle();
    expect([p.phase, q.phase, p.place, q.place]).toEqual(['place', 'place', 'tesla', 'tesla']); p.setPlace('raman'); await t.settle(); expect(q.place).toBe('raman');
    q.setPlace('newton'); q.confirm(); await t.settle(); expect([p.place, q.place, t.starts[0].length]).toEqual(['raman', 'raman', 0]);
    p.confirm(); await t.settle(); expect(t.starts.map((s) => s[0].place)).toEqual(['raman', 'raman']);
  });
  it('goes back to the scientists when either player asks, even as the host moves on', async () => {
    for (const who of [0, 1]) {
      const t = table(), [p, q] = t.players; await t.settle(); for (const x of t.players) x.setReady(true); await t.settle(); p.setPlace('curie'); t.players[who].setReady(false); await t.settle();
      expect([p.phase, q.phase]).toEqual(['select', 'select']); expect(p.ready).toEqual(q.ready); t.players[who].pick('raman'); t.players[who].setReady(true); await t.settle(); expect([p.phase, q.phase, q.place]).toEqual(['place', 'place', 'curie']); expect(p.picks).toEqual(q.picks);
    }
    const t = table(), [p, q] = t.players; await t.settle(); q.setReady(true); await t.settle(); q.setReady(false); p.setReady(true); await t.settle(); expect([p.phase, q.phase]).toEqual(['select', 'select']); expect(p.ready).toEqual(q.ready);
  });

  /** both play until the end, each on their own computer; `slow` makes the second one draw fewer frames */
  const play = async (a: FighterId, b: FighterId, seed: number, lag: () => number, lose: () => boolean, slow = 1) => {
    const t = table(a, b, lag, lose); await t.settle(); for (const p of t.players) p.setReady(true); await t.settle(); t.players[0].confirm(); await t.settle();
    const fights = [new Fight(a, b), new Fight(a, b)], seen: GameEvent[][] = [[], []], bots = [new Bot(0, 5, newHabits(), seeded(5 + seed)), new Bot(1, 5, newHabits(), seeded(9 + seed))], hs = fights.map((f, k) => hooks(() => bots[k].think(f), seen[k])), acc = [0, 0]; let stalls = 0, frames = 0;
    for (let n = 0; n < 60 * 500 && !t.players.every((p, k) => p.settled(fights[k])); n++) {
      t.players.forEach((p, k) => { p.pulse(n * 16.7); acc[k] += (k ? slow : 1) * p.pace; while (acc[k] >= 1) { acc[k]--; if (p.settled(fights[k])) continue; frames++; if (!p.frame(fights[k], hs[k])) { stalls++; acc[k] = 0; } } });
      t.pump();
    }
    return { t, fights, seen, stalls: stalls / frames, fixes: t.players.map((p) => p.corrections) };
  };
  for (const [i, a] of ROSTER.entries()) it(`stays identical over a bad line: ${a}`, async () => {
    const r = seeded(77 + i * 31), b = ROSTER[(i * 3 + 1) % ROSTER.length], m = await play(a, b, i, () => 2 + Math.floor(r() * 4), () => r() < 0.1);
    const [f, g] = m.fights; expect(f.phase).toBe('over'); expect(g.phase).toBe('over'); expect(g.winner).toBe(f.winner); expect(g.fighters.map((p) => p.hp)).toEqual(f.fighters.map((p) => p.hp)); expect(m.t.log.flat().includes('select:desync')).toBe(false);
    // what decides the match is told to both players, once and in the same order; and hardly anybody ever waits
    const big = ['round', 'fight', 'ko', 'over', 'scene', 'sceneEnd', 'clash', 'clashEnd'] as const; expect(told(m.seen[1], ...big)).toEqual(told(m.seen[0], ...big)); expect(told(m.seen[0], 'over')).toHaveLength(1); expect(m.fixes[0]).toBeGreaterThan(5); expect(m.stalls).toBeLessThan(0.02);
  }, 20000);
  it('stays identical when one computer is slower, and the faster one adapts', async () => { const m = await play('curie', 'tesla', 40, () => 4, () => false, 0.97); expect(m.fights[1].winner).toBe(m.fights[0].winner); expect(m.t.log.flat().includes('select:desync')).toBe(false); expect(m.stalls).toBeLessThan(0.02); }, 20000);
  it('runs without waiting between two continents', async () => { const r = seeded(6), m = await play('tesla', 'curie', 42, () => 9 + Math.floor(r() * 3), () => r() < 0.03); expect(m.fights[1].winner).toBe(m.fights[0].winner); expect(m.stalls).toBeLessThan(0.002); }, 20000);
  it('still finishes on a terrible line, by waiting', async () => { const r = seeded(4), m = await play('newton', 'raman', 41, () => 8 + Math.floor(r() * 10), () => r() < 0.3); expect(m.fights.map((f) => f.phase)).toEqual(['over', 'over']); expect(m.fights[1].winner).toBe(m.fights[0].winner); expect(m.stalls).toBeGreaterThan(0); }, 20000);

  it('notices when the two fights disagree', async () => {
    const t = table(); await t.settle(); for (const p of t.players) p.setReady(true); await t.settle(); t.players[0].confirm(); await t.settle(); const fights = [new Fight('newton', 'einstein'), new Fight('newton', 'einstein')], h = hooks(() => N); fights[1].fighters[0].hp = 50;
    for (let n = 0; n < 200; n++) { t.players.forEach((p, k) => p.frame(fights[k], h)); t.pump(); }
    expect(t.players.map((p) => p.phase)).toEqual(['select', 'select']); expect(t.log.flat()).toContain('select:desync');
  });
  it('needs both players for a rematch, and stays in the same place', async () => {
    const t = table(), [p, q] = t.players; await t.settle(); for (const x of t.players) x.setReady(true); await t.settle(); p.setPlace('curie'); p.confirm(); await t.settle(); p.finish(0); q.rematch(); // q is still in its last tick: ignored
    p.rematch(); await t.settle(); q.finish(0); q.catchUp(); expect(t.starts[0].length).toBe(1); q.rematch(); await t.settle();
    expect(t.starts.map((s) => s.length)).toEqual([2, 2]); expect(t.starts.flat().map((s) => s.place)).toEqual(Array(4).fill('curie')); expect(p.score).toEqual([1, 0]);
  });
  it('returns to the lobby when the connection drops', async () => { const t = table(); await t.settle(); t.wires[0].onclose!(); expect(t.log[0]).toContain('gone:lost'); expect(t.players[0].phase).toBe('lobby'); });
});
