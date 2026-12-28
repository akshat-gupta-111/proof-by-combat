/** The opening film, full screen, always with a way out. `done(true)` means it was watched to the end. */
export function story(layer: HTMLElement, o: { sound: boolean }, done: (ended: boolean) => void): void {
  const e = document.createElement('div'); e.className = 'story'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Story');
  e.innerHTML = '<span class="load">Loading the story</span><video playsinline preload="auto" poster="/story/poster.jpg"><source src="/story/story.mp4" type="video/mp4"></video><button class="ico skip">Skip story</button>';
  const v = e.querySelector('video')!, skip = e.querySelector<HTMLElement>('.skip')!, load = e.querySelector<HTMLElement>('.load')!; let over = false;
  const end = (ended: boolean) => { if (over) return; over = true; clearTimeout(slow); removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', away); v.pause(); v.removeAttribute('src'); v.replaceChildren(); v.load(); e.remove(); done(ended); };
  const key = (k: KeyboardEvent) => { if (k.key === 'Escape' || ((k.key === 'Enter' || k.key === ' ') && !k.repeat)) { k.preventDefault(); k.stopImmediatePropagation(); end(false); } };
  const away = () => { if (document.hidden) v.pause(); else void v.play().catch(() => {}); };
  // a film that cannot start must never keep anybody from playing
  const slow = setTimeout(() => end(false), 12000);
  v.onplaying = () => { clearTimeout(slow); load.hidden = true; }; v.onended = () => end(true); v.onerror = () => end(false); v.querySelector('source')!.onerror = () => end(false);
  skip.onclick = () => end(false); addEventListener('keydown', key, true); document.addEventListener('visibilitychange', away);
  layer.replaceChildren(e); skip.focus({ preventScroll: true }); v.muted = !o.sound;
  // some browsers allow only silent films to start by themselves
  v.play().catch(() => { v.muted = true; v.play().catch(() => end(false)); });
}
