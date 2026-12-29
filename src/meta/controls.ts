import type { Law } from '../sim/types';

export type Action = 'left' | 'right' | 'jump' | 'guard' | 'strike' | Law | 'ult' | 'special' | 'assist';
/** Everything a player can put on a key, in the order the Controls screen lists it. Keys are `KeyboardEvent.code`s; the first one is shown in hints. */
export const ACTIONS: { id: Action; label: string; keys: string[] }[] = [
  { id: 'left', label: 'Move left', keys: ['KeyA', 'ArrowLeft'] },
  { id: 'right', label: 'Move right', keys: ['KeyD', 'ArrowRight'] },
  { id: 'jump', label: 'Jump', keys: ['KeyW', 'ArrowUp', 'Space'] },
  { id: 'guard', label: 'Guard', keys: ['KeyK', 'KeyS', 'ArrowDown'] },
  { id: 'strike', label: 'Strike', keys: ['KeyJ', 'KeyX'] },
  { id: 'force', label: 'Force law', keys: ['Digit1', 'KeyU'] },
  { id: 'field', label: 'Field law', keys: ['Digit2', 'KeyI'] },
  { id: 'frame', label: 'Frame law', keys: ['Digit3', 'KeyO'] },
  { id: 'ult', label: 'Ultimate', keys: ['Digit4', 'KeyL'] },
  { id: 'special', label: 'Special move', keys: ['Digit5', 'KeyP'] },
  { id: 'assist', label: 'Call teammate', keys: ['Digit6', 'KeyH'] },
];
export const SLOTS = 3;
export type Keys = Record<Action, string[]>;
const labelOf = (id: Action): string => ACTIONS.find((a) => a.id === id)!.label;

export const defaultKeys = (): Keys => Object.fromEntries(ACTIONS.map((a) => [a.id, [...a.keys]])) as Keys;
/** Escape pauses, and the browser or system wants the rest for itself. */
export const usable = (code: string): boolean => /^[A-Za-z][A-Za-z0-9]{1,24}$/.test(code) && !/^(Escape|Tab|F\d+|Control|Alt|Meta|OS|ContextMenu|CapsLock|NumLock|ScrollLock|PrintScreen|Pause|Backspace|Delete|Unidentified|Audio|Media|Browser|Launch|Volume)/.test(code);

/** Saved keys may be damaged or older than an action: keep what is valid, and give the rest their usual keys. */
export function tidyKeys(raw: unknown): Keys {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, used = new Set<string>(), out = {} as Keys;
  const take = (codes: unknown): string[] => (Array.isArray(codes) ? codes : []).filter((c): c is string => typeof c === 'string' && usable(c) && !used.has(c) && !!used.add(c)).slice(0, SLOTS);
  for (const a of ACTIONS) out[a.id] = take(saved[a.id]);
  for (const a of ACTIONS) if (!out[a.id].length) out[a.id] = take(a.keys);
  return ACTIONS.every((a) => out[a.id].length) ? out : defaultKeys();
}

/** Put a key on an action. A key can do only one thing, so one that is taken trades places. Returns what to tell the player. */
export function bindKey(keys: Keys, id: Action, slot: number, code: string): { ok: boolean; note: string } {
  if (!usable(code)) return { ok: false, note: 'That key belongs to the browser or the system. Try another one.' };
  const mine = keys[id], at = Math.min(slot, mine.length), old = mine[at] as string | undefined; if (old === code) return { ok: true, note: '' };
  const holder = ACTIONS.find((a) => keys[a.id].includes(code))?.id; let note = `${keyName(code)} is now ${labelOf(id)}.`;
  if (holder) {
    const theirs = keys[holder], i = theirs.indexOf(code);
    if (old) { theirs[i] = old; if (holder !== id) note = `${keyName(code)} is now ${labelOf(id)}, and ${keyName(old)} is ${labelOf(holder)}.`; }
    else if (holder === id) return { ok: true, note: '' };
    else if (theirs.length === 1) return { ok: false, note: `${keyName(code)} is the only key for ${labelOf(holder)}. Give that another key first.` };
    else { theirs.splice(i, 1); note = `${keyName(code)} moved from ${labelOf(holder)} to ${labelOf(id)}.`; }
  }
  mine[at] = code; return { ok: true, note };
}
export function freeKey(keys: Keys, id: Action, slot: number): { ok: boolean; note: string } {
  if (slot >= keys[id].length) return { ok: true, note: '' };
  if (keys[id].length === 1) return { ok: false, note: `${labelOf(id)} needs at least one key.` };
  keys[id].splice(slot, 1); return { ok: true, note: '' };
}
export const lookup = (keys: Keys): Map<string, Action> => new Map(ACTIONS.flatMap((a) => keys[a.id].map((c): [string, Action] => [c, a.id])));

/* ---------------- what is printed on the key ---------------- */
const NAMES: Record<string, string> = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Enter: 'Enter', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', NumpadEnter: 'Num Enter',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num ÷', NumpadDecimal: 'Num .',
  Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', PageUp: 'Page up', PageDown: 'Page down',
};
/** real letters on keyboards that are not QWERTY, where the browser can tell us */
let layout: { get(code: string): string | undefined } | null = null;
export async function readLayout(): Promise<void> {
  try { layout = (await (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap()) ?? null; } catch { /* the standard names will do */ }
}
export function keyName(code: string): string {
  if (/^(Arrow|Numpad|Shift|Space|Enter|Page)/.test(code)) return NAMES[code] ?? code.replace('Numpad', 'Num ');
  return layout?.get(code)?.toUpperCase() ?? NAMES[code] ?? code.replace(/^(Key|Digit)/, '');
}
