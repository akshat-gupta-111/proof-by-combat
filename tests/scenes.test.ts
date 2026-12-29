import { describe, expect, it } from 'vitest';
import { actPose } from '../src/story/acts';
import { PROPS } from '../src/story/props';
import { scenesOf } from '../src/story/scenes';
import { subtitles } from '../src/story/subtitles';
import { HEROES, STORIES } from '../src/meta/stories';

const ACTS = ['think', 'point', 'up', 'look', 'read', 'write', 'offer', 'explain', 'stir', 'bow', 'still', 'refuse', 'sad', 'cheer', 'kneel', 'hold'];
describe('story scenes', () => {
  it('stage every chapter of everybody: two beats before the fight and one after it', () => {
    for (const id of HEROES) {
      const all = scenesOf(id); expect(all, id).toHaveLength(STORIES[id].chapters.length);
      all.forEach((c, n) => { expect(c, `${id} ${n + 1}`).toHaveLength(3); for (const b of c) { expect(ACTS, `${id} ${n + 1}`).toContain(b.act); if (!/^(board)?:./.test(b.prop)) expect(PROPS, `${id} ${n + 1}`).toContain(b.prop); } });
      // the rival is seen acting too, not only the character who is played
      expect(all.filter((c) => c.some((b) => b.foe)).length, id).toBeGreaterThanOrEqual(8);
    }
  });
  it('have a pose for every act', () => { for (const id of HEROES) for (const a of ACTS) for (const v of Object.values(actPose(id, a as never, 1.3).pose)) for (const x of [v].flat()) expect(Number.isFinite(x), `${id} ${a}`).toBe(true); });
  it('turn the text into short subtitles without losing a word', () => {
    for (const id of HEROES) for (const c of STORIES[id].chapters) for (const t of [...c.before, c.after]) {
      const s = subtitles(t); expect(s.join(' ')).toBe(t); for (const l of s) { expect(l.length, l).toBeLessThan(125); expect(l.length, l).toBeGreaterThan(6); }
    }
  });
});
