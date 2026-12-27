import { redis, respond } from '../server/meet.mjs';

/** Vercel function: matches two players on the same network. See `server/meet.mjs`. */
const store = redis(process.env);
// Vercel sets this header itself, so a visitor cannot fake it
export const POST = (request) => respond(request, request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0], store);
