import * as THREE from 'three';
import { monthPage } from '../../../../closeups/month.js';
import { chance } from '../../world/soft.js';

/**
 * Everything printed, written, painted by a machine or stuck on: the calendar, the poster, the notes, the backs of the books, labels, the scale of the radio, the varnish of
 * the pencils. One sheet that is drawn in code when the place loads, 64 × 32 "cm" of it; a shape finds its piece by its uv (`onto`). No font: the letters are strokes of
 * our own, and what a hand wrote cannot be read.
 */
const [W, H] = [64, 32];

/** Pieces of the sheet: [x, y, w, h], y down. */
export const PIECES = {
  calendar: [0.2, 0.2, 18, 24], poster: [18.6, 0.2, 17.2, 24], landscape: [36.2, 0.2, 9.6, 7.7], cactus: [36.2, 8.4, 7.2, 5.6], kite: [44, 8.4, 5.6, 7.2],
  cream: [50, 8.4, 6.4, 7.2], yellow: [57, 8.4, 6.4, 6.4], pink: [50, 16.2, 5.6, 4.8], blue: [56.2, 16.2, 7.2, 5.6],
  dial: [36.2, 16.4, 11.6, 5.2], box: [36.2, 22.2, 10, 6.2], backs: [46.4, 0.2, 17, 7.8], cloth: [47, 22.4, 8, 6], lid: [55.4, 22.4, 8, 5.4],
  yellowPaint: [0.2, 24.8, 5, 3], redPaint: [5.6, 24.8, 5, 3], bluePaint: [11, 24.8, 5, 3], woodTip: [16.4, 24.8, 5, 3], lead: [21.8, 24.8, 2, 3], ferrule: [24.2, 24.8, 4, 3], eraser: [28.6, 24.8, 3, 3], sheets: [0.2, 28.4, 31.4, 3.4], label: [36.2, 28.8, 8, 3],
};

const GLYPHS = {
  A: '06 20 46|14 34', B: '06 00 30 41 42 33 03|33 44 45 36 06', C: '41 30 10 01 05 16 36 45', D: '00 20 42 44 26 06 00', E: '40 00 06 46|03 33', F: '40 00 06|03 33', G: '41 30 10 01 05 16 36 45 43 23', H: '00 06|40 46|03 43', I: '20 26', J: '40 45 36 16 05', K: '00 06|40 03 46', L: '00 06 46', M: '06 00 23 40 46',
  N: '06 00 46 40', O: '10 30 41 45 36 16 05 01 10', P: '06 00 30 41 42 33 03', Q: '10 30 41 45 36 16 05 01 10|24 46', R: '06 00 30 41 42 33 03|23 46', S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40|20 26', U: '00 05 16 36 45 40', V: '00 26 40', W: '00 16 23 36 40', X: '00 46|40 06', Y: '00 23 40|23 26', Z: '00 40 06 46',
  0: '10 30 41 45 36 16 05 01 10', 1: '11 20 26', 2: '01 10 30 41 42 06 46', 3: '01 10 30 41 42 33 13|33 44 45 36 16 05', 4: '36 30 04 44', 5: '40 00 03 33 44 45 36 16 05', 6: '41 30 10 01 05 16 36 45 44 33 13 04', 7: '00 40 16', 8: '13 02 01 10 30 41 42 33 13 04 05 16 36 45 44 33', 9: '42 33 13 02 01 10 30 41 45 36 16 05', '-': '13 33', '.': '26 26', '/': '40 06',
};
const WIDE = { I: 1.6, 1: 2.6, '.': 1, '-': 4 };

/** A pen over the sheet, in its cm. */
function pen(g) {
  const line = (points, wide, colour, { close = false, fill = null, alpha = 1 } = {}) => {
    g.globalAlpha = alpha;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
    if (fill) (g.fillStyle = fill), g.fill();
    if (wide) (g.lineWidth = wide), (g.strokeStyle = colour), g.stroke();
    g.globalAlpha = 1;
  };
  const curve = (points, wide, colour, alpha = 1) => {
    g.globalAlpha = alpha;
    g.beginPath();
    g.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i++) g.quadraticCurveTo(...points[i], (points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2);
    g.lineTo(...points.at(-1));
    g.lineWidth = wide;
    g.strokeStyle = colour;
    g.stroke();
    g.globalAlpha = 1;
  };
  const box = (x, y, w, h, colour, alpha = 1) => {
    g.globalAlpha = alpha;
    g.fillStyle = colour;
    g.fillRect(x, y, w, h);
    g.globalAlpha = 1;
  };
  const widthOf = (text, high) => [...text].reduce((sum, c) => sum + ((c === ' ' ? 3 : WIDE[c] ?? 4) + 1.7) * (high / 6), 0) - 1.7 * (high / 6);
  /** Letters `high` cm; at: their upper left corner, or `middle`, `right` of it. */
  const write = (text, x, y, high, colour, { wide = high * 0.13, from = 'left', stretch = 1 } = {}) => {
    const k = high / 6;
    let at = x - { left: 0, middle: 0.5, right: 1 }[from] * widthOf(text, high) * stretch;
    for (const c of text) {
      const off = c === 'I' ? 1.2 : c === '1' ? 0.6 : c === '.' ? 1.6 : 0;
      for (const part of (GLYPHS[c] ?? '').split('|')) {
        const points = part.split(' ').filter(Boolean).map(([a, b]) => [at + (Number(a) - off) * k * stretch, y + Number(b) * k]);
        if (points.length) line(points, wide, colour);
      }
      at += ((c === ' ' ? 3 : WIDE[c] ?? 4) + 1.7) * k * stretch;
    }
  };
  /** A line of somebody's writing, `long` cm: loops with a slant, in words. It says nothing. */
  const scrawl = (x, y, long, high, colour, random, wide = 0.045) => {
    let at = x;
    while (at < x + long) {
      const points = [];
      for (let n = 2 + Math.floor(random() * 6); n > 0 && at < x + long; n--) {
        const [up, down] = [random() < 0.22 ? 1.9 : 1, random() < 0.12 ? 0.9 : 0];
        const step = high * (0.42 + 0.35 * random()), slant = 0.32 * high;
        points.push([at, y], [at + step * 0.75 + slant * up, y - high * up * 0.75], [at + step * 0.30 + slant * up * 0.8, y - high * up], [at + step * 0.25, y - high * 0.15], [at + step * 0.5, y + high * (0.05 + down)]);
        at += step;
      }
      if (points.length > 2) curve(points, wide, colour, 0.88);
      at += high * (0.6 + 0.5 * random());
    }
  };
  return { g, line, curve, box, write, scrawl, widthOf };
}

/** Paper that is not new: spots, a grey corner, creases. */
function age(p, [x, y, w, h], random, much = 1) {
  const { g } = p;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let i = 0; i < 7; i++) {
    const [a, b, r] = [x + w * random(), y + h * random(), (0.15 + 0.4 * random()) * Math.max(w, h)];
    const glow = g.createRadialGradient(a, b, 0, a, b, r);
    const tone = random() < 0.5 ? '120,84,40' : '255,248,230';
    glow.addColorStop(0, `rgba(${tone},${0.10 * much})`);
    glow.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = glow;
    g.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 26 * much; i++) p.box(x + w * random(), y + h * random(), 0.03 + 0.05 * random(), 0.03 + 0.05 * random(), '#5a452c', 0.25);
  const edge = g.createLinearGradient(x, y, x, y + h);
  edge.addColorStop(0, `rgba(110,80,40,${0.10 * much})`);
  edge.addColorStop(0.12, 'rgba(110,80,40,0)');
  edge.addColorStop(0.9, 'rgba(110,80,40,0)');
  edge.addColorStop(1, `rgba(90,64,34,${0.16 * much})`);
  g.fillStyle = edge;
  g.fillRect(x, y, w, h);
  g.restore();
}

/** The drugstore's calendar, in both languages, as they are here: a tooth on green, and the month. */
const MONTHS = ['JANV JAN', 'FEVR FEB', 'MARS MAR', 'AVRIL APR', 'MAI MAY', 'JUIN JUNE', 'JUIL JULY', 'AOUT AUG', 'SEPT SEPT', 'OCT OCT', 'NOV NOV', 'DEC DEC'];
function calendar(p, date) {
  const { g } = p;
  const [x, y, w, h] = PIECES.calendar;
  const random = chance(41);
  p.box(x, y, w, h, '#efe6cf');
  const top = 8.4;
  p.box(x, y, w, top, '#38625c');
  for (let j = 0; j < 6; j++) for (let i = 0; i < 12; i++) p.box(x + 0.6 + i * 1.55 + (j % 2) * 0.75, y + 0.7 + j * 1.4, 0.24, 0.24, '#577f79');
  // The tooth: two roots, two dots for eyes, and it smiles.
  const [a, b] = [x + w / 2, y + 4.3];
  const tooth = () => {
    g.beginPath();
    g.moveTo(a - 2.3, b - 1.3);
    g.bezierCurveTo(a - 2.4, b - 3.4, a - 0.8, b - 3.2, a, b - 2.6);
    g.bezierCurveTo(a + 0.8, b - 3.2, a + 2.4, b - 3.4, a + 2.3, b - 1.3);
    g.bezierCurveTo(a + 2.3, b + 0.6, a + 1.7, b + 1.0, a + 1.5, b + 2.6);
    g.bezierCurveTo(a + 1.3, b + 3.5, a + 0.7, b + 3.3, a + 0.5, b + 1.9);
    g.bezierCurveTo(a + 0.35, b + 1.1, a - 0.35, b + 1.1, a - 0.5, b + 1.9);
    g.bezierCurveTo(a - 0.7, b + 3.3, a - 1.3, b + 3.5, a - 1.5, b + 2.6);
    g.bezierCurveTo(a - 1.7, b + 1.0, a - 2.3, b + 0.6, a - 2.3, b - 1.3);
  };
  tooth();
  g.fillStyle = '#f6f0df';
  g.fill();
  g.lineWidth = 0.16;
  g.strokeStyle = '#2b5c57';
  g.stroke();
  p.curve([[a - 1.7, b - 1.9], [a - 1.6, b - 2.5], [a - 0.9, b - 2.55]], 0.2, '#ffffff');
  for (const s of [-1, 1]) (g.fillStyle = '#2c2022'), g.beginPath(), g.ellipse(a + s * 0.85, b - 0.7, 0.2, 0.32, 0, 0, 7), g.fill();
  p.curve([[a - 0.7, b + 0.05], [a, b + 0.6], [a + 0.7, b + 0.05]], 0.15, '#8c3f4b');
  p.box(x, y + top, w, 0.12, '#2f6d66');
  // The month: French first.
  const [fr, en] = MONTHS[date.getMonth()].split(' ');
  p.write(fr, x + 0.8, y + 9.1, 1.2, '#2c2022', { wide: 0.2 });
  p.write(en, x + w - 0.8, y + 9.5, 0.75, '#a5483c', { from: 'right', wide: 0.12 });
  const { cells } = monthPage(date);
  const [cw, ch, gx, gy] = [2.4, 1.98, x + 0.6, y + 11.7];
  ['D', 'L', 'M', 'M', 'J', 'V', 'S'].forEach((c, i) => p.write(c, gx + (i + 0.5) * cw, gy - 0.72, 0.5, i ? '#2c2022' : '#a5483c', { from: 'middle' }));
  for (let i = 0; i <= 7; i++) p.box(gx + i * cw - 0.02, gy, 0.04, 6 * ch, '#a99b7d');
  for (let i = 0; i <= 6; i++) p.box(gx, gy + i * ch - 0.02, 7 * cw, 0.04, '#a99b7d');
  cells.forEach(({ day, own, past, today, circled }, i) => {
    const [cx, cy] = [gx + (i % 7) * cw, gy + Math.floor(i / 7) * ch];
    if (today) p.box(cx + 0.06, cy + 0.06, cw - 0.12, ch - 0.12, '#f2c94c', 0.75);
    p.write(String(day), cx + 0.3, cy + 0.28, own ? 0.78 : 0.6, own ? (i % 7 ? '#2c2022' : '#a5483c') : '#b5a98d', { wide: own ? 0.115 : 0.08 });
    // Crossed out with a felt pen, every one by hand.
    const j = () => (random() - 0.5) * 0.4;
    if (past) for (const [u, v] of [[0.25, 2.15], [2.15, 0.25]]) p.curve([[cx + u + j(), cy + 0.25 + j()], [cx + 1.2 + j() * 0.5, cy + 1 + j() * 0.5], [cx + v + j(), cy + 1.75 + j()]], 0.17, own ? '#b0402f' : '#cf9a86', 0.86);
    if (circled) {
      const from = 4 + (i % 3) * 0.5;
      p.curve(Array.from({ length: 22 }, (_, k) => { const t = from + (k / 21) * 6.9, r = 1 + 0.06 * (k / 21 - 0.5); return [cx + 0.95 + 1.0 * r * Math.cos(t), cy + 0.68 + 0.62 * r * Math.sin(t)]; }), 0.10, '#27447c', 0.9);
      p.scrawl(cx + 0.35, cy + 1.78, 1.5, 0.26, '#27447c', random, 0.055);
    }
  });
  age(p, PIECES.calendar, random, 0.6);
}

function poster(p) {
  const { g } = p;
  const [x, y, w, h] = PIECES.poster;
  const random = chance(31);
  p.box(x, y, w, h, '#d9cdb0');
  const [ix, iy, iw, ih] = [x + 0.7, y + 0.7, w - 1.4, h - 1.4];
  g.save();
  g.beginPath();
  g.rect(ix, iy, iw, ih);
  g.clip();
  const night = g.createLinearGradient(0, iy, 0, iy + ih);
  night.addColorStop(0, '#22244d');
  night.addColorStop(0.6, '#33366a');
  night.addColorStop(1, '#4b4478');
  g.fillStyle = night;
  g.fillRect(ix, iy, iw, ih);
  for (let i = 0; i < 260; i++) (g.fillStyle = random() < 0.2 ? '#f0d9b0' : '#c9cbe6'), (g.globalAlpha = 0.25 + 0.75 * random()), g.beginPath(), g.arc(ix + iw * random(), iy + ih * random() * 0.9, 0.02 + 0.05 * random() ** 4, 0, 7), g.fill();
  g.globalAlpha = 1;
  // A planet of bands, its ring before and behind it, and its shadow.
  const [a, b, r] = [x + w / 2, y + 9.4, 4.3];
  const ring = (from, to) => {
    for (const [k, wide, c] of [[1.78, 0.62, '#a98f6a'], [1.58, 0.34, '#e8d29a'], [1.42, 0.2, '#8d765c']]) {
      g.beginPath();
      g.ellipse(a, b, r * k, r * k * 0.24, -0.16, from, to);
      g.lineWidth = wide;
      g.strokeStyle = c;
      g.stroke();
    }
  };
  ring(Math.PI, Math.PI * 2);
  g.save();
  g.beginPath();
  g.arc(a, b, r, 0, 7);
  g.clip();
  ['#d99a5b', '#cf8c52', '#e0ab6c', '#c57b4c', '#b86f4c', '#d08f58', '#a96245', '#94553f'].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(a, b - r + i * 1.08, r * 1.3, 0.8 + 0.5 * (i % 3), -0.16, 0, 7);
    g.rect(a - r, b - r + i * 1.08, 2 * r, 2);
    g.fill();
  });
  const shade = g.createRadialGradient(a - 1.6, b - 1.8, 0.6, a, b, r * 1.1);
  shade.addColorStop(0, 'rgba(255,232,190,0.25)');
  shade.addColorStop(0.55, 'rgba(60,24,40,0.12)');
  shade.addColorStop(1, 'rgba(24,14,44,0.75)');
  g.fillStyle = shade;
  g.fillRect(a - r, b - r, 2 * r, 2 * r);
  g.restore();
  ring(0, Math.PI);
  g.restore();
  p.write('SATURNUS', a, y + 17.6, 1.35, '#d88a9a', { from: 'middle', wide: 0.24 });
  p.write('10-IV-MMXI', a, y + 20.2, 0.6, '#8f8cb0', { from: 'middle' });
  // It has hung folded in eight once.
  for (const [u, v, s, t] of [[x, y + h / 2, w, 0.05], [x + w / 2, y, 0.05, h], [x, y + h / 4, w, 0.03], [x, y + (h * 3) / 4, w, 0.03]]) p.box(u, v, s, t, '#d9cdb0', 0.35);
  age(p, PIECES.poster, random, 0.7);
}

/** Pencils, crayons, a biro: what was pinned and taped up. No person in any of it. */
function scraps(p) {
  const { g } = p;
  const random = chance(77);
  const sheetOf = (name, colour) => (p.box(...PIECES[name], colour), PIECES[name]);
  {
    // A postcard: the moon over hills and a lake.
    const [x, y, w, h] = sheetOf('landscape', '#efe9dc');
    g.save();
    g.beginPath();
    g.rect(x + 0.35, y + 0.35, w - 0.7, h - 0.7);
    g.clip();
    const sky = g.createLinearGradient(0, y, 0, y + h);
    [[0, '#25335f'], [0.45, '#4d5c8c'], [0.62, '#9a86a0'], [0.7, '#d0a08c']].forEach(([k, c]) => sky.addColorStop(k, c));
    g.fillStyle = sky;
    g.fillRect(x, y, w, h);
    const moon = g.createRadialGradient(x + 6.9, y + 2, 0.5, x + 6.9, y + 2, 2.2);
    moon.addColorStop(0, 'rgba(255,243,200,0.55)');
    moon.addColorStop(1, 'rgba(255,243,200,0)');
    g.fillStyle = moon;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#f6ecc4';
    g.beginPath();
    g.arc(x + 6.9, y + 2, 0.62, 0, 7);
    g.fill();
    for (const [level, tall, colour, k] of [[4.6, 0.9, '#52627f', 0.9], [5.1, 0.8, '#3b5a5e', 1.4], [5.7, 0.6, '#2c4a3e', 2.2]]) {
      p.line([[x, y + h], ...Array.from({ length: 40 }, (_, i) => { const u = (i / 39) * w; return [x + u, y + level - tall * (0.5 * Math.sin(u * k + level) + 0.3 * Math.sin(u * k * 2.3) + 0.12 * Math.sin(u * k * 9))]; }), [x + w, y + h]], 0, '', { fill: colour });
    }
    p.box(x, y + 6.3, w, 2, '#5b6f96');
    for (let i = 0; i < 30; i++) p.box(x + 6.9 + (random() - 0.5) * 1.4, y + 6.35 + random() * 1.1, 0.1 + 0.4 * random(), 0.05, '#f0e3b8', 0.7);
    g.restore();
    age(p, PIECES.landscape, random, 0.5);
  }
  const crayon = (points, wide, colour) => { for (let i = 0; i < 3; i++) p.curve(points.map(([a, b]) => [a + (random() - 0.5) * 0.07, b + (random() - 0.5) * 0.07]), wide * (0.4 + 0.5 * random()), colour, 0.55); };
  const hatch = (inside, [x, y, w, h], colour, step = 0.13) => { for (let k = 0; k < h; k += step) { const run = []; for (let u = 0; u <= w; u += 0.12) if (inside(u, k + 0.10 * Math.sin(u * 5))) run.push([x + u, y + k + 0.12 * Math.sin(u * 3 + k * 9) - u * 0.12]); if (run.length > 2) p.curve(run, 0.075 + 0.05 * random(), colour, 0.6); } };
  {
    // The cactus of the desk, drawn by a small child.
    const [x, y, w, h] = sheetOf('cactus', '#d9cfae');
    const body = (u, v) => Math.abs(u - 1.2) < 0.72 * Math.min(1, (v + 0.05) ** 0.4) && v < 2.7;
    hatch(body, [x + 2, y + 0.9, 2.6, 2.7], '#5d8a58');
    hatch((u, v) => Math.hypot(u - 0.5, (v - 0.8) * 0.7) < 0.42, [x + 4, y + 1.2, 1.2, 1.6], '#6d9a5e');
    crayon([[x + 2.45, y + 3.5], [x + 2.4, y + 1.6], [x + 2.8, y + 0.75], [x + 3.5, y + 0.75], [x + 3.95, y + 1.5], [x + 3.9, y + 3.5]], 0.14, '#33603a');
    crayon([[x + 2, y + 3.5], [x + 4.5, y + 3.6], [x + 4.1, y + 5], [x + 2.4, y + 5], [x + 2, y + 3.5]], 0.16, '#a5593a');
    hatch((u, v) => u > v * 0.2 && u < 2.3 - v * 0.2, [x + 2.1, y + 3.75, 2.4, 1.2], '#b8694a');
    crayon([[x + 3.1, y + 0.75], [x + 2.9, y + 0.35], [x + 3.25, y + 0.5], [x + 3.4, y + 0.3], [x + 3.35, y + 0.75]], 0.12, '#d0607c');
    crayon([[x + 5.6, y + 1], [x + 6.1, y + 0.6], [x + 6.6, y + 1], [x + 6.1, y + 1.5], [x + 5.6, y + 1]], 0.13, '#d8a72e');
    for (let i = 0; i < 7; i++) { const a = i * 0.9; crayon([[x + 6.1 + 0.6 * Math.cos(a), y + 1.05 + 0.6 * Math.sin(a)], [x + 6.1 + 0.8 * Math.cos(a), y + 1.05 + 0.8 * Math.sin(a)], [x + 6.1 + Math.cos(a), y + 1.05 + Math.sin(a)]], 0.1, '#d8a72e'); }
    age(p, PIECES.cactus, random);
  }
  {
    // A kite.
    const [x, y] = sheetOf('kite', '#c3b9d2');
    const at = ([a, b]) => [x + 2.9 + a, y + 2.7 + b];
    const corner = [[0.6, -1.9], [1.5, 0.1], [-0.5, 1.8], [-1.4, -0.5]];
    p.line(corner.map(at), 0, '', { close: true, fill: '#b7696e', alpha: 0.5 });
    hatch((u, v) => { const [a, b] = [u - 1.6, v - 2]; return Math.abs(a * 0.93 + b * 0.28) / 1.35 + Math.abs(b * 0.95 - a * 0.28) / 1.8 < 0.93; }, [x + 1.3, y + 0.8, 3.2, 4], '#b1454e');
    crayon([...corner, corner[0]].map(at), 0.13, '#7a2c38');
    crayon([corner[0], corner[2]].flatMap((c, i, all) => (i ? [at([0.1, 0]), at(c)] : [at(c)])), 0.09, '#7a2c38');
    crayon([corner[1], [0, -0.2], corner[3]].map(at), 0.09, '#7a2c38');
    crayon([[-0.5, 1.8], [-1.1, 2.4], [-0.4, 2.9], [-1.2, 3.4], [-0.9, 4.1]].map(at), 0.08, '#5b4f7a');
    for (const [a, b] of [[-0.8, 2.3], [-0.8, 3.1]]) crayon([[a - 0.3, b - 0.15], [a, b], [a + 0.3, b + 0.15]].map(at), 0.16, '#d8a72e');
    age(p, PIECES.kite, random);
  }
  const note = (name, colour, ink, { ruled = null, rows = 5, high = 0.32, wide = 0.05, from = 0.5 } = {}) => {
    const [x, y, w, h] = sheetOf(name, colour);
    if (ruled) for (let k = 1.1; k < h - 0.2; k += 0.62) p.box(x, y + k, w, 0.025, ruled, 0.6);
    for (let i = 0; i < rows; i++) p.scrawl(x + from + 0.1 * random(), y + 1.05 + i * (ruled ? 0.62 : 0.85), (w - from - 0.4) * (i === rows - 1 ? 0.5 : 0.8 + 0.2 * random()), high, ink, random, wide);
    return [x, y, w, h];
  };
  {
    const [x, y, , h] = note('cream', '#e8dfc6', '#33343c', { ruled: '#7f9cc0', rows: 8, high: 0.24, from: 1.15, wide: 0.04 });
    p.box(x + 0.9, y, 0.035, h, '#c46a68', 0.7);
    age(p, PIECES.cream, random);
  }
  note('yellow', '#e9c95a', '#27447c', { rows: 4, high: 0.42, wide: 0.075 });
  p.curve([[PIECES.yellow[0] + 0.6, PIECES.yellow[1] + 5.5], [PIECES.yellow[0] + 2.6, PIECES.yellow[1] + 5.25], [PIECES.yellow[0] + 4.6, PIECES.yellow[1] + 5.45]], 0.08, '#27447c');
  note('pink', '#d88a9a', '#4a2a3c', { rows: 3, high: 0.36, wide: 0.07 });
  {
    // Boxes to tick: what is to be taken, and when.
    const [x, y] = note('blue', '#9cc3cf', '#2f3a4c', { rows: 5, high: 0.27, from: 1.3 });
    for (let i = 0; i < 5; i++) {
      p.line([[x + 0.5, y + 0.72 + i * 0.85], [x + 0.9, y + 0.72 + i * 0.85], [x + 0.9, y + 1.12 + i * 0.85], [x + 0.5, y + 1.12 + i * 0.85]], 0.035, '#2f3a4c', { close: true });
      if (i < 3) p.curve([[x + 0.5, y + 0.85 + i * 0.85], [x + 0.68, y + 1.08 + i * 0.85], [x + 1.08, y + 0.52 + i * 0.85]], 0.075, '#a5483c');
    }
  }
}

/** What stands on the shelf and on the desk. */
const BACKS = [['#8c3f4b', 'ATLAS', '#d9b878'], ['#a87836', 'FLORA', '#4a2c1c'], ['#3f617d', 'ANATOMIA', '#d5cfb4'], ['#5a7452', 'INSECTA', '#e0d8b4'], ['#67507a', 'NOX', '#d8c0e0'], ['#b9b2bd', 'OCTOPUS', '#4a4658'], ['#8f4a37', 'TERRA', '#e6cfa0'], ['#4c7397', 'LUNA', '#e8e4d0']];
export const backOf = (i) => { const [x, y, , h] = PIECES.backs; return [x + 0.1 + i * 2.1, y, 1.9, h]; };
function objects(p) {
  const random = chance(12);
  const { g } = p;
  BACKS.forEach(([cloth, title, ink], i) => {
    const [x, y, w, h] = backOf(i);
    p.box(x - 0.1, y, 2.1, h, cloth);
    for (const k of [0.55, 0.75, h - 0.7]) p.box(x + 0.2, y + k, 1.5, 0.07, ink, 0.8);
    g.save();
    g.translate(x + w / 2 + 0.28, y + 1.5);
    g.rotate(Math.PI / 2);
    p.write(title, 0, 0, 0.56, ink, { wide: 0.075 });
    p.write(title.slice(1, 4), 4.9, 0.1, 0.3, ink, { wide: 0.045 });
    g.restore();
  });
  age(p, PIECES.backs, random, 1.5);
  // The scale of the radio: two rows of numbers, a red mark, lines.
  {
    const [x, y, w, h] = PIECES.dial;
    p.box(x, y, w, h, '#e6b25e');
    p.write('FM', x + 0.35, y + 0.75, 0.55, '#a5483c', { wide: 0.09 });
    p.write('AM', x + 0.35, y + 3.4, 0.55, '#3a2b2a', { wide: 0.09 });
    [88, 92, 96, 100, 104, 108].forEach((n, i) => p.write(String(n), x + 2.5 + i * 1.66, y + 0.85, 0.52, '#3a2b2a', { from: 'middle', wide: 0.085 }));
    [54, 65, 80, 100, 130, 160].forEach((n, i) => p.write(String(n), x + 2.5 + i * 1.66, y + 3.5, 0.45, '#3a2b2a', { from: 'middle', wide: 0.07 }));
    for (let i = 0; i <= 50; i++) p.box(x + 2.2 + i * 0.178, y + 1.8, 0.035, i % 5 ? 0.3 : 0.55, '#5a3a22'), p.box(x + 2.2 + i * 0.178, y + (i % 5 ? 2.9 : 2.65), 0.035, i % 5 ? 0.25 : 0.5, '#5a3a22');
    p.box(x + 2, y + 2.48, w - 2.4, 0.04, '#5a3a22');
  }
  // A carton with a label; the lid of a tin.
  {
    const [x, y, w, h] = PIECES.box;
    p.box(x, y, w, h, '#b08b60');
    p.box(x, y + 1.5, w, 1.1, '#c9a874', 0.75);
    p.box(x + 3.6, y + 3.2, 3.2, 1.9, '#e0d6bd');
    p.scrawl(x + 3.9, y + 4, 2.4, 0.3, '#3a3b46', random, 0.06);
    p.scrawl(x + 3.9, y + 4.7, 1.6, 0.26, '#3a3b46', random, 0.05);
    age(p, PIECES.box, random, 1.6);
  }
  p.box(...PIECES.cloth, '#8c3f4b');
  p.box(...PIECES.lid, '#6b7a5a');
  for (const [name, colour] of [['yellowPaint', '#d8a92c'], ['redPaint', '#a83c44'], ['bluePaint', '#3f74a4'], ['woodTip', '#d6ab78'], ['lead', '#2b2a2e'], ['ferrule', '#b9a878'], ['eraser', '#c4808a']]) p.box(...PIECES[name], colour);
  {
    // Along the pencils: gold letters, and the marks of teeth.
    for (const [name, ink] of [['yellowPaint', '#4a3a1c'], ['redPaint', '#e0c088'], ['bluePaint', '#d8d4c0']]) {
      const [x, y] = PIECES[name];
      for (let k = 0; k < 6; k += 2) p.write('HB 2', x + 0.4, y + 0.2 + k * 0.5, 0.22, ink, { wide: 0.05 });
    }
    const [x, y, , h] = PIECES.woodTip;
    for (let i = 0; i < 50; i++) p.box(x, y + (i / 50) * h, 5, 0.02, random() < 0.5 ? '#b98a58' : '#e6c394', 0.6);
    const [a, b] = PIECES.ferrule;
    for (let i = 0; i < 5; i++) p.box(a + 0.5 + i * 0.3, b, 0.1, 3, '#7d6f4c', 0.8);
  }
  {
    // The cut of a book: three hundred sheets.
    const [x, y, w, h] = PIECES.sheets;
    p.box(x, y, w, h, '#d9cdb0');
    for (let k = 0; k < h; k += 0.045) p.box(x, y + k + 0.015 * random(), w, 0.012 + 0.02 * random(), random() < 0.75 ? '#a5906a' : '#efe6ce', 0.25 + 0.4 * random());
    for (let i = 0; i < 60; i++) p.box(x + w * random(), y, 0.2 + 2 * random(), h, random() < 0.6 ? '#8f7650' : '#f0e6cc', 0.05);
  }
  {
    const [x, y, w, h] = PIECES.label;
    p.box(x, y, w, h, '#e8e0cb');
    p.box(x, y, w, 0.7, '#a5483c');
    p.scrawl(x + 0.5, y + 1.7, 6, 0.36, '#33343c', random, 0.06);
    p.scrawl(x + 0.5, y + 2.5, 4, 0.36, '#33343c', random, 0.06);
  }
}

/** Book cloth: threads over and under each other, and worn pale where it bends. */
const WOVEN = `
  vec3 way_ = abs(flat_);
  vec2 q_ = 46.0 * (way_.y > 0.7 ? at.local.xz : way_.x > way_.z ? at.local.zy : at.local.xy);
  float cloth_ = step(46.3, at.cm.x) * step(at.cm.y, 8.3);
  float over_ = mix(0.5, 0.5 + 0.5 * sin(q_.x) * sin(q_.y), cloth_);
  float near_ = smoothstep(52.0, 26.0, vAway);
  s.tint *= 1.0 + 0.26 * (over_ - 0.5) * near_; s.rough = min(1.0, s.rough + 0.10); s.deep *= 0.8 + 0.2 * over_;
  s.tint = mix(s.tint, vec3(0.42, 0.36, 0.28), 0.42 * smoothstep(0.45, 0.9, vEdge * (0.4 + at.fine.r)));`;

/** → { material(more), page(date) }: `material`: paper with the sheet on it; woven: book cloth. */
export function* createPrint(kit, date) {
  const shrink = kit.level.tiles;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [2048 / shrink, 1024 / shrink];
  const g = canvas.getContext('2d', { alpha: false });
  g.scale(canvas.width / W, canvas.height / H);
  g.lineCap = g.lineJoin = 'round';
  const p = pen(g);
  p.box(0, 0, W, H, '#cfc4a8');
  calendar(p, date);
  yield;
  poster(p);
  yield;
  scraps(p);
  yield;
  objects(p);
  yield;
  const texture = new THREE.CanvasTexture(canvas);
  Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: kit.level.sharp, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const paper = kit.tiles.get('paper');
  let users = 0;
  /** The fibres of the paper are those of its tile, at their own size. */
  const surface = (woven) => 'vec4 fibre_ = texture(uForm, at.cm / 21.0 * 1.7); tilt = (fibre_.rg * 2.0 - 1.0) * uMore.x * smoothstep(80.0, 35.0, vAway); s.deep = fibre_.b; s.rough = clamp(uLook.x * (0.76 + 0.10 * fibre_.a) + uLook.y, 0.03, 1.0);' + (woven ? WOVEN : '');
  return {
    texture,
    material({ woven = false, after = '', uniforms = {}, ...more } = {}) {
      const one = kit.make('paper', { colour: '#ffffff', through: 0, age: [0, 0.12, 0.25, 0.1], tint: [0.45, 0.42, 0.36], surface: surface(woven) + after, uniforms: { ...uniforms, uTint: { value: texture }, uForm: { value: paper.form }, uTile: { value: [W, H] } }, ...more });
      users++;
      one.addEventListener('dispose', () => --users || texture.dispose());
      return one;
    },
    /** Another day: the page is drawn again. */
    page(day) {
      calendar(p, day);
      texture.needsUpdate = true;
    },
  };
}

/** Puts a shape's own uv, which run over `from` [w, h] cm, on a piece of the sheet. turn: the piece lies across. inset: cm of the piece that stay outside. */
export function onto(geometry, piece, from, { turn = false, inset = 0.06, shift = [0, 0] } = {}) {
  const [x, y, w, h] = typeof piece === 'string' ? PIECES[piece] : piece;
  const { uv } = geometry.attributes;
  const into = (v) => Math.min(1, Math.max(0, v));
  for (let i = 0; i < uv.count; i++) {
    let [a, b] = [into((uv.getX(i) - shift[0]) / from[0]), into((uv.getY(i) - shift[1]) / from[1])];
    if (turn) [a, b] = [b, 1 - a];
    uv.setXY(i, x + inset + a * (w - 2 * inset), y + inset + b * (h - 2 * inset));
  }
  return geometry;
}
/** The same by a point's own place: way(p, n) → [0..1, 0..1]. */
export function ontoBy(geometry, piece, way) {
  const [x, y, w, h] = typeof piece === 'string' ? PIECES[piece] : piece;
  const { position, normal, uv } = geometry.attributes;
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = way(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i), uv.getX(i), uv.getY(i));
    uv.setXY(i, x + 0.06 + Math.min(1, Math.max(0, a)) * (w - 0.12), y + 0.06 + Math.min(1, Math.max(0, b)) * (h - 0.12));
  }
  return geometry;
}
