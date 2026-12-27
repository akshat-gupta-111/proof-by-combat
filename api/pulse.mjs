import { redis } from '../server/meet.mjs';
import { takePulse } from '../server/stats.mjs';

/** Vercel function: anonymous statistics from the game. See `server/stats.mjs`. */
const store = redis(process.env);
export const POST = (request) => takePulse(request, store, process.env);
