import { Bot } from './ai/bot';
import { Audio, type Sound } from './audio/audio';
import { LAW_COLOR, LAW_LABEL, LAWS } from './meta/laws';
import { keyName, lookup, readLayout, type Action } from './meta/controls';
import { HELPS, PLACES, type PlaceId } from './meta/places';
import { NAME } from './meta/roster';
import { NATURE } from './meta/nature';
import { botLevel, dailyRival, experimentFor, loadSave, owned, owns, rankOf, settle, skiesFor, store, storyLevel, teammates, today, trialFor, usualMate, type Run, type Save } from './meta/save';
import type { Stage } from './render/stage';
import type { Sky } from './render/arena';
import { Fight } from './sim/fight';
import { Broadcast, Viewer, type Spec } from './net/live';
import { checksum } from './net/protocol';
import { LiveButton, sharing, Strip, theatre } from './ui/live';
import { DT, PRELUDE, SLAM } from './sim/tuning';
import { answerTo, NO_MODS, ROSTER, type FighterId, type GameEvent, type Input, type Law, type LawKey, type Side } from './sim/types';
import { Talk } from './ui/talk';
import { HELP } from './sim/home';
import { touch, UI, type MenuHooks, type PadKey } from './ui/ui';
import { BIG } from './render/director';
import { GAGS } from './render/finisher';
import { Versus, type Start } from './net/versus';
import { matchEnded, matchStarted, startStats } from './meta/stats';
import { SpiritHud } from './spirit/hud';
import { ComboHud } from './combos/hud';
import { BossHud } from './boss/hud';
import { Entry } from './boss/entry';
import { Tale } from './story/tale';
import * as screens from './ui/screens';
import { earn, edgeOf, expOf, levelOf, stageOf } from './meta/exp';
import { facesReady } from './ui/faces';
import { story } from './ui/story';
import * as tales from './ui/tales';
import { HEROES, nextChapter, nextUp, pathTo, STORIES, storyDone, team } from './meta/stories';

/** what each scientist's laws sound like when they leave the hand */
const VOICE: Partial<Record<LawKey, Sound>> = {
  'einstein.force': 'photon', 'raman.force': 'prism', 'raman.frame': 'prism', 'raman.ult': 'splash', 'archimedes.ult': 'chime', 'curie.force': 'ray', 'curie.field': 'geiger', 'curie.frame': 'veil', 'curie.ult': 'ray',
  'tesla.force': 'zap', 'tesla.field': 'coil', 'tesla.frame': 'rotor', 'tesla.ult': 'coil', 'noether.force': 'lute', 'noether.field': 'veil', 'noether.frame': 'chime', 'noether.ult': 'lute', 'galileo.force': 'pendulum', 'galileo.frame': 'pendulum', 'galileo.ult': 'lute', 'archimedes.force': 'whoosh', 'newton.force': 'whoosh', 'newton.ult': 'train',
  'gupta.force': 'zap', 'gupta.field': 'chime', 'gupta.frame': 'geiger', 'gupta.ult': 'chime',
  'aryabhata.force': 'arrow', 'aryabhata.field': 'veil', 'aryabhata.frame': 'turning', 'aryabhata.ult': 'clang', 'bhaskara.force': 'clang', 'bhaskara.frame': 'chime', 'bhaskara.ult': 'bees', 'sushruta.force': 'needle', 'sushruta.field': 'veil', 'sushruta.frame': 'needle', 'sushruta.ult': 'clang', 'patanjali.force': 'whoosh', 'patanjali.frame': 'bell', 'patanjali.ult': 'bell',
  'hawking.force': 'ray', 'hawking.field': 'veil', 'hawking.frame': 'rotor', 'hawking.ult': 'geiger', 'ramanujan.force': 'chime', 'ramanujan.field': 'bell', 'ramanujan.frame': 'turning', 'ramanujan.ult': 'chime',
  'ravan.force': 'clang', 'ravan.frame': 'chime', 'ravan.ult': 'bell',
};
const LANDS: Partial<Record<string, Sound>> = { water: 'splash', sea: 'splash', ball: 'clang', lever: 'clang', nobel: 'clang', rotor: 'zap', coil: 'zap', glow: 'geiger', wave: 'chime', smoke: 'chime', om: 'bell', bees: 'hit', horizon: 'boom', taxicab: 'bell', search: 'zap', verbox: 'chime', peak: 'boom', heads: 'bell' };

/** how much each place echoes: open air a little, halls and cities a lot */
const ROOM: Record<FighterId, number> = { gupta: 0.6, newton: 0.12, einstein: 0.3, galileo: 0.3, raman: 0.1, archimedes: 0.4, curie: 0.6, tesla: 0.7, noether: 1, aryabhata: 0.4, bhaskara: 0.35, sushruta: 0.15, patanjali: 0.75, hawking: 0.65, ramanujan: 0.25, ravan: 0.9 };

/** in this order in messages; two-player matches use the first three */
const SKY: readonly Sky[] = ['day', 'sunset', 'night', 'azure', 'radium', 'storm', 'cosmos'];
/** what Hawking says as he gets up. A joke of this game, not a quotation */
const SURPRISE = 'Surprise Mother Fu*ker!';
/** the sound of the last joke */
const BANG: Partial<Record<FighterId, Sound>> = { newton: 'hit', galileo: 'clang', tesla: 'zap', einstein: 'whoosh', curie: 'geiger', archimedes: 'splash', noether: 'heavy', gupta: 'nope', bhaskara: 'bees', patanjali: 'bell', hawking: 'win', ravan: 'laugh', ramanujan: 'whoosh', raman: 'prism' };

export class Game {
  readonly save = loadSave();
  readonly audio = new Audio(this.save.sound);
  readonly ui: UI;
  fight = new Fight('newton', 'einstein');
  private bot = new Bot(1, 0, this.save.habits);
  private mode: 'menu' | 'fight' = 'menu';
  private paused = false; private acc = 0; private last = 0; private scale = 1; private slowT = 0; private slowK = 1;
  private held = new Set<PadKey>(); private edge: Partial<Input> = {};
  private prev: [number, number, number, number] = [0, 0, 0, 0];
  private tally = { counters: 0, parries: 0, perfect: false }; private landed: Partial<Record<LawKey, number>> = {}; private lawsBefore = { ...this.save.laws };
  private side: FighterId; private rival: FighterId = 'einstein'; private duel = false; private trial = false; private guest = false; private want = 0; private last2 = '';
  /** where the next match is fought, and the pairing it was chosen for */
  private place: PlaceId = 'einstein'; private placedFor = ''; private viewT = 0;
  private bound = lookup(this.save.keys);
  /** the story chapter being played, and what the checkpoint needs to know about the match */
  private chapter: number | null = null; private skyNow: Sky = 'day'; private level = 0;
  private home: FighterId = 'einstein';
  private daily = false; private focus = false; private coachStep = -1; private strikes = 0; private coachHold = 0; private endT = 0; private readSaid = false; private matchNo = 0;

  /** the two-player session, and which side of the fight this player controls (always 0 against the CPU) */
  private vs: Versus | null = null; private you: Side = 0; private stalled = 0; private back: (() => void) | null = null;
  private get foe(): Side { return this.you === 0 ? 1 : 0; }
  /** sharing our own matches with viewers; and watching somebody else's */
  private cast = new Broadcast(() => { this.liveBtn.show(this.cast.on, this.cast.viewers); this.vs?.live(this.cast.on); }); private liveBtn!: LiveButton;
  private tv: Viewer | null = null; private strip: Strip | null = null; private behind = false;
  /** a fight that is not only ours: nothing is saved, slowed down or explained */
  private get shared(): boolean { return !!this.vs || !!this.tv; }

  constructor(private stage: Stage) {
    stage.finisher.onLand = (by, x) => { const G = GAGS[by]; this.ui.caption(G.sub, G.title, LAW_COLOR.ult, null, true); this.audio.play(BANG[by] ?? 'chime', x); };
    this.side = this.save.side;
    // a challenge link picks the rival, even one this player has not met yet
    const q = new URLSearchParams(location.search), vs = q.get('vs') as FighterId | null, as = q.get('as') as FighterId | null;
    if (import.meta.env.DEV && as && ROSTER.includes(as)) this.side = as;
    if (vs && ROSTER.includes(vs)) { this.rival = vs; this.guest = true; } else this.rival = this.nextRival();
    stage.onSmash = () => this.audio.play('smash'); stage.onBlow = (big) => this.audio.play(big ? 'boom' : 'heavy');
    this.ui = new UI((k, d) => this.press(k, d), () => this.pause()); this.talk = new Talk(document.querySelector('.mood')!.parentElement!); this.ui.keys(this.save.keys); void readLayout().then(() => this.ui.keys(this.save.keys));
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.mode === 'fight') { this.paused ? this.resume() : this.pause(); return; }
      if (e.code === 'Escape' && this.mode === 'menu' && !this.ui.open && this.back) { this.back(); return; }
      const k = this.bound.get(e.code);
      if (!k || e.metaKey || e.ctrlKey || e.altKey || this.mode !== 'fight' || this.paused || this.ui.open) return;
      e.preventDefault(); if (!e.repeat) this.press(k, true);
    });
    addEventListener('keyup', (e) => { const k = this.bound.get(e.code); if (k) this.press(k, false); });
    addEventListener('blur', () => this.held.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.audio.suspend(true); } else this.audio.suspend(false); });
    addEventListener('pointerdown', () => this.audio.unlock(), { capture: true }); addEventListener('keydown', () => this.audio.unlock(), { capture: true });
  }

  start(): void {
    // challenge and invitation links go straight to what they promise
    const q = new URLSearchParams(location.search), join = q.get('join'), watch = q.get('watch')?.toUpperCase() ?? ''; this.liveBtn = new LiveButton(() => void this.goLive());
    if (/^[A-Z]{8}$/.test(watch)) this.watch(watch); else if (join) this.two(join); else if (this.guest || (import.meta.env.DEV && q.has('as'))) this.menu(); else this.title();
    requestAnimationFrame((t) => { this.last = t; this.loop(t); }); startStats(() => this.save); setTimeout(() => void facesReady([...ROSTER]), 1500); this.spirit = new SpiritHud(this.ui, this.audio);
    this.combos = new ComboHud(this.ui, this.audio, () => this.save.combos, (k) => keyName(this.save.keys[k][0])); this.bossHud = new BossHud(this.ui, this.audio, (k) => keyName(this.save.keys[k][0]));
  }

  private spirit!: SpiritHud; private combos!: ComboHud; private study = false; private bossHud!: BossHud; private entry: Entry | null = null; private wantEntry = false;

  /* ------------------------------------------------------------ input */
  private press(k: PadKey, down: boolean): void {
    if (!down) { this.held.delete(k); return; }
    this.held.add(k);
    if (k === 'jump') this.edge.jump = true; else if (k === 'strike') this.edge.strike = true; else if (k === 'ult') this.edge.ult = true; else if (k === 'special') this.edge.special = true; else if (k === 'assist') this.edge.assist = true;
    else if (k === 'force' || k === 'field' || k === 'frame') this.edge.law = k;
    if (this.fight.clash) this.edge.mash = true;
  }
  private input(): Input { const e = this.edge; this.edge = {}; return { move: (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0), guard: this.held.has('guard'), ...e }; }

  /* ------------------------------------------------------------ flow */
  /** the team takes turns as sparring partners; while there is no team, the next rival of the story */
  private nextRival(): FighterId {
    const s = this.save, pool = owned(s).filter((id) => id !== this.side); return pool.length ? pool[s.matches % pool.length] : nextUp(s, this.side)?.id ?? (this.side === 'einstein' ? 'newton' : 'einstein');
  }
  /** a rival who can only be fought in a story */
  private get closed(): boolean { return !this.trial && !this.guest && !owns(this.save, this.rival); }
  /** the light that experience has given to the player's character */
  private get aura(): number { return this.vs ? 0 : stageOf(expOf(this.save, this.side)); }
  private get sky() { return skiesFor(rankOf(this.save.rating)); }
  private get golden(): boolean { return !this.save.plain && this.save.gold.includes(this.side); }

  /** put the two scientists and the rival's home ground on the menu stage */
  private show(): Promise<void> { return this.pose(this.side, this.rival, this.rival, this.golden); }
  private async pose(side: FighterId, rival: FighterId, home: FighterId, golden: boolean): Promise<void> {
    const n = ++this.want;
    try { await this.stage.fetch(side, rival); } catch (e) { if (this.fight.fighters[0].id === side && this.shown) this.ui.toast('That scientist didn’t load. Check your connection.'); else throw e; return; }
    if (n !== this.want || this.mode !== 'menu') return;
    this.fight = new Fight(side, rival); this.fight.drain(); this.stage.setVenue(home, this.sky.at(-1)!); this.stage.attach(this.fight, golden, this.aura); this.snap(); this.shown = true;
    this.ui.refresh(this.save, this.hooks);
  }
  private shown = false;
  /** first screen, drawn behind the loading bar */
  load(): Promise<void> { return this.show(); }
  private change(): void { this.audio.play('ui'); this.ui.refresh(this.save, this.hooks); void this.show(); }

  private hooks: MenuHooks = {
    back: () => { this.audio.play('ui'); this.who(); }, story: () => { this.audio.play('ui'); if (STORIES[this.side].chapters.length) this.tale(this.side, () => this.menu()); },
    path: (id) => { const by = pathTo(this.save, this.side, id); if (!by) return; this.audio.play('ui'); this.side = this.save.side = by; store(this.save); this.tale(by, () => this.menu()); },
    state: () => ({ side: this.side, rival: this.rival, duel: this.closed, trial: this.trial }),
    pick: (id) => {
      this.trial = !owns(this.save, id); this.side = id; if (!this.trial) { this.save.side = id; store(this.save); }
      if (this.rival === id) this.rival = this.nextRival(); this.change();
    },
    rival: (id) => {
      const pool = owned(this.save).filter((q) => q !== this.side); if (!id && !pool.length) { this.hooks.story(); return; }
      this.guest = false; this.rival = id ?? pool[(pool.indexOf(this.rival) + 1) % pool.length]; this.change();
    },
    gold: () => { this.save.plain = !this.save.plain; store(this.save); this.change(); },
    fight: (d) => { if (d) { this.chapter = null; this.back = () => { this.audio.play('ui'); this.menu(); }; void this.begin(true); } else if (this.closed) this.hooks.story(); else { this.audio.play('ui'); this.locate(); } }, controls: () => { this.audio.play('ui'); this.controls(() => {}); }, codex: () => { this.audio.play('ui'); this.ui.codex(this.save, () => {}); }, how: () => { this.audio.play('ui'); this.ui.how(() => {}, this.save.keys); },
    sound: () => { this.save.sound = !this.save.sound; this.audio.toggle(this.save.sound); store(this.save); },
  };

  private controls(done: () => void): void { this.ui.controls(this.save.keys, () => { this.held.clear(); this.bound = lookup(this.save.keys); this.ui.keys(this.save.keys); store(this.save); }, done); }

  /** leave any fight and stand on the menu stage */
  private rest(): void {
    this.cast.idle();
    this.endEntry(); this.cutFilm(); this.want++; this.mode = 'menu'; this.paused = false; this.stage.menu = true; this.stage.solo = false; clearTimeout(this.viewT); this.audio.intensity(0); this.held.clear(); this.edge = {}; this.focus = false; this.slowT = 0; this.stalled = 0; this.study = false;
    this.ui.coach(null); this.ui.threat(null); this.ui.clash(false); this.ui.screen('menu');
  }
  title(): void { this.rest(); this.back = null; screens.title(this.ui, () => { this.audio.play('ui'); if (this.save.hero) this.modes(); else this.starter(); }); }
  modes(): void {
    this.vs?.close(); this.vs = null; this.you = 0; this.rest(); this.back = () => this.title();
    screens.modes(this.ui, this.save, { ...this.hooks, solo: () => { this.audio.play('ui'); if (this.fresh) this.starter(); else this.who(); }, story: () => { this.audio.play('ui'); this.story(); }, two: () => { this.audio.play('ui'); this.two(); }, back: () => this.title(), resume: () => this.carryOn() });
  }

  /** nobody chosen yet, or nothing played yet: the choice is still open */
  private get fresh(): boolean { return !this.save.hero || (!this.save.matches && !this.save.run); }
  /** The first thing a new player does: choose who to start as. That character's story begins at once. */
  private starter(at: FighterId = this.save.hero || 'gupta'): void {
    this.rest(); this.stage.solo = true; this.trial = this.guest = false; this.back = () => { this.audio.play('ui'); this.modes(); };
    const s = this.save, look = () => { this.side = at; void this.pose(at, STORIES[at].chapters[0].foe, at, false).then(() => (this.shownFight = null)); };
    const draw = () => screens.starter(this.ui, at, {
      pick: (id) => { if (id === at) return; this.audio.play('ui'); at = id; draw(); look(); }, back: () => this.back?.(),
      go: () => { this.audio.play('counter'); this.side = s.side = s.hero = at; store(s); this.tell(0, () => this.starter(at)); },
    });
    draw(); look();
  }

  /** go on with a story, or pick somebody else from the team */
  private who(): void {
    this.rest(); this.guest = false; this.trial = false; this.back = () => { this.audio.play('ui'); this.modes(); };
    const s = this.save, lead = HEROES.includes(s.side) ? s.side : (s.hero as FighterId);
    screens.who(this.ui, s, lead, {
      resume: () => this.carryOn(), go: () => { this.audio.play('ui'); this.side = s.side = lead; store(s); this.tale(lead, () => this.who()); },
      other: () => { this.audio.play('ui'); this.side = s.side; this.menu(); }, back: () => this.back?.(),
    });
  }
  /** The story of one character: its chapters, with the next one already chosen. */
  private tale(id: FighterId, from: () => void, at = Math.min(nextChapter(this.save, id), STORIES[id].chapters.length - 1)): void {
    this.rest(); this.stage.solo = true; this.side = id; this.trial = this.guest = false; this.back = () => { this.audio.play('ui'); from(); };
    const draw = () => tales.chapters(this.ui, this.save, id, at, {
      pick: (n) => { this.audio.play('ui'); at = n; draw(); }, go: (n) => { this.audio.play('ui'); this.tell(n, () => this.tale(id, from, n)); }, back: () => this.back?.(),
      free: () => { this.audio.play('ui'); this.rival = this.nextRival(); this.locate(() => this.tale(id, from, at)); },
    });
    draw(); const foe = STORIES[id].chapters[at].foe; void this.pose(id, foe, id, this.golden).then(() => (this.shownFight = null));
  }
  /** A chapter begins: a small scene that leads to the fight. */
  private film: Tale | null = null;
  private tell(n: number, from: () => void): void {
    const id = this.side, c = STORIES[id].chapters[n]; this.rest(); this.ui.close(); this.back = () => { this.audio.play('ui'); from(); };
    const go = () => { this.film = null; this.rival = c.foe; this.place = c.place; this.placedFor = ''; this.trial = this.guest = false; this.chapter = n; void this.begin(false); };
    const run = this.pose(id, c.foe, c.place, this.golden), mine = this.want;
    void run.then(() => {
      this.shownFight = null; if (this.want !== mine || this.mode !== 'menu') return; const [a, b] = this.fight.fighters; if (a.id !== id || b.id !== c.foe) { from(); return; }
      this.audio.theme(c.place); this.audio.intensity(0.42); this.film = new Tale(this.ui, this.audio, this.stage, this.fight, n, { after: false, done: go, back: () => this.back?.() });
    });
  }
  private cutFilm(): void { this.film?.stop(); this.film = null; this.ui.letterbox(false); }
  /** Take up the match that was left, from the start of the round it had reached. */
  private carryOn(): void {
    const r = this.save.run; if (!r) return;
    this.side = r.me; this.rival = r.foe; this.place = r.place; this.placedFor = `${r.me}/${r.foe}`; this.trial = r.trial; this.guest = false; this.chapter = r.chapter; this.last2 = ''; void this.begin(!!r.daily, r);
  }
  /** Every round of a solo match is a checkpoint, kept in this browser. */
  private mark(): void {
    const f = this.fight;
    this.save.run = { me: f.fighters[0].id, foe: f.fighters[1].id, mate: f.fighters[0].mate, place: this.daily ? f.fighters[1].id : this.place, sky: this.skyNow, level: this.level, duel: this.duel, trial: this.trial, daily: this.daily ? today() : '', chapter: this.chapter, tally: { ...this.tally }, landed: { ...this.landed }, hurt: { ...this.hurt }, at: f.checkpoint() };
    store(this.save);
  }

  /** The film, only for whoever asks for it. */
  private story(): void {
    this.back = null; this.audio.suspend(true);
    story(this.ui.layer, { sound: this.save.sound }, () => { this.audio.suspend(false); if (!this.save.story) { this.save.story = true; store(this.save); } this.modes(); });
  }

  /** `keep` returns from the location screen without forgetting the pairing */
  menu(keep = false): void {
    this.rest(); this.stage.solo = true; this.back = this.hooks.back;
    if (!keep) {
      if (!owns(this.save, this.side) && !(import.meta.env.DEV && location.search.includes('as='))) this.side = this.save.side; this.trial = false;
      if (!this.guest) this.rival = this.nextRival();
    }
    this.ui.menu(this.save, this.hooks);
    const [a, b] = this.fight.fighters; if (a.id !== this.side || b.id !== this.rival || this.shownFight !== this.fight) void this.show().then(() => (this.shownFight = this.fight));
  }
  /** Solo: choose where to fight. Starts on the rival's home ground. */
  private locate(from: () => void = () => this.menu(true)): void {
    this.rest(); this.chapter = null; const pair = `${this.side}/${this.rival}`; if (pair !== this.placedFor) { this.placedFor = pair; this.place = this.rival; }
    this.back = () => { this.audio.play('ui'); from(); };
    const draw = () => screens.places(this.ui, { picked: this.place, choosing: true, title: 'Choose the fight location', go: this.trial ? `Try ${NAME[this.side]}` : 'Fight here', back: 'Back', note: `${NAME[this.side]} against ${NAME[this.rival]}` }, {
      pick: (id) => { if (id === this.place) return; this.audio.play('ui'); this.place = id; draw(); this.look(id, this.sky.at(-1)!); }, go: () => { this.back = () => { this.audio.play('ui'); this.locate(from); }; void this.begin(false); }, back: () => this.back?.(),
    });
    draw(); void this.pose(this.side, this.rival, this.place, this.golden).then(() => (this.shownFight = null));
  }
  /** show a location behind the menu once the player rests on it: building one takes a moment */
  private look(id: PlaceId, sky: Sky): void { clearTimeout(this.viewT); this.viewT = window.setTimeout(() => { if (this.mode === 'menu') this.stage.setVenue(id, sky); }, 140); }
  private shownFight: Fight | null = null; private busy = false;

  /** Before every fight: who comes along. A story or the last match decides where Back leads. */
  private company(daily: boolean, me: FighterId, foe: FighterId): void {
    const s = this.save, pool = teammates(s, me, foe), n = this.chapter, back = this.mode === 'menu' && this.back ? this.back : n !== null ? () => this.tale(me, () => this.who(), n) : () => this.menu(); let at = usualMate(s, me, foe);
    this.rest(); this.stage.solo = false; this.back = back;
    const draw = () => screens.mates(this.ui, { me, foe, pool, at, key: keyName(s.keys.assist[0]) }, { pick: (id) => { if (id === at) return; this.audio.play('ui'); at = id; draw(); }, go: () => { s.mate = at ?? 'none'; store(s); this.mate = at; void this.begin(daily, null, true); }, back: () => this.back?.() });
    draw(); void this.pose(me, foe, daily ? foe : this.place, this.golden).then(() => (this.shownFight = null));
  }
  private mate: FighterId | null = null;

  /** `run` carries on with a match that was left; `asked` once the teammate is settled */
  async begin(daily: boolean, run: Run | null = null, asked = false): Promise<void> {
    if (this.busy) return; this.cutFilm();
    const s = this.save, me = this.side, foe = daily ? dailyRival(me) : this.rival; if (!run && !asked) { if (teammates(s, me, foe).length) { this.company(daily, me, foe); return; } this.mate = null; } if (run) this.mate = run.mate;
    this.busy = true; const mate = this.mate, duel = run ? run.duel : !daily && this.chapter !== null && !owns(s, foe), home = daily ? foe : this.place, key = `${me}/${foe}/${home}`;
    const sky = run?.sky ?? this.sky[this.matchNo++ % this.sky.length], pause = duel && !run;
    this.audio.play('ui'); this.want++; clearTimeout(this.viewT);
    try {
      this.wantEntry = foe === 'ravan' && !daily && !run && key !== this.last2; // the arrival is not repeated for a rematch
      // straight back in for a rematch; otherwise the versus card covers the loading
      if (pause || key !== this.last2 || !this.stage.ready(me, foe, mate)) {
        const place = PLACES[home], card = this.ui.versus(me, foe, { duel: pause, trial: this.trial, place: place[0], year: place[1], tries: s.duels[foe] ?? 0, mates: [mate, null] });
        await Promise.all([this.stage.fetch(me, foe, mate), facesReady(mate ? [me, foe, mate] : [me, foe]), new Promise((r) => setTimeout(r, 380))]); // let the card finish sliding in
        this.stage.setVenue(home, sky); this.home = home; this.audio.theme(home); this.stage.warmUp(me, foe, mate); card.ready(); await card.go;
      }
    } catch { this.busy = false; this.ui.close(); this.menu(); this.ui.toast('That scientist didn’t load. Check your connection and try again.'); return; }
    this.busy = false; this.last2 = key; this.duel = duel; this.daily = daily;
    if (this.trial) { s.trial = today(); store(s); }
    if (!run) matchStarted(daily ? 'daily' : duel ? 'duel' : this.trial ? 'trial' : 'solo', me, foe);
    const lvl = run?.level ?? (!daily && this.chapter !== null ? storyLevel(s, this.chapter, foe) : botLevel(s)), exp = owns(s, me) ? expOf(s, me) : 0, mods = { ...(daily ? experimentFor().mods : NO_MODS), edge: edgeOf(exp), boss: foe === 'ravan' && !daily, home, talk: true };
    this.fight = new Fight(me, foe, mods, [mate, null]); if (run) this.fight.restore(run.at); this.bot = new Bot(1, lvl, s.habits, Math.random, NATURE[foe].bot); this.moods.clear(); this.told = 0; this.level = lvl; this.skyNow = sky;
    this.mode = 'fight'; this.home = home; this.stage.menu = false; this.stage.setVenue(home, sky); this.stage.setGravity(mods.gravity); this.stage.attach(this.fight, this.golden, stageOf(exp));
    this.tally = run ? { ...run.tally } : { counters: 0, parries: 0, perfect: false }; this.landed = { ...run?.landed }; this.hurt = run ? { ...run.hurt } : { force: 0, field: 0, frame: 0 }; this.lawsBefore = { ...s.laws }; this.coachStep = s.coached ? -1 : 0; this.strikes = 0; this.coachHold = 0; this.readSaid = false;
    this.paused = false; this.acc = 0; this.slowT = 0; this.scale = 1; this.endT = 0; this.focus = false; this.edge = {}; this.held.clear(); this.snap();
    this.ui.close(); this.ui.begin(this.fight, 0, false, owns(s, me) ? levelOf(exp) : 0); this.ui.screen('fight'); this.audio.intensity(0.8); this.bossHud.begin(this.fight); this.stage.director.first = this.talk.begin(this.fight);
    this.cast.begin({ a: me, b: foe, c: mate ?? '', d: '', place: home, sky: SKY.indexOf(sky), mods: this.fight.mods, at: run?.at ?? null, gold: this.golden, aura: stageOf(exp), two: false });
    if (this.wantEntry) { this.stage.entering = 0; this.entry = new Entry(this.audio); }
    if (document.hidden) this.pause();
  }
  pause(): void {
    if (this.tv || this.mode !== 'fight' || this.paused || this.fight.phase === 'over') return;
    if (this.entry) this.endEntry(); this.vs?.pause(true); this.cast.pause(true); this.paused = true; this.held.clear(); this.edge = {}; this.audio.intensity(0.1);
    const show = () => this.ui.pause(() => this.resume(), () => { if (this.vs) this.leave(); else { this.audio.play('ui'); this.who(); void this.show(); } }, () => this.ui.how(show, this.save.keys), () => this.controls(show), this.vs ? 'The match waits for you on both computers.' : 'If you leave, this browser keeps the match. You can continue it from the start of this round.'); show();
  }
  private resume(): void { this.vs?.pause(false); this.cast.pause(false); this.paused = false; this.ui.close(); this.audio.intensity(0.8); this.acc = 0; }

  /* ------------------------------------------------------------ two players */
  /** find another computer, optionally joining a game by its code straight away */
  two(code: string | null = null): void {
    this.rest();
    const v = (this.vs = new Versus({
      change: () => { if (this.vs !== v) return; if (v.phase === 'lobby') this.lobby(); else if (v.phase === 'select') this.choose(); else if (v.phase === 'place') this.locateTwo(); else if (v.phase === 'result') screens.verdictState(this.ui, v); },
      select: (why) => { this.rest(); this.audio.play('ui'); this.choose(); if (why === 'desync') this.ui.toast('The two computers fell out of step, so that match was stopped.'); },
      start: (s) => void this.beginTwo(v, s),
      gone: (why) => { this.rest(); this.lobby(); this.ui.toast(why === 'left' ? 'The other player left.' : why === 'cut' ? 'The connection to the other player broke and could not be restored.' : 'The connection to the game server was lost.'); },
      live: (on) => { if (on !== this.theirs) { this.theirs = on; this.ui.toast(on ? 'The other player is sharing this match live.' : 'The other player stopped sharing the match.'); } },
      line: (up) => { if (this.mode === 'fight') { if (up) this.ui.coach(null); } else this.ui.toast(up ? 'Connected again.' : 'Connection lost. Reconnecting…'); },
      refused: (why) => this.ui.toast(why === 'version' ? 'You two have different versions of the game. Both of you: reload the page, then try again.' : why === 'taken' ? 'Somebody else already joined that game.' : why === 'full' ? 'There are too many open games right now.' : why === 'missing' ? 'That game is no longer open.' : why === 'blocked' ? 'The two computers could not reach each other. This network may keep devices apart; a phone hotspot usually works.' : 'Something went wrong while connecting. Try again.'),
    }, this.save.side, code));
    this.lobby();
  }
  private lobby(): void {
    this.you = 0; this.posed = ''; this.back = () => { this.audio.play('ui'); if (this.vs?.code || this.vs?.linking || this.vs?.seeking) { this.vs.leave(); this.lobby(); } else this.modes(); };
    screens.lobby(this.ui, this.vs!, { back: () => this.back?.() });
  }
  private leave(): void { this.vs?.leave(); this.audio.play('ui'); this.rest(); this.lobby(); }
  private posed = '';
  private choose(): void {
    const v = this.vs!, a = v.picks[v.side], b = v.picks[v.rival], key = `${a}/${b}`; this.back = () => this.leave(); this.stage.solo = true;
    // each player sees their own scientist up front, whichever side they will fight on
    if (key !== this.posed) { this.posed = key; void this.pose(a, b, v.place ?? v.picks[1], false); }
    screens.select(this.ui, v, { live: () => void this.goLive(), controls: this.hooks.controls, pick: (id) => { this.audio.play('ui'); v.pick(id); }, mate: (id) => { this.audio.play('ui'); v.mate(id); }, ready: (on) => { this.audio.play(on ? 'counter' : 'ui'); v.setReady(on); }, leave: () => this.leave() });
  }
  /** Two players: the host chooses where to fight while the other player watches. */
  private locateTwo(): void {
    const v = this.vs!, [a, b] = v.picks, id = v.place!, key = `${a}/${b} place`; this.stage.solo = false; this.back = () => { this.audio.play('ui'); v.setReady(false); };
    if (key !== this.posed) { this.posed = key; void this.pose(a, b, id, false).then(() => { if (this.posed === key && v.place) this.look(v.place, this.sky.at(-1)!); }); } else this.look(id, this.sky.at(-1)!);
    screens.places(this.ui, { picked: id, choosing: v.hosting, title: v.hosting ? 'Choose the fight location' : 'The host is choosing the location', go: 'Fight here', back: 'Change scientist', note: v.hosting ? 'The other player sees what you pick.' : 'The match starts when they decide.' }, {
      pick: (p) => { if (p !== v.place) { this.audio.play('ui'); v.setPlace(p); } }, go: () => v.confirm(), back: () => this.back?.(),
    });
  }
  private async beginTwo(v: Versus, s: Start): Promise<void> {
    const live = () => this.vs === v && v.match === s.m && (v.phase === 'load' || v.phase === 'fight'), home = s.place, sky = SKY[s.sky];
    this.rest(); this.want++; this.posed = ''; this.back = () => this.leave(); this.ui.close();
    const card = this.ui.versus(s.a, s.b, { duel: false, trial: false, place: PLACES[home][0], year: PLACES[home][1], tries: 0, mates: [s.c || null, s.d || null], two: true });
    try { await Promise.all([this.stage.fetch(s.a, s.b, s.c || null, s.d || null), facesReady([s.a, s.b, s.c, s.d].filter((q) => q !== '')), new Promise((r) => setTimeout(r, 380))]); } catch { if (live()) { this.leave(); this.ui.toast('That scientist didn’t load. Check your connection and try again.'); } return; }
    if (!live()) return; this.stage.setVenue(home, sky); this.home = home; this.audio.theme(home); this.stage.warmUp(s.a, s.b, s.c || null, s.d || null); card.ready(); await card.go;
    if (!live()) return; await v.whenLoaded(); if (!live()) return;
    this.you = v.side; this.daily = this.duel = this.trial = false; this.last2 = ''; this.fight = new Fight(s.a, s.b, { ...NO_MODS, home, shared: true, talk: true }, [s.c || null, s.d || null]); matchStarted('two', s.a, s.b, v.side === 0);
    v.tape = this.cast; this.cast.begin({ a: s.a, b: s.b, c: s.c, d: s.d, place: home, sky: s.sky, mods: this.fight.mods, at: null, gold: false, aura: 0, two: true }); if (this.cast.on) v.live(true);
    this.mode = 'fight'; this.back = null; this.stage.menu = false; this.stage.setGravity(1); this.stage.attach(this.fight, false);
    this.coachStep = -1; this.acc = 0; this.scale = 1; this.endT = 0; this.readSaid = true; this.edge = {}; this.held.clear(); this.snap();
    this.ui.close(); this.ui.begin(this.fight, this.you, true); this.bossHud.begin(this.fight); this.stage.director.first = this.talk.begin(this.fight); this.ui.screen('fight'); this.audio.intensity(0.8);
    if (document.hidden) this.pause();
  }
  private finishTwo(v: Versus): void {
    const w = this.fight.winner!, won = w === this.you; v.finish(w); matchEnded(won); this.audio.intensity(0.15); this.audio.play(won ? 'win' : 'lose');
    screens.verdict(this.ui, v, { won, rounds: [this.fight.fighters[0].wins, this.fight.fighters[1].wins], words: this.words() }, { again: () => { this.audio.play('ui'); v.rematch(); }, select: () => v.backToSelect(), leave: () => this.leave() });
    v.catchUp();
  }
  private theirs = false;

  /* ------------------------------------------------------------ live */
  /** The first press makes a link and copies it, the next ones show it. A solo fight waits meanwhile. */
  private async goLive(): Promise<void> {
    const solo = this.mode === 'fight' && !this.vs; if (solo) this.pause();
    const back = () => { this.ui.layer.querySelector('.veil')?.remove(); if (solo && this.paused) { this.paused = false; this.pause(); } }, show = () => sharing(this.ui, { link: this.cast.link, viewers: this.cast.viewers }, { copy: () => void this.copyLink(), stop: () => { this.cast.stop(); this.ui.toast('Your matches are no longer shared.'); back(); }, close: back });
    if (this.cast.on) { this.audio.play('ui'); show(); return; }
    if (!(await this.cast.open())) { this.ui.toast('Couldn’t make a live link. Check your internet connection.'); return; }
    this.audio.play('chime'); await this.copyLink(); if (solo) show();
  }
  private async copyLink(): Promise<void> {
    const url = this.cast.link;
    try { if (navigator.share && touch.matches) await navigator.share({ text: 'Watch my fight live in Proof by Combat', url }); else { await navigator.clipboard.writeText(url); this.ui.toast('Live link copied. Whoever opens it sees this match right now.'); } }
    catch (e) { if ((e as Error).name !== 'AbortError' && !this.ui.open) this.ui.toast(`Your live link: ${url}`); }
  }
  /** somebody opened a live link */
  private watch(code: string): void {
    this.rest(); this.stage.solo = false; this.strip ??= new Strip(() => this.unwatch()); document.querySelector('#app')!.classList.add('tv');
    const play = { play: () => this.unwatch() }, off = (title: string, text: string, retry = false) => { this.rest(); theatre(this.ui, title, text, false, retry ? { ...play, retry: () => { this.tv = null; this.watch(code); } } : play); };
    const v = (this.tv = new Viewer(code, {
      match: (s) => void this.beginWatch(v, s),
      idle: () => { this.rest(); theatre(this.ui, 'Between two fights', 'The next one starts here by itself.', true, play); },
      end: (why) => { if (this.tv !== v) return; if (why === 'left') off('That was it', 'The player has left or stopped sharing. Now it’s your turn.'); else if (why === 'full') off('Every seat is taken', 'Many people are watching this match already. Try again in a moment.', true); else if (why === 'blocked') off('No connection to the player', 'One of the two networks does not allow direct connections. Another network, such as a phone hotspot, may help.', true); else if (why === 'version') off('Different versions', 'The player’s page or yours is from before an update. Reload both, then share a new link.'); else off('This live link has ended', 'The player is no longer sharing. Ask them for a new link.'); },
    })); this.back = play.play;
    theatre(this.ui, 'Joining the fight', 'Connecting you to the player.', true, play); void v.connect();
  }
  private unwatch(): void { this.tv?.close(); this.tv = null; this.strip?.close(); this.strip = null; document.querySelector('#app')!.classList.remove('tv'); history.replaceState(null, '', '/'); this.audio.play('ui'); this.title(); void this.show(); }
  private async beginWatch(v: Viewer, s: Spec): Promise<void> {
    const n = ++this.showing, live = () => this.tv === v && this.showing === n, mates = [s.c || null, s.d || null] as [FighterId | null, FighterId | null], sky = SKY[s.sky]; this.rest(); this.want++; this.ui.close();
    const card = this.ui.versus(s.a, s.b, { duel: false, trial: false, place: PLACES[s.place][0], year: PLACES[s.place][1], tries: 0, mates, two: true });
    try { await Promise.all([this.stage.fetch(s.a, s.b, ...mates), facesReady([s.a, s.b, s.c, s.d].filter((q) => q !== '')), new Promise((r) => setTimeout(r, 380))]); } catch { if (live()) { this.ui.toast('That scientist didn’t load. Check your connection.'); this.unwatch(); } return; }
    if (!live()) return; this.stage.setVenue(s.place, sky); this.home = s.place; this.audio.theme(s.place); this.audio.room(ROOM[s.place]); this.stage.warmUp(s.a, s.b, ...mates); card.ready(); await card.go; if (!live()) return;
    this.you = 0; this.daily = this.duel = this.trial = false; this.last2 = ''; this.fight = new Fight(s.a, s.b, s.mods, mates); if (s.at) this.fight.restore(s.at);
    this.mode = 'fight'; this.back = () => this.unwatch(); this.stage.menu = false; this.stage.setGravity(s.mods.gravity); this.stage.attach(this.fight, s.gold, s.aura);
    this.coachStep = -1; this.acc = 0; this.scale = 1; this.endT = 0; this.readSaid = true; this.behind = false; this.stalled = 0; this.snap();
    this.ui.close(); this.ui.begin(this.fight, 0, false); this.bossHud.begin(this.fight); this.stage.director.first = this.talk.begin(this.fight); this.strip?.names(s.a, s.b); this.ui.screen('fight'); this.audio.intensity(0.8);
  }
  private showing = 0;
  /** How fast to play what arrives: half a second is kept in reserve, and a longer way behind is run through at once, unseen. */
  private follow(v: Viewer, real: number): void {
    const f = this.fight;
    if (v.behind > 420 || this.behind) {
      this.behind = true; const t = performance.now(); while (v.behind > 30 && f.phase !== 'over' && performance.now() - t < 12) { this.watchTick(v); f.drain(); }
      this.snap(); if (v.behind > 30 && f.phase !== 'over') { this.ui.coach('Catching up with the fight'); return; } this.behind = false; this.ui.coach(null); this.bossHud.catchUp(f); this.acc = 0; return;
    }
    this.acc += real * (v.behind > 90 ? 1.6 : v.behind > 45 ? 1.08 : v.behind < 14 ? 0.92 : 1);
  }
  private watchTick(v: Viewer): boolean {
    const f = this.fight, p = v.next(); if (!p) return false; f.step(...p);
    if (!v.agrees(f.tick, () => checksum(f))) { v.close(); this.tv = null; this.ui.toast('The picture no longer matched the real fight. Joining again.'); const code = v.code; setTimeout(() => { if (!this.tv && this.strip) this.watch(code); }, 800); }
    return true;
  }
  /** say why nothing moves while the other computer is behind, paused or gone */
  private waiting(real: number): void {
    if (this.tv) { if (this.stalled > 0 && this.fight.phase !== 'over') { this.stalled += real; if (this.stalled > 0.7) this.ui.coach(this.tv.paused ? 'The player paused the match' : 'Waiting for the player'); } return; }
    const v = this.vs; if (!v || this.fight.phase === 'over') return;
    if (this.stalled > 0) { this.stalled += real; if (this.stalled > 0.5) this.ui.coach(v.broken ? 'Connection lost. Reconnecting…' : v.peerPaused ? 'The other player paused the match' : 'Waiting for the other player'); }
  }

  /** the last word, from whoever won */
  private words(): string { const [a, b] = this.fight.fighters, w = this.lastWin; this.talk.hush(); return this.talk.last(w ? b.id : a.id, w ? a.id : b.id); }
  private lastWin: Side = 0;
  private finish(): void {
    if (this.tv) { this.audio.intensity(0.3); this.audio.play('win'); this.ui.coach(`${NAME[this.fight.fighters[this.fight.winner!].id]} wins. The next fight starts here by itself.`); return; }
    this.lastWin = this.fight.winner!;
    if (this.vs) { this.finishTwo(this.vs); return; }
    const s = this.save, won = this.fight.winner === 0, foe = this.fight.fighters[1], wasDaily = this.daily && s.daily !== today(), at = this.chapter, me = this.side; s.run = null;
    const first = at !== null && won && !storyDone(s, me); if (at !== null && won) s.chapters[me] = Math.max(s.chapters[me] ?? 0, at + 1);
    for (const [k, n] of Object.entries(this.landed) as [LawKey, number][]) s.laws[k] = (s.laws[k] ?? 0) + n;
    const exp = owns(s, me) ? earn(s, me, { won, rank: rankOf(s.rating), counters: this.tally.counters, parries: this.tally.parries, duel: this.duel }) : null, r = settle(s, { won, ...this.tally, daily: wasDaily && won }); if (this.daily && won) s.daily = today(); s.coached = true;
    const unlocked = this.duel && won ? foe.id : null; if (unlocked) { s.unlocked.push(unlocked); delete s.duels[unlocked]; } else if (this.duel) s.duels[foe.id] = (s.duels[foe.id] ?? 0) + 1;
    const gold = won && this.tally.counters >= 3 && !s.gold.includes(this.side); if (gold) s.gold.push(this.side);
    const question = this.ui.pickQuestion(Object.keys(this.landed) as LawKey[], s.asked + s.matches);
    store(s); matchEnded(won); this.audio.intensity(0.15); this.audio.play(won ? 'win' : 'lose');
    const learned = (Object.keys(this.landed) as LawKey[]).map((key) => ({ key, from: this.lawsBefore[key] ?? 0, to: s.laws[key]! })).sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, 3);
    const tip = won ? (this.tally.counters ? `${this.tally.counters} counter-proof${this.tally.counters > 1 ? 's' : ''} landed.` : 'Try answering a law next time: it’s free.') : this.tally.counters || !this.hurt[this.worst()] ? '' : `Answer ${LAW_LABEL[this.worst()]} laws with ${LAW_LABEL[answerTo(this.worst())]}.`;
    // what happens on the big button: the next chapter, a new rival after a win, or a rematch
    const wasGuest = this.guest, wasTrial = this.trial, rematch = !won && !(this.trial && trialFor(s) === null && !owns(s, this.side)); this.guest = false; this.trial = false;
    const { next, primary, go, other, stay } = this.plan(s, { won, rematch, unlocked, foe: foe.id, wasGuest, wasTrial });
    const sheet = () => this.ui.result({ won, me: this.side, foe: foe.id, foeHp: foe.hp, before: r.before, after: r.after, streak: s.streak, best: s.best, tip, learned, question, eased: s.lossRun === 2 && rankOf(s.rating) > 0 && !this.duel, unlocked, gold, next, primary, exp, other: other ?? '', words: this.words() }, {
      again: go, other: () => stay?.(), menu: () => { this.audio.play('ui'); this.menu(); },
      answer: (ok) => { s.asked++; if (ok) { s.right++; s.rating += 10; } store(s); this.audio.play(ok ? 'right' : 'wrong'); return s.rating; },
      share: (b) => void this.share(b, won, foe.id),
    });
    if (at === null || !won) { sheet(); return; }
    // what came of it, as a last small scene; the winner gets a moment first
    const f = this.fight; setTimeout(() => {
      if (this.fight !== f || this.mode !== 'fight') return;
      this.mode = 'menu'; this.back = null; this.fight = new Fight(me, foe.id); this.fight.drain(); this.stage.attach(this.fight, this.golden, this.aura); this.snap(); this.audio.intensity(0.42);
      this.film = new Tale(this.ui, this.audio, this.stage, this.fight, at, { after: true, end: first && storyDone(s, me) ? STORIES[me].end : undefined, done: () => { this.film = null; this.ui.letterbox(false); this.audio.intensity(0.15); sheet(); } });
    }, 1700);
  }
  private plan(s: Save, o: { won: boolean; rematch: boolean; unlocked: FighterId | null; foe: FighterId; wasGuest: boolean; wasTrial: boolean }): { next: string; primary: string; go: () => void; other?: string; stay?: () => void } {
    const count = team(s).length, all = ROSTER.length - 1, joined = `Your team: ${count} of ${all}.`;
    // in a story the big button turns the page
    if (this.chapter !== null) {
      const me = this.side, n = this.chapter, total = STORIES[me].chapters.length, next = nextChapter(s, me), list = () => this.tale(me, () => this.who()), id = o.unlocked;
      if (!o.won) return { next: `${NAME[o.foe]} will be a little easier next time.`, primary: 'Try again', go: () => { this.rival = o.foe; void this.begin(false); }, other: 'Back to the story', stay: () => this.tale(me, () => this.who(), n) };
      const on = n + 1 < total && next === n + 1, theirs = id && HEROES.includes(id) ? { other: `${NAME[id]}’s story`, stay: () => { this.side = s.side = id; store(s); this.tale(id, () => this.who()); } } : {};
      return { next: id ? (count === all ? 'Everybody is on your team now. Q.E.D.' : joined) : '', primary: on ? 'Next chapter' : 'Back to the story', go: () => (on ? this.tell(next, list) : list()), ...theirs };
    }
    const home = () => { if (!owns(s, this.side)) this.side = s.side; }, next = o.wasTrial && !owns(s, this.side) ? `Beat ${NAME[this.side]} in a story to have them on your team.` : '';
    if (o.rematch) return { next, primary: 'Rematch', go: () => { this.trial = false; if (o.wasTrial) home(); this.guest = o.wasGuest; this.rival = o.foe === this.side ? this.nextRival() : o.foe; void this.begin(this.daily); } };
    // a challenge link or a daily experiment can come before the first choice
    if (!s.hero) return { next: 'Now choose who you want to start as.', primary: 'Choose', go: () => this.starter() };
    return { next, primary: 'Next match', go: () => { home(); this.rival = this.nextRival(); if (this.closed) this.menu(); else this.locate(); } };
  }
  private hurt: Record<Law, number> = { force: 0, field: 0, frame: 0 };
  private worst(): Law { return (['force', 'field', 'frame'] as const).reduce((a, b) => (this.hurt[b] > this.hurt[a] ? b : a)); }
  private async share(b: HTMLElement, won: boolean, foe: FighterId): Promise<void> {
    const s = this.save, url = `${location.origin}/?vs=${foe}`, text = won ? `I just out-argued ${NAME[foe]} as ${NAME[this.side]} in Proof by Combat${s.streak > 1 ? `, ${s.streak} in a row` : ''}. Your turn.` : `${NAME[foe]} refuted me in Proof by Combat. Think you know your physics?`;
    try { if (navigator.share && touch.matches) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); b.textContent = 'Copied'; } } catch (e) { if ((e as Error).name !== 'AbortError') b.textContent = 'Couldn’t copy'; }
  }

  /* ------------------------------------------------------------ loop */
  private snap(): void { const [a, b] = this.fight.fighters; this.prev = [a.x, a.y, b.x, b.y]; }
  private slow(k: number, t: number): void { this.slowK = k; this.slowT = t; }

  private endEntry(): void { this.entry?.finish(); this.entry = null; this.stage.entering = null; this.acc = 0; this.edge = {}; this.held.clear(); }
  private loop = (t: number): void => {
    requestAnimationFrame(this.loop);
    const ms = Math.max(0, t - this.last); this.last = t;
    const real = Math.min(ms / 1000, 0.05);
    if (this.paused) { this.cast.pulse(t); this.stage.render(this.fight, this.prev, 1, 0, ms); return; }
    if (this.entry) { const en = this.entry; en.tick(real); if (en.done) this.endEntry(); else { this.stage.entering = en.t; this.stage.render(this.fight, this.prev, 1, real, ms); this.ui.letterbox(true); return; } }
    if (this.film) { this.film.tick(real); if (this.film) { this.snap(); this.stage.render(this.fight, this.prev, 1, real, ms); this.ui.letterbox(true); return; } }
    // Two computers must keep the same time. Slow motion would start on each at another moment, and time lost in a hiccup is made up for
    // within a few frames: whoever stayed behind would make the other one wait next.
    const online = !!this.vs && this.mode === 'fight' && !this.vs.settled(this.fight); this.slowT -= real;
    const seen = this.tv && this.mode === 'fight' ? this.tv : null, want = online || seen ? 1 : this.study ? 0.13 : this.slowT > 0 ? this.slowK : this.focus ? 0.34 : 1; this.scale = online || seen ? 1 : this.scale + (want - this.scale) * Math.min(1, real * 22);
    this.cast.pulse(t); this.vs?.pulse(t); this.ui.lag(this.vs && this.mode === 'fight' ? this.vs.ping : 0);
    const dt = real * this.scale; if (seen) this.follow(seen, real); else this.acc += online ? Math.min(ms / 1000, 0.25) * this.vs!.pace : dt;
    let n = 0;
    const most = online ? 4 : 5; while (this.acc >= DT && n++ < most) { if (!this.advance()) { this.acc = Math.min(this.acc, online ? 0.25 : DT); break; } this.acc -= DT; }
    if (n >= most && !online) this.acc = 0;
    if (this.mode === 'fight') {
      this.ui.tick(this.fight); this.spirit.tick(this.fight, this.you); this.bossHud.tick(this.fight); this.guide(real); this.talk.tick(real, this.fight); if (this.gun > 0 && (this.gun -= real) <= 0 && this.fight.scene) { this.talk.shout(this.fight.scene.side, SURPRISE); this.audio.play('ult'); } this.offer(); if (this.fight.scene?.who !== 'hawking') this.slammed = false; else if (!this.slammed && this.fight.scene.t >= SLAM) { this.slammed = true; this.audio.play('boom'); this.audio.play('smash'); } this.mood();
      // slow motion to read the next button of a combo: solo only, and not on top of the first lesson
      this.study = this.combos.tick(this.fight, this.you, real, !this.shared && (this.coachStep < 0 || this.coachStep === 3)); this.waiting(real);
      if (this.fight.phase === 'over' && this.endT === 0 && (!this.vs || this.vs.settled(this.fight))) { this.endT = 1; this.ui.threat(null); this.ui.coach(null); this.finish(); }
    }
    this.stage.slip = this.vs?.slip ?? null; this.stage.render(this.fight, this.prev, Math.min(1, this.acc / DT), dt, ms);
    this.ui.letterbox(this.mode === 'fight' && this.fight.phase !== 'over' && (this.stage.director.letterbox || !!this.fight.scene));
  };

  /** One tick. False while a two-player match waits for the other computer. */
  private advance(): boolean {
    const f = this.fight;
    if (this.mode === 'menu') { this.snap(); for (const p of f.fighters) p.t += DT; return true; }
    if (this.vs && !this.vs.settled(f)) {
      if (!this.vs.frame(f, this.line)) { this.stalled ||= 1e-6; return false; }
      if (this.stalled) { this.stalled = 0; this.ui.coach(null); }
      return true;
    }
    const idle: Input = { move: 0, guard: false };
    if (this.tv) {
      if (this.behind) return false; this.snap(); if (f.phase === 'over') f.step(idle, idle); else if (!this.watchTick(this.tv)) { this.stalled ||= 1e-6; return false; } else if (this.stalled) { this.stalled = 0; this.ui.coach(null); }
    } else {
      const a = this.input(), b = this.vs ? idle : this.bot.think(f), tell = !this.vs && f.phase !== 'over'; this.snap(); f.step(a, b); if (tell) { this.cast.press(a, b); if (f.tick % 300 === 0) this.cast.sum(f.tick, checksum(f)); }
    }
    for (const e of f.drain()) this.relay(e);
    return true;
  }
  /** let everybody who shows or plays something know */
  private relay(e: GameEvent): void { const f = this.fight; this.stage.onEvent(e, f); this.react(e); this.spirit.on(e, this.you, this.shared); this.combos.on(e, this.you, !this.shared); this.bossHud.on(e, f); this.talk.on(e, f); }
  private line = { read: () => this.input(), show: (e: GameEvent) => this.relay(e), snap: () => this.snap() };

  /** Teaching slow-motion and answer hints fade out as the player ranks up. */
  private get hints(): boolean { return rankOf(this.save.rating) < 2; }

  private react(e: GameEvent): void {
    const f = this.fight, A = this.audio, ui = this.ui, h = this.shared ? { ...this.save.habits } : this.save.habits, me = this.you;
    switch (e.type) {
      case 'round': A.theme(this.home); A.room(ROOM[this.home]); this.snap(); if (!this.shared) this.mark(); this.focus = false; ui.threat(null); ui.clash(false); ui.announce(f.fighters.every((p) => p.wins === 1) ? 'Final proof' : `Round ${e.n}`, e.n === 1 && this.daily ? experimentFor().name : '', 1500); A.play('round'); break;
      case 'fight': ui.announce('Prove it!', '', 800); A.play('counter');
        if (!this.shared && this.bot.expected() && !this.readSaid) { this.readSaid = true; ui.caption(`${NAME[f.fighters[1].id]} has read your work`, `Expecting ${LAW_LABEL[this.bot.expected()!]}`, LAW_COLOR[this.bot.expected()!], 1); } break;
      case 'cast': {
        const p = f.fighters[e.side], L = LAWS[`${p.id}.${e.law}`]; A.play(e.law, p.x); A.inhale(p.id, p.x);
        if (L.chant) { ui.verse(L.key, e.side); A.chant(L.chant.say, p.id); }
        if (!e.countering) ui.caption(L.shout, L.move, LAW_COLOR[e.law], e.side);
        if (e.side === me) h[e.law]++;
        // slowed time and answer hints would favour one of two human players, so they are for solo only
        else if (!e.countering) { const hint = this.hints && !this.shared; ui.threat({ side: e.side, law: e.law, hint }); this.focus = hint && !this.stage.reduced; }
        break;
      }
      case 'release': if (e.side !== me) this.focus = false; { const v = VOICE[`${f.fighters[e.side].id}.${e.law}`]; if (v) A.play(v, f.fighters[e.side].x); } break;
      case 'specialcast': { const p = f.fighters[e.side], L = LAWS[`${p.id}.special`]; if (f.scene || PRELUDE[p.id]) { this.focus = false; ui.threat(null); break; } ui.caption(L.shout, L.move, LAW_COLOR.special, e.side); if (!this.stage.reduced) ui.cutin(p.id, e.side); this.focus = false; ui.threat(null); A.play('ult'); break; }
      case 'assist': { const p = f.fighters[e.side]; ui.caption(`${NAME[e.who]} joins in!`, LAWS[`${e.who}.special`].move, LAW_COLOR.special, e.side); if (!this.stage.reduced) ui.cutin(e.who, e.side); this.focus = false; ui.threat(null); A.play('ult', p.x); A.inhale(e.who, p.x); break; }
      case 'scene': { const who = e.who ?? f.fighters[e.side].id, L = LAWS[`${who}.special`]; this.slowT = 0; this.scale = 1; this.gun = 0; if (f.scene ? f.scene.t < 0 : PRELUDE[who]) { ui.film(who, true); A.play('round'); this.gun = 0.75; break; } ui.film(who); A.play('scene'); if (L.chant) A.chant(L.chant.say, who, 1.1); break; }
      case 'sceneGo': this.talk.hush(); ui.film(e.who); A.play('scene'); break;
      case 'sceneEnd': ui.film(null); break;
      case 'heal': break;
      case 'ultcast': { const L = LAWS[`${f.fighters[e.side].id}.ult`]; if (L.chant) { ui.verse(L.key, e.side); A.chant(L.chant.say, f.fighters[e.side].id); } ui.caption(L.shout, L.move, LAW_COLOR.ult, e.side); if (!this.stage.reduced) ui.cutin(f.fighters[e.side].id, e.side); A.play('ult'); break; }
      case 'ultfire': A.play(VOICE[`${f.fighters[e.side].id}.ult`] ?? 'field', f.fighters[e.side].x); break;
      case 'counter': ui.caption('Counter-proof!', LAWS[`${f.fighters[e.side].id}.${e.law}`].move, LAW_COLOR[e.law], e.side); A.play('counter'); this.slow(0.24, 0.68); this.focus = false; ui.threat(null);
        if (e.side === me) { this.tally.counters++; const k: LawKey = `${f.fighters[me].id}.${e.law}`; this.landed[k] = (this.landed[k] ?? 0) + 1; if (this.coachStep >= 0) { this.coachStep = 9; this.coachHold = 3; } } break;
      case 'hit': if (e.key === 'strike') A.strike(f.fighters[e.by].id, e.heavy, e.x); else A.play(/\.(ult|special)$/.test(e.key) ? 'boom' : e.heavy ? 'heavy' : 'hit', e.x);
        if (e.side !== me && e.key !== 'strike') this.landed[e.key] = (this.landed[e.key] ?? 0) + 1;
        if (e.side !== me && e.key === 'strike') this.strikes++;
        if (e.side === me) { const l = e.key.split('.')[1] as Law; if (l in this.hurt) this.hurt[l] += e.dmg; if (!this.tv) navigator.vibrate?.(e.heavy ? 40 : 12); }
        if (/\.(ult|special)$/.test(e.key) && !e.ko) this.slow(0.3, 0.75); else if (e.heavy && !e.ko) this.slow(0.4, 0.16); break;
      case 'block': A.play('block', e.x); break;
      case 'parry': A.play('parry', e.x); ui.caption('Third law!', 'Action and reaction', LAW_COLOR.ult, e.side); this.slow(0.35, 0.3); if (e.side === me) this.tally.parries++; break;
      case 'freeze': A.play('freeze'); break;
      case 'wall': A.play('heavy', e.x); break;
      case 'impact': if (BIG.has(e.kind)) A.play('boom', e.x); A.play(LANDS[e.kind] ?? 'heavy', e.x); break;
      case 'pulse': A.play(e.ok ? 'zap' : 'nope'); if (e.side === me && !e.ok) ui.caption('Off the beat', 'Tap strike as the ring closes', LAW_COLOR.frame, me); break;
      case 'topple': A.play('heavy'); if (e.side === me && this.hints) ui.caption('Off balance', 'Stand still to recover', LAW_COLOR.frame, me); break;
      case 'swap': A.play('whoosh'); break;
      case 'absorb': A.play('chime'); break;
      case 'whoosh': { const p = f.fighters[e.side]; A.swing(p.id, p.state === 'strike' ? p.combo : 1, p.x); break; }
      case 'reborn': this.slow(0.25, 1.1); break;
      case 'wake': case 'grab': this.slowT = 0; this.focus = false; ui.threat(null); break;
      case 'link': { const p = f.fighters[e.side]; A.swing(p.id, 1, p.x); A.play(e.law, p.x); break; }
      case 'jump': A.play('jump', f.fighters[e.side].x); if (e.side === me) h.jump++; break;
      case 'nope': if (e.side === me) { A.play('nope'); if (e.why === 'mute') ui.caption('Māyā', 'No laws yet: strike or guard', LAW_COLOR.frame, me); } break;
      case 'clash': this.focus = false; ui.threat(null); ui.clash(true); A.play('clash'); break;
      case 'clashEnd': ui.clash(false); A.play('boom'); break;
      case 'ko': this.focus = false; ui.threat(null); ui.clash(false); this.slow(0.2, 1.25); A.play('ko'); if (e.loser !== me && e.perfect) this.tally.perfect = true;
        ui.announce(e.time ? 'Time' : 'Q.E.D.', e.perfect ? 'Flawless proof' : e.time ? `${NAME[f.other(f.fighters[e.loser]).id]} had more health` : `${NAME[f.other(f.fighters[e.loser]).id]} takes the round`, 2100); break;
      case 'home': {
        const T = HELPS[f.home.place!], down = HELP[f.home.place!].kind === 'down', c = down ? LAW_COLOR.force : LAW_COLOR.frame;
        // told in full the first two times, then the mark on the floor is enough
        if ((e.what === 'warn' || e.what === 'open') && this.told++ < 2) ui.caption(T.sub, T.call, c, null, true);
        if (e.what === 'warn') A.play('tick', e.x); else if (e.what === 'open') A.play('chime', e.x); else if (e.what === 'land') A.play(({ newton: 'hit', galileo: 'clang', tesla: 'zap', archimedes: 'ray', raman: 'splash', hawking: 'smash' } as Partial<Record<FighterId, Sound>>)[f.home.place!] ?? 'heavy', e.x); else if (e.what === 'take') A.play('right', e.x);
        break;
      }
      default: break;
    }
    if (f.threat(f.fighters[this.foe]) === null) { this.focus = false; ui.threat(null); }
  }

  /** The rival's personality shows in a line now and then: at the start, when the match leans to one side, and near the end. Solo only. */
  private moods = new Set<string>(); private talk: Talk; private told = 0; /** seconds until the line before a film */ private gun = 0;
  private mood(): void {
    const f = this.fight, [me, op] = f.fighters; if (this.shared || f.phase !== 'fight' || f.scene || f.clash || this.coachStep >= 0) return;
    const say = (k: 'open' | 'ahead' | 'behind' | 'last') => { if (this.moods.has(k)) return; this.moods.add(k); this.ui.mood(op.id, NATURE[op.id][k]); this.talk.hold(3.6); };
    if (f.round === 1 && f.time < 54.5) say('open'); const gap = op.hp - me.hp;
    if (op.wins + me.wins === 2 && f.time < 56 || op.wins < me.wins && op.hp < 30) say('last'); else if (gap > 32) say('ahead'); else if (gap < -32) say('behind');
  }

  /** The special is there for the first time in this match: say so, with the button. It is used once, so nobody should have to find it. */
  private offer(): void {
    const f = this.fight; if (this.offered === f || this.tv || f.phase !== 'fight' || f.scene || f.clash) return; const me = f.fighters[this.you]; if (me.special) { this.offered = f; return; } if (!f.canSpecial(me)) return;
    this.offered = f; this.ui.caption('Special ready!', touch.matches ? 'Tap Special' : `Press ${keyName(this.save.keys.special[0])}`, LAW_COLOR.special, this.you); this.audio.play('right');
  }
  private offered: Fight | null = null; private slammed = false;

  /** First-match coaching: one instruction at a time, cleared by doing it. */
  private guide(real: number): void {
    const s = this.coachStep, f = this.fight, ui = this.ui; if (s < 0) return;
    if (f.phase !== 'fight' || f.clash || f.boss.grip || f.boss.wake || f.fighters.some((p) => p.state === 'reach' || p.state === 'giant' || p.state === 'flex')) { ui.coach(null); return; }
    const t = touch.matches, [me, op] = f.fighters, key = (a: Action) => `<kbd>${keyName(this.save.keys[a][0])}</kbd>`, k = (a: Action, b: string) => (t ? `<b>${b}</b>` : key(a)), th = f.threat(op);
    if (s === 9) { this.coachHold -= real; ui.coach('Counter-proof! The right answer is free, faster and hits harder.'); if (this.coachHold <= 0) { this.coachStep = -1; ui.coach(null); } return; }
    if (th && op.state === 'cast') { const a = answerTo(th); ui.coach(`${NAME[op.id]} is using ${LAW_LABEL[th]}. Answer with <span class="g ${a}"></span> ${k(a, LAW_LABEL[a])}`); return; }
    if (s === 0) { ui.coach(`Close the distance with ${t ? '<b>the ball</b>' : `${key('left')} ${key('right')}`}`); if (Math.abs(me.x - op.x) < 1.9) this.coachStep = 1; }
    else if (s === 1) { ui.coach(`Strike with ${k('strike', 'Strike')}, three times for a combo`); if (this.strikes >= 3) this.coachStep = 2; }
    else if (s === 2) { ui.coach(`Now attack with a law: ${k('force', LAWS[`${me.id}.force`].short)} is ${LAWS[`${me.id}.force`].move.toLowerCase()}`); if (Object.keys(this.landed).length || me.state === 'cast') this.coachStep = 3; }
    else ui.coach(null);
  }
}
