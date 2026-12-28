import { type FighterId, type Law } from '../sim/types';
import { LAW_LABEL, LAWS } from '../meta/laws';
import { NAME } from '../meta/roster';
import { portrait } from './faces';

/** Pieces shared by the solo and two-player selection screens. */
export const face = (id: FighterId): string => `<i ${portrait(id)}></i>`;
/** the name on a tile: the surname, except where that would drop the name itself */
export const tag = (id: FighterId): string => (id === 'gupta' ? NAME[id] : NAME[id].split(' ').pop()!);
/** a scientist's four attacks, by name */
export const kit = (id: FighterId): string => `${(['force', 'field', 'frame'] as Law[]).map((l) => `<div><span class="g ${l}"></span><b>${LAW_LABEL[l]}</b> ${LAWS[`${id}.${l}`].move}</div>`).join('')}<div><span class="g ult"></span><b>Ultimate</b> ${LAWS[`${id}.ult`].move}</div><div><span class="g sp"></span><b>Special</b> ${LAWS[`${id}.special`].move}</div>`;

/**
 * Makes a grid's tiles as large as its box allows, however many there are. Below `min` pixels wide it scrolls instead.
 * `ratio` is a tile's width over its height.
 */
export function fit(grid: HTMLElement, ratio: number, min: number, max = 340): void {
  const lay = () => {
    const n = grid.childElementCount, s = getComputedStyle(grid), gap = parseFloat(s.columnGap) || 0, W = grid.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), H = grid.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
    if (!n || W <= 0) return; let cols = 1, size = 0;
    for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), w = Math.min((W - gap * (c - 1)) / c, ((H - gap * (rows - 1)) / rows) * ratio); if (w > size) { size = w; cols = c; } }
    if (size < min) { cols = Math.max(1, Math.floor((W + gap) / (min + gap))); size = (W - gap * (cols - 1)) / cols; }
    grid.style.gridTemplateColumns = `repeat(${cols}, ${Math.floor(Math.min(size, max))}px)`;
  };
  lay(); new ResizeObserver(lay).observe(grid);
}

/** Arrow keys walk a grid the way it looks on screen. */
export function arrows(grid: HTMLElement): void {
  grid.addEventListener('keydown', (e) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key], from = (e.target as HTMLElement).closest('button'); if (!d || !from) return;
    e.preventDefault(); const mid = (b: Element) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = mid(from); let best: HTMLElement | null = null, score = Infinity;
    for (const b of grid.querySelectorAll<HTMLButtonElement>('button:enabled')) { const [bx, by] = mid(b), along = (bx - x) * d[0] + (by - y) * d[1], off = Math.abs((bx - x) * d[1]) + Math.abs((by - y) * d[0]); if (along > 8 && along + off * 3 < score) { score = along + off * 3; best = b; } }
    best?.focus();
  });
}
