import * as THREE from 'three';
import { clamp, lumps, mix, skin, smooth, steps, fineness } from './cloth.js';

/** The blanket on him: over his head like a hood and down his back, open before his face; its ends drawn across him when he is tucked in (src/objects/tuck.js). It hangs on the shape he has. */
const ANGLES = 48;
const HEIGHTS = 26;
const SPOTS = 24;
/** How far it stands open before his face, to each side, degrees. */
const OPEN = 58;
/** So much of the way down is crown. */
const CROWN = 0.24;

/** How wide he is at each height, for each way; a cloth hangs from what is widest over it. */
function outline({ position, count }) {
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < count; i++) { const y = position[i * 3 + 1]; low = Math.min(low, y); high = Math.max(high, y); }
  const wide = new Float32Array(ANGLES * HEIGHTS);
  const row = (y) => clamp(((high - y) / (high - low)) * (HEIGHTS - 1), 0, HEIGHTS - 1);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
    const a = Math.round((Math.atan2(x, z) / (2 * Math.PI) + 1) * ANGLES) % ANGLES, j = Math.round(row(y));
    wide[j * ANGLES + a] = Math.max(wide[j * ANGLES + a], Math.hypot(x, z));
  }
  for (let j = 1; j < HEIGHTS; j++) for (let a = 0; a < ANGLES; a++) {
    const before = wide[(j - 1) * ANGLES + a];
    wide[j * ANGLES + a] = Math.max(wide[j * ANGLES + a], before - 0.12);
  }
  for (let pass = 0; pass < 3; pass++) for (let j = 0; j < HEIGHTS; j++) {
    const line = wide.slice(j * ANGLES, (j + 1) * ANGLES);
    for (let a = 0; a < ANGLES; a++) wide[j * ANGLES + a] = Math.max(line[a], (line[(a + ANGLES - 1) % ANGLES] + 2 * line[a] + line[(a + 1) % ANGLES]) / 4);
  }
  // How high he stands at a spot, seen from above, cm to a square: the crown lies on that, wherever his highest place is.
  const tops = new Float32Array(SPOTS * SPOTS).fill(low);
  const spot = (v) => clamp(v / 1.2 + SPOTS / 2, 0, SPOTS - 1.001);
  for (let i = 0; i < count; i++) { const k = Math.round(spot(position[i * 3 + 2])) * SPOTS + Math.round(spot(position[i * 3])); tops[k] = Math.max(tops[k], position[i * 3 + 1]); }
  const around = (list, pick) => list.map((_, k) => { const [z, x] = [Math.floor(k / SPOTS), k % SPOTS], near = []; for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) near.push(list[clamp(z + b, 0, SPOTS - 1) * SPOTS + clamp(x + c, 0, SPOTS - 1)]); return pick(near); });
  const cap = around(around(tops, (near) => Math.max(...near)), (near) => near.reduce((sum, v) => sum + v, 0) / 9);
  return {
    high,
    above(x, z) {
      const [u, w] = [spot(x), spot(z)], [i, j] = [Math.floor(u), Math.floor(w)];
      return mix(mix(cap[j * SPOTS + i], cap[j * SPOTS + i + 1], u - i), mix(cap[(j + 1) * SPOTS + i], cap[(j + 1) * SPOTS + i + 1], u - i), w - j);
    },
    at(angle, y) {
      const a = ((angle / (2 * Math.PI) + 2) * ANGLES) % ANGLES, j = row(y);
      const [a0, j0] = [Math.floor(a), Math.min(HEIGHTS - 2, Math.floor(j))];
      const get = (jj) => mix(wide[jj * ANGLES + a0], wide[jj * ANGLES + ((a0 + 1) % ANGLES)], a - a0);
      return mix(get(j0), get(j0 + 1), j - j0);
    },
  };
}

export function worn(kit, wool, parent) {
  const n = Math.max(0.6, fineness(kit.level.dense));
  const [us, vs] = [steps(Math.round(76 * n), -1), steps(Math.round(40 * n))];
  const mesh = kit.put(skin(us, vs, (u, v) => [u, v, 0]), wool, { parent, name: 'worn' });
  // Its edge, sewn over all round: a cord of the same wool.
  const SIDES = 6;
  const path = 2 * vs.length + us.length - 2;
  const cord = kit.put(skin(steps(SIDES), steps(path - 1), (u, v) => [u, v, 0]), wool, { parent, name: 'worn-edge' });
  let known = null;
  let him = null;
  mesh.visible = cord.visible = false;
  return {
    /** on: 'top', 'cover' or null. tucked: the end at the left and the end at the right, 0..1, as src/objects/tuck.js. */
    show(on, body, tucked = [0, 0]) {
      mesh.visible = cord.visible = Boolean(on && body);
      if (!mesh.visible) return;
      if (known !== body) [known, him] = [body, outline(body)];
      const { high } = him;
      const place = (u, v) => {
        // Down over the crown first, then along his sides, and at last out over the bed.
        const t = v ** 1.35;
        const y0 = high * (1 - t);
        const share = y0 / high;
        const open = on === 'cover' ? 0 : OPEN * Math.sqrt(1 - (1 - clamp((0.86 - share) / 0.34)) ** 2) * (1 - 0.10 * smooth(0.5, 0, share));
        const chin = high * 0.40, in_ = tucked[u < 0 ? 1 : 0] * smooth(chin + 1.2, chin - 1.0, y0);
        const gap = mix(open, u < 0 ? -9 : -4, in_);
        const a = Math.PI + u * (Math.PI - (gap * Math.PI) / 180);
        const low = smooth(0.25, 1, v);
        let r = him.at(a, y0) + 0.32 + (u > 0 ? 0.24 : 0) * in_;
        // The crown: from its edge up to the top in one round line, clear of him.
        const crown = clamp(v / CROWN);
        r *= Math.sin((crown * Math.PI) / 2);
        const fold = Math.sin(a * 7 + 1.7 * Math.sin(a * 2 + 0.6) + 0.5 * Math.sin(v * 5)) * 0.6 + 0.4 * Math.sin(a * 13 + 2 * Math.sin(a * 3));
        r += low * (0.55 + 0.75 * fold * (0.35 + 0.65 * low)) + 0.10 * lumps(Math.sin(a) * 5, y0 + Math.cos(a) * 5, 2.2, 91) * smooth(0, 0.2, v);
        // Along the opening the wool stands off him a little and rolls outward.
        const lip = smooth(0.86, 1, Math.abs(u)) * smooth(0.04, 0.2, v) * (1 - in_ * 0.5);
        r += 0.35 * lip;
        const out = smooth(0.86, 1, v);
        const dome = high * (1 - CROWN ** 1.35), over = crown < 1 ? dome + (high - dome) * Math.cos((crown * Math.PI) / 2) ** 0.8 + 0.25 : y0 + 0.25 * smooth(0.4, 1, share);
        const y = Math.max(0.16 + 0.12 * (1 + fold) * out, over + 0.25 * lip * smooth(0.75, 1, y0 / high));
        const far = r + (1.5 + 0.5 * fold) * out;
        const lies = crown < 1 ? Math.max(y, him.above(Math.sin(a) * r, Math.cos(a) * r) + 0.25 - 0.8 * crown ** 6) : y;
        return [Math.sin(a) * far, lies, Math.cos(a) * far];
      };
      // As it was woven: a square that was laid over him, so that its checks run on over the crown.
      const flat = (u, v) => { const [a, d] = [Math.PI + u * Math.PI, 1 + v * high * 1.9]; return [Math.sin(a) * d, Math.cos(a) * d + 3]; };
      const fresh = skin(us, vs, place, { uv: flat, closed: true });
      for (const key of ['position', 'normal', 'uv']) mesh.geometry.setAttribute(key, fresh.attributes[key]);
      mesh.geometry.computeBoundingSphere();
      const line = [...vs.map((v) => place(-1, v)), ...us.slice(1, -1).map((u) => place(u, 1)), ...vs.slice().reverse().map((v) => place(1, v))].map((p) => new THREE.Vector3(...p));
      const [way, side, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      const round = skin(steps(SIDES), steps(path - 1), (_u, _v, i, j) => {
        way.subVectors(line[Math.min(j + 1, line.length - 1)], line[Math.max(j - 1, 0)]).normalize();
        side.crossVectors(way, up.set(0, 1, 0.01)).normalize();
        up.crossVectors(side, way);
        const b = (i / SIDES) * Math.PI * 2, front = Math.abs(Math.atan2(line[j].x, line[j].z)) * Math.hypot(line[j].x, line[j].z);
        // None where the two sides are one cloth: over the crown, and all the way down when he is covered.
        const thick = (0.12 + 0.02 * Math.sin(j * 1.9)) * (j < vs.length || j >= path - vs.length ? smooth(0.05, 0.4, on === 'cover' ? 0 : front + 9 * smooth(high * 0.6, high * 0.4, line[j].y)) : 1);
        return line[j].clone().addScaledVector(side, Math.cos(b) * thick).addScaledVector(up, Math.sin(b) * thick).toArray();
      }, { uv: (u, v) => [u * 0.18, v * 0.4] });
      for (const key of ['position', 'normal', 'uv']) cord.geometry.setAttribute(key, round.attributes[key]);
      cord.geometry.computeBoundingSphere();
    },
  };
}
