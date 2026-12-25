import * as THREE from 'three';
import { FURNITURE, ROOM } from '../../../../room/plan.js';
import { block, merge, pipe, turned } from '../../world/shapes.js';
import { CREASED, CREASE_OWN, creases, cushion, line, lumps, skin, smooth, fineness } from './cloth.js';

/** The bed under the duvet: two boards of dark wood between turned posts, rails, the mattress in its sheet and the pillow he sleeps on. Frame: the place's. */
const { x: [X0, X1], z: [Z0, Z1], top: TOP } = FURNITURE.bed;
export const FLOOR = ROOM.floorY - TOP;
const HALF = (X1 - X0) / 2;
const [FOOT, HEAD] = [Z0 - 170, Z1 - 170];

export function* bedstead(kit) {
  const parts = kit.level.dense === 1 ? 4 : kit.level.dense > 0.5 ? 2 : 1;
  const [dark, light] = [[], []];
  const still = [];
  /** A board: a frame round a panel that lies deeper, as a joiner makes it; its posts are turned at the top. */
  function board(z, top) {
    const low = FLOOR + 12, high = top - low, w = 2 * HALF - 9;
    light.push([block([w + 1, 3.2, 3.8], 1.1, { parts }), { at: [0, top - 0.4, z] }]);
    dark.push([block([w, 7, 2.6], 0.35, { parts: Math.min(2, parts) }), { at: [0, top - 5.2, z] }], [block([w, 8, 2.6], 0.35, { parts: Math.min(2, parts) }), { at: [0, low + 4, z] }]);
    for (const x of [-w / 2 + 4, -w / 6 - 1, w / 6 + 1, w / 2 - 4]) dark.push([block([7, high - 13, 2.6], 0.3, { parts: Math.min(2, parts) }), { at: [x, low + high / 2 - 0.7, z], turn: [0, 0, 0] }]);
    dark.push([block([w - 4, high - 11, 1.1], 0.15, { parts: 1 }), { at: [0, low + high / 2, z] }]);
    for (const x of [-1, 1]) {
      const at = [x * (HALF - 2.6), 0, z];
      dark.push([block([4.6, top + 1.6 - FLOOR - 3, 4.6], 0.5, { parts: Math.min(2, parts) }), { at: [at[0], (top + 1.6 + FLOOR + 3) / 2, z] }]);
      light.push([turned([[1.5, top + 1.4], [2.1, top + 2.1, 0.3], [1.3, top + 3.0, 0.4], [1.25, top + 3.5, 0.2], [2.35, top + 5.4, 1.4], [1.2, top + 7.4, 0.8], [0, top + 7.7]], { sides: 8 + parts * 6, parts }), { at }]);
      dark.push([turned([[1.2, FLOOR], [1.7, FLOOR + 1.4, 0.5], [2.1, FLOOR + 3.2, 0.3]], { sides: 12 + 2 * parts, parts: Math.min(2, parts) }), { at }]);
    }
    still.push([new THREE.BoxGeometry(2 * HALF, top - low, 2.6), { at: [0, low + high / 2, z] }]);
  }
  board(FOOT + 2.5, 9);
  board(HEAD - 2.5, 42);
  for (const x of [-1, 1]) dark.push([block([2.6, 15, HEAD - FOOT - 9], 0.5, { parts: Math.min(2, parts) }), { at: [x * (HALF - 1.6), -22, (HEAD + FOOT) / 2] }]);
  still.push([new THREE.BoxGeometry(2 * HALF, 15, HEAD - FOOT - 9), { at: [0, -22, (HEAD + FOOT) / 2] }]);
  const age = { edges: true, age: [0.62, 0.35, 0.6, 0], under: '#b98a5c' };
  kit.put(merge(dark), kit.make('wood', { colour: '#7d5237', ...age }), { still: { shape: merge(still) }, name: 'bedstead' });
  kit.put(merge(light), kit.make('wood', { colour: '#94674a', ...age, coat: 0.5 }), { name: 'bedstead-top' });
  yield;

  // The mattress and its sheet: pulled tight once, and slept on since.
  const { dense } = kit.level;
  const step = 1.7 / fineness(dense);
  const us = [-19, -9, ...line(-6, -1, () => step * 0.7), ...line(0, 82, () => step), ...line(83, 88, () => step * 0.7), 91, 101].map((v) => v - 41);
  const cloth = kit.make('cotton', { scale: 0.62, colour: '#d2cad4', fuzz: 0.2, soft: 0.22, bump: 0.7, own: CREASE_OWN, uniforms: creases(kit), surface: CREASED(0.95), age: [0, 0, 0.35, 0.12] });
  const bed = skin(us, line(26, HEAD - 5, () => step), (u, v) => {
    const s = Math.max(0, Math.abs(u) - 38.5), r = 4, a = Math.min(Math.PI / 2, s / r), down = Math.max(0, s - (r * Math.PI) / 2);
    const fold = 0.55 * lumps(u, v, 12, 31) + 0.35 * Math.sin((u * 0.35 + v * 0.8) * 0.9 + 2 * lumps(u, v, 16, 32)) * smooth(-0.1, 0.6, lumps(u, v, 20, 33));
    return [Math.sign(u) * (Math.min(Math.abs(u), 38.5) + r * Math.sin(a)), -1.4 + r * (Math.cos(a) - 1) - down + fold * (1 - Math.min(1, s / 4)) - 0.8 * Math.exp(-(((u + 4) ** 2) / 500 + ((v - 64) ** 2) / 260)), v];
  });
  kit.put(bed, cloth, { name: 'sheet', still: { shape: new THREE.BoxGeometry(84, 18, HEAD - FOOT - 10).translate(0, -11, (HEAD + FOOT) / 2) } });
  yield;

  const { both, rim } = cushion([30, 17.5], [6.4, 5.2], { cells: [Math.round(48 * fineness(dense)), Math.round(30 * fineness(dense))], seed: 8, creases: 2.0, ears: 0.05, sat: 0.35, sit: 0.36 });
  const pillow = kit.group(kit.root, [-3, 5.4, 65.5], 4);
  pillow.rotation.x = -0.17;
  const slip = kit.make('cotton', { scale: 0.62, colour: '#dcd6df', fuzz: 0.2, soft: 0.25, bump: 0.7, own: CREASE_OWN, uniforms: creases(kit), surface: CREASED(1.0), age: [0, 0, 0.3, 0.2] });
  kit.put(merge(both.map((one) => [one, {}])), slip, { parent: pillow, name: 'his-pillow', still: { shape: new THREE.BoxGeometry(52, 8, 28) } });
  if (dense > 0.5) kit.put(pipe(rim.filter((_, i) => i % 2 === 0), 0.16, { sides: 6, steps: Math.round(150 * fineness(dense)), closed: true }), slip, { parent: pillow, casts: false });
}
