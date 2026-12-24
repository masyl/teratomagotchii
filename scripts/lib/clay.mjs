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

const COLOURS = { skin: [0.62, 0.52, 0.47], lining: [0.62, 0.26, 0.28], eye: [0.86, 0.84, 0.8], iris: [0.16, 0.13, 0.11], tooth: [0.92, 0.86, 0.68], bone: [0.88, 0.84, 0.76], nail: [0.8, 0.64, 0.6], thing: [0.3, 0.42, 0.62], hair: [0.13, 0.1, 0.09], floor: [0.3, 0.3, 0.32], scar: [0.8, 0.5, 0.48] };
const LAMP = unit([-0.55, 0.8, 0.5]);

/** What stands in the light round each spot: 1 open … 0 shut in. Rays from the spot, to the body and to the floor. */
function openness(mesh, tree, rays = 14) {
  const rng = mulberry32(7);
  const dirs = ball(2).dirs;
  const out = new Float32Array(mesh.count);
  for (let i = 0; i < mesh.count; i++) {
    const n = [0, 1, 2].map((a) => mesh.normal[i * 3 + a]);
    const p = add([0, 1, 2].map((a) => mesh.position[i * 3 + a]), n, 0.03);
    let sum = 0;
    let all = 0;
    for (let k = 0; k < rays; k++) {
      let d = dirs[Math.floor(rng() * dirs.length)];
      d = unit(add(d, [rng() - 0.5, rng() - 0.5, rng() - 0.5], 0.5));
      let w = dot(d, n);
      if (w < 0) [d, w] = [d.map((v) => -v), -w];
      all += w;
      const hit = tree.ray(p, d)[0];
      const floor = d[1] < 0 ? p[1] / -d[1] : Infinity;
      const near = Math.min(hit?.away ?? Infinity, floor);
      sum += w * Math.min(1, near / 9);
    }
    out[i] = sum / (all || 1);
  }
  return out;
}

/** A lump of triangles for a part: [{ points, colour }]. */
function solids(body) {
  const { dirs, index } = ball(7);
  const list = [];
  for (const part of body.parts) {
    const { position: at, out, up, across, size, kind, grown } = part;
    const put = (d, [x, y, z], shift = 0) => add(add(add(at, across, d[0] * x), up, d[1] * y), out, d[2] * z + shift);
    if (['outside', 'on', 'half'].includes(part.seen) === false) continue;
    if (kind === 'eye') {
      if (part.seen === 'half' && !(part.open > 0)) continue;
      list.push({ colour: 'eye', points: dirs.map((d) => put(d, [size, size, size])), index });
      const fine = ball(24);
      list.push({ colour: 'iris', index: fine.index, points: fine.dirs.map((d) => put(unit([d[0] * 0.42, d[1] * 0.42 - 0.12, Math.max(0.02, d[2])]), [size * 1.015, size * 1.015, size * 1.015])).map((p, i) => (fine.dirs[i][2] > 0.3 ? p : at)) });
    } else if (kind === 'tooth') list.push({ colour: 'tooth', points: dirs.map((d) => put([d[0] * (d[2] > 0 ? 1 - 0.45 * d[2] : 1), d[1] * (d[2] > 0 ? 1 - 0.45 * d[2] : 1), d[2]], [size * 0.55, size * 0.42, size])), index });
    else if (kind === 'bone') list.push({ colour: 'bone', points: dirs.map((d) => put(d, [size * 0.4, size * 0.4, size])), index });
    else if (kind === 'nail') list.push({ colour: 'nail', points: dirs.map((d) => put(d, [size * 0.75, size, size * 0.18], size * 0.1)), index });
    else if (kind === 'thing') list.push({ colour: 'thing', points: dirs.map((d) => put(d, [size, size, size * 0.3])), index });
    void grown;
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
      lines.push({ colour: 'scar', line, wide: 0.1 });
      for (let i = 0; i < (part.stitches ?? 0); i++) {
        const t = ((i + 0.5) / part.stitches) * 2 - 1;
        const y = (part.bend ?? 0) * part.size * (t * t - 0.5);
        lines.push({ colour: 'scar', wide: 0.06, line: [-0.25, 0, 0.25].map((q) => { const s = body.at(body.beside(part.id, t * part.size, y + q)); return add(s.position, s.normal, 0.03); }) });
      }
    }
    if (part.kind !== 'hair' || body.inside || part.depth > 0) continue;
    const rng = mulberry32(body.recipe.seed + part.id.length * 31);
    const count = Math.round(150 * part.size * (part.thick ?? 0.5));
    for (let i = 0; i < count; i++) {
      const r = part.size * Math.sqrt(rng()) * (0.75 + 0.35 * Math.sin(i * 1.7));
      const a = rng() * Math.PI * 2;
      const root = body.at(body.beside(part.id, r * Math.cos(a), r * Math.sin(a)));
      if (root.hole) continue;
      const comb = ((part.comb ?? -90) * Math.PI) / 180;
      const lie = add(add([0, 0, 0], part.across, Math.cos(comb)), part.up, Math.sin(comb));
      const long = (part.length ?? 2) * (0.45 + 0.7 * rng());
      const line = [root.position];
      let v = unit(add(add(root.normal, lie, 0.5 + 0.5 * rng()), [rng() - 0.5, rng() - 0.5, rng() - 0.5], 0.7));
      for (let s = 0; s < 8; s++) {
        v = unit(add(v, [0, -1, 0], 0.13));
        let p = add(line.at(-1), v, long / 8);
        const { dir, depth } = body.where(p);
        if (depth > -1) p = add(body.at(dir).position, body.at(dir).normal, 0.06);
        line.push(p);
      }
      lines.push({ colour: 'hair', line, wide: 0.035 });
    }
  }
  return lines;
}

/** views: [{ azimuth, elevation }] degrees, side by side. */
export function drawClay(body, { edge = 0.22, size = 420, views = [0, 90, 180, -90].map((azimuth) => ({ azimuth, elevation: 12 })), span = 23, hair = true, middle = [0, Math.max(6.4, body.box.most[1] / 2), 0] } = {}) {
  const mesh = body.mesh({ edge, thickness: false });
  const pts = Array.from({ length: mesh.count }, (_, i) => [0, 1, 2].map((a) => mesh.position[i * 3 + a]));
  const tree = createTree(pts, mesh.index);
  const open = openness(mesh, tree);
  const sun = new Float32Array(mesh.count);
  for (let i = 0; i < mesh.count; i++) {
    const n = [0, 1, 2].map((a) => mesh.normal[i * 3 + a]);
    sun[i] = dot(n, LAMP) > 0 && !tree.ray(add(pts[i], n, 0.05), LAMP).length ? 1 : 0;
  }
  const things = [
    { points: pts, index: mesh.index, shade: (i) => ({ open: open[i], sun: sun[i], lining: mesh.wall[i], rim: mesh.rim[i], normal: [0, 1, 2].map((a) => mesh.normal[i * 3 + a]) }), colour: 'skin' },
    ...solids(body).map(({ points, index, colour }) => {
      const mid = points.reduce((s, p) => add(s, p, 1 / points.length), [0, 0, 0]);
      return { points, index, colour, shade: (i) => ({ open: 0.8, sun: 0.8, lining: 0, rim: 0, normal: unit(add(points[i], mid, -1)) }) };
    }),
  ];
  const lines = hair ? strands(body) : [];
  const S = 2;
  const [w, h] = [size * S, size * S];
  const picture = { width: size * views.length, height: size, data: new Uint8Array(size * views.length * size * 3) };
  views.forEach(({ azimuth, elevation }, v) => {
    const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
    const eye = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const right = unit(cross([0, 1, 0], eye));
    const top = cross(eye, right);
    const k = w / span;
    const to = (p) => { const q = add(p, middle, -1); return [w / 2 + dot(q, right) * k, h / 2 - dot(q, top) * k, dot(q, eye)]; };
    const deep = new Float32Array(w * h).fill(-1e9);
    const rgb = new Float32Array(w * h * 3);
    const lamp = LAMP;
    // The floor and his shadow on it.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const q = add(add(middle, right, (x - w / 2) / k), top, (h / 2 - y) / k);
      const o = (y * w + x) * 3;
      const t = eye[1] > 0.02 ? q[1] / eye[1] : -1e9;
      const p = add(q, eye, -t);
      const near = Math.hypot(p[0], p[2]);
      let light = 0.34 + 0.25 * Math.exp(-((near / 16) ** 2));
      if (near < 24 && x % 2 === 0 && y % 2 === 0 && eye[1] > 0.02 && tree.ray(add(p, [0, 1, 0], 0.01), lamp).length) light *= 0.45;
      else if (x % 2 || y % 2) light = -1;
      const from = (Math.floor(y / 2) * 2 * w + Math.floor(x / 2) * 2) * 3;
      for (let c = 0; c < 3; c++) rgb[o + c] = light < 0 ? rgb[from + c] : COLOURS.floor[c] * light * 1.6;
      deep[y * w + x] = eye[1] > 0.02 ? -t - 1e-3 : -1e8;
    }
    for (const { points, index, colour, shade } of things) {
      const screen = points.map(to);
      const lit = points.map((_, i) => {
        const { open: o, sun: s, lining, rim, normal: n } = shade(i);
        const facing = Math.max(0, dot(n, lamp)) * s;
        const sky = 0.5 + 0.5 * n[1];
        const edgeLight = Math.max(0, 1 - Math.abs(dot(n, eye))) ** 3;
        const light = 0.95 * facing + (0.34 * sky + 0.13) * (0.12 + 0.88 * o) + 0.1 * edgeLight * o;
        const base = COLOURS[colour].map((c, q) => c + (COLOURS.lining[q] - c) * lining);
        void rim;
        const shine = 0.12 * Math.max(0, dot(n, unit(add(lamp, eye)))) ** 24 * s;
        return base.map((c) => c * light * 1.25 + shine);
      });
      for (let f = 0; f < index.length; f += 3) {
        const [A, B, C] = [screen[index[f]], screen[index[f + 1]], screen[index[f + 2]]];
        const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
        if (area >= 0) continue;
        const [x0, x1] = [Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))), Math.min(w - 1, Math.floor(Math.max(A[0], B[0], C[0])))];
        const [y0, y1] = [Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), Math.min(h - 1, Math.floor(Math.max(A[1], B[1], C[1])))];
        const [ca, cb, cc] = [lit[index[f]], lit[index[f + 1]], lit[index[f + 2]]];
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const u = ((B[0] - x) * (C[1] - y) - (C[0] - x) * (B[1] - y)) / area;
          const vv = ((C[0] - x) * (A[1] - y) - (A[0] - x) * (C[1] - y)) / area;
          const ww = 1 - u - vv;
          if (u < 0 || vv < 0 || ww < 0) continue;
          const z = A[2] * u + B[2] * vv + C[2] * ww;
          const o = y * w + x;
          if (z <= deep[o]) continue;
          deep[o] = z;
          for (let c = 0; c < 3; c++) rgb[o * 3 + c] = ca[c] * u + cb[c] * vv + cc[c] * ww;
        }
      }
    }
    for (const { colour, line, wide } of lines) {
      const r = Math.max(0.6, (wide * k) / 2);
      for (let i = 1; i < line.length; i++) {
        const [A, B] = [to(line[i - 1]), to(line[i])];
        const n = Math.ceil(Math.hypot(A[0] - B[0], A[1] - B[1])) + 1;
        for (let s = 0; s <= n; s++) {
          const [x, y, z] = [0, 1, 2].map((q) => A[q] + ((B[q] - A[q]) * s) / n);
          for (let dy = -Math.floor(r); dy <= r; dy++) for (let dx = -Math.floor(r); dx <= r; dx++) {
            const [px, py] = [Math.round(x + dx), Math.round(y + dy)];
            if (px < 0 || py < 0 || px >= w || py >= h) continue;
            const o = py * w + px;
            if (z + 0.05 < deep[o]) continue;
            for (let c = 0; c < 3; c++) rgb[o * 3 + c] = COLOURS[colour][c] * (colour === 'hair' ? 0.5 + (0.5 * i) / line.length : 0.55);
          }
        }
      }
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) sum += rgb[((y * S + j) * w + x * S + i) * 3 + c];
      picture.data[(y * picture.width + v * size + x) * 3 + c] = Math.max(0, Math.min(255, 255 * (sum / (S * S)) ** (1 / 1.9)));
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
