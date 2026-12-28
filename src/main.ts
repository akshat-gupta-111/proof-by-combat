import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import '@fontsource/stix-two-text/latin-600-italic.css';
import '@fontsource/stix-two-text/greek-600-italic.css';
import '@fontsource/tiro-devanagari-sanskrit/devanagari.css';
import '@fontsource/tiro-devanagari-sanskrit/latin.css';
import '@fontsource/tiro-devanagari-sanskrit/latin-ext.css';
import './ui/ui.css';
import './ui/brand.css';
// the old inline icon still sits in index.html beside a line another branch is editing; delete both once that is merged
document.querySelector('link[rel=icon][href^="data:"]')?.remove();

const bar = document.querySelector<HTMLElement>('#boot b')!;
const fail = (msg: string) => { const b = document.querySelector('#boot')!; b.innerHTML = '<strong>Proof by Combat</strong><p></p>'; b.querySelector('p')!.textContent = msg; };

/** start fetching this player's scientists while the engine is still downloading */
function preload(): void {
  let side = 'newton'; try { side = JSON.parse(localStorage.getItem('proof-by-combat/1') ?? '{}').side ?? side; } catch { /* first visit */ }
  if (!/^[a-z]+$/.test(side)) return;
  const l = document.createElement('link'); Object.assign(l, { rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', href: `/models/${side}.glb` }); document.head.append(l);
}

async function boot(): Promise<void> {
  // the 3D engine is its own chunk, so the title paints immediately
  preload();
  const [{ Stage }, { Game }] = await Promise.all([import('./render/stage'), import('./game')]);
  bar.style.transform = 'scaleX(.45)';
  let stage;
  try { stage = new Stage(document.querySelector<HTMLCanvasElement>('#view')!); } catch { fail('This game needs WebGL, which your browser has turned off or doesn’t support.'); return; }
  const game = new Game(stage);
  await Promise.all([game.load(), document.fonts.load('italic 600 40px "STIX Two Text"', 'E=mc²'), document.fonts.load('40px "Dela Gothic One"', 'A'), document.fonts.load('40px "Tiro Devanagari Sanskrit"', 'ॐ').catch(() => [])]);
  bar.style.transform = 'scaleX(1)';
  game.start();
  if (import.meta.env.DEV) Object.assign(window, { game, stage });
}
boot().catch((e) => { console.error(e); fail('The models didn’t load. Check your connection and refresh.'); });
