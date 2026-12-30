import { extend } from './extras';
import { setStats, statsLocked, statsOn } from '../meta/stats';
import './ui.css';
import { answerTo, BEATS, ROSTER, type FighterId, type Law, type LawKey, type Side } from '../sim/types';
import type { Fight } from '../sim/fight';
import { ACTIONS, bindKey, defaultKeys, freeKey, keyName, SLOTS, type Action, type Keys } from '../meta/controls';
import { arrows, face, fit, kit, tag } from './grid';
import { noZoom, stick } from './stick';
import { paintFace, portrait } from './faces';
import { expOf, progress as expAt, stageOf, stageText } from '../meta/exp';
import { MOVES } from '../sim/tuning';
import { LAW_COLOR, LAW_KEYS, LAW_LABEL, LAWS, QUESTIONS, WHY, type Question } from '../meta/laws';
import { dailyRival, experimentFor, HIDDEN, mastery, owned, owns, RANKS, rankOf, today, trialFor, UNLOCKS, type Save } from '../meta/save';
import { duelReady, nextUp, pathTo, STORIES } from '../meta/stories';
import { BIO, matchup, NAME } from '../meta/roster';
import { NATURE } from '../meta/nature';
import { storyLabel } from './tales';
import { STRIKE_TEXT } from '../meta/strikes';

/** closes every character grid */
export const SOON = '<div class="tile soon"><b>More characters coming soon!</b></div>';
const ORDER: Law[] = ['force', 'field', 'frame'];
export const touch = matchMedia('(pointer: coarse), (max-width: 700px)');
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const glyph = (l: Law) => `<span class="g ${l}"></span>`;
export type PadKey = Action;
export type Screen = 'boot' | 'menu' | 'fight';
export interface MenuHooks { back(): void; story(): void; /** open the story in which this rival can be won over */ path(id: FighterId): void; pick(id: FighterId): void; rival(id?: FighterId): void; gold(): void; fight(daily: boolean): void; state(): { side: FighterId; rival: FighterId; duel: boolean; trial: boolean }; codex(): void; how(): void; controls(): void; sound(): void }
export interface ResultData {
  won: boolean; me: FighterId; foe: FighterId; foeHp: number; before: number; after: number; streak: number; best: number; tip: string;
  learned: { key: LawKey; from: number; to: number }[]; question: Question | null; eased: boolean;
  /** scientist won in this duel, gold outfit earned, and what comes next */
  unlocked: FighterId | null; gold: boolean; next: string; primary: string;
  /** the fighter's experience before and after, unless it was a trial; and the second way on after winning somebody over */
  exp: { from: number; to: number } | null; other: string;
  /** what the two have to say about it, ready to show */
  words: string;
  /** what really happened, after a story chapter, and the end of the story after the last one */
}

/** experience on the result sheet: the bar, and what a new level or a new light means */
function expRow(id: FighterId, e: { from: number; to: number }): string {
  const a = expAt(e.from), b = expAt(e.to), up = b.level > a.level, st = stageOf(e.to), grew = st > stageOf(e.from), T = stageText(id, st);
  return `<div class="row">${up ? `Level up! ${NAME[id]} is level ${b.level}` : `${NAME[id]}, level ${b.level}`}<span>${e.to > e.from ? `+${e.to - e.from} EXP` : 'Highest level'}</span></div><div class="meter xp"><i data-to="${b.k}" style="transform:scaleX(${up ? 0 : a.k})"></i></div>${grew ? `<p class="sub stage"><strong>${T.name}.</strong> ${T.gain}</p>` : ''}`;
}

export class UI {
  private app = $('#app'); readonly layer = $('#layer');
  private life: HTMLElement[]; private ghost: HTMLElement[]; private pl: HTMLElement[]; private pips: HTMLElement[][]; private timeEl: HTMLElement; private warn: HTMLElement;
  private cap: HTMLElement; private call: HTMLElement; private clashEl: HTMLElement; private clashBar: HTMLElement; private coachEl: HTMLElement;
  private energy: HTMLElement; private lawBtn = {} as Record<Law, HTMLElement>; private ultBtn: HTMLElement; private ultFill: HTMLElement;
  private verseEl: HTMLElement; private filmEl: HTMLElement; private spBtn: HTMLElement; private spOn = -1; private asBtn: HTMLElement; private asOn = -1;
  private seen = { hp: [-1, -1], t: -1, en: -1, ult: -1, bal: 9, wins: [-1, -1] };
  private me: FighterId = 'newton'; private you: Side = 0;

  constructor(onPad: (k: PadKey, down: boolean) => void, onPause: () => void) {
    const side = (i: number) => `<div class="pl ${i ? 'r' : ''}"><div class="face"></div><div><div class="nm"><span></span><i class="pip"></i><i class="pip"></i></div><div class="hp"><i class="ghost"></i><i class="life"></i></div></div></div>`;
    $('#ui').innerHTML = `<i class="lb t"></i><i class="lb b"></i><div class="hud"><div class="top">${side(0)}<div class="time">60</div>${side(1)}</div><button class="pausebtn" aria-label="Pause"></button>
      <div class="cutin"><i></i></div><div class="mood" role="status"><i></i><span></span></div><div class="warn"></div><div class="cap"></div><div class="verse"><b lang="sa"></b><small></small></div><div class="film" role="status"></div><div class="call"><b></b><small></small></div>
      <div class="clash" hidden><b></b><div><i></i></div></div><div class="coach" role="status" hidden></div></div>`;
    $('#pad').innerHTML = `<div class="bar"><div class="en"><i></i></div><div class="laws">${ORDER.map((l, i) => `<button class="lw" data-k="${l}" style="--c:var(--${l})">${glyph(l)}<span><b></b><em>${LAW_LABEL[l]}</em></span><kbd>${i + 1}</kbd></button>`).join('')}<button class="lw ult" data-k="ult"><i></i><span><b></b><em>Eureka</em></span><kbd>4</kbd></button><button class="lw sp" data-k="special"><span><b>Special</b><em>Once a match</em></span><kbd>5</kbd></button><button class="lw as" data-k="assist" hidden><i></i><span><b></b><em>Teammate</em></span><kbd>6</kbd></button></div></div>
      <div class="keys"><div class="stick" role="group" aria-label="Move: slide sideways to walk, up to jump"></div><button class="key k-guard" data-k="guard">Guard</button><button class="key k-strike" data-k="strike">Strike</button></div>`;
    this.pl = [...document.querySelectorAll<HTMLElement>('.pl')]; this.life = this.pl.map((p) => $('.life', p)); this.ghost = this.pl.map((p) => $('.ghost', p)); this.pips = this.pl.map((p) => [...p.querySelectorAll<HTMLElement>('.pip')]);
    this.timeEl = $('.time'); this.verseEl = $('.verse'); this.filmEl = $('.film'); this.spBtn = $('.lw.sp'); this.asBtn = $('.lw.as'); this.warn = $('.warn'); this.cap = $('.cap'); this.call = $('.call'); this.clashEl = $('.clash'); this.clashBar = $('.clash i'); this.coachEl = $('.coach'); this.energy = $('.en i'); this.ultBtn = $('.lw.ult'); this.ultFill = $('.lw.ult i');
    for (const l of ORDER) this.lawBtn[l] = $(`.lw[data-k=${l}]`);
    $('.pausebtn').onclick = onPause;
    for (const b of document.querySelectorAll<HTMLElement>('#pad [data-k]')) {
      const k = b.dataset.k as PadKey; let held = false;
      const up = () => { if (held) { held = false; b.classList.remove('down'); onPad(k, false); } };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); held = true; b.classList.add('down'); if (b.hasPointerCapture?.(e.pointerId)) b.releasePointerCapture(e.pointerId); onPad(k, true); });
      b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault()); b.tabIndex = -1;
    }
    stick($('.stick'), onPad); noZoom();
  }
  private strikeKey = 'J';
  /** print the player's own keys on the law bar */
  keys(k: Keys): void { this.strikeKey = keyName(k.strike[0]); for (const b of document.querySelectorAll<HTMLElement>('#pad .lw')) $('kbd', b).textContent = keyName(k[b.dataset.k as Action][0]); }
  progress(k: number): void { $('#boot b').style.transform = `scaleX(${k})`; }
  private cine = false;
  letterbox(on: boolean): void { if (on !== this.cine) { this.cine = on; this.app.classList.toggle('cine', on); } }
  screen(s: Screen): void { this.app.classList.remove('filming'); this.app.dataset.screen = s; }
  /** Anime cut-in: the caster's eyes slash across the screen as an ultimate starts. */
  private cutEl!: HTMLElement;
  cutin(id: FighterId, side: Side): void {
    const e = (this.cutEl ??= $('.cutin')), d = side ? -1 : 1; e.style.setProperty('--c', `var(--${id})`); const img = $('i', e); paintFace(img, id);
    for (const a of [...e.getAnimations(), ...img.getAnimations()]) a.cancel();
    e.animate([{ opacity: 1, transform: `translateX(${-110 * d}%) skewY(-4deg)` }, { opacity: 1, transform: `translateX(${-2 * d}%) skewY(-4deg)`, offset: 0.16 }, { opacity: 1, transform: `translateX(${2 * d}%) skewY(-4deg)`, offset: 0.8 }, { opacity: 1, transform: `translateX(${112 * d}%) skewY(-4deg)` }], { duration: 920, easing: 'cubic-bezier(.3,0,.5,1)' });
    img.animate([{ transform: `translateX(${-16 * d}%) scaleX(${d})` }, { transform: `translateX(${10 * d}%) scaleX(${d})` }], { duration: 920 });
  }

  /** Shown while a match loads. Duels wait for the player; other matches start by themselves. */
  versus(me: FighterId, foe: FighterId, o: { duel: boolean; trial: boolean; place: string; year: string; tries: number; mates: [FighterId | null, FighterId | null]; two?: boolean }): { ready(): void; go: Promise<void> } {
    this.layer.querySelector('.vs')?.remove(); const b = BIO[foe], L = LAWS[b.watch], v = document.createElement('div'); v.className = `vs${o.duel ? ' duel' : ''}`; const along = (i: 0 | 1) => (o.mates[i] ? `<em class="along"><i ${portrait(o.mates[i]!)}></i>with ${NAME[o.mates[i]!]}</em>` : '');
    v.innerHTML = `<div class="half a" style="--c:var(--${me})"><i ${portrait(me)}></i><span><b>${BIO[me].full}</b><small>${BIO[me].years}</small>${along(0)}</span></div>
      <div class="half b" style="--c:var(--${foe})"><i ${portrait(foe)}></i><span><b>${b.full}</b><small>${b.years}</small>${along(1)}</span></div>
      <strong>VS</strong><div class="note"><em>${o.place}, ${o.year}</em>${o.duel ? `<p class="say">${b.told ? b.line : `“${b.line}”`}</p><p><u>${L.formula}</u> ${b.tip}</p>${o.tries ? '<p>You have been here before, so this time the CPU is a little kinder.</p>' : ''}<button class="btn" disabled>Loading</button>` : `<p class="say">${o.trial ? 'Free trial: one match, no strings. ' : ''}${matchup(me, foe)}</p>`}${!o.two ? `<p class="trait" style="--c:var(--${foe})"><b>${NATURE[foe].trait}</b> ${NATURE[foe].how}</p>` : ''}</div>`;
    this.layer.append(v); let ready = () => {};
    const go = new Promise<void>((done) => { const t0 = performance.now(), btn = v.querySelector<HTMLButtonElement>('.btn'); ready = () => { if (btn) { btn.disabled = false; btn.textContent = `Win ${NAME[foe]} over`; btn.onclick = () => done(); btn.focus(); } else setTimeout(done, Math.max(0, (!o.two ? 2400 : 1500) - (performance.now() - t0))); }; });
    return { ready, go };
  }
  toast(msg: string): void { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; this.app.append(t); setTimeout(() => t.remove(), 4200); }

  /** `you` is the side this player controls; in a two-player match both names are labelled */
  begin(f: Fight, you: Side = 0, two = false, level = 0): void {
    this.you = you; this.me = f.fighters[you].id; this.app.classList.toggle('two', two);
    f.fighters.forEach((p, i) => { this.pl[i].style.setProperty('--c', `var(--${p.id})`); this.pl[i].classList.toggle('you', two && i === you); paintFace($('.face', this.pl[i]), p.id); $('.nm span', this.pl[i]).textContent = i === 0 ? `${NAME[p.id]}${level ? ` Lv ${level}` : ''}` : f.fighters[0].id === p.id ? `${NAME[p.id]} II` : NAME[p.id]; });
    for (const l of ORDER) $('b', this.lawBtn[l]).textContent = LAWS[`${this.me}.${l}`].short;
    $('b', this.ultBtn).textContent = LAWS[`${this.me}.ult`].short;
    this.seen = { hp: [-1, -1], t: -1, en: -1, ult: -1, bal: 9, wins: [-1, -1] }; this.threat(null); this.coach(null); this.clashEl.hidden = true; this.film(null); this.spOn = this.asOn = -1;
    const mate = f.fighters[you].mate; this.asBtn.hidden = !mate; this.app.classList.toggle('mated', !!mate); if (mate) { paintFace($('i', this.asBtn), mate); $('b', this.asBtn).textContent = tag(mate); this.asBtn.setAttribute('aria-label', `Call ${NAME[mate]}`); }
  }

  /** called every frame: touches the DOM only when a visible value changed */
  tick(f: Fight): void {
    const s = this.seen;
    f.fighters.forEach((p, i) => {
      const hp = Math.ceil(p.hp * 5) / 500;
      if (hp !== s.hp[i]) { s.hp[i] = hp; this.life[i].style.transform = this.ghost[i].style.transform = `scaleX(${hp})`; this.pl[i].classList.toggle('low', hp < 0.25); }
      if (p.wins !== s.wins[i]) { s.wins[i] = p.wins; this.pips[i].forEach((d, k) => d.classList.toggle('on', k < p.wins)); }
    });
    const t = Math.ceil(f.time); if (t !== s.t) { s.t = t; this.timeEl.textContent = String(t); this.timeEl.classList.toggle('hot', t <= 10); }
    const me = f.fighters[this.you], en = Math.round(me.energy); if (en !== s.en) { s.en = en; this.energy.style.transform = `scaleX(${en / 100})`; for (const l of ORDER) this.lawBtn[l].classList.toggle('dim', en < MOVES[me.id][l].cost); }
    const sp = me.special ? 2 : f.canSpecial(me) ? 1 : 0; if (sp !== this.spOn) { this.spOn = sp; this.spBtn.classList.toggle('full', sp === 1); this.spBtn.classList.toggle('gone', sp === 2); $('em', this.spBtn).textContent = sp === 2 ? 'Used' : sp ? 'Ready' : 'At half health'; }
    const as = f.canCall(me) ? 1 : 0; if (me.mate && as !== this.asOn) { this.asOn = as; this.asBtn.classList.toggle('full', !!as); this.asBtn.classList.toggle('gone', !as); $('em', this.asBtn).textContent = as ? 'Ally' : 'Called'; }
    const u = Math.floor(me.ult); if (u !== s.ult) { s.ult = u; this.ultFill.style.transform = `scaleX(${u / 100})`; this.ultBtn.classList.toggle('full', u >= 100); }
    if (f.clash) { const b = Math.round(f.clash.bal * 50) / 50; if (b !== s.bal) { s.bal = b; this.clashBar.style.transform = `scaleX(${0.5 + b / 2})`; } }
  }

  /** Incoming law. With `hint` it names the answer; otherwise the player has to know it. */
  threat(t: { side: Side; law: Law; hint: boolean } | null): void {
    for (const l of ORDER) this.lawBtn[l].classList.toggle('answer', !!t && t.hint && answerTo(t.law) === l);
    if (!t) { this.warn.classList.remove('show'); return; }
    const a = answerTo(t.law); this.warn.dataset.side = String(t.side); this.warn.style.color = LAW_COLOR[t.law];
    this.warn.innerHTML = `${glyph(t.law)}<span>${LAW_LABEL[t.law]}</span>${t.hint ? `<u>Answer with ${glyph(a)} ${LAW_LABEL[a]}</u>` : ''}`; this.warn.classList.add('show');
  }
  caption(main: string, sub: string, color: string, side: Side | null, high = false): void {
    this.cap.classList.toggle('high', high);
    const x = side === null ? '-50%' : side ? '-34%' : '-66%';
    this.cap.style.setProperty('--c', color); this.cap.innerHTML = `<small></small><b></b>`; $('small', this.cap).textContent = main; $('b', this.cap).textContent = sub;
    this.cap.getAnimations().forEach((a) => a.cancel());
    const w = this.cap.offsetWidth, max = this.app.clientWidth - 48, k = Math.min(1, max / w), rot = side ? 3 : -3, fit = w * k > max * 0.72 ? '-50%' : x;
    this.cap.animate([{ opacity: 0, transform: `translateX(${fit}) scale(${2.2 * k}) rotate(${rot * 2}deg)` }, { opacity: 1, transform: `translateX(${fit}) scale(${0.95 * k}) rotate(${rot}deg)`, offset: 0.1 }, { opacity: 1, transform: `translateX(${fit}) scale(${k}) rotate(${rot}deg)`, offset: 0.16 }, { opacity: 1, transform: `translateX(${fit}) scale(${1.03 * k}) rotate(${rot}deg)`, offset: 0.86 }, { opacity: 0, transform: `translateX(${fit}) scale(${1.1 * k}) rotate(${rot}deg)` }], { duration: 1250, easing: 'ease-out' });
  }
  /** the words a scientist chants, in Devanagari and as they sound */
  verse(key: LawKey, side: Side): void {
    const c = LAWS[key].chant; if (c) this.line(c.deva, c.say, side);
  }
  line(deva: string, say: string, side: Side): void {
    const e = this.verseEl; $('b', e).textContent = deva; $('small', e).textContent = say; e.getAnimations().forEach((a) => a.cancel());
    const d = side ? 1 : -1; e.animate([{ opacity: 0, transform: `translateX(calc(-50% + ${d * 30}px))` }, { opacity: 1, transform: 'translateX(-50%)', offset: 0.1 }, { opacity: 1, transform: 'translateX(-50%)', offset: 0.85 }, { opacity: 0, transform: 'translateX(-50%)' }], { duration: 2300, easing: 'ease-out' });
  }
  /** Title card of a special's cutscene: the invention, its formula or verse, and what it means. */
  film(id: FighterId | null, quiet = false): void {
    this.app.classList.toggle('filming', !!id); const e = this.filmEl; e.getAnimations().forEach((a) => a.cancel()); if (!id || quiet) return;
    const L = LAWS[`${id}.special`]; e.style.setProperty('--c', `var(--${id})`); e.innerHTML = '<b></b><span></span><small></small>'; $('b', e).textContent = L.move; const s = $('span', e); s.textContent = L.chant?.deva ?? L.formula; if (L.chant) s.lang = 'sa'; else s.className = 'f'; $('small', e).textContent = L.chant ? `${L.chant.say}. ${L.chant.from}` : `${L.name}, ${L.year}. ${L.plain}`;
    this.cap.getAnimations().forEach((a) => a.cancel()); this.verseEl.getAnimations().forEach((a) => a.cancel());
    e.animate([{ opacity: 0, transform: 'translateX(-50%) translateY(24px)' }, { opacity: 0, transform: 'translateX(-50%) translateY(24px)', offset: 0.2 }, { opacity: 1, transform: 'translateX(-50%)', offset: 0.28 }, { opacity: 1, transform: 'translateX(-50%)', offset: 0.93 }, { opacity: 0, transform: 'translateX(-50%)' }], { duration: 4400 });
  }
  announce(big: string, small = '', ms = 1200): void {
    const [b, s] = [$('b', this.call), $('small', this.call)]; b.textContent = big; s.textContent = small; s.style.visibility = small ? 'visible' : 'hidden';
    for (const e of [b, s]) e.getAnimations().forEach((a) => a.cancel());
    const k = Math.min(1, (this.app.clientWidth - 24) / Math.max(1, b.offsetWidth));
    b.animate([{ opacity: 0, transform: `scale(${1.9 * k}) skewX(-8deg)` }, { opacity: 1, transform: `scale(${k}) skewX(-8deg)`, offset: 0.12 }, { opacity: 1, transform: `scale(${1.04 * k}) skewX(-8deg)`, offset: 0.85 }, { opacity: 0, transform: `scale(${1.2 * k}) skewX(-8deg)` }], { duration: ms, easing: 'ease-out' });
    s.animate([{ opacity: 0 }, { opacity: 0, offset: 0.15 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: ms });
  }
  /** a line about the rival, under their health bar */
  mood(id: FighterId, line: string): void {
    const e = $('.mood'); e.style.setProperty('--c', `var(--${id})`); paintFace($('i', e), id); $('span', e).textContent = line; for (const a of e.getAnimations()) a.cancel();
    e.animate([{ opacity: 0, transform: 'translateX(26px)' }, { opacity: 1, transform: 'none', offset: 0.07 }, { opacity: 1, transform: 'none', offset: 0.92 }, { opacity: 0, transform: 'translateX(10px)' }], { duration: 3400, easing: 'ease-out' });
  }
  clash(on: boolean): void { this.clashEl.hidden = !on; if (on) { $('b', this.clashEl).textContent = this.app.classList.contains('tv') ? 'Clash!' : touch.matches ? 'Mash strike!' : `Mash ${this.strikeKey}!`; this.seen.bal = 9; } }
  /** how long a message takes to the other player and back, small under the clock; rounded, so that it hardly ever changes */
  lag(ms: number): void { const v = ms ? Math.max(5, Math.round(ms / 5) * 5) : 0; if (v === this.ping) return; this.ping = v; if (!this.lineEl) { this.lineEl = document.createElement('div'); this.lineEl.className = 'line'; $('.hud').append(this.lineEl); } this.lineEl.hidden = !v; this.lineEl.textContent = v ? `${v} ms` : ''; this.lineEl.classList.toggle('slow', v > 180); }
  private ping = 0; private lineEl: HTMLElement | null = null;
  coach(html: string | null): void { this.coachEl.hidden = !html; if (html && this.coachEl.dataset.h !== html) { this.coachEl.innerHTML = html; } this.coachEl.dataset.h = html ?? ''; }

  /* ---------- screens ---------- */
  close(): void { this.layer.replaceChildren(); }
  get open(): boolean { return !!this.layer.querySelector('.veil'); }

  menu(s: Save, h: MenuHooks): void {
    const r = rankOf(s.rating), top = r === RANKS.length - 1, ex = experimentFor(), done = s.daily === today(), side = h.state().side, up = nextUp(s, side), trial = trialFor(s);
    const goal = !up ? (owned(s).length === ROSTER.length ? 'Everybody is on your team' : 'Play another story to win over the rest') : up.before ? `${up.before} chapter${up.before > 1 ? 's' : ''} to ${up.id === 'ravan' ? 'the final boss' : NAME[up.id]}` : `Next in the story: ${NAME[up.id]}`;
    this.layer.innerHTML = `<div class="screen choose menu"><header><h2>Choose your fighter</h2>
      <div class="icons"><button class="ico" data-a="back">Back</button><button class="ico" data-a="how">How to play</button><button class="ico keysbtn" data-a="controls">Controls</button><button class="ico" data-a="codex">Cheat sheet of rules</button><button class="ico" data-a="sound" aria-pressed="${s.sound}">Sound ${s.sound ? 'on' : 'off'}</button></div></header>
      <div class="board"><section class="hero"><div class="tag me"><b></b><small></small><button class="goldbtn" hidden></button></div><div class="kit"></div></section>
      <section class="wall"><div class="roster" role="group" aria-label="Fighters">${ROSTER.map((id) => {
        const own = owns(s, id), ready = duelReady(s, side, id), tr = trial === id, hide = HIDDEN.includes(id) && !own && !ready;
        return `<button class="tile ${own ? 'own' : ready ? 'ready' : 'locked'}${tr ? ' trial' : ''}" data-id="${id}" style="--c:var(--${id})" aria-label="${hide ? 'Hidden rival' : BIO[id].full}${own ? '' : ready ? ', next rival in the story' : tr ? ', free trial today' : ', locked'}">${face(id)}${s.gold.includes(id) ? '<u class="star" aria-hidden="true"></u>' : ''}<span>${hide ? '?' : own ? tag(id) : ready ? 'Duel' : tr ? 'Try today' : tag(id)}</span></button>`;
      }).join('')}${SOON}</div></section></div>
      <div class="go"><div class="rank"><div>${RANKS[r]}<span>${top ? `${s.rating}` : `${s.rating % 100} / 100`}</span></div><div class="meter"><i style="transform:scaleX(${top ? 1 : (s.rating % 100) / 100})"></i></div><small class="goal">${goal}</small></div>
      <button class="rival" aria-label="Change rival"><i></i><span><small>Rival</small><b></b><em>Change</em></span></button>
      <div class="ways"><button class="btn" data-a="story"></button><button class="btn alt" data-a="fight">Free match</button></div><button class="daily" data-a="daily"><b>Today: ${ex.name}${done ? ' (won)' : ''}</b><small>${ex.rule} Rival: <span class="drv"></span>.</small></button></div></div>`;
    const grid = $('.roster', this.layer); fit(grid, 0.95, 58); arrows(grid);
    for (const b of this.layer.querySelectorAll<HTMLElement>('.tile')) b.onclick = () => {
      const id = b.dataset.id as FighterId;
      if (owns(s, id) || trial === id) h.pick(id); else if (duelReady(s, h.state().side, id)) h.story();
      else { const by = pathTo(s, h.state().side, id); $('.goal', this.layer).textContent = id === 'ravan' ? 'The final boss waits at the end of every story.' : by ? `${NAME[id]} joins when beaten in ${by === 'gupta' ? 'Gupta Ji' : NAME[by]}’s story.` : ''; if (by && by !== h.state().side) h.path(id); }
    };
    const on = (a: string, fn: () => void) => { $(`[data-a=${a}]`, this.layer).onclick = fn; };
    $('.rival', this.layer).onclick = () => h.rival(); $('.goldbtn', this.layer).onclick = () => h.gold();
    on('story', h.story); on('fight', () => h.fight(false)); on('daily', () => h.fight(true)); on('back', h.back); on('codex', h.codex); on('how', h.how); on('controls', h.controls);
    on('sound', () => { h.sound(); const b = $('[data-a=sound]', this.layer); b.textContent = `Sound ${s.sound ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(s.sound)); });
    this.refresh(s, h);
  }
  /** names, highlights and the main button, after a change of fighter or rival */
  refresh(s: Save, h: MenuHooks): void {
    const st = h.state(), m = this.layer.querySelector<HTMLElement>('.menu'); if (!m) return;
    const me = $('.tag.me', m), foe = $('.rival', m); me.style.setProperty('--c', `var(--${st.side})`); $('b', me).textContent = BIO[st.side].full; $('small', me).textContent = `${owns(s, st.side) ? `Level ${expAt(expOf(s, st.side)).level}. ` : ''}${BIO[st.side].years}. ${BIO[st.side].style}`;
    $('.kit', m).innerHTML = kit(st.side); foe.style.setProperty('--c', `var(--${st.rival})`); $('b', foe).textContent = NAME[st.rival]; paintFace($('i', foe), st.rival); $('small', foe).textContent = st.duel ? 'Next in the story' : 'Rival';
    $('[data-a=story]', m).textContent = storyLabel(s, st.side); $('[data-a=story]', m).hidden = st.trial || !STORIES[st.side].chapters.length; $('[data-a=fight]', m).hidden = st.duel; $('[data-a=fight]', m).classList.toggle('alt', !st.trial); $('[data-a=fight]', m).textContent = st.trial ? 'Next: location' : 'Free match';
    $('.drv', m).textContent = NAME[dailyRival(st.side)];
    const g = $<HTMLButtonElement>('.goldbtn', m); g.hidden = !s.gold.includes(st.side); g.textContent = s.plain ? 'Wear gold' : 'Wear classic';
    m.querySelectorAll<HTMLElement>('.tile').forEach((t) => { t.setAttribute('aria-pressed', String(t.dataset.id === st.side)); t.classList.toggle('foe', t.dataset.id === st.rival); });
    // the next rival depends on whose story it is
    m.querySelectorAll<HTMLElement>('.tile:not(.own)').forEach((t) => { const id = t.dataset.id as FighterId, on = duelReady(s, st.side, id); t.classList.toggle('ready', on); t.classList.toggle('locked', !on); });
  }

  sheet(label: string, html: string, onClose?: () => void): HTMLElement {
    this.layer.querySelector('.veil')?.remove();
    const v = document.createElement('div'); v.className = 'veil'; v.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-label="${label}">${onClose ? '<button class="x" aria-label="Close">×</button>' : ''}${html}</section>`;
    this.layer.append(v); extend(label, v);
    if (onClose) { const c = () => { v.remove(); onClose(); }; $('.x', v).onclick = c; v.onclick = (e) => { if (e.target === v) c(); }; v.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); c(); } }; $('.x', v).focus(); }
    return v;
  }
  codex(s: Save, done: () => void): void {
    const entry = (k: LawKey) => {
      const L = LAWS[k], n = s.laws[k] ?? 0, m = mastery(n);
      return `<article class="${n ? '' : 'locked'}"><div><div class="f">${L.formula}</div><div class="t">${m.name}${m.next ? `, ${n} / ${m.next}` : ''}</div><div class="meter"><i style="transform:scaleX(${m.k})"></i></div></div><div><h3>${L.law ? glyph(L.law) + ' ' : ''}${L.name}, ${L.year}</h3><p>${L.plain}</p><p><strong>In a fight:</strong> ${L.inGame}</p><p>${n ? L.real : `Land ${k === 'third' ? 'a parry' : `${L.move.toLowerCase()}`} to unlock the story.`}</p></div></article>`;
    };
    this.sheet('Cheat sheet of rules', `<h2>Cheat sheet of rules</h2><p class="sub">Land a law to study it. ${s.right} of ${s.asked} questions answered correctly.</p><div class="codex">${ROSTER.map((id) => {
      const keys = LAW_KEYS.filter((k) => k.startsWith(id)), seen = keys.filter((k) => s.laws[k]).length, hide = HIDDEN.includes(id) && !owns(s, id) && !seen;
      return hide ? `<h4 style="--c:var(--${id})">?<span>Beat everybody else first</span></h4>` : `<h4 style="--c:var(--${id})">${BIO[id].full}<span>${BIO[id].years}, ${seen} of ${keys.length} studied</span></h4><article><div><div class="f">Strikes</div><div class="t">${STRIKE_TEXT[id].tool}</div></div><div><h3>${STRIKE_TEXT[id].tool}</h3><p><strong>In a fight:</strong> ${STRIKE_TEXT[id].moves}</p><p>${STRIKE_TEXT[id].real}</p></div></article>${keys.map(entry).join('')}`;
    }).join('')}<h4 style="--c:var(--gold)">For everyone</h4>${entry('third')}</div>`, done);
  }
  how(done: () => void, keys: Keys): void {
    const t = touch.matches, k = (...a: Action[]) => a.map((id) => `<kbd>${keyName(keys[id][0])}</kbd>`).join(' ');
    this.sheet('How to play', `<h2>How to play</h2><div class="how"><p>Every law belongs to one of three families, and each family beats one other. When your rival announces a law, answer with the one that beats it before it lands. A correct answer costs nothing and hits harder.</p>
      ${ORDER.map((l) => `<div class="beat">${glyph(l)} ${LAW_LABEL[l]} beats ${glyph(BEATS[l])} ${LAW_LABEL[BEATS[l]]}<span>${WHY[l]}.</span></div>`).join('')}
      <dl><dt>${t ? 'Arrows' : k('left', 'right', 'jump')}</dt><dd>Move and jump${t ? '' : '. Every key can be changed under Controls.'}</dd><dt>${t ? 'Strike' : k('strike')}</dt><dd>Strike. Three in a row makes a combo.</dd><dt>${t ? 'Guard' : k('guard')}</dt><dd>Hold to block. Tap at the last instant to send the hit back.</dd><dt>${t ? 'Law buttons' : k('force', 'field', 'frame')}</dt><dd>Force, Field, Frame. Same family at the same time starts a clash.</dd><dt>${t ? 'Gold button' : k('ult')}</dt><dd>Your ultimate, once the gold bar is full.</dd><dt>${t ? 'Pink button' : k('special')}</dt><dd>Your special move, once a match, at half health or less. If the dash connects, the invention itself takes over. Guard it, or jump over it.</dd><dt>${t ? 'Face button' : k('assist')}</dt><dd>Call your teammate, once a match. They run in and land their own special move. You choose who comes along before each match.</dd></dl>
      <p class="stats">The game counts visits and matches under a random number, with your country, type of device and the site that sent you. Never your name or address. <button data-a="stats"></button></p></div>`, done);
    const b = $<HTMLButtonElement>('[data-a=stats]', this.layer), say = () => { b.textContent = statsOn() ? 'Stop counting me' : statsLocked ? 'Off, as your browser asks' : 'Count me again'; b.disabled = statsLocked; }; say(); b.onclick = () => { setStats(!statsOn()); say(); };
  }
  /** Change what every key does. `changed` runs after each change, so nothing needs saving. */
  controls(keys: Keys, changed: () => void, done: () => void): void {
    const v = this.sheet('Controls', `<h2>Controls</h2><p class="sub">Choose a box, then press the key you want there. Delete clears a box.</p><div class="binds"></div><p class="sub said" role="status"></p><div class="acts"><button class="btn" data-a="done">Done</button><button class="btn alt" data-a="reset">Reset to standard keys</button></div>`, done);
    v.classList.add('keep'); const box = $('.binds', v), said = $('.said', v); let stop = () => {};
    const draw = (id?: Action, slot = 0) => {
      box.innerHTML = ACTIONS.map((a) => `<div><b>${a.label}</b>${Array.from({ length: SLOTS }, (_, i) => `<button class="bind${keys[a.id][i] ? '' : ' empty'}" data-id="${a.id}" data-i="${i}" aria-label="${a.label}, ${i ? `extra key ${i}` : 'main key'}: ${keys[a.id][i] ? keyName(keys[a.id][i]) : 'not set'}">${keys[a.id][i] ? keyName(keys[a.id][i]) : '+'}</button>`).join('')}</div>`).join('');
      for (const b of box.querySelectorAll<HTMLElement>('.bind')) b.onclick = () => listen(b, b.dataset.id as Action, Number(b.dataset.i));
      if (id) box.querySelector<HTMLElement>(`[data-id=${id}][data-i="${Math.min(slot, keys[id].length, SLOTS - 1)}"]`)?.focus();
    };
    const listen = (b: HTMLElement, id: Action, slot: number) => {
      stop(); b.classList.add('wait'); b.textContent = 'Press a key'; said.textContent = 'Esc keeps the old key.';
      const end = (r: { ok: boolean; note: string }) => { stop(); if (r.ok) changed(); draw(id, slot); said.textContent = r.note; };
      const key = (e: KeyboardEvent) => {
        if (!b.isConnected) { stop(); return; } e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
        if (e.code === 'Escape') { stop(); draw(id, slot); said.textContent = ''; } else end(e.code === 'Backspace' || e.code === 'Delete' ? freeKey(keys, id, slot) : bindKey(keys, id, slot, e.code));
      };
      const away = (e: Event) => { if (e.target !== b) { stop(); draw(); said.textContent = ''; } };
      stop = () => { removeEventListener('keydown', key, true); v.removeEventListener('click', away, true); stop = () => {}; };
      addEventListener('keydown', key, true); v.addEventListener('click', away, true);
    };
    draw(); $('[data-a=done]', v).onclick = () => $('.x', v).click();
    $('[data-a=reset]', v).onclick = () => { stop(); Object.assign(keys, defaultKeys()); changed(); draw(); said.textContent = 'All keys are back to standard.'; };
  }
  pause(resume: () => void, quit: () => void, how: () => void, controls: () => void, note = ''): void {
    const v = this.sheet('Paused', `<h2>Paused</h2>${note ? `<p class="sub">${note}</p>` : ''}<div class="acts"><button class="btn" data-a="r">Resume</button><button class="btn alt" data-a="h">How to play</button><button class="btn alt keysbtn" data-a="c">Controls</button><button class="btn alt" data-a="q">Leave match</button></div>`);
    $('[data-a=r]', v).onclick = resume; $('[data-a=q]', v).onclick = quit; $('[data-a=h]', v).onclick = how; $('[data-a=c]', v).onclick = controls; $('[data-a=r]', v).focus();
  }

  result(d: ResultData, h: { again(): void; other(): void; menu(): void; share(b: HTMLElement): void; answer(right: boolean): number }): void {
    const foe = NAME[d.foe], r0 = rankOf(d.before), r1 = rankOf(d.after), up = r1 > r0, last = RANKS.length - 1;
    const near = !d.won && d.foeHp <= 25 ? `${foe} survived with ${Math.max(1, Math.round(d.foeHp))}% health.` : '';
    const line = d.won ? (d.streak > 1 ? `${d.streak} wins in a row${d.streak === d.best && d.streak > 2 ? ', your best run yet' : ''}.` : `${foe} concedes the point.`) : near || `${foe} takes this one.`;
    const prog = (r: number) => (rankOf(r) === last ? 1 : (r % 100) / 100);
    const v = this.sheet('Result', `${d.unlocked ? `<div class="joins" style="--c:var(--${d.unlocked})"><i ${portrait(d.unlocked)}></i><div><small>New on your team</small><h2>${NAME[d.unlocked]} joins you</h2><p>${BIO[d.unlocked].style}. ${LAWS[`${d.unlocked}.ult`].plain}</p></div></div>` : `<h2>${d.won ? 'Q.E.D.' : 'Refuted'}</h2><p class="sub">${line} ${d.tip}</p>`}${d.words}${d.gold ? `<p class="sub goldline">Three counter-proofs in one match: ${NAME[d.me]} earns the gold outfit.</p>` : ''}
      <div class="row">${up ? `Promoted to ${RANKS[r1]}` : RANKS[r1]}<span>${d.after - d.before >= 0 ? '+' : '−'}${Math.abs(d.after - d.before)} rating</span></div><div class="meter"><i style="transform:scaleX(${up ? 0 : prog(d.before)})"></i></div>
      ${d.exp ? expRow(d.me, d.exp) : ''}
      ${up && UNLOCKS[r1] ? `<p class="sub">${UNLOCKS[r1]}.</p>` : ''}${d.next ? `<p class="sub">${d.next}</p>` : ''}${d.eased ? '<p class="sub">The CPU will ease off a notch next match.</p>' : ''}
      ${d.learned.length ? `<div class="learn">${d.learned.map((l) => { const a = mastery(l.from), b = mastery(l.to); return `<div><span>${LAWS[l.key].name}: ${b.name}${b.next ? `, ${b.next - l.to} more to ${mastery(b.next).name}` : ''}</span><div class="meter"><i data-to="${b.k}" style="transform:scaleX(${b.tier > a.tier ? 0 : a.k})"></i></div></div>`; }).join('')}</div>` : ''}
      ${d.question ? `<div class="quiz"><h3>${d.question.q}</h3><div class="opts">${d.question.a.map((o, i) => `<button class="opt" data-i="${i}">${o}</button>`).join('')}</div><p hidden></p></div>` : ''}
      <div class="acts${d.other ? ' pair' : ''}"><button class="btn" data-a="again">${d.primary}</button>${d.other ? `<button class="btn" data-a="other">${d.other}</button>` : ''}<button class="btn alt" data-a="share">Share</button><button class="btn alt" data-a="menu">Menu</button></div>`);
    const bar = $('.sheet > .meter i', v), chip = $('.row span', v);
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transform = `scaleX(${prog(d.after)})`; for (const m of v.querySelectorAll<HTMLElement>('.learn i, .xp i')) m.style.transform = `scaleX(${m.dataset.to})`; }));
    if (d.question) {
      const q = d.question;
      for (const b of v.querySelectorAll<HTMLButtonElement>('.opt')) b.onclick = () => {
        const ok = Number(b.dataset.i) === q.right; v.querySelectorAll<HTMLButtonElement>('.opt').forEach((o, i) => { o.disabled = true; if (i === q.right) o.classList.add('ok'); }); if (!ok) b.classList.add('no');
        const now = h.answer(ok), p = $('.quiz p', v); p.hidden = false; p.textContent = `${ok ? 'Correct, +10 rating.' : 'Not quite.'} ${LAWS[q.key].plain}`;
        if (ok) { chip.textContent = `${now - d.before >= 0 ? '+' : '−'}${Math.abs(now - d.before)} rating`; if (rankOf(now) > r1) { $('.row', v).firstChild!.textContent = `Promoted to ${RANKS[rankOf(now)]}`; } bar.style.transform = `scaleX(${prog(now)})`; }
      };
    }
    $('[data-a=again]', v).onclick = h.again; const alt = v.querySelector<HTMLElement>('[data-a=other]'); if (alt) alt.onclick = h.other; $('[data-a=menu]', v).onclick = h.menu; $('[data-a=share]', v).onclick = (e) => h.share(e.currentTarget as HTMLElement);
    $('[data-a=again]', v).focus({ preventScroll: true });
  }
  pickQuestion(used: LawKey[], n: number): Question { const pool = QUESTIONS.filter((q) => used.includes(q.key)); const p = pool.length ? pool : QUESTIONS; return p[n % p.length]; }
}
