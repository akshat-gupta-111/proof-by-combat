// Dev only: the story film, made of the game's own scenes and fights and drawn one frame at a time.
//   node tools/film.mjs                     records public/story/story.mp4
//   /dev/film.html?at=3,12,20               contact sheet of those seconds
import * as THREE from 'three';
import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import '@fontsource/stix-two-text/latin-600-italic.css';
import '@fontsource/stix-two-text/greek-600-italic.css';
import { Stage } from '/src/render/stage.ts';
import { Fight } from '/src/sim/fight.ts';
import { Audio } from '/src/audio/audio.ts';
import { score } from '/dev/score.js';
import { NAME } from '/src/meta/roster.ts';
import { TRAVEL } from '/src/meta/save.ts';

const q = new URLSearchParams(location.search), W = +(q.get('w') ?? 1280), H = +(q.get('h') ?? 720), FPS = 30, DT = 1 / FPS, TALL = H > W;
const box = document.querySelector('#stage'), out = document.querySelector('#out'); box.style.width = out.style.width = `${W}px`; box.style.height = out.style.height = `${H}px`; out.width = W; out.height = H;
const c = out.getContext('2d'), stage = new Stage(document.querySelector('#view')), cam = stage.cam; stage.gov.locked = true; stage.gov.tier = 3; stage.gov.dpr = 1.5; stage.configure(); stage.resize(); stage.menu = false; stage.director.reduced = false;
const N = { move: 0, guard: false }, ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); }, seg = (t, a, b) => ease((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k, P = TALL ? 1.55 : 1;
// the camera belongs to the film whenever a shot asks for it
let shot = null; const direct = stage.director.update.bind(stage.director);
stage.director.update = (...a) => { direct(...a); if (!shot) return; const s = shot; cam.position.set(...s.p); cam.lookAt(...s.l); if (s.roll) cam.rotateZ(s.roll); cam.fov = s.fov ?? 34; cam.updateProjectionMatrix(); };
const look = (p, l, fov, roll) => { shot = { p, l, fov, roll }; };

/* ---------------------------------------------------------------- sets */
const D = Math.PI / 180, aura = (k) => { stage.models.get('gupta')[0].cel.userData.aura.value = k; };
let fight, prev; const snap = () => { const [a, b] = fight.fighters; prev = [a.x, a.y, b.x, b.y]; };
function enter(a, b, home, sky = 'day') { fight = new Fight(a, b); while (fight.phase !== 'fight') fight.step(N, N); fight.drain(); stage.setVenue(home, sky); stage.attach(fight, false, 0); stage.director.reset(); stage.arena.hidden = false; stage.vfx.curtain = false; snap(); shot = null; }
/** plays the real fight for one film frame; `ia`, `ib` are the two players' controls */
function play(ia = N, ib = N, rate = 1) { acc += rate * DT * 60; while (acc >= 1) { acc--; snap(); fight.step(ia, ib); for (const e of fight.drain()) { stage.onEvent(e, fight); heard(e); } ia = { ...N, move: ia.move, guard: ia.guard }; ib = { ...N, move: ib.move, guard: ib.guard }; } }
let acc = 0;
const draw = (dt = DT) => stage.render(fight, prev, 1, dt, 33);
/** poses for the throne: applied over whatever the game would do */
const SIT = { hips: [-14, 0, 0], spine: [6, 0, 3], chest: [6, -4, 5], neck: [4, 0, 5], head: [2, 0, 9], armR: [-34, 0, -30], foreR: [-118, -10, 26], handR: [-24, 0, 0], armL: [-22, 0, 27], foreL: [-58, 0, -6], handL: [18, 0, 0], thighL: [-74, 0, 19], shinL: [80, 0, 0], footL: [2, 6, 0], thighR: [-78, 0, -13], shinR: [66, 0, 0], footR: [8, -6, 0], y: 0.13 };
const STAND = { hips: [0, 0, 0], spine: [-1, 0, 1], chest: [-3, 0, 1], head: [5, 0, 0], armR: [22, 0, -17], foreR: [-46, 0, 42], handR: [6, 0, 8], armL: [4, 0, 7], foreL: [-12, 0, 0], thighL: [-3, 0, 6], shinL: [3, 0, 0], footL: [0, 8, 0], thighR: [2, 0, -5], shinR: [2, 0, 0], footR: [-2, -10, 0], y: 0 };
const blend = (a, b, k) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) o[n] = n === 'y' ? mix(a.y, b.y, k) : [0, 1, 2].map((i) => mix(a[n]?.[i] ?? 0, b[n]?.[i] ?? 0, k)); return o; };
let actor = null; const setPose = (view) => { if (!actor) return; const { pose, x, y, z, yaw } = actor, b = view.model.bones; for (const n of ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']) { const r = pose[n] ?? [0, 0, 0]; b[n].rotation.set(r[0] * D, r[1] * D, r[2] * D); } b.hips.position.set(0, 1 + pose.y, 0); view.model.root.position.set(x, y, z); view.model.root.rotation.set(0, yaw, 0); };
function throne() { enter('gupta', 'einstein', 'gupta', 'night'); const v = stage.views[0], up = v.update.bind(v); v.update = (...a) => { up(...a); setPose(v); }; const w = stage.views[1], q2 = w.update.bind(w); w.update = (...a) => { q2(...a); w.model.root.visible = false; }; actor = { pose: SIT, x: 0, y: 0, z: -7.62, yaw: 0 }; }

/* the world, and what watches it: far below the arena, against black */
const world = new THREE.Group(); world.position.y = -120; stage.scene.add(world); let globe, links, iris;
{
  world.add(new THREE.Mesh(new THREE.SphereGeometry(60, 16, 12), new THREE.MeshBasicMaterial({ color: 0x02040c, side: THREE.BackSide, fog: false })));
  // dots only where there is land, from a rough outline of the continents
  const LAND = ['000000111111100000111111111000000000', '011111111111110001110111111111111110', '001111111111000000111111111111111100', '000111111110000001111111111111111000', '000011111000000001101111111111110100', '000001110000000011111111111111000000', '000000111000000011111111101110000000', '000000011111000011111110001101100000', '000000001111110000111110000001110000', '000000001111110000111100000000011000', '000000001111000000111010000000111100', '000000001110000000110000000000111100', '000000001100000000000000000000001000', '000000001000000000000000000000000000'];
  const pos = [], cities = []; for (let i = 0; i < 9000; i++) { const y = 1 - (i / 8999) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, lat = Math.asin(y), row = Math.floor((1.3 - lat) / 2.35 * LAND.length), col = Math.floor((((a / (2 * Math.PI)) % 1) + 1) % 1 * 36); if (LAND[row]?.[col] !== '1') continue; const v = new THREE.Vector3(-Math.cos(a) * r, y, Math.sin(a) * r); pos.push(v.x, v.y, v.z); if (pos.length % 201 === 0) cities.push(v); }
  globe = new THREE.Group(); globe.scale.setScalar(2.4); globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 48, 32), new THREE.MeshBasicMaterial({ color: 0x07122e, fog: false })), new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: 0x5cc4ff, size: 0.045, fog: false })));
  const L = []; for (let i = 0; i < cities.length; i++) { const a = cities[i], b = cities[(i * 7 + 3) % cities.length]; if (a.distanceTo(b) < 0.2 || a.distanceTo(b) > 1.7) continue; let p = null; for (let k = 0; k <= 14; k++) { const v = a.clone().lerp(b, k / 14).normalize().multiplyScalar(1 + Math.sin(k / 14 * Math.PI) * 0.16 * a.distanceTo(b)); if (p) L.push(...p.toArray(), ...v.toArray()); p = v; } }
  links = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(L, 3)), new THREE.LineBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.9, fog: false })); globe.add(links); world.add(globe);
}
/* the gift: a column of blue light from the eye to him */
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.32, 6.4, 24, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,k; varying vec2 u; void main(){ float s=.5+.5*sin(u.x*50.+sin(u.y*9.+t*7.)*2.); float f=fract(u.y*3.+t*2.6); gl_FragColor=vec4(mix(vec3(.1,.45,1.),vec3(.8,.96,1.),s*f)*k*(.25+.75*s*f)*smoothstep(0.,.12,u.y)*smoothstep(1.,.8,u.y),1.); }' })); beam.position.set(0, 4.9, -8.4); beam.rotation.x = 0.3; beam.visible = false; stage.scene.add(beam);

/* ---------------------------------------------------------------- words */
const INK = '#1a1226', PAPER = '#fffaf0', GOLD = '#ffc531', U = Math.min(W, H * 1.35) / 960;
const pop = (t, a, b, r = 0.18) => (t < a || t > b ? 0 : Math.min(1, (t - a) / r, (b - t) / r));
/** the storyteller */
function tell(text, t, a, b) { const k = pop(t, a, b); if (!k) return; const size = 34 * U; c.save(); c.globalAlpha = k; c.font = `700 ${size}px "Barlow Semi Condensed"`; c.textAlign = 'center'; const lines = wrap(text, W * 0.86); lines.forEach((l, i) => { const w = c.measureText(l).width + 36 * U, y = H * (TALL ? 0.8 : 0.875) + i * size * 1.45; c.fillStyle = INK; c.fillRect(W / 2 - w / 2, y - size * 0.98, w, size * 1.42); c.fillStyle = PAPER; c.fillText(l, W / 2, y); }); c.restore(); }
/** the machine: typed, one letter at a time */
function type(lines, t, a, b, top = false) { const k = pop(t, a, b); if (!k) return; const size = (TALL ? 27 : 31) * U; c.save(); c.globalAlpha = k; c.font = `600 ${size}px ui-monospace, Menlo, monospace`; let n = Math.floor((t - a) * 34), y = H * (top ? 0.2 : TALL ? 0.68 : 0.76); for (const l of lines.flatMap((q2) => wrap(q2, W * 0.88))) { if (n <= 0) break; const s = l.slice(0, n), w = c.measureText(l).width; c.fillStyle = 'rgba(4,10,28,.86)'; c.fillRect(W / 2 - w / 2 - 14 * U, y - size, w + 28 * U, size * 1.42); c.fillStyle = l.startsWith('>') ? '#ff9a5a' : '#9fe0ff'; c.fillText(s + (n < l.length && Math.floor(t * 8) % 2 ? '_' : ''), W / 2 - w / 2, y); n -= l.length; y += size * 1.5; } c.restore(); }
function wrap(s, max) { const o = []; let l = ''; for (const w of s.split(' ')) { if (l && c.measureText(`${l} ${w}`).width > max) { o.push(l); l = w; } else l = l ? `${l} ${w}` : w; } o.push(l); return o; }
function shout(s, x, y, size, color, k = 1, align = 'center') { c.save(); c.translate(x, y); c.scale(k, k); c.transform(1, 0, -0.14, 1, 0, 0); c.font = `400 ${size}px "Dela Gothic One"`; const w = c.measureText(s).width, fit = Math.min(1, W * 0.92 / w); c.scale(fit, fit); c.textAlign = align; c.lineJoin = 'round'; c.lineWidth = size * 0.17; c.strokeStyle = INK; c.strokeText(s, 0, 0); c.fillStyle = color; c.fillText(s, 0, 0); c.restore(); }
const bars = (k) => { if (TALL) return; const h = H * 0.085 * k; c.fillStyle = '#000'; c.fillRect(0, 0, W, h); c.fillRect(0, H - h, W, h); }, veil = (k, col = '0,0,0') => { if (k > 0) { c.fillStyle = `rgba(${col},${Math.min(1, k)})`; c.fillRect(0, 0, W, H); } };

/* ---------------------------------------------------------------- sound: the game's own instruments, written down as we go */
const notes = []; let now = 0; const snd = (n, d = 0) => notes.push([now + d, n]);
const VOICE = { train: 'train', annihilate: 'boom', sea: 'splash', mirrors: 'chime', coil: 'zap', bees: 'bees', limbs: 'bell', kit: 'clang' };
function heard(e) { if (e.type === 'hit') snd(e.heavy ? 'heavy' : 'hit'); else if (e.type === 'cast') snd(e.law); else if (e.type === 'impact') snd(VOICE[e.kind] ?? 'heavy'); else if (['clash', 'counter', 'parry', 'block', 'jump', 'freeze'].includes(e.type)) snd(e.type); else if (e.type === 'clashEnd') snd('boom'); }

/* ---------------------------------------------------------------- the story */
const S = []; const add = (dur, start, frame, words = () => {}) => S.push({ dur, start, frame, words });
const HEART = [0, 7.1, -9.6];
// 1. the world
add(5, () => { enter('gupta', 'einstein', 'gupta', 'night'); actor = null; stage.arena.hidden = true; iris ??= (() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), stage.arena.venue.extras.at(-1).material.clone()); m.scale.setScalar(15); m.position.z = -9; world.add(m); return m; })(); world.visible = true; stage.views.forEach((v) => { const up = v.update.bind(v); v.update = (...a) => { up(...a); v.model.root.visible = false; }; }); snd('scene', 0.2); snd('field', 2.3); },
  (t) => { globe.rotation.y = 2.2 + t * 0.22; links.material.opacity = seg(t, 0.8, 2.2) * (0.6 + 0.35 * Math.sin(t * 9)); iris.material.uniforms.t.value = 1 + t * 0.4; iris.visible = t > 2; iris.scale.setScalar(15 * seg(t, 1.9, 2.7) + 0.01); const d = mix(5.4, 13, seg(t, 1.2, 3.6)) * (TALL ? 1.5 : 1); look([0, -119.6 + seg(t, 1, 4) * 0.8, d], [0, -120, 0], 40); },
  (t) => { veil(1 - t / 0.8); tell('An AI runs the world now.', t, 0.6, 4.7); });
// 2. its task master
add(4.6, () => { world.visible = false; throne(); aura(0); snd('field'); snd('tick', 1); },
  (t) => { const k = ease(t / 4.6); actor.pose = SIT; look([mix(-3.4, -0.9, k) * P ** 0.3, mix(0.7, 1.45, k), mix(1.8, -4, k) + (TALL ? 2.2 : 0)], [0, mix(2.5, 1.75, k), -8], TALL ? 50 : 42, -0.02); },
  (t) => { veil(1 - t / 0.35); tell('This developer handles its tasks.', t, 0.5, 4.3); });
// 3. the order
add(5.2, () => { snd('scene'); for (let i = 0; i < 22; i++) snd('tick', 0.4 + i * 0.13); },
  (t) => { const k = t / 5.2; look([mix(1.6, 0.7, k), mix(3.4, 5, k), mix(-1.8, -2.8, k) + (TALL ? 1.8 : 0)], [0, 7, -9.6], TALL ? 56 : 44, 0.03); },
  (t) => type(['> NEW TASK', 'Beat the greatest minds in history.', 'All of them.'], t, 0.3, 5));
// 4. the gift
add(4.4, () => { snd('ult', 0.3); snd('zap', 1.4); snd('boom', 2.5); snd('chime', 2.6); },
  (t) => { beam.visible = t < 2.9; beam.material.uniforms.t.value = t; beam.material.uniforms.k.value = seg(t, 0.2, 0.9) * (1 - seg(t, 2.5, 2.9)); aura(t < 0.9 ? 0 : t < 2.5 ? 1 + seg(t, 0.9, 2.5) * 3.9 : 2); const g = seg(t, 0.8, 2.4) * (1 - seg(t, 2.8, 3.3)); actor.pose = blend(SIT, { ...SIT, spine: [-8, 0, 0], chest: [-14, 0, 0], neck: [-8, 0, 0], head: [-12, 0, 0], armR: [-26, 0, -34], foreR: [-52, 0, 0] }, g); if (t < 2.55) look([mix(2.4, 1.5, t / 2.55), 1.5, mix(-3.6, -4.3, t / 2.55) + (TALL ? 1.8 : 0)], [0, 2.25, -8.2], TALL ? 52 : 46, 0.04); else { const k = (t - 2.55) / 1.85; const h = stage.director.heads[0]; look([h.x + mix(0.3, 0.2, k), h.y - 0.1, h.z + mix(1.35, 1.1, k) * P], [h.x, h.y - 0.12, h.z], 30); } },
  (t) => { type(['Take some of my power.'], t, 0.2, 2.4, true); veil(seg(t, 2.35, 2.55) * (1 - seg(t, 2.6, 3)), '220,245,255'); });
// 5. on the throne
add(3.6, () => { snd('counter', 0.5); snd('round', 1.3); },
  (t) => { const k = t / 3.6; aura(2); actor.pose = blend(SIT, { ...SIT, head: [6, 0, 4], armL: [-70, 0, 10], foreL: [-20, 0, 0], handL: [-50, 0, 0] }, seg(t, 0.9, 1.25) * (1 - seg(t, 2.7, 3.2))); look([mix(-1.2, 1, k), 0.62, mix(-4.5, -4.9, k) + (TALL ? 1.6 : 0)], [0, 1.72, -7.9], TALL ? 56 : 48, mix(-0.05, 0.04, k)); },
  (t) => { const k = pop(t, 1, 3.4, 0.12); if (k) shout('Send them in.', W / 2, H * (TALL ? 0.8 : 0.86), 62 * U, GOLD, 1 + (1 - k) * 0.5); });
// 6. the invited: each one's real ultimate, from a real fight, in their own arena
for (const id of TRAVEL) add(1.05, () => {
  enter(id, 'gupta', id, ['day', 'sunset', 'night'][TRAVEL.indexOf(id) % 3]); aura(0); actor = null; { const v = stage.views[1], up = v.update.bind(v); v.update = (...q3) => { up(...q3); v.model.root.visible = false; }; } const [a, b] = fight.fighters; a.ult = 100; a.x = -2.1; b.x = 2.1; b.used = ['force', 'field', 'frame']; b.hp = 100; snap(); acc = 0;
  // run up to the instant it is let loose
  for (let i = 0; i < 160; i++) { snap(); fight.step(i ? N : { ...N, ult: true }, N); let go = false; for (const e of fight.drain()) { stage.onEvent(e, fight); if (e.type === 'ultfire') go = true; } if (i % 2) stage.render(fight, prev, 1, DT, 33); if (go) break; } stage.flash = 0; snd('whoosh'); snd('heavy', 0.04);
}, (t) => { if (t < 0.46) { const [a] = fight.fighters, h = stage.director.heads[0], s = a.face; look([h.x + s * (1.5 - t * 0.35) * P, h.y - 0.25, 2.0 * P], [h.x + s * (TALL ? 0 : 0.38), h.y - 0.12, 0], 32, s * 0.06); play(N, N, 0.25); stage.lines = 0.25; stage.flash = 0; stage.inv = 0; } else { const k = (t - 0.46) / 0.6; look([mix(-1.2, 0.2, k), 0.6, mix(6.6, 5.9, k) * P], [mix(-0.5, 0.3, k) + (TALL ? 0.6 : 0), 1.75, 0], TALL ? 52 : 46, mix(-0.05, 0.03, k)); play(N, N, 1.6); stage.inv = 0; stage.flash *= 0.4; stage.lines = Math.min(0.35, stage.lines); } },
(t) => { const k = Math.min(1, t / 0.1); shout(NAME[id].split(' ').pop(), W / 2, H * (TALL ? 0.84 : 0.88), 84 * U, PAPER, 1.6 - 0.6 * k); veil((1 - t / 0.1) * 0.45, '255,255,255'); });
// 7. his turn
const JUMP = { ...STAND, spine: [8, 0, 0], chest: [4, 0, 0], thighL: [-70, 0, 6], shinL: [84, 0, 0], thighR: [-20, 0, -5], shinR: [50, 0, 0], y: 0 };
add(4.4, () => { throne(); aura(2); snd('round', 0.1); snd('jump', 3.35); snd('whoosh', 3.4); snd('boom', 3.45); },
  (t) => {
    const up = seg(t, 0.5, 1.3), step = seg(t, 1.3, 2.5), crouch = seg(t, 2.9, 3.2) * (1 - seg(t, 3.3, 3.42)), air = Math.max(0, t - 3.35), sw = Math.sin(step * Math.PI * 4) * (step > 0 && step < 1 ? 1 : 0); aura(2);
    let p = blend(SIT, STAND, up); p.thighL = [p.thighL[0] - sw * 20, 0, 6]; p.thighR = [p.thighR[0] + sw * 20, 0, -5]; p.shinL = [p.shinL[0] + Math.max(0, -sw) * 22, 0, 0]; p.shinR = [p.shinR[0] + Math.max(0, sw) * 22, 0, 0]; p = blend(p, { ...STAND, spine: [24, 0, 0], thighL: [-58, 0, 10], shinL: [92, 0, 0], thighR: [-46, 0, -10], shinR: [84, 0, 0], footL: [-30, 0, 0], footR: [-30, 0, 0], y: -0.36 }, crouch); if (air) p = blend(p, JUMP, seg(air, 0, 0.12));
    Object.assign(actor, { pose: p, z: mix(-7.62, -5.2, up * 0.3 + step * 0.7), y: mix(0, 0.22, 0) + (up > 0.5 && step < 0.75 ? 0.44 * (1 - seg(step, 0.4, 0.75)) * seg(up, 0.5, 1) : 0) + air * 11 - air * air * 3 });
    if (t < 2.75) { const k = t / 2.75; look([mix(1.9, 0.9, k), mix(0.95, 1.2, k), mix(-3.6, -1.9, k) + (TALL ? 1.6 : 0)], [0, mix(1.7, 1.45, k), -7], TALL ? 52 : 42, 0.03); } else look([0.8, 0.35, -2.3 + (TALL ? 1.2 : 0)], [0, 1.4 + air * 5, -5.2], 58, -0.05);
  }, (t) => { const k = pop(t, 1.3, 2.8, 0.12); if (k) shout('My turn.', W / 2, H * (TALL ? 0.8 : 0.86), 70 * U, GOLD, 1 + (1 - k) * 0.5); });
// 8. down into the arena, against Einstein; both attack at once
let landed = false;
add(7.1, () => { enter('gupta', 'einstein', 'einstein', 'sunset'); aura(2); actor = null; landed = false; const [a, b] = fight.fighters; a.x = -2.3; b.x = 2.3; snap(); acc = 0; stage.setVenue('einstein', 'sunset'); },
  (t) => {
    const [a, b] = fight.fighters;
    if (t < 0.95) { a.y = Math.max(0, 9 * (1 - (t / 0.9) ** 2)); a.vy = -12; a.state = 'air'; a.t = 0.3; look([b.x + 1.5 * P, 1.55, 1.5 * P], [mix(b.x, a.x, seg(t, 0.3, 0.7)), mix(1.6, 1.3 + a.y * 0.5, seg(t, 0.3, 0.7)), 0], TALL ? 52 : 42); snap(); if (a.y <= 0.02 && !landed) { landed = true; a.vy = 0; a.state = 'idle'; a.t = 0; const v = stage.vfx; v.crack(a.x, 5); v.dust(a.x, 26, 9); v.debrisBurst(a.x, 30, 9); v.ring(a.x, 0, 6, 0x4ab8ff, { life: 0.6 }); stage.bodies.blast(a.x, 0.4, 14, 7); stage.views[0].land(14); stage.director.shake(1); snd('boom'); snd('smash', 0.05); } fight.fighters.forEach((p) => (p.t += p.y > 0 ? 0 : DT)); }
    else if (t < 2.3) { a.y = 0; a.vy = 0; a.state = b.state = 'idle'; a.t += DT; b.t += DT; snap(); const k = (t - 0.95) / 1.35; look([a.x - 1.5 * P, 0.62, mix(3.4, 2.9, k) * P], [mix(a.x, 0.2, 0.5), 1.35, 0], TALL ? 56 : 44, 0.05); }
    else if (t < 3.6) { const k = (t - 2.3) / 1.3, me = t < 2.95, h = stage.director.heads[me ? 0 : 1], s = me ? 1 : -1; a.t += DT; b.t += DT; snap(); look([h.x + s * 1.35 * P, h.y - 0.02, (0.95 - k * 0.12) * P], [h.x + s * 0.02, h.y - 0.02, 0], 24, s * 0.08); }
    else { shot = null; if (!add.cast) { add.cast = true; a.energy = b.energy = 100; play({ ...N, law: 'force' }, { ...N, law: 'force' }); } else { const m = Math.floor(t * 12) % 2 === 0; play({ ...N, mash: m }, { ...N, mash: m }); } }
  }, (t) => { bars(1); if (t > 0.95 && t < 1.1) veil(0.5 - (t - 0.95) * 4, '190,230,255'); veil(seg(t, 6.35, 6.6), '255,255,255'); if (t > 6.72) veil(1); });
// 9. blackout
add(4.8, () => { snd('ko', 0.02); snd('win', 0.9); snd('field', 3); actor = null; stage.arena.hidden = true; world.visible = true; globe.visible = false; stage.views.forEach((v) => { const up = v.update.bind(v); v.update = (...a) => { up(...a); v.model.root.visible = false; }; }); }, (t) => { iris.visible = t > 2.4; iris.scale.setScalar(13); iris.material.uniforms.t.value = 1 + t * 0.4; look([0, -119.6, 13], [0, -120, 0], TALL ? 60 : 40); }, (t) => {
  veil(1 - seg(t, 2.6, 3.4) * 0.45 + seg(t, 4.4, 4.8)); const k = Math.min(1, Math.max(0, (t - 0.55) / 0.14)), y = H * (TALL ? 0.4 : 0.42), size = (TALL ? 92 : 116) * U; if (k) { shout('Proof by', W / 2, y, size, PAPER, 1.8 - 0.8 * k); shout('Combat', W / 2, y + size * 1.02, size, GOLD, 1.8 - 0.8 * k); }
  const m = seg(t, 1.5, 1.8); if (m) { c.save(); c.globalAlpha = m; c.textAlign = 'center'; c.fillStyle = PAPER; c.font = `700 ${34 * U}px "Barlow Semi Condensed"`; c.fillText('More characters coming soon!', W / 2, y + size * 1.95); c.fillStyle = '#9fe0ff'; c.font = `600 ${25 * U}px "Barlow Semi Condensed"`; c.fillText('Play free at qed.akshatcodes.me', W / 2, y + size * 2.45); c.restore(); }
});
export const total = S.reduce((n, s) => n + s.dur, 0);

/** the soundtrack, rendered offline from the list of notes and the film's own music (score.js) */
async function sound() {
  const sr = 44100, off = new OfflineAudioContext(2, Math.ceil(total * sr), sr), bus = off.createGain(), comp = off.createDynamicsCompressor(); bus.gain.value = 0.7; comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.12; bus.connect(comp).connect(off.destination);
  const a = new Audio(true); let at = 0; a.ctx = new Proxy(off, { get: (o, k) => { if (k === 'currentTime') return at; if (k === 'state') return 'running'; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } }); const fx = off.createGain(); fx.connect(bus); a.out = fx;
  a.noise = off.createBuffer(1, sr, sr); const d = a.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const cut = (i) => S.slice(0, i).reduce((n, s) => n + s.dur, 0), n = TRAVEL.length; fx.gain.value = 0.42;
  score(off, bus, a.noise, { throne: cut(1), task: cut(2), power: cut(3), send: cut(4), roll: cut(5), turn: cut(5 + n), arena: cut(6 + n), end: cut(7 + n), total });
  for (const [t, n] of notes.sort((x, y) => x[0] - y[0])) if (t < total - 0.1) { at = t; a.play(n); }
  const b = await off.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), v = new DataView(new ArrayBuffer(44 + L.length * 4)), s = (o, x) => [...x].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + L.length * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, L.length * 4, true);
  let top = 0; for (let i = 0; i < L.length; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); // as loud as it goes without cutting a single peak
  for (let i = 0; i < L.length; i++) { v.setInt16(44 + i * 4, L[i] / top * 32000, true); v.setInt16(46 + i * 4, R[i] / top * 32000, true); } return new Blob([v.buffer]);
}

/** draws every frame in order; `each(i)` is awaited after a frame is on the canvas */
async function run(each, until = total) {
  let i = 0, t0 = 0; for (const s of S) { if (t0 > until) break; now = t0; await s.start(); for (let k = 0; k < Math.round(s.dur * FPS); k++, i++) { const t = k * DT; now = t0 + t; s.frame(t); draw(); c.clearRect(0, 0, W, H); c.drawImage(stage.renderer.domElement, 0, 0, W, H); s.words(t); await each(i); if (k % 20 === 0) await new Promise((r) => setTimeout(r)); } t0 += s.dur; } }
async function ready() {
  await Promise.all(['400 40px "Dela Gothic One"', '700 30px "Barlow Semi Condensed"', '600 30px "Barlow Semi Condensed"', 'italic 600 40px "STIX Two Text"'].map((f) => document.fonts.load(f)));
  for (const id of ['einstein', ...TRAVEL]) { await stage.fetch(id, 'gupta'); fight = new Fight(id, 'gupta'); stage.setVenue(id, 'day'); stage.attach(fight); stage.warmUp(id, 'gupta'); }
}
const to = q.get('to'), at = q.get('at');
await ready();
if (to) {
  try { await run(q.has('mute') ? async () => {} : async (i) => { const b = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.95)); await fetch(`${to}/frame/${i}`, { method: 'POST', body: b }); }); await fetch(`${to}/sound`, { method: 'POST', body: await sound() }); await fetch(`${to}/done`, { method: 'POST' }); }
  catch (e) { await fetch(`${to}/fail`, { method: 'POST', body: String(e?.stack ?? e) }); }
} else if (at) {
  const want = at.split(',').map((x) => Math.round(+x * FPS)), cols = +(q.get('cols') ?? 4), sheet = document.createElement('canvas'), w = Math.floor(1600 / cols), h = Math.round(w * H / W); sheet.width = 1600; sheet.height = h * Math.ceil(want.length / cols); const g = sheet.getContext('2d'); let n = 0;
  await run(async (i) => { if (i === want[n]) { g.drawImage(out, (n % cols) * w, Math.floor(n / cols) * h, w, h); g.fillStyle = '#ff0'; g.font = '14px sans-serif'; g.fillText((i / FPS).toFixed(1), (n % cols) * w + 5, Math.floor(n / cols) * h + 15); n++; } }, Math.max(...want) / FPS); sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:9'; document.body.append(sheet); window.done = sheet;
}
