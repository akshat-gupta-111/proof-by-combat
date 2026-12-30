import { answerTo, type Input, type Law } from '../sim/types';
import type { Fight } from '../sim/fight';
import { bossWants } from './boss';
import { SpiritSense } from './spirit';
import { combosOf, type Combo } from '../sim/combos';
import { PLAIN, type Temper } from '../meta/nature';
import { BRAIN, DT, GIANT, GRIP, MOVES, PULSES, VERBOX, WALL } from '../sim/tuning';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** What the CPU remembers about how a human plays; persists across matches. */
export interface Habits { force: number; field: number; frame: number; jump: number; guard: number }
export const newHabits = (): Habits => ({ force: 1, field: 1, frame: 1, jump: 1, guard: 1 });

export interface BotSkill { reaction: number; counter: number; parry: number; guard: number; dodge: number; tempo: number; mash: number; reads: boolean }

/** level 0 (first ever match) … 9. Skill comes only from reaction time and decisions: no stat cheating. */
export function skillFor(level: number): BotSkill {
  const k = Math.min(1, Math.max(0, level / 9));
  return {
    reaction: lerp(0.62, 0.24, k), counter: lerp(0.03, 0.62, k), parry: lerp(0, 0.38, k), guard: lerp(0.12, 0.72, k),
    dodge: lerp(0.15, 0.7, k), tempo: lerp(1.05, 0.26, k), mash: lerp(3.6, 9.5, k), reads: level >= 3,
  };
}

type Plan = 'approach' | 'retreat' | 'hold' | 'press' | 'cast' | 'jumpin';
interface Reaction { at: number; kind: 'counter' | 'guard' | 'parry' | 'jump' | 'away' | 'into'; law?: Law }

/**
 * Plays through the same Input interface as a human. It notices an attack only after its
 * reaction time and then rolls once for the right answer, so it is beatable by design.
 */
export class Bot {
  readonly skill: BotSkill;
  private spirit = new SpiritSense();
  private plan: Plan = 'hold';
  private planT = 0.4;
  private react: Reaction | null = null;
  private guardUntil = 0;
  private walk = { dir: 0, until: 0 };
  private now = 0;
  private seenCast = 0;
  private seenStrike = false; private seenAid = false;
  private mashT = 0;
  private combo = 0;
  private swapped = 0;
  private beat = -1; private inTime = false;
  private dive = -1; private pressT = 0; private wave = 0; private hop = false; private offer = 0; private heed = false;
  private recipe: Combo | null = null; private want: Combo | null = null;

  constructor(readonly side: 0 | 1, readonly level: number, readonly habits: Habits, private rng: () => number = Math.random, /** the rival's personality; none, and it plays by the book */ readonly temper: Temper = PLAIN) {
    const k = skillFor(level), T = temper; this.skill = { ...k, guard: Math.min(0.92, k.guard * T.guard), counter: Math.min(0.85, k.counter * T.counter), parry: Math.min(0.6, k.parry * T.parry), tempo: k.tempo * T.tempo };
  }

  /** The law this player leans on, once there is enough evidence. */
  expected(): Law | null {
    const h = this.habits, n = h.force + h.field + h.frame;
    if (!this.skill.reads || n < 9) return null;
    const top = (['force', 'field', 'frame'] as const).reduce((a, b) => (h[b] > h[a] ? b : a));
    return h[top] / n > 0.45 ? top : null;
  }

  think(s: Fight): Input {
    const inp = this.decide(s), me = s.fighters[this.side];
    // with left and right swapped, a good fighter works out what is happening, late
    this.swapped = me.flip > 0 ? this.swapped + DT : 0;
    if (this.level >= 3 && this.swapped > this.skill.reaction * 2) inp.move = -inp.move;
    return inp;
  }

  private decide(s: Fight): Input {
    const inp: Input = { move: 0, guard: false };
    this.now += DT;
    if (s.clash) {
      this.mashT -= DT * this.skill.mash * lerp(0.75, 1.25, this.rng());
      if (this.mashT <= 0) { this.mashT = 1; inp.mash = true; }
      return inp;
    }
    if (s.phase !== 'fight') { this.react = null; return inp; }
    // held by the neck: read the buttons and press them, at a human pace and not always right
    const g = s.boss.grip;
    if (g && this.side === 0) { this.pressT -= DT; if (g.t < 0.7) this.pressT = lerp(0.7, 0.3, this.level / 9); else if (this.pressT <= 0) { this.pressT = lerp(0.95, 0.4, this.level / 9) * lerp(0.8, 1.4, this.rng()); const k = this.rng() < lerp(0.72, 0.95, this.level / 9) ? g.keys[g.n] : 'strike'; if (k === 'strike') inp.strike = true; else inp.law = k; } return inp; }
    const me = s.fighters[this.side], op = s.other(me), k = this.skill;
    const dx = op.x - me.x, dist = Math.abs(dx), to = Math.sign(dx) || 1;
    const p = this.rng, big = bossWants(s, me, p);
    if (big) return { ...inp, ...big };

    if (this.spirit.wants(s, me, this.level, p)) { inp.ult = true; return inp; }

    /* --- notice things, late --- */
    if (op.castId !== this.seenCast && (op.state === 'cast' || op.state === 'ultcast' || op.state === 'spcast')) {
      this.seenCast = op.castId;
      const at = this.now + k.reaction * lerp(0.85, 1.25, p());
      if (op.state === 'ultcast' || op.state === 'spcast') this.react = p() < k.guard + 0.15 ? { at, kind: 'guard' } : null;
      else if (op.law && !op.countered) {
        const bonus = this.expected() === op.law ? 0.22 : 0;
        if (p() < k.counter + bonus) this.react = { at, kind: 'counter', law: answerTo(op.law) };
        else if (p() < k.dodge) this.react = { at: Math.max(at, this.now + op.dur - 0.05), kind: op.law === 'field' ? 'away' : op.law === 'force' ? (p() < 0.5 ? 'jump' : 'guard') : 'jump' };
        else this.react = null;
      }
    }
    if (op.state === 'reach' && op.castId !== this.seenCast) { this.seenCast = op.castId; this.react = p() < k.dodge ? { at: this.now + Math.max(k.reaction, GRIP.windup - 0.06), kind: 'jump' } : null; }
    // a wave in the floor: jump as it arrives, or guard
    const q = s.entities.find((e) => e.kind === 'quake' && e.owner === op.side && !e.spent && e.amp < dist + 0.4);
    if (q) { if (this.wave !== q.id) { this.wave = q.id; this.hop = p() < k.dodge; if (!this.hop && p() < k.guard) this.guardUntil = this.now + 0.9; } if (this.hop && s.canAct(me) && (dist - q.amp) / GIANT.speed < 0.2) { this.hop = false; inp.jump = true; return inp; } }
    const striking = op.state === 'strike' && dist < 1.9;
    if (striking && !this.seenStrike) {
      const r = p();
      if (r < k.parry) this.react = { at: this.now + 0.03, kind: 'parry' };
      else if (r < k.parry + k.guard) this.react = { at: this.now + k.reaction * 0.55, kind: 'guard' };
    }
    this.seenStrike = striking;

    /* --- a teammate on the way in is as easy to see as an ultimate --- */
    const aid = s.aids[op.side]; if (aid && !this.seenAid) this.react = p() < k.guard + 0.15 ? { at: this.now + k.reaction * 0.6, kind: 'guard' } : this.react; this.seenAid = !!aid;

    /* --- the butterfly shows each dive in advance: guard that one, or not --- */
    if (op.shield > 0) {
      const v = s.entities.find((e) => e.kind === 'verbox' && e.owner === op.side && e.hits < VERBOX.dives);
      if (v && v.amp - v.t < Math.min(0.3, VERBOX.warn - k.reaction * 0.5) && this.dive !== v.hits && s.canAct(me)) { this.dive = v.hits; if (p() < k.guard) this.guardUntil = Math.max(this.guardUntil, this.now + 0.4); }
    } else this.dive = -1;

    /* --- resonance: tap on the beat, more reliably at higher levels --- */
    if (me.id === 'tesla') {
      const w = s.entities.find((e) => e.kind === 'resonance' && e.owner === me.side && !e.spent), b = w ? PULSES[w.hits] : undefined;
      if (w && b && w.hits > 0) {
        if (this.beat !== w.hits) { this.beat = w.hits; this.inTime = p() < lerp(0.25, 0.92, this.level / 9); }
        if (this.inTime && b.t - w.t < 0.1) { this.inTime = false; inp.strike = true; }
        return inp;
      }
      this.beat = -1;
    }
    // off balance: a good fighter stands still until it passes
    if (me.tip > 0 && this.level >= 2) { inp.guard = dist < 2.4; return inp; }

    if (this.react && this.now >= this.react.at) {
      const r = this.react;
      if (s.canAct(me)) {
        this.react = null;
        if (r.kind === 'counter') { if (s.threat(op)) inp.law = r.law; return inp; }
        if (r.kind === 'jump') { inp.jump = true; inp.move = to; return inp; }
        if (r.kind === 'away') this.walk = { dir: Math.abs(me.x) > WALL - 1.6 ? to : -to, until: this.now + 0.6 };
        if (r.kind === 'guard') this.guardUntil = this.now + (op.state === 'ultcast' ? 2.2 : op.state === 'spcast' || op.state === 'spdash' ? 1 : lerp(0.45, 0.8, p()));
        if (r.kind === 'parry') this.guardUntil = this.now + 0.22;
      } else if (this.now - r.at > 0.5) this.react = null;
    }
    if (this.now < this.guardUntil) { inp.guard = true; return inp; }
    /* --- a combo it has set its mind on: goes on only while every blow lands --- */
    if (this.recipe) {
      const c = this.recipe, n = me.chain.length;
      if (!n || n >= c.keys.length || me.chain.some((k, i) => k !== c.keys[i])) this.recipe = null;
      else { if (me.landed && me.struck && s.canAct(me)) { const k = c.keys[n]; if (k === 'strike') inp.strike = true; else inp.law = k; } return inp; }
    }
    if (this.now < this.walk.until) { inp.move = this.walk.dir; return inp; }

    /* --- the special: saved for an opening, or gambled on --- */
    if (s.canSpecial(me) && s.canAct(me) && me.y <= 0 && dist < 5.6 && op.y < 0.6 && op.invuln <= 0 && op.state !== 'guard') {
      const open = op.state === 'recover' || op.state === 'cast' || op.state === 'stagger' || op.state === 'frozen';
      if (p() < (open ? 0.004 + this.level * 0.006 : 0.0015)) { inp.special = true; return inp; }
    }

    /* --- the arena: off the mark when something comes down, and onto the spot that helps --- */
    const h = s.home.now;
    if (h) {
      if (this.offer !== h.id) { this.offer = h.id; this.heed = h.kind === 'down' ? p() < k.dodge : p() < 0.45 + this.level * 0.05; }
      if (this.heed && h.kind === 'down' && h.at[this.side] && h.t > k.reaction && Math.abs(me.x - h.x[this.side]) < 1) { const away = Math.sign(me.x - h.x[this.side]) || -to; inp.move = Math.abs(h.x[this.side]) > WALL - 1.3 ? -Math.sign(me.x) : away; return inp; }
      if (this.heed && h.kind === 'spot' && s.home.helps(me) && h.t > k.reaction && dist > 1.3 && me.y <= 0) { const d = h.x[0] - me.x; inp.move = Math.abs(d) > 0.35 ? Math.sign(d) : 0; return inp; }
    }
    /* --- neutral game --- */
    this.planT -= DT;
    if (this.planT <= 0) this.choose(s, dist);
    if (!s.canAct(me)) return inp;

    const helpless = op.state === 'frozen' || op.state === 'stagger' || op.dilate > 0;
    if ((helpless || me.shield > 0) && this.level > 0) this.plan = 'press';
    switch (this.plan) {
      case 'approach': inp.move = dist > 1.5 ? to : 0; if (dist < 1.5) { this.plan = 'press'; this.planT = 0.5; } break;
      case 'retreat': inp.move = Math.abs(me.x) > WALL - 0.4 ? 0 : -to; break;
      case 'jumpin': if (me.state !== 'air') inp.jump = dist > 1.2; else if (dist < 1.4 && me.vy < 1) inp.strike = true; inp.move = to; break;
      case 'press':
        if (dist > 1.35) inp.move = to;
        else if (op.state !== 'down' && op.state !== 'getup') {
          // lower levels drop their combos
          if (me.state === 'strike') { if (me.struck && this.combo > 0) { this.combo--; inp.strike = true; } }
          else {
            inp.strike = true; const can = combosOf(me.id).filter((c) => me.energy >= c.cost); this.recipe = null; this.want = this.level >= 2 && can.length && p() < this.level * 0.05 ? can[Math.floor(p() * can.length)] : null;
            this.combo = p() < 0.25 + this.level * 0.09 ? 2 : p() < 0.5 ? 1 : 0; if (p() > 0.55) this.planT = 0; }
        }
        if (me.state === 'strike' && this.want) { this.recipe = this.want; this.want = null; }
        break;
      case 'cast': {
        if (me.ult >= 100 && op.y <= 0 && p() < 0.5) { inp.ult = true; this.plan = 'hold'; break; }
        const law = this.pickLaw(s, dist);
        if (law && me.energy >= MOVES[me.id][law].cost) inp.law = law;
        this.plan = 'hold';
        break;
      }
      case 'hold': inp.move = 0; break;
    }
    return inp;
  }

  private pickLaw(s: Fight, dist: number): Law | null {
    const me = s.fighters[this.side], p = this.rng;
    const b = BRAIN[me.id], fit = (l: Law) => (dist >= b[l][0] && dist <= b[l][1] ? 1.2 : 0.2);
    const w: Record<Law, number> = { force: fit('force'), field: fit('field') * (me.id === 'noether' ? 0.7 + me.recent * 0.05 : 0.85), frame: fit('frame') };
    // a strong CPU leads with the law that beats your favourite
    if (this.temper.love) w[this.temper.love] *= 1.5;
    const fav = this.expected();
    if (fav) w[answerTo(fav)] *= 1.8;
    let r = p() * (w.force + w.field + w.frame);
    for (const l of ['force', 'field', 'frame'] as const) { r -= w[l]; if (r <= 0) return l; }
    return 'force';
  }

  private choose(s: Fight, dist: number): void {
    const me = s.fighters[this.side], p = this.rng, k = this.skill;
    this.planT = k.tempo * lerp(0.7, 1.5, p());
    const rich = me.energy / 100, z = BRAIN[me.id].zone, T = this.temper, heat = me.hp < 34 ? T.hurt : 1;
    const w: [Plan, number][] = [
      ['approach', (dist > 2 ? lerp(1.4, 0.8, z) : 0.3) * T.approach * heat],
      ['retreat', ((dist < 2.4 ? lerp(0.35, 0.9, z) : lerp(0.05, 0.25, z)) * T.retreat) / heat],
      ['hold', lerp(0.9, 0.12, this.level / 9) * T.hold],
      ['press', dist < 1.9 ? 1.6 * T.press * heat : 0],
      ['jumpin', dist > 1.8 && dist < 3.6 ? 0.35 * T.jump : 0],
      ['cast', me.ult >= 100 ? 2 : me.mute > 0 ? 0 : me.energy < 28 ? 0 : rich * lerp(1.4, 1.9, z) * lerp(0.75, 1.2, this.level / 9) * T.cast],
    ];
    let r = p() * w.reduce((a, x) => a + x[1], 0);
    for (const [pl, q] of w) { r -= q; if (r <= 0) { this.plan = pl; return; } }
  }
}
