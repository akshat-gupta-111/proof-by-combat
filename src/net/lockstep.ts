import type { Input, Side } from '../sim/types';
import { pack, unpack } from './protocol';

/** Controls act this many ticks after they are pressed (about 67 ms), which gives them time to reach the other computer. */
export const DELAY = 4;

/**
 * Both computers run the same deterministic fight and exchange only controls. A tick is played
 * once both players' controls for it are known, so neither side can get ahead or disagree.
 */
export class Lockstep {
  tick = 0;
  private mine = new Map<number, number>(); private theirs = new Map<number, number>();
  constructor(private side: Side, private send: (n: number, v: number) => void) {
    const idle = pack({ move: 0, guard: false });
    for (let n = 0; n < DELAY; n++) { this.mine.set(n, idle); this.theirs.set(n, idle); }
  }
  receive(n: number, v: number): void { if (n >= this.tick && n <= this.tick + 2 * DELAY + 2 && !this.theirs.has(n)) this.theirs.set(n, v); }
  /** Both players' controls for the next tick, or null while the other computer's have not arrived. */
  next(read: () => Input): [Input, Input] | null {
    const ahead = this.tick + DELAY;
    if (!this.mine.has(ahead)) { const v = pack(read()); this.mine.set(ahead, v); this.send(ahead, v); }
    const a = this.mine.get(this.tick)!, b = this.theirs.get(this.tick);
    if (b === undefined) return null;
    this.mine.delete(this.tick); this.theirs.delete(this.tick); this.tick++;
    return this.side === 0 ? [unpack(a), unpack(b)] : [unpack(b), unpack(a)];
  }
}
