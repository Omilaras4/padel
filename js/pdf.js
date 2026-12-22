// Φύλλο γηπέδου: ζωγραφίζεται σε canvas (ώστε να βγαίνουν σωστά τα ελληνικά) και μπαίνει ως εικόνα σε PDF.
import { TEAM_LETTERS, longDate, matchList, matchTitle } from './logic.js';

const W = 1654; // Α4 στα 200 dpi
const H = 2339;
const M = 120;
const INK = '#0b2447';
const BLUE = '#1c5fc4';
const BALL = '#d9f22e';
const BLANK_ROWS = 3;
const DISPLAY = '"Sofia Sans Extra Condensed", sans-serif';
const BODY = 'Commissioner, sans-serif';

function fitText(ctx, text, x, y, maxWidth, size, weight, family) {
  let px = size;
  do {
    ctx.font = `${weight} ${px}px ${family}`;
    px -= 1;
  } while (ctx.measureText(text).width > maxWidth && px > 16);
  ctx.fillText(text, x, y, maxWidth);
}

function box(ctx, x, y, size) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.strokeRect(x, y, size, size);
}

export async function drawSheet(night, nameOf) {
  await Promise.all([`800 60px ${DISPLAY}`, `500 40px ${BODY}`, `700 40px ${BODY}`]
    .map((font) => document.fonts.load(font, 'Αγώνες 0123')))
    .catch(() => {}); // χωρίς δίκτυο: γραμματοσειρά συστήματος

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'middle';

  // Τίτλος
  ctx.fillStyle = INK;
  fitText(ctx, 'Βραδιά padel', M, 165, 800, 130, 800, DISPLAY);
  ctx.textAlign = 'right';
  fitText(ctx, longDate(night.date), W - M, 172, 580, 50, 700, BODY);
  ctx.textAlign = 'left';
  ctx.fillStyle = BLUE;
  ctx.fillRect(M, 245, W - 2 * M, 10);
  ctx.fillStyle = BALL;
  ctx.fillRect(M, 245, 180, 10);

  // Ομάδες, δύο ανά σειρά
  const pair = (t) => `${nameOf(t.p1)} – ${nameOf(t.p2)}`;
  const gap = 30;
  const teamW = (W - 2 * M - gap) / 2;
  const teamH = 120;
  night.teams.forEach((t, i) => {
    const x = M + (i % 2) * (teamW + gap);
    const y = 300 + Math.floor(i / 2) * (teamH + gap);
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, teamW, teamH);
    ctx.fillStyle = BLUE;
    ctx.fillRect(x, y, 105, teamH);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    fitText(ctx, TEAM_LETTERS[i], x + 52, y + teamH / 2 + 4, 90, 84, 800, DISPLAY);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    fitText(ctx, pair(t), x + 130, y + teamH / 2 + 2, teamW - 150, 42, 700, BODY);
  });

  // Αγώνες και κενές γραμμές για έξτρα
  const top = 300 + Math.ceil(night.teams.length / 2) * (teamH + gap) + 25;
  const bottom = H - 150;
  const rows = [...matchList(night), ...Array(BLANK_ROWS).fill(null)];
  const rowH = Math.min(205, (bottom - top) / rows.length);
  const k = rowH / 205;
  const size = 112 * k;
  const mid = W / 2;
  const boxGap = 34;
  const nameW = mid - boxGap - size - 30 - M;

  rows.forEach((m, i) => {
    const y = top + i * rowH;
    const cy = y + rowH * 0.6;
    ctx.fillStyle = BLUE;
    ctx.textAlign = 'left';
    fitText(ctx, m ? matchTitle(night, m) : 'Έξτρα αγώνας', M, y + rowH * 0.17, 700, 34 * k, 700, BODY);

    box(ctx, mid - boxGap - size, cy - size / 2, size);
    box(ctx, mid + boxGap, cy - size / 2, size);
    ctx.fillStyle = INK;
    ctx.fillRect(mid - 10, cy - 3, 20, 6);

    if (m) {
      const side = (index, x, align) => {
        const t = night.teams[index];
        ctx.textAlign = align;
        ctx.fillStyle = INK;
        fitText(ctx, `Ομάδα ${TEAM_LETTERS[index]}`, x, cy - 28 * k, nameW, 58 * k, 800, DISPLAY);
        fitText(ctx, pair(t), x, cy + 28 * k, nameW, 36 * k, 500, BODY);
      };
      side(m.a, M, 'left');
      side(m.b, W - M, 'right');
    } else {
      ctx.strokeStyle = '#7d8da5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(M, cy + 38 * k);
      ctx.lineTo(M + nameW, cy + 38 * k);
      ctx.moveTo(W - M - nameW, cy + 38 * k);
      ctx.lineTo(W - M, cy + 38 * k);
      ctx.stroke();
    }
    ctx.strokeStyle = '#c9d4e4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(M, y + rowH);
    ctx.lineTo(W - M, y + rowH);
    ctx.stroke();
  });

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  fitText(ctx, 'Κάθε αγώνας στα 5 games (μέγιστο 5-4). Στο 40-40 golden point.', mid, H - 85, W - 2 * M, 36, 500, BODY);
  return canvas;
}

export async function downloadSheet(night, nameOf) {
  if (!window.jspdf) throw new Error('jsPDF not loaded');
  const canvas = await drawSheet(night, nameOf);
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  pdf.save(`padel-${night.date}.pdf`);
}
