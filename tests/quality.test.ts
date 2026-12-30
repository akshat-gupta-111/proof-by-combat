import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Governor, modest } from '../src/render/quality';

const UHD = 'ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', RTX = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)';
let kept: Record<string, string> = {};
beforeEach(() => {
  kept = {}; vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('navigator', { hardwareConcurrency: 12 }); vi.stubGlobal('devicePixelRatio', 1.5);
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; } });
});
const run = (g: Governor, ms: number | (() => number), secs: number, calm = true) => { let n = 0; for (let t = 0; t < secs * 1000; ) { const d = typeof ms === 'number' ? ms : ms(); t += d; if (g.sample(d, calm)) n++; } return n; };

describe('picture quality', () => {
  it('knows graphics that are built into the processor', () => { for (const g of [UHD, 'Mali-G57', 'Adreno (TM) 610', 'Intel(R) Iris(R) Xe Graphics', 'AMD Radeon(TM) Graphics']) expect(modest(g)).toBe(true); for (const g of [RTX, 'AMD Radeon RX 6600', 'Apple M2', 'Intel(R) Arc(TM) A750']) expect(modest(g)).toBe(false); });
  it('starts light on them and full elsewhere', () => { expect([new Governor(UHD).tier, new Governor(UHD).dpr]).toEqual([1, 1]); expect(new Governor(RTX).tier).toBe(3); });
  it('remembers what suited this device', () => { const g = new Governor(RTX); run(g, 40, 6); expect(g.tier).toBeLessThan(3); expect(new Governor(RTX).tier).toBe(g.tier); });
  it('survives a damaged note', () => { kept['proof-by-combat/quality'] = '{"a'; expect(new Governor(RTX).tier).toBe(3); kept['proof-by-combat/quality'] = '[9,"x"]'; expect(new Governor(RTX).tier).toBe(3); });
  it('leaves a slightly slow picture alone while an attack is on screen', () => { expect(run(new Governor(UHD), 22, 8, false)).toBe(0); expect(run(new Governor(UHD), 22, 8, true)).toBeGreaterThan(0); });
  it('takes fewer pixels back when they did not help', () => { const g = new Governor(UHD); run(g, 30, 30); expect(g.tier).toBe(0); expect(g.dpr).toBe(1); });
  it('keeps fewer pixels when they did', () => { const g = new Governor(UHD); run(g, () => 10 + 18 * g.dpr * g.dpr, 30); expect(g.tier).toBe(0); expect(g.dpr).toBeLessThan(0.8); });
});
