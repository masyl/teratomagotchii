/**
 * How a tattoo is printed (docs/TATTOOS.md part 5): every design is drawn with the same pen on plates of their own, white, colour and dark line, which are laid on
 * each other a little out of register. No DOM but canvases.
 */
import { band, oval, star } from './paths.js';

/** The inks of all 24, no more. */
export const INK = {
  line: '#1d1733', white: '#ffffff', red: '#e8322c', orange: '#f7862a', yellow: '#ffd42e', green: '#43b649', leaf: '#1f8a4c', teal: '#1cb0a8',
  sky: '#8ed6f5', blue: '#2b6fe0', purple: '#7d4cc4', lilac: '#c3a2ee', pink: '#ff80b3', rose: '#ffc2d6', cream: '#ffeec9', tan: '#e9b377', brown: '#a45f2f', grey: '#aeb9cb', pale: '#dfe6f0',
  /** Shines in the dark. */
  glow: '#e6fbc0', glowing: '#b9ec7f',
};
/** The sheet that a design is drawn on. */
const SHEET = 1000;
/** How far the colours lie beside the line. */
const OFF = [-6, 5];
/** What the white has more than the picture, all round. */
const RIM = 26;
/** Free all round, so that nothing touches the edge. */
const EDGE = 14;

/** The same numbers for the same seed. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function plate(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.scale(size / SHEET, size / SHEET);
  g.lineJoin = g.lineCap = 'round';
  return g;
}

/** What a design draws with. */
function createPen({ under, colour, line, shine, random }) {
  const all = [under, colour, line, shine];
  let last = null;
  const within = (g, clip, fn) => {
    g.save();
    if (clip) g.clip(clip, 'nonzero');
    fn(g);
    g.restore();
  };
  /** Whether what is drawn here shines by itself. */
  const mark = (path, clip, does) => within(shine, clip, (g) => {
    g.globalCompositeOperation = does ? 'source-over' : 'destination-out';
    g.fillStyle = '#ffffff';
    g.fill(path);
  });
  const pen = {
    INK,
    random,
    /** Turned, moved, larger, for as long as fn draws. */
    at(x, y, turn, large, fn) {
      all.forEach((g) => (g.save(), g.translate(x, y), g.rotate((turn * Math.PI) / 180), g.scale(large, Math.abs(large))));
      fn();
      all.forEach((g) => g.restore());
    },
    /** Something with an outline, over all that was drawn before it. w: of the line, 0 for none. */
    shape(path, ink = INK.white, w = 24) {
      under.fillStyle = under.strokeStyle = INK.white;
      under.fill(path);
      under.lineWidth = w + 2 * RIM;
      under.stroke(path);
      line.save();
      line.globalCompositeOperation = 'destination-out';
      line.fill(path);
      line.restore();
      colour.save();
      colour.fillStyle = ink;
      colour.fill(path);
      colour.restore();
      if (w) {
        // The brush leans on it from the lower right.
        line.strokeStyle = INK.line;
        line.lineWidth = w;
        line.stroke(path);
        line.save();
        line.translate(w * 0.15, w * 0.22);
        line.stroke(path);
        line.restore();
      }
      // What lies over it hides what shines.
      mark(path, path, ink === INK.glow);
      last = path;
      return path;
    },
    /** Colour without a line, within the last shape or another one. */
    tint(path, ink, clip = last) {
      within(colour, clip, (g) => ((g.fillStyle = ink), g.fill(path)));
    },
    /** A shade of dots that grow from one point to another. */
    shade(ink, from, to, { clip = last, most = 1, within: area = null } = {}) {
      const step = 17;
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const long = dx * dx + dy * dy;
      const dots = new Path2D();
      for (let row = -65; row < 65; row++) for (let col = -65; col < 65; col++) {
        // Rows that lean, as a screen does.
        const x = 500 + (col + (row & 1) / 2) * step * 0.94 - row * step * 0.3;
        const y = 500 + row * step * 0.81 + (col + (row & 1) / 2) * step * 0.34;
        const t = Math.min(1, ((x - from[0]) * dx + (y - from[1]) * dy) / long);
        if (t <= 0.04) continue;
        const r = step * 0.68 * Math.sqrt(t) * most;
        dots.moveTo(x + r, y);
        dots.arc(x, y, r, 0, 7);
      }
      within(colour, clip, (g) => {
        if (area) g.clip(area);
        g.fillStyle = ink;
        g.fill(dots);
      });
    },
    /** Dark, flat. */
    dark(path, isRimmed = false) {
      if (isRimmed) {
        under.fillStyle = under.strokeStyle = INK.white;
        under.lineWidth = 2 * RIM;
        under.fill(path);
        under.stroke(path);
      }
      line.fillStyle = INK.line;
      line.fill(path);
    },
    /** A stroke of the brush through points, thin at both ends unless it is told otherwise. */
    stroke(points, w = 18, ends = 0.25, isRimmed = false) {
      pen.dark(band(points, [w * ends, w, w, w * ends]), isRimmed);
    },
    /** White on top of everything: a gleam, also in the dark. */
    gleam(path) {
      colour.fillStyle = INK.white;
      colour.fill(path);
      line.save();
      line.globalCompositeOperation = 'destination-out';
      line.fill(path);
      line.restore();
    },
    /** A colour on top of everything, lines too. */
    over(path, ink) {
      line.fillStyle = ink;
      line.fill(path);
    },

    // ─── What all 24 have in common ───
    /** An eye: an egg of white, a black that looks somewhere, a gleam. */
    eye(x, y, r, { look = [0, 0], tall = 1.18, big = 0.62, lid = 0, ink = INK.white, lidInk = INK.lilac, turn = 0 } = {}) {
      const egg = oval(x, y, r, r * tall, turn);
      pen.shape(egg, ink, Math.max(12, r * 0.24));
      const [px, py] = [x + look[0] * r * 0.36, y + look[1] * r * 0.4];
      line.save();
      line.clip(egg);
      pen.dark(oval(px, py, r * big, r * big * 1.14));
      if (lid) {
        const over = new Path2D();
        over.rect(x - 2 * r, y - r * tall * 1.6, 4 * r, r * tall * (0.6 + 2 * lid));
        line.save();
        line.globalCompositeOperation = 'destination-out';
        line.fill(over);
        line.restore();
        pen.tint(over, lidInk, egg);
        line.fillStyle = INK.line;
        line.fillRect(x - 2 * r, y - r * tall + 2 * r * tall * lid - r * 0.1, 4 * r, r * 0.22);
      }
      line.restore();
      if (lid < 0.45) pen.gleam(oval(px - r * big * 0.36, py - r * big * 0.42, r * big * 0.36));
      if (lid) {
        line.strokeStyle = INK.line;
        line.lineWidth = Math.max(12, r * 0.24);
        line.stroke(egg);
      }
    },
    /** A small black eye with its gleam. */
    dot(x, y, r) {
      pen.dark(oval(x, y, r, r * 1.25));
      pen.gleam(oval(x - r * 0.3, y - r * 0.45, r * 0.38));
    },
    /** A shut eye: down for asleep, up for pleased. */
    shut(x, y, r, isUp = false) {
      const k = isUp ? -1 : 1;
      pen.stroke([[x - r, y], [x - r * 0.5, y + r * 0.55 * k], [x, y + r * 0.72 * k], [x + r * 0.5, y + r * 0.55 * k], [x + r, y]], r * 0.4, 0.45);
    },
    cheek(x, y, r = 34, ink = INK.pink) {
      colour.fillStyle = ink;
      colour.fill(oval(x, y, r, r * 0.66));
    },
    /** A smile as a stroke, with a corner at each end. */
    smile(x, y, w, deep = 0.45, thick = 18) {
      pen.stroke([[x - w, y], [x - w * 0.55, y + w * deep * 0.8], [x, y + w * deep], [x + w * 0.55, y + w * deep * 0.8], [x + w, y]], thick, 0.5);
    },
    /** A little star, dot or cross beside the picture, as on every sheet of tattoos. */
    bits(list) {
      for (const [x, y, r, ink = INK.yellow, kind = 'star'] of list) {
        if (kind === 'star') pen.shape(star(x, y, r, r * 0.36, 4, -90, r * 0.08), ink, 13);
        else pen.shape(oval(x, y, r), ink, 13);
      }
    },

    // ─── What shines ───
    /** Metal that has every colour: bands across, in a slant. */
    foil(path, hues, clip = path, turn = 24) {
      mark(path, clip, true);
      within(colour, clip, (g) => {
        const way = (turn * Math.PI) / 180;
        const g2 = g.createLinearGradient(500 - 520 * Math.cos(way), 500 - 520 * Math.sin(way), 500 + 520 * Math.cos(way), 500 + 520 * Math.sin(way));
        const count = hues.length * 3;
        for (let i = 0; i <= count; i++) {
          g2.addColorStop(i / count, hues[i % hues.length]);
          if (i < count) g2.addColorStop((i + 0.55) / count, i % 2 ? '#ffffff' : hues[(i + 1) % hues.length]);
        }
        g.fillStyle = g2;
        g.fill(path);
      });
    },
    /** Glitter in glue: grains of every size, some of them caught by the light. */
    glitter(path, hues, count = 2600) {
      mark(path, path, true);
      within(colour, path, (g) => {
        for (let i = 0; i < count; i++) {
          const [x, y, r] = [random() * SHEET, random() * SHEET, 3 + random() * 8];
          g.globalAlpha = 0.55 + random() * 0.45;
          g.fillStyle = random() < 0.24 ? '#ffffff' : hues[Math.floor(random() * hues.length)];
          g.beginPath();
          const way = random() * 3;
          for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(way + k * 1.047) * r, y + Math.sin(way + k * 1.047) * r);
          g.fill();
        }
        g.globalAlpha = 1;
      });
    },
  };
  return pen;
}

/** The dots and the small faults that every colour of a cheap print has. */
function wear(g, random) {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgb(255 255 255 / 0.13)';
  g.beginPath();
  for (let y = 0; y < SHEET; y += 11) for (let x = (y / 11) & 1 ? 5.500 : 0; x < SHEET; x += 11) {
    g.moveTo(x + 2.900, y);
    g.arc(x, y, 2.900, 0, 7);
  }
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgb(0 0 0 / 0.75)';
  g.beginPath();
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = [random() * SHEET, random() * SHEET, 1 + random() * 2.600];
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, 7);
  }
  g.fill();
  g.restore();
}

const fits = new Map();
/** Where a design begins and how large it is, so that it fills its square whatever numbers it was drawn with. */
function fitOf(draw) {
  if (!fits.has(draw)) {
    const size = 280;
    const small = Array.from({ length: 4 }, () => plate(size));
    // Half as large, in the middle: nothing of it is cut off.
    small.forEach((g) => (g.translate(250, 250), g.scale(0.5, 0.5)));
    draw(createPen({ under: small[0], colour: small[1], line: small[2], shine: small[3], random: seeded(1) }));
    const { data } = small[0].getImageData(0, 0, size, size);
    let [left, top, right, bottom] = [size, size, 0, 0];
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 20) continue;
      const [px, py] = [((i - 3) / 4) % size, Math.floor((i - 3) / 4 / size)];
      [left, top, right, bottom] = [Math.min(left, px), Math.min(top, py), Math.max(right, px + 1), Math.max(bottom, py + 1)];
    }
    const of = (px) => (px * (SHEET / size) - 250) * 2;
    const [w, h] = [of(right) - of(left), of(bottom) - of(top)];
    const large = (SHEET - 2 * EDGE) / Math.max(w, h);
    fits.set(draw, { large, x: of(left) - (SHEET / large - w) / 2, y: of(top) - (SHEET / large - h) / 2 });
  }
  return fits.get(draw);
}

/**
 * draw(pen): the design; size: px of the canvas; seed: for its grains.
 * → { print: canvas, the tattoo as it is on the paper, line: canvas, its dark line alone, white: canvas, its silhouette, shine: canvas, where its foil, its glitter or what glows is }
 */
export function print(draw, { size, seed = 1 }) {
  const random = seeded(seed * 7919);
  const [under, colour, line, shine] = [plate(size), plate(size), plate(size), plate(size)];
  const { x, y, large } = fitOf(draw);
  const plates = { under, colour, line, shine };
  Object.values(plates).forEach((g) => (g.save(), g.scale(large, large), g.translate(-x, -y)));
  draw(createPen({ ...plates, random }));
  Object.values(plates).forEach((g) => g.restore());
  wear(colour, random);
  const out = plate(size);
  const k = size / SHEET;
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.drawImage(under.canvas, 0, 0);
  out.drawImage(colour.canvas, OFF[0] * k, OFF[1] * k);
  out.drawImage(line.canvas, 0, 0);
  shine.setTransform(1, 0, 0, 1, 0, 0);
  shine.globalCompositeOperation = 'destination-out';
  shine.drawImage(line.canvas, 0, 0);
  return { print: out.canvas, shine: shine.canvas, line: line.canvas, white: under.canvas };
}
