import type { Action } from '../meta/controls';

/** share of the radius: where walking starts and stops, and how far up a flick has to go to jump and to be ready for the next one */
const WALK = 0.32, STOP = 0.2, JUMP = 0.62, READY = 0.36;

/**
 * The ball that moves the fighter on touch screens. The base jumps to wherever the thumb lands in its zone, so nobody has to look for it.
 * Sideways walks, a flick up jumps, and both at once jump forwards. It presses the same actions as the keyboard.
 */
export function stick(zone: HTMLElement, press: (k: Action, down: boolean) => void): void {
  zone.innerHTML = '<div class="base"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 9l9 12H41zM9 50l12-9v18zM91 50l-12-9v18z"/></svg><i class="ball"></i></div>';
  const base = zone.querySelector<HTMLElement>('.base')!, ball = zone.querySelector<HTMLElement>('.ball')!;
  let id: number | null = null, cx = 0, cy = 0, R = 1, dir = 0, armed = true;
  const walk = (d: number) => { if (d === dir) return; if (dir) press(dir < 0 ? 'left' : 'right', false); dir = d; if (d) press(d < 0 ? 'left' : 'right', true); };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return; e.preventDefault();
    const dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R, len = Math.max(1, Math.hypot(dx, dy));
    ball.style.transform = `translate(${(dx / len) * R}px, ${(dy / len) * R}px)`;
    walk(Math.abs(dx) > WALK ? Math.sign(dx) : Math.abs(dx) < STOP || Math.sign(dx) !== dir ? 0 : dir);
    if (armed && dy < -JUMP) { armed = false; press('jump', true); press('jump', false); } else if (dy > -READY) armed = true;
  };
  const end = (e?: PointerEvent) => { if (id === null || (e && e.pointerId !== id)) return; id = null; armed = true; walk(0); zone.classList.remove('on'); base.style.transform = ball.style.transform = ''; };
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id); } catch { /* the pointer is already gone */ }
    base.style.transform = ''; const b = base.getBoundingClientRect(), z = zone.getBoundingClientRect(), in_ = (v: number, a: number, c: number) => Math.min(Math.max(v, a), Math.max(a, c)); R = b.width / 2;
    cx = in_(e.clientX, z.left + R, z.right - R); cy = in_(e.clientY, z.top + R, z.bottom - R);
    base.style.transform = `translate(${cx - b.left - R}px, ${cy - b.top - R}px)`; zone.classList.add('on'); move(e);
  });
  zone.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(t, end);
  zone.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', () => end());
}

/** Two thumbs on a screen look like a pinch. Browsers ignore some of the ways to forbid zooming, so use all of them. */
export function noZoom(): void {
  const stop = (e: Event) => { if (e.cancelable) e.preventDefault(); };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) stop(e); }, { passive: false });
  if (matchMedia('(any-pointer: coarse)').matches) document.addEventListener('dblclick', stop, { passive: false });
}
