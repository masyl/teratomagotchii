/** Gotchii from close by: 60 wide on his four squares, a lump of skin with a face, and on it what is so of him. No numbers: more or less of each. */
import { dithers } from './screen.js';
import { shadow, solid } from './solid.js';

/** His body about its middle: half of it across and down, and where it is not round. */
const [RX, RY] = [30, 25];
export const lump = (angle) => 1 + 0.035 * Math.sin(3 * angle + 0.6) + 0.03 * Math.sin(2 * angle + 2.1) + 0.014 * Math.sin(7 * angle);
/** The roots of his three patches of hair, from his middle, and which way each grows: [x, y, angle, how many, long]. */
export const TUFTS = [
  { at: [-20, -13], way: -62, wide: 74, many: 6, long: 14 },
  { at: [3, -22], way: 4, wide: 96, many: 8, long: 17 },
  { at: [23, -11], way: 58, wide: 66, many: 5, long: 13 },
];
/** Where he is dirty, first come first: [x, y, across, down]. */
const DIRT = [[-19, 12, 6, 4], [17, 14, 7, 4], [-6, -13, 5, 3], [24, 1, 4, 5], [-26, 0, 3, 5], [3, 21, 7, 2], [12, -14, 4, 3], [-13, 19, 5, 2]];

/** One lock: a curved wedge that ends in a point, with a dark line around it. */
export function lock(screen, x, y, angle, long, wide, curl, [fill, light]) {
  const points = [];
  for (let i = 0; i <= long; i++) {
    const a = ((angle + curl * (i / long)) * Math.PI) / 180;
    points.push([x, y, Math.max(0.45, wide * (1 - i / long) ** 0.8)]);
    x += Math.sin(a);
    y -= Math.cos(a);
  }
  for (const [px, py, r] of points) screen.disc(px, py, r + 1, r + 1, 0);
  for (const [px, py, r] of points) if (r > 0.6) screen.disc(px, py, r, r, fill);
  for (const [px, py, r] of points.slice(2, Math.floor(long * 0.62))) screen.put(Math.floor(px - r * 0.4), Math.floor(py), light);
}

/** tangle: 0..1. The more of it, the wilder the locks and the more knots. */
function hair(screen, x, y, tangle, beat) {
  const isKnotted = tangle >= 0.7;
  const isSmooth = tangle < 0.1;
  const knots = isSmooth ? 0 : tangle < 0.4 ? 1 : isKnotted ? 3 : 2;
  TUFTS.forEach(({ at, way, wide, many, long }, n) => {
    for (let k = 0; k < many; k++) {
      // From the outer locks to the middle ones, which lie over them.
      const i = k % 2 ? many - 1 - (k >> 1) : k >> 1;
      const part = many > 1 ? i / (many - 1) - 0.5 : 0;
      const wild = isSmooth ? 0 : (((i * 7 + n * 5) % 11) / 11 - 0.5) * (isKnotted ? 130 : 20 + tangle * 70);
      const sway = Math.sin(beat * 1.6 + n * 2 + i) * 2;
      const [rx, ry] = [x + at[0] + part * 12, y + at[1] + Math.abs(part) * 5];
      lock(screen, rx, ry, way + part * wide + wild * 0.35 + sway, long * (isKnotted ? 0.8 : 1) - Math.abs(part) * 4, 2.5, wild + part * 30, i % 3 === 1 ? [2, 3] : [1, 2]);
    }
    // Knots.
    for (let i = 0; i < knots; i++) {
      const [kx, ky] = [x + at[0] + Math.sin(((way + i * 50 - 40) * Math.PI) / 180) * 9, y + at[1] - Math.cos(((way + i * 50 - 40) * Math.PI) / 180) * 9];
      screen.disc(kx, ky, 3.6, 3.2, 0);
      screen.disc(kx, ky, 2.6, 2.2, 1);
      screen.put(Math.floor(kx - 1), Math.floor(ky - 1), 2);
    }
  });
}

/** The lamp on a bare head. */
function shine(screen, x, y) {
  for (let i = -8; i <= 3; i++) screen.rect(Math.round(x - 4 + i), Math.round(y - 20 + ((i + 1) / 6) ** 2 * 1.6), 1, i > -6 && i < 1 ? 2 : 1, 7);
  screen.rect(x + 3, Math.round(y - 18), 2, 2, 7);
}

/** An eye: its middle, how large; look: [x, y], -1..1; lid: 0 open .. 1 shut. */
function eye(screen, cx, cy, r, look, lid) {
  screen.disc(cx, cy, r + 1.4, r + 1.6, 9);
  screen.disc(cx, cy, r + 0.6, r + 0.8, 0);
  if (lid >= 1) {
    screen.disc(cx, cy, r, r + 0.2, 10);
    screen.disc(cx - 1, cy - 1.4, r * 0.7, r * 0.6, 11);
    for (let i = -r; i <= r; i++) screen.rect(Math.round(cx + i - 0.5), Math.round(cy + r * 0.45 - (i / r) ** 2 * 2.2), 1, 2, 0);
    return;
  }
  screen.disc(cx, cy, r - 0.3, r - 0.1, 7);
  const [px, py, big] = [cx + look[0] * r * 0.34, cy + look[1] * r * 0.34 + 0.6, r * 0.62];
  screen.disc(px, py, big, big + 0.3, 0);
  screen.disc(px - big * 0.35, py - big * 0.4, Math.max(1, big * 0.36), Math.max(1, big * 0.36), 7);
  screen.put(Math.floor(px + big * 0.35), Math.floor(py + big * 0.45), 14);
  // The shade of the lid on the white.
  const edge = cy - r + lid * 2 * r;
  for (let y = Math.floor(cy - r - 1); y < cy + r + 1; y++) {
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (((x + 0.5 - cx) / (r + 0.2)) ** 2 + ((y + 0.5 - cy) / (r + 0.4)) ** 2 > 1) continue;
      if (y < edge - 1) screen.put(x, y, 10);
      else if (y < edge) screen.put(x, y, 0);
    }
  }
}

/** A blanket up to his chin, its hem folded over, spread out around him: it shows how round he is under it. */
function blanket(screen, x, cy) {
  const hem = (px) => cy + 15 + 4 * ((px - x) / 40) ** 2;
  const wide = (py) => 34 + Math.min(10, (py - cy - 15) * 0.8);
  const end = (px) => cy + 41 + Math.sin(px / 5.5) * 1.2 - 3 * Math.max(0, Math.abs(px - x) / 44 - 0.7) * 10;
  const height = (px, py) => {
    if (Math.abs(px - x) > wide(py) || py < hem(px) || py > end(px)) return null;
    const [dx, dy] = [(px - x) / 31, (py - cy) / 30];
    const over = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)) * 17;
    // Away from him it lies in folds.
    const fold = Math.sin(((px - x) * 0.9 + (px < x ? -1 : 1) * (py - cy) * 0.5) / 4.6) * 0.9;
    return 3 + Math.max(over, fold + 1) + Math.min(0, end(px) - py - 2);
  };
  solid(screen, [x - 46, cy + 12, x + 46, cy + 44], height, { ramp: [4, 5, 5, 6], steps: [0.32, 0.62, 0.97] });
  for (let px = x - 34; px <= x + 34; px++) {
    const y = Math.round(hem(px));
    screen.rect(px, y, 1, 1, 0);
    screen.rect(px, y + 1, 1, 4, 7);
    screen.put(px, y + 4, 6);
    screen.put(px, y + 5, 4);
  }
  for (let py = Math.round(cy + 26); py < cy + 40; py += 6) for (let px = x - 40 + (py % 4) * 2; px < x + 40; px += 8) if (height(px, py) !== null && height(px + 2, py + 2) !== null) screen.rect(px, py, 2, 2, 6);
}

const AMOUNT = { low: 0.1, middle: 0.5, high: 0.85 };
/**
 * him: { bands: { Hunger, Dirt, Tangle, Fatigue: 'low' | 'middle' | 'high' }, amounts: { Dirt, Tangle } 0..1, or as the bands say; wet, insideOut, asleep, tucked, bald };
 * [x, y]: the middle of his squares; look: [x, y], -1..1, where he looks; squash: 0..1, how flat he is pressed; swell: 0..1, on his way inside out; suds: 0..1,
 * side: 'right' or 'left', where they are. → { box: [x, y, wide, high], face: the part of him that nothing should cover, null when he has none; mouth }
 */
export function drawHim(screen, x, y, him, { beat = 0, look = [0, 0], squash = 0, swell = 0, chew = false, isBlinking = false, suds = 0, side = 'right' } = {}) {
  const breath = Math.sin(beat * 1.1) * 0.5;
  const [rx, ry] = [RX * (1 + squash * 0.12 - swell * 0.2), RY * (1 - squash * 0.3 + swell * 0.12) + breath];
  const cy = y + 2 + squash * 6 - breath;
  shadow(screen, x + 3, y + RY - 1, RX + 3, 11);
  const { insideOut } = him;
  const height = (px, py) => {
    const [dx, dy] = [(px - x) / rx, (py - cy) / ry];
    // Wider below than above: he sags.
    const sag = dx / (1 + dy * 0.07);
    const d = Math.hypot(sag, dy) / (insideOut ? 1 : lump(Math.atan2(dy, dx)));
    return d >= 1 ? null : Math.sqrt(1 - d * d) * 23;
  };
  solid(screen, [Math.floor(x - rx * 1.12), Math.floor(cy - ry * 1.1), Math.ceil(x + rx * 1.12), Math.ceil(cy + ry * 1.1)], height, { ramp: insideOut ? [4, 5, 6, 7] : [8, 9, 10, 11], steps: [0.3, 0.52, 0.955], band: 0.12 });
  const box = [Math.round(x - rx), Math.round(cy - ry), Math.round(rx * 2), Math.round(ry * 2)];
  const isOn = (px, py) => height(px, py) !== null;
  const { Hunger, Dirt, Tangle, Fatigue } = him.bands;
  const { Dirt: dirt = AMOUNT[Dirt], Tangle: tangle = AMOUNT[Tangle] } = him.amounts ?? {};

  if (dirt >= 0.1) {
    for (const [dx, dy, across, down] of DIRT.slice(0, Math.min(8, Math.ceil(dirt * 9)))) {
      for (let j = -down; j <= down; j++) {
        for (let i = -across; i <= across; i++) {
          const [px, py] = [Math.round(x + dx + i), Math.round(cy + dy + j)];
          const d = (i / across) ** 2 + (j / down) ** 2 + 0.24 * Math.sin(i * 1.7 + j * 2.3 + dx);
          if (d < 1 && isOn(px + 0.5, py + 0.5)) screen.put(px, py, d < 0.3 ? 1 : dithers(px, py, d < 0.7 ? 0.62 : 0.3) ? 1 : 8);
        }
      }
    }
  }
  if (insideOut) {
    // A seam, and nothing else.
    for (let i = -24; i <= 24; i++) {
      const py = Math.round(cy + 5 + (1 - (i / 26) ** 2) * 7);
      screen.put(Math.round(x + i), py, 4);
      if (i % 4 === 0) screen.rect(Math.round(x + i), py - 2, 1, 5, 4);
    }
    return { box, face: null, mouth: [x, cy + 8] };
  }

  // A few pores, a mole.
  for (const [dx, dy] of [[-24, 7], [-21, 5], [20, 9], [23, 7], [8, 17], [-4, 18]]) if (isOn(x + dx, cy + dy)) screen.put(x + dx, Math.round(cy + dy), 9);
  screen.rect(x + 18, Math.round(cy + 4), 2, 2, 8);
  // His cheeks.
  for (const side of [-19, 17]) for (let j = -3; j <= 3; j++) for (let i = -5; i <= 5; i++) if ((i / 5) ** 2 + (j / 3) ** 2 < 1 && dithers(x + side + i, Math.round(cy) + 6 + j, 0.5)) screen.put(x + side + i, Math.round(cy) + 6 + j, 6);

  if (him.bald) shine(screen, x, cy);
  else hair(screen, x, cy, tangle, beat);
  const lid = isBlinking || him.asleep ? 1 : { low: 0, middle: 0.3, high: 0.52 }[Fatigue];
  eye(screen, x - 9.5, cy - 3, 8, look, lid);
  eye(screen, x + 10.5, cy - 2, 5.6, look, lid);
  if (Fatigue === 'high') for (const [ex, wide] of [[-15, 11], [7, 8]]) for (let i = 0; i < wide; i++) screen.put(x + ex + i, Math.round(cy + 7 - ((i / (wide - 1) - 0.5) * 2) ** 2 * 2), 8);

  const [mx, my] = [x + 1, Math.round(cy + 10)];
  const open = chew ? (Math.floor(beat * 3) % 2 ? 1 : 4) : { low: 0, middle: 3, high: 6 }[Hunger];
  if (!open) {
    // Content: the corners go up, and the one tooth shows.
    for (let i = -7; i <= 7; i++) screen.rect(mx + i, Math.round(my + 2 - (i / 7) ** 2 * 3), 1, 2, 0);
    screen.box(mx + 1, my + 2, 5, 5, 7, 0);
  } else {
    screen.disc(mx, my + 1, 8, open / 2 + 2, 0);
    screen.disc(mx, my + 1 + open * 0.3, 5.5, open / 2, 4);
    if (open > 4) screen.disc(mx - 1, my + 4, 3.5, 1.6, 5);
    screen.rect(mx + 1, my - Math.floor(open / 2), 4, 4, 7);
    screen.rect(mx + 5, my - Math.floor(open / 2), 1, 4, 6);
    if (Hunger === 'high') {
      const long = 5 + (Math.floor(beat) % 3);
      screen.rect(mx - 7, my + 2, 3, long, 0);
      screen.rect(mx - 6, my + 2, 1, long, 15);
      screen.disc(mx - 5.5, my + 2 + long, 2.4, 2.4, 0);
      screen.disc(mx - 5.5, my + 2 + long, 1.4, 1.4, 15);
    }
  }
  if (him.wet || suds) wetness(screen, x, cy, beat, suds, isOn, side === 'left' ? -1 : 1);
  if (him.tucked) blanket(screen, x, cy);
  return { box, face: [x - 20, Math.round(cy - 13), 40, 30], mouth: [mx, my + 2] };
}

function wetness(screen, x, cy, beat, suds, isOn, side) {
  for (const [i, [dx, dy]] of [[-25, -2], [21, -6], [-16, 13], [9, 14], [26, 8], [-3, -16]].entries()) {
    const py = Math.round(cy + dy + ((beat + i * 1.3) % 3));
    if (!isOn(x + dx, py)) continue;
    screen.rect(x + dx, py, 2, 3, 14);
    screen.put(x + dx, py, 15);
    screen.put(x + dx, py - 1, 15);
  }
  // Suds: a heap of bubbles where he is washed, thinner toward its edge.
  const many = Math.round(suds * 24);
  for (let i = 0; i < many; i++) {
    const [turn, far] = [i * 2.4, Math.sqrt(i / 24)];
    const [bx, by] = [x + side * (28 + Math.cos(turn) * far * 9), cy - 1 + Math.sin(turn) * far * 15];
    const r = 3.4 - far * 1.7 + ((i * 5) % 3) * 0.4;
    if (side * (bx - x) - r < 18 || !isOn(bx - side * 9, by)) continue;
    screen.disc(bx, by, r + 0.9, r + 0.9, 14);
    screen.disc(bx, by, r, r, 7);
    if (r > 1.8) screen.disc(bx + r * 0.3, by + r * 0.3, r * 0.42, r * 0.42, 15);
  }
}

/**
 * He from behind and so much smaller, as a mirror behind him has it: [x, foot]: the middle of his lower edge. No face; his hair, his dirt, the blanket when he
 * is tucked in.
 */
export function drawHisBack(screen, x, foot, him, { scale = 2 / 3, beat = 0 } = {}) {
  const [rx, ry] = [RX * scale, RY * scale];
  const cy = foot - ry;
  const height = (px, py) => {
    const [dx, dy] = [(px - x) / rx, (py - cy) / ry];
    const d = Math.hypot(dx / (1 + dy * 0.07), dy) / (him.insideOut ? 1 : lump(Math.atan2(dy, -dx)));
    return d >= 1 ? null : Math.sqrt(1 - d * d) * 23 * scale;
  };
  solid(screen, [x - rx * 1.12, cy - ry * 1.1, x + rx * 1.12, cy + ry * 1.1], height, { ramp: him.insideOut ? [4, 5, 6, 7] : [8, 9, 10, 11], steps: [0.3, 0.52, 0.955], band: 0.12 });
  const isOn = (px, py) => height(px + 0.5, py + 0.5) !== null;
  const { Dirt = AMOUNT[him.bands.Dirt], Tangle = AMOUNT[him.bands.Tangle] } = him.amounts ?? {};
  if (Dirt >= 0.1) for (const [dx, dy, across, down] of DIRT.slice(0, Math.min(8, Math.ceil(Dirt * 9)))) {
    const [mx, my, w, d] = [x - dx * scale, cy + (dy - 2) * scale, across * scale, down * scale];
    for (let py = Math.floor(my - d); py <= my + d; py++) for (let px = Math.floor(mx - w); px <= mx + w; px++) if (((px - mx) / w) ** 2 + ((py - my) / d) ** 2 < 1 && isOn(px, py) && dithers(px, py, 0.7)) screen.put(px, py, 1);
  }
  if (him.insideOut) {
    for (let i = -16; i <= 16; i++) screen.put(Math.round(x + i), Math.round(cy + 3 + (1 - (i / 17) ** 2) * 4), 4);
    return;
  }
  if (!him.bald) for (const { at, way, wide, many, long } of TUFTS) for (let k = 0; k < many; k += 1) {
    const part = many > 1 ? k / (many - 1) - 0.5 : 0;
    const wild = Tangle < 0.1 ? 0 : (((k * 7) % 11) / 11 - 0.5) * 80 * Tangle;
    lock(screen, x - (at[0] + part * 12) * scale, cy + (at[1] + Math.abs(part) * 5) * scale, -(way + part * wide) + wild * 0.4 + Math.sin(beat * 1.6 + k) * 2, long * scale - Math.abs(part) * 3, 1.7, -wild, k % 3 === 1 ? [2, 3] : [1, 2]);
  }
  if (him.tucked) for (let py = Math.round(cy - 1); py <= foot; py++) for (let px = Math.floor(x - rx - 2); px <= x + rx + 2; px++) if (isOn(px, py) || (py > cy + 2 && isOn(px, py - 3))) screen.put(px, py, dithers(px, py, 0.4) ? 14 : 13);
}
