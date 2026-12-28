import type { Save } from './save';

/**
 * Gupta Ji's experience. Like a certain electric mouse he never evolves: he just keeps fighting, and it adds up.
 * A level needs level³ points in all, the common growth curve of role-playing games. Solo only: two-player
 * matches neither give nor use it, so both players always start equal.
 */
export const MAX_LEVEL = 20;
export function levelOf(exp: number): number { let n = 1; while (n < MAX_LEVEL && exp >= (n + 1) ** 3) n++; return n; }
/** how far into the current level, 0…1, and the points still missing */
export function progress(exp: number): { level: number; k: number; left: number } {
  const level = levelOf(exp); if (level >= MAX_LEVEL) return { level, k: 1, left: 0 };
  const from = level === 1 ? 0 : level ** 3, to = (level + 1) ** 3; return { level, k: (exp - from) / (to - from), left: Math.ceil(to - exp) };
}
/** damage he deals: 1 at level 1, a quarter more at the top */
export const edgeOf = (exp: number): number => 1 + ((levelOf(exp) - 1) / (MAX_LEVEL - 1)) * 0.25;

/** what the blue light has reached; `stage` is what the renderer reads */
export const STAGES = [
  { level: 1, name: 'Human', gain: '' },
  { level: 4, name: 'Blue eyes', gain: 'His eyes light up blue.' },
  { level: 8, name: 'Live wires', gain: 'Blue current runs through his hands and hair.' },
  { level: 12, name: 'Circuit', gain: 'Circuits glow through his clothes.' },
  { level: 16, name: 'Half machine', gain: 'Half of him is machine now.' },
  { level: 20, name: 'Blue machine', gain: 'Nothing human left to dodge: a robot of blue light.' },
] as const;
export const stageOf = (exp: number): number => { const l = levelOf(exp); let s = 0; STAGES.forEach((q, i) => { if (l >= q.level) s = i; }); return s; };

/** Every fight teaches something, a lost one less. */
export function earn(s: Save, t: { won: boolean; rank: number; counters: number; parries: number; duel: boolean }): { from: number; to: number } {
  const from = s.exp; s.exp = Math.min(MAX_LEVEL ** 3, from + (t.won ? 90 + t.rank * 12 + (t.duel ? 40 : 0) : 35) + Math.min(40, (t.counters + t.parries) * 8)); return { from, to: s.exp };
}
