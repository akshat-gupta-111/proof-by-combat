// Takes the pictures on the location screen, one per arena, with an installed Chrome or Edge.
// Start `npm run dev` first. All: node tools/shoot-places.mjs    One: node tools/shoot-places.mjs curie    Portraits instead: node tools/shoot-places.mjs --faces curie    Other address: BASE=http://localhost:5299
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.BASE ?? 'http://localhost:5199';
const browser = [process.env.BROWSER, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!browser) throw new Error('No Chrome or Edge found. Set BROWSER to its path.');
const all = [...readFileSync('src/sim/types.ts', 'utf8').match(/ROSTER = \[([^\]]+)/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const faces = process.argv.includes('--faces'), asked = process.argv.slice(2).filter((a) => a !== '--faces'), ids = asked.length ? asked : all, kind = faces ? 'portrait' : 'place', dir = faces ? 'public/faces' : 'public/places'; mkdirSync(dir, { recursive: true });

const shoot = (id) => new Promise((done) => {
  const profile = mkdtempSync(join(tmpdir(), 'places-'));
  execFile(browser, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--enable-unsafe-swiftshader', '--virtual-time-budget=20000', '--dump-dom', `${base}/model.html?${kind}=${id}&ids=${id}`], { maxBuffer: 64e6, timeout: 90000 }, (err, out) => {
    const hit = /id="shot" href="data:image\/webp;base64,([^"]+)"/.exec(out ?? '');
    if (hit) { writeFileSync(`${dir}/${id}.webp`, Buffer.from(hit[1], 'base64')); console.log(`${id}.webp`); } else { console.error(`${id}: no picture. ${err?.message ?? 'Is the dev server running?'}`); process.exitCode = 1; }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser may still be closing */ } done();
  });
});
// two at a time keeps the computer usable
const queue = [...ids]; await Promise.all([0, 1].map(async () => { while (queue.length) await shoot(queue.shift()); }));
