import { Boss } from './boss';
import { Home } from './home';
import { done, LINK, open, type Btn, type Combo, OWN_DO } from './combos';
import { Spirit, SPIRIT } from './spirit';
import { BEATS, NO_MODS, type Entity, type EntityKind, type Fighter, type FighterId, type GameEvent, type Input, type Law, type LawKey, type Mods, type Phase, type Side, type State } from './types';
import { PATIENCE, INTRO, PRELUDE, PRELUDE_DMG, PRELUDE_GUARDED, ASSIST, BURSTS, FRACTION, HORIZON, PAGES, SERIES, TAXICAB, BEES, OM, PENUMBRA, SCENE_TIME, SINE_SPAN, SPECIAL_DMG, SPECIAL_FREEZE, SPECIAL_HP, SPECIAL_REACH, SPECIAL_SPEED, SPECIAL_WINDUP, UMBRA, SEARCH, VERBOX, WHEEL_DRAG, WHEEL_V, COUNTER_POWER, COUNTER_WINDUP, DT, G, LEVER_REACH, MOVES, NODE_GAP, PARRY_WINDOW, PENDULUM_T, PULSES, ROUND_TIME, SPEED, STRIKES, ULT_CINEMATIC, ULT_DMG, ULT_WINDUP, MAX_SEP, WALL, BOSS, FORM, GIANT, GRIP, RAVAN } from './tuning';
import { cos, sin, sq } from './trig';

type Action = 'jump' | 'strike' | Law | 'ult' | 'special' | 'assist';
/** the last button pressed, kept for a moment; in a combo also those after it, so that fast fingers lose nothing */
interface Buffer { action: Action | null; ttl: number; next: Action[] }
export interface Clash { law: Law | 'ult'; t: number; /** -1 side 1 winning … +1 side 0 winning */ bal: number }

export interface Carry { wins: number; ult: number; energy: number; special: boolean; called: boolean }
/** a teammate on their way to the rival */
export interface Aid { who: FighterId; x: number; face: 1 | -1; t: number }
export interface Checkpoint { round: number; spirit: [number, number]; who: [Carry, Carry] }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** a copy of plain data: numbers, strings, lists and simple objects, which is all a fight is made of */
const copy = <T>(v: T): T => { if (v === null || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map(copy) as T; const o: Record<string, unknown> = {}; for (const k in v) o[k] = copy(v[k]); return o as T; };
/** a whole fight at one moment. Two-player matches go back to one of these when the other player did something unexpected. */
export type Snapshot = Pick<Fight, 'phase' | 'phaseT' | 'round' | 'time' | 'hitstop' | 'tick' | 'winner' | 'fighters' | 'entities' | 'events' | 'clash' | 'scene' | 'aids'> & { nextId: number; buf: [Buffer, Buffer]; spirit: object; boss: object; home: object };
const NEUTRAL: ReadonlySet<State> = new Set(['idle', 'move', 'guard']);
/** the final boss cannot take hold of someone in these states */
const UNHELD: ReadonlySet<State> = new Set(['down', 'getup', 'dead', 'ultcast', 'spcast', 'spdash']);

const inChain = (a: Action): boolean => a === 'strike' || a === 'force' || a === 'field' || a === 'frame';

/**
 * Deterministic fixed-step fight. Knows nothing about rendering, audio or the DOM:
 * feed it two Inputs per tick, then read `fighters`, `entities` and drain `events`.
 */
export class Fight {
  fighters: [Fighter, Fighter];
  entities: Entity[] = [];
  events: GameEvent[] = [];
  readonly spirit = new Spirit();
  phase: Phase = 'intro';
  phaseT = 0;
  round = 1;
  time = ROUND_TIME;
  hitstop = 0;
  clash: Clash | null = null;
  /** pride, seals and second life of the final boss; only used when `mods.boss` is on */
  readonly boss = new Boss();
  say(e: GameEvent): void { this.events.push(e); }
  /** what this place does for whoever lives here */
  readonly home: Home;
  /** something from the arena hits a fighter. It does no more than it says: no launch, and it cannot be parried */
  struck(d: Fighter, dmg: number, from: number): void { this.hit(d, this.other(d), dmg, { kb: 3, key: 'strike', heavy: false, noParry: true, from }); }
  /** the running cutscene: whose special it is, and how far along */
  scene: { side: Side; t: number; /** whose film it is: the fighter's own or their teammate's */ who: FighterId; mate: boolean; /** the rival had the guard up when it began */ soft?: boolean } | null = null;
  /** teammates who have been called and are running in */
  aids: [Aid | null, Aid | null] = [null, null];
  tick = 0;
  winner: Side | null = null;
  private buf: [Buffer, Buffer] = [{ action: null, ttl: 0, next: [] }, { action: null, ttl: 0, next: [] }];
  private nextId = 1;

  constructor(a: FighterId, b: FighterId, readonly mods: Mods = NO_MODS, mates: readonly [FighterId | null, FighterId | null] = [null, null]) {
    this.home = new Home(mods.home ?? null, !!mods.shared);
    this.fighters = [spawn(a, 0), spawn(b, 1)]; this.fighters.forEach((f, i) => { f.mate = mates[i]; });
    this.events.push({ type: 'round', n: 1 });
  }

  /** Everything that outlives a round, taken as the round begins. Solo matches are continued from here. */
  checkpoint(): Checkpoint {
    return { round: this.round, spirit: [...this.spirit.full], who: this.fighters.map((f) => ({ wins: f.wins, ult: f.ult, energy: f.energy, special: f.special, called: f.called })) as Checkpoint['who'] };
  }
  /** Carry on from a checkpoint. Only for a fight that has not started. */
  restore(c: Checkpoint): void {
    this.round = c.round; this.fighters.forEach((f, i) => Object.assign(f, c.who[i])); this.spirit.full[0] = c.spirit[0]; this.spirit.full[1] = c.spirit[1];
    this.events = [{ type: 'round', n: c.round }];
  }

  /** Everything a later tick depends on. A new field of this class belongs here too; a test compares the two. */
  save(): Snapshot {
    const { phase, phaseT, round, time, hitstop, tick, winner, fighters, entities, events, clash, scene, aids, nextId, buf, spirit, boss, home } = this;
    return copy({ phase, phaseT, round, time, hitstop, tick, winner, fighters, entities, events, clash, scene, aids, nextId, buf, spirit, boss, home });
  }
  /** Go back to a saved moment. The fighters stay the same objects, because the picture holds on to them. */
  load(s: Snapshot): void {
    const { fighters, spirit, boss, home, ...rest } = copy(s); Object.assign(this, rest); this.fighters.forEach((f, i) => Object.assign(f, fighters[i])); Object.assign(this.spirit, spirit); Object.assign(this.boss, boss); Object.assign(this.home, home);
  }

  other(f: Fighter): Fighter { return this.fighters[f.side === 0 ? 1 : 0]; }

  /** The law a fighter is currently attacking with, if it can still be answered. */
  threat(f: Fighter): Law | null {
    if (f.countered) return null;
    if ((f.state === 'cast' || f.state === 'rush') && f.law) return f.law;
    for (const e of this.entities) if (e.owner === f.side && !e.spent && e.law) return e.law;
    return null;
  }

  canAct(f: Fighter): boolean {
    return NEUTRAL.has(f.state) || f.state === 'air' || ((f.state === 'strike' || f.state === 'link') && f.struck);
  }

  /** once per match, and only for a fighter who is losing */
  canSpecial(f: Fighter): boolean { return !f.special && f.hp <= SPECIAL_HP; }
  /** a teammate comes once per match, whatever the health */
  canCall(f: Fighter): boolean { return f.mate !== null && !f.called; }

  step(a: Input, b: Input): void {
    this.tick++;
    const inputs = [a, b];
    for (let i = 0; i < 2; i++) {
      const p = inputs[i], q = this.buf[i];
      const act: Action | null = p.special ? 'special' : p.assist ? 'assist' : p.ult ? 'ult' : p.law ? p.law : p.strike ? 'strike' : p.jump ? 'jump' : null;
      const waits = q.next.at(-1) ?? q.action;
      if (act && waits && this.fighters[i].chain.length && inChain(act) && inChain(waits) && (act !== 'strike' || waits !== 'strike')) { if (q.next.length < 3) q.next.push(act); }
      else if (act === 'strike' && (q.action === 'special' || q.action === 'assist')) continue; // hammering the button does not push it out
      else if (act) { q.action = act; q.ttl = (act === 'special' && this.canSpecial(this.fighters[i])) || (act === 'assist' && this.canCall(this.fighters[i])) ? PATIENCE : 0.18; q.next.length = 0; }
    }
    if (this.hitstop > 0) { this.hitstop -= DT; return; }
    this.phaseT += DT;
    for (const q of this.buf) { q.ttl -= DT; if (q.ttl <= 0) q.action = null; if (!q.action && q.next.length) { q.action = q.next.shift()!; q.ttl = 0.25; } }

    if (this.phase === 'intro') {
      const talk = this.mods.talk && this.round === 1; if (talk && this.phaseT > 0.4 && this.phaseT < INTRO.talk - 0.5 && this.buf.some((q) => q.action === 'strike')) this.phaseT = INTRO.talk - 0.5;
      if (this.phaseT > (talk ? INTRO.talk : INTRO.round)) { this.phase = 'fight'; this.phaseT = 0; this.events.push({ type: 'fight' }); }
      this.buf[0].action = this.buf[1].action = null;
      for (const f of this.fighters) f.t += DT;
      return;
    }
    if (this.phase === 'over') { for (const f of this.fighters) f.t += DT; return; }
    if (this.phase === 'ko') {
      for (const f of this.fighters) this.physics(f, DT);
      for (const f of this.fighters) {
        f.t += DT;
        if (f.state === 'win' || f.state === 'dead') f.vx *= 0.9;
      }
      this.stepEntities(true);
      if (this.phaseT > 2.6) this.nextRound();
      return;
    }

    if (this.clash) { this.stepClash(inputs); return; }
    if (this.scene) { this.stepScene(); return; }
    if (this.boss.wake) { this.stepWake(); return; }
    if (this.boss.grip) { this.stepGrip(a); return; }

    this.time -= DT; this.spirit.tick(this, DT);
    // whoever moves first in a tick wins the ties, so the two sides take turns
    const lead = this.tick & 1;
    this.stepFighter(this.fighters[lead], inputs[lead]); this.stepFighter(this.fighters[1 - lead], inputs[1 - lead]);
    this.separate();
    this.stepAids();
    if (!this.scene) this.stepEntities(false);
    if (!this.scene && !this.clash) this.home.step(this);

    if (this.phase === 'fight' && this.time <= 0) {
      const [p, q] = this.fighters;
      const lose: Side = p.hp === q.hp ? (p.ult >= q.ult ? 1 : 0) : p.hp < q.hp ? 0 : 1;
      this.time = 0;
      this.endRound(lose, true);
    }
  }

  drain(): GameEvent[] { const e = this.events; this.events = []; return e; }

  /* ------------------------------------------------------------ fighters */

  private set(f: Fighter, s: State, dur = 0): void { f.state = s; f.t = 0; f.dur = dur; if (s !== 'cast' && s !== 'rush') f.countered = false; }

  private stepFighter(f: Fighter, inp: Input): void {
    const o = this.other(f);
    if (f.flip > 0) { f.flip -= DT; inp = { ...inp, move: -inp.move }; }
    if (f.numb > 0) { f.numb -= DT; if (inp.guard) inp = { ...inp, guard: false }; }
    if (f.root > 0) { f.root -= DT; if (inp.move) inp = { ...inp, move: 0 }; }
    if (f.mute > 0) f.mute -= DT;
    if (f.less > 0) f.less -= DT;
    if (f.link > 0) { f.link -= DT; if (f.link <= 0) f.chain = []; }
    if (f.shield > 0) { f.shield -= DT; f.invuln = Math.max(f.invuln, 0.05); }
    if (f.loopT > 0) { f.loopT -= DT; if (f.loopT <= 0) this.closeLoop(f); }
    f.still = (f.state === 'idle' || f.state === 'guard' || f.state === 'cast') && f.y <= 0 ? Math.min(2, f.still + DT) : 0;
    f.invuln = Math.max(0, f.invuln - DT);
    f.dilate = Math.max(0, f.dilate - DT);
    f.recent = Math.max(0, f.recent - 3 * DT);
    const dt = f.dilate > 0 ? DT * 0.38 : DT;
    f.t += dt;

    const desperate = f.hp < 25 ? 1.5 : 1;
    f.energy = Math.min(100, f.energy + 7.5 * dt * this.mods.energy * desperate * this.spirit.flow(f) * (this.mods.boss && f.side === 1 ? BOSS.energy : 1));

    const neutral = NEUTRAL.has(f.state);
    if (neutral) { f.face = o.x >= f.x ? 1 : -1; f.juggled = 0; }

    if (f.tip > 0) {
      f.tip -= DT;
      // a body whose centre of mass is past its feet only falls if it moves: stand still to recover
      if (neutral && !inp.guard && (inp.move !== 0 || this.buf[f.side].action)) {
        f.tip = 0; this.buf[f.side].action = null; this.events.push({ type: 'topple', side: f.side });
        this.damage(f, o, 4, 'archimedes.frame', false);
        if (this.phase === 'fight') { f.law = null; f.vx = f.face * 3; f.vy = 3.2; f.y = 0.02; this.set(f, 'down', 0.85); }
        this.physics(f, dt); return;
      }
    }
    if (this.buf[f.side].action === 'ult' && this.spirit.breakFree(this, f)) this.shockwave(f, o);
    if (this.mods.boss && f.side === 1 && this.boss.wants(this, f)) { this.buf[1].action = null; f.vx = 0; this.set(f, 'flex', BOSS.flex); f.emote = this.boss.shown++; this.events.push({ type: 'flex', side: 1, n: f.emote }); }
    if (f.id === 'ravan') this.trueForm(f, o);
    if (this.boss.wake) return;
    if (this.mods.boss && f.side === 1) this.bossMoves(f, inp);
    if (this.canAct(f)) this.tryAction(f, o, inp);

    switch (f.state) {
      case 'idle': case 'move': case 'guard': {
        if (inp.guard) {
          if (f.state !== 'guard') { this.set(f, 'guard'); f.guardT = 0; } else f.guardT += dt;
          f.vx *= 0.75;
        } else {
          f.vx = inp.move * SPEED[f.id] * (f.shield > 0 ? VERBOX.speed : 1) * (inp.move * f.face < 0 ? 0.82 : 1);
          const s: State = inp.move ? 'move' : 'idle';
          if (f.state !== s) this.set(f, s);
        }
        break;
      }
      case 'air': f.vx = f.vx * 0.9 + inp.move * SPEED[f.id] * 0.1; break;
      case 'airstrike':
        if (!f.struck && f.t > 0.08 && Math.abs(o.x - f.x) < 1.5 && Math.abs(o.y - f.y) < 1.7) {
          f.struck = true; this.hit(o, f, 7, { kb: 4, key: 'strike', heavy: false });
        }
        break;
      case 'strike': {
        const s = STRIKES[f.id][f.combo];
        f.vx *= 0.8;
        if (!f.struck && f.t >= s.hit) {
          const d = (o.x - f.x) * f.face;
          if (d > -0.4 && d < s.reach && Math.abs(o.y - f.y) < 1.5) {
            f.struck = true;
            this.linked(f, this.hit(o, f, s.dmg, { kb: s.kb, key: 'strike', heavy: f.combo === 2, launch: f.combo === 2 ? 3.5 : 0 }) === 'hit');
          } else if (f.t > s.hit + 0.06) { f.struck = true; this.linked(f, false); }
        }
        if (f.state === 'strike' && f.t >= s.end) { this.set(f, 'idle'); f.combo = 0; }
        break;
      }
      case 'link': {
        const last = done(f.chain, f.id); f.vx *= 0.8;
        if (!f.struck && f.t >= (last ? LINK.last : LINK.hit)) {
          const d = (o.x - f.x) * f.face; f.struck = true;
          if (d < -0.4 || d > LINK.reach || Math.abs(o.y - f.y) > 1.5) this.linked(f, false);
          else if (last) this.finishCombo(f, o, last);
          else this.linked(f, this.hit(o, f, LINK.dmg, { kb: 0.8, key: 'strike', heavy: false, stun: LINK.stun }) === 'hit');
        }
        if (f.state === 'link' && f.t >= (last ? LINK.lastEnd : LINK.end)) this.set(f, 'idle');
        break;
      }
      case 'cast': {
        f.vx *= 0.8;
        if (f.t >= f.dur) this.release(f, o);
        break;
      }
      case 'rush': {
        // F = ma: constant acceleration, so a longer run-up hits harder
        f.vx += f.face * 62 * dt;
        f.vx = clamp(f.vx, -26, 26);
        const d = (o.x - f.x) * f.face;
        if (Math.abs(d) < 1.05 && Math.abs(o.y - f.y) < 1.5) {
          const v = Math.abs(f.vx);
          const key: LawKey = `${f.id}.force`;
          f.vx *= 0.12;
          this.set(f, 'recover', 0.34); f.law = null;
          this.hit(o, f, (MOVES[f.id].force.dmg + v * 0.42) * f.power, { kb: 6 + v * 0.42, key, heavy: true, launch: 4.5 });
        } else if (d < -1.4 || f.t > 0.85 || Math.abs(f.x) >= WALL - 0.02) { f.law = null; this.set(f, 'recover', 0.55); }
        break;
      }
      case 'ultcast': f.vx *= 0.8; if (f.t >= ULT_WINDUP) this.releaseUlt(f, o); break;
      case 'spcast': f.vx *= 0.8; if (f.t >= f.dur) { this.set(f, 'spdash'); f.face = o.x >= f.x ? 1 : -1; f.vx = f.face * SPECIAL_SPEED; } break;
      case 'spdash': {
        f.vx = f.face * SPECIAL_SPEED;
        const d = (o.x - f.x) * f.face;
        if (o.invuln <= 0 && d > -0.4 && d < 1.1 && Math.abs(o.y - f.y) < 1.5) this.landSpecial(f, o);
        else if (f.t > SPECIAL_REACH || d < -1.4 || Math.abs(f.x) >= WALL - 0.02) { f.vx *= 0.3; this.set(f, 'recover', 0.9); }
        break;
      }
      // he wants to be seen: while the player is on the ground the performance goes on
      case 'flex': if (o.state === 'down' || o.state === 'getup') f.dur += dt; f.vx *= 0.86; if (f.t >= f.dur) this.set(f, 'idle'); break;
      case 'call': f.vx *= 0.8; if (f.t >= f.dur) this.set(f, 'idle'); break;
      case 'reach': {
        if (f.t < GRIP.windup) { f.vx *= 0.8; f.face = o.x >= f.x ? 1 : -1; break; }
        f.vx = f.face * GRIP.speed; const d = (o.x - f.x) * f.face;
        if (d > -0.5 && d < GRIP.near && o.y < 0.7 && o.invuln <= 0 && !UNHELD.has(o.state)) { this.seize(f, o); return; }
        if (f.t > GRIP.windup + GRIP.lunge || d < -0.6 || Math.abs(f.x) >= WALL - 0.02) { f.vx *= 0.2; this.set(f, 'recover', 1); }
        break;
      }
      case 'giant':
        f.vx *= 0.8;
        if (f.combo < GIANT.stomps.length && f.t >= GIANT.stomps[f.combo]) { f.combo++; this.add('quake', { owner: f.side, x: f.x, life: GIANT.reach / GIANT.speed, amp: 0 }); this.events.push({ type: 'impact', kind: 'quake', x: f.x, owner: f.side }); }
        if (f.t >= GIANT.end) { f.combo = 0; this.set(f, 'recover', GIANT.open); }
        break;
      case 'recover': f.vx *= 0.86; if (f.t >= f.dur) this.set(f, 'idle'); break;
      case 'hit': case 'stagger': f.vx *= 0.9; if (f.t >= f.dur && f.y <= 0) this.set(f, 'idle'); break;
      case 'frozen': // N1: no net force, no change in velocity – so no friction here
        if (f.t >= f.dur) this.set(f, 'idle');
        break;
      case 'down':
        if (f.y <= 0) f.vx *= 0.88;
        if (f.t >= f.dur && f.y <= 0) { this.set(f, 'getup', 0.42); f.invuln = 0.75; }
        break;
      case 'getup': f.vx = 0; if (f.t >= f.dur) this.set(f, 'idle'); break;
      default: break;
    }
    this.physics(f, dt);
  }

  /* ------------------------------------------------------------ Ravan */

  /** at half health the man becomes Dashanan. For the boss it is a scene; between players it only looks different. */
  private trueForm(f: Fighter, o: Fighter): void {
    if (f.form > 0) { f.form += DT; return; }
    if (f.hp > FORM.at || f.hp <= 0) return;
    if (!this.mods.boss || f.side !== 1) { f.form = DT; this.events.push({ type: 'form', side: f.side }); return; }
    // the boss gives what the player has started a moment to end, and clears the rest of the floor
    this.boss.late += DT; if (!NEUTRAL.has(f.state) || f.y > 0 || o.state === 'ultcast' || o.state === 'spcast' || o.state === 'spdash') return;
    if (this.boss.late < FORM.wait && (this.entities.some((e) => e.owner === o.side) || !(NEUTRAL.has(o.state) || o.state === 'recover' || o.state === 'down' || o.state === 'getup'))) return;
    this.entities = this.entities.filter((e) => e.kind === 'verbox'); if (o.state === 'cast' || o.state === 'strike' || o.state === 'link') { o.law = null; this.set(o, 'recover', 0.2); }
    const again = this.boss.woke++ > 0; this.boss.wake = { t: 0, dur: again ? FORM.again : FORM.scene }; f.vx = 0; f.law = null; f.form = DT; this.set(f, 'wake'); this.buf[0].action = this.buf[1].action = null;
    this.events.push({ type: 'wake', side: 1, again });
  }
  private stepWake(): void {
    const w = this.boss.wake!, f = this.fighters[1], o = this.fighters[0]; w.t += DT; f.t += DT; o.t += DT; o.vx *= 0.8; if (o.y > 0) this.physics(o, DT);
    // the limbs come out in the same order however long the scene is
    f.form = Math.max(DT, (w.t / w.dur) * FORM.scene); this.buf[0].action = this.buf[1].action = null;
    if (w.t < w.dur) return;
    this.boss.wake = null; this.set(f, 'idle'); f.invuln = 0.5; f.energy = 100; this.events.push({ type: 'wakeEnd', side: 1 });
    if (Math.abs(o.x - f.x) < 4 && o.state !== 'down' && o.state !== 'getup') { o.vx = (Math.sign(o.x - f.x) || f.face) * FORM.push; o.law = null; this.set(o, 'hit', 0.4); }
  }

  /** the two moves only the boss has */
  private bossMoves(f: Fighter, inp: Input): void {
    const b = this.boss; b.grabT -= DT; if (f.form > 0) b.giantT -= DT;
    if ((!inp.grab && !inp.giant) || !NEUTRAL.has(f.state) || f.y > 0) return;
    if (inp.grab && b.grabT <= 0) { b.grabT = GRIP.every; this.set(f, 'reach'); f.castId++; this.events.push({ type: 'reach', side: f.side }); }
    else if (inp.giant && b.giantT <= 0 && f.form > 0) { b.giantT = GIANT.every; this.set(f, 'giant'); f.combo = 0; f.castId++; this.events.push({ type: 'giant', side: f.side }); }
  }
  private seize(f: Fighter, o: Fighter): void {
    const k = f.form > 0 ? 1 : 0; this.boss.grip = { t: 0, keys: this.boss.pattern(this, GRIP.keys[k]), n: 0, limit: GRIP.time[k] };
    this.entities = []; f.vx = o.vx = o.vy = 0; o.law = null; o.chain = []; o.link = 0; o.dilate = o.tip = o.driftT = o.loopT = 0; o.face = f.face === 1 ? -1 : 1;
    this.set(f, 'grab'); this.set(o, 'held'); this.buf[0].action = this.buf[1].action = null; this.events.push({ type: 'grab', side: f.side });
  }
  /** held by the neck: only the right buttons in the right order open his hand */
  private stepGrip(inp: Input): void {
    const g = this.boss.grip!, f = this.fighters[1], o = this.fighters[0]; g.t += DT; f.t += DT; o.t += DT; this.buf[0].action = this.buf[1].action = null;
    const up = Math.min(1, g.t / 0.35), to = clamp(f.x + f.face * 0.72, -WALL, WALL); o.x += (to - o.x) * 0.25; o.y = GRIP.lift * up * up * (3 - 2 * up);
    const keys: Btn[] = []; if (inp.law) keys.push(inp.law); if (inp.strike) keys.push('strike'); if (keys.length > 1 && keys[1] === g.keys[g.n]) keys.reverse();
    for (const k of keys) {
      if (g.n >= g.keys.length) break;
      const ok = k === g.keys[g.n]; if (ok) g.n++; else { g.n = Math.max(0, g.n - 1); g.t += GRIP.slip; }
      this.events.push({ type: 'gripkey', side: 0, ok });
    }
    const free = g.n >= g.keys.length; if (!free && g.t < g.limit) return;
    this.boss.grip = null; this.events.push({ type: 'gripend', side: 0, free });
    if (free) {
      this.set(o, 'air'); o.vx = -f.face * 3; o.vy = 3; o.invuln = 0.5; o.ult = Math.min(100, o.ult + 12); this.set(f, 'stagger', GRIP.open); this.hitstop = 0.16; this.boss.break(this, f, 'grip');
    } else {
      this.set(f, 'recover', 0.9); o.invuln = 0; this.hit(o, f, GRIP.dmg, { kb: GRIP.kb, key: 'strike', heavy: true, launch: 4.5, unblockable: true, flat: true, from: f.x - f.face * 9 });
    }
  }

  /** a blow of a combo landed, or the combo is over */
  private linked(f: Fighter, on: boolean): void { f.landed = on; if (on) f.link = LINK.window; else { f.chain = []; f.link = 0; } }

  /** the power that the whole pattern was for */
  private finishCombo(f: Fighter, o: Fighter, c: Combo): void {
    const hit = (kb: number, launch: number, extra: { from?: number; stun?: number } = {}) => this.hit(o, f, c.dmg, { kb, key: 'strike', heavy: true, launch, flat: true, ...extra }) === 'hit';
    const ok = c.id === 'impulse' ? hit(16, 3) : c.id === 'escape' ? hit(1, 10.5) : c.id === 'slow' ? hit(1, 0, { stun: 0.6 }) : c.id === 'induct' ? hit(4, 0, { stun: 0.55 }) : c.id === 'orbit' ? hit(8, 5.5, { from: f.x + f.face * 9 }) : c.id === 'tidal' ? hit(4, 9, { from: f.x + f.face * 9 }) : c.id === 'paradox' || c.id === 'partition' ? hit(4, 0, { stun: 0.55 }) : c.id === 'nested' ? hit(9, 5) : hit(9, 7);
    f.chain = []; f.link = 0; f.landed = false; if (!ok) return;
    if (c.id === 'slow') o.dilate = 2 * this.mods.clocks;
    if (c.id === 'induct') { const e = Math.min(25, o.energy); o.energy -= e; f.energy = Math.min(100, f.energy + e); }
    if (c.id === 'paradox') { const u = Math.min(OWN_DO.charge, o.ult); o.ult -= u; f.ult = Math.min(100, f.ult + u); }
    if (c.id === 'partition') o.less = Math.max(o.less, OWN_DO.weaker);
    if (c.id === 'nested') f.energy = Math.min(100, f.energy + OWN_DO.back);
    this.events.push({ type: 'combo', side: f.side, id: c.id, x: o.x });
  }

  /** Spirit breaks free: up again at once, and the rival is thrown back unhurt. */
  private shockwave(f: Fighter, o: Fighter): void {
    this.buf[f.side].action = null; if (f.y > 0) f.vy = 2.5; this.set(f, f.y > 0 ? 'air' : 'idle');
    if (Math.abs(o.x - f.x) > SPIRIT.reach || o.y > 2.5 || o.state === 'ultcast' || o.state === 'spcast' || o.state === 'spdash' || o.state === 'down' || o.state === 'getup') return;
    o.law = null; o.vx = (Math.sign(o.x - f.x) || f.face) * SPIRIT.push; this.set(o, 'hit', 0.4);
  }

  private tryAction(f: Fighter, o: Fighter, inp: Input): void {
    const q = this.buf[f.side];
    const act = q.action;
    if (!act) return;
    const airborne = f.state === 'air';
    if (act === 'strike') {
      if (f.numb > 0) { q.action = null; this.events.push({ type: 'nope', side: f.side, why: 'numb' }); return; }
      if (airborne) { this.set(f, 'airstrike'); f.struck = false; this.events.push({ type: 'whoosh', side: f.side }); }
      else {
        if (f.state === 'link') return;
        const chain = f.state === 'strike' && f.combo < 2;
        if (f.state === 'strike' && (!chain || f.t < STRIKES[f.id][f.combo].hit + 0.05)) return;
        // the pattern goes on only from a blow that landed; anything else starts a new one
        const keep = f.landed && f.link > 0 && open(f.chain, f.id).some((c) => c.keys[f.chain.length] === 'strike');
        f.combo = chain || keep ? f.combo + 1 : 0;
        f.face = o.x >= f.x ? 1 : -1;
        f.chain = keep ? [...f.chain, 'strike'] : f.combo === 2 ? [] : ['strike']; f.landed = false; f.link = 1;
        this.set(f, 'strike'); f.struck = false; f.vx = f.face * (f.combo === 2 ? 5.5 : 3.4);
        this.events.push({ type: 'whoosh', side: f.side });
      }
      q.action = null;
    } else if (act === 'jump') {
      if (airborne || f.state === 'strike' || f.state === 'link' || f.root > 0) return;
      this.set(f, 'air'); f.vy = 9.4; f.vx = inp.move * SPEED[f.id];
      this.events.push({ type: 'jump', side: f.side });
      q.action = null;
    } else if (act === 'special') {
      if (airborne) return; // it waits for the ground
      q.action = null;
      if (!this.canSpecial(f)) { this.events.push({ type: 'nope', side: f.side, why: f.special ? 'spent' : 'special' }); return; }
      f.special = true; f.law = null; f.power = 1; f.root = 0; f.castId++;
      f.face = o.x >= f.x ? 1 : -1;
      // a surprise cannot miss: he gets up at once, and the film follows
      if (PRELUDE[f.id] && o.state !== 'spcast' && o.state !== 'spdash') { const soft = o.state === 'guard'; this.events.push({ type: 'specialcast', side: f.side }); this.film(f, o, f.id, false); this.scene!.soft = soft; return; }
      this.set(f, 'spcast', SPECIAL_WINDUP); f.invuln = SPECIAL_WINDUP;
      this.hitstop = SPECIAL_FREEZE;
      this.events.push({ type: 'specialcast', side: f.side });
    } else if (act === 'assist') {
      if (airborne) return;
      q.action = null;
      if (!this.canCall(f)) { this.events.push({ type: 'nope', side: f.side, why: f.mate ? 'called' : 'mate' }); return; }
      f.called = true; f.law = null; f.face = o.x >= f.x ? 1 : -1; f.castId++;
      this.set(f, 'call', ASSIST.call); this.aids[f.side] = { who: f.mate!, x: f.x - f.face * ASSIST.from, face: f.face, t: 0 };
      this.events.push({ type: 'assist', side: f.side, who: f.mate! });
    } else if (act === 'ult') {
      q.action = null;
      if (airborne) return;
      if (f.ult < 100 && this.spirit.ignite(this, f)) return;
      if (f.ult < 100) { this.events.push({ type: 'nope', side: f.side, why: 'ult' }); return; }
      f.ult = 0; f.law = null; f.power = 1;
      f.face = o.x >= f.x ? 1 : -1;
      if (o.state === 'ultcast') { this.startClash('ult'); return; }
      this.set(f, 'ultcast', ULT_WINDUP); f.invuln = ULT_WINDUP + 0.1; f.castId++;
      this.hitstop = ULT_CINEMATIC;
      this.events.push({ type: 'ultcast', side: f.side });
    } else {
      q.action = null;
      if (f.mute > 0) { this.events.push({ type: 'nope', side: f.side, why: 'mute' }); return; }
      const m = MOVES[f.id][act];
      const threat = this.threat(o);
      const counter = threat !== null && BEATS[act] === threat;
      if (!counter && f.landed && f.link > 0 && !airborne) {
        const next: Btn[] = [...f.chain, act], last = done(next, f.id);
        if (last || open(next, f.id).length) {
          if (last && f.energy < last.cost) { this.events.push({ type: 'nope', side: f.side, why: 'energy' }); return; }
          if (last) f.energy -= last.cost;
          f.chain = next; f.landed = false; f.struck = false; f.link = 1; f.combo = 0; f.face = o.x >= f.x ? 1 : -1;
          this.set(f, 'link'); f.vx = f.face * 4.6; this.events.push({ type: 'link', side: f.side, law: act }); return;
        }
      }
      if (!counter && f.energy < m.cost) { this.events.push({ type: 'nope', side: f.side, why: 'energy' }); return; }
      f.face = o.x >= f.x ? 1 : -1;
      if (threat === act && o.state === 'cast' && f.y <= 0) { f.energy -= m.cost; this.startClash(act); return; }
      f.law = act; f.power = 1; f.castId++;
      if (counter) {
        // knowing the answer is free, faster and stronger
        for (const e of this.entities) if (e.owner === o.side && e.kind !== 'verbox') e.spent = true;
        this.entities = this.entities.filter((e) => e.owner !== o.side || e.kind === 'verbox'); // only another ultimate gets through Verbox
        o.law = null; this.set(o, 'stagger', 0.95); o.vx = -o.face * 2.5;
        this.set(f, 'cast', COUNTER_WINDUP); f.countered = true; f.power = COUNTER_POWER; f.invuln = 0.35;
        f.energy = Math.min(100, f.energy + 10); f.ult = Math.min(100, f.ult + 22); f.dilate = 0;
        this.hitstop = 0.16;
        this.spirit.gain(this, f.side, SPIRIT.counter);
        this.events.push({ type: 'counter', side: f.side, law: act, beaten: threat! }); if (this.mods.boss && f.side === 0) this.boss.break(this, o, 'counter');
      } else {
        f.energy -= m.cost;
        this.set(f, 'cast', m.windup);
      }
      if (f.y > 0) f.vy = Math.max(f.vy, 1.5);
      this.events.push({ type: 'cast', side: f.side, law: act, countering: counter });
    }
  }

  private release(f: Fighter, o: Fighter): void {
    const law = f.law!, m = MOVES[f.id][law];
    const cd = f.countered;
    this.events.push({ type: 'release', side: f.side, law });
    if (!f.used.includes(law)) f.used.push(law);
    if (f.id === 'newton' && law === 'force') { this.set(f, 'rush'); f.countered = cd; f.startX = f.x; f.vx = 0; return; }
    const base = { owner: f.side, power: f.power, law: cd ? null : law }, s = f.face, at = (m: number) => clamp(o.x, -WALL + m, WALL - m), many = this.mods.boss && f.side === 1 && f.form > 0;
    const shot = (kind: EntityKind, v: number, life = 1.1) => this.add(kind, { ...base, x: f.x + s * 0.7, y: 1.1, vx: s * v, life });
    switch (`${f.id}.${law}` as const) {
      // Moore's law: every wave has twice as many as the one before
      case 'gupta.force': [1, 2, 4].forEach((n, i) => this.add('chips', { ...base, x: f.x + s * 0.8, y: 1.15, vx: s * 17, life: 1.2, delay: i * 0.2, amp: n })); break;
      // binary search: `ox` and `amp` are the two ends of what is still being searched
      case 'gupta.field': this.add('search', { ...base, x: 0, ox: -WALL, amp: WALL, y: 1, life: 1.05 }); break;
      case 'gupta.frame': shot('loop', 14.5); break;

      // free fall from height h: arrival time depends on gravity, not on the apple's mass
      case 'newton.field': this.add('apple', { ...base, x: clamp(o.x + o.vx * 0.18, -WALL, WALL), y: 7.5, vy: -3, life: 4 }); break;
      case 'newton.frame': shot('inertia', 15); break;
      case 'einstein.force': for (let i = 0; i < 3; i++) this.add('photon', { ...base, x: f.x + s * 0.8, y: 1.25, vx: s * 19, life: 1.2, delay: i * 0.13 }); break;
      case 'einstein.field': this.add('singularity', { ...base, x: at(0.6), y: 1.2, life: 1.15 }); break;
      case 'einstein.frame': this.add('bubble', { ...base, x: f.x, y: 1, life: 0.55 }); break;

      case 'galileo.force': { const A = clamp(Math.abs(o.x - f.x) / 2 + 0.5, 1.4, 5.2); this.add('pendulum', { ...base, ox: f.x + s * A, amp: s * A, x: f.x, y: 1.6, life: PENDULUM_T }); break; }
      case 'galileo.field': for (const q of [-1, 1]) this.add('ball', { ...base, x: clamp(o.x + o.vx * 0.12 + q * 0.95, -WALL, WALL), y: 7.3 + (q < 0 ? 0.62 : 0.34), vy: -3, life: 4, amp: q < 0 ? 0.62 : 0.34 }); break;
      case 'galileo.frame': shot('deck', 15); break;

      case 'raman.force': [2, 0.55].forEach((y, i) => this.add('ray', { ...base, x: f.x + s * 0.8, y, vx: s * 20, life: 1, delay: i * 0.17, amp: i ? -1 : 1 })); break;
      case 'raman.field': this.add('wave', { ...base, x: 0, ox: o.x, life: 1.15 }); break;
      case 'raman.frame': this.add('shift', { ...base, x: f.x, ox: f.x, y: 1.1, life: 0.3 }); break;

      case 'archimedes.force': this.add('lever', { ...base, x: f.x + s * 0.3, vx: 0, amp: s, life: 0.5 }); break;
      case 'archimedes.field': this.add('water', { ...base, x: at(0.6), life: 1.4 }); break;
      case 'archimedes.frame': shot('tip', 14); break;

      case 'curie.force': shot('alpha', 14.5); f.vx = -s * 5; break; // the nucleus recoils
      case 'curie.field': this.add('glow', { ...base, x: at(0.4), y: 1, life: 3.3 }); break;
      case 'curie.frame': shot('decay', 14.5); break;

      case 'tesla.force': this.add('arc', { ...base, x: f.x, ox: f.x + s * 0.5, y: 1.2, amp: s * 6.4, life: 0.95 }); break;
      case 'tesla.field': this.add('rotor', { ...base, x: f.x, y: 1.1, amp: s, life: 1 }); break;
      case 'tesla.frame': this.add('resonance', { ...base, x: f.x, y: 1.1, life: 1.12 }); break;

      case 'noether.force': this.add('momentum', { ...base, x: f.x + s * 0.8, y: 1.15, vx: s * 15.5, life: 1.1, amp: f.stored }); f.stored = 0; break;
      case 'noether.field': this.add('burst', { ...base, x: at(0.4), y: 1.1, life: 1.05, amp: Math.min(12, f.recent * 0.5) }); f.recent = 0; break;
      case 'noether.frame': this.add('rotate', { ...base, x: (f.x + o.x) / 2, y: 1, ox: f.x, life: 0.3 }); break;

      // the half-chord: his sine table, let loose from a bow
      case 'aryabhata.force': shot('sine', 16, SINE_SPAN / 16 + 0.06); break;
      case 'aryabhata.field': this.add('eclipse', { ...base, x: at(0.4), y: 4.6, life: 1.2 }); break;
      case 'aryabhata.frame': shot('spin', 14.5); break;

      case 'bhaskara.force': shot('wheel', WHEEL_V, 1.15); break;
      case 'bhaskara.field': this.add('pull', { ...base, x: at(0.4), life: 1.1 }); break;
      case 'bhaskara.frame': shot('cycle', 14.5); break;

      case 'sushruta.force': shot('needle', 17, 0.62); break;
      case 'sushruta.field': this.add('smoke', { ...base, x: clamp(f.x + s * Math.min(2.2, Math.abs(o.x - f.x)), -WALL, WALL), y: 1, life: 3.2 }); break;
      case 'sushruta.frame': shot('marma', 14.5); break;

      case 'patanjali.force': this.add('breath', { ...base, x: f.x + s * 0.8, y: 1.2, vx: s * 15, life: 1.1, amp: f.still }); break;
      case 'patanjali.field': this.add('om', { ...base, x: f.x, y: 1.1, life: OM.gap * (OM.rings - 1) + OM.reach / OM.speed + 0.1 }); break;
      case 'patanjali.frame': shot('nirodha', 14); break;

      // a pair appears where there was nothing: one of the two is seen to fly away, its partner comes back from the far side
      case 'hawking.force': shot('radiation', 15.5); this.add('radiation', { ...base, x: clamp(o.x + s * 3.4, -WALL - 1.5, WALL + 1.5), y: 1.1, vx: s * -14, life: 1, delay: 0.32, amp: -1 }); break;
      case 'hawking.field': this.add('horizon', { ...base, x: at(0.6), y: 1.2, life: 1.2, amp: HORIZON.first }); break;
      case 'hawking.frame': shot('drag', 14.5); break;

      // 1/2 + 1/4 + 1/8 + … : every term is half of the one before, and the sum never passes one
      case 'ramanujan.force': for (let i = 0, k = 0.5; i < SERIES.terms; i++, k /= 2) this.add('series', { ...base, x: f.x + s * 0.8, y: 1.15, vx: s * SERIES.speed, life: 1.1, delay: i * SERIES.gap, amp: k }); break;
      case 'ramanujan.field': this.add('taxicab', { ...base, x: at(0.4), y: 1, life: TAXICAB.second + 0.35 }); break;
      case 'ramanujan.frame': shot('fraction', 14.5); break;

      // with twenty hands the boss sends two blades and a whole range of mountains
      case 'ravan.force': if (many) for (let i = 0; i < 2; i++) this.add('crescent', { ...base, x: f.x + s * 0.7, y: 1.1, vx: s * 16, life: 1.1, delay: i * FORM.blades, power: f.power * FORM.blade }); else shot('crescent', 16); break;
      case 'ravan.field': if (many) [-1, 0, 1].forEach((n, i) => this.add('peak', { ...base, x: clamp(o.x + s * n * FORM.step, -WALL, WALL), life: RAVAN.rise + 0.65, delay: i * FORM.peaks, power: f.power * FORM.peak })); else this.add('peak', { ...base, x: at(0.45), life: RAVAN.rise + 0.65 }); break;
      case 'ravan.frame': shot('maya', 14.5); break;
      default: break;
    }
    f.law = null;
    this.set(f, 'recover', m.recover);
  }

  private releaseUlt(f: Fighter, o: Fighter): void {
    this.events.push({ type: 'ultfire', side: f.side });
    const u = { owner: f.side, power: 1, law: null }, s = f.face, here = { ...u, x: clamp(o.x, -WALL, WALL), y: 1.1 };
    switch (f.id) {
      case 'gupta': f.shield = VERBOX.time; this.add('verbox', { ...u, x: f.x, y: 1.6, life: VERBOX.time, amp: VERBOX.first }); break;
      case 'newton': this.add('train', { ...u, x: f.x - s * 13, vx: s * 27, life: 1.7 }); break;
      case 'einstein': this.add('annihilate', { ...here, life: 1 }); break;
      case 'galileo': this.add('moons', { ...here, life: 1.15, amp: 4 }); break;
      case 'raman': this.add('sea', { ...u, x: f.x - s * 10, vx: s * 21, life: 1.7 }); break;
      case 'archimedes': this.add('mirrors', { ...here, life: 1.15 }); break;
      case 'curie': this.add('nobel', { ...here, life: 1.35 }); break;
      case 'tesla': this.add('coil', { ...here, ox: f.x, life: 1.1 }); break;
      case 'noether': this.add('symmetry', { ...here, life: 1.55, amp: Math.max(1, o.used.length) }); break;
      case 'aryabhata': this.add('circle', { ...u, x: f.x - s * 12, vx: s * 24, life: 1.7 }); break;
      case 'bhaskara': this.add('bees', { ...here, ox: f.x, life: 1.75, amp: BEES.length }); break;
      case 'sushruta': this.add('kit', { ...here, life: 1.2 }); break;
      case 'patanjali': this.add('limbs', { ...here, life: 1.6, amp: 8 }); break;
      case 'hawking': this.add('evaporate', { ...here, life: 1.75, amp: BURSTS.length }); break;
      case 'ramanujan': this.add('pages', { ...here, ox: f.x, life: 1.6, amp: PAGES.length }); break;
      case 'ravan': this.add('heads', { ...here, ox: f.x, life: 1.7, amp: RAVAN.heads }); break;
    }
    this.set(f, 'recover', 1.0);
    f.invuln = 0.6;
  }

  private physics(f: Fighter, dt: number): void {
    const g = G * this.mods.gravity;
    f.x += f.vx * dt;
    if (f.driftT > 0) { f.driftT -= dt; if (f.y <= 0) f.x += f.drift * dt; }
    if (f.y > 0 || f.vy > 0) {
      f.vy -= g * dt; f.y += f.vy * dt;
      if (f.y <= 0) {
        const v = -f.vy; f.y = 0; f.vy = 0;
        // inelastic bounce: a launched body keeps about a third of its impact speed
        if ((f.state === 'down' || f.state === 'dead') && v > 5) { f.vy = v * 0.34; f.y = 0.001; f.vx *= 0.8; }
        this.events.push({ type: 'land', side: f.side, v });
        if (f.state === 'air' || f.state === 'airstrike') this.set(f, 'idle');
      }
    }
    if (Math.abs(f.x) > WALL) {
      const s = Math.sign(f.x), v = Math.abs(f.vx); let rebound = 0;
      f.x = s * WALL;
      if (this.phase === 'fight' && (f.state === 'frozen' || f.state === 'down' || f.state === 'hit') && v > 5.5 && !f.walled) {
        f.walled = true; rebound = -s * v * 0.3;
        this.events.push({ type: 'wall', side: f.side, x: f.x });
        const o = this.other(f);
        this.hit(f, o, 5, { kb: 0, key: f.state === 'frozen' ? 'newton.frame' : 'strike', heavy: true, unblockable: true, launch: 3 });
      }
      f.vx = rebound;
    }
  }

  private separate(): void {
    const [a, b] = this.fighters;
    const over = Math.abs(b.x - a.x) - MAX_SEP;
    if (over > 0) {
      const s = Math.sign(b.x - a.x), away = Math.max(0, -a.vx * s), bway = Math.max(0, b.vx * s), t = away + bway || 1;
      a.x += s * over * (away + bway ? away / t : 0.5); b.x -= s * over * (away + bway ? bway / t : 0.5);
    }
    if (Math.abs(a.y - b.y) > 1.2 || a.state === 'rush' || b.state === 'rush' || a.state === 'down' || b.state === 'down') return;
    const d = b.x - a.x, gap = 0.85;
    if (Math.abs(d) >= gap) return;
    const s = d === 0 ? (a.x > 0 ? -1 : 1) : Math.sign(d), push = (gap - Math.abs(d)) / 2;
    a.x = clamp(a.x - s * push, -WALL, WALL); b.x = clamp(b.x + s * push, -WALL, WALL);
    if (Math.abs(b.x - a.x) < gap - 0.001) { if (Math.abs(a.x) >= WALL) b.x = a.x + s * gap; else a.x = b.x - s * gap; }
  }

  /* ------------------------------------------------------------ hits */

  private hit(d: Fighter, a: Fighter, raw: number, o: { kb: number; key: LawKey | 'strike'; heavy: boolean; launch?: number; unblockable?: boolean; from?: number; noParry?: boolean; noChip?: boolean; flat?: boolean; stun?: number }): 'hit' | 'block' | 'parry' | 'miss' {
    if (this.phase !== 'fight' || d.invuln > 0 || d.state === 'dead') return 'miss';
    const dir = o.kb === 0 ? 0 : Math.sign(d.x - (o.from ?? a.x)) || a.face;
    const px = d.x - dir * 0.3, py = d.y + 1.25;
    // bracing for conservation of momentum: the blow is absorbed instead of interrupting her
    if (d.id === 'noether' && d.state === 'cast' && d.law === 'force' && !o.unblockable && !o.noParry && !o.key.endsWith('.ult') && !o.key.endsWith('.frame')) {
      d.stored = Math.min(14, d.stored + raw * 0.75);
      this.events.push({ type: 'absorb', side: d.side, x: px, y: py }); this.hitstop = 0.08;
      this.damage(d, a, raw * 0.35, o.key, false, dir, px, py);
      return 'block';
    }
    if (d.state === 'guard' && !o.unblockable) {
      if (d.guardT < PARRY_WINDOW && !o.noParry) {
        // N3: the force you apply is applied to you
        d.energy = Math.min(100, d.energy + 18); d.ult = Math.min(100, d.ult + 14);
        this.spirit.gain(this, d.side, SPIRIT.parry);
        this.events.push({ type: 'parry', side: d.side, x: px, y: py }); if (this.mods.boss && d.side === 0) this.boss.break(this, a, 'parry');
        this.hitstop = 0.14;
        if (Math.abs(a.x - d.x) < 3) { a.law = null; this.set(a, 'stagger', 0.8); a.vx = dir * -9; }
        this.damage(a, d, raw * 0.6, 'third', false);
        return 'parry';
      }
      const chip = o.noChip ? 0 : raw * 0.18 * this.mods.damage;
      d.hp = Math.max(1, d.hp - chip); d.vx = dir * o.kb * 0.55; d.energy = Math.min(100, d.energy + 3);
      this.events.push({ type: 'block', side: d.side, x: px, y: py, dmg: chip });
      this.hitstop = 0.05;
      return 'block';
    }
    // attacking into a law you lose to is a real mistake
    const greedy = d.state === 'cast' ? 1.2 : d.state === 'flex' ? BOSS.pride : 1, boon = this.mods.boss && d.side === 1 && d.state !== 'flex' ? BOSS.boon * (d.state === 'giant' ? GIANT.skin : 1) : 1;
    if (d.state === 'flex') this.boss.break(this, d, 'pride');
    const shatter = d.state === 'frozen' ? 1.25 : 1;
    const scale = o.flat ? 1 : Math.max(0.4, 1 - d.juggled * 0.12);
    d.juggled++;
    d.law = null;
    const ko = this.damage(d, a, raw * greedy * boon * shatter * scale, o.key, o.heavy, dir, px, py);
    this.hitstop = o.heavy ? 0.12 : 0.055;
    if (ko) return 'hit';
    if (d.state === 'giant') return 'hit'; // nothing moves a mountain
    d.vx = dir * o.kb;
    d.walled = d.walled && d.state === 'down';
    if (o.launch || d.y > 0) { d.vy = o.launch ?? 2.5; d.y = Math.max(d.y, 0.02); this.set(d, 'down', 0.75); }
    else if (o.stun) this.set(d, 'stagger', o.stun);
    else this.set(d, 'hit', o.heavy ? 0.42 : 0.3);
    return 'hit';
  }

  private damage(d: Fighter, a: Fighter, raw: number, key: LawKey | 'strike', heavy: boolean, dir: number = Math.sign(d.x - a.x), x = d.x, y = d.y + 1.2): boolean {
    const dmg = raw * this.mods.damage * (a.side === 0 ? this.mods.edge : 1) * this.spirit.power(a, key) * (a.less > 0 && !key.endsWith('.ult') && !key.endsWith('.special') ? FRACTION.ratio : 1);
    // the final boss does not fall before he has shown who he is
    const least = this.mods.boss && d.side === 1 && d.id === 'ravan' && d.form === 0 && d.hp >= FORM.floor ? FORM.floor : 0;
    d.hp = Math.max(least, d.hp - dmg); d.recent = Math.min(30, d.recent + dmg);
    a.energy = Math.min(100, a.energy + (key === 'strike' ? 6 : 2));
    a.ult = Math.min(100, a.ult + dmg * 0.95); d.ult = Math.min(100, d.ult + dmg * 0.8);
    // the final boss: when one head falls, the next one takes over, once a round
    if (this.mods.boss) { if (d.side === 0) this.boss.landed(d, dmg, key, heavy); else if (d.hp <= 0) this.boss.rises(this, d); }
    const ko = d.hp <= 0; this.spirit.landed(this, d, a, dmg);
    this.events.push({ type: 'hit', side: d.side, by: a.side, dmg, x, y, heavy, key, dir, ko });
    if (ko) { d.vx = dir * 7; d.vy = 5; d.y = Math.max(d.y, 0.02); this.endRound(d.side, false); }
    return ko;
  }

  /* ------------------------------------------------------------ entities */

  private add(kind: EntityKind, p: Partial<Entity> & { owner: Side; x: number; life: number }): void {
    this.entities.push({ id: this.nextId++, kind, y: 0, vx: 0, vy: 0, t: 0, power: 1, law: null, spent: false, delay: 0, ox: p.x, amp: 1, hits: 0, ...p });
  }

  private stepEntities(inert: boolean): void {
    for (const e of [...this.entities]) {
      if (e.delay > 0) { e.delay -= DT; continue; }
      e.t += DT;
      const a = this.fighters[e.owner], d = this.other(a);
      switch (e.kind) {
        /* ---- Gupta Ji ---- */
        case 'chips':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.7 && d.y < 1.55) {
            const last = e.amp === 4, r = this.hit(d, a, (MOVES.gupta.force.dmg * e.amp / 7) * e.power, { kb: last ? 7 : 1.2, key: 'gupta.force', heavy: last, launch: last ? 3.5 : 0, flat: true });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.05; }
          }
          break;
        case 'search': {
          if (e.hits < SEARCH.looks.length && e.t >= SEARCH.looks[e.hits]) { e.hits++; const mid = (e.ox + e.amp) / 2; if (d.x < mid) e.amp = mid; else e.ox = mid; e.x = (e.ox + e.amp) / 2; }
          if (e.t >= SEARCH.strike && !e.spent) {
            e.spent = true; e.law = null; this.events.push({ type: 'impact', kind: 'search', x: e.x, owner: e.owner });
            if (!inert && d.x > e.ox - 0.2 && d.x < e.amp + 0.2 && d.y < 2) this.hit(d, a, MOVES.gupta.field.dmg * e.power, { kb: 4, key: 'gupta.field', heavy: true, launch: 6, from: a.x });
          }
          break;
        }
        case 'loop':
          if (e.vx) {
            // the first pass; the loop then holds on to them for two more
            if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.45)) this.add('loop', { owner: e.owner, x: d.x, y: 1.1, life: 0.85, power: e.power, law: null });
          } else {
            e.x = d.x;
            if (!inert && e.hits < 2 && e.t >= 0.34 * (e.hits + 1)) { e.hits++; if (d.state === 'stagger') this.hit(d, a, MOVES.gupta.frame.dmg * e.power, { kb: 0.6, key: 'gupta.frame', heavy: false, unblockable: true, flat: true, stun: 0.45 }); else e.life = e.t; }
          }
          break;
        case 'verbox': {
          // it circles its owner and dives at the rival at the time in `amp`: never at somebody who is down or reeling, who first gets back on their feet
          const more = e.hits < VERBOX.dives, helpless = d.state === 'down' || d.state === 'getup' || d.state === 'hit' || d.state === 'stagger' || d.state === 'frozen';
          if (more && helpless) e.amp = Math.max(e.amp, e.t + VERBOX.grace);
          // `vx` is how far out it is, 0 to 1. It always flies back the same way, also when the rival falls or the round ends in the middle of a dive
          e.vx = clamp(e.vx + (more && !inert && e.amp - e.t <= VERBOX.out ? DT / VERBOX.out : -DT / VERBOX.back), 0, 1); const k = e.vx; e.ox = a.x; e.y = a.y + 1.6; e.x = a.x + (d.x - a.x) * k;
          if (!inert && more && e.t >= e.amp) {
            e.hits++; e.amp = e.t + VERBOX.gap; const last = e.hits === VERBOX.dives;
            if (Math.abs(d.x - a.x) < VERBOX.reach && d.y < VERBOX.jump) {
              e.x = d.x;
              // a guard pays only the usual price of a block
              if (last && d.state !== 'guard') this.ultHit(e, d, a, VERBOX.power / VERBOX.dives, 9);
              else { this.events.push({ type: 'impact', kind: e.kind, x: d.x, owner: e.owner }); this.hit(d, a, ULT_DMG * VERBOX.power / VERBOX.dives, { kb: 2, key: 'gupta.ult', heavy: false, flat: true, noParry: true, stun: VERBOX.stun }); }
            }
          }
          break;
        }
        case 'apple':
          e.vy -= G * this.mods.gravity * DT; e.y += e.vy * DT;
          if (e.y <= 0.55 && !e.spent) {
            e.spent = true; e.y = 0.55; e.life = e.t + 0.05;
            this.events.push({ type: 'impact', kind: 'apple', x: e.x, owner: e.owner });
            // inverse-square falloff outside the core
            const r = Math.abs(d.x - e.x);
            if (!inert && r < 2.3 && d.y < 1.6) this.hit(d, a, MOVES.newton.field.dmg * e.power * Math.min(1, 1 / sq(Math.max(1, r * 0.85))), { kb: 5.5, key: 'newton.field', heavy: true, launch: 6, from: e.x });
          }
          break;
        case 'inertia':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.75 && d.y < 1.5) {
            e.spent = true; e.life = e.t + 0.12;
            if (d.invuln > 0) break;
            const vx = d.vx, was = d.state;
            // frame laws ignore a held guard, but a parry still answers them
            const res = this.hit(d, a, MOVES.newton.frame.dmg * e.power, { kb: 0.001, key: 'newton.frame', heavy: false, unblockable: !(was === 'guard' && d.guardT < PARRY_WINDOW) });
            if (res === 'hit' && d.hp > 0) {
              const moving = Math.abs(vx) > 2;
              this.set(d, 'frozen', 1.15 * (e.power > 1 ? 1.25 : 1));
              d.vx = moving ? Math.sign(vx) * 8.5 : 0; d.vy = 0; d.walled = false;
              this.events.push({ type: 'freeze', side: d.side, moving });
            }
          }
          break;
        case 'photon':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.6 && Math.abs(d.y + 1.1 - e.y) < 1.05) {
            const r = this.hit(d, a, MOVES.einstein.force.dmg * e.power, { kb: 3.2, key: 'einstein.force', heavy: false });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.03; }
          }
          break;
        case 'singularity': {
          const r = d.x - e.x, ar = Math.abs(r);
          if (!inert && !e.spent && ar < 4 && d.state !== 'down' && d.state !== 'getup' && d.invuln <= 0) {
            // pull grows as you get closer; from the edge you can still walk out
            const pull = Math.min(4.6, 7 / Math.max(0.9, ar));
            d.x = Math.abs(pull * DT) > ar ? e.x : d.x - Math.sign(r) * pull * DT;
          }
          if (e.t >= 0.95 && !e.spent) {
            e.spent = true;
            this.events.push({ type: 'impact', kind: 'singularity', x: e.x, owner: e.owner });
            if (!inert && Math.abs(d.x - e.x) < 1.7 && d.y < 2.4) this.hit(d, a, MOVES.einstein.field.dmg * e.power, { kb: 6.5, key: 'einstein.field', heavy: true, launch: 6, from: a.x });
          }
          break;
        }
        case 'bubble':
          if (!inert && !e.spent && Math.abs(d.x - e.x) < (e.t / e.life) * 6.2 && d.invuln <= 0) {
            e.spent = true;
            const parry = d.state === 'guard' && d.guardT < PARRY_WINDOW;
            if (this.hit(d, a, MOVES.einstein.frame.dmg * e.power, { kb: 1.5, key: 'einstein.frame', heavy: false, unblockable: !parry }) === 'hit' && d.hp > 0) {
              d.dilate = 2.6 * (e.power > 1 ? 1.25 : 1) * this.mods.clocks;
              // his clock runs normally, so he is simply there already
              const nx = d.x + d.face * -1.15;
              a.x = clamp(Math.abs(nx) > WALL ? d.x + d.face * 1.15 : nx, -WALL, WALL); a.y = 0; a.vy = 0;
              a.face = d.x >= a.x ? 1 : -1; this.set(a, 'idle');
            }
          }
          break;
        case 'train': case 'sea': case 'circle':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 2.2) {
            e.spent = true;
            this.ultHit(e, d, a, 1, 15, e.x - Math.sign(e.vx) * 3);
          }
          break;
        case 'annihilate': case 'moons': case 'mirrors': case 'coil': case 'kit':
          if (!inert && !e.spent && e.t > (e.kind === 'annihilate' ? 0.42 : 0.6)) { e.spent = true; if (Math.abs(d.x - e.x) < 3.6) this.ultHit(e, d, a, 1); else this.events.push({ type: 'impact', kind: e.kind, x: e.x, owner: e.owner }); }
          break;
        case 'nobel': // physics, then chemistry
          if (!inert && e.hits < 2 && e.t > 0.42 + e.hits * 0.5) { e.hits++; if (Math.abs(d.x - e.x) < 4.4) this.ultHit(e, d, a, 0.5, e.hits === 2 ? 12 : 1.5); }
          break;
        case 'symmetry': // one echo for every law the opponent has shown her this round
          if (!inert && e.hits < e.amp && e.t > 0.45 + e.hits * 0.34) { e.hits++; if (Math.abs(d.x - e.x) < 4.4) this.ultHit(e, d, a, 1 / e.amp, e.hits === e.amp ? 12 : 1.5); }
          break;

        /* ---- Galileo ---- */
        case 'pendulum': {
          const c = cos((e.t / PENDULUM_T) * 2 * Math.PI); e.x = e.ox - e.amp * c; e.y = 0.95 + c * c * Math.min(1.9, Math.abs(e.amp) * 0.42);
          if (!inert && !e.spent && e.t > 0.06 && Math.abs(d.x - e.x) < 0.95 && d.y < 1.7) {
            const r = this.hit(d, a, MOVES.galileo.force.dmg * e.power, { kb: 8, key: 'galileo.force', heavy: true, launch: 4, from: e.x - Math.sign(e.amp) * (e.t < PENDULUM_T / 2 ? 2 : -2) });
            if (r !== 'miss') { e.spent = true; e.law = null; }
          }
          if (e.t > PENDULUM_T * 0.5) e.law = null;
          break;
        }
        case 'ball': // heavy and light, dropped together, landing together
          e.vy -= G * this.mods.gravity * DT; e.y += e.vy * DT;
          if (e.y <= e.amp && !e.spent) {
            e.spent = true; e.y = e.amp; e.life = e.t + 0.35;
            this.events.push({ type: 'impact', kind: 'ball', x: e.x, owner: e.owner });
            if (!inert && Math.abs(d.x - e.x) < 1.25 && d.y < 1.6) this.hit(d, a, MOVES.galileo.field.dmg * e.power, { kb: 3.5, key: 'galileo.field', heavy: true, launch: 5.5, from: e.x });
          }
          break;
        case 'deck': // the floor under them is moving; to them it feels like nothing changed
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.72)) { d.drift = -Math.sign(e.vx) * 5.6; d.driftT = 0.62; }
          break;

        /* ---- Raman ---- */
        case 'ray':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.6 && Math.abs(d.y + 1.1 - e.y) < 1.0) {
            const r = this.hit(d, a, MOVES.raman.force.dmg * e.power, { kb: 3.4, key: 'raman.force', heavy: false });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.04; }
          }
          break;
        case 'wave':
          if (e.t >= 0.86 && !e.spent) {
            e.spent = true; e.law = null; this.events.push({ type: 'impact', kind: 'wave', x: d.x, owner: e.owner });
            // still points of a standing wave never move: stand on one and nothing happens
            const k = Math.abs(cos(((d.x - e.ox) * Math.PI) / NODE_GAP));
            if (!inert && k > 0.62 && d.y < 1.9) this.hit(d, a, MOVES.raman.field.dmg * e.power * (0.7 + 0.3 * k), { kb: 6, key: 'raman.field', heavy: true, launch: 6 });
          }
          break;
        case 'shift':
          if (!inert && !e.spent) {
            e.spent = true; e.law = null;
            if (Math.abs(d.x - a.x) < 6.6 && d.y < 2.2 && this.frameHit(e, d, a, 0.78)) this.behind(a, d);
          }
          break;

        /* ---- Archimedes ---- */
        case 'lever':
          if (e.t >= 0.2 && !e.spent) {
            e.spent = true; e.law = null;
            const far = (d.x - e.x) * e.amp; this.events.push({ type: 'impact', kind: 'lever', x: clamp(e.x + e.amp * LEVER_REACH * 0.92, -WALL - 1, WALL + 1), owner: e.owner });
            // torque grows with distance from the fulcrum
            if (!inert && far > -0.5 && far < LEVER_REACH && d.y < 1.5) this.hit(d, a, MOVES.archimedes.force.dmg * e.power * clamp(far / (LEVER_REACH * 0.85), 0.5, 1), { kb: 5, key: 'archimedes.force', heavy: true, launch: 4 + far * 0.7 });
          }
          break;
        case 'water': {
          const r = Math.abs(d.x - e.x);
          if (e.t >= 0.72 && !e.spent) {
            e.spent = true; e.law = null; this.events.push({ type: 'impact', kind: 'water', x: e.x, owner: e.owner });
            if (!inert && r < 2.1 && d.y < 1.8) this.hit(d, a, MOVES.archimedes.field.dmg * e.power, { kb: 1.2, key: 'archimedes.field', heavy: true, launch: 9 });
          }
          break;
        }
        case 'tip':
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.6)) d.tip = 2.2 * (e.power > 1 ? 1.25 : 1);
          break;

        /* ---- Curie ---- */
        case 'alpha': // slow, heavy and stopped by a sheet of paper: a guard takes no chip damage
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.7 && d.y < 1.55) {
            const r = this.hit(d, a, MOVES.curie.force.dmg * e.power, { kb: 7, key: 'curie.force', heavy: true, launch: 3.5, noChip: true, from: e.x - e.vx });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.05; }
          }
          break;
        case 'glow': {
          const r = Math.abs(d.x - e.x), total = MOVES.curie.field.dmg * e.power;
          if (inert) break;
          if (e.hits === 0 && e.t > 0.5) {
            e.hits = 1; e.law = null; this.events.push({ type: 'impact', kind: 'glow', x: e.x, owner: e.owner });
            if (r < 1.9 && d.y < 1.8) this.hit(d, a, total * 0.4, { kb: 2.5, key: 'curie.field', heavy: false });
          } else if (e.hits > 0 && e.hits < 7 && e.t > 0.5 + e.hits * 0.42) {
            e.hits++;
            // intensity follows 1/r²: two steps back is worth far more than a guard
            const dose = total * 0.1 * Math.min(1, 1 / sq(Math.max(0.8, r)));
            if (r < 3 && d.invuln <= 0 && d.state !== 'dead' && dose > 0.25) this.damage(d, a, dose, 'curie.field', false, 0, d.x, d.y + 1.1);
          }
          break;
        }
        case 'decay':
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.62)) { d.energy *= 0.5; }
          break;

        /* ---- Tesla ---- */
        case 'arc': {
          const u = e.t / e.life; e.x = e.ox + e.amp * sin(u * Math.PI); const leg = u < 0.5 ? 0 : 1;
          if (!inert && e.hits <= leg && Math.abs(d.x - e.x) < 0.8 && d.y < 1.6) {
            const r = this.hit(d, a, MOVES.tesla.force.dmg * e.power, { kb: 2.6, key: 'tesla.force', heavy: false, from: e.x - (leg ? -1 : 1) * Math.sign(e.amp) * 2 });
            if (r !== 'miss') e.hits = leg + 1;
          }
          if (leg) e.law = null;
          break;
        }
        case 'rotor': {
          const r = d.x - a.x, ar = Math.abs(r); e.x = a.x;
          if (!inert && !e.spent && ar < 4.7 && d.state !== 'down' && d.state !== 'getup' && d.invuln <= 0 && ar > 1) d.x -= Math.sign(r) * 3.9 * DT;
          if (e.t >= 0.72 && !e.spent) {
            e.spent = true; e.law = null; this.events.push({ type: 'impact', kind: 'rotor', x: a.x, owner: e.owner });
            // flung out on the far side: the field has turned half a revolution
            if (!inert && ar < 2.5 && d.y < 2) { const to = Math.abs(a.x) > WALL - 1.6 ? Math.sign(r) || 1 : -(Math.sign(r) || 1); if (this.hit(d, a, MOVES.tesla.field.dmg * e.power, { kb: 9, key: 'tesla.field', heavy: true, launch: 6, from: d.x - to }) === 'hit') d.x = clamp(a.x + to * 1.1, -WALL, WALL); }
          }
          break;
        }
        case 'resonance': {
          e.x = a.x; const n = e.hits, p = PULSES[n];
          if (inert || e.spent || !p || e.t < p.t) break;
          if (a.state !== 'recover') { e.spent = true; break; }
          const q = this.buf[a.side], ok = n === 0 || q.action === 'strike' || q.action === 'frame';
          this.events.push({ type: 'pulse', side: a.side, n, ok }); q.action = null; e.hits++; e.law = null;
          if (!ok) { e.spent = true; e.life = e.t; this.set(a, 'recover', 0.22); break; }
          if (Math.abs(d.x - a.x) < 5 && d.y < 1.9) this.frameHit(e, d, a, n === 2 ? 0.5 : 0.62, p.dmg, n === 2);
          break;
        }

        /* ---- Noether ---- */
        case 'momentum':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.75 && d.y < 1.6) {
            const r = this.hit(d, a, (MOVES.noether.force.dmg + e.amp) * e.power, { kb: 6 + e.amp * 0.4, key: 'noether.force', heavy: true, launch: 4, from: e.x - e.vx });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.05; }
          }
          break;
        case 'burst':
          if (e.t >= 0.8 && !e.spent) {
            e.spent = true; e.law = null; this.events.push({ type: 'impact', kind: 'burst', x: e.x, owner: e.owner });
            if (!inert && Math.abs(d.x - e.x) < 1.8 && d.y < 2) this.hit(d, a, (MOVES.noether.field.dmg + e.amp) * e.power, { kb: 6, key: 'noether.field', heavy: true, launch: 6 });
          }
          break;
        case 'rotate':
          if (!inert && !e.spent) {
            e.spent = true; e.law = null;
            if (Math.abs(d.x - a.x) < 7.2 && d.y < 2.2 && this.frameHit(e, d, a, 0.66)) {
              // half a turn about the midpoint: everything looks the same, except who is where
              const ax = a.x, dx = d.x; a.x = dx; d.x = ax; a.y = 0; a.vy = 0; a.face = d.x >= a.x ? 1 : -1; this.set(a, 'idle');
              this.events.push({ type: 'swap', side: a.side, from: ax, to: dx });
            }
          }
          break;

        /* ---- Aryabhata ---- */
        case 'sine':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.7 && d.y < 1.6) {
            // the sine of 0 is 0, of 90 degrees is 1: weak at both ends of the span, full in the middle
            const k = sin((clamp(Math.abs(d.x - a.x), 0, SINE_SPAN) * Math.PI) / SINE_SPAN);
            const r = this.hit(d, a, MOVES.aryabhata.force.dmg * (0.4 + 0.6 * k) * e.power, { kb: 6, key: 'aryabhata.force', heavy: k > 0.6, launch: k > 0.6 ? 3.5 : 0, from: e.x - e.vx });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.05; }
          }
          break;
        case 'eclipse':
          if (e.t >= 0.86 && !e.spent) {
            e.spent = true; e.law = null; this.events.push({ type: 'impact', kind: 'eclipse', x: e.x, owner: e.owner });
            // full shadow in the middle, half shadow around it
            const r = Math.abs(d.x - e.x);
            if (!inert && r < PENUMBRA && d.y < 2) this.hit(d, a, MOVES.aryabhata.field.dmg * (r < UMBRA ? 1 : 0.5) * e.power, { kb: 5, key: 'aryabhata.field', heavy: r < UMBRA, launch: r < UMBRA ? 6 : 3.5, from: a.x });
          }
          break;
        case 'spin': // a boatman sees the still bank move backwards
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.5)) d.flip = 1.9 * (e.power > 1 ? 1.25 : 1);
          break;

        /* ---- Bhaskara ---- */
        case 'wheel': {
          // no wheel turns for ever: it loses speed all the way, and its blow with it
          const dir = Math.sign(e.vx), v = Math.max(3, Math.abs(e.vx) - WHEEL_DRAG * DT); e.vx = dir * v; e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.85 && d.y < 1.4) {
            const r = this.hit(d, a, MOVES.bhaskara.force.dmg * (v / WHEEL_V) * e.power, { kb: 3 + v * 0.25, key: 'bhaskara.force', heavy: v > 10, launch: v > 10 ? 4 : 0, from: e.x - e.vx });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.05; }
          }
          break;
        }
        case 'pull': {
          const r = Math.abs(d.x - e.x);
          if (!inert && !e.spent && r < 2.6 && d.y > 0) d.vy -= 46 * DT; // the Earth draws in what is above it
          if (e.t >= 0.8 && !e.spent) {
            e.spent = true; e.law = null; this.events.push({ type: 'impact', kind: 'pull', x: e.x, owner: e.owner });
            if (!inert && r < 1.9) this.hit(d, a, MOVES.bhaskara.field.dmg * (d.y > 0.2 ? 1.35 : 1) * e.power, { kb: 3, key: 'bhaskara.field', heavy: true, launch: 5, from: e.x });
          }
          break;
        }
        case 'cycle':
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.42)) { d.loopX = d.x; d.loopT = 1.3; }
          break;
        case 'bees': // 1/5 + 1/3 + three times the difference + 1 = 15 bees
          if (!inert && e.hits < BEES.length && e.t > 0.5 + e.hits * 0.28) { const n = BEES[e.hits++]; if (Math.abs(d.x - e.x) < 4.4) this.ultHit(e, d, a, n / 15, e.hits === BEES.length ? 12 : 1.5); }
          break;

        /* ---- Sushruta ---- */
        case 'needle':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.65 && d.y < 1.6) {
            const r = this.hit(d, a, MOVES.sushruta.force.dmg * e.power, { kb: 0.001, key: 'sushruta.force', heavy: false, stun: 0.5 });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.3; e.vx = 0; }
            // the thread draws two edges together
            if (r === 'hit' && d.hp > 0) { d.vx = Math.sign(a.x - d.x) * Math.min(24, Math.max(0, Math.abs(a.x - d.x) - 1.2) * 6.2); }
          }
          break;
        case 'smoke':
          if (inert) break;
          if (e.t > 0.45 + e.hits * 0.4 && e.hits < 7) {
            const first = e.hits++ === 0, share = MOVES.sushruta.field.dmg * e.power;
            if (first) { e.law = null; this.events.push({ type: 'impact', kind: 'smoke', x: e.x, owner: e.owner }); }
            if (Math.abs(d.x - e.x) < 2.4 && d.y < 1.8) {
              if (first) this.hit(d, a, share * 0.4, { kb: 3, key: 'sushruta.field', heavy: false });
              else if (d.invuln <= 0 && d.state !== 'dead') this.damage(d, a, share * 0.1, 'sushruta.field', false, 0, d.x, d.y + 1.1);
            }
            // the same smoke that stings an intruder keeps a sickroom clean
            if (this.phase === 'fight' && Math.abs(a.x - e.x) < 2.4 && a.hp < 100) { a.hp = Math.min(100, a.hp + 0.8); this.events.push({ type: 'heal', side: a.side, amount: 0.8 }); }
          }
          break;
        case 'marma':
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.5)) d.numb = 2 * (e.power > 1 ? 1.25 : 1);
          break;

        /* ---- Patanjali ---- */
        case 'breath':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.8 && d.y < 1.6) {
            const r = this.hit(d, a, (MOVES.patanjali.force.dmg + e.amp * 3) * e.power, { kb: 7 + e.amp * 1.5, key: 'patanjali.force', heavy: true, launch: 3.5, from: e.x - e.vx });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.05; }
          }
          break;
        case 'om': {
          // each ring is met once: hop over it, or take it
          const r = Math.abs(d.x - e.x), front = (e.t - e.hits * OM.gap) * OM.speed;
          if (e.hits < OM.rings && front >= r && front > 0) {
            e.hits++; if (e.hits === OM.rings) e.law = null;
            if (!inert && r < OM.reach && d.y < 1) this.hit(d, a, (MOVES.patanjali.field.dmg / OM.rings) * e.power, { kb: e.hits === OM.rings ? 7 : 1.2, key: 'patanjali.field', heavy: e.hits === OM.rings, launch: e.hits === OM.rings ? 4.5 : 0, flat: true });
          }
          break;
        }
        case 'nirodha':
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.5)) d.root = 1.8 * (e.power > 1 ? 1.25 : 1);
          break;
        /* ---- Hawking ---- */
        case 'radiation':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.7 && d.y < 1.55) {
            const r = this.hit(d, a, (MOVES.hawking.force.dmg / 2) * e.power, { kb: 2.6, key: 'hawking.force', heavy: false, from: e.x - e.vx, flat: true });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.04; }
          }
          break;
        case 'horizon': {
          // the area theorem: whatever happens, this circle only ever grows
          const r = d.x - e.x, ar = Math.abs(r); if (e.t > HORIZON.warn) e.amp = Math.min(HORIZON.max, e.amp + HORIZON.grow * DT);
          if (!inert && !e.spent && e.t > HORIZON.warn && ar < e.amp && d.state !== 'down' && d.state !== 'getup' && d.invuln <= 0) d.x = HORIZON.pull * DT > ar ? e.x : d.x - Math.sign(r) * HORIZON.pull * DT;
          if (e.t >= HORIZON.strike && !e.spent) {
            e.spent = true; e.law = null; this.events.push({ type: 'impact', kind: 'horizon', x: e.x, owner: e.owner });
            if (!inert && ar < HORIZON.reach && d.y < 2.2) this.hit(d, a, MOVES.hawking.field.dmg * e.power, { kb: 5, key: 'hawking.field', heavy: true, launch: 6, from: a.x });
          }
          break;
        }
        case 'drag': // a spinning mass takes space round with it: he is carried to the far side, and the rival is dragged after him
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.62)) { this.behind(a, d); d.drift = Math.sign(a.x - d.x) * 1.5; d.driftT = 0.4; }
          break;
        case 'evaporate': // the smaller the hole, the hotter: bursts that come ever faster and ever harder
          if (!inert && e.hits < BURSTS.length && e.t > BURSTS[e.hits][0]) { const n = BURSTS[e.hits++][1]; if (Math.abs(d.x - e.x) < 4.4) this.ultHit(e, d, a, n / 15, e.hits === BURSTS.length ? 12 : 1.5); }
          break;

        /* ---- Ramanujan ---- */
        case 'series':
          e.x += e.vx * DT;
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.7 && d.y < 1.55) {
            const r = this.hit(d, a, MOVES.ramanujan.force.dmg * e.amp * e.power, { kb: 5 * e.amp, key: 'ramanujan.force', heavy: e.amp === 0.5, flat: true });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.04; }
          }
          break;
        case 'taxicab': {
          // 1³ + 12³ and 9³ + 10³: two ways, the same number, and only one of them can hit
          const r = Math.abs(d.x - e.x), way = e.hits;
          if (way < 2 && e.t >= (way ? TAXICAB.second : TAXICAB.first)) {
            e.hits++; if (e.hits === 2) e.law = null; this.events.push({ type: 'impact', kind: 'taxicab', x: e.x, owner: e.owner });
            if (!inert && !e.spent && (way ? r >= TAXICAB.inner && r < TAXICAB.outer : r < TAXICAB.inner) && d.y < 2) { if (this.hit(d, a, MOVES.ramanujan.field.dmg * e.power, { kb: 5, key: 'ramanujan.field', heavy: true, launch: 6, from: e.x === d.x ? a.x : e.x }) !== 'miss') e.spent = true; }
          }
          break;
        }
        case 'fraction':
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.5)) d.less = FRACTION.time * (e.power > 1 ? 1.25 : 1);
          break;
        case 'pages': // a half, a quarter, an eighth …
          if (!inert && e.hits < PAGES.length && e.t > 0.45 + e.hits * 0.2) { const k = PAGES[e.hits++]; if (Math.abs(d.x - e.x) < 4.4) this.ultHit(e, d, a, k, e.hits === PAGES.length ? 12 : 1.5); }
          break;

        /* ---- Ravan ---- */
        case 'crescent':
          // P = F / A: the same push on an ever thinner edge
          e.x += e.vx * DT; e.amp = Math.min(1, e.t / RAVAN.edge);
          if (!inert && !e.spent && Math.abs(d.x - e.x) < 0.8 && d.y < 1.5) {
            const r = this.hit(d, a, MOVES.ravan.force.dmg * (0.6 + 0.55 * e.amp) * e.power, { kb: 7, key: 'ravan.force', heavy: true, launch: 3.5, from: e.x - e.vx });
            if (r !== 'miss') { e.spent = true; e.life = e.t + 0.05; }
          }
          break;
        case 'peak':
          if (e.hits === 0 && e.t >= RAVAN.rise) {
            e.hits = 1; e.law = null; this.events.push({ type: 'impact', kind: 'peak', x: e.x, owner: e.owner });
            if (!inert && Math.abs(d.x - e.x) < RAVAN.half && d.y < 1.6) this.hit(d, a, MOVES.ravan.field.dmg * e.power, { kb: 3, key: 'ravan.field', heavy: true, launch: 9, from: e.x });
          }
          break;
        case 'maya':
          if (this.touch(e, d, inert) && this.frameHit(e, d, a, 0.45)) d.mute = RAVAN.mute * (e.power > 1 ? 1.25 : 1);
          break;
        case 'quake': { // the wave runs through the floor both ways: be in the air when it passes
          const r = Math.abs(d.x - e.x), was = e.amp; e.amp = e.t * GIANT.speed;
          if (!inert && !e.spent && r <= e.amp && r >= was - 0.35 && d.y < GIANT.high && this.hit(d, a, GIANT.dmg, { kb: 5, key: 'strike', heavy: true, launch: 6, from: e.x }) !== 'miss') e.spent = true;
          break;
        }
        case 'heads': // ten voices, ten equal blows
          if (!inert && e.hits < RAVAN.heads && e.t > 0.45 + e.hits * 0.085) { e.hits++; if (Math.abs(d.x - e.x) < 4.4) this.ultHit(e, d, a, 1 / RAVAN.heads, e.hits === RAVAN.heads ? 12 : 1.2); }
          break;
        case 'limbs': // eight limbs, eight equal steps
          if (!inert && e.hits < 8 && e.t > 0.45 + e.hits * 0.1) { e.hits++; if (Math.abs(d.x - e.x) < 4.4) this.ultHit(e, d, a, 1 / 8, e.hits === 8 ? 12 : 1.5); }
          break;
      }
    }
    this.entities = this.entities.filter((e) => e.t < e.life && Math.abs(e.x) < 24);
  }

  /** advances a frame projectile and reports the moment it reaches the opponent */
  private touch(e: Entity, d: Fighter, inert: boolean): boolean {
    e.x += e.vx * DT;
    if (inert || e.spent || Math.abs(d.x - e.x) >= 0.75 || d.y >= 1.5) return false;
    e.spent = true; e.life = e.t + 0.12; return true;
  }
  /** frame laws ignore a held guard, but a parry still answers them */
  private frameHit(e: Entity, d: Fighter, a: Fighter, stun: number, dmg = MOVES[a.id].frame.dmg, last = false): boolean {
    const parry = d.state === 'guard' && d.guardT < PARRY_WINDOW;
    return this.hit(d, a, dmg * e.power, { kb: last ? 7 : 0.6, key: `${a.id}.frame`, heavy: last, launch: last ? 4 : 0, unblockable: !parry, stun }) === 'hit' && d.hp > 0;
  }
  private behind(a: Fighter, d: Fighter): void {
    const from = a.x, nx = d.x - d.face * 1.15;
    a.x = clamp(Math.abs(nx) > WALL ? d.x + d.face * 1.15 : nx, -WALL, WALL); a.y = 0; a.vy = 0;
    a.face = d.x >= a.x ? 1 : -1; this.set(a, 'idle'); this.events.push({ type: 'swap', side: a.side, from, to: a.x });
  }
  /** ultimates pierce invulnerability; a guard survives them at a price */
  private ultHit(e: Entity, d: Fighter, a: Fighter, share: number, kb = 12, from = a.x): void {
    this.events.push({ type: 'impact', kind: e.kind, x: e.kind === 'train' || e.kind === 'sea' || e.kind === 'circle' ? d.x : e.x, owner: e.owner });
    d.invuln = 0; const key: LawKey = `${a.id}.ult`, dmg = ULT_DMG * share;
    if (d.state === 'guard') this.hit(d, a, dmg * 2.6, { kb, key, heavy: true, noParry: true, flat: true });
    else this.hit(d, a, dmg, { kb, key, heavy: true, launch: kb > 5 ? 7.5 : 4, from, flat: share < 1 });
  }

  /** the cyclic method returns to where it began */
  private closeLoop(f: Fighter): void {
    if (this.phase !== 'fight' || f.state === 'dead') return;
    const from = f.x; f.x = clamp(f.loopX, -WALL, WALL); f.y = 0; f.vx = 0; f.vy = 0; f.law = null;
    if (f.state !== 'spcast' && f.state !== 'ultcast') this.set(f, 'stagger', 0.5);
    this.events.push({ type: 'swap', side: this.other(f).side, from, to: f.x });
  }

  /* ------------------------------------------------------------ special move */

  private landSpecial(f: Fighter, o: Fighter): void {
    const key: LawKey = `${f.id}.special`;
    if (o.state === 'spdash') { this.startClash('ult'); return; }
    f.vx = 0; this.set(f, 'recover', 0.6);
    if (o.state === 'guard') { this.hit(o, f, o.guardT < PARRY_WINDOW ? 12 : 44, { kb: 9, key, heavy: true }); return; }
    this.film(f, o, f.id, false);
  }

  /** the fight stands still while the cutscene plays */
  private film(f: Fighter, o: Fighter, who: FighterId, mate: boolean): void {
    this.entities = []; this.clash = null; const pre = PRELUDE[who] ?? 0; this.scene = { side: f.side, t: -pre, who, mate };
    // whoever was still on the way in may be called again
    for (const i of [0, 1] as const) if (this.aids[i]) { this.aids[i] = null; if (!mate || i !== f.side) this.fighters[i].called = false; }
    const mid = clamp((f.x + o.x) / 2, -WALL + 2.2, WALL - 2.2), s = f.face;
    f.x = mid - s * 2.2; o.x = mid + s * 2.2; o.face = s === 1 ? -1 : 1;
    for (const q of this.fighters) { q.law = null; q.vx = q.vy = q.y = 0; q.tip = q.driftT = q.dilate = q.flip = q.numb = q.mute = q.less = q.root = q.loopT = q.shield = 0; }
    this.set(f, 'scene'); this.set(o, 'caught'); f.t = o.t = -pre;
    this.buf[0].action = this.buf[1].action = null;
    this.events.push(mate ? { type: 'scene', side: f.side, who } : { type: 'scene', side: f.side });
  }

  /* ------------------------------------------------------------ the teammate */

  private stepAids(): void {
    for (const f of this.fighters) {
      const a = this.aids[f.side]; if (!a || this.scene || this.boss.grip || this.boss.wake) continue; // they wait while the final boss has the floor
      const o = this.other(f); a.t += DT;
      // they set off while the call is still ringing out
      if (a.t < ASSIST.call * 0.6) continue;
      a.x += a.face * ASSIST.speed * DT; const d = (o.x - a.x) * a.face;
      if (this.phase === 'fight' && o.invuln <= 0 && d > -0.4 && d < 1 && o.y < 1.5 && o.state !== 'spdash' && o.state !== 'ultcast') {
        this.aids[f.side] = null; const key: LawKey = `${a.who}.special`;
        if (o.state === 'guard') this.hit(o, f, ASSIST.guarded, { kb: 7, key, heavy: true, noParry: true, from: a.x });
        else { f.face = a.face; this.film(f, o, a.who, true); }
      } else if (d < -1.4 || a.t > ASSIST.run + ASSIST.call) this.aids[f.side] = null;
    }
  }

  private stepScene(): void {
    const s = this.scene!, before = s.t < 0; s.t += DT; if (before && s.t >= 0) this.events.push({ type: 'sceneGo', side: s.side, who: s.who });
    for (const f of this.fighters) f.t += DT;
    this.buf[0].action = this.buf[1].action = null;
    if (s.t < SCENE_TIME) return;
    this.scene = null;
    const a = this.fighters[s.side], d = this.other(a);
    this.set(a, 'recover', 0.7); this.set(d, 'idle'); d.invuln = 0;
    this.events.push({ type: 'sceneEnd', side: s.side });
    this.hit(d, a, s.mate ? ASSIST.dmg : s.soft ? PRELUDE_GUARDED : PRELUDE[s.who] ? PRELUDE_DMG : SPECIAL_DMG, { kb: 12, key: `${s.who}.special`, heavy: true, launch: 7.5, unblockable: true, flat: true });
  }

  /* ------------------------------------------------------------ clash */

  private startClash(law: Law | 'ult'): void {
    this.clash = { law, t: 0, bal: 0 };
    for (const f of this.fighters) { f.law = null; f.vx = 0; f.vy = 0; f.y = 0; this.set(f, 'clash'); f.invuln = 0; f.face = this.other(f).x >= f.x ? 1 : -1; }
    const [a, b] = this.fighters;
    const mid = clamp((a.x + b.x) / 2, -WALL + 2.4, WALL - 2.4), s = a.x <= b.x ? 1 : -1;
    a.x = mid - s * 2.4; b.x = mid + s * 2.4;
    this.buf[0].action = this.buf[1].action = null;
    this.events.push({ type: 'clash', law });
  }

  private stepClash(inputs: Input[]): void {
    const c = this.clash!;
    c.t += DT;
    for (const f of this.fighters) f.t += DT;
    const press = (p: Input) => (p.mash || p.strike || p.law || p.jump || p.ult || p.special || p.assist ? 1 : 0);
    if (c.t > 0.35) c.bal += (press(inputs[0]) - press(inputs[1])) * 0.095;
    this.buf[0].action = this.buf[1].action = null;
    if (Math.abs(c.bal) < 1 && c.t < 3) return;
    const w: Side | -1 = Math.abs(c.bal) < 0.06 ? -1 : c.bal > 0 ? 0 : 1;
    this.clash = null;
    this.events.push({ type: 'clashEnd', winner: w });
    for (const f of this.fighters) this.set(f, 'idle');
    if (w === -1) { for (const f of this.fighters) { f.vx = -f.face * 9; this.set(f, 'stagger', 0.5); } return; }
    const a = this.fighters[w], d = this.other(a);
    this.hit(d, a, c.law === 'ult' ? ULT_DMG : 17, { kb: 11, key: `${a.id}.${c.law}`, heavy: true, launch: 6, unblockable: true });
  }

  /* ------------------------------------------------------------ rounds */

  private endRound(loser: Side, time: boolean): void {
    if (this.phase !== 'fight') return;
    const l = this.fighters[loser], w = this.other(l);
    this.phase = 'ko'; this.phaseT = 0; this.clash = null; this.scene = null; this.aids = [null, null]; this.boss.grip = this.boss.wake = null;
    w.wins++;
    this.set(l, 'dead'); this.set(w, 'win');
    w.law = null; l.law = null; w.dilate = l.dilate = 0;
    this.spirit.roundOver(this, loser);
    this.events.push({ type: 'ko', loser, time, perfect: w.hp >= 99.5 });
  }

  private nextRound(): void {
    const w = this.fighters.find((f) => f.wins >= 2);
    if (w) { this.phase = 'over'; this.phaseT = 0; this.winner = w.side; this.events.push({ type: 'over', winner: w.side }); return; }
    this.round++; this.boss.round(); this.home.round(); this.phase = 'intro'; this.phaseT = 0; this.time = ROUND_TIME; this.entities = []; this.hitstop = 0;
    this.fighters = this.fighters.map((f) => ({ ...spawn(f.id, f.side), wins: f.wins, ult: f.ult, special: f.special, mate: f.mate, called: f.called, energy: Math.max(40, f.energy * 0.5), castId: f.castId })) as [Fighter, Fighter];
    this.buf = [{ action: null, ttl: 0, next: [] }, { action: null, ttl: 0, next: [] }];
    this.events.push({ type: 'round', n: this.round });
  }
}

function spawn(id: FighterId, side: Side): Fighter {
  return {
    id, side, x: side ? 2.2 : -2.2, y: 0, vx: 0, vy: 0, face: side ? -1 : 1, hp: 100, energy: 45, ult: 0, state: 'idle', t: 0, dur: 0,
    law: null, power: 1, countered: false, combo: 0, struck: false, guardT: 9, dilate: 0, invuln: 0, juggled: 0, castId: 0, wins: 0, walled: false, startX: 0,
    tip: 0, drift: 0, driftT: 0, stored: 0, recent: 0, used: [],
    special: false, still: 0, flip: 0, numb: 0, root: 0, loopT: 0, loopX: 0, shield: 0, mute: 0, less: 0, mate: null, called: false, emote: 0, form: 0, chain: [], landed: false, link: 0,
  };
}
