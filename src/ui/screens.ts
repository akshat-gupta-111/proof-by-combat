import { ROSTER, type FighterId, type Law } from '../sim/types';
import { LAW_LABEL, LAWS } from '../meta/laws';
import { BIO, NAME } from '../meta/roster';
import { RANKS, rankOf, type Save } from '../meta/save';
import { ownServer, type Versus } from '../net/versus';
import { touch, type UI } from './ui';

/** Title, mode choice and everything a two-player match needs around the fight. Plain DOM, like `ui.ts`. */
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const face = (id: FighterId) => `<i style="background-image:url(/faces/${id}.webp)"></i>`;
const last = (id: FighterId) => NAME[id].split(' ').pop()!;
const LAW_ORDER: Law[] = ['force', 'field', 'frame'];
export interface IconHooks { codex(): void; how(): void; sound(): void }

/** Redraws a screen in place without losing keyboard focus. */
function put(ui: UI, cls: string, html: string): HTMLElement {
  const old = ui.layer.querySelector<HTMLElement>(`.${cls}`), key = old?.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.a : undefined;
  const e = document.createElement('div'); e.className = `screen ${cls}${old ? ' still' : ''}`; e.innerHTML = html;
  // a half-typed code survives the redraw
  const was = old?.querySelector('input'), now = e.querySelector('input'); if (was && now) now.value = was.value;
  if (old) old.replaceWith(e); else ui.layer.replaceChildren(e);
  if (key) e.querySelector<HTMLElement>(`[data-a="${key}"]`)?.focus();
  return e;
}
const click = (e: HTMLElement, a: string, fn: () => void) => { const b = e.querySelector<HTMLElement>(`[data-a="${a}"]`); if (b) b.onclick = fn; };

export function title(ui: UI, start: () => void): void {
  const e = put(ui, 'title', `<h1><span>Proof by</span><span>Combat</span></h1><button class="press" data-a="start"><b>${touch.matches ? 'Tap to start' : 'Press any key'}</b></button><p>Eight scientists. The laws of physics are the attacks.</p>`);
  let done = false; const go = () => { if (done) return; done = true; removeEventListener('keydown', key); start(); };
  const key = (k: KeyboardEvent) => { if (!e.isConnected) { removeEventListener('keydown', key); return; } if (k.metaKey || k.ctrlKey || k.altKey || ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(k.key) || /^F\d+$/.test(k.key)) return; k.preventDefault(); go(); };
  addEventListener('keydown', key); e.onclick = go;
}

export function modes(ui: UI, s: Save, h: IconHooks & { solo(): void; two(): void; back(): void }): void {
  const e = put(ui, 'modes', `<header><h2>Choose a mode</h2><div class="icons"><button class="ico" data-a="how">How to play</button><button class="ico" data-a="codex">Codex</button><button class="ico" data-a="sound" aria-pressed="${s.sound}">Sound ${s.sound ? 'on' : 'off'}</button></div></header>
    <div class="cards">
      <button class="card" data-a="solo" style="--c:var(--${s.side})"><span class="art">${face(s.side)}</span><span class="txt"><b>Solo</b><small>Fight the computer, climb the ranks and win new scientists over.</small><em>${RANKS[rankOf(s.rating)]}</em></span></button>
      <button class="card duo" data-a="two" style="--c:var(--newton);--d:var(--einstein)"><span class="art">${face('newton')}${face('einstein')}</span><span class="txt"><b>Two players</b><small>Two computers on the same network, one player on each.</small><em>All eight scientists open</em></span></button>
    </div><footer><button class="ico" data-a="back">Back</button></footer>`);
  click(e, 'solo', h.solo); click(e, 'two', h.two); click(e, 'back', h.back); click(e, 'how', h.how); click(e, 'codex', h.codex);
  click(e, 'sound', () => { h.sound(); const b = $('[data-a=sound]', e); b.textContent = `Sound ${s.sound ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(s.sound)); });
  const cards = [...e.querySelectorAll<HTMLElement>('.card')];
  e.onkeydown = (k) => { const d = k.key === 'ArrowRight' || k.key === 'ArrowDown' ? 1 : k.key === 'ArrowLeft' || k.key === 'ArrowUp' ? 0 : -1; if (d >= 0) { k.preventDefault(); cards[d].focus(); } };
  cards[0].focus({ preventScroll: true });
}

/** the address the other computer should open */
function invite(v: Versus): string[] {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname), port = location.port ? `:${location.port}` : '';
  return (local ? v.ips.map((ip) => `${ip}${port}`) : [location.host]).map((h) => `${location.protocol}//${h}`);
}
export function lobby(ui: UI, v: Versus, h: { back(): void }): void {
  const head = '<header><h2>Two players</h2></header>', foot = (label: string) => `<footer><button class="ico" data-a="back">${label}</button></footer>`; let html: string;
  if (v.net === 'connecting') html = `<div class="panels"><section class="panel"><h3>Looking for games<span class="dots"></span></h3></section></div>${foot('Back')}`;
  else if (v.linking) html = `<div class="panels"><section class="panel"><h3>Connecting the two computers<span class="dots"></span></h3></section></div>${foot('Cancel')}`;
  else if (v.net === 'offline' && !ownServer()) html = `<div class="panels"><section class="panel"><h3>Can’t look for players</h3><p>The matching service isn’t answering. Check your internet connection and try again. Solo play still works.</p><button class="btn" data-a="retry">Try again</button></section></div>${foot('Back')}`;
  else if (v.net === 'offline') html = `<div class="panels"><section class="panel"><h3>No game server here</h3><p>Two-player matches run from one of your own computers. In the game’s folder on that computer, run:</p><code>npm run lan</code><p>Then open the address it shows on both computers.</p><button class="btn" data-a="retry">Try again</button></section></div>${foot('Back')}`;
  else if (v.code && v.kind === 'web') html = `<div class="panels"><section class="panel wide"><h3>Waiting for the other player<span class="dots"></span></h3><p>On the other computer, open this site, choose Two players, and press <strong>Join ${v.code}</strong>.</p><code class="big">${location.host}</code><p class="dim">On the same network your game shows up there by itself. If it doesn’t, type the code <strong>${v.code}</strong>.</p></section></div>${foot('Cancel')}`;
  else if (v.code) {
    const [first, ...more] = invite(v);
    html = `<div class="panels"><section class="panel wide"><h3>Waiting for the other player<span class="dots"></span></h3>
      ${v.reachable || !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ? `<p>On the other computer, open this address in a browser, choose Two players, and join game <strong>${v.code}</strong>.</p>${first ? `<code class="big">${first}</code>` : '<p>This computer does not seem to be on a network.</p>'}${more.length ? `<p class="dim">If that doesn’t load, try ${more.join(' or ')}</p>` : ''}<p class="dim">Both computers need to be on the same network. If Windows asks about Node.js on this one, allow access.</p>` : `<p>The game was started for this computer only, so another one can’t reach it. Stop it and start it with:</p><code>npm run lan</code>`}</section></div>${foot('Cancel')}`;
  } else html = `<div class="panels"><section class="panel"><h3>Host a game</h3><p>Open a game and wait for the other computer to join.</p><button class="btn" data-a="host">Host</button></section>
      <section class="panel"><h3>Join a game</h3>${v.rooms.length ? `<p>Open games on this network:</p><div class="rooms">${v.rooms.map((c) => `<button class="btn alt" data-a="join-${c}">Join ${c}</button>`).join('')}</div>` : '<p>No open games yet. When the other player hosts, their game appears here<span class="dots"></span></p>'}<form class="code"><input data-a="code" aria-label="Game code" placeholder="Or type a code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn alt">Join</button></form></section></div>${foot('Back')}`;
  const e = put(ui, 'lobby', head + html);
  click(e, 'back', h.back); click(e, 'host', () => v.host()); click(e, 'retry', () => { v.open(); lobby(ui, v, h); }); for (const c of v.rooms) click(e, `join-${c}`, () => v.join(c));
  const form = e.querySelector('form'); if (form) form.onsubmit = (s) => { s.preventDefault(); const code = $<HTMLInputElement>('input', form).value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(code)) v.join(code); else ui.toast('A game code is four letters.'); };
}

export function select(ui: UI, v: Versus, h: { pick(id: FighterId): void; ready(on: boolean): void; leave(): void; place: string }): void {
  const me = v.side, mine = v.picks[me], set = v.ready[me], other = v.ready[v.rival];
  const tag = (i: 0 | 1) => `<div class="tag ${i === me ? 'me' : 'foe'}" style="--c:var(--${v.picks[i]})"><small>${i === me ? 'You' : 'Other player'}</small><b>${NAME[v.picks[i]]}</b><small>${BIO[v.picks[i]].style}</small><em class="${v.ready[i] ? 'on' : ''}">${v.ready[i] ? 'Ready' : 'Choosing'}</em></div>`;
  const e = put(ui, 'select', `<header><h2>Choose your scientist</h2>${v.match ? `<div class="tally">You ${v.score[me]} – ${v.score[v.rival]} Other player</div>` : ''}</header>
    <div class="picks">${tag(0)}${tag(1)}</div>
    <div class="roster" role="group" aria-label="Scientists">${ROSTER.map((id) => `<button class="tile own${v.picks[v.rival] === id ? ' foe' : ''}" data-a="t-${id}" style="--c:var(--${id})" aria-pressed="${mine === id}" aria-label="${BIO[id].full}" ${set ? 'disabled' : ''}>${face(id)}<span>${last(id)}</span></button>`).join('')}</div>
    <div class="go"><div class="rank kit">${LAW_ORDER.map((l) => `<div><span class="g ${l}"></span><b>${LAW_LABEL[l]}</b> ${LAWS[`${mine}.${l}`].move}</div>`).join('')}<div><span class="g ult"></span><b>Ultimate</b> ${LAWS[`${mine}.ult`].move}</div></div>
    <button class="btn" data-a="ready">${set ? 'Change' : 'Ready'}</button><div class="daily where"><b>${set ? (other ? 'Starting' : 'Waiting for the other player') : other ? 'The other player is ready' : 'Pick, then press Ready'}</b><small>Arena: ${h.place}. It changes sides every match.</small><button class="ico" data-a="leave">Leave</button></div></div>`);
  for (const id of ROSTER) click(e, `t-${id}`, () => h.pick(id));
  click(e, 'ready', () => h.ready(!set)); click(e, 'leave', h.leave);
}

export function verdict(ui: UI, v: Versus, o: { won: boolean; rounds: [number, number] }, h: { again(): void; select(): void; leave(): void }): void {
  const me = v.side, foe = NAME[v.picks[v.rival]], mirror = v.picks[0] === v.picks[1];
  const s = ui.sheet('Result', `<h2>${o.won ? 'Q.E.D.' : 'Refuted'}</h2><p class="sub">${o.won ? `You beat ${mirror ? `the other ${foe}` : foe}` : `${mirror ? `The other ${foe}` : foe} beat you`}, ${Math.max(...o.rounds)} rounds to ${Math.min(...o.rounds)}.</p>
    <div class="score"><div style="--c:var(--${v.picks[me]})">${face(v.picks[me])}<b>${v.score[me]}</b><small>You</small></div><span>matches</span><div style="--c:var(--${v.picks[v.rival]})">${face(v.picks[v.rival])}<b>${v.score[v.rival]}</b><small>Other player</small></div></div>
    <p class="sub asked" role="status"></p><div class="acts"><button class="btn" data-a="again">Rematch</button><button class="btn alt" data-a="select">Change scientists</button><button class="btn alt" data-a="leave">Leave</button></div>`);
  s.classList.add('verdict'); click(s, 'again', h.again); click(s, 'select', h.select); click(s, 'leave', h.leave); $('[data-a=again]', s).focus({ preventScroll: true }); verdictState(ui, v);
}
/** who has asked for a rematch so far */
export function verdictState(ui: UI, v: Versus): void {
  const s = ui.layer.querySelector<HTMLElement>('.verdict'); if (!s) return; const mine = v.again[v.side], theirs = v.again[v.rival];
  $('.asked', s).textContent = mine ? 'Waiting for the other player.' : theirs ? 'The other player wants a rematch.' : 'Two-player matches don’t change your solo rank.';
  $<HTMLButtonElement>('[data-a=again]', s).disabled = mine;
}
