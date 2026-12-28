import './tales.css';
import type { FighterId } from '../sim/types';
import { PLACES } from '../meta/places';
import { NAME } from '../meta/roster';
import { chapterDone, chapterOpen, chapterWait, nextChapter, STORIES, storyDone } from '../meta/stories';
import type { Run, Save } from '../meta/save';
import { face } from './grid';
import { click, put } from './screens';
import type { UI } from './ui';

/** The story of a character: the list of chapters, the pages told before a fight, and the offer to carry on with a match. */
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** the last challenger stays a secret until she challenges you */
const secret = (s: Save, me: FighterId, n: number): boolean => STORIES[me].chapters[n].foe === 'noether' && !chapterOpen(s, me, n);

export function chapters(ui: UI, s: Save, me: FighterId, at: number, h: { pick(n: number): void; go(n: number): void; free(): void; back(): void }): void {
  const T = STORIES[me], first = !ui.layer.querySelector('.saga'), done = T.chapters.filter((_, i) => chapterDone(s, me, i)).length, open = chapterOpen(s, me, at), wait = chapterWait(s, me, at), all = storyDone(s, me);
  const row = (i: number): string => {
    const c = T.chapters[i], ok = chapterDone(s, me, i), can = chapterOpen(s, me, i), hide = secret(s, me, i), on = i === at;
    const say = !on ? '' : hide ? '<p>Win everybody else over first.</p>' : `<p>${ok ? c.after : c.before[0]}</p>`;
    return `<button class="chap${ok ? ' done' : can ? ' next' : ' shut'}" data-a="c-${i}" style="--c:var(--${c.foe})" aria-pressed="${on}">${face(c.foe)}<span><small>Chapter ${roman[i]}. ${hide ? '' : c.year}</small><b>${hide ? '?' : c.title}</b>${say}</span><em>${ok ? 'Done' : can ? 'Next' : 'Locked'}</em></button>`;
  };
  const e = put(ui, 'saga', `<header><h2>${T.title}</h2><button class="ico" data-a="back">Back</button></header>
    <div class="board"><section class="hero"><div class="tag me" style="--c:var(--${me})"><b>${NAME[me]}’s story</b><small>${all ? T.end : T.intro}</small></div></section>
    <section class="wall"><div class="chaps scroll" role="group" aria-label="Chapters">${T.chapters.map((_, i) => row(i)).join('')}</div></section></div>
    <div class="go"><div class="rank"><div>${all ? 'Story complete' : 'Story'}<span>${done} of ${T.chapters.length}</span></div><div class="meter"><i style="transform:scaleX(${done / T.chapters.length})"></i></div></div>
    <button class="btn" data-a="go" ${open || wait ? '' : 'disabled'}>${wait ? 'Fight on' : open ? (chapterDone(s, me, at) ? 'Play again' : `Play chapter ${roman[at]}`) : 'Locked'}</button>
    ${wait ? `<p class="note2">About ${wait} win${wait > 1 ? 's' : ''} until this chapter opens.</p>` : '<button class="ico" data-a="free">Free match</button>'}</div>`);
  e.classList.add('choose');
  T.chapters.forEach((_, i) => click(e, `c-${i}`, () => h.pick(i)));
  click(e, 'go', () => (wait ? h.free() : h.go(at))); click(e, 'free', h.free); click(e, 'back', h.back);
  if (first) { e.querySelector('.chap[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); e.querySelector<HTMLElement>('[data-a=go]')?.focus({ preventScroll: true }); }
}

/** One page after the other in front of the arena, then the fight. Always with a way straight to it. */
export function pages(ui: UI, me: FighterId, n: number, h: { page(i: number): void; go(): void; back(): void }): void {
  const T = STORIES[me], c = T.chapters[n]; let i = 0;
  const draw = () => {
    const last = i === c.before.length - 1;
    const e = put(ui, 'tale', `<header><div class="spot" style="--c:var(--${c.foe})"><b>${c.title}</b><small>${T.title}, chapter ${roman[n]}. ${c.year}</small></div></header>
      <div class="page"><p role="status">${c.before[i]}</p><small>${last ? `The fight: ${NAME[me]} against ${NAME[c.foe]}. ${PLACES[c.place][0]}.` : ''}</small>
      <div class="turn"><button class="ico" data-a="back">Back</button><span aria-hidden="true">${c.before.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span>${last ? '' : '<button class="ico" data-a="skip">Skip</button>'}<button class="btn" data-a="next">${last ? 'Fight' : 'Next'}</button></div></div>`);
    click(e, 'next', () => { if (last) h.go(); else { i++; h.page(i); draw(); } }); click(e, 'skip', h.go); click(e, 'back', () => { if (i) { i--; h.page(i); draw(); } else h.back(); });
    e.querySelector<HTMLElement>('[data-a=next]')!.focus({ preventScroll: true });
  };
  draw();
}

/** Shown above the solo choices while a match is waiting to be finished. */
export function resumeStrip(r: Run): string {
  const [a, b] = r.at.who, what = r.daily ? 'Today’s experiment' : r.chapter !== null ? `${STORIES[r.me].title}, chapter ${roman[r.chapter] ?? r.chapter + 1}` : r.duel ? 'Duel' : r.trial ? 'Free trial' : 'Match';
  return `<button class="resume" data-a="resume" style="--c:var(--${r.me});--d:var(--${r.foe})">${face(r.me)}<span><small>${what}, saved in this browser</small><b>${NAME[r.me]} against ${NAME[r.foe]}</b><small>Round ${r.at.round}, ${a.wins} to ${b.wins}</small></span><em>Continue</em>${face(r.foe)}</button>`;
}
export const storyLabel = (s: Save, me: FighterId): string => { const n = nextChapter(s, me); return storyDone(s, me) ? 'Story' : `Story: chapter ${roman[n]}`; };
