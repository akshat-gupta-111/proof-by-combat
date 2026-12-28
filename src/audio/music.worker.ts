import type { FighterId } from '../sim/types';
import { score } from './music';

/** Computes a piece away from the game loop, so that a fight never waits for its music. */
self.onmessage = (e: MessageEvent<FighterId>) => { const { L, R } = score(e.data); (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage({ id: e.data, L, R }, [L.buffer, R.buffer]); };
