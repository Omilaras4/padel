// Καθαρή λογική: ημερομηνίες, ζευγάρια, πρόγραμμα, σκορ, κατάταξη. Χωρίς DOM και χωρίς βάση.

export const TEAM_LETTERS = ['Α', 'Β', 'Γ', 'Δ'];
export const ALLOWED_COUNTS = [4, 6, 8];
export const BASE_PLAYERS = [
  'Μπάμπης', 'Γωνιωτάκης', 'Μύρος', 'Γρηγορίου', 'Φωτάκης',
  'Νίκος', 'Παύλος', 'Γιάννης', 'Γρηγορίου ξαδ.', 'Μάνος',
];

// ---------- Ημερομηνίες (πάντα ως 'YYYY-MM-DD') ----------

const MONTHS = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος',
  'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
const DAYS = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];

const pad = (n) => String(n).padStart(2, '0');
const toUTC = (iso) => new Date(`${iso}T00:00:00Z`);

export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isValidDate(iso) {
  if (!/^2\d{3}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = toUTC(iso);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

export function addDays(iso, days) {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekKey(iso) {
  return addDays(iso, -((toUTC(iso).getUTCDay() + 6) % 7));
}

export const monthKey = (iso) => iso.slice(0, 7);

export function shortDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${Number(d)}/${Number(m)}/${y}`;
}

export const longDate = (iso) => `${DAYS[toUTC(iso).getUTCDay()]} ${shortDate(iso)}`;

export function periodLabel(kind, key) {
  if (kind === 'month') {
    const [y, m] = key.split('-');
    return `${MONTHS[Number(m) - 1]} ${y}`;
  }
  const [, m, d] = key.split('-');
  return `${Number(d)}/${Number(m)} – ${shortDate(addDays(key, 6))}`;
}

// ---------- Σκορ ----------

// counts: μετράει στην κατάταξη. note: τι βλέπει ο διαχειριστής.
export function checkScore(sa, sb) {
  const hasA = Number.isInteger(sa);
  const hasB = Number.isInteger(sb);
  if (!hasA && !hasB) return { counts: false, note: '' };
  if (!hasA || !hasB) return { counts: false, note: 'Λείπει το ένα σκορ' };
  if (sa === sb) return { counts: false, note: 'Ισόπαλο: δεν μετράει' };
  const max = Math.max(sa, sb);
  if (max > 5) return { counts: false, note: 'Μέγιστο 5-4: δεν μετράει' };
  if (max < 5) return { counts: true, note: 'Δεν έφτασε στα 5, μετράει κανονικά' };
  return { counts: true, note: '' };
}

export function matchList(night) {
  return Object.entries(night.matches || {})
    .map(([id, m]) => ({ id, ...m }))
    .sort((x, y) => x.order - y.order || (x.id < y.id ? -1 : 1));
}

export const hasScores = (night) =>
  matchList(night).some((m) => Number.isInteger(m.sa) || Number.isInteger(m.sb));

const countedMatches = (night) => matchList(night).filter((m) => checkScore(m.sa, m.sb).counts);

// ---------- Στατιστικά και κατάταξη ----------

export function playerStats(nights) {
  const stats = new Map();
  const add = (id, won, gf, ga) => {
    const s = stats.get(id) || { id, played: 0, wins: 0, gf: 0, ga: 0 };
    s.played += 1;
    s.wins += won ? 1 : 0;
    s.gf += gf;
    s.ga += ga;
    stats.set(id, s);
  };
  for (const night of nights) {
    for (const m of countedMatches(night)) {
      const a = night.teams[m.a];
      const b = night.teams[m.b];
      for (const id of [a.p1, a.p2]) add(id, m.sa > m.sb, m.sa, m.sb);
      for (const id of [b.p1, b.p2]) add(id, m.sb > m.sa, m.sb, m.sa);
    }
  }
  return stats;
}

const compareRows = (x, y) => y.wins - x.wins || y.diff - x.diff || y.gf - x.gf;

export function standings(nights, nameOf = (id) => id) {
  const rows = [...playerStats(nights).values()]
    .map((s) => ({ ...s, diff: s.gf - s.ga, name: nameOf(s.id) }))
    .sort((x, y) => compareRows(x, y) || x.name.localeCompare(y.name, 'el'));
  rows.forEach((row, i) => {
    row.pos = i > 0 && compareRows(rows[i - 1], row) === 0 ? rows[i - 1].pos : i + 1;
  });
  return rows;
}

export const mvps = (rows) => rows.filter((r) => r.pos === 1);

// Περίοδοι με αποτελέσματα, η πιο πρόσφατη πρώτη.
export function periods(nights, kind) {
  const keyOf = kind === 'month' ? monthKey : weekKey;
  const groups = new Map();
  for (const night of nights) {
    if (!countedMatches(night).length) continue;
    const key = keyOf(night.date);
    groups.set(key, [...(groups.get(key) || []), night]);
  }
  return [...groups.entries()]
    .sort((x, y) => (x[0] < y[0] ? 1 : -1))
    .map(([key, list]) => ({ key, nights: list, label: periodLabel(kind, key) }));
}

// ---------- Ζευγάρια και πρόγραμμα ----------

// Βραδιές που μετράνε για την απόδοση: ο μήνας της βραδιάς, αλλιώς όλες οι προηγούμενες.
export function historyFor(nights, date) {
  const past = nights.filter((n) => n.date < date && countedMatches(n).length);
  const month = past.filter((n) => monthKey(n.date) === monthKey(date));
  return month.length ? month : past;
}

export function rankPlayers(ids, nights, date, random = Math.random) {
  const stats = playerStats(historyFor(nights, date));
  return ids
    .map((id) => {
      const s = stats.get(id);
      return {
        id,
        rate: s ? s.wins / s.played : 0.5,
        avg: s ? (s.gf - s.ga) / s.played : 0,
        draw: random(), // κλήρωση στις ισοβαθμίες
      };
    })
    .sort((x, y) => y.rate - x.rate || y.avg - x.avg || x.draw - y.draw)
    .map((r) => r.id);
}

export function makeTeams(ranked) {
  const teams = [];
  for (let i = 0; i < ranked.length / 2; i += 1) {
    teams.push({ p1: ranked[i], p2: ranked[ranked.length - 1 - i] });
  }
  return teams;
}

const SCHEDULES = {
  2: [[0, 1, 1, 1], [0, 1, 2, 1], [0, 1, 3, 1]],
  3: [[0, 1, 1, 1], [0, 2, 2, 1], [1, 2, 3, 1]],
  4: [[0, 1, 1, 1], [2, 3, 1, 2], [0, 2, 2, 1], [1, 3, 2, 2], [0, 3, 3, 1], [1, 2, 3, 2]],
};

export function makeMatches(teamCount) {
  return Object.fromEntries(SCHEDULES[teamCount].map(([a, b, round, court], i) => [
    `m${i + 1}`,
    { order: i + 1, a, b, round, court, sa: null, sb: null, extra: false },
  ]));
}

export function makeNight(date, ids, nights, random = Math.random) {
  if (!ALLOWED_COUNTS.includes(ids.length)) throw new Error('Διαλέξτε 4, 6 ή 8 παίκτες');
  const teams = makeTeams(rankPlayers(ids, nights, date, random));
  return { date, teams, matches: makeMatches(teams.length) };
}

export function makeExtraMatch(night, a, b) {
  const order = Math.max(0, ...matchList(night).map((m) => m.order)) + 1;
  return { order, a, b, round: 0, court: 0, sa: null, sb: null, extra: true };
}

// Αγώνες σε ομάδες με επικεφαλίδα: γύροι στους 8 παίκτες, αλλιώς ένας-ένας.
export function matchTitle(night, m) {
  if (m.extra) return 'Έξτρα αγώνας';
  return night.teams.length === 4 ? `Γύρος ${m.round} · Γήπεδο ${m.court}` : `Αγώνας ${m.round}`;
}
