import { describe, expect, it } from 'vitest';
import { ACTIONS, bindKey, defaultKeys, freeKey, keyName, lookup, tidyKeys, type Keys } from '../src/meta/controls';

const whole = (k: Keys) => { const all = ACTIONS.flatMap((a) => k[a.id]); expect(new Set(all).size).toBe(all.length); for (const a of ACTIONS) { expect(k[a.id].length).toBeGreaterThan(0); expect(k[a.id].length).toBeLessThan(4); } };

describe('controls', () => {
  it('starts with a key for everything and no key used twice', () => whole(defaultKeys()));
  it('puts a new key on an action', () => { const k = defaultKeys(); expect(bindKey(k, 'strike', 0, 'KeyF').ok).toBe(true); expect(lookup(k).get('KeyF')).toBe('strike'); expect(lookup(k).get('KeyJ')).toBeUndefined(); whole(k); });
  it('swaps keys that are already taken', () => { const k = defaultKeys(); bindKey(k, 'strike', 0, 'KeyK'); expect(k.strike[0]).toBe('KeyK'); expect(k.guard[0]).toBe('KeyJ'); whole(k); bindKey(k, 'jump', 0, 'Space'); expect(k.jump).toEqual(['Space', 'ArrowUp', 'KeyW']); whole(k); });
  it('never leaves an action without a key', () => {
    const k = defaultKeys(); expect(freeKey(k, 'ult', 1).ok).toBe(true); expect(freeKey(k, 'ult', 0).ok).toBe(false); expect(bindKey(k, 'left', 2, 'Digit4').ok).toBe(false); whole(k);
    expect(bindKey(k, 'left', 2, 'KeyL').ok).toBe(true); expect(bindKey(k, 'left', 0, 'Digit4').ok).toBe(true); expect(k.ult).toEqual(['KeyA']); whole(k);
  });
  it('refuses keys the browser needs', () => { for (const c of ['Escape', 'Tab', 'F5', 'ControlLeft', 'AltLeft', 'MetaLeft', '']) expect(bindKey(defaultKeys(), 'jump', 0, c).ok).toBe(false); });
  it('repairs damaged or older saves', () => {
    for (const raw of [undefined, null, 7, 'x', [], { left: 'KeyA' }, { left: [1, null, 'Escape'] }]) expect(tidyKeys(raw)).toEqual(defaultKeys());
    const old: Partial<Keys> = { ...defaultKeys(), strike: ['Digit4', 'KeyJ'] }; delete old.ult; const k = tidyKeys(old); expect(k.strike).toEqual(['Digit4', 'KeyJ']); expect(k.ult).toEqual(['KeyL']); whole(k);
    whole(tidyKeys({ ...old, strike: ['Digit4', 'KeyL'] })); whole(tidyKeys({ left: ['KeyZ'], right: ['KeyZ'] }));
  });
  it('names keys the way they are printed', () => { expect(['KeyA', 'Digit1', 'Space', 'ArrowLeft', 'Numpad7', 'Semicolon'].map(keyName)).toEqual(['A', '1', 'Space', '←', 'Num 7', ';']); });
});
