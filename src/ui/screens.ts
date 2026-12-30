import { ROSTER, type FighterId } from '../sim/types';
import { HELPS, PLACES, type PlaceId } from '../meta/places';
import { BIO, NAME } from '../meta/roster';
import { RANKS, rankOf, type Save } from '../meta/save';
import { LAWS } from '../meta/laws';
import { NATURE } from '../meta/nature';
import { ownServer, type Versus } from '../net/versus';
import { arrows, face, fit, kit, tag } from './grid';
import { expOf, progress } from '../meta/exp';
import { SOON, touch, type UI } from './ui';
import { resumeStrip } from './tales';
import { HEROES, nextChapter, nextUp, STORIES, storyDone, team } from '../meta/stories';

/** Title, mode choice and everything a two-player match needs around the fight. Plain DOM, like `ui.ts`. */
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const last = tag;
export interface IconHooks { codex(): void; how(): void; controls(): void; sound(): void }

/** Redraws a screen in place without losing keyboard focus. */
export function put(ui: UI, cls: string, html: string): HTMLElement {
  const old = ui.layer.querySelector<HTMLElement>(`.${cls}`), key = old?.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.a : undefined;
  const e = document.createElement('div'); e.className = `screen ${cls}${old ? ' still' : ''}`; e.innerHTML = html;
  // a half-typed code survives the redraw
  const was = old?.querySelector('input'), now = e.querySelector('input'); if (was && now) now.value = was.value;
  const top = old?.querySelector('.scroll')?.scrollTop ?? 0;
  // the Controls sheet stays open when the screen under it changes
  if (old) old.replaceWith(e); else ui.layer.replaceChildren(e, ...ui.layer.querySelectorAll('.veil.keep'));
  const box = e.querySelector('.scroll'); if (box) box.scrollTop = top;
  if (key) e.querySelector<HTMLElement>(`[data-a="${key}"]`)?.focus();
  return e;
}
export const click = (e: HTMLElement, a: string, fn: () => void) => { const b = e.querySelector<HTMLElement>(`[data-a="${a}"]`); if (b) b.onclick = fn; };

export function title(ui: UI, start: () => void): void {
  const e = put(ui, 'title', `<h1><span>Proof by</span><span>Combat</span></h1><button class="press" data-a="start"><b>${touch.matches ? 'Tap to start' : 'Press any key'}</b></button><p>Great scientists. The laws of physics are the attacks.</p>`);
  let done = false; const go = () => { if (done) return; done = true; removeEventListener('keydown', key); start(); };
  const key = (k: KeyboardEvent) => { if (!e.isConnected) { removeEventListener('keydown', key); return; } if (k.metaKey || k.ctrlKey || k.altKey || ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(k.key) || /^F\d+$/.test(k.key)) return; k.preventDefault(); go(); };
  addEventListener('keydown', key); e.onclick = go;
}

export function modes(ui: UI, s: Save, h: IconHooks & { solo(): void; two(): void; back(): void; story(): void; resume(): void }): void {
  const e = put(ui, 'modes', `<header><h2>Choose a mode</h2><div class="icons"><button class="ico" data-a="how">How to play</button><button class="ico keysbtn" data-a="controls">Controls</button><button class="ico" data-a="codex">Cheat sheet of rules</button><button class="ico" data-a="story">Watch story</button><button class="ico" data-a="sound" aria-pressed="${s.sound}">Sound ${s.sound ? 'on' : 'off'}</button></div></header>${s.run ? resumeStrip(s.run) : ''}
    <div class="cards">
      <button class="card" data-a="solo" style="--c:var(--${s.side})"><span class="art">${face(s.side)}</span><span class="txt"><b>Solo</b><small>Play your character’s story. Every rival you beat joins your team.</small><em>${RANKS[rankOf(s.rating)]}</em></span></button>
      <button class="card duo" data-a="two" style="--c:var(--newton);--d:var(--einstein)"><span class="art">${face('newton')}${face('einstein')}</span><span class="txt"><b>Two players</b><small>Fight a stranger online, or a friend with a code. One player on each computer or phone.</small><em>Everyone unlocked</em></span></button>
    </div><footer><button class="ico" data-a="back">Back</button></footer>`);
  e.classList.toggle('waits', !!s.run); click(e, 'resume', h.resume); click(e, 'solo', h.solo); click(e, 'two', h.two); click(e, 'back', h.back); click(e, 'how', h.how); click(e, 'codex', h.codex); click(e, 'controls', h.controls); click(e, 'story', h.story);
  click(e, 'sound', () => { h.sound(); const b = $('[data-a=sound]', e); b.textContent = `Sound ${s.sound ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(s.sound)); });
  walk(e);
}
/** two big cards, and the arrow keys between them */
function walk(e: HTMLElement): void {
  const cards = [...e.querySelectorAll<HTMLElement>('.card')];
  e.onkeydown = (k) => { const d = k.key === 'ArrowRight' || k.key === 'ArrowDown' ? 1 : k.key === 'ArrowLeft' || k.key === 'ArrowUp' ? 0 : -1; if (d >= 0) { k.preventDefault(); cards[d].focus(); } };
  cards[0].focus({ preventScroll: true });
}

/** A new player's first choice: fourteen characters, each with a story of the same length. */
export function starter(ui: UI, at: FighterId, h: { pick(id: FighterId): void; go(): void; back(): void }): void {
  const T = STORIES[at], first = !ui.layer.querySelector('.starter');
  const e = put(ui, 'starter', `<header><h2>Who are you?</h2><button class="ico" data-a="back">Other modes</button></header>
    <div class="board"><section class="hero"><div class="tag me" style="--c:var(--${at})"><b>${BIO[at].full}</b><small>${BIO[at].years}. ${BIO[at].style}</small></div><div class="kit">${kit(at)}</div></section>
    <section class="wall"><div class="roster scroll" role="group" aria-label="Characters">${HEROES.map((id) => `<button class="tile own" data-a="t-${id}" style="--c:var(--${id})" aria-pressed="${at === id}" aria-label="${BIO[id].full}">${face(id)}<span>${tag(id)}</span></button>`).join('')}</div></section></div>
    <div class="go"><div class="plot" style="--c:var(--${at})" role="status"><b>${T.title}</b><small>${T.intro}</small></div><button class="btn" data-a="go">Start as ${NAME[at]}</button><p class="note2">${T.chapters.length} chapters. Every rival you beat joins your team, and then you can play them too.</p></div>`);
  e.classList.add('choose'); const grid = $('.roster', e); fit(grid, 0.95, 58); arrows(grid);
  for (const id of HEROES) click(e, `t-${id}`, () => h.pick(id));
  click(e, 'go', h.go); click(e, 'back', h.back); if (first) e.querySelector<HTMLElement>(`[data-a="t-${at}"]`)?.focus({ preventScroll: true });
}

/** Solo afterwards: go on with the story, or change to somebody from the team. */
export function who(ui: UI, s: Save, lead: FighterId, h: { go(): void; other(): void; back(): void; resume(): void }): void {
  const T = STORIES[lead], n = nextChapter(s, lead), all = T.chapters.length, crew = team(s), x = progress(expOf(s, lead)), up = nextUp(s, lead);
  const e = put(ui, 'who', `<header><h2>Who fights today?</h2></header>${s.run ? resumeStrip(s.run) : ''}
    <div class="cards">
      <button class="card" data-a="go" style="--c:var(--${lead})"><span class="art">${face(lead)}</span><span class="txt"><b>${T.title}</b><small>${NAME[lead]}, level ${x.level}. ${storyDone(s, lead) ? 'This story is complete.' : `Chapter ${n + 1} of ${all}.`}</small><span class="meter xp"><i style="transform:scaleX(${n / all})"></i></span></span></button>
      <button class="card crew" data-a="other" style="--c:var(--${crew.at(-1) ?? up?.id ?? lead})"><span class="art">${(crew.length ? crew.slice(-3) : []).map(face).join('')}</span><span class="txt"><b>Your team</b><small>${crew.length ? 'Play as anybody on it. Each has a story of their own.' : 'Nobody yet. The first rival you beat joins you.'}</small><em>${crew.length} of ${ROSTER.length - 1} have joined</em></span></button>
    </div><footer><button class="ico" data-a="back">Back</button></footer>`);
  e.classList.toggle('waits', !!s.run); click(e, 'resume', h.resume); click(e, 'go', h.go); click(e, 'other', h.other); click(e, 'back', h.back); walk(e);
}

/** what a teammate does when called */
const favour = (id: FighterId | null): string => (id ? `<div><span class="g sp"></span><b>${LAWS[`${id}.special`].move}</b> ${LAWS[`${id}.special`].plain}</div>` : '<div>You fight this one alone.</div>');
const nobody = (on: boolean): string => `<button class="tile own alone" data-a="t-none" style="--c:var(--ink2)" aria-pressed="${on}"><b aria-hidden="true">–</b><span>Nobody</span></button>`;

/** Before every fight, once there is a team: who comes along. */
export function mates(ui: UI, o: { me: FighterId; foe: FighterId; pool: FighterId[]; at: FighterId | null; key: string }, h: { pick(id: FighterId | null): void; go(): void; back(): void }): void {
  const first = !ui.layer.querySelector('.mates'), at = o.at, call = touch.matches ? 'the button with their face' : o.key;
  const e = put(ui, 'mates', `<header><h2>Who comes with you?</h2><button class="ico" data-a="back">Back</button></header>
    <div class="board"><section class="hero"><div class="tag me" style="--c:var(--${at ?? o.me})"><b>${at ? BIO[at].full : 'Nobody'}</b><small>${at ? `${BIO[at].years}. ${BIO[at].style}` : `${NAME[o.me]} goes alone`}</small></div><div class="kit" role="status">${favour(at)}</div></section>
    <section class="wall"><div class="roster scroll" role="group" aria-label="Your team">${o.pool.map((id) => `<button class="tile own" data-a="t-${id}" style="--c:var(--${id})" aria-pressed="${at === id}" aria-label="${BIO[id].full}">${face(id)}<span>${tag(id)}</span></button>`).join('')}${nobody(!at)}</div></section></div>
    <div class="go"><div class="plot" style="--c:var(--${o.foe})"><b>${NAME[o.me]} against ${NAME[o.foe]}</b><small>${NATURE[o.foe].how}</small><small>${at ? `Press ${call} in the fight to call ${NAME[at]}. It works once.` : 'Pick somebody from your team, or go alone.'}</small></div><button class="btn" data-a="go">Fight</button><span></span></div>`);
  e.classList.add('choose'); const grid = $('.roster', e); fit(grid, 0.95, 58, 210); arrows(grid);
  for (const id of o.pool) click(e, `t-${id}`, () => h.pick(id)); click(e, 't-none', () => h.pick(null));
  click(e, 'go', h.go); click(e, 'back', h.back); if (first) $('[data-a=go]', e).focus({ preventScroll: true });
}

/** the address the other computer should open */
function invite(v: Versus): string[] {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname), port = location.port ? `:${location.port}` : '';
  return (local ? v.ips.map((ip) => `${ip}${port}`) : [location.host]).map((h) => `${location.protocol}//${h}`);
}
export function lobby(ui: UI, v: Versus, h: { back(): void }): void {
  const web = v.kind === 'web', head = '<header><h2>Two players</h2></header>', foot = (label: string) => `<footer><button class="ico" data-a="back">${label}</button></footer>`; let html: string;
  if (v.net === 'connecting') html = `<div class="panels"><section class="panel"><h3>Looking for games<span class="dots"></span></h3></section></div>${foot('Back')}`;
  else if (v.linking) html = `<div class="panels"><section class="panel"><h3>Connecting you to the other player<span class="dots"></span></h3></section></div>${foot('Cancel')}`;
  else if (v.seeking) html = `<div class="panels"><section class="panel wide"><h3>Looking for an opponent<span class="dots"></span></h3><p>You’ll be paired with the next player who presses Quick match, anywhere in the world. Keep this page open.</p><p class="dim">Nobody around? Go back, press Host, and send a friend the code.</p></section></div>${foot('Cancel')}`;
  else if (v.net === 'offline' && !ownServer()) html = `<div class="panels"><section class="panel"><h3>Can’t look for players</h3><p>The matching service isn’t answering. Check your internet connection and try again. Solo play still works.</p><button class="btn" data-a="retry">Try again</button></section></div>${foot('Back')}`;
  else if (v.net === 'offline') html = `<div class="panels"><section class="panel"><h3>No game server here</h3><p>Two-player matches run from one of your own computers. In the game’s folder on that computer, run:</p><code>npm run lan</code><p>Then open the address it shows on both computers.</p><button class="btn" data-a="retry">Try again</button></section></div>${foot('Back')}`;
  else if (v.code && v.kind === 'web') html = `<div class="panels"><section class="panel wide"><h3>Waiting for the other player<span class="dots"></span></h3><p>Send your friend this code, wherever they are. They open <strong>${location.host}</strong>, choose Two players, and type it.</p><code class="big">${v.code}</code><p class="dim">On the same network your game shows up on their screen by itself.</p></section></div>${foot('Cancel')}`;
  else if (v.code) {
    const [first, ...more] = invite(v);
    html = `<div class="panels"><section class="panel wide"><h3>Waiting for the other player<span class="dots"></span></h3>
      ${v.reachable || !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ? `<p>On the other computer, open this address in a browser, choose Two players, and join game <strong>${v.code}</strong>.</p>${first ? `<code class="big">${first}</code>` : '<p>This computer does not seem to be on a network.</p>'}${more.length ? `<p class="dim">If that doesn’t load, try ${more.join(' or ')}</p>` : ''}<p class="dim">Both computers need to be on the same network. If Windows asks about Node.js on this one, allow access.</p>` : `<p>The game was started for this computer only, so another one can’t reach it. Stop it and start it with:</p><code>npm run lan</code>`}</section></div>${foot('Cancel')}`;
  } else html = `<div class="panels">${web ? '<section class="panel wide"><h3>Play online</h3><p>Meet anybody who is looking for a match right now.</p><button class="btn" data-a="quick">Quick match</button></section>' : ''}<section class="panel"><h3>${web ? 'Play a friend' : 'Host a game'}</h3><p>${web ? 'Open a game and send them its code. It works from anywhere.' : 'Open a game and wait for the other computer to join.'}</p><button class="btn" data-a="host">Host</button></section>
      <section class="panel"><h3>Join a game</h3>${v.rooms.length ? `<p>Open games on this network:</p><div class="rooms">${v.rooms.map((c) => `<button class="btn alt" data-a="join-${c}">Join ${c}</button>`).join('')}</div>` : '<p>No open games yet. When the other player hosts, their game appears here<span class="dots"></span></p>'}<form class="code"><input data-a="code" aria-label="Game code" placeholder="Or type a code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn alt">Join</button></form></section></div>${foot('Back')}`;
  const e = put(ui, 'lobby', head + html);
  click(e, 'back', h.back); click(e, 'host', () => v.host()); click(e, 'quick', () => v.quick()); click(e, 'retry', () => { v.open(); lobby(ui, v, h); }); for (const c of v.rooms) click(e, `join-${c}`, () => v.join(c));
  const form = e.querySelector('form'); if (form) form.onsubmit = (s) => { s.preventDefault(); const code = $<HTMLInputElement>('input', form).value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(code)) v.join(code); else ui.toast('A game code is four letters.'); };
}

/** in a two-player match the same wall of faces picks the fighter first and then the teammate */
let second = false;
export function select(ui: UI, v: Versus, h: { pick(id: FighterId): void; mate(id: FighterId | ''): void; ready(on: boolean): void; leave(): void; controls(): void; live(): void }): void {
  const me = v.side, mine = v.picks[me], theirs = v.picks[v.rival], set = v.ready[me], other = v.ready[v.rival], ally = v.mates[me]; if (!ui.layer.querySelector('.select')) second = false; const cur = second ? ally : mine;
  const e = put(ui, 'select', `<header><h2>${second ? 'Choose your teammate' : 'Choose your fighter'}</h2><div class="icons">${v.match ? `<div class="tally">You ${v.score[me]} – ${v.score[v.rival]} Other player</div>` : ''}<button class="ico" data-a="live">Share live</button><button class="ico keysbtn" data-a="controls">Controls</button><button class="ico" data-a="leave">Leave</button></div></header>
    <div class="board"><section class="hero"><div class="tabs" role="group" aria-label="What to choose"><button class="ico" data-a="one" aria-pressed="${!second}">Fighter: ${NAME[mine]}</button><button class="ico" data-a="two" aria-pressed="${second}">Teammate: ${ally ? NAME[ally] : 'nobody'}</button></div><div class="tag me" style="--c:var(--${cur || mine})"><b>${cur ? BIO[cur].full : 'Nobody'}</b><small>${cur ? `${BIO[cur].years}. ${BIO[cur].style}` : `${NAME[mine]} goes alone`}</small></div><div class="kit">${second ? favour(ally || null) : kit(mine)}</div></section>
    <section class="wall"><div class="roster scroll" role="group" aria-label="${second ? 'Teammates' : 'Fighters'}">${ROSTER.filter((id) => !second || id !== mine).map((id) => `<button class="tile own${!second && theirs === id ? ' foe' : ''}" data-a="t-${id}" style="--c:var(--${id})" aria-pressed="${cur === id}" aria-label="${BIO[id].full}" ${set ? 'disabled' : ''}>${face(id)}<span>${last(id)}</span></button>`).join('')}${second ? nobody(!ally) : SOON}</div></section></div>
    <div class="go"><div class="rival" style="--c:var(--${theirs})">${face(theirs)}<span><small>Other player</small><b>${NAME[theirs]}${v.mates[v.rival] ? ` and ${NAME[v.mates[v.rival] as FighterId]}` : ''}</b><em class="${other ? 'on' : ''}">${other ? 'Ready' : 'Choosing'}</em></span></div>
    <button class="btn" data-a="ready">${set ? 'Change' : 'Ready'}</button><div class="daily where"><b>${set ? (other ? 'Starting' : 'Waiting for the other player') : other ? 'The other player is ready' : 'Pick, then press Ready'}</b><small>${v.hosting ? 'You choose' : 'The host chooses'} the fight location next.</small></div></div>`);
  e.classList.add('choose'); const grid = $('.roster', e); fit(grid, 0.95, 58); arrows(grid);
  for (const id of ROSTER) click(e, `t-${id}`, () => (second ? h.mate(id) : h.pick(id))); click(e, 't-none', () => h.mate(''));
  const turn = (on: boolean) => () => { second = on; select(ui, v, h); }; click(e, 'one', turn(false)); click(e, 'two', turn(true));
  click(e, 'ready', () => h.ready(!set)); click(e, 'leave', h.leave); click(e, 'controls', h.controls); click(e, 'live', h.live);
}

/** Where to fight. The arena itself is the backdrop; `choosing` is false for the player who only watches. */
export function places(ui: UI, o: { picked: PlaceId; choosing: boolean; title: string; go: string; back: string; note: string }, h: { pick(id: PlaceId): void; go(): void; back(): void }): void {
  const first = !ui.layer.querySelector('.places'), [name, year] = PLACES[o.picked];
  const e = put(ui, 'places', `<header><h2>${o.title}${o.choosing ? '' : '<span class="dots"></span>'}</h2></header>
    <div class="spot" role="status" style="--c:var(--${o.picked})"><b>${name}</b><small>${year}. Home ground of ${BIO[o.picked].full}</small><small class="helps">${HELPS[o.picked].how}</small></div>
    <section class="wall"><div class="lands scroll" role="group" aria-label="Fight locations">${ROSTER.map((id) => `<button class="land" data-a="p-${id}" style="--c:var(--${id})" aria-pressed="${o.picked === id}" aria-label="${PLACES[id].join(', ')}" ${o.choosing ? '' : 'disabled'}><i style="background-image:url(/places/${id}.webp)"></i><span>${PLACES[id][0].split(',')[0]}</span></button>`).join('')}</div></section>
    <div class="go"><button class="ico" data-a="back">${o.back}</button>${o.choosing ? `<button class="btn" data-a="go">${o.go}</button>` : '<span></span>'}<p class="note2">${o.note}</p></div>`);
  const grid = $('.lands', e); fit(grid, 1.6, 120, 300); arrows(grid);
  // keyboard: arrows move the choice itself, Enter starts
  for (const id of ROSTER) { const b = $(`[data-a="p-${id}"]`, e); b.onclick = () => h.pick(id); b.onfocus = () => { if (id !== o.picked && b.matches(':focus-visible')) h.pick(id); }; b.onkeydown = (k) => { if (k.key === 'Enter' && id === o.picked) { k.preventDefault(); if (!k.repeat) h.go(); } }; }
  click(e, 'go', h.go); click(e, 'back', h.back); if (first && o.choosing) $(`[data-a="p-${o.picked}"]`, e).focus({ preventScroll: true });
}

export function verdict(ui: UI, v: Versus, o: { won: boolean; rounds: [number, number]; words: string }, h: { again(): void; select(): void; leave(): void }): void {
  const me = v.side, foe = NAME[v.picks[v.rival]], mirror = v.picks[0] === v.picks[1];
  const s = ui.sheet('Result', `<h2>${o.won ? 'Q.E.D.' : 'Refuted'}</h2><p class="sub">${o.won ? `You beat ${mirror ? `the other ${foe}` : foe}` : `${mirror ? `The other ${foe}` : foe} beat you`}, ${Math.max(...o.rounds)} rounds to ${Math.min(...o.rounds)}.</p>${o.words}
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
