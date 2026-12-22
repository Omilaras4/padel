// Αρχική οθόνη: αφίσα με τους παίκτες. Οι φωτογραφίες είναι στο img/, με όνομα το id του παίκτη.
import { mvps, periodLabel, periods, standings } from './logic.js';

// Για νέα φωτογραφία: βάλε το img/<id>.webp και πρόσθεσε το id εδώ.
const PHOTOS = new Set(['base-1', 'base-2', 'base-3', 'base-4', 'base-5', 'base-6', 'base-7', 'base-8', 'base-9', 'base-10']);

const splash = document.querySelector('#splash');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Μοιράζει τους παίκτες σε σειρές έως 4 ατόμων. Οι μεσαίες παίρνουν τους παραπάνω (10 → 3-4-3).
export function rows(list) {
  const count = Math.max(1, Math.ceil(list.length / 4));
  const sizes = Array(count).fill(Math.floor(list.length / count));
  const extra = list.length % count;
  const start = Math.floor((count - extra) / 2);
  for (let i = 0; i < extra; i += 1) sizes[start + i] += 1;
  let at = 0;
  return sizes.map((n) => list.slice(at, at += n));
}

let painted = '';
export function renderSplash(players, nights) {
  const nameOf = (id) => players.find((p) => p.id === id)?.name ?? '—';
  const month = periods(nights, 'month')[0];
  const best = month ? mvps(standings(month.nights, nameOf)) : [];
  const bestIds = new Set(best.map((r) => r.id));
  const card = (p) => `<li class="${bestIds.has(p.id) ? 'best' : ''}">
    ${PHOTOS.has(p.id)
    ? `<img src="img/${p.id}.webp" alt="" width="480" height="660">`
    : `<span class="initial" aria-hidden="true">${esc([...p.name][0])}</span>`}
    <span class="name">${esc(p.name)}</span></li>`;
  const html = rows(players).map((r) => `<ul>${r.map(card).join('')}</ul>`).join('');
  const line = best.length
    ? `🏆 MVP, ${periodLabel('month', month.key)}: <b>${best.map((r) => esc(r.name)).join(', ')}</b>` : '';
  if (html + line === painted) return;
  painted = html + line;
  document.querySelector('#poster').innerHTML = html;
  document.querySelector('#splash-mvp').innerHTML = line;
}

export const closeSplash = () => splash.close();

document.querySelector('#enter').addEventListener('click', closeSplash);
document.querySelector('#home').addEventListener('click', () => splash.showModal());
splash.addEventListener('close', () => {
  try { sessionStorage.setItem('splash', 'seen'); } catch { /* ιδιωτική περιήγηση */ }
});
