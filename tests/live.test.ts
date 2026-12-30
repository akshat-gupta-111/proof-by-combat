import { describe, expect, it } from 'vitest';
import { Bot, newHabits } from '../src/ai/bot';
import { parseLive, Tape, Viewer, type LiveMsg, type Spec } from '../src/net/live';
import { checksum } from '../src/net/protocol';
import { Fight, type Checkpoint } from '../src/sim/fight';
import { NO_MODS, ROSTER, type FighterId, type Mods } from '../src/sim/types';

const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const spec = (a: FighterId, b: FighterId, mods: Mods = NO_MODS, c: FighterId | '' = ''): Spec => ({ a, b, c, d: '', place: b, sky: 0, mods, at: null, gold: false, aura: 0, two: false });
const over = (m: LiveMsg) => parseLive(JSON.stringify(m))!; // through the wire, as text

/** somebody plays a solo match while a viewer who joined at tick `join` follows it */
function broadcast(s: Spec, seed: number, join: number, at: Spec['at'] = null) {
  const real = new Fight(s.a, s.b, s.mods, [s.c || null, null]), bots = [new Bot(0, 7, newHabits(), seeded(seed)), new Bot(1, 5, newHabits(), seeded(seed + 1))], tape = new Tape(); if (at) real.restore(at); s = { ...s, at }; tape.begin(s);
  let copy: Fight | null = null, ends = 0, bad = 0; const v = new Viewer('X', { match: (q) => { copy = new Fight(q.a, q.b, q.mods, [q.c || null, null]); if (q.at) copy.restore(q.at); }, idle: () => {}, end: () => ends++ });
  const follow = () => { for (let p = v.next(); p; p = v.next()) { copy!.step(...p); copy!.drain(); if (!v.agrees(copy!.tick, () => checksum(copy!))) bad++; } };
  let here = false; for (let n = 0; n < 60 * 400 && real.phase !== 'over'; n++) {
    const a = bots[0].think(real), b = bots[1].think(real); real.step(a, b); real.drain(); tape.press(a, b);
    if (n === join) { tape.take(); v.take(over({ t: 'match', s })); for (const r of tape.all()) v.take(over({ t: 'in', r })); here = true; }
    else if (n % 9 === 0) { const r = tape.take(); if (here && r.length) v.take(over({ t: 'in', r })); }
    if (here && real.tick % 300 === 0) { const r = tape.take(); if (r.length) v.take(over({ t: 'in', r })); v.take(over({ t: 'sum', n: real.tick, h: checksum(real) })); }
    if (here) follow();
  }
  const r = tape.take(); if (r.length) v.take(over({ t: 'in', r })); follow(); return { real, copy: copy!, bad, tape };
}

describe('watching live', () => {
  for (const [i, a] of ROSTER.entries()) it(`viewers see the same fight, from the start or joining late: ${a}`, () => {
    for (const join of [0, 1500]) { const m = broadcast(spec(a, ROSTER[(i + 4) % ROSTER.length], { ...NO_MODS, home: ROSTER[(i + 4) % ROSTER.length], shared: i % 2 === 0, talk: true }, ROSTER[(i + 7) % ROSTER.length]), 50 + i, join); expect(m.real.phase).toBe('over'); expect(m.copy.winner).toBe(m.real.winner); expect(checksum(m.copy)).toBe(checksum(m.real)); expect(m.bad).toBe(0); }
  });
  it('also against the final boss, with experience, and from the middle of a match', () => {
    const at = { round: 2, spirit: [40, 10] as [number, number], who: [{ wins: 1, ult: 30, energy: 80, special: false, called: true }, { wins: 0, ult: 60, energy: 50, special: true, called: false }] as Checkpoint['who'] };
    const m = broadcast(spec('gupta', 'ravan', { ...NO_MODS, edge: 1.2, boss: true, home: 'ravan' }, 'curie'), 9, 700, at); expect(checksum(m.copy)).toBe(checksum(m.real)); expect(m.copy.fighters.map((p) => p.wins)).toEqual(m.real.fighters.map((p) => p.wins)); expect(m.bad).toBe(0);
  });
  it('a whole match is small', () => { const m = broadcast(spec('newton', 'tesla'), 3, 0); expect([...m.tape.all()].reduce((n, r) => n + JSON.stringify(r).length, 0)).toBeLessThan(120_000); });
  it('notices when the fights differ', () => { const v = new Viewer('X', { match() {}, idle() {}, end() {} }); v.take({ t: 'sum', n: 300, h: 7 }); expect(v.agrees(299, () => 1)).toBe(true); expect(v.agrees(300, () => 8)).toBe(false); });
  it('drops anything malformed or oversized', () => {
    const s = spec('newton', 'tesla'); expect(parseLive(JSON.stringify({ t: 'match', s }))).toEqual({ t: 'match', s: { ...s, mods: { ...s.mods, home: null, shared: false, talk: false } } });
    for (const bad of ['', '{', '7', 'null', '{"t":"x"}', '{"t":"in","r":[1]}', '{"t":"in","r":[1,0]}', '{"t":"in","r":[-1,5]}', '{"t":"in","r":[1,1e9]}', JSON.stringify({ t: 'in', r: Array(3000).fill(1) }), JSON.stringify({ t: 'match', s: { ...s, a: '<img>' } }), JSON.stringify({ t: 'match', s: { ...s, mods: { ...NO_MODS, gravity: 'x' } } }), JSON.stringify({ t: 'match', s: { ...s, mods: { ...NO_MODS, clocks: 0 } } }), JSON.stringify({ t: 'match', s: { ...s, at: { round: 9 } } })]) expect(parseLive(bad), bad.slice(0, 80)).toBeNull();
    const v = new Viewer('X', { match() {}, idle() {}, end() {} }); for (let i = 0; i < 20; i++) v.take({ t: 'in', r: [0, 90_000] }); expect(v.behind).toBeLessThanOrEqual(100_000);
  });
});
