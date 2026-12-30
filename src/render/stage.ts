import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { spiritBurst, spiritFlames } from '../spirit/fx';
import { comboBurst, comboFormulas } from '../combos/fx';
import { Fight } from '../sim/fight';
import type { EntityKind, Fighter, FighterId, GameEvent, Law, Side, State } from '../sim/types';
import { LAWS, LAW_COLOR } from '../meta/laws';
import { Arena, type Sky } from './arena';
import { detail } from './toon';
import { FighterView } from './fighterView';
import { loadFighter, type FighterModel } from './model';
import { PropWorld } from './physics';
import { Mirror } from './mirror';
import { BIG, Director } from './director';
import { Entrance } from '../boss/entrance';
import { Mantra, SHOW } from '../boss/body';
import { Finisher, GAG_START } from './finisher';
import { Helper } from './helper';
import { Cutscene } from './cutscene';
import { GuptaKit } from './gupta';
import { Arms } from './arms';
import { Post } from './post';
import { Governor } from './quality';
import type { Playing } from '../story/tale';
import { CYAN, FIRE, glsl, HUES, ICE, Vfx, VIOLET } from './vfx';

const LAW_HUE: Record<Law, number[]> = { force: FIRE, field: VIOLET, frame: CYAN };

/** colour of the ground ring each landing leaves behind */
/** nothing important is happening: a good moment to change the picture quality */
const CALM: ReadonlySet<State> = new Set(['idle', 'move', 'guard', 'win', 'dead']);
const GLOW: Partial<Record<EntityKind, number>> = { search: 0x4ab8ff, singularity: 0xa66bff, water: 0x6ad8ff, sea: 0x4aa8ff, wave: 0xff7ac8, glow: 0x6af07a, rotor: 0xa88aff, coil: 0xc8b8ff, burst: 0xffcf5a, symmetry: 0xffe08a, nobel: 0xffd24a, mirrors: 0xffc04a, eclipse: 0x7a96ff, circle: 0x7a96ff, pull: 0xffa53a, bees: 0xffc22a, smoke: 0x84e8a4, kit: 0x84e8a4, om: 0xffc44a, limbs: 0xffc44a, peak: 0xffb050, heads: 0xff5a2a, maya: 0xffa050, quake: 0xff8a3a, radiation: 0xffa050, horizon: 0xc58bff, drag: 0xc58bff, evaporate: 0xc58bff, series: 0xff6a8c, taxicab: 0xffc45a, fraction: 0xff8aa0, pages: 0xff8aa0 };

/** Owns the renderer, camera and everything visible. Reads the sim, never writes to it. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
  private arena: Arena; private vfx: Vfx; private film: Cutscene; private entrance: Entrance; private mantra: Mantra; private helper: Helper; readonly finisher: Finisher; /** seconds into the final boss's arrival, or null */ entering: number | null = null; private filming = false; private kit = new GuptaKit(); private arms!: Arms; private glow = 0; private models = new Map<FighterId, FighterModel[]>(); private warm = new Map<FighterId, number>();
  private views: FighterView[] = [];
  /** the teammates, out of sight until they are called; `out` is the time left to get away after a blocked blow */
  private mates: ({ v: FighterView; p: Fighter; out: number } | null)[] = [null, null];
  readonly director = new Director(this.cam); private clock = 0; private aspect = 1;
  private overlay: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private invert: THREE.Mesh;
  private lines = 0; private flash = 0; private flashColor = new THREE.Color(1, 1, 1); private inv = 0; private dim = 0;
  gov!: Governor; private mirror = new Mirror(); private post = new Post(); private bodies = new PropWorld(); private gravity = 1; private w = 1; private h = 1;
  set menu(v: boolean) { this.director.menu = v; }
  /** frame only the player's fighter while they choose one */
  set solo(v: boolean) { this.director.solo = v; }
  /** a story scene: it moves the camera and brings its own things */
  playing: Playing | null = null; readonly shelf = new THREE.Group(); private played = false;
  act(i: Side, pose: FighterView['act']): void { if (this.views[i]) this.views[i].act = pose; }
  get reduced(): boolean { return this.director.reduced; }

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    const gl = this.renderer.getContext(), named = gl.getExtension('WEBGL_debug_renderer_info'); this.gov = new Governor(String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
    const sm = this.renderer.shadowMap; sm.enabled = true; sm.type = THREE.PCFShadowMap; sm.autoUpdate = false;
    this.arena = new Arena(this.scene, this.mirror); this.vfx = new Vfx(this.scene, this.bodies); this.film = new Cutscene(this.scene, glsl, this.vfx.emit); this.entrance = new Entrance(this.scene, glsl, this.vfx.emit); this.mantra = new Mantra(this.scene); this.helper = new Helper(this.scene); this.finisher = new Finisher(this.scene, this.vfx.emit);
    this.bodies.onBreak = (x, y) => { this.vfx.dust(x, 9, 4, y); this.vfx.sparks(x, y, 8, 6, [0xe0a060, 0xb87838, 0xffe0a8]); this.onSmash(); };
    const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.overlay = new THREE.Mesh(tri, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { l: { value: 0 }, f: { value: new THREE.Vector4() }, t: { value: 0 }, asp: { value: 1 } },
      vertexShader: 'varying vec2 p; void main(){p=position.xy; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform float l,t,asp; uniform vec4 f; varying vec2 p; float h(float x){return fract(sin(x*91.7)*4375.5);}
        void main(){ vec2 q=p*vec2(max(asp,1.),1.); float r=length(q), a=atan(q.y,q.x)*18.; float s=floor(t*18.); float i=floor(a), w=abs(fract(a)-.5);
        float e=h(i+s*7.3); float ln=step(1.55-l*.85-e*.55,r)*step(w,.42*smoothstep(.5,1.9,r)*e+.04)*step(.35,e)*step(.001,l);
        vec4 c=vec4(1.,1.,1.,ln*.85); gl_FragColor=mix(c,vec4(f.rgb,1.),f.a); }`,
    }));
    this.overlay.frustumCulled = false; this.overlay.renderOrder = 50;
    // one-frame manga "impact" negative, done with blending instead of a post pass
    this.invert = new THREE.Mesh(tri, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.ZeroFactor, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }));
    this.invert.frustumCulled = false; this.invert.renderOrder = 51; this.invert.visible = false;
    this.scene.add(this.overlay, this.invert, this.shelf);
    this.resize();
    this.arms = new Arms(this.scene);
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement!);
  }

  /** a second, independently posed copy for mirror matches; geometry and textures stay shared */
  private twin(m: FighterModel): FighterModel {
    const root = clone(m.root) as THREE.Group, bones = {} as FighterModel['bones']; let shadow!: THREE.SkinnedMesh; const cel = m.cel.clone() as FighterModel['cel'];
    cel.userData = { rim: m.cel.userData.rim, flash: { value: new THREE.Vector4(1, 1, 1, 0) }, gold: { value: 0 }, aura: { value: 0 }, wake: { value: 0 }, rest: m.cel.userData.rest };
    cel.onBeforeCompile = (s, r) => { m.cel.onBeforeCompile(s, r); s.uniforms.uFlash = cel.userData.flash; s.uniforms.uGold = cel.userData.gold; s.uniforms.uAura = cel.userData.aura; s.uniforms.uWake = cel.userData.wake; };
    root.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name as keyof typeof bones] = o as THREE.Bone; const k = o as THREE.SkinnedMesh; if (k.isSkinnedMesh) { if (k.material === m.cel) k.material = cel; if (k.material === m.shadow.material) shadow = k; } });
    return { root, bones, cel, shadow };
  }
  private all(): FighterModel[] { return [...this.models.values()].flat(); }

  /** Download everybody in a match, teammates too. Whoever is in it twice gets a second body. Nothing on screen changes until `attach`. */
  async fetch(...who: (FighterId | null)[]): Promise<void> {
    const all = who.filter((id) => id !== null), ids = [...new Set(all)], got = await Promise.all(ids.map(loadFighter));
    ids.forEach((id, i) => {
      let c = this.models.get(id); const n = all.filter((q) => q === id).length, add = (m: FighterModel) => { m.root.visible = false; this.scene.add(m.root); c!.push(m); };
      if (!c) { this.models.set(id, (c = [])); add(got[i]); } while (c.length < n) add(this.twin(got[i]));
    });
    this.configure();
  }
  /** Is this match ready to start without a loading pause? */
  ready(...who: (FighterId | null)[]): boolean { return who.every((id) => id === null || this.warm.has(id)); }
  /** Draw everything the match can show once, behind the versus card, so nothing is first used mid-fight. */
  warmUp(...who: (FighterId | null)[]): void {
    this.helper.build(this.arena.home); const ids = [...new Set(who)].filter((id): id is FighterId => id !== null && (this.warm.get(id) ?? 0) < this.models.get(id)!.length); if (!ids.length) return;
    // both of them, when somebody meets themselves, and the simple shadow that only the lowest tier shows
    for (const id of ids) { const all = this.models.get(id)!; for (const m of all) { m.root.visible = true; m.shadow.userData.was = m.shadow.visible; m.shadow.visible = true; } this.warm.set(id, all.length); }
    // the programs for reflections and glow too, even if this tier does without them: a later tier may not
    this.warming = true; if (!this.gov.now.mirror) this.mirror.configure(0.1, this.w, this.h); if (!this.post.on) { this.post.on = true; this.post.resize(64, 64); }
    this.invert.visible = this.overlay.visible = true; this.arena.dim = 0.5;
    const tex = this.vfx.prewarm(ids, () => this.draw(), (['force', 'field', 'frame', 'ult', 'special'] as const).flatMap((l) => ids.map((id): [string, string] => [LAWS[`${id}.${l}`].formula, LAW_COLOR[l]])).concat(comboFormulas(ids)));
    this.arms.prewarm(ids, (id) => this.models.get(id)![0], () => this.draw()); this.film.prewarm(ids, () => this.draw()); if (ids.includes('ravan')) { this.entrance.prewarm(() => this.draw()); this.mantra.prewarm(() => this.draw()); } if (ids.includes('gupta')) this.kit.prewarm(this.models.get('gupta')![0], () => this.draw());
    this.helper.prewarm(this.arena.home, () => this.draw()); tex.push(...this.finisher.prewarm(ids, () => this.draw()));
    if (!this.reduced) for (const w of ['KRAK!', 'BAM!', 'WHAM!']) for (const c of ['#ff5a36', LAW_COLOR.force, LAW_COLOR.field, LAW_COLOR.frame]) tex.push(this.vfx.lettering(w, c));
    if (!this.reduced) tex.push(this.vfx.lettering('BOOM!', LAW_COLOR.ult), this.vfx.lettering('BOOM!', LAW_COLOR.special));
    for (const t of tex) this.renderer.initTexture(t);
    this.invert.visible = false; this.arena.dim = 0; for (const id of ids) for (const m of this.models.get(id)!) { m.root.visible = false; m.shadow.visible = m.shadow.userData.was as boolean; }
    this.views.forEach((v) => (v.model.root.visible = true)); this.warming = false; this.resize();
  }
  private inside = false; /** steps of the great change that have been marked with a burst */ private burst = 0;
  get place(): { name: string; place: string } { return this.arena.venue; }

  /** move to a scientist's home ground, under one of the player's skies */
  setVenue(id: FighterId, sky: Sky): void { this.arena.use(id); this.arena.setSky(sky); this.bodies.theme(this.arena.venue.props); this.post.punch = this.arena.look.punch; }
  onSmash: () => void = () => {};
  setGravity(g: number): void { this.gravity = g; this.bodies.gravity = g; for (const v of this.views) v.gravity = g; }

  /** `aura` is how far the player's experience shows on side 0, see STAGES in exp.ts */
  attach(f: Fight, gold = false, aura = 0): void {
    this.kit.strip(); this.arms.clear(); this.glow = aura;
    for (const m of this.all()) m.root.visible = false;
    const used = new Map<FighterId, number>(), next = (id: FighterId): FighterModel => { const c = this.models.get(id)!, n = used.get(id) ?? 0; used.set(id, n + 1); return c[Math.min(n, c.length - 1)]; };
    this.views = f.fighters.map((p) => { const m = next(p.id); m.root.visible = true; m.cel.userData.gold.value = gold && p.side === 0 ? 1 : 0; m.cel.userData.aura.value = p.side || p.id === 'ravan' ? 0 : p.id === 'gupta' ? aura : aura ? 20 + aura : 0; const v = new FighterView(m); v.gravity = this.gravity; v.reset(p); return v; });
    this.mates = f.fighters.map((p) => {
      if (!p.mate) return null; const m = next(p.mate), v = new FighterView(m), q = new Fight(p.mate, p.mate).fighters[p.side]; m.cel.userData.gold.value = m.cel.userData.aura.value = 0; v.reset(q); return { v, p: q, out: 0 };
    });
    this.bodies.reset();
    this.vfx.clear(); this.helper.clear(); this.finisher.clear(); this.mantra.hide(); this.director.reset(); this.lines = this.flash = 0;
  }

  private resize(): void {
    const b = this.canvas.parentElement!.getBoundingClientRect(); this.w = Math.max(1, b.width); this.h = Math.max(1, b.height);
    this.renderer.setPixelRatio(this.gov.dpr); this.renderer.setSize(this.w, this.h, false);
    this.post.on = this.gov.now.post; this.post.resize(this.renderer.domElement.width, this.renderer.domElement.height);
    this.mirror.configure(this.gov.now.mirror, this.w * this.gov.dpr, this.h * this.gov.dpr);
    this.arena.setAir(this.gov.now.fog, this.gov.now.motes, this.gov.now.grass, this.w * this.gov.dpr, this.h * this.gov.dpr); this.aspect = this.w / this.h; this.cam.aspect = this.aspect; this.cam.updateProjectionMatrix(); this.overlay.material.uniforms.asp.value = this.aspect;
  }

  /** Apply the current quality tier. */
  private configure(): void {
    const q = this.gov.now; this.arena.setShadow(q.shadow); detail.uDetail.value = q.textures ? 1 : 0;
    detail.uDot.value = q.textures ? 4.5 * this.gov.dpr : 0;
    for (const m of this.all()) m.shadow.visible = q.shadow === 0;
  }
  stats() { const i = this.renderer.info.render; return { post: this.post.on, calls: i.calls, tris: i.triangles, dpr: +this.gov.dpr.toFixed(2), tier: this.gov.tier, avgMs: +this.gov.ms.toFixed(1), programs: this.renderer.info.programs?.length }; }

  onEvent(e: GameEvent, f: Fight): void {
    const v = this.vfx; this.director.onEvent(e, f);
    switch (e.type) {
      case 'flex': { const p = f.fighters[e.side]; v.ring(p.x, 0, 2.6, 0xffc23a, { life: 0.6 }); for (let i = 0; i < 14; i++) v.aura(p.x + (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.6, HUES.ravan); break; }
      case 'seal': { const p = f.fighters[e.side]; v.ring(p.x, 1.2, 2, 0xffd24a, { face: true, life: 0.5 }); v.sparks(p.x, 1.15, 26, 9, [0xffffff, 0xffe08a, 0xffb02a]); break; }
      case 'reborn': { const p = f.fighters[e.side]; v.ring(p.x, 0, 5, 0xff3a2a, { life: 0.9 }); v.ring(p.x, 1.4, 3, 0xffc23a, { face: true, life: 0.6 }); v.sparks(p.x, 1.4, 50, 13, HUES.ravan); v.crack(p.x, 2.4); this.flashColor.set(0xff5a3a); this.flash = 0.6; break; }
      case 'form': { const p = f.fighters[e.side]; v.ring(p.x, 1.4, 3.6, 0xffc23a, { face: true, life: 0.6 }); v.sparks(p.x, 1.4, 40, 11, HUES.ravan); this.flashColor.set(0xffb050); this.flash = 0.35; break; }
      case 'wake': this.burst = 0; v.dust(f.fighters[1].x, 14, 4); break;
      case 'wakeEnd': { const p = f.fighters[1]; v.ring(p.x, 0, 6, 0xffa03a, { life: 0.7 }); v.crack(p.x, 5); v.dust(p.x, 24, 9); this.bodies.blast(p.x, 0.4, 16, 8); this.director.punch(p.face, 1); this.lines = 1; break; }
      case 'reach': { const p = f.fighters[e.side]; v.ring(p.x, 1.2, 2, 0xff3a2a, { face: true, life: 0.5 }); break; }
      case 'grab': { const p = f.fighters[e.side]; this.punch(0xff5a3a, 0.45); this.lines = 1; v.crack(p.x, 2.6); this.director.punch(p.face, 0.8); break; }
      case 'gripkey': { const p = f.fighters[1], o = f.fighters[0]; v.sparks(o.x - p.face * 0.1, o.y + 1.5, e.ok ? 12 : 4, e.ok ? 7 : 3, e.ok ? [0xffffff, 0xffe08a, 0x6fd8ff] : [0x8a80a8, 0x6a6088]); this.director.shake(e.ok ? 0.3 : 0.15); break; }
      case 'gripend': { const o = f.fighters[0]; if (e.free) { this.inv = 0.07; this.lines = 1.1; this.punch(0xffffff, 0.6); v.ring(o.x, o.y + 1.4, 3.4, 0xffe08a, { face: true, life: 0.45 }); v.sparks(o.x, o.y + 1.4, 34, 12, [0xffffff, 0xffe08a, 0x6fd8ff]); } else { this.lines = 1.2; this.director.punch(f.fighters[1].face, 1.3); } break; }
      case 'giant': { const p = f.fighters[e.side]; v.dust(p.x, 20, 6); v.ring(p.x, 0, 4, 0xff7a3a, { life: 0.6 }); break; }
      case 'cast': {
        const p = f.fighters[e.side], L = LAWS[`${p.id}.${e.law}`];
        v.formula(L.formula, LAW_COLOR[e.law], p.x * 0.35, 2.55);
        v.ring(p.x, 0, 1.7, new THREE.Color(LAW_COLOR[e.law]).getHex(), { life: 0.45 }); v.dust(p.x, 7, 3.2);
        if (p.id === 'newton' || p.id === 'archimedes') { v.crack(p.x, 1.9); v.debrisBurst(p.x, 5, 4); }
        break;
      }
      case 'assist': { const p = f.fighters[e.side], a = f.aids[e.side], x = a?.x ?? p.x; v.ring(x, 0, 2.2, HUES[e.who][1], { life: 0.5 }); v.dust(x, 12, 5); v.sparks(x, 1.1, 14, 7, HUES[e.who], p.face); this.lines = 0.7; break; }
      case 'release': { const p = f.fighters[e.side]; v.sparks(p.x + p.face * 0.8, 1.3, 10, 6, LAW_HUE[e.law], p.face); if (e.law === 'force') { this.lines = 1; v.dust(p.x, 12, 6); v.ring(p.x, 1.2, 2.2, 0xffffff, { face: true, life: 0.3 }); } break; }
      case 'ultcast': { const p = f.fighters[e.side]; this.lines = 1.2; v.formula(LAWS[`${p.id}.ult`].formula, LAW_COLOR.ult, p.x + p.face * 0.6, 2.75, 3.4); this.punch(0xffffff, 0.8); break; }
      case 'specialcast': { const p = f.fighters[e.side]; this.lines = 1.2; v.formula(LAWS[`${p.id}.special`].formula, LAW_COLOR.special, p.x + p.face * 0.6, 2.75, 3.4); this.punch(0xffd8e8, 0.5); break; }
      case 'scene': v.clear(); this.punch(0xffffff, 1); this.inv = 0; this.lines = 0; break;
      case 'sceneEnd': v.clear(); this.punch(0xffffff, 1); break;
      case 'heal': v.sparks(f.fighters[e.side].x, 1.2, 1, 3, HUES.sushruta); break;
      case 'ultfire': this.lines = 1; break;
      case 'counter': { const p = f.fighters[e.side], o = f.other(p); this.inv = 0.07; this.lines = 1.1; v.ring(o.x, 1.2, 3.4, new THREE.Color(LAW_COLOR[e.law]).getHex(), { face: true, life: 0.5 }); v.sparks(o.x, 1.4, 26, 11, LAW_HUE[e.law]); break; }
      case 'hit': {
        this.views[e.side]?.impact(e.heavy, e.dmg, e.dir, f.fighters[e.side].face); const ult = /\.(ult|special)$/.test(e.key);
        v.star(e.x, e.y, ult ? 3.2 : e.heavy ? 2 : 1.1, HUES[f.fighters[e.by].id][1], e.dir);
        if (e.heavy) this.arena.gust(e.x, ult ? 1 : 0.6); if (e.heavy) this.bodies.blast(e.x, 0.9, 3 + e.dmg * 0.34, ult ? 8 : 5);
        v.sparks(e.x, e.y, e.heavy ? 24 : 9, e.heavy ? 11 : 6.5, HUES[f.fighters[e.by].id], e.dir); v.ring(e.x, e.y, e.heavy ? 2.1 : 1, 0xffffff, { face: true, life: 0.24 });
        if (e.heavy) { const id = f.fighters[e.by].id, w = ult ? 'BOOM!' : id === 'tesla' && e.key !== 'strike' ? 'ZZAP!' : e.key === 'archimedes.field' ? 'SPLASH!' : ['KRAK!', 'BAM!', 'WHAM!'][Math.floor(e.x * 7 + e.dmg + 99) % 3]; if (!this.reduced) v.word(w, e.key.endsWith('special') ? LAW_COLOR.special : ult ? LAW_COLOR.ult : e.key === 'strike' ? '#ff5a36' : LAW_COLOR[(e.key.split('.')[1] as Law) ?? 'force'] ?? '#ffc531', e.x + e.dir * 0.2, e.y + (ult ? 0.65 : 0.95), ult ? 3 : 2.3); }
        if (e.heavy) { v.crack(e.x, ult ? 5 : 2.8); v.debrisBurst(e.x, ult ? 34 : 11, ult ? 10 : 6, e.dir); v.dust(e.x, ult ? 26 : 12, ult ? 9 : 5); }
       
        if (ult || e.ko) { this.inv = 0.09; this.lines = 1.2; }
        break;
      }
      case 'block': v.sparks(e.x, e.y, 7, 5, ICE); v.ring(e.x, e.y, 0.9, 0x9fd8ff, { face: true, life: 0.2 }); break;
      case 'parry': v.sparks(e.x, e.y, 28, 10, [0xffffff, 0xffe9a0, 0xffc531]); v.ring(e.x, e.y, 2.6, 0xffe08a, { face: true, life: 0.4 }); this.punch(0xfff2c0, 0.4); break;
      case 'freeze': { const p = f.fighters[e.side]; v.ring(p.x, 1.1, 1.8, 0xffd060, { face: true, life: 0.5 }); break; }
      case 'wall': v.dust(e.x, 14, 6, 1); v.debrisBurst(e.x, 10, 6, -Math.sign(e.x)); this.bodies.blast(e.x - Math.sign(e.x) * 0.6, 1, 13, 4); break;
      case 'land': if (e.v > 3) { this.views[e.side]?.land(e.v); v.dust(f.fighters[e.side].x, 6, 2.6); } break;
      case 'impact': {
        const big = BIG.has(e.kind), soft = e.kind === 'glow' || e.kind === 'wave' || e.kind === 'smoke' || e.kind === 'om', hue = GLOW[e.kind] ?? 0xffb050; this.arena.gust(e.x, big ? 1 : 0.5); this.bodies.blast(e.x, 0.3, big ? 22 : soft ? 6 : 13, big ? 10 : 6.5);
        if (!soft) { v.crack(e.x, big ? 6 : 4); v.debrisBurst(e.x, big ? 30 : 16, big ? 10 : 7.5); } v.dust(e.x, big ? 26 : soft ? 6 : 16, big ? 9 : 6);
        v.ring(e.x, 0, big ? 7 : 3.4, hue, { life: 0.55 }); if (e.kind === 'annihilate' || e.kind === 'coil' || e.kind === 'mirrors') this.punch(0xffffff, 0.9); if (e.kind === 'singularity') v.sparks(e.x, 1.2, 26, 12, VIOLET);
        if (e.kind === 'nobel' || e.kind === 'symmetry') { this.punch(hue, 0.35); v.ring(e.x, 1.2, 5, hue, { face: true, life: 0.45 }); v.sparks(e.x, 1.4, 22, 12, HUES[f.fighters[e.owner].id]); }
        break;
      }
      case 'pulse': { const p = f.fighters[e.side]; if (e.ok) { v.ring(p.x, 1.2, 2.6 + e.n * 1.6, e.n > 1 ? 0xffd060 : 0x8ffff0, { face: true, life: 0.35 }); v.ring(p.x, 0, 4 + e.n * 1.6, 0xa88aff, { life: 0.45 }); v.dust(p.x, 8 + e.n * 4, 5 + e.n * 2); this.bodies.blast(p.x, 0.3, 5 + e.n * 5, 5); } else v.sparks(p.x, 1.3, 8, 4, [0x8a80a8, 0x6a6088]); break; }
      case 'link': { const p = f.fighters[e.side]; v.sparks(p.x + p.face * 0.6, 1.2, 8, 5, LAW_HUE[e.law], p.face); v.ring(p.x + p.face * 0.5, 1.2, 1.3, new THREE.Color(LAW_COLOR[e.law]).getHex(), { face: true, life: 0.25 }); break; }
      case 'combo': comboBurst(v, f, e); this.lines = 1.1; if (e.id === 'unify') { this.inv = 0.07; this.punch(0xffffff, 0.5); } this.director.punch(f.fighters[e.side].face, e.id === 'unify' ? 1.1 : 0.7); this.bodies.blast(e.x, 0.6, e.id === 'unify' ? 14 : 9, 6); break;
      case 'spirit': spiritBurst(v, f, e); if (e.what === 'break') { this.lines = 1.1; this.inv = 0.06; this.punch(0xffffff, 0.6); this.director.punch(f.fighters[e.side].face, 0.9); this.bodies.blast(f.fighters[e.side].x, 0.6, 12, 6); } else if (e.what === 'ignite') { this.lines = 0.9; this.punch(0xffb050, 0.35); this.director.punch(0, 0.6); } break;
      case 'topple': v.dust(f.fighters[e.side].x, 12, 5); v.ring(f.fighters[e.side].x, 0, 2, 0x8ffff0, { life: 0.4 }); break;
      case 'swap': for (const x of [e.from, e.to]) { v.ring(x, 1.1, 2.4, new THREE.Color(HUES[f.fighters[e.side].id][2]).getHex(), { face: true, life: 0.4 }); v.sparks(x, 1.2, 18, 8, HUES[f.fighters[e.side].id]); } this.lines = 0.8; break;
      case 'absorb': v.ring(e.x, e.y, 1.7, 0xffe08a, { face: true, life: 0.35 }); v.charge(f.fighters[e.side].x, 1.2, HUES.noether, 16); break;
      case 'clash': v.hush(); this.lines = 1; break;
      case 'clashEnd': this.punch(0xffffff, 0.9); { const m = (f.fighters[0].x + f.fighters[1].x) / 2; v.ring(m, 1.3, 5, 0xffffff, { face: true, life: 0.5 }); v.debrisBurst(m, 24, 9); this.bodies.blast(m, 0.8, 15, 8); v.dust(m, 20, 8); } break;
      case 'home': {
        if (e.what === 'land' || e.what === 'take' || e.what === 'gone') this.helper.done(e.what, e.side);
        if (e.what === 'land') { v.dust(e.x, 12, 5); v.crack(e.x, 2.2); v.ring(e.x, 0, 2.2, 0xffb050, { life: 0.4 }); this.bodies.blast(e.x, 0.3, 8, 5); this.director.shake(0.35); } else if (e.what === 'take') { v.ring(e.x, 0, 2.4, 0x7affc8, { life: 0.5 }); v.sparks(e.x, 1.1, 20, 7, [0xffffff, 0x7affc8, 0xffe08a]); } else if (e.what !== 'gone') v.ring(e.x, 0, 1.8, e.what === 'warn' ? 0xff4a32 : 0x7affc8, { life: 0.5 });
        break;
      }
      case 'ko': { const w = f.fighters[e.loser ? 0 : 1]; if (w.wins >= 2) this.last = { by: w.id, side: e.loser }; break; }
      case 'round': this.last = null; this.finisher.clear(); this.helper.clear(); this.views.forEach((q, i) => q.reset(f.fighters[i])); v.clear(); this.bodies.reset(); break;
      default: break;
    }
  }
  /** one punch of the Claude Suite: seen and heard, while the damage waits for the end of the scene */
  private blow = (x: number, dir: number, big: boolean): void => { const v = this.vfx, i = this.views.findIndex((w) => w.model.root.position.x === x); this.views[i]?.impact(big, big ? 30 : 11, dir, -dir); const y = big ? 1.5 : 1.2 + Math.random() * 0.7; v.sparks(x, y, big ? 40 : 14, big ? 14 : 8, [0xffffff, 0xffd8b0, 0xff9a5a, 0x6fd8ff], dir); v.ring(x, y, big ? 5 : 1.5, big ? 0xffffff : 0xffc890, { face: true, life: big ? 0.5 : 0.2 }); if (big) { v.crack(x, 5); v.dust(x, 24, 9); this.punch(0xffffff, 0.8); if (!this.reduced) v.word('GIT PUSH!', '#ff9a5a', x, 2.7, 3.4); } this.onBlow(big); };
  onBlow: (big: boolean) => void = () => {};
  private punch(c: number, a: number): void { if (this.reduced) a *= 0.25; this.flashColor.set(c); this.flash = a; }

  /** two-player matches: how far a correction moved the fighters. It fades within a tenth of a second, so nobody jumps on screen. */
  slip: [number, number, number, number] | null = null;
  render(f: Fight, prev: [number, number, number, number], alpha: number, dt: number, realMs: number): void {
    this.clock += dt; const c = this.clock, v = this.vfx, held = f.hitstop > 0;
    if (this.gov.sample(realMs, !held && !f.scene && !f.clash && !f.entities.length && f.fighters.every((p) => CALM.has(p.state)))) { this.configure(); this.resize(); }
    f.fighters.forEach((p, i) => {
      const s = this.slip, x = (Math.abs(p.x - prev[i * 2]) > 1.2 ? p.x : prev[i * 2] + (p.x - prev[i * 2]) * alpha) + (s ? s[i * 2] : 0), y0 = prev[i * 2 + 1] + (p.y - prev[i * 2 + 1]) * alpha, y = s ? Math.max(0, y0 + s[i * 2 + 1]) : y0;
      const foe = f.fighters[1 - i]; this.views[i].watch(foe.y - p.y, Math.abs(foe.x - p.x)); this.views[i].update(p, x, y, dt, c, held);
      if (dt > 0) this.ambient(p, this.views[i]);
    });
    if (this.slip) { const k = Math.exp(-realMs / 45); for (let i = 0; i < 4; i++) this.slip[i] *= k; }
    this.company(f, dt, c, held);
    detail.uClock.value = c; if (f.fighters.some((p) => p.id === 'gupta' || p.mate === 'gupta')) this.kit.update(f, this.views, f.scene ? (f.scene.mate ? this.mates[f.scene.side]?.v : this.views[f.scene.side]) : undefined, c, dt, this.blow);
    if (this.playing) this.arms.clear(); else this.arms.update(f, this.views, dt);
    if (f.clash && dt > 0) this.beams(f);
    if (dt > 0) spiritFlames(v, f);
    f.fighters.forEach((p, i) => this.bodies.actor(i, p.x, p.y, p.vx, p.vy));
    let loco = false;
    if (dt > 0) for (const e of f.entities) { if ((e.kind === 'singularity' || e.kind === 'rotor') && !e.spent) this.bodies.attract(e.x, e.y, 130); if (e.kind === 'train') { loco = true; this.bodies.loco(e.x, e.vx); } }
    if (!loco) this.bodies.loco(null);
    if (dt > 0 && !f.scene) this.weather(dt);
    v.sync(f.entities, c, dt); v.update(dt, this.cam);
    this.helper.group.visible = !this.filming && !this.playing; this.helper.update(f.scene || this.filming || this.playing ? null : f.home.place, f.scene ? null : f.home.now, c, dt);
    if (this.last && f.phase === 'ko' && f.phaseT > GAG_START) { const l = this.last; this.last = null; this.finisher.start(l.by, f.fighters[l.side].id, this.views[l.side], l.side); } this.finisher.update(dt, c);
    this.arena.update(c, f.time);
    this.views.forEach((w, i) => { w.model.bones.head.getWorldPosition(this.director.heads[i]); this.director.heads[i].y += 0.1; });
    this.director.tall = Math.max(this.views[0].size, this.views[1].size); this.director.update(f, c, realMs / 1000);
    const filming = this.film.update(f, c, dt, this.cam, this.reduced); if (filming !== this.filming) { this.filming = filming; if (!filming) { this.arena.hidden = false; this.cam.updateProjectionMatrix(); } } if (filming) this.arena.hidden = true; v.curtain = filming;

    f.fighters.forEach((p, i) => { const w = this.views[i]; if (p.id === 'ravan') { const u = w.model.cel.userData; u.aura.value = 10 + (p.state === 'dead' ? 1 : 1 - p.hp / 100); u.wake.value = p.form > 0 ? Math.min(1, p.form / 1.4) : 0; } this.mantra.update(i, p, w.size, w.model.root.position.x, c, dt); });
    if (this.filming || this.entering !== null) this.mantra.hide(); if (f.boss.wake) this.change(f);
    if (this.entering !== null) { this.entrance.update(this.entering, f, this.views[1].model, this.cam, c, this.reduced); this.inside = true; } else if (this.inside) { this.inside = false; this.entrance.stop(this.views[1].model); this.director.reset(); }
    const S = this.playing;
    if (S) { const [px, py, pz, lx, ly, lz, fov] = S.view(this.aspect, this.reduced), cam = this.cam; cam.position.set(px, py, pz); cam.lookAt(lx, ly, lz); cam.fov = fov; cam.updateProjectionMatrix(); this.views.forEach((w, i) => (w.model.root.visible = !S.hide[i])); this.played = true; }
    else if (this.played) { this.played = false; this.views.forEach((w) => (w.model.root.visible = true)); this.director.reset(); }
    const u = this.overlay.material.uniforms, r = realMs / 1000;
    const drama = S ? S.dim : this.entering !== null ? (this.entering < 6 ? 0.62 : 0.2) : f.boss.wake || f.boss.grip ? 0.66 : f.fighters.some((p) => p.state === 'ultcast') || f.entities.some((e) => BIG.has(e.kind)) ? 0.74 : f.clash ? 0.66 : f.fighters.some((p) => p.state === 'cast' || p.state === 'rush') || f.entities.length ? 0.5 : f.phase === 'ko' ? 0.35 : 0;
    this.dim += (drama - this.dim) * Math.min(1, r * (drama > this.dim ? 14 : 5)); this.arena.dim = this.filming ? 0 : this.dim;
    this.lines = Math.max(0, this.lines - r * 2.4); this.flash = Math.max(0, this.flash - r * 4.5); this.inv -= r;
    const rush = f.fighters.some((p) => p.state === 'rush') || !!f.clash;
    const l = this.reduced ? 0 : Math.min(1, Math.max(this.lines, rush ? 0.75 : 0));
    this.overlay.visible = l > 0.02 || this.flash > 0.01; u.l.value = l; u.t.value = c; u.f.value.set(this.flashColor.r, this.flashColor.g, this.flashColor.b, Math.min(1, this.flash));
    this.invert.visible = this.inv > 0 && !this.reduced;
    this.arena.focus((f.fighters[0].x + f.fighters[1].x) / 2); this.arena.before(this.renderer, this.cam, c, dt, this.aspect, this.h * this.gov.dpr, (f.fighters[0].x + f.fighters[1].x) / 2); this.draw();
  }
  /** Teammates: they run in when called, take the caller's place in the film, and leave in one jump when their blow is blocked. */
  private company(f: Fight, dt: number, clock: number, held: boolean): void {
    f.fighters.forEach((p, i) => {
      const m = this.mates[i]; if (!m) return;
      const a = f.aids[i], sc = f.scene, on = !!sc && sc.mate && sc.side === i, q = m.p, R = m.v.model.root; this.views[i].model.root.visible = !on;
      if (on) { q.state = 'scene'; q.t = sc.t; q.x = p.x; q.y = 0; q.vx = 0; q.face = p.face; m.out = 0; }
      else if (a) { q.state = 'spdash'; q.t = a.t; q.x = a.x; q.y = 0; q.face = a.face; q.vx = a.face * 15; m.out = 0.5; }
      else if (m.out > 0 && f.phase === 'fight') { if (m.out === 0.5) this.vfx.dust(q.x, 10, 5); m.out -= dt; q.state = 'air'; q.x -= q.face * 8 * dt; q.vx = -q.face * 8; q.vy = 6 - (0.5 - m.out) * 14; q.y = Math.max(0, q.y + q.vy * dt); }
      else { if (R.visible && !sc) this.vfx.ring(q.x, 1.1, 1.6, HUES[q.id][1], { face: true, life: 0.3 }); R.visible = false; m.out = 0; return; }
      if (!R.visible) { R.visible = true; m.v.reset(q); }
      m.v.update(q, q.x, q.y, dt, clock, held);
      if (a && dt > 0) { this.vfx.aura(q.x - q.face * 0.4, 0.7, HUES[q.id]); if (Math.random() < 0.5) this.vfx.dust(q.x - q.face * 0.4, 1, 3); }
    });
  }
  private even = false; /** behind the versus card: everything is drawn, whatever the tier */ private warming = false;
  private draw(): void {
    // shadows and reflections are soft, so on the light tiers they take turns
    const turns = this.gov.now.turns && !this.warming; this.even = !this.even;
    this.renderer.shadowMap.needsUpdate = this.arena.casts && (!turns || this.even || !this.arena.sun.shadow.map);
    // one walk through the scene for both pictures
    this.scene.updateMatrixWorld(); this.scene.matrixWorldAutoUpdate = false;
    if (!this.filming && (!turns || !this.even)) this.mirror.render(this.renderer, this.scene, this.cam);
    this.renderer.render(this.scene, this.cam); this.scene.matrixWorldAutoUpdate = true; this.post.render(this.renderer);
  }

  /** the final boss shows his true form: a blow of light for the clap, for the arms and for the giant */
  private change(f: Fight): void {
    const p = f.fighters[1], v = this.vfx, t = p.form, at = [SHOW.clap - 0.1, SHOW.limbs, SHOW.limbs + 0.35, SHOW.limbs + 0.7, SHOW.tall]; if (t > SHOW.limbs) v.aura(p.x + (Math.random() - 0.5) * 2.4, Math.random() * 2, HUES.ravan);
    while (this.burst < at.length && t >= at[this.burst]) { const n = this.burst++, big = n === 4; if (big || !n) v.ring(p.x, big ? 0 : 1.3, big ? 7 : 1.6, big ? 0xff5a2a : 0xffc23a, { face: !big, life: 0.4 }); v.sparks(p.x, 1.5, big ? 60 : 9, big ? 15 : 6, HUES.ravan); this.director.shake(big ? 1 : 0.4); if (big) this.lines = 1.1; if (big) { v.crack(p.x, 6); v.debrisBurst(p.x, 30, 11); this.punch(0xffa050, 0.7); this.bodies.blast(p.x, 0.3, 18, 9); } }
  }
  /** petals, embers or snow, a handful at a time across the picture */
  private airT = 0; /** a decided match, waiting for its last joke */ private last: { by: FighterId; side: Side } | null = null;
  private weather(dt: number): void {
    const a = this.arena.venue.air; if (!a || this.reduced || this.gov.tier === 0) return; this.airT += dt;
    while (this.airT > 0.07) { this.airT -= 0.07; const x = this.cam.position.x + (Math.random() - 0.5) * 17, up = a.fall < 0, z = 1.5 - Math.random() * 7; this.vfx.emit({ x, y: up ? Math.random() * 2 : 1 + Math.random() * 5.5, z, vx: (Math.random() - 0.35) * 0.7, vy: -a.fall * (0.6 + Math.random() * 0.8), vz: 0, life: 3.2, s0: a.size * (0.7 + Math.random() * 0.8), s1: a.size * 0.5, str: up ? 1 : 1.7, a: 0.95, add: up ? 0.8 : 0 }, a.colors[(Math.random() * a.colors.length) | 0]); }
  }
  private ambient(p: Fighter, view: FighterView): void {
    const v = this.vfx, h = view.hand;
    if (p.state === 'cast' && p.law) v.charge(h.x, h.y, LAW_HUE[p.law], 2);
    if (p.state === 'spcast' || p.state === 'spdash') { v.charge(h.x, h.y, HUES[p.id], 4); v.aura(p.x, p.y, [0xff5c9a, 0xffffff, ...HUES[p.id]]); v.aura(p.x, p.y + 0.7, HUES[p.id]); }
    if (p.state === 'ultcast') { v.charge(h.x, h.y, HUES[p.id], 5); v.aura(p.x, p.y, HUES[p.id]); }
    if (p.state === 'reach' || p.state === 'grab') v.charge(h.x, h.y, HUES.ravan, 4);
    if (p.form > 0 && Math.random() < (p.state === 'giant' ? 1 : 0.35)) v.aura(p.x + (Math.random() - 0.5) * view.size, p.y + Math.random() * 1.6 * view.size, HUES.ravan);
    if (p.state === 'rush') { for (let i = 0; i < 4; i++) v.aura(p.x - p.face * Math.random() * 1.2, p.y + 0.6, FIRE); if (Math.random() < 0.6) v.dust(p.x - p.face * 0.5, 2, 4); }
    if (p.state === 'cast') v.aura(p.x, p.y, HUES[p.id]);
    if (p.ult >= 100) { v.aura(p.x, p.y, HUES[p.id]); if (Math.random() < 0.5) v.aura(p.x, p.y + 0.8, HUES[p.id]); }
    if (this.glow > 1 && p.side === 0 && Math.random() < this.glow * 0.14) v.aura(p.x, p.y + Math.random() * 0.8, HUES[p.id]);
    if (p.stored > 1 && Math.random() < 0.3) v.charge(p.x, p.y + 1.1, HUES.noether, 1);
    if (p.state === 'move' && p.y <= 0 && Math.random() < 0.08) v.dust(p.x, 1, 1.4);
    if (p.dilate > 0 && Math.random() < 0.3) v.charge(p.x, p.y + 1, CYAN, 1);
  }
  private beams(f: Fight): void {
    const [a, b] = f.fighters, mid = (a.x + b.x) / 2 + (Math.sign(b.x - a.x) * f.clash!.bal) * 1.5, v = this.vfx, y = 1.35;
    for (const [p, i] of [[a, 0], [b, 1]] as const) {
      const hue = p.id === f.other(p).id && i ? VIOLET : HUES[p.id];
      for (let k = 0; k < 7; k++) { const t = Math.random(), x = p.x + p.face * 0.7 + (mid - p.x - p.face * 0.7) * t; v.sparks(x, y + (Math.random() - 0.5) * (0.25 + t * 0.7), 1, 2.6, hue, p.face * 2); }
    }
    if (Math.random() < 0.6) v.sparks(mid, y, 5, 9, [0xffffff, 0xffe38a, 0xa8e6ff]); if (Math.random() < 0.1) { v.ring(mid, y, 1.8, 0xffffff, { face: true, life: 0.25 }); v.debrisBurst(mid, 2, 5); }
   
  }
}
