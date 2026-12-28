// Records the story film (dev/film.js) with an installed Chrome or Edge and ffmpeg.
// Start `npm run dev` first. The website's film: node tools/film.mjs    An upright one for Shorts and Reels: node tools/film.mjs --tall
// New music or sounds under films that are already recorded: node tools/film.mjs --sound
import { execFile, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.BASE ?? 'http://localhost:5199', only = process.argv.includes('--sound'), tall = process.argv.includes('--tall'), [w, h] = tall ? [720, 1280] : [1280, 720], file = tall ? 'launch/story-tall.mp4' : 'public/story/story.mp4';
const pick = (list, what) => { const p = list.find((q) => q && existsSync(q)); if (!p) throw new Error(`No ${what} found. Set ${what.toUpperCase()} to its path.`); return p; };
const browser = pick([process.env.BROWSER, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'], 'browser');
const ffmpeg = pick([process.env.FFMPEG, '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'], 'ffmpeg');
const dir = mkdtempSync(join(tmpdir(), 'film-')); mkdirSync(join(file, '..'), { recursive: true });
const enc = only ? null : spawn(ffmpeg, ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-vf', 'scale=out_range=tv,format=yuv420p', join(dir, 'pictures.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
const run = (args) => new Promise((ok, no) => execFile(ffmpeg, ['-loglevel', 'error', '-y', ...args], (e) => (e ? no(e) : ok())));

const LOUD = 'volume=9dB,aresample=176400,alimiter=limit=0.7:attack=2:release=60:level=false';
let chrome, n = 0; const finish = (code) => { chrome?.kill(); server.close(); server.closeAllConnections(); setTimeout(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser may still be closing */ } process.exit(code); }, 800); };
const server = createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Access-Control-Allow-Headers', '*'); if (q.method === 'OPTIONS') { r.end(); return; } const parts = []; q.on('data', (d) => parts.push(d)); q.on('end', async () => {
    const body = Buffer.concat(parts), what = q.url.split('/')[1];
    if (what === 'frame') { if (+q.url.split('/')[2] !== n) { r.end(); console.error('The page reloaded while recording, probably because a file was saved. Run this again.'); finish(1); return; } if (!enc.stdin.write(body)) await new Promise((ok) => enc.stdin.once('drain', ok)); if (++n % 300 === 0) console.log(`${n / 30} seconds drawn`); }
    else if (what === 'sound') writeFileSync(join(dir, 'sound.wav'), body);
    r.end();
    if (what === 'fail') { console.error(String(body)); finish(1); }
    if (what === 'done' && only) { try { for (const f of ['public/story/story.mp4', 'launch/story-tall.mp4'].filter((p) => existsSync(p))) { const tmp = join(dir, 'new.mp4'); await run(['-i', f, '-i', join(dir, 'sound.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-af', LOUD, '-ar', '44100', '-movflags', '+faststart', '-shortest', tmp]); copyFileSync(tmp, f); console.log(f); } finish(0); } catch (e) { console.error(e); finish(1); } } else if (what === 'done') { enc.stdin.end(); enc.on('close', async () => { try {
      await run(['-i', join(dir, 'pictures.mp4'), '-i', join(dir, 'sound.wav'), '-c:v', 'libx264', '-preset', 'medium', '-crf', tall ? '21' : '30', '-maxrate', tall ? '8M' : '1500k', '-bufsize', tall ? '16M' : '6M', '-c:a', 'aac', '-b:a', '160k', '-af', LOUD, '-ar', '44100', '-movflags', '+faststart', '-shortest', file]);
      if (!tall) await run(['-ss', '8.6', '-i', join(dir, 'pictures.mp4'), '-frames:v', '1', '-q:v', '5', 'public/story/poster.jpg']);
      console.log(file); finish(0); } catch (e) { console.error(e); finish(1); } }); }
  });
}).listen(0, '127.0.0.1', () => {
  chrome = spawn(browser, ['--headless=new', `--user-data-dir=${join(dir, 'profile')}`, '--no-first-run', '--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-unsafe-swiftshader', `--window-size=${w},${h + 100}`, `${base}/dev/film.html?w=${only ? 320 : w}&h=${only ? 180 : h}${only ? '&mute' : ''}&to=http://127.0.0.1:${server.address().port}`], { stdio: 'ignore' });
});
