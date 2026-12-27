import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import './admin.css';
import { NAME } from '../meta/roster';
import { RANKS } from '../meta/save';
import { ROSTER, type FighterId } from '../sim/types';
import { tally, type Day } from './tally';

/** The owner's statistics page. Text from the outside (sources, countries) only ever enters the page as text. */
interface Player { id: string; first: string; last: number; visits: number; days: number; solo: number; wins: number; two: number; rank: number; won: number; side: FighterId; country: string; device: string; from: string; live: boolean }
interface All { live: number; allowance: number; days: Day[]; players: Record<'total' | 'week' | 'month' | 'played' | 'three' | 'won' | 'back', number>; recent: Player[] }
const root = document.querySelector<HTMLElement>('#admin')!, KEY = 'proof-by-combat/admin';
type Kid = Node | string | null;
function h(tag: string, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElement {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'style') e.style.cssText = String(v); else if (v !== undefined) e.setAttribute(k, String(v));
  e.append(...kids.filter((k): k is Node | string => k !== null)); return e;
}
const num = (n: number) => Math.round(n).toLocaleString('en-IN'), share = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–'), some = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const nameDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const lands = new Intl.DisplayNames('en', { type: 'region' }), country = (c: string) => { if (c === '??') return 'Unknown'; try { return lands.of(c) ?? c; } catch { return c; } };
const ago = (t: number) => { const m = Math.max(0, (Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${Math.floor(m)} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };
const SOURCE: Record<string, string> = { direct: 'Direct or unknown', 'challenge-link': 'Challenge link' }, MODE: Record<string, string> = { solo: 'Solo', duel: 'Unlock duel', daily: 'Daily experiment', trial: 'Free trial', two: 'Two players' }, DEVICE: Record<string, string> = { phone: 'Phone', tablet: 'Tablet', computer: 'Computer' };

let pass = '', data: All | null = null, range = 30, timer = 0; try { pass = sessionStorage.getItem(KEY) ?? ''; } catch { /* ask again next time */ }
class Refused extends Error {}
async function ask<T>(what: string): Promise<T> {
  const r = await fetch('/api/stats', { method: 'POST', headers: { authorization: `Bearer ${pass}` }, body: JSON.stringify({ do: what }) });
  if (r.status === 401) throw new Refused('That password isn’t right.');
  if (r.status === 503) throw new Refused(((await r.json()) as { error?: string }).error === 'no key' ? 'No password is set up yet. Add ADMIN_KEY (16 characters or more) to the Vercel project, then deploy again.' : 'No database is connected to this site.');
  if (!r.ok) throw new Error('The statistics didn’t load. Try again in a moment.'); return (await r.json()) as T;
}

function gate(why = ''): void {
  clearInterval(timer); const box = h('input', { type: 'password', id: 'pw', autocomplete: 'current-password', required: '' }) as HTMLInputElement, say = h('p', { role: 'alert' }, why), go = h('button', { type: 'submit' }, 'Open') as HTMLButtonElement;
  root.replaceChildren(h('form', { class: 'gate', onsubmit: async (e: Event) => { e.preventDefault(); pass = box.value; go.disabled = true; say.textContent = ''; try { await refresh(); try { sessionStorage.setItem(KEY, pass); } catch { /* fine */ } } catch (x) { say.textContent = (x as Error).message; go.disabled = false; box.select(); } } }, h('h1', {}, 'Proof by Combat statistics'), h('label', { for: 'pw' }, 'Password'), box, go, say)); box.focus();
}
async function refresh(): Promise<void> { root.setAttribute('aria-busy', 'true'); try { data = await ask<All>('all'); draw(); clearInterval(timer); timer = window.setInterval(() => void tick(), 30_000); } finally { root.removeAttribute('aria-busy'); } }
/** every half minute while the page is visible: only who is here, and today */
async function tick(): Promise<void> {
  if (document.hidden || !data) return;
  try { const n = await ask<{ live: number; today: Day }>('now'); data.live = n.live; const last = data.days[data.days.length - 1]; if (last.day === n.today.day) { last.f = n.today.f; if (!root.contains(document.activeElement) || document.activeElement === document.body) draw(); else live(); } else await refresh(); } catch (e) { if (e instanceof Refused) gate(e.message); }
}
const live = () => { const b = root.querySelector('.hero b'); if (b && data) b.textContent = num(data.live); };

/* ---------------------------------------------------------------- pieces */
const tip = h('div', { id: 'tip', hidden: '' });
const tell = (e: HTMLElement, value: string, label: string) => { const show = (x: number, y: number) => { tip.replaceChildren(h('b', {}, value), label); tip.hidden = false; const w = tip.offsetWidth; tip.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, x - w / 2))}px`; tip.style.top = `${Math.max(6, y - tip.offsetHeight - 12)}px`; }; e.onpointermove = (p) => show(p.clientX, p.clientY); e.onpointerleave = e.onblur = () => (tip.hidden = true); e.onfocus = () => { const r = e.getBoundingClientRect(); show(r.left + r.width / 2, r.top + 40); }; return e; };
const card = (title: string, sub: string, body: HTMLElement, wide = '') => h('section', { class: `card ${wide}` }, h('h2', {}, title), h('p', { class: 'dim' }, sub), body);
const fig = (v: string, label: string, cls = '') => h('div', { class: `fig ${cls}` }, h('b', {}, v), h('span', {}, cls ? h('i') : null, label));
function bars(rows: [string, number, string, string?][], empty = 'Nothing yet.'): HTMLElement {
  const top = Math.max(...rows.map((r) => r[1]), 0); if (!top) return h('p', { class: 'dim' }, empty);
  return h('ul', { class: 'bars' }, ...rows.map(([name, n, label, more]) => { const li = h('li', {}, h('span', { class: 'nm' }, name), h('span', { class: 'tr' }, n < 0 ? null : h('i', { style: `width:${(n / top) * 78}%` }), h('span', n < 0 ? { class: 'none' } : {}, label))); return more ? tell(li, label, more) : li; }));
}
const top = (o: Record<string, number>, name: (k: string) => string, max = 7): [string, number, string, string][] => { const all = Object.entries(o).sort((a, b) => b[1] - a[1]), sum = all.reduce((s, r) => s + r[1], 0), rows = all.length > max ? [...all.slice(0, max - 1), ['', all.slice(max - 1).reduce((s, r) => s + r[1], 0)] as [string, number]] : all; return rows.map(([k, n]) => [k ? name(k) : 'Everything else', n, num(n), `${k ? name(k) : 'Everything else'}, ${share(n, sum)}`]); };
function columns(rows: { value: number; label: string; more: string }[], ends: string[]): HTMLElement {
  const peak = Math.max(...rows.map((r) => r.value), 1), unit = 10 ** Math.floor(Math.log10(peak)), step = Math.max(1, [0.5, 1, 2, 5].map((k) => k * unit).find((k) => peak / k <= 4) ?? unit * 5), max = Math.ceil(peak / step) * step, lines: HTMLElement[] = [];
  for (let v = 0; v <= max; v += step) lines.push(h('div', { class: 'gl', style: `bottom:${(v / max) * 100}%` }, h('span', {}, num(v))));
  return h('div', {}, h('div', { class: 'plot' }, ...lines, h('div', { class: 'cols' }, ...rows.map((r) => tell(h('div', { tabindex: 0, role: 'img', 'aria-label': `${r.label}: ${r.more}` }, r.value ? h('i', { style: `height:${(r.value / max) * 100}%` }) : null), r.more, r.label)))), h('div', { class: 'axis' }, ...ends.map((e) => h('span', {}, e))));
}
const table = (heads: string[], rows: (Kid | number)[][]) => h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ...heads.map((t, i) => h('th', { scope: 'col', class: typeof rows[0]?.[i] === 'number' ? 'num' : '' }, t)))), h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => (typeof c === 'number' ? h('td', { class: 'num' }, num(c)) : h('td', {}, c))))))));

/* ---------------------------------------------------------------- page */
function draw(): void {
  const d = data!, t = tally(d.days.slice(-range)), p = d.players, now = tally(d.days.slice(-1)).days[0], used = d.days[d.days.length - 1].f.used ?? 0, scroll = scrollY, open = root.querySelector('details')?.open;
  const picks = ROSTER.map((id) => [id, t.picks[id]] as const).sort((a, b) => b[1] - a[1]), chosen = picks.reduce((s, r) => s + r[1], 0);
  root.replaceChildren(
    h('header', {}, h('h1', {}, 'Proof by Combat statistics'), h('button', { class: 'plain', onclick: () => void refresh().catch((e: Error) => (e instanceof Refused ? gate(e.message) : alert(e.message))) }, 'Refresh'), h('button', { class: 'plain', onclick: () => { try { sessionStorage.removeItem(KEY); } catch { /* fine */ } pass = ''; data = null; gate(); } }, 'Lock')),
    h('div', { class: 'lead' }, fig(num(d.live), 'on the site now', 'hero'), fig(num(p.total), 'players so far'), fig(num(p.month), 'active in 30 days'), fig(num(p.week), 'active in 7 days'), fig(num(now.visitors), 'visitors today'), fig(num(now.matches), 'matches today')),
    h('div', { class: 'range', role: 'group', 'aria-label': 'Period' }, ...([[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']] as const).map(([n, label]) => h('button', { class: 'plain', 'aria-pressed': range === n, onclick: () => { range = n; draw(); root.querySelector<HTMLElement>('.range [aria-pressed=true]')?.focus(); } }, label))),
    h('div', { class: 'lead', style: 'padding-bottom:4px' }, fig(num(t.fresh), 'new players'), fig(num(t.visits), 'visits'), fig(num(t.matches), 'matches finished'), fig(share(t.matches, t.started), 'of started matches finished'), fig(t.visits ? (t.minutes / t.visits).toFixed(1) : '–', 'minutes per visit')),
    h('div', { class: 'grid' },
      card(range === 1 ? 'Visits by hour' : 'Visitors per day', range === 1 ? 'Today, India time.' : 'Each person counted once a day.', h('div', {}, range === 1 ? columns(t.hours.map((n, i) => ({ value: n, label: `${i}:00 to ${i + 1}:00`, more: some(n, 'visit') })), ['0:00', '12:00', '24:00'])
        : columns(t.days.map((x) => ({ value: x.visitors, label: nameDay(x.day), more: `${some(x.visitors, 'visitor')}, ${num(x.fresh)} new` })), [nameDay(t.days[0].day), nameDay(t.days[t.days.length - 1].day)]),
      h('details', open ? { open: '' } : {}, h('summary', {}, 'Show as a table'), table(['Day', 'Visitors', 'New', 'Visits', 'Matches', 'Minutes played'], [...t.days].reverse().map((x) => [nameDay(x.day), x.visitors, x.fresh, x.visits, x.matches, x.minutes])))), 'w12'),
      card('Most used scientists', 'How often players chose each one.', bars(picks.map(([id, n]) => [NAME[id], n, num(n), `${NAME[id]}, ${share(n, chosen)} of choices`]), 'No matches in this period.'), 'w6'),
      card('How often players win', 'Matches against the computer, by the scientist played.', bars(picks.map(([id]) => { const s = t.solo[id]; return s.n < 10 ? [NAME[id], -1, `${some(s.n, 'match', 'matches')}, too few to say`] : [NAME[id], s.won / s.n, share(s.won, s.n), `${NAME[id]}, ${num(s.won)} of ${num(s.n)}`]; }), 'Needs ten matches with a scientist.'), 'w6'),
      card('Where they come from', 'Visits by source.', bars(top(t.from, (k) => SOURCE[k] ?? k))),
      card('Countries', 'Visits by country.', bars(top(t.country, country))),
      card('Devices', 'Visits by device.', bars(top(t.device, (k) => DEVICE[k] ?? k))),
      card('How they play', 'Finished matches by mode.', bars(top(t.modes, (k) => MODE[k] ?? k), 'No matches in this period.')),
      card('How far they get', 'All players so far, not only this period.', bars(([['Visited', p.total], ['Finished a match', p.played], ['Finished three', p.three], ['Won a scientist over', p.won], ['Came back another day', p.back]] as const).map(([n, v]) => [n, v, num(v), `${n}, ${share(v, p.total)} of players`])), ),
      range === 1 ? null : card('Time of day', 'Visits by hour, India time.', columns(t.hours.map((n, i) => ({ value: n, label: `${i}:00 to ${i + 1}:00`, more: some(n, 'visit') })), ['0:00', '12:00', '24:00'])),
      card('Players', p.total > d.recent.length ? `The latest ${num(d.recent.length)} of ${num(p.total)}. Players are anonymous: each code is one browser.` : 'Players are anonymous: each code is one browser.', d.recent.length ? table(['Player', 'Last here', 'First visit', 'Visits', 'Days', 'Solo matches', 'Wins', 'Two-player', 'Rank', 'Favourite now', 'Country', 'Device', 'Source'], d.recent.map((u) => [u.id, u.live ? h('span', { class: 'on' }, 'Here now') : ago(u.last), nameDay(u.first), u.visits, u.days, u.solo, u.wins, u.two, RANKS[u.rank] ?? '', NAME[u.side] ?? '', country(u.country), DEVICE[u.device] ?? '', SOURCE[u.from] ?? u.from])) : h('p', { class: 'dim' }, 'Nobody yet.'), 'w12'),
      card('Tag your links', 'Apps such as Instagram often hide where a visitor came from. Put a different tag on each link you share and it shows up under sources.', h('p', {}, h('code', {}, `${location.origin}/?from=instagram`), ' ', h('code', {}, `${location.origin}/?from=youtube`)), 'w12')),
    h('p', { class: 'note', style: 'margin-top:16px' }, `Today’s recording has used ${num(used)} of its ${num(d.allowance)} database commands.${used > d.allowance ? ' It has stopped until tomorrow, so today’s numbers are too low.' : used > d.allowance / 2 ? ' To save the rest, “on the site now” may read too low.' : ''}`), tip);
  scrollTo(0, scroll);
}
if (pass) refresh().catch((e: Error) => gate(e.message)); else gate();
