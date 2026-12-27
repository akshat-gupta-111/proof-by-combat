import { redis } from '../server/meet.mjs';
import { giveReport } from '../server/stats.mjs';

/** Vercel function: the numbers for /admin, for whoever holds ADMIN_KEY. See `server/stats.mjs`. */
const store = redis(process.env);
export const POST = (request) => giveReport(request, store, process.env);
