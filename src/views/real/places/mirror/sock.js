import * as THREE from 'three';
import { direction } from '../../../../gotchii/shape.js';
import { coated } from '../../world/soft.js';
import { fine } from './fine.js';
import { atHim, goesWithHim, over, skinOf } from './worn.js';

/**
 * The big sock with a hole in its toe (src/objects/sock.js): oatmeal wool, bands of teal, heel and toe of ochre. Flags: on: 'gotchii.sock' (he looks out of the hole) or
 * 'gotchii.bag' (inside-out, up to his chest); full: 0..1, the hot-water bottle is in there beside him.
 */
const [WOOL, STRIPE, TOE] = ['0xd9d2bf', '0x3f6f78', '0xd09a3c'];
/** Colours along it: GLSL from [until 0..1, colour] of `t`. */
const bands = (list) => {
  const last = list.at(-1)[1];
  return list.slice(0, -1).reduceRight((rest, [until, colour]) => `(t < ${until.toFixed(4)} ? hex(${colour}) : ${rest})`, `hex(${last})`);
};
const stripes = (from, to, count) => Array.from({ length: 2 * count }, (_, i) => [from + ((to - from) * (i + 1)) / (2 * count), i % 2 ? WOOL : STRIPE]);
/** `t` goes by whole rows of stitches. */
const dyed = (list, long, felt = '') => `float t = (floor(at.cm.y * 6.667) + 0.5) / 6.667 / ${long.toFixed(2)}; vec3 dye = ${bands(list)}; ${felt} s.tint = tint.rgb * dye * (0.86 + 0.2 * at.cloud.r); s.fuzz = dye * 0.42;`;

/** Lying flat, its cuff at the back, its foot to the right. → shape; uv: cm round it and along it. */
function flatSock(n) {
  const path = new THREE.CatmullRomCurve3([[-1.9, 0, -3.5], [-1.95, 0, -1.4], [-1.8, 0, 0.7], [-0.7, 0, 2], [1.2, 0, 2.2], [3.3, 0, 2.1]].map((at) => new THREE.Vector3(...at)));
  const [rows, sides] = [n(84), 2 * n(22)];
  const [position, uv, index] = [[], [], []];
  const [at, along] = [new THREE.Vector3(), new THREE.Vector3()];
  const bump = (x, k, w) => Math.exp(-(((x - k) / w) ** 2));
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    path.getPointAt(t, at);
    path.getTangentAt(t, along);
    const toe = t > 0.86 ? 1.5 * (1 - Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.142) ** 2))) : 0;
    const wide = 1.5 + 0.42 * bump(t, 0.55, 0.12) + (t < 0.13 ? 0.10 : 0) - toe - 0.06 * bump(t, 0.16, 0.03);
    for (let s = 0; s <= sides; s++) {
      const turn = (s / sides) * Math.PI * 2;
      const [c, k] = [Math.cos(turn), Math.sin(turn)];
      // Two layers that lie on each other, with air where the heel stands up, folds at the ankle; the open end gapes.
      const x = Math.sign(c) * Math.abs(c) ** 0.72 * wide;
      const thick = 0.34 + 0.22 * bump(t, 0.55, 0.13) + 0.24 * bump(t, 0.93, 0.08) + 0.20 * bump(t, 0, 0.06);
      const rib = t < 0.13 ? 0.035 * Math.cos((s / sides) * Math.PI * 2 * 22) : 0;
      let y = Math.sign(k) * Math.abs(k) ** 0.8 * (thick + rib);
      if (y > 0) y += (0.16 * bump(t, 0.40, 0.035) * Math.cos(x * 0.9 + 0.5) - 0.12 * bump(t, 0.34, 0.03) + 0.13 * bump(t, 0.47, 0.03) * Math.cos(x * 0.8 - 0.8) + 0.05 * Math.sin(x * 2.1 + t * 22) + 0.04 * Math.sin(t * 47 + x)) * (1 - Math.abs(c) ** 4);
      const low = y < 0 ? Math.max(y, -0.32) : y;
      position.push(at.x - along.z * x, low - 0.66, at.z + along.x * x + 0.05 * Math.sin(t * 30) * (c > 0 ? 1 : 0));
      uv.push((s / sides) * 8, t * path.getLength());
    }
  }
  const wide = sides + 1;
  for (let r = 0; r < rows; r++) for (let s = 0; s < sides; s++) index.push(r * wide + s, r * wide + s + 1, (r + 1) * wide + s, r * wide + s + 1, (r + 1) * wide + s + 1, (r + 1) * wide + s);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const { normal } = geometry.attributes;
  for (let r = 0; r <= rows; r++) {
    const [a, b] = [r * wide, r * wide + sides];
    const n = new THREE.Vector3(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize();
    for (const i of [a, b]) normal.setXYZ(i, n.x, n.y, n.z);
  }
  return { geometry, long: path.getLength() };
}

/** The hole in the toe, wide enough for two unequal eyes: degrees from its middle, by the turn round it. */
const HOLE = direction(1, 31);
const holeAt = (more) => (turn) => 1 / Math.sqrt((Math.cos(turn) / (39 + more)) ** 2 + (Math.sin(turn) / (23 + more)) ** 2);
const DEG = 0.122;

export function* sock(kit, world, definition) {
  const one = new THREE.Group();
  const { geometry, long } = flatSock(fine(kit));
  const lies = kit.group(one);
  // Through the hole one sees the sole of it.
  const hole = 'if (at.local.y > -0.62) { vec2 o_ = at.local.xz - vec2(2.5, 2.1); float a_ = atan(o_.y, o_.x); float r_ = length(o_ * vec2(1.0, 1.18)) + 0.07 * sin(a_ * 9.0 + 1.0) + 0.05 * sin(a_ * 17.0) + 0.10 * (at.fine.r - 0.5); if (r_ < 0.72) discard; s.tint *= mix(0.5, 1.0, smoothstep(0.72, 0.95, r_)); }';
  const plain = [[0.14, WOOL], ...stripes(0.14, 0.46, 2), [0.64, TOE], [0.8, WOOL], [1, TOE]];
  const inner = 'if (!gl_FrontFacing) { s.tint *= 0.62; s.deep *= 0.55; }';
  coated(kit, geometry, 'wool', { more: { side: THREE.DoubleSide, scale: 0.6, tint: [0.4, 0.33, 0.22], surface: dyed(plain, long) + hole + inner }, how: { per: 22 }, place: { parent: lies } });
  yield;

  const him = atHim(kit, world);
  let [shown, kept, skin] = ['', null, null];
  const free = () => {
    kept?.traverse((node) => {
      node.geometry?.dispose();
      node.material?.dispose();
    });
    kept?.removeFromParent();
    kept = null;
  };
  const crease = (turn, dir) => 0.10 * Math.sin(turn * 6 + 4 * dir.y) + 0.07 * Math.sin(dir.y * 14 + 3 * Math.sin(turn * 2));
  /** The bottle beside him: how much further out the cloth goes round it. */
  const room = (dir) => (dir.x > 0 ? Math.max(0, ((dir.x / 10.6) ** 6 + (Math.abs(dir.y) / 7) ** 6 + (Math.abs(dir.z) / 5) ** 6) ** (-1 / 6) - 7) : 0);
  function dress(slot, full) {
    free();
    const far = skinOf(world);
    if (!far) return;
    skin = far;
    kept = kit.group(him);
    const goes = goesWithHim(world.shared);
    const put = (rings, how, list, length) => kit.put(over(far, { sides: 120, ...how, rings }), kit.make('wool', { ...goes, surface: dyed(list, length) + inner }), { parent: kept, seen: false });
    const ribbed = (out) => (turn) => out + 0.07 * Math.cos(turn * 36);
    if (slot === 'gotchii.sock') {
      put([[-1, 0.05], [-0.6, 0.35], [1, 0.52], [2.8, 0.5], [4.6, 0.36], [5.5, 0.3]].map(([more, out], i) => ({ at: holeAt(more), out: (turn) => out + 0.06 * Math.sin(turn * 11), v: i * 0.3 })), { axis: HOLE }, [[1, TOE]], 2);
      const n = 44;
      const between = (t) => (turn) => holeAt(5)(turn) * (1 - t) + 179.9 * t;
      put(Array.from({ length: n + 1 }, (_, i) => ({ at: between(i / n), out: (turn, dir) => 0.36 + crease(turn, dir) * Math.min(1, i / 6), v: (i / n) * 130 * DEG })), { axis: HOLE }, [[0.075, TOE], ...stripes(0.075, 0.8, 5), [1, WOOL]], 130 * DEG);
      put([[117, 0.3], [119, 0.62], [124, 0.72], [130, 0.72], [138, 0.62], [142, 0.3]].map(([at, out], i) => ({ at, out: ribbed(out), v: i * 0.5 })), { axis: new THREE.Vector3(0, 1, 0), sides: 216 }, [[1, WOOL]], 3);
    } else {
      const lump = full ? (dir) => room(dir) * full : null;
      const up = { axis: new THREE.Vector3(0, 1, 0), lump };
      put([[47, 0.05], [47.5, 0.6], [50, 0.85], [55, 0.9], [60, 0.72], [62, 0.35]].map(([at, out], i) => ({ at, out: ribbed(out), v: i * 0.5 })), { ...up, sides: 216 }, [[1, WOOL]], 3);
      const n = 40;
      put(Array.from({ length: n + 1 }, (_, i) => ({ at: 58 + (121.9 * i) / n, out: (turn, dir) => 0.4 + crease(turn, dir), v: (i / n) * 122 * DEG })), up, [[0.1, WOOL], ...stripes(0.1, 0.72, 4), [1, TOE]], 122 * DEG);
    }
  }
  kit.thing(definition, {
    object: one,
    show({ on = '', full = 0 }) {
      const worn = on === 'gotchii.sock' || on === 'gotchii.bag';
      lies.visible = !worn;
      const key = worn ? `${on}${full.toFixed(2)}` : '';
      if (key === shown && (!worn || skin === skinOf(world))) return;
      shown = key;
      if (worn) dress(on, full);
      else free();
    },
  });
  yield;
}
