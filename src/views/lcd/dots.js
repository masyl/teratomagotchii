/** The dots of the screen: 96 × 64, on or off. A painter that knows what it drew, and the canvas that shows them as liquid crystal does. */
export const [WIDE, HIGH] = [96, 64];

/** How dark a dot is that is off, and how long one takes to go, ms (docs/VIEWS.md part 12). */
const GHOST = 0.08;
const FADE = 120;

/**
 * A picture being drawn. In rows of characters `#` is a dark dot, `o` a clear one that covers what is behind, anything else lets it through.
 * part(name, fn): what fn draws has a name; seen(): the names of what can still be made out, nothing having been drawn over most of it.
 */
export function createPainter() {
  const bits = new Uint8Array(WIDE * HIGH);
  const parts = new Map();
  let current = null;
  const inside = (x, y) => x >= 0 && y >= 0 && x < WIDE && y < HIGH;

  const p = {
    bits,
    set(x, y, on = 1) {
      const [cx, cy] = [Math.round(x), Math.round(y)];
      if (!inside(cx, cy)) return;
      const at = cy * WIDE + cx;
      bits[at] = on ? 1 : 0;
      if (on) current?.add(at);
      else current?.delete(at);
    },
    get: (x, y) => (inside(x, y) ? bits[y * WIDE + x] : 0),
    /** rows at x, y (the top left dot). flip: mirrored. halo: so many dots around it are cleared first, so that it stands off from what is behind. */
    rows(rows, x, y, { flip = false, halo = 0 } = {}) {
      const width = Math.max(...rows.map((row) => row.length));
      const at = (cx, cy) => {
        const one = rows[cy]?.[flip ? width - 1 - cx : cx];
        return one === '#' ? 1 : one === 'o' ? 0 : null;
      };
      if (halo) {
        for (let cy = -halo; cy < rows.length + halo; cy++) {
          for (let cx = -halo; cx < width + halo; cx++) {
            let near = false;
            for (let dy = -halo; dy <= halo && !near; dy++) for (let dx = -halo; dx <= halo && !near; dx++) near = at(cx + dx, cy + dy) !== null;
            if (near) p.set(x + cx, y + cy, 0);
          }
        }
      }
      for (let cy = 0; cy < rows.length; cy++) {
        for (let cx = 0; cx < width; cx++) {
          const on = at(cx, cy);
          if (on !== null) p.set(x + cx, y + cy, on);
        }
      }
    },
    line(x0, y0, x1, y1, { every = 1 } = {}) {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= steps; i += every) p.set(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
    },
    part(name, fn) {
      const before = current;
      current = new Set();
      fn();
      parts.set(name, new Set([...(parts.get(name) ?? []), ...current]));
      current = before;
    },
    seen: () => [...parts].filter(([, dots]) => dots.size && [...dots].filter((at) => bits[at]).length >= dots.size * 0.4).map(([name]) => name),
  };
  return p;
}

/** A canvas → { show(bits), frame(ms) → whether a dot is still fading, resize(px of one dot on the screen), ink(colour) }. now: without fading. */
export function createDots(canvas, { now }) {
  const context = canvas.getContext('2d');
  const wanted = new Uint8Array(WIDE * HIGH);
  const level = new Float32Array(WIDE * HIGH);
  let cell = 0;
  let colour = '#000000';

  function draw() {
    if (!cell) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = colour;
    // Between two dots runs a thread of light: one px, or an eighth of a dot.
    const gap = Math.max(1, Math.round(cell / 8));
    const paint = (test, alpha, size) => {
      context.globalAlpha = alpha;
      for (let i = 0; i < level.length; i++) if (test(level[i])) context.fillRect((i % WIDE) * cell, Math.floor(i / WIDE) * cell, size, size);
    };
    paint((value) => value < 1, GHOST, cell - gap);
    paint((value) => value === 1, 0.72, cell);
    paint((value) => value === 1, 0.85, cell - gap);
    for (const share of [0.25, 0.5, 0.75]) paint((value) => value > 0 && value < 1 && Math.abs(value - share) <= 0.125, share * 0.8, cell - gap);
  }

  return {
    show(bits) {
      wanted.set(bits);
      wanted.forEach((on, i) => (on || now) && (level[i] = on));
      draw();
    },
    frame(ms) {
      let fading = false;
      wanted.forEach((on, i) => {
        if (on || !level[i]) return;
        level[i] = Math.max(0, level[i] - ms / FADE);
        fading = true;
      });
      if (fading) draw();
      return fading;
    },
    /** px: of the screen, for one dot: a whole number of its own. */
    resize(px) {
      if (px === cell) return;
      cell = px;
      canvas.width = WIDE * px;
      canvas.height = HIGH * px;
      draw();
    },
    ink(hex) {
      colour = hex;
      draw();
    },
    /** Whether a dot is dark now. */
    lit: (x, y) => level[y * WIDE + x] === 1,
  };
}
