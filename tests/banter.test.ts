import { describe, expect, it } from 'vitest';
import { argument, Deck, LINES } from '../src/meta/banter';
import { HELPS } from '../src/meta/places';
import { ROSTER } from '../src/sim/types';

describe('trash talk', () => {
  it('everybody has something to say, short enough for a bubble', () => { for (const id of ROSTER) for (const l of [...LINES[id].open, ...LINES[id].hit, ...LINES[id].hurt, ...LINES[id].win, LINES[id].lose]) { expect(l.length, l).toBeGreaterThan(5); expect(l.length, l).toBeLessThan(80); } });
  it('no line is used twice', () => { const all = ROSTER.flatMap((id) => [...LINES[id].open, ...LINES[id].hit, ...LINES[id].hurt, ...LINES[id].win, LINES[id].lose]); expect(new Set(all).size).toBe(all.length); });
  it('every pair argues, and both sides speak', () => { for (const a of ROSTER) for (const b of ROSTER) for (let n = 0; n < 4; n++) { const t = argument(a, b, n); expect(new Set(t.map(([s]) => s)).size).toBe(2); for (const [, l] of t) expect(l.length, l).toBeLessThan(95); } });
  it('the same argument whichever side they stand on', () => { const [x, y] = [argument('newton', 'einstein'), argument('einstein', 'newton')]; expect(x.map(([, l]) => l)).toEqual(y.map(([, l]) => l)); expect(x[0][0]).toBe(1 - y[0][0]); });
  it('a deck goes round before it repeats', () => { const d = new Deck(() => 0), of = ['a', 'b', 'c']; expect([1, 2, 3, 4].map(() => d.next('k', of)).join('')).toBe('abca'); });
  it('every place says what it does', () => { for (const id of ROSTER) expect(HELPS[id].how.length).toBeGreaterThan(10); });
});
