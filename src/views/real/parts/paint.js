import { dice } from './life.js';

/**
 * The two drawings that an eye needs, stroke by stroke on a canvas: the vessels in its white, and the threads of its iris. Made here, from the seed of the body;
 * numbers, no colours: the shader gives those. Pure of three.js.
 */

const TAU = Math.PI * 2;
/** How far from the middle of the cornea the drawing of the white goes, rad. */
export const WHITE_TO = 1.85;

const canvasOf = (w, h) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'lighter';
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  return { canvas, pen };
};
const tint = (r, g, b) => `rgb(${[r, g, b].map((v) => Math.round(255 * Math.min(1, Math.max(0, v)))).join()})`;

/**
 * The white of the eye, seen along the axis of the cornea, each point as far from the middle as it is round the ball. red: vessels in the skin of it, sharp;
 * green: vessels deeper down, broad and pale; blue: where blood stands in patches. from: how far out the cornea ends, rad; raw: 0 calm … 1 full of blood.
 */
export function paintWhite({ size, seed, id, from, raw }) {
  const random = dice(seed, `${id} white`);
  const between = (a, b) => a + (b - a) * random();
  const { canvas, pen } = canvasOf(size, size);
  const k = size / 2 / WHITE_TO;
  const put = (far, a) => [size / 2 + Math.cos(a) * far * k, size / 2 - Math.sin(a) * far * k];
  /** A vessel from far out toward the cornea: it wanders, splits, thins out, and never quite gets there. */
  const grow = (far, a, wide, deep, left, heading) => {
    const step = deep ? 0.02 : 0.011;
    let [r, at, turn, w] = [far, a, heading, wide];
    let [x, y] = put(r, at);
    let [mx, my] = [x, y];
    let bend = 0;
    let swing = between(-0.05, 0.05);
    const most = deep ? 0.34 : between(0.4, 0.85);
    while (r > left && w > 0.0009) {
      if (random() < 0.16) swing = between(-0.1, 0.1) * (deep ? 0.5 : 1);
      bend = bend * 0.6 + swing + between(-0.05, 0.05);
      turn = Math.max(-1.2, Math.min(1.2, turn * 0.93 + bend));
      r -= step * Math.cos(turn);
      at += (step * Math.sin(turn)) / Math.max(Math.sin(r), 0.2);
      const [nx, ny] = put(r, at);
      const fade = Math.min(1, (r - left) / 0.3);
      const px = w * k;
      const ink = most * (0.25 + 0.75 * fade) * Math.min(1, px);
      pen.strokeStyle = deep ? tint(0, ink, 0) : tint(ink, 0, 0);
      pen.lineWidth = Math.max(1, px * (deep ? 2.2 : 1));
      // From the middle of one step to the middle of the next: no corners.
      const [hx, hy] = [(x + nx) / 2, (y + ny) / 2];
      pen.beginPath(); pen.moveTo(mx, my); pen.quadraticCurveTo(x, y, hx, hy); pen.stroke();
      [x, y, mx, my] = [nx, ny, hx, hy];
      w *= 0.991;
      if (random() < (deep ? 0.035 : 0.04) && w > 0.002) {
        const side = random() < 0.5 ? -1 : 1;
        grow(r, at, w * between(0.4, 0.75), deep, left + between(0, 0.35), turn + side * between(0.4, 0.9));
        w *= 0.88;
        turn -= side * 0.15;
      }
    }
  };
  // Blood in patches: most toward the corners, where the white folds.
  for (let i = 0; i < 90; i++) {
    const a = (random() < 0.65 ? (random() < 0.5 ? 0 : Math.PI) + between(-0.6, 0.6) : random() * TAU);
    const [x, y] = put(between(from + 0.12, WHITE_TO), a);
    const wide = between(0.1, 0.42) * k;
    const glow = pen.createRadialGradient(x, y, 0, x, y, wide);
    const much = between(0.03, 0.1) * (0.5 + raw);
    glow.addColorStop(0, tint(0, 0, much));
    glow.addColorStop(1, 'rgb(0,0,0)');
    pen.fillStyle = glow;
    pen.fillRect(x - wide, y - wide, wide * 2, wide * 2);
  }
  // The brightest wins where two cross: their inks do not add up.
  pen.globalCompositeOperation = 'lighten';
  for (let i = 0; i < 16 + raw * 10; i++) grow(WHITE_TO, random() * TAU, between(0.007, 0.018), true, from + between(0.1, 0.5), 0);
  const many = Math.round(22 + 34 * raw);
  for (let i = 0; i < many; i++) {
    const a = random() < 0.66 ? (random() < 0.5 ? 0 : Math.PI) + between(-0.75, 0.75) * between(0.4, 1) : random() * TAU;
    grow(WHITE_TO, a, 0.0016 + 0.0075 * random() ** 2.5, false, from + between(0.02, 0.5) * between(0.2, 1), between(-0.3, 0.3));
  }
  // The finest ones, round the cornea like a hem.
  for (let i = 0; i < 40 + 90 * raw; i++) grow(from + between(0.1, 0.26), random() * TAU, 0.0014, false, from + between(-0.02, 0.05), between(-0.9, 0.9));
  return canvas;
}

/**
 * The iris unrolled: across: round it; up: from the edge of the pupil (0) to its own edge (1). red: how high its threads stand; green: hollows between them;
 * blue: specks of brown. grown: an unfinished one has few threads and lies flat.
 */
export function paintIris({ size, seed, id, grown }) {
  const random = dice(seed, `${id} iris`);
  const between = (a, b) => a + (b - a) * random();
  const [w, h] = [size * 2, size / 2];
  const { canvas, pen } = canvasOf(w, h);
  const line = (points, wide, colour) => {
    pen.strokeStyle = colour;
    pen.lineWidth = wide;
    // It is a ring: what leaves it on one side comes in on the other.
    for (const shift of [-w, 0, w]) {
      pen.beginPath();
      points.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x + shift, y));
      pen.stroke();
    }
  };
  /** The ruff between the two parts of the iris, not the same all round. */
  const waves = [2, 3, 5, 11].map((n) => [n, between(0, TAU), between(0.008, 0.02)]);
  const ruff = (x) => 0.36 + waves.reduce((sum, [n, a, much]) => sum + much * Math.sin((x / w) * TAU * n + a), 0);
  const unit_ = size / 1024;
  const threads = (count, wide, much, from, to) => {
    for (let i = 0; i < count; i++) {
      const x = random() * w;
      const [bend, lean, phase, begin, end] = [between(-9, 9) * unit_, between(-24, 24) * unit_, between(0, TAU), from(x), to(x)];
      const points = Array.from({ length: 15 }, (_, j) => {
        const t = j / 14;
        return [x + lean * t + bend * Math.sin(t * 4.2 + phase), (begin + (end - begin) * t) * h];
      });
      const v = much * between(0.4, 1);
      line(points, between(wide[0], wide[1]) * unit_, tint(v, 0, 0));
    }
  };
  const many = 0.35 + 0.65 * grown;
  threads(420 * many, [12, 34], 0.05, (x) => ruff(x) + between(-0.12, 0.1), () => 1.02);
  threads(300 * many, [10, 26], 0.05, () => -0.02, (x) => ruff(x) + between(-0.04, 0.12));
  threads(1300 * many, [2.6, 7], 0.075, (x) => ruff(x) + between(-0.1, 0.25), () => between(0.72, 1.02));
  threads(1100 * many, [2, 5], 0.085, () => between(-0.02, 0.1), (x) => ruff(x) + between(-0.05, 0.12));
  threads(700 * many, [1.4, 3], 0.13, (x) => ruff(x) + between(-0.05, 0.4), () => between(0.6, 1));
  // The ruff itself, and hollows beside it where the threads part.
  for (let i = 0; i < 200 * many; i++) {
    const x = random() * w;
    const long = between(10, 60) * unit_;
    const off = between(-0.045, 0.045);
    line([0, 0.5, 1].map((t) => [x + long * t, (ruff(x + long * t) + off + 0.008 * Math.sin(t * 3.14)) * h]), between(3, 12) * unit_, tint(0.035, 0, 0));
  }
  for (let i = 0; i < 46 * many; i++) {
    const x = random() * w;
    const y = (ruff(x) + between(0.02, 0.2) * between(0.3, 2)) * h;
    const [long, wide] = [between(14, 52) * unit_, between(6, 17) * unit_];
    for (const shift of [-w, 0, w]) for (let j = 4; j > 0; j--) {
      pen.fillStyle = tint(0, 0.16, 0);
      pen.beginPath();
      pen.ellipse(x + shift, y, (wide * j) / 4, (long * j) / 4, between(-0.1, 0.1), 0, TAU);
      pen.fill();
    }
  }
  // Rings where it folds when the pupil opens.
  for (const y of [0.66, 0.76, 0.86]) line(Array.from({ length: 65 }, (_, j) => [(j / 64) * w, (y + 0.02 * Math.sin((j / 64) * TAU * 4 + y * 30)) * h]), 7 * unit_, tint(0, 0.1 * grown, 0));
  for (let i = 0; i < 34; i++) {
    const x = random() * w;
    const y = between(0.2, 0.95) * h;
    const r = between(4, 22) * unit_;
    for (const shift of [-w, 0, w]) {
      const glow = pen.createRadialGradient(x + shift, y, 0, x + shift, y, r);
      glow.addColorStop(0, tint(0, 0, between(0.2, 0.7)));
      glow.addColorStop(1, 'rgb(0,0,0)');
      pen.fillStyle = glow;
      pen.fillRect(x + shift - r, y - r, r * 2, r * 2);
    }
  }
  return canvas;
}
