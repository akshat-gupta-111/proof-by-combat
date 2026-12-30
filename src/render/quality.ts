/** Visual tiers. The governor drops the glow first, then resolution, then features, and climbs back only when there is clear headroom. A change of tier must never need a new shader program: that would freeze the picture in the middle of a fight. */
export interface Tier { shadow: number; mirror: number; textures: boolean; post: boolean; /** steps of a ray through the fog, share of the motes, and cloth */ fog: number; motes: number; grass: number; /** shadows and floor reflections take turns: each is drawn every second frame */ turns: boolean }
export const TIERS: Tier[] = [
  { shadow: 0, mirror: 0, textures: false, post: false, fog: 6, motes: 0.4, grass: 0.35, turns: true },
  { shadow: 1024, mirror: 0.3, textures: true, post: false, fog: 8, motes: 0.7, grass: 0.6, turns: true },
  { shadow: 2048, mirror: 0.42, textures: true, post: false, fog: 12, motes: 1, grass: 1, turns: false },
  { shadow: 2048, mirror: 0.55, textures: true, post: true, fog: 18, motes: 1, grass: 1, turns: false },
];
const KEY = 'proof-by-combat/quality', TOP = TIERS.length - 1;
/** graphics built into the processor, and phones: they start at a light tier and may climb */
export const modest = (gpu: string): boolean => /intel(?!.*\barc\b)|\buhd\b|iris|hd graphics|mali|adreno|powervr|swiftshader|basic render|llvmpipe|radeon(\(tm\))? (vega \d+ )?graphics/i.test(gpu);

export class Governor {
  tier: number; dpr: number; locked = false;
  private readonly maxDpr: number; private avg = 16; private since = 0; private rest = 0; private ceiling = TOP; /** a resolution that was too slow in this visit is not tried again */ private roof = 9; /** the last drop in resolution, until it is known whether it helped */ private trial: { dpr: number; ms: number } | null = null; private busy = false;
  constructor(gpu = '') {
    const coarse = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4, light = coarse || cores <= 4 || modest(gpu);
    this.maxDpr = Math.min(devicePixelRatio || 1, 2);
    this.dpr = Math.min(this.maxDpr, coarse ? 1.25 : light ? 1 : 1.5); // phones start light; the governor raises it when there is headroom
    this.tier = light ? 1 : TOP;
    // what suited this device last time
    try { const [t, d] = JSON.parse(localStorage.getItem(KEY) ?? '[]') as number[]; if (TIERS[t] && d >= 0.6 && d <= 2) { this.tier = t; this.dpr = Math.min(this.maxDpr, Math.max(d, 0.75)); } } catch { /* private window, or a damaged entry */ }
  }
  get now(): Tier { return TIERS[this.tier]; }
  get ms(): number { return this.avg; }
  private down(): boolean {
    if (this.now.post) { this.tier--; this.ceiling = this.tier; } // glow is the first thing to go: a sharp picture matters more
    else if (this.dpr > 1.05) this.roof = this.dpr = Math.max(1, this.dpr * 0.82);
    else if (this.tier > 0) { this.tier--; this.ceiling = this.tier; } // don't bounce back into a tier that failed
    else if (this.dpr > 0.6 && !this.busy) { this.trial ??= { dpr: this.dpr, ms: this.avg }; this.roof = this.dpr = Math.max(0.6, this.dpr * 0.85); }
    else return false;
    return true;
  }
  private keep(): true { this.since = 0; this.rest = 500; try { localStorage.setItem(KEY, JSON.stringify([this.tier, +this.dpr.toFixed(2)])); } catch { /* it is only a hint for next time */ } return true; }
  /** Returns true when something changed and the stage must reconfigure. While an attack is on screen (`calm` false) only a picture that is really too slow is touched. */
  sample(ms: number, calm = true): boolean {
    if (this.locked || ms > 120) return false;
    if (this.rest > 0) { this.rest -= ms; return false; } // the frames right after a change say nothing
    this.avg += (Math.min(ms, 60) - this.avg) * 0.05; this.since += ms;
    if (this.since < 1100) return false;
    // fewer pixels and no faster: the time goes somewhere else, perhaps to another program. Then a blurred picture is a loss for nothing
    const t = this.trial; if (t) { this.trial = null; if (this.avg > t.ms * 0.92) { this.dpr = this.roof = t.dpr; this.busy = true; return this.keep(); } }
    if (this.avg > (calm ? 19.5 : 26)) {
      // far too slow: go straight to where it will run instead of stepping down again and again
      let n = this.avg > 32 ? 3 : this.avg > 25 ? 2 : 1, did = false; while (n-- > 0) did = this.down() || did;
      this.since = 0; this.avg = 17; return did && this.keep();
    }
    if (calm && this.avg < 17.4 && this.since > 9000) {
      this.since = 0;
      if (this.tier < this.ceiling && this.dpr >= 1) { this.tier++; return this.keep(); }
      const top = Math.min(this.maxDpr, this.roof); if (this.dpr < top - 0.02) { this.dpr = Math.min(top, this.dpr * 1.1); return this.keep(); }
    }
    return false;
  }
}
