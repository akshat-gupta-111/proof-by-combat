/** Visual tiers. The governor drops the glow first, then resolution, then features, and climbs back only when there is clear headroom. */
export interface Tier { shadow: number; mirror: number; textures: boolean; post: boolean; /** steps of a ray through the fog, share of the motes, and cloth */ fog: number; motes: number; grass: number }
// fog: 18 at most, see haze.ts
export const TIERS: Tier[] = [
  { shadow: 0, mirror: 0, textures: false, post: false, fog: 6, motes: 0.4, grass: 0.35 },
  { shadow: 1024, mirror: 0.3, textures: true, post: false, fog: 8, motes: 0.7, grass: 0.6 },
  { shadow: 2048, mirror: 0.42, textures: true, post: false, fog: 12, motes: 1, grass: 1 },
  { shadow: 2048, mirror: 0.55, textures: true, post: true, fog: 18, motes: 1, grass: 1 },
];

export class Governor {
  tier: number; dpr: number; locked = false;
  /** Nobody is fighting right now. Only then may shadows go or come back: every material is compiled again, which stops the picture for a moment, and an online rival's as well. */
  calm = true;
  private readonly maxDpr: number; private avg = 16; private since = 0; private ceiling = TIERS.length - 1;
  constructor() {
    const coarse = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
    this.maxDpr = Math.min(devicePixelRatio || 1, 2);
    this.dpr = Math.min(this.maxDpr, coarse ? 1.25 : 1.5); // phones start light; the governor raises it when there is headroom
    this.tier = coarse || cores <= 4 ? 1 : 3;
  }
  get now(): Tier { return TIERS[this.tier]; }
  get ms(): number { return this.avg; }
  /** returns true when something changed and the stage must reconfigure */
  sample(ms: number): boolean {
    if (this.locked || ms > 120) return false;
    this.avg += (ms - this.avg) * 0.05; this.since += ms;
    if (this.since < 1100) return false;
    if (this.avg > 19.5) {
      this.since = 0; this.avg = 17;
      if (this.now.post) { this.tier--; this.ceiling = this.tier; } // glow is the first thing to go: a sharp picture matters more
      else if (this.dpr > 1.05) this.dpr = Math.max(1, this.dpr * 0.82);
      else if (this.tier > 1 || (this.tier === 1 && this.calm)) { this.tier--; this.ceiling = this.tier; } // don't bounce back into a tier that failed
      else if (this.dpr > 0.6) this.dpr = Math.max(0.6, this.dpr * 0.85);
      else return false;
      return true;
    }
    if (this.avg < 17.4 && this.since > 9000) {
      this.since = 0;
      if (this.tier < this.ceiling && this.dpr >= 1 && (this.tier > 0 || this.calm)) { this.tier++; return true; }
      if (this.dpr < this.maxDpr - 0.02) { this.dpr = Math.min(this.maxDpr, this.dpr * 1.1); return true; }
    }
    return false;
  }
}
