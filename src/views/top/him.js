/** Gotchii from close by: 60 wide on his four squares, a lump of skin with a face, and on it what is so of him. No numbers: more or less of each. */
import { dithers } from './screen.js';
import { shadow, solid } from './solid.js';
import { drawTattoos } from './tattoos.js';
import { isStub, longAt } from '../shared/hair.js';
import { flatInk } from '../shared/ink.js';

/** His body about its middle: half of it across and down, and where it is not round. */
const [RX, RY] = [30, 25];
export const lump = (angle) => 1 + 0.035 * Math.sin(3 * angle + 0.6) + 0.03 * Math.sin(2 * angle + 2.1) + 0.014 * Math.sin(7 * angle);
/** The roots of his three patches of hair, from his middle, and which way each grows: [x, y, angle, how many, long]. */
/** (is: which of the patches that he is born with.) */
export const TUFTS = [
  { at: [-20, -13], way: -62, wide: 74, many: 6, long: 14, is: 2 },
  { at: [3, -22], way: 4, wide: 96, many: 8, long: 17, is: 0 },
  { at: [23, -11], way: 58, wide: 66, many: 5, long: 13, is: 1 },
];
/** Where he is dirty, first come first: [x, y, across, down]. */
const DIRT = [[-19, 12, 6, 4], [17, 14, 7, 4], [-6, -13, 5, 3], [24, 1, 4, 5], [-26, 0, 3, 5], [3, 21, 7, 2], [12, -14, 4, 3], [-13, 19, 5, 2]];

/** The markers by their place in INKS: blue, red, green (there is none here), black. */
const INK = [13, 5, 14, 0];
/** What is drawn on him with them, a pixel for each fine cell. */
function drawInk(screen, points, [x, y], [rx, ry], isOn) {
  for (const { x: across, y: down, ink, left } of points) {
    const [px, py] = [Math.floor(x + across * rx), Math.floor(y + down * ry)];
    if (isOn(px + 0.5, py + 0.5) && dithers(px, py, 0.25 + left * 0.75)) screen.put(px, py, INK[ink]);
  }
}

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

/** How long a lock is drawn, of its first length: what was cut is seen, what was grown stays in the picture. */
const drawn = (long) => (long <= 1 ? 0.3 + 0.7 * long : 1 + (long - 1) * 0.45);
/** Which way a lock of a combed patch goes and how much it bends; part: -0.5..0.5 through its patch, way: that of the patch. */
const COMBED = {
  spike: (part, way) => [way * 0.45 + part * 50, 0],
  part: (part, way) => (way < -30 ? [-105, -45] : way > 30 ? [105, 45] : [part < 0 ? -72 + part * 30 : 72 + part * 30, part < 0 ? -50 : 50]),
  flat: (part, way) => (Math.abs(way) > 30 ? [Math.sign(way) * 150, 0] : [part * 190, part * 60]),
};
/** Shaved: a few dots where a lock stood. */
const stubble = (screen, x, y, i) => [[0, 0], [2, 1], [-2, 1], [1, -2], [-1, 3]].forEach(([dx, dy], k) => screen.put(Math.round(x + dx), Math.round(y + dy + 2), (i + k) % 3 ? 0 : 1));

/** tangle: 0..1. The more of it, the wilder the locks and the more knots. his: what was done to it (shared/hair.js), or null. */
function hair(screen, x, y, tangle, beat, share = 1, his = null) {
  const isKnotted = tangle >= 0.7;
  const isSmooth = tangle < 0.1;
  const knots = isSmooth ? 0 : tangle < 0.4 ? 1 : isKnotted ? 3 : 2;
  TUFTS.forEach(({ at, way, wide, many, long, is }, n) => {
    const { longs = [1], style = null } = his?.born[is] ?? {};
    if (longs.every((one) => one < 0.12)) longs.forEach((one, i) => one && stubble(screen, x + at[0] + (longs.length > 1 ? i / (longs.length - 1) - 0.5 : 0) * 16, y + at[1] + ((i * 5) % 7), i));
    if (longs.every((one) => one < 0.12)) return;
    for (let k = 0; k < many; k++) {
      // From the outer locks to the middle ones, which lie over them.
      const i = k % 2 ? many - 1 - (k >> 1) : k >> 1;
      const part = many > 1 ? i / (many - 1) - 0.5 : 0;
      const wild = isSmooth ? 0 : (((i * 7 + n * 5) % 11) / 11 - 0.5) * (isKnotted ? 130 : 20 + tangle * 70);
      const sway = Math.sin(beat * 1.6 + n * 2 + i) * 2;
      const [rx, ry] = [x + at[0] + part * 12, y + at[1] + Math.abs(part) * 5];
      const own = longAt(longs, (i + 0.5) / many);
      if (!own) continue;
      if (isStub(own)) {
        stubble(screen, rx, ry, i);
        continue;
      }
      const [angle, curl] = style ? COMBED[style](part, way) : [way + part * wide + wild * 0.35, wild + part * 30];
      lock(screen, rx, ry, angle + sway, (long * share * (isKnotted ? 0.8 : 1) - Math.abs(part) * 4 * share) * drawn(own), 2.5, curl, i % 3 === 1 ? [2, 3] : [1, 2]);
    }
    // Knots, where the hair is long enough for one.
    const mean = longs.reduce((sum, one) => sum + drawn(one) * (one ? 1 : 0), 0) / longs.length;
    if (style || mean < 0.5) return;
    for (let i = 0; i < knots; i++) {
      const [kx, ky] = [x + at[0] + Math.sin(((way + i * 50 - 40) * Math.PI) / 180) * 9 * mean, y + at[1] - Math.cos(((way + i * 50 - 40) * Math.PI) / 180) * 9 * mean];
      screen.disc(kx, ky, 3.6, 3.2, 0);
      screen.disc(kx, ky, 2.6, 2.2, 1);
      screen.put(Math.floor(kx - 1), Math.floor(ky - 1), 2);
    }
  });
  // What the hair cream made.
  for (const { x: across, y: down, long, style } of his?.more ?? []) {
    const [mx, my, way] = [x + across * RX * 0.85, y + down * RY * 0.85, (Math.atan2(across, 0.35 - down) * 180) / Math.PI];
    for (let i = 0; i < 4; i++) {
      const part = i / 3 - 0.5;
      if (isStub(long)) stubble(screen, mx + part * 8, my, i);
      else lock(screen, mx + part * 8, my + Math.abs(part) * 3, (style === 'spike' ? 0 : style === 'flat' ? 160 : way) + part * 60, 10 * share * drawn(long), 2, part * 30, i % 3 === 1 ? [2, 3] : [1, 2]);
    }
  }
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

const AMOUNT = { low: 0.1, middle: 0.5, high: 0.85 };
/**
 * him: { bands: { Hunger, Dirt, Tangle, Fatigue: 'low' | 'middle' | 'high' }, amounts: { Dirt, Tangle } 0..1, or as the bands say; wet, insideOut, asleep, tucked, bald,
 * warm: there is something hot against him; dazzled: a light is in his eyes; hair: what was done to it, flatHair() of shared/hair.js; covered: something is on him, which is drawn over him (cover.js); tattoos: `state.tattoos.on` };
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
  drawTattoos(screen, him.tattoos, [x, cy], [rx, ry], isOn);
  drawInk(screen, flatInk(him.ink).front, [x, cy], [rx, ry], isOn);
  // His cheeks, larger and pinker when he is warm.
  const [across, down] = him.warm ? [7, 5] : [5, 3];
  for (const side of [-19, 17]) for (let j = -down; j <= down; j++) for (let i = -across; i <= across; i++) if ((i / across) ** 2 + (j / down) ** 2 < 1 && dithers(x + side + i, Math.round(cy) + 6 + j, him.warm ? 0.75 : 0.5)) screen.put(x + side + i, Math.round(cy) + 6 + j, 6);

  // Under the blanket his hair lies flat.
  if (him.bald) shine(screen, x, cy);
  else if (him.covered) hair(screen, x, cy + 4, 0, beat, 0.55, him.hair);
  else hair(screen, x, cy, tangle, beat, 1, him.hair);
  const lid = isBlinking || him.asleep ? 1 : Math.max(him.tucked ? 0.45 : 0, him.dazzled ? 0.6 : 0, { low: 0, middle: 0.3, high: 0.52 }[Fatigue]);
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
 * He from behind and so much smaller, as a mirror behind him has it: [x, foot]: the middle of his lower edge. No face; his hair, his dirt, the blanket when it
 * is around him.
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
  drawTattoos(screen, him.tattoos, [x, cy], [rx, ry], isOn, { scale, isBack: true });
  drawInk(screen, flatInk(him.ink).back, [x, cy], [rx, ry], isOn);
  if (!him.bald) for (const { at, way, wide, many, long, is } of TUFTS) for (let k = 0; k < many; k += 1) {
    const part = many > 1 ? k / (many - 1) - 0.5 : 0;
    const own = him.hair ? longAt(him.hair.born[is].longs, (k + 0.5) / many) : 1;
    if (own < 0.12) continue;
    const wild = Tangle < 0.1 ? 0 : (((k * 7) % 11) / 11 - 0.5) * 80 * Tangle;
    lock(screen, x - (at[0] + part * 12) * scale, cy + (at[1] + Math.abs(part) * 5) * scale, -(way + part * wide) + wild * 0.4 + Math.sin(beat * 1.6 + k) * 2, (long * scale - Math.abs(part) * 3) * drawn(own), 1.7, -wild, k % 3 === 1 ? [2, 3] : [1, 2]);
  }
  if (him.covered) for (let py = Math.floor(cy - ry - 4); py <= foot; py++) for (let px = Math.floor(x - rx - 2); px <= x + rx + 2; px++) {
    const d = Math.hypot((px + 0.5 - x) / (rx + 2), py < cy ? (py - cy) / (ry + 3) : 0);
    if (d < 1) screen.put(px, py, d > 0.93 ? 0 : (px - Math.round(x) + 60) % 8 < 3 || (py + 60) % 8 < 3 ? 13 : 14);
  }
}
