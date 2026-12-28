import { describe, expect, it } from 'vitest';
import { Bot } from '../src/ai/bot';
import { EMOTES } from '../src/boss/emotes';
import { Fight } from '../src/sim/fight';
import { BOSS, MOVES } from '../src/sim/tuning';
import { NO_MODS, type FighterId, type GameEvent, type Input } from '../src/sim/types';

const N: Input = { move: 0, guard: false };
const ready = (me: FighterId = 'newton', boss = true, gap = 4) => { const f = new Fight(me, 'ravan', { ...NO_MODS, boss }); while (f.phase !== 'fight') f.step(N, N); f.drain(); f.fighters[0].x = -gap / 2; f.fighters[1].x = gap / 2; for (const p of f.fighters) p.energy = 100; return f; };
const run = (f: Fight, n: number, a: Input = N, b: Input = N) => { const ev: GameEvent[] = []; for (let i = 0; i < n; i++) { f.step(a, b); ev.push(...f.drain()); } return ev; };
const until = (f: Fight, ok: () => boolean, a: Input = N, b: Input = N, max = 600) => { const ev: GameEvent[] = []; while (!ok() && max-- > 0) { f.step(a, b); ev.push(...f.drain()); } expect(max).toBeGreaterThan(0); return ev; };
/** he lands his mountain on a player who stands still, then shows off */
const flex = (f: Fight) => { f.fighters[0].hp = 100; f.fighters[1].energy = 100; f.fighters[0].invuln = 0; f.step(N, { ...N, law: 'field' }); const ev = until(f, () => f.fighters[1].state === 'flex'); return ev.concat(f.drain()); };
const strike = (f: Fight) => { f.fighters[0].x = f.fighters[1].x - 1; f.fighters[0].y = 0; f.fighters[0].state = 'idle'; f.step({ ...N, strike: true }, N); return run(f, 20); };

describe('what Ravan teaches', () => {
  const far = (gap: number) => { const f = ready('newton', false, gap); f.step(N, { ...N, law: 'force' }); return run(f, 160).flatMap((e) => (e.type === 'hit' && e.key === 'ravan.force' ? [e.dmg] : []))[0]; };
  it('a thinner edge presses harder: the moon blade hurts more from far away', () => expect(far(7)).toBeGreaterThan(far(1.6) * 1.4));
  it('the mountain can be walked out of', () => { const f = ready('newton', false); f.step(N, { ...N, law: 'field' }); expect(run(f, 180, { ...N, move: -1 }).some((e) => e.type === 'hit')).toBe(false); });
  it('Maya takes the laws away for a while, not the strikes', () => {
    const f = ready('newton', false, 3); f.step(N, { ...N, law: 'frame' }); until(f, () => f.fighters[0].mute > 0); until(f, () => f.fighters[0].state === 'idle'); f.drain();
    f.step({ ...N, law: 'force' }, N); expect(run(f, 2).some((e) => e.type === 'nope' && e.why === 'mute')).toBe(true); f.step({ ...N, strike: true }, N); f.step(N, N); expect(f.fighters[0].state).toBe('strike');
    until(f, () => f.fighters[0].mute <= 0); f.step({ ...N, law: 'force' }, N); f.step(N, N); run(f, 30); expect(['cast', 'recover', 'rush']).toContain(f.fighters[0].state);
  });
});

describe('the final boss', () => {
  it('shows off after a critical hit, with a new emote each time', () => {
    const f = ready(), seen: number[] = []; for (let i = 0; i < EMOTES.length; i++) { for (const e of flex(f)) if (e.type === 'flex') seen.push(e.n % EMOTES.length); until(f, () => f.fighters[1].state === 'idle' && f.fighters[0].state === 'idle'); f.time = 60; }
    expect(new Set(seen).size).toBe(EMOTES.length);
  });
  it('stays quiet after a small hit', () => { const f = ready('newton', true, 1); f.step(N, { ...N, strike: true }); expect(run(f, 120).some((e) => e.type === 'flex')).toBe(false); });
  it('does not show off outside the boss fight', () => { const f = ready('newton', false); f.step(N, { ...N, law: 'field' }); expect(run(f, 300).some((e) => e.type === 'flex')).toBe(false); });
  it('takes more damage while he shows off, and loses a seal', () => {
    const f = ready(); flex(f); const ev = strike(f), hit = ev.find((e) => e.type === 'hit'), seal = ev.find((e) => e.type === 'seal');
    const g = ready(); const plain = strike(g).find((e) => e.type === 'hit'); expect(hit!.type === 'hit' && plain!.type === 'hit' && hit!.dmg / plain!.dmg).toBeCloseTo(BOSS.pride / BOSS.boon, 2); expect(seal).toMatchObject({ left: BOSS.seals - 1, why: 'pride' });
  });
  it('a counter-proof breaks a seal', () => { const f = ready(); f.step(N, { ...N, law: 'force' }); run(f, 12); f.step({ ...N, law: 'frame' }, N); expect(run(f, 4).some((e) => e.type === 'seal' && e.why === 'counter')).toBe(true); });
  it('a parry breaks a seal', () => { const f = ready('newton', true, 1.2); f.step({ ...N, guard: true }, { ...N, strike: true }); expect(run(f, 14, { ...N, guard: true }).some((e) => e.type === 'seal' && e.why === 'parry')).toBe(true); });
  it('rises once a round while a seal is left', () => {
    const f = ready(); f.fighters[1].hp = 1; expect(strike(f).some((e) => e.type === 'reborn')).toBe(true); expect(f.phase).toBe('fight'); expect(f.fighters[1].hp).toBe(BOSS.hp);
    run(f, Math.ceil(BOSS.safe * 60)); f.fighters[1].hp = 1; const ev = strike(f); expect(ev.some((e) => e.type === 'reborn')).toBe(false); expect(f.phase).not.toBe('fight');
  });
  it('stays down once all three seals are broken, and has them back next round', () => {
    const f = ready(); f.boss.seals = 0; f.fighters[1].hp = 1; expect(strike(f).some((e) => e.type === 'reborn')).toBe(false); expect(f.fighters[0].wins).toBe(1); until(f, () => f.round === 2); expect(f.boss.seals).toBe(BOSS.seals);
  });
  it('is the same Ravan for everybody else: no second life without the boss rules', () => { const f = ready('newton', false); f.fighters[1].hp = 1; expect(strike(f).some((e) => e.type === 'reborn')).toBe(false); });
  it('every law he has costs what it says', () => expect(Object.values(MOVES.ravan).every((m) => m.cost >= 25)).toBe(true));
  it('is hard to beat by force, and much easier for a player who uses his pride', () => {
    const n = 120, habits = () => ({ force: 0, field: 0, frame: 0, jump: 0, guard: 0 }), rate = (knows: boolean) => {
      let won = 0;
      for (let i = 0; i < n; i++) {
        let q = 900 + i * 7; const rng = () => ((q = (q * 16807) % 2147483647) / 2147483647), f = new Fight('gupta', 'ravan', { ...NO_MODS, boss: true }), a = new Bot(0, 7, habits(), rng), b = new Bot(1, 8, habits(), rng);
        for (let k = 0; k < 60 * 260 && f.phase !== 'over'; k++) {
          let inp = a.think(f); const [p, o] = f.fighters, d = Math.abs(o.x - p.x);
          if (knows && o.state === 'flex' && f.canAct(p)) inp = p.energy >= 35 && o.dur - o.t > 0.95 ? { ...N, law: d < 4 ? 'field' : 'force' } : { move: d > 1.2 ? Math.sign(o.x - p.x) : 0, guard: false, strike: d <= 1.4 };
          else if (knows && (o.state === 'hit' || o.state === 'stagger') && d < 1.5) inp = { ...N, strike: true };
          f.step(inp, b.think(f)); f.drain();
        }
        if (f.winner === 0) won++;
      }
      return won / n;
    };
    const plain = rate(false), clever = rate(true); console.log('boss', { plain, clever }); expect(plain).toBeGreaterThan(0.15); expect(plain).toBeLessThan(0.5); expect(clever).toBeGreaterThan(plain + 0.08);
  }, 60000);
});
