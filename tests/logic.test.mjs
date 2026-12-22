// Εκτέλεση: node --test tests/logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

const team = (p1, p2) => ({ p1, p2 });
const match = (a, b, sa, sb, order = 1) => ({ a, b, sa, sb, order, round: order, court: 1, extra: false });
const night = (date, teams, ...ms) => ({
  date, teams, matches: Object.fromEntries(ms.map((m, i) => [`m${i + 1}`, { ...m, order: i + 1 }])),
});
const AB = [team('a', 'b'), team('c', 'd')];

test('η εβδομάδα αρχίζει Δευτέρα, και στην αλλαγή χρόνου', () => {
  assert.equal(L.weekKey('2026-12-21'), '2026-12-21');
  assert.equal(L.weekKey('2026-12-27'), '2026-12-21');
  assert.equal(L.weekKey('2027-01-01'), '2026-12-28');
  assert.equal(L.periodLabel('week', '2026-12-28'), '28/12 – 3/1/2027');
  assert.equal(L.periodLabel('month', '2026-12'), 'Δεκέμβριος 2026');
});

test('έλεγχος ημερομηνίας', () => {
  assert.ok(L.isValidDate('2028-02-29'));
  assert.ok(!L.isValidDate('2026-02-29'));
  assert.ok(!L.isValidDate(''));
});

test('ποια σκορ μετράνε', () => {
  for (const [a, b] of [[5, 0], [5, 4], [4, 5], [4, 3]]) assert.ok(L.checkScore(a, b).counts, `${a}-${b}`);
  for (const [a, b] of [[5, 5], [7, 2], [6, 5], [0, 0], [5, null], [null, null]]) {
    assert.ok(!L.checkScore(a, b).counts, `${a}-${b}`);
  }
});

test('πρόγραμμα 8, 6 και 4 παικτών', () => {
  const pairs = (n) => Object.values(L.makeMatches(n))
    .map((m) => `${L.TEAM_LETTERS[m.a]}${L.TEAM_LETTERS[m.b]}${m.round}`).join(' ');
  assert.equal(pairs(4), 'ΑΒ1 ΓΔ1 ΑΓ2 ΒΔ2 ΑΔ3 ΒΓ3');
  assert.equal(pairs(3), 'ΑΒ1 ΑΓ2 ΒΓ3');
  assert.equal(pairs(2), 'ΑΒ1 ΑΒ2 ΑΒ3');
});

test('επιτρέπονται μόνο 4, 6 ή 8', () => {
  for (const n of [0, 3, 5, 7, 9, 10]) {
    assert.throws(() => L.makeNight('2026-12-22', Array.from({ length: n }, (_, i) => `p${i}`), []), /4, 6 ή 8/);
  }
});

test('ζευγάρια: πρώτος με τελευταίο', () => {
  assert.deepEqual(L.makeTeams(['1', '2', '3', '4', '5', '6']), [team('1', '6'), team('2', '5'), team('3', '4')]);
});

test('ταξινόμηση: ποσοστό, μετά μέση διαφορά, χωρίς ιστορικό 50%', () => {
  const nights = [
    night('2026-12-01', AB, match(0, 1, 5, 1)),
    night('2026-12-02', [team('a', 'x'), team('b', 'y')], match(0, 1, 5, 4)),
  ];
  // a 100%, x 100% (+1), b 50% (+1.5), νέος 50% (0), y 0% (-1), c 0% (-4)
  assert.deepEqual(
    L.rankPlayers(['c', 'y', 'new', 'b', 'x', 'a'], nights, '2026-12-10'),
    ['a', 'x', 'b', 'new', 'y', 'c'],
  );
});

test('ιστορικό: τρέχων μήνας, αλλιώς όλες οι προηγούμενες, ποτέ οι επόμενες', () => {
  const nov = night('2026-11-20', AB, match(0, 1, 5, 1));
  const oct = night('2026-10-20', AB, match(0, 1, 5, 1));
  const dec = night('2026-12-05', AB, match(0, 1, 1, 5));
  const empty = night('2026-12-06', AB, match(0, 1, null, null));
  assert.deepEqual(L.historyFor([oct, nov, dec, empty], '2026-12-10'), [dec]);
  assert.deepEqual(L.historyFor([oct, nov, dec, empty], '2026-12-05'), [oct, nov]);
  assert.deepEqual(L.historyFor([dec], '2026-11-01'), []);
});

test('κατάταξη: νίκες, διαφορά, υπέρ, και κοινή θέση στην ισοβαθμία', () => {
  const n = night('2026-12-01', [team('a', 'b'), team('c', 'd'), team('e', 'f')],
    match(0, 1, 5, 3), match(0, 2, 2, 5), match(1, 2, 5, 4));
  const rows = L.standings([n]);
  // όλοι 1 νίκη: ab 7-8 (-1), cd 8-9 (-1), ef 9-7 (+2)
  assert.deepEqual(rows.map((r) => [r.id, r.pos]), [['e', 1], ['f', 1], ['c', 3], ['d', 3], ['a', 5], ['b', 5]]);
  assert.deepEqual(L.mvps(rows).map((r) => r.id), ['e', 'f']);
  assert.deepEqual([rows[0].played, rows[0].wins, rows[0].gf, rows[0].ga, rows[0].diff], [2, 1, 9, 7, 2]);
});

test('έξτρα αγώνας: μπαίνει τελευταίος και μετράει', () => {
  const n = L.makeNight('2026-12-22', ['a', 'b', 'c', 'd'], []);
  n.matches.x1 = { ...L.makeExtraMatch(n, 0, 1), sa: 5, sb: 2 };
  assert.equal(L.matchList(n).at(-1).id, 'x1');
  assert.equal(L.standings([n]).length, 4);
});

test('περίοδοι: μόνο με αποτελέσματα, η πιο πρόσφατη πρώτη', () => {
  const list = [
    night('2026-11-30', AB, match(0, 1, 5, 1)),
    night('2026-12-01', AB, match(0, 1, 5, 1)),
    night('2026-12-20', AB, match(0, 1, null, null)),
  ];
  assert.deepEqual(L.periods(list, 'month').map((p) => p.key), ['2026-12', '2026-11']);
  assert.deepEqual(L.periods(list, 'week').map((p) => [p.key, p.nights.length]), [['2026-11-30', 2]]);
});

test('hasScores: αρκεί ένα συμπληρωμένο πεδίο, ακόμα και 0', () => {
  assert.ok(L.hasScores(night('2026-12-01', AB, match(0, 1, 0, null))));
  assert.ok(!L.hasScores(night('2026-12-01', AB, match(0, 1, null, null))));
});
