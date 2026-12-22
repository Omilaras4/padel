import { firebaseConfig } from '../firebase-config.js';
import {
  ALLOWED_COUNTS, BASE_PLAYERS, TEAM_LETTERS, checkScore, hasScores, isValidDate, longDate,
  makeExtraMatch, makeNight, matchList, matchTitle, mvps, periods, standings, todayISO,
} from './logic.js';
import { closeSplash, renderSplash } from './splash.js';

const $ = (selector) => document.querySelector(selector);
const view = $('#view');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let store;
const state = {
  tab: 'games',
  admin: false,
  authReady: false,
  players: null,
  nights: null,
  date: null, // η βραδιά που βλέπουμε
  picked: new Set(),
  drawOpen: null, // null: ανοιχτό μόνο όταν δεν υπάρχει βραδιά
  period: { week: null, month: null },
  armed: null, // κουμπί διαγραφής που περιμένει δεύτερο πάτημα
};
let armedTimer;
let toastTimer;
let seeded = false;

const nameOf = (id) => state.players.find((p) => p.id === id)?.name ?? '—';
const currentNight = () => state.nights.find((n) => n.date === state.date);

function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
}

// Οι εγγραφές φαίνονται αμέσως τοπικά· εδώ πιάνουμε μόνο την άρνηση του server.
function save(promise) {
  promise.catch((e) => {
    console.error(e);
    toast(e.code === 'permission-denied'
      ? 'Αυτός ο λογαριασμός δεν έχει δικαίωμα αλλαγών.'
      : 'Η αλλαγή δεν αποθηκεύτηκε. Δοκιμάστε ξανά.');
  });
}

// ---------- Αγώνες ----------

function drawPanel(night) {
  const open = state.drawOpen ?? !night;
  const chips = state.players.map((p) => `
    <button type="button" class="chip" data-act="pick" data-id="${esc(p.id)}"
      aria-pressed="${state.picked.has(p.id)}">${esc(p.name)}</button>`).join('');
  return `<details class="draw" ${open ? 'open' : ''}>
    <summary>Κλήρωση</summary>
    <div class="draw-body">
      <label>Ημερομηνία <input type="date" id="date" value="${state.date}" required></label>
      <fieldset class="chips"><legend>Ποιοι παίζουν; Επιλεγμένοι: <span id="count">${state.picked.size}</span></legend>${chips}</fieldset>
      <form id="add-player" class="row">
        <label>Νέος παίκτης <input name="name" maxlength="30" autocomplete="off" required></label>
        <button class="plain" type="submit">Προσθήκη</button>
      </form>
      <p class="error" id="draw-error" role="alert"></p>
      <button type="button" class="primary" data-act="draw">Φτιάξε ζευγάρια</button>
    </div>
  </details>`;
}

function nightPicker(night) {
  const options = state.nights.map((n) =>
    `<option value="${n.date}" ${n.date === state.date ? 'selected' : ''}>${longDate(n.date)}</option>`);
  if (!options.length) return '';
  if (!night) options.unshift('<option value="" selected>Διαλέξτε ημερομηνία</option>');
  return `<label>Βραδιές <select id="night">${options.join('')}</select></label>`;
}

function half(night, m, side) {
  const index = m[side];
  const t = night.teams[index];
  const letter = TEAM_LETTERS[index];
  const score = state.admin
    ? `<input class="score" type="text" inputmode="numeric" autocomplete="off"
        data-match="${esc(m.id)}" data-side="s${side}" aria-label="${esc(matchTitle(night, m))}: games ομάδας ${letter}">`
    : `<div class="score" data-match="${esc(m.id)}" data-side="s${side}"></div>`;
  return `<div class="half ${side}">
    <p class="names"><b>Ομάδα ${letter}</b>${esc(nameOf(t.p1))}<br>${esc(nameOf(t.p2))}</p>${score}</div>`;
}

function armable(key, label, className) {
  const armed = state.armed === key;
  return `<button type="button" class="${className} ${armed ? 'armed' : 'danger'}" data-act="arm" data-key="${esc(key)}">
    ${armed ? 'Πατήστε ξανά για διαγραφή' : label}</button>`;
}

function nightView(night) {
  const teams = night.teams.map((t, i) =>
    `<li><span class="letter">${TEAM_LETTERS[i]}</span>${esc(nameOf(t.p1))} – ${esc(nameOf(t.p2))}</li>`).join('');
  const matches = matchList(night).map((m) => `
    <article class="match" data-card="${esc(m.id)}">
      <div class="match-head"><h3>${esc(matchTitle(night, m))}</h3>
        ${m.extra && state.admin ? armable(`match:${m.id}`, 'Αφαίρεση', 'link') : ''}</div>
      <div class="court">${half(night, m, 'a')}${half(night, m, 'b')}</div>
      <p class="note"></p>
    </article>`).join('');
  const options = (selected) => night.teams.map((_, i) =>
    `<option value="${i}" ${i === selected ? 'selected' : ''}>Ομάδα ${TEAM_LETTERS[i]}</option>`).join('');
  const admin = state.admin ? `
    <form id="extra" class="extra">
      <h3>Προλαβαίνετε κι άλλον;</h3>
      <select name="a" aria-label="Πρώτη ομάδα">${options(0)}</select>
      <select name="b" aria-label="Δεύτερη ομάδα">${options(1)}</select>
      <button class="plain" type="submit">Προσθήκη αγώνα</button>
    </form>
    ${armable('night', 'Διαγραφή βραδιάς', 'link')}` : '';
  return `<div class="night-head"><h2>${longDate(night.date)}</h2><ul class="teams">${teams}</ul>
      ${state.admin ? '<button type="button" class="plain" data-act="pdf">PDF για το γήπεδο</button>' : ''}</div>
    ${matches}${admin}`;
}

// Σκορ, νικητής και σημειώσεις ενημερώνονται επιτόπου, ώστε να μη χάνεται το πληκτρολόγιο.
function patchScores(night) {
  for (const m of matchList(night)) {
    const card = view.querySelector(`[data-card="${CSS.escape(m.id)}"]`);
    if (!card) continue;
    const { counts, note } = checkScore(m.sa, m.sb);
    for (const el of card.querySelectorAll('[data-side]')) {
      const mine = m[el.dataset.side];
      const other = el.dataset.side === 'sa' ? m.sb : m.sa;
      const text = Number.isInteger(mine) ? String(mine) : '';
      if (el.tagName !== 'INPUT') el.textContent = text || '–';
      else if (el.value !== text) el.value = text;
      el.parentElement.classList.toggle('won', counts && mine > other);
    }
    card.querySelector('.note').textContent = state.admin || !counts ? note : '';
  }
}

// ---------- Κατάταξη ----------

function rankingView(kind) {
  const list = periods(state.nights, kind);
  if (!list.length) return '<p class="empty">Η κατάταξη εμφανίζεται μόλις μπουν τα πρώτα σκορ.</p>';
  const period = list.find((p) => p.key === state.period[kind]) ?? list[0];
  const rows = standings(period.nights, nameOf);
  const options = list.map((p) =>
    `<option value="${p.key}" ${p === period ? 'selected' : ''}>${p.label}</option>`).join('');
  const body = rows.map((r) => `<tr class="${r.pos === 1 ? 'first' : ''}">
    <td>${r.pos}</td><td class="who">${esc(r.name)}</td><td>${r.played}</td><td>${r.wins}</td>
    <td>${r.gf}-${r.ga}</td><td>${r.diff > 0 ? '+' : ''}${r.diff}</td></tr>`).join('');
  return `<label>${kind === 'week' ? 'Εβδομάδα' : 'Μήνας'} <select id="period">${options}</select></label>
    <section class="mvp"><h2>🏆 MVP</h2><p>${mvps(rows).map((r) => esc(r.name)).join(', ')}</p></section>
    <div class="table"><table><thead><tr><th scope="col">Θέση</th><th scope="col" class="who">Παίκτης</th>
      <th scope="col">Αγώνες</th><th scope="col">Νίκες</th><th scope="col">Games</th><th scope="col">Διαφορά</th></tr></thead>
      <tbody>${body}</tbody></table></div>`;
}

// ---------- Απόδοση ----------

// Ξαναγράφει ένα κομμάτι μόνο αν άλλαξε, για να μη χάνεται εστίαση ή ό,τι πληκτρολογείται.
const painted = new Map();
function paint(id, html) {
  const el = $(`#${id}`);
  if (painted.get(id) === html && el.childNodes.length) return;
  painted.set(id, html);
  el.innerHTML = html;
}

function render() {
  if (state.players && state.nights) renderSplash(state.players, state.nights);
  if (!state.players || !state.nights || !state.authReady) return;
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.setAttribute('aria-selected', String(b.dataset.tab === state.tab));
  });
  view.setAttribute('aria-labelledby', `tab-${state.tab}`);
  $('#auth').textContent = state.admin ? 'Αποσύνδεση' : 'Σύνδεση';

  if (!$('#panel')) {
    view.innerHTML = '<div id="panel"></div><div id="picker"></div><div id="content"></div>';
  }
  if (state.tab !== 'games') {
    paint('panel', '');
    paint('picker', '');
    paint('content', rankingView(state.tab));
    return;
  }
  if (!state.date) {
    state.date = state.admin ? todayISO() : state.nights[0]?.date ?? null;
    presetPicked();
  }
  const night = currentNight();
  paint('panel', state.admin ? drawPanel(night) : '');
  paint('picker', nightPicker(night));
  let content = '';
  if (night) content = nightView(night);
  else if (!state.admin) {
    content = `<p class="empty">${state.nights.length ? 'Διαλέξτε μια βραδιά από τη λίστα.' : 'Δεν υπάρχει ακόμα βραδιά.'}</p>`;
  }
  paint('content', content);
  if (night) patchScores(night);
}

function presetPicked() {
  const night = currentNight();
  if (night) state.picked = new Set(night.teams.flatMap((t) => [t.p1, t.p2]));
}

function openDate(date) {
  state.date = date;
  state.drawOpen = null;
  state.armed = null;
  presetPicked();
  render();
}

// ---------- Ενέργειες ----------

function draw() {
  const error = $('#draw-error');
  error.textContent = '';
  if (!isValidDate($('#date').value)) {
    error.textContent = 'Διαλέξτε ημερομηνία';
    return;
  }
  const night = currentNight();
  if (night && hasScores(night)) {
    error.textContent = 'Η βραδιά έχει ήδη σκορ και τα ζευγάρια δεν αλλάζουν.';
    return;
  }
  if (!ALLOWED_COUNTS.includes(state.picked.size)) {
    error.textContent = 'Διαλέξτε 4, 6 ή 8 παίκτες';
    return;
  }
  const next = makeNight(state.date, [...state.picked], state.nights);
  state.drawOpen = false;
  state.armed = null;
  save(store.saveNight(next));
  render();
  requestAnimationFrame(() => $('#content').scrollIntoView({ block: 'start' }));
}

function confirmTap(key) {
  clearTimeout(armedTimer);
  if (state.armed !== key) {
    state.armed = key;
    armedTimer = setTimeout(() => { state.armed = null; render(); }, 4000);
    render();
    return;
  }
  state.armed = null;
  if (key === 'night') {
    save(store.deleteNight(state.date));
    state.drawOpen = null;
    toast('Η βραδιά διαγράφηκε.');
  } else {
    save(store.removeMatch(state.date, key.slice('match:'.length)));
  }
  render();
}

async function pdf(button) {
  button.disabled = true;
  try {
    const { downloadSheet } = await import('./pdf.js');
    await downloadSheet(currentNight(), nameOf);
  } catch (e) {
    console.error(e);
    toast('Το PDF δεν δημιουργήθηκε. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.');
  } finally {
    button.disabled = false;
  }
}

view.addEventListener('click', (e) => {
  const button = e.target.closest('[data-act]');
  if (!button) return;
  const { act, id, key } = button.dataset;
  if (act === 'pick') {
    if (!state.picked.delete(id)) state.picked.add(id);
    button.setAttribute('aria-pressed', String(state.picked.has(id)));
    $('#count').textContent = state.picked.size;
    $('#draw-error').textContent = '';
  } else if (act === 'draw') draw();
  else if (act === 'arm') confirmTap(key);
  else if (act === 'pdf') pdf(button);
});

view.addEventListener('toggle', (e) => {
  if (e.target.matches('.draw')) state.drawOpen = e.target.open;
}, true);

view.addEventListener('focusin', (e) => {
  if (e.target.matches('input.score')) e.target.select();
});

view.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.matches('input.score')) return;
  // Το νέο ψηφίο αντικαθιστά το παλιό, όπου κι αν βρίσκεται ο δρομέας.
  el.value = /^\d$/.test(e.data ?? '') ? e.data : el.value.replace(/\D/g, '').slice(-1);
  const value = el.value === '' ? null : Number(el.value);
  save(store.setScore(state.date, el.dataset.match, el.dataset.side, value));
});

view.addEventListener('change', (e) => {
  const { id, value } = e.target;
  if (id === 'date' && isValidDate(value)) openDate(value);
  else if (id === 'night' && value) openDate(value);
  else if (id === 'period') {
    state.period[state.tab] = value;
    render();
  }
});

view.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.id === 'add-player') {
    const name = form.elements.name.value.trim().replace(/\s+/g, ' ');
    const same = (p) => p.name.localeCompare(name, 'el', { sensitivity: 'base' }) === 0;
    if (!name) return;
    if (state.players.some(same)) {
      $('#draw-error').textContent = 'Υπάρχει ήδη παίκτης με αυτό το όνομα.';
      return;
    }
    const { id, saved } = store.addPlayer(name);
    state.picked.add(id);
    form.reset();
    save(saved);
  } else if (form.id === 'extra') {
    const a = Number(form.elements.a.value);
    const b = Number(form.elements.b.value);
    if (a === b) {
      toast('Διαλέξτε δύο διαφορετικές ομάδες.');
      return;
    }
    save(store.addMatch(state.date, makeExtraMatch(currentNight(), a, b)));
  }
});

document.querySelector('.tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('[data-tab]');
  if (!tab) return;
  state.tab = tab.dataset.tab;
  state.armed = null;
  render();
  window.scrollTo(0, 0);
});

// ---------- Σύνδεση διαχειριστή ----------

$('#auth').addEventListener('click', () => {
  if (!store) return;
  if (state.admin) store.signOut();
  else $('#login').showModal();
});
$('#login-cancel').addEventListener('click', () => $('#login').close());
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const submit = form.querySelector('[type=submit]');
  $('#login-error').textContent = '';
  submit.disabled = true;
  try {
    await store.signIn(form.elements.email.value.trim(), form.elements.password.value);
    form.reset();
    $('#login').close();
  } catch (err) {
    console.error(err);
    $('#login-error').textContent = {
      'auth/network-request-failed': 'Δεν υπάρχει σύνδεση στο internet.',
      'auth/too-many-requests': 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.',
    }[err.code] ?? 'Λάθος email ή κωδικός.';
  } finally {
    submit.disabled = false;
  }
});

// ---------- Εκκίνηση ----------

async function start() {
  if (/[^\x20-\x7e]/.test(firebaseConfig.projectId)) {
    closeSplash();
    view.innerHTML = '<p class="empty">Λείπει η ρύθμιση της βάσης. Συμπληρώστε το αρχείο firebase-config.js, όπως λέει το README.</p>';
    return;
  }
  const { openStore } = await import('./store.js');
  store = openStore(firebaseConfig);

  let playersFromServer = false;
  const seedIfEmpty = () => {
    if (seeded || !state.admin || !playersFromServer || state.players.length) return;
    seeded = true;
    save(store.seedPlayers(BASE_PLAYERS));
  };
  const failed = (e) => {
    console.error(e);
    closeSplash();
    view.innerHTML = '<p class="empty">Η βάση δεν απαντά. Ελέγξτε τη σύνδεση και τους κανόνες της βάσης, και ανανεώστε τη σελίδα.</p>';
  };
  store.watchAdmin((admin) => {
    if (state.authReady && admin !== state.admin) {
      state.date = null; // άλλη προεπιλεγμένη βραδιά για διαχειριστή και θεατή
      state.drawOpen = null;
      state.picked = new Set();
    }
    state.admin = admin;
    state.authReady = true;
    render();
    seedIfEmpty();
  });
  store.watchPlayers((list, fromCache) => {
    state.players = list.sort((x, y) => x.order - y.order);
    playersFromServer = !fromCache;
    render();
    seedIfEmpty();
  }, failed);
  store.watchNights((list) => {
    state.nights = list.sort((x, y) => (x.date < y.date ? 1 : -1));
    render();
  }, failed);
}

start().catch((e) => {
  console.error(e);
  closeSplash();
  view.innerHTML = '<p class="empty">Η εφαρμογή δεν φόρτωσε. Ελέγξτε τη σύνδεση και ανανεώστε τη σελίδα.</p>';
});
