/**
 * Gotchii's body as a lump of clay, drawn without a browser (docs/BODY.md part 9): the mesh of src/body/ in one plain colour under one lamp, his eyes,
 * teeth, nails, bones as simple solids, hair as strokes. To judge a shape, not a look. `drawClay` → { width, height, data: RGB }; `savePng`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { ball } from '../../src/body/globe.js';
import { createTree } from '../../src/body/mesh.js';
import { mulberry32 } from '../../src/util/rng.js';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => add([0, 0, 0], a, 1 / (Math.hypot(...a) || 1));

const mix = (a, b, t) => a + (b - a) * t;
const step = (from, to, v) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Linear light, 0..1. */
const COLOURS = { skin: [0.63, 0.43, 0.34], lining: [0.5, 0.15, 0.16], eye: [0.74, 0.7, 0.64], tooth: [0.78, 0.68, 0.46], bone: [0.72, 0.66, 0.54], nail: [0.6, 0.4, 0.35], thing: [0.12, 0.2, 0.42], floor: [0.13, 0.125, 0.125] };
const IRIS = { brown: [0.12, 0.055, 0.025], grey: [0.17, 0.2, 0.22], green: [0.1, 0.15, 0.07], blue: [0.09, 0.17, 0.28], milk: [0.42, 0.44, 0.46] };
const HAIR = [0.09, 0.05, 0.03];
const SCAR = [0.5, 0.2, 0.17];

/** The lamp is as wide as a lampshade, so its shadows end softly: so many directions to it. */
const LAMP = unit([-0.55, 0.85, 0.55]);
const LAMP_RAYS = 32;
const LAMPS = (() => {
  const side = unit(cross(LAMP, [0, 1, 0]));
  const top = cross(side, LAMP);
  return Array.from({ length: LAMP_RAYS }, (_, i) => {
    const r = 0.3 * Math.sqrt((i + 0.5) / LAMP_RAYS);
    const a = i * 2.39996;
    return unit(add(add(LAMP, side, r * Math.cos(a)), top, r * Math.sin(a)));
  });
})();
const lampOn = (tree, p) => LAMPS.reduce((sum, d) => sum + (tree.ray(p, d).length ? 0 : 1), 0) / LAMP_RAYS;
/** Even directions round a ball, for the light that comes from everywhere. */
const AROUND = Array.from({ length: 96 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 96;
  const r = Math.sqrt(1 - y * y);
  return [r * Math.cos(i * 2.39996), y, r * Math.sin(i * 2.39996)];
});

/** Each spot's mean with its neighbours, so many times over. */
function evened(values, index, rounds) {
  let now = values;
  for (let r = 0; r < rounds; r++) {
    const sum = Float32Array.from(now);
    const count = new Float32Array(now.length).fill(1);
    for (let f = 0; f < index.length; f++) {
      const [a, b] = [index[f], index[f - (f % 3) + ((f + 1) % 3)]];
      sum[a] += now[b];
      sum[b] += now[a];
      count[a]++;
      count[b]++;
    }
    now = sum.map((v, i) => v / count[i]);
  }
  return now;
}

/** How much light from everywhere, and from the lamp, comes to each spot of him: 0..1. */
function lightOn(mesh, tree) {
  const open = new Float32Array(mesh.count);
  const sun = new Float32Array(mesh.count);
  for (let i = 0; i < mesh.count; i++) {
    const n = [0, 1, 2].map((a) => mesh.normal[i * 3 + a]);
    const p = add([0, 1, 2].map((a) => mesh.position[i * 3 + a]), n, 0.04);
    let [got, all] = [0, 0];
    for (const d of AROUND) {
      const w = dot(d, n);
      if (w <= 0.05) continue;
      all += w;
      const floor = d[1] < 0 ? p[1] / -d[1] : Infinity;
      got += w * Math.min(1, Math.min(tree.ray(p, d)[0]?.away ?? Infinity, floor) / 8);
    }
    open[i] = got / (all || 1);
    sun[i] = dot(n, LAMP) > -0.3 ? lampOn(tree, p) : 0;
  }
  return { open: evened(open, mesh.index, 2), sun: evened(sun, mesh.index, 2) };
}

/** A lump of triangles for a part: [{ points, colour }]. */
function solids(body) {
  const { dirs, index } = ball(7);
  const list = [];
  for (const part of body.parts) {
    const { position: at, out, up, across, size, kind } = part;
    const put = (d, [x, y, z], shift = 0) => add(add(add(at, across, d[0] * x), up, d[1] * y), out, d[2] * z + shift);
    if (['outside', 'on', 'half'].includes(part.seen) === false) continue;
    if (kind === 'eye') {
      if (part.seen === 'half' && !(part.open > 0)) continue;
      const fine = ball(24);
      list.push({ colour: 'eye', points: fine.dirs.map((d) => put(d, [size, size, size])), index: fine.index, local: fine.dirs, part });
    } else if (kind === 'tooth') list.push({ colour: 'tooth', points: dirs.map((d) => put([d[0] * (d[2] > 0 ? 1 - 0.45 * d[2] : 1), d[1] * (d[2] > 0 ? 1 - 0.45 * d[2] : 1), d[2]], [size * 0.55, size * 0.42, size])), index });
    else if (kind === 'bone') list.push({ colour: 'bone', points: dirs.map((d) => put(d, [size * 0.4, size * 0.4, size])), index });
    else if (kind === 'nail') list.push({ colour: 'nail', points: dirs.map((d) => put([d[0], d[1], d[2] - 0.9 * d[0] * d[0]], [size * 0.6, size, size * 0.16], size * 0.05)), index, local: dirs, part });
    else if (kind === 'thing') list.push({ colour: 'thing', points: dirs.map((d) => put(d, [size, size, size * 0.3])), index });
  }
  return list;
}

function strands(body) {
  const lines = [];
  for (const part of body.parts) {
    if (part.kind === 'scar' && !body.inside) {
      const line = Array.from({ length: 25 }, (_, i) => {
        const t = i / 12 - 1;
        const s = body.at(body.beside(part.id, t * part.size, (part.bend ?? 0) * part.size * (t * t - 0.5)));
        return add(s.position, s.normal, 0.03);
      });
      lines.push({ colour: SCAR, line, wide: 0.09, cover: 0.55 });
      for (let i = 0; i < (part.stitches ?? 0); i++) {
        const t = ((i + 0.5) / part.stitches) * 2 - 1;
        const y = (part.bend ?? 0) * part.size * (t * t - 0.5);
        lines.push({ colour: SCAR, wide: 0.05, cover: 0.5, line: [-0.25, 0, 0.25].map((q) => { const s = body.at(body.beside(part.id, t * part.size, y + q)); return add(s.position, s.normal, 0.03); }) });
      }
    }
    if (part.kind !== 'hair' || body.inside || part.depth > 0) continue;
    const rng = mulberry32(body.recipe.seed + part.id.length * 31);
    const count = Math.round(190 * part.size ** 1.6 * (part.thick ?? 0.5));
    for (let i = 0; i < count; i++) {
      const r = part.size * Math.sqrt(rng()) * (0.75 + 0.35 * Math.sin(i * 1.7));
      const a = rng() * Math.PI * 2;
      const root = body.at(body.beside(part.id, r * Math.cos(a), r * Math.sin(a)));
      if (root.hole) continue;
      const comb = ((part.comb ?? -90) * Math.PI) / 180;
      const lie = add(add([0, 0, 0], part.across, Math.cos(comb)), part.up, Math.sin(comb));
      const long = (part.length ?? 2) * (0.45 + 0.7 * rng());
      const line = [root.position];
      // Fine and soft, like a newborn's: most of it lies along him.
      let v = unit(add(add(root.normal, lie, 1.3 + 0.8 * rng()), [rng() - 0.5, rng() - 0.5, rng() - 0.5], 0.8));
      const curl = [rng() - 0.5, rng() - 0.5, rng() - 0.5];
      for (let s = 0; s < 8; s++) {
        v = unit(add(add(v, [0, -1, 0], 0.16), curl, 0.22));
        let p = add(line.at(-1), v, long / 8);
        const { dir, depth } = body.where(p);
        if (depth > -1) p = add(body.at(dir).position, body.at(dir).normal, 0.06);
        line.push(p);
      }
      lines.push({ colour: HAIR, line, wide: 0.011, cover: 0.9, thin: true });
    }
  }
  return lines;
}

const SKY = [0.42, 0.45, 0.52];
const LIGHT = [1.75, 1.6, 1.38];
/** How far light creeps round into the shade in flesh: red the farthest. */
const CREEP = [0.42, 0.2, 0.14];

/** views: [{ azimuth, elevation }] degrees, side by side. */
export function drawClay(body, { edge = 0.22, size = 420, views = [0, 90, 180, -90].map((azimuth) => ({ azimuth, elevation: 12 })), span = 23, hair = true, middle = [0, Math.max(5.6, body.box.most[1] / 2), 0] } = {}) {
  const mesh = body.mesh({ edge, thickness: false });
  const three = (list, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]];
  const pts = Array.from({ length: mesh.count }, (_, i) => three(mesh.position, i));
  const tree = createTree(pts, mesh.index);
  const { open, sun } = lightOn(mesh, tree);
  // Of each corner: normal, open, sun, lining, and for an eye where on the ball it is.
  const things = [
    { points: pts, index: mesh.index, colour: COLOURS.skin, soft: true, corner: pts.map((_, i) => [...three(mesh.normal, i), open[i], sun[i], Math.min(1, mesh.wall[i] + 0.35 * mesh.rim[i]), 0, 0]) },
    ...solids(body).map(({ points, index, colour, local, part }) => {
      const mid = points.reduce((s, p) => add(s, p, 1 / points.length), [0, 0, 0]);
      const plate = part?.kind === 'nail' ? 4 : 0;
      return { points, index, colour: COLOURS[colour], part, corner: points.map((p, i) => [...unit(add(unit(add(p, mid, -1)), part?.out ?? [0, 0, 0], plate)), 0.75, 0.8, 0, local?.[i][0] ?? 0, local?.[i][1] ?? 0]) };
    }),
  ];
  const lines = hair ? strands(body) : [];
  const S = 3;
  const [w, h] = [size * S, size * S];
  const picture = { width: size * views.length, height: size, data: new Uint8Array(size * views.length * size * 3) };
  // His shadow on the floor, looked up from a grid.
  const GRID = { half: 24, step: 0.4 };
  const side = Math.round((2 * GRID.half) / GRID.step) + 1;
  const floor = new Float32Array(side * side);
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const p = [i * GRID.step - GRID.half, 0.01, j * GRID.step - GRID.half];
    let shut = 0;
    for (const d of AROUND) if (d[1] > 0.05) shut += d[1] * Math.max(0, 1 - (tree.ray(p, d)[0]?.away ?? 9) / 9);
    floor[j * side + i] = lampOn(tree, p) * 0.8 + 0.2 * Math.max(0, 1 - shut / 24);
  }
  const floorAt = (x, z) => {
    const [gx, gz] = [x, z].map((v) => Math.max(0, Math.min(side - 1.001, (v + GRID.half) / GRID.step)));
    const [i, j] = [Math.floor(gx), Math.floor(gz)];
    const at = (a, b) => floor[(j + b) * side + i + a];
    return mix(mix(at(0, 0), at(1, 0), gx - i), mix(at(0, 1), at(1, 1), gx - i), gz - j);
  };
  views.forEach(({ azimuth, elevation }, v) => {
    const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
    const eye = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const right = unit(cross([0, 1, 0], eye));
    const top = cross(eye, right);
    const k = w / span;
    const to = (p) => { const q = add(p, middle, -1); return [w / 2 + dot(q, right) * k, h / 2 - dot(q, top) * k, dot(q, eye)]; };
    const deep = new Float32Array(w * h);
    const rgb = new Float32Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const q = add(add(middle, right, (x - w / 2) / k), top, (h / 2 - y) / k);
      const t = q[1] / eye[1];
      const p = add(q, eye, -t);
      const far = Math.hypot(p[0], p[2]);
      const light = floorAt(p[0], p[2]) * (0.35 + 0.65 * Math.exp(-((far / 26) ** 2)));
      for (let c = 0; c < 3; c++) rgb[(y * w + x) * 3 + c] = COLOURS.floor[c] * (0.25 + 1.15 * light);
      deep[y * w + x] = -t - 1e-3;
    }
    const half = unit(add(LAMP, eye));
    const shade = (thing, at, o) => {
      const n = unit([at[0], at[1], at[2]]);
      const [, , , around, lamp, lining, lx, ly] = at;
      let base = thing.colour.map((c, q) => mix(c, COLOURS.lining[q], lining));
      let gloss = thing.soft ? 0.05 : 0.25;
      if (thing.part?.kind === 'eye') {
        const { iris = 'grey', cloud = 0, grown = 1, aimX = 0, aimY = 0 } = thing.part;
        const away = Math.hypot(lx - Math.sin((aimX * Math.PI) / 180), ly - Math.sin((aimY * Math.PI) / 180));
        const wide = mix(0.36, 0.46, grown);
        const ring = 1 - step(wide - 0.05, wide + 0.05, away);
        const hole = 1 - step(0.15, 0.2, away);
        base = base.map((c, q) => mix(mix(c, (IRIS[iris] ?? IRIS.brown)[q] * (0.55 + 0.75 * step(0.15, wide, away) * (1 - step(wide - 0.12, wide, away))), ring), mix(0.012, 0.3, cloud * 0.6), hole * ring));
        base = base.map((c) => mix(c, 0.4, cloud * 0.35 * ring));
        gloss = 0.6;
      }
      if (thing.part?.kind === 'nail') base = base.map((c, q) => mix(c, [0.72, 0.62, 0.5][q], step(0.55, 0.62, ly)));
      const facing = dot(n, LAMP);
      const rim = (1 - Math.max(0, dot(n, eye))) ** 3;
      const shine = gloss * Math.max(0, dot(n, half)) ** (thing.soft ? 18 : 90) * lamp;
      for (let c = 0; c < 3; c++) {
        const creep = thing.soft ? CREEP[c] : 0.1;
        const straight = Math.max(0, (facing + creep) / (1 + creep)) * mix(lamp, 1, 0.25 * creep);
        // Light that bounces about in the flesh comes out redder where he is shut in.
        const bounced = around ** (1 - 0.45 * base[c]);
        rgb[o * 3 + c] = base[c] * (LIGHT[c] * straight * lamp + SKY[c] * (0.62 + 0.38 * n[1]) * bounced + 0.12 * rim * around) + shine;
      }
    };
    for (const thing of things) {
      const { points, index, corner } = thing;
      const screen = points.map(to);
      const at = new Float64Array(8);
      for (let f = 0; f < index.length; f += 3) {
        const [i, j, l] = [index[f], index[f + 1], index[f + 2]];
        const [A, B, C] = [screen[i], screen[j], screen[l]];
        const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
        if (area >= 0) continue;
        const [x0, x1] = [Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))), Math.min(w - 1, Math.floor(Math.max(A[0], B[0], C[0])))];
        const [y0, y1] = [Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), Math.min(h - 1, Math.floor(Math.max(A[1], B[1], C[1])))];
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const p = ((B[0] - x) * (C[1] - y) - (C[0] - x) * (B[1] - y)) / area;
          const q = ((C[0] - x) * (A[1] - y) - (A[0] - x) * (C[1] - y)) / area;
          const r = 1 - p - q;
          if (p < 0 || q < 0 || r < 0) continue;
          const z = A[2] * p + B[2] * q + C[2] * r;
          const o = y * w + x;
          if (z <= deep[o]) continue;
          deep[o] = z;
          for (let c = 0; c < 8; c++) at[c] = corner[i][c] * p + corner[j][c] * q + corner[l][c] * r;
          shade(thing, at, o);
        }
      }
    }
    // A hair is thinner than a pixel: it covers only a part of it.
    for (const { colour, line, wide, cover, thin } of lines) {
      const across = wide * k;
      const r = Math.max(0, Math.round((across - 1) / 2));
      const full = Math.min(1, across) * cover;
      for (let i = 1; i < line.length; i++) {
        const [A, B] = [to(line[i - 1]), to(line[i])];
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]))));
        const alpha = full * (thin ? 1 - 0.75 * (i / line.length) ** 2 : 1);
        for (let s = 0; s < n; s++) {
          const [x, y, z] = [0, 1, 2].map((q) => A[q] + ((B[q] - A[q]) * s) / n);
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const [px, py] = [Math.round(x + dx), Math.round(y + dy)];
            if (px < 0 || py < 0 || px >= w || py >= h) continue;
            const o = py * w + px;
            if (z + 0.05 < deep[o]) continue;
            for (let c = 0; c < 3; c++) rgb[o * 3 + c] = mix(rgb[o * 3 + c], colour[c], alpha);
          }
        }
      }
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) sum += Math.min(1, rgb[((y * S + j) * w + x * S + i) * 3 + c]);
      picture.data[(y * picture.width + v * size + x) * 3 + c] = 255 * (sum / (S * S)) ** (1 / 2.2);
    }
  });
  return picture;
}

/** Pictures of the same width under each other. */
export function stack(pictures) {
  const width = pictures[0].width;
  const height = pictures.reduce((s, p) => s + p.height, 0);
  const data = new Uint8Array(width * height * 3);
  let at = 0;
  for (const p of pictures) {
    data.set(p.data, at);
    at += p.data.length;
  }
  return { width, height, data };
}

export function savePng(path, { width, height, data }) {
  const chunk = (type, body) => {
    const all = Buffer.concat([Buffer.from(type), body]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(body.length);
    sum.writeUInt32BE(crc32(all) >>> 0);
    return Buffer.concat([size, all, sum]);
  };
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) raw.set(data.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
