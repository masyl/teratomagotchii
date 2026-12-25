import * as THREE from 'three';
import { chance } from '../../world/soft.js';

/**
 * The town over the street, as shapes (town.js paints it): roofs under the window, their chimneys, aerials and poles, trees, and rows of houses down the slope to the
 * hills. In the place's frame, cm: −Z goes out of the window; the eye that looks is about 28 over the sill. Nothing of it is ever drawn in the room itself.
 */
export const KIND = { brick: 0, slate: 1, stack: 2, clay: 3, lead: 4, trim: 5, glass: 6, ground: 7, leaves: 8, wood: 9, render: 10, pantile: 11, hill: 12, iron: 13 };
const EYE = 28;

/** Collects flat pieces: each corner has a place, a way it looks, cm of its surface, and [kind, seed, how much sky it sees]. */
function collect() {
  const [position, normal, uv, kind, index] = [[], [], [], [], []];
  let matrix = new THREE.Matrix4();
  const [v, n, e, f] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const on = {
    under(m, build) {
      const kept = matrix;
      matrix = kept.clone().multiply(m);
      build();
      matrix = kept;
    },
    /** a b c d: round the piece, seen from outside against the clock; its uv run from a to b and from a to d. */
    quad(corners, k, seed = 0, open = 1, { from = [0, 0], out = null } = {}) {
      const start = position.length / 3;
      const p = corners.map((c) => new THREE.Vector3(...c).applyMatrix4(matrix));
      n.crossVectors(e.subVectors(p[1], p[0]), f.subVectors(p[2], p[0]));
      if (n.lengthSq() < 1e-9) n.crossVectors(e.subVectors(p[2], p[0]), f.subVectors(p[3], p[0]));
      n.normalize();
      const along = e.subVectors(p[1], p[0]).lengthSq() > 1e-6 ? e.clone().normalize() : e.subVectors(p[2], p[3]).clone().normalize();
      const up = f.crossVectors(n, along).clone();
      p.forEach((q, i) => {
        position.push(q.x, q.y, q.z);
        v.copy(out ? new THREE.Vector3(...out[i]).transformDirection(matrix) : n);
        normal.push(v.x, v.y, v.z);
        v.subVectors(q, p[0]);
        uv.push(from[0] + v.dot(along), from[1] + v.dot(up));
        kind.push(k, seed, open);
      });
      index.push(start, start + 1, start + 2, start, start + 2, start + 3);
    },
    box([x, y, z], [w, h, d], k, seed = 0, open = 1) {
      const [a, b, c] = [w / 2, h / 2, d / 2];
      const p = (i, j, l) => [x + i * a, y + j * b, z + l * c];
      on.quad([p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], k, seed, open);
      on.quad([p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)], k, seed, open);
      on.quad([p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)], k, seed, open);
      on.quad([p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)], k, seed, open);
      on.quad([p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)], k, seed, 1);
      on.quad([p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)], k, seed, 0.3);
    },
    tube(a, b, r0, r1, k, seed = 0, sides = 7, { cap = true, open = 1 } = {}) {
      const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
      const way = to.clone().sub(from).normalize();
      const x = new THREE.Vector3(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0).cross(way).normalize();
      const y = way.clone().cross(x);
      const at = (c, r, i) => c.clone().addScaledVector(x, r * Math.cos((i / sides) * 6.28319)).addScaledVector(y, r * Math.sin((i / sides) * 6.28319)).toArray();
      const out = (i) => x.clone().multiplyScalar(Math.cos((i / sides) * 6.28319)).addScaledVector(y, Math.sin((i / sides) * 6.28319)).toArray();
      for (let i = 0; i < sides; i++) {
        on.quad([at(from, r0, i), at(from, r0, i + 1), at(to, r1, i + 1), at(to, r1, i)], k, seed, open, { from: [i * 6, 0], out: [out(i), out(i + 1), out(i + 1), out(i)] });
        if (cap) on.quad([at(to, r1, i), at(to, r1, i + 1), to.toArray(), to.toArray()], k, seed, open * 0.5);
      }
    },
    done() {
      const geometry = new THREE.BufferGeometry();
      for (const [key, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['kind', kind, 3]]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
      geometry.setIndex(index);
      return geometry;
    },
  };
  return on;
}

const place = (x, y, z, yaw = 0) => new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(yaw)).setPosition(x, y, z);

/** A stack of brick with its pots; its foot is at 0. */
function chimney(on, { w = 92, d = 52, h = 170, pots = 3, seed = 1 }, random) {
  on.box([0, h / 2 - 60, 0], [w, h + 120, d], KIND.stack, seed);
  on.box([0, 4, 0], [w + 14, 16, d + 14], KIND.lead, seed);
  on.box([0, h - 17, 0], [w + 9, 9, d + 9], KIND.stack, seed + 1);
  on.box([0, h - 8, 0], [w + 16, 9, d + 16], KIND.stack, seed + 2);
  on.box([0, h + 1.5, 0], [w + 5, 9, d + 5], KIND.render, seed + 3);
  for (let i = 0; i < pots; i++) {
    const x = pots === 1 ? 0 : (i / (pots - 1) - 0.5) * (w - 26);
    const tall = 34 + 30 * random();
    on.tube([x, h + 3, 0], [x, h + tall, 0], 12.5, 10, KIND.clay, seed + i * 3, 10);
    on.tube([x, h + tall - 3, 0], [x, h + tall + 3, 0], 13, 12.5, KIND.clay, seed + i * 3 + 1, 10);
  }
}

/** An old aerial on its rod. */
function aerial(on, h, seed) {
  on.tube([0, 0, 0], [0, h, 0], 1.6, 1.3, KIND.iron, seed, 5);
  on.tube([-6, h - 8, -52], [6, h - 8, 58], 1.1, 1.1, KIND.iron, seed, 4);
  for (let i = 0; i < 8; i++) on.tube([-24 + i + (i - 3) * 1.6, h - 7.6, -46 + i * 14], [24 - i + (i - 3) * 1.6, h - 7.6, -46 + i * 14], 0.8, 0.8, KIND.iron, seed, 4);
}

/** A window in a wall that looks to +Z: x, y its middle. */
function pane(on, x, y, w, h, seed, { bars = [1, 1] } = {}) {
  on.quad([[x - w / 2, y - h / 2, 0.6], [x + w / 2, y - h / 2, 0.6], [x + w / 2, y + h / 2, 0.6], [x - w / 2, y + h / 2, 0.6]], KIND.glass, seed, 0.8);
  const t = 6;
  for (const s of [-1, 1]) {
    on.box([x + s * (w / 2), y, 2], [t, h + t, 5], KIND.trim, seed);
    on.box([x, y + s * (h / 2), 2], [w, t, 5], KIND.trim, seed);
  }
  for (let i = 1; i <= bars[0]; i++) on.box([x - w / 2 + (w * i) / (bars[0] + 1), y, 1.8], [3.4, h, 3.4], KIND.trim, seed);
  for (let i = 1; i <= bars[1]; i++) on.box([x, y - h / 2 + (h * i) / (bars[1] + 1), 1.7], [w, 3.2, 3], KIND.trim, seed);
  on.box([x, y - h / 2 - 7, 4], [w + 20, 8, 16], KIND.render, seed + 5);
  on.box([x, y + h / 2 + 11, 1], [w + 22, 15, 3], KIND.render, seed + 6);
}

/**
 * A house; its ridge runs along its x, its front looks to +Z, its foot is at y = 0. w, deep: its plan; eaves, ridge: heights. roof, wall: kinds. what: what stands on
 * and in its roof: ['stack', along 0..1, side], ['dormer', along], ['light', along, up] ['aerial', along].
 */
function house(on, { w, deep, eaves, ridge, wall = KIND.brick, roof = KIND.slate, seed = 1, windows = 0, what = [], plain = false }, random) {
  const [x, z] = [w / 2, deep / 2];
  on.quad([[-x, 0, z], [x, 0, z], [x, eaves, z], [-x, eaves, z]], wall, seed, 0.75);
  for (const s of [-1, 1]) on.quad(s > 0 ? [[x, 0, z], [x, 0, -z], [x, eaves, -z], [x, eaves, z]] : [[-x, 0, -z], [-x, 0, z], [-x, eaves, z], [-x, eaves, -z]], wall, seed, 0.7);
  for (const s of [-1, 1]) on.quad(s > 0 ? [[x, eaves, z], [x, eaves, -z], [x, ridge, 0], [x, ridge, 0]] : [[-x, eaves, -z], [-x, eaves, z], [-x, ridge, 0], [-x, ridge, 0]], wall, seed, 0.85);
  // The roof hangs over; it sags a little between its ends, as old ones do.
  const [over, side] = [24, 16];
  const pitch = (ridge - eaves) / z;
  const [low, front] = [eaves - over * pitch, z + over];
  const parts = plain ? 1 : 8;
  const sag = (t) => (plain ? 0 : -9 * Math.sin(Math.PI * t) + 1.4 * Math.sin(t * 23 + seed));
  for (const s of [1, -1]) for (let i = 0; i < parts; i++) {
    const [a, b] = [i / parts, (i + 1) / parts];
    const [xa, xb] = [-x - side + (w + 2 * side) * a, -x - side + (w + 2 * side) * b];
    const c = [[xa, low + sag(a) * 0.5, s * front], [xb, low + sag(b) * 0.5, s * front], [xb, ridge + 3 + sag(b), 0], [xa, ridge + 3 + sag(a), 0]];
    on.quad(s > 0 ? c : [c[1], c[0], c[3], c[2]], roof, seed + 1, 1, { from: [s > 0 ? xa + x : -xb - x, 0] });
    if (plain) continue;
    // The gutter and the board behind it.
    on.box([(xa + xb) / 2, low - 6 + sag((a + b) / 2) * 0.5, s * (front - 3)], [xb - xa + 0.2, 13, 3], KIND.trim, seed + 2, 0.7);
    on.tube([xa, low - 1 + sag(a) * 0.5, s * (front + 5)], [xb, low - 1 + sag(b) * 0.5, s * (front + 5)], 6, 6, KIND.lead, seed + 3, 6, { cap: false });
    const cap = Math.round((xb - xa) / 33);
    for (let k = 0; k < cap; k++) {
      const [u0, u1] = [a + ((b - a) * k) / cap, a + ((b - a) * (k + 1)) / cap];
      on.tube([-x - side + (w + 2 * side) * u0 + 0.6, ridge + 1 + sag(u0), 0], [-x - side + (w + 2 * side) * u1, ridge + 1 + sag(u1), 0], 11, 11.8, KIND.clay, Math.floor(random() * 90), 7, { cap: false });
    }
  }
  if (!plain) for (const s of [-1, 1]) for (const f of [-1, 1]) {
    // The edge of the roof at the gable.
    on.quad((s * f > 0 ? (c) => c : (c) => [c[1], c[0], c[3], c[2]])([[s * (x + side), low - 12, f * front], [s * (x + side), low, f * front], [s * (x + side), ridge + 3, 0], [s * (x + side), ridge - 12, 0]]), KIND.trim, seed + 4, 0.8);
  }
  on.under(place(0, 0, z), () => {
    for (let i = 0; i < windows; i++) for (const up of [0, 1]) pane(on, -x + (w * (i + 0.5)) / windows, eaves - 105 - up * 285, 78, 128, seed + 7 + i * 5 + up * 31);
  });
  const slope = Math.atan2(ridge - eaves, z);
  for (const [name, along, more = 0] of what) {
    const at = -x + w * along;
    if (name === 'stack') on.under(place(at, ridge + 3 + sag(along) - Math.abs(more) * pitch, more), () => chimney(on, { seed: seed + 20 + Math.round(along * 9), pots: 2 + Math.floor(random() * 3), h: 130 + 50 * random() }, random));
    if (name === 'aerial') on.under(place(at, ridge, more, 25 + 50 * random()), () => aerial(on, 190 + 80 * random(), 3));
    if (name === 'light') {
      // A skylight in its frame of lead.
      const m = new THREE.Matrix4().makeTranslation(at, eaves + (ridge - eaves) * more, z * (1 - more)).multiply(new THREE.Matrix4().makeRotationX(-(Math.PI / 2 - slope)));
      on.under(m, () => {
        on.box([0, 0, 3], [84, 112, 10], KIND.lead, seed + 41);
        on.quad([[-34, -48, 8.4], [34, -48, 8.4], [34, 48, 8.4], [-34, 48, 8.4]], KIND.glass, seed + 40, 1);
      });
    }
    if (name === 'dormer') {
      const [half, tall] = [62, 126];
      const [zf, y0] = [z * 0.74, eaves + (ridge - eaves) * 0.26];
      const back = (y) => z * (1 - (y - eaves) / (ridge - eaves));
      on.under(place(at, 0, 0), () => {
        on.quad([[-half, y0 - 8, zf], [half, y0 - 8, zf], [half, y0 + tall, zf], [-half, y0 + tall, zf]], KIND.render, seed + 50, 0.9);
        for (const s of [-1, 1]) on.quad((s > 0 ? (c) => c : (c) => [c[1], c[0], c[3], c[2]])([[s * half, y0 - 8, zf], [s * half, y0 - 8, back(y0)], [s * half, y0 + tall, back(y0 + tall)], [s * half, y0 + tall, zf]]), KIND.lead, seed + 51, 0.8);
        const top = y0 + tall + 52;
        for (const s of [-1, 1]) {
          const c = [[s * (half + 13), y0 + tall - 8, zf + 14], [s * (half + 13), y0 + tall - 8, back(y0 + tall - 8)], [0, top, back(top)], [0, top, zf + 14]];
          on.quad(s > 0 ? c : [c[1], c[0], c[3], c[2]], roof, seed + 52, 1);
          on.quad((s > 0 ? (q) => q : (q) => [q[1], q[0], q[3], q[2]])([[s * (half + 13), y0 + tall - 19, zf + 14.5], [s * (half + 13), y0 + tall - 8, zf + 14.5], [0, top, zf + 14.5], [0, top - 12, zf + 14.5]].reverse()), KIND.trim, seed + 53, 1);
        }
        on.quad([[-half, y0 + tall, zf], [half, y0 + tall, zf], [0, top - 4, zf], [0, top - 4, zf]], KIND.render, seed + 50, 0.9);
        on.under(place(0, 0, zf + 0.5), () => pane(on, 0, y0 + tall / 2 + 4, 82, 96, seed + 55));
      });
    }
  }
}

/** A tree: limbs, and leaves in clouds round their ends. */
function tree(on, { h, wide, seed, leaves = 1500, size = 13 }, random) {
  on.tube([0, 0, 0], [8, h * 0.45, 0], 22, 14, KIND.wood, seed, 7, { cap: false });
  const ends = [];
  for (let i = 0; i < 9; i++) {
    const [a, r, y] = [i * 2.4 + random(), wide * (0.25 + 0.6 * random()), h * (0.5 + 0.48 * random())];
    const end = [r * Math.cos(a), y, r * Math.sin(a)];
    on.tube([8, h * (0.3 + 0.15 * random()), 0], end, 9, 2.5, KIND.wood, seed, 5, { cap: false });
    ends.push(end);
  }
  for (let i = 0; i < leaves; i++) {
    const [x, y, z] = ends[Math.floor(random() * ends.length)];
    const [a, b, r] = [random() * 6.283, Math.acos(2 * random() - 1), wide * 0.36 * random() ** 0.45];
    const p = new THREE.Vector3(x + r * Math.sin(b) * Math.cos(a), y + r * Math.cos(b) * 0.8, z + r * Math.sin(b) * Math.sin(a));
    const out = new THREE.Vector3(p.x, (p.y - h * 0.6) * 1.2, p.z).normalize();
    const u = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), w = u.clone().cross(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5)).normalize();
    const s = size * (0.6 + 0.8 * random());
    const c = (i_, j) => p.clone().addScaledVector(u, i_ * s).addScaledVector(w, j * s * 0.7).toArray();
    const deep = 0.35 + 0.65 * Math.min(1, p.length() / h);
    on.quad([c(-1, 0), c(0, -1), c(1, 0), c(0, 1)], KIND.leaves, seed + Math.floor(random() * 40), deep, { out: Array(4).fill(out.toArray()) });
  }
}

/** A pole with its cross arms and pots of china. */
function pole(on, h, seed) {
  on.tube([0, 0, 0], [0, h, 0], 13, 9, KIND.wood, seed, 9);
  for (const [y, half] of [[h - 28, 92], [h - 92, 64]]) {
    on.box([0, y, 12], [half * 2, 11, 9], KIND.wood, seed + 1);
    for (const x of [-0.9, -0.55, 0.55, 0.9]) on.tube([x * half, y + 5, 12], [x * half, y + 19, 12], 4.2, 3.4, KIND.render, seed, 6);
    on.tube([-half * 0.6, y - 4, 12], [0, y - 44, 10], 2, 2, KIND.iron, seed, 4);
    on.tube([half * 0.6, y - 4, 12], [0, y - 44, 10], 2, 2, KIND.iron, seed, 4);
  }
}

/** → a geometry with position, normal, uv (cm) and kind. dense: 1, 0.6 or 0.3. */
export function townShapes(dense = 1) {
  const on = collect();
  const random = chance(4177);
  const { slate, pantile, brick, render, ground, hill, trim, lead } = KIND;
  // Heights by how many degrees they are under the eye, far away as they are.
  const at = (degrees, far) => EYE + Math.tan((degrees * Math.PI) / 180) * far;

  // The row on the other side: three roofs that one looks down on, each its own.
  const near = [
    [-1160, -1980, 3, { w: 1010, deep: 860, ridge: at(-2.6, 1980), wall: brick, roof: slate, seed: 11, windows: 4, what: [['stack', 0.05, 0], ['stack', 0.93, 0], ['light', 0.6, 0.42], ['aerial', 0.88, -8]] }],
    [-168, -1930, -2, { w: 900, deep: 800, ridge: at(-4.4, 1930), wall: render, roof: pantile, seed: 29, windows: 3, what: [['stack', 0.16, 30], ['dormer', 0.62], ['aerial', 0.2, 24]] }],
    [760, -2030, 2, { w: 880, deep: 920, ridge: at(-1.1, 2030), wall: brick, roof: slate, seed: 43, windows: 3, what: [['stack', 0.08, 0], ['light', 0.34, 0.5], ['light', 0.62, 0.34], ['stack', 0.95, 0]] }],
    [1790, -2060, -3, { w: 1000, deep: 860, ridge: at(-3.2, 2060), wall: brick, roof: slate, seed: 57, windows: 4, what: [['stack', 0.1, 0], ['dormer', 0.5], ['stack', 0.92, 0]] }],
    [-2280, -2050, 4, { w: 1080, deep: 900, ridge: at(-1.5, 2050), wall: render, roof: slate, seed: 71, windows: 4, what: [['stack', 0.5, 0], ['stack', 0.95, 0]] }],
  ];
  const foot = -1080;
  for (const [x, z, yaw, more] of near) on.under(place(x, foot, z, yaw), () => house(on, { ...more, ridge: more.ridge - foot, eaves: more.ridge - foot - more.deep * 0.41 }, random));
  // Behind them, a yard with a shed's roof of zinc, and a wall.
  on.under(place(-560, foot, -2900, 20), () => house(on, { w: 420, deep: 380, eaves: at(-9, 2900) - foot, ridge: at(-7.6, 2900) - foot, wall: render, roof: lead, seed: 83, plain: true }, random));

  // Then row on row down the slope, less and less of each.
  const rows = [[3500, -5.0, 820, 1], [5200, -3.6, 860, 1], [7600, -2.7, 900, 0], [10800, -2.0, 980, 0], [15200, -1.5, 1100, 0], [21000, -1.1, 1300, 0], [29000, -0.75, 1700, 0]];
  for (const [i, [far, under, wide, much]] of rows.entries()) {
    const reach = far * 1.75;
    for (let x = -reach + random() * wide; x < reach;) {
      const w = wide * (0.75 + 0.6 * random());
      const turn = random() < 0.35 ? 90 : 0;
      const ridge = at(under + 1.5 * (random() - 0.5) * Math.min(1, 6000 / far) + 0.35 * Math.sin(x / far * 4 + i), far);
      const deep = 760 + 200 * random();
      const span = turn ? deep : w;
      const base = ridge - 1100;
      on.under(place(x + span / 2, base, -far - random() * far * 0.10, turn + 14 * (random() - 0.5)), () => house(on, {
        w, deep, ridge: 1100, eaves: 1100 - deep * (0.36 + 0.1 * random()), wall: random() < 0.6 ? brick : render, roof: random() < 0.62 ? slate : pantile, seed: 100 + i * 100 + Math.floor(random() * 97), plain: !much || dense < 0.5, windows: far < 16000 ? 3 : 0,
        what: far < 22000 ? [['stack', random() < 0.5 ? 0.08 : 0.9, 0], ...(much && random() < 0.5 ? [['aerial', 0.5, 0]] : [])] : [],
      }, random));
      x += span + (random() < 0.25 ? 500 : 30 + 150 * random());
    }
  }
  // Trees between the rows.
  const trees = [[-760, 3120, 3.0, 330, 2600], [980, 3300, 0.6, 300, 2200], [2100, 3900, 2.0, 380, 1600], [-2300, 4300, 0.4, 420, 1600], [320, 6300, -1.4, 330, 700], [-1500, 6600, -1.0, 420, 700], [3300, 7000, -0.4, 480, 700], [-4600, 9000, -0.6, 520, 500], [1900, 9600, -1.0, 520, 500], [5600, 12500, -0.6, 640, 400], [-900, 13000, -0.9, 620, 400]];
  for (const [i, [x, far, top, wide, leaves]] of trees.entries()) {
    const h = 1000 + wide * 0.4;
    on.under(place(x, at(top, far) - h, -far), () => tree(on, { h, wide, seed: 7 + i * 41, leaves: Math.round(leaves * Math.max(0.5, dense)), size: (11 + far / 900) / Math.max(0.6, dense) ** 0.5 }, random));
  }
  // The poles of the street behind, and a church down in the town.
  for (const [x, far, top, yaw] of [[330, 2760, 4.6, 8], [-1300, 3050, 5.2, -14], [2650, 3300, 3.8, 6]]) on.under(place(x, at(top, far) - 1100, -far, yaw), () => pole(on, 1100, 5));
  on.under(place(-3650, at(-1.2, 16500) - 900, -16500, 30), () => {
    on.box([0, 900, 0], [560, 1900, 560], render, 301);
    const [y, r, top] = [1850, 330, 3300];
    for (let i = 0; i < 8; i++) {
      const [a, b] = [(i / 8) * 6.28319, ((i + 1) / 8) * 6.28319];
      on.quad([[r * Math.sin(a), y, r * Math.cos(a)], [r * Math.sin(b), y, r * Math.cos(b)], [0, top, 0], [0, top, 0]], slate, 302, 1);
    }
    on.under(place(0, 0, -900), () => house(on, { w: 620, deep: 1500, eaves: 700, ridge: 1350, wall: render, roof: slate, seed: 305, plain: true }, random));
  });
  // Ground between the houses, falling away; and two lines of hills.
  on.quad([[-9000, foot, -1200], [9000, foot, -1200], [9000, foot, -2600], [-9000, foot, -2600]], ground, 1, 0.8);
  on.quad([[-14000, foot, -2600], [14000, foot, -2600], [60000, at(-1.6, 30000), -30000], [-60000, at(-1.6, 30000), -30000]], ground, 2, 0.8);
  const hills = (far, high, seed) => {
    const n = 90, half = far * 1.9;
    const y = (x) => at(high + 0.55 * Math.sin((x / far) * 2.1 + seed) + 0.28 * Math.sin((x / far) * 5.3 + seed * 2) + 0.10 * Math.sin((x / far) * 17 + seed), far);
    for (let i = 0; i < n; i++) {
      const [a, b] = [-half + (2 * half * i) / n, -half + (2 * half * (i + 1)) / n];
      on.quad([[a, at(-3, far), -far], [b, at(-3, far), -far], [b, y(b), -far - 9000], [a, y(a), -far - 9000]], hill, seed, 1);
    }
  };
  hills(42000, 0.05, 2);
  hills(68000, 0.75, 5);
  return on.done();
}
