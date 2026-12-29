import { describe, expect, it } from 'vitest';
import { Bot, newHabits } from '../src/ai/bot';
import { DELAY, Lockstep } from '../src/net/lockstep';
import { checksum, pack, parse, unpack } from '../src/net/protocol';
import { Versus, type Start, type VersusHooks, type Wire } from '../src/net/versus';
import { Fight } from '../src/sim/fight';
import { cos, sin } from '../src/sim/trig';
import { ROSTER, type FighterId, type Input } from '../src/sim/types';
import { seeded } from './match';

const N: Input = { move: 0, guard: false };

describe('protocol', () => {
  it('packs every control and gets it back', () => {
    for (const move of [-1, 0, 1]) for (const law of [undefined, 'force', 'field', 'frame'] as const) for (let b = 0; b < 128; b++) {
      const i: Input = { move, law, guard: !!(b & 1), jump: !!(b & 2), strike: !!(b & 4), ult: !!(b & 8), mash: !!(b & 16), special: !!(b & 32), assist: !!(b & 64) }; expect(unpack(pack(i))).toEqual(i);
    }
  });
  it('drops anything malformed', () => {
    for (const s of ['', '{', 'null', '7', '{"t":"pick","id":"hooke"}', '{"t":"mate","id":"hooke"}', '{"t":"in","m":1,"n":-1,"v":0}', '{"t":"in","m":1,"n":1,"v":99999}', '{"t":"start","m":1}', '{"t":"nope"}']) expect(parse(s)).toBeNull();
    expect(parse('{"t":"pick","id":"curie"}')).toEqual({ t: 'pick', id: 'curie' });
  });
  it('has its own cosine that matches the real one', () => { for (let x = -40; x < 40; x += 0.0137) { expect(cos(x)).toBeCloseTo(Math.cos(x), 12); expect(sin(x)).toBeCloseTo(Math.sin(x), 12); } });
});

describe('lockstep', () => {
  it('waits for the other computer instead of guessing', () => {
    const l = new Lockstep(0, () => {}); for (let i = 0; i < DELAY; i++) expect(l.next(() => N)).not.toBeNull();
    expect(l.next(() => N)).toBeNull(); expect(l.next(() => N)).toBeNull(); l.receive(DELAY, pack({ ...N, strike: true })); expect(l.next(() => N)![1].strike).toBe(true);
  });
});

/** two browsers and a relay, with messages delivered late but in order */
function table(a: FighterId = 'newton', b: FighterId = 'einstein', lag = () => 2) {
  let now = 0; const post: { at: number; run(): void }[][] = [[], []], wires: Wire[] = [], log: string[][] = [[], []], starts: Start[][] = [[], []], loaded = [false, false];
  const players = ([a, b] as const).map((id, i) => {
    const hooks: VersusHooks = { change() {}, select: (w) => log[i].push(`select:${w}`), start: (s) => { starts[i].push(s); loaded[i] = false; void players[i].whenLoaded().then(() => { loaded[i] = true; }); }, gone: (w) => log[i].push(`gone:${w}`), refused() {} };
    return new Versus(hooks, id, null, () => {
      const w: Wire = { onopen: null, onclose: null, onmessage: null, close() {}, send: (s) => { const q = post[1 - i]; if (s[0] === '>') q.push({ at: Math.max(now + lag(), q.at(-1)?.at ?? 0), run: () => wires[1 - i].onmessage!({ data: s }) }); } };
      wires[i] = w; return w;
    });
  });
  const pump = () => { now++; for (const q of post) while (q.length && q[0].at <= now) q.shift()!.run(); };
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

  for (const [i, a] of ROSTER.entries()) it(`stays identical over a laggy line: ${a}`, async () => {
    const r = seeded(77 + i * 31), b = ROSTER[(i * 3 + 1) % ROSTER.length], t = table(a, b, () => 1 + Math.floor(r() * 9)); await t.settle(); for (const p of t.players) p.setReady(true); await t.settle(); t.players[0].confirm(); await t.settle();
    const fights = [new Fight(a, b), new Fight(a, b)], bots = [new Bot(0, 5, newHabits(), seeded(5 + i)), new Bot(1, 5, newHabits(), seeded(9 + i))]; let stalls = 0;
    for (let n = 0; n < 60 * 400 && fights.some((f) => f.phase !== 'over'); n++) {
      t.players.forEach((p, k) => { const f = fights[k]; if (f.phase === 'over') return; const inp = p.next(() => bots[k].think(f)); if (!inp) { stalls++; return; } f.step(...inp); f.drain(); p.verify(f); });
      t.pump();
    }
    expect(fights[0].phase).toBe('over'); expect(fights[1].winner).toBe(fights[0].winner); expect(checksum(fights[1])).toBe(checksum(fights[0])); expect(stalls).toBeGreaterThan(0); expect(t.log.flat().includes('select:desync')).toBe(false);
  });

  it('notices when the two fights disagree', async () => {
    const t = table(); await t.settle(); for (const p of t.players) p.setReady(true); await t.settle(); t.players[0].confirm(); await t.settle(); const fights = [new Fight('newton', 'einstein'), new Fight('newton', 'einstein')]; fights[1].fighters[0].hp = 50;
    for (let n = 0; n < 200; n++) { t.players.forEach((p, k) => { const i = p.next(() => N); if (i) { fights[k].step(...i); p.verify(fights[k]); } }); t.pump(); }
    expect(t.players.map((p) => p.phase)).toEqual(['select', 'select']); expect(t.log.flat()).toContain('select:desync');
  });
  it('needs both players for a rematch, and stays in the same place', async () => {
    const t = table(), [p, q] = t.players; await t.settle(); for (const x of t.players) x.setReady(true); await t.settle(); p.setPlace('curie'); p.confirm(); await t.settle(); p.finish(0); q.rematch(); // q is still in its last tick: ignored
    p.rematch(); await t.settle(); q.finish(0); q.catchUp(); expect(t.starts[0].length).toBe(1); q.rematch(); await t.settle();
    expect(t.starts.map((s) => s.length)).toEqual([2, 2]); expect(t.starts.flat().map((s) => s.place)).toEqual(Array(4).fill('curie')); expect(p.score).toEqual([1, 0]);
  });
  it('returns to the lobby when the connection drops', async () => { const t = table(); await t.settle(); t.wires[0].onclose!(); expect(t.log[0]).toContain('gone:lost'); expect(t.players[0].phase).toBe('lobby'); });
});
