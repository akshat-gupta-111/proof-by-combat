import type { FighterId } from '../sim/types';

/**
 * Portraits, kept in memory once they have arrived. A plain CSS background is fetched only when it is first painted and
 * may be dropped again, which left the rival's half of the versus card empty on slow or busy devices.
 */
const kept = new Map<FighterId, { url: string; img: HTMLImageElement }>(), coming = new Map<FighterId, Promise<boolean>>();
const at = (id: FighterId): string => `url(${kept.get(id)?.url ?? `/faces/${id}.webp`})`;
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** true once the portrait is decoded and ready to paint; a failed download is tried once more, and again on the next call */
export function loadFace(id: FighterId): Promise<boolean> {
  let p = coming.get(id); if (p) return p;
  p = (async () => {
    for (let n = 0; n < 2; n++) {
      try {
        const r = await fetch(`/faces/${id}.webp`); if (!r.ok) throw new Error(String(r.status));
        const url = URL.createObjectURL(await r.blob()), img = new Image(); img.src = url; await img.decode(); kept.set(id, { url, img });
        for (const e of document.querySelectorAll<HTMLElement>(`[data-face="${id}"]`)) e.style.backgroundImage = at(id);
        return true;
      } catch { await pause(500); }
    }
    coming.delete(id); return false;
  })();
  coming.set(id, p); return p;
}
/** wait for these portraits, but never long enough to hold up a match */
export const facesReady = (ids: FighterId[], ms = 3000): Promise<unknown> => Promise.race([Promise.all(ids.map(loadFace)), pause(ms)]);
/** attributes for an element that shows a portrait */
export const portrait = (id: FighterId): string => { void loadFace(id); return `data-face="${id}" style="background-image:${at(id)}"`; };
/** the same for an element that already exists */
export function paintFace(e: HTMLElement, id: FighterId): void { void loadFace(id); e.dataset.face = id; e.style.backgroundImage = at(id); }
