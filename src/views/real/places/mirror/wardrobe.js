import * as THREE from 'three';
import { FURNITURE, ROOM } from '../../../../room/plan.js';
import { block, cut, merge, pipe, sphere, turned } from '../../world/shapes.js';
import { loose } from '../../world/loose.js';
import { chance } from '../../world/soft.js';
import { fine } from './fine.js';
import { VENEER } from './veneer.js';

/**
 * The wardrobe beside the mirror, one half open: veneer that has dulled, a rail, what Toma wears in covers of one size, whatever is in them (src/room/wardrobe.js:
 * it is not for us to see), and shut boxes under them. In the plan of the room: `at(x, y, z)` turns it into the place's frame.
 */
const { floorY } = ROOM;
const { x: [X0, X1], z: [Z0, Z1], top } = FURNITURE.wardrobe;

/** A cover for clothes on its hanger, seen from its edge: `w` thick, `h` high, `d` deep, its top at y = 0. It hangs in folds that grow to its hem. */
function cover([w, h, d], seed, n) {
  const random = chance(seed);
  const [a1, a2, a3, a4] = [random() * 6.28, random() * 6.28, random() * 6.28, random() * 6.28];
  const [around, down] = [n(60), loose.cm > 0.04 ? 8 : n(34)];
  const [position, uv, index] = [[], [], []];
  const girth = 2 * (w + d);
  for (let j = 0; j <= down + 2; j++) {
    const t = Math.min(1, j / down);
    // The last two rows turn in under the hem.
    const under = Math.max(0, j - down);
    const y = -h * t + under * 0.35;
    const shoulder = Math.sin(Math.min(1, t / 0.07) * 1.571);
    for (let i = 0; i <= around; i++) {
      const s = (i / around) * girth;
      // Round a flat box, its corners soft; starts in the middle of the back.
      const a = (i / around) * Math.PI * 2;
      const [cx, cz] = [Math.sin(a), -Math.cos(a)];
      const k = (Math.abs(cx) ** 5 + Math.abs(cz) ** 5) ** (-1 / 5);
      let [x, z] = [cx * k * (w / 2), cz * k * (d / 2)];
      const fold = 0.12 + 0.88 * t ** 1.4;
      const swing = 0.55 * Math.sin(a * 3 + a1 + t * 1.3) + 0.42 * Math.sin(a * 7 + a2 - t * 2.1) + 0.20 * Math.sin(a * 13 + a3 + 2 * t) + 0.10 * Math.sin(a * 23 + a4 + 5 * t);
      const crease = 0.10 * Math.sin(y * 0.55 + 3 * Math.sin(a * 2 + a2)) * Math.sin(y * 0.17 + a3);
      const out = fold * swing * 0.85 + crease;
      const nz = Math.abs(cz) * 0.75;
      x = x * (0.35 + 0.65 * shoulder) * (1 - 0.13 * under) + cx * out;
      z = z * (0.55 + 0.45 * shoulder) * (1 - 0.02 * under) + cz * out * nz;
      position.push(x + 0.5 * t * Math.sin(a4 + y * 0.03), y + 0.35 * Math.sin(a * 4 + a1) * t, z);
      uv.push(s, h * t + 0.35 * under);
      if (i && j) {
        const o = (j - 1) * (around + 1) + i - 1;
        index.push(o, o + 1, o + around + 1, o + 1, o + around + 2, o + around + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A box of board with a lid that goes over it: [w, h, d], the lid's height. Its foot is at y = 0. */
const boxed = ([w, h, d], lid) => ({
  body: merge([[block([w, h, d], 0.12, { parts: 2 }), { at: [0, h / 2, 0] }]]),
  lid: merge([[block([w + 0.5, lid, d + 0.5], 0.14, { parts: 2 }), { at: [0, h - lid / 2 + 0.25, 0] }]]),
});

export function* wardrobe(kit, toPlace) {
  const one = kit.group();
  one.name = 'wardrobe';
  one.position.copy(toPlace.at);
  one.rotation.y = toPlace.turn;
  const put = (g, m, o = {}) => kit.put(g, m, { parent: one, ...o });
  const n = fine(kit);
  const [w, h, d, x, z] = [X1 - X0, top - floorY, Z1 - Z0, (X0 + X1) / 2, (Z0 + Z1) / 2];
  const y = floorY + h / 2;
  const veneer = kit.make('wood', { ...VENEER, colour: '#7a614c' });
  const boxes = [
    [[2, h, d], [X0 + 1, y, z]], [[2, h, d], [X1 - 1, y, z]], [[2, h, d - 2], [x, y, z + 1]], [[w, 2, d], [x, top - 1, z]], [[w, 5, d - 1], [x, floorY + 2.5, z + 0.5]],
    [[w / 2 - 1, h - 9, 1.8], [x + w / 4, y + 1.5, Z0 - 0.9]],
  ];
  put(merge(boxes.map(([size, at]) => [block(size, 0.28, { parts: n(2) }), { at }])), veneer, { still: { shape: merge(boxes.map(([size, at]) => [new THREE.BoxGeometry(...size), { at }])) }, name: 'wardrobe' });
  // Its back is a thin board, with the grain of cheap ply. The room's volume has cells of 14 cm and brings daylight from outside the wall to it: it is held down here.
  // A moulding on the leaf that is shut.
  put(block([w - 4, h - 7, 1], 0.1, { parts: 1 }), kit.make('wood', { ...VENEER, colour: '#6a5140', edges: false, coat: 0, age: [0, 0.2, 0.7, 0], scale: 1.5, surface: `${VENEER.surface} s.deep *= 0.38; s.tint *= 0.85;` }), { at: [x, y + 1, Z1 - 0.8], still: { shape: new THREE.BoxGeometry(w - 4, h - 7, 1) } });
  const [lw, lh, lx, ly] = [w / 2 - 12, h - 34, x + w / 4, floorY + h / 2 + 2];
  const moulding = [[lw, 0, lh / 2, 0], [lw, 0, -lh / 2, 0], [lh, lw / 2, 0, 90], [lh, -lw / 2, 0, 90]].map(([long, a, b, turn]) => [block([long + 1.4, 1.5, 0.9], 0.38, { parts: n(4) }), { at: [lx + a, ly + b, Z0 - 2], turn: [0, 0, turn] }]);
  put(merge(moulding), veneer, { name: 'moulding' });
  const steel = kit.make('steel', { rough: [1, 0.12], age: [0, 0.3, 0.9, 0] });
  put(merge([
    [pipe([[x + 3.4, -20, Z0 - 2], [x + 3.4, -19.6, Z0 - 4.1], [x + 3.4, -18.6, Z0 - 4.6], [x + 3.4, -9.4, Z0 - 4.6], [x + 3.4, -8.4, Z0 - 4.1], [x + 3.4, -8, Z0 - 2]], 0.42, { sides: 16 }), {}],
    [pipe([[X0 + 2, 62, z], [x, 62, z]], 1.0, { sides: 24, steps: 2 }), {}],
  ]), steel, { name: 'handle' });
  yield;

  // Covers of one size, two sorts of cloth.
  const [low, rail] = [-24, 62];
  const size = [5.4, rail - 5 - low, 38];
  const sorts = { '#8f8a78': [], '#6f7f8c': [] };
  for (const [u, tilt, colour] of [[6.4, 1, '#8f8a78'], [14, -1, '#6f7f8c'], [20.8, 0, '#8f8a78'], [28.6, 1, '#8f8a78'], [35, -1, '#6f7f8c']]) sorts[colour].push([cover(size, 11 + Math.round(u * 3), n), { at: [X0 + u, rail - 5, z - 3], turn: [0, 4 * Math.sin(u), tilt] }]);
  for (const [colour, all] of Object.entries(sorts)) {
    put(merge(all), kit.make('cotton', {
      colour, fuzz: 0.3, soft: 0.3, through: 0, age: [0, 0.4, 0.5, 0.15], tint: new THREE.Color(colour).multiplyScalar(0.7).toArray(),
      // A hem, a seam down the front edge with a zip in it.
      surface: `float hem = abs(at.cm.y - ${(size[1] - 1.8).toFixed(1)}); s.tint *= 1.0 - 0.30 * smoothstep(0.09, 0.03, hem); tilt.y += 0.35 * smoothstep(0.35, 0.05, hem) * sign(at.cm.y - ${(size[1] - 1.8).toFixed(1)});
        float side_ = min(at.cm.x, ${(2 * (size[0] + size[2])).toFixed(1)} - at.cm.x); float zip = side_ - 1.0; s.tint *= 1.0 - 0.32 * smoothstep(0.10, 0.03, abs(zip)); tilt.x += 0.5 * smoothstep(0.4, 0.05, abs(zip)) * sign(zip) * sign(at.cm.x - 20.0);
        if (side_ < 0.28) { float tooth = step(0.5, fract(at.cm.y * 4.5 + (at.cm.x < 1.0 ? 0.0 : 0.5))); s.tint = mix(vec3(0.07), vec3(0.24, 0.23, 0.20), tooth); s.metal = 0.6 * tooth; s.rough = 0.4; s.fuzz = vec3(0.0); }
        s.tint *= 0.82 + 0.3 * at.cloud.r;`,
    }), { name: 'covers' });
    yield;
  }
  put(merge([6.4, 14, 20.8, 28.6, 35].map((u) => [pipe([[0, -4.6, 0], [0, -2.4, 0], [0, 1.2, 0.2], [0, 2.0, 1.1], [0, 1.2, 2.1], [0, 0.4, 2.2]].map(([a, b, c]) => [a + X0 + u, b + rail, c + z - 1.2]), 0.16, { sides: n(7), steps: n(18) }), {}])), steel, { name: 'hooks' });

  // A board, and shut boxes on and under it.
  const shelf = -46;
  put(block([w / 2 - 3, 1.6, d - 6], 0.25, { parts: n(2) }), veneer, { at: [X0 + w / 4 + 0.5, shelf, z + 1], still: { shape: new THREE.BoxGeometry(w / 2 - 3, 1.6, d - 6) }, name: 'shelf' });
  const card = (colour, more = {}) => kit.make('cardboard', { colour, edges: true, under: '#c9b490', age: [0.62, 0.35, 0.5, 0], rough: [0.8, 0], ...more });
  const boxAt = ([bw, bh, bd], lid, where, turn, colour, lidColour, more) => {
    const { body, lid: over } = boxed([bw, bh, bd], lid);
    put(body, card(colour), { at: where, turn: [0, turn, 0], still: { shape: new THREE.BoxGeometry(bw, bh, bd).translate(0, bh / 2, 0) } });
    put(over, card(lidColour, more), { at: where, turn: [0, turn, 0] });
  };
  // The end that looks out has a label, its writing rubbed away.
  const label = 'vec2 l = vec2(-at.local.x, at.local.y); if (vNormal.z > 0.5) { float in_ = smoothstep(0.0, 0.03, min(3.0 - abs(l.x + 1.6), 1.0 - abs(l.y - 9.75))); float row_ = abs(l.y - 9.9 - 0.10 * sin(l.x * 9.0 + 2.0 * sin(l.x * 3.1)) - 0.07 * sin(l.x * 23.0)); float ln = smoothstep(0.07, 0.03, row_) * smoothstep(2.3, 2.0, abs(l.x + 1.7)) * smoothstep(0.25, 0.45, at.fine.r); s.tint = mix(s.tint, mix(vec3(0.62, 0.55, 0.40), vec3(0.16, 0.16, 0.20), 0.7 * ln) * (0.8 + 0.3 * at.cloud.g), in_); }';
  boxAt([15, 9.6, 24], 2.4, [X0 + 11, shelf + 0.8, z - 6], 7, '#8f4c3f', '#b98a5a', { surface: label });
  boxAt([15, 9, 22], 2, [X0 + 11.5, floorY + 5, z - 11], 4, '#a78358', '#8c6a44');
  put(block([13, 11, 20], 0.15, { parts: n(2) }), card('#6b5f78'), { at: [X0 + 28.5, floorY + 10.6, z - 10], turn: [0, -3, 0] });
  // A tin with eight sides, for tea or buttons.
  const eight = (r) => new THREE.Shape(Array.from({ length: 8 }, (_, i) => new THREE.Vector2(r * Math.cos((i + 0.5) * 0.7854), r * Math.sin((i + 0.5) * 0.7854))));
  const tin = kit.make('enamel', { colour: '#5f82a8', edges: false, rough: [1, 0.12], age: [0.3, 0.3, 0.7, 0], surface: 'float z_ = at.local.z; float line_ = smoothstep(0.03, 0.0, abs(abs(z_ - 2.6) - 1.25) - 0.09) + smoothstep(0.03, 0.0, abs(z_ - 6.0) - 0.10); s.tint = mix(s.tint, hex(0xd9cfae), 0.85 * min(line_, 1.0)); s.tint *= 0.85 + 0.25 * at.fine.g; float worn2 = smoothstep(0.80, 0.86, at.fine.r * 0.62 + at.cloud.b * 0.42 + 0.16 * smoothstep(0.5, 0.0, min(z_, min(abs(z_ - 5.2), abs(z_ - 7.0))))); s.tint = mix(s.tint, vec3(0.20, 0.13, 0.09), worn2); s.rough = mix(s.rough, 0.7, worn2);' });
  put(merge([[cut(eight(5.6), 5.6, 0.12), {}], [cut(eight(5.85), 1.8, 0.16), { at: [0, 0, 5.2] }], [cut(eight(5.0), 0.2, 0.06), { at: [0, 0, 6.95] }]]), tin, { at: [X0 + 27, shelf + 0.8, z - 12], turn: [-90, 10, 0], name: 'tin' });
  yield;

  // Dressing-up glasses, a toy, folded on the lid of the box: red plastic, too small and too round for anybody.
  const red = kit.make('newPlastic', { colour: '#c23f4a', through: 0.12, age: [0, 0.2, 0.4, 0.1] });
  const ring = (cx) => pipe(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [cx + 1.75 * Math.cos(a), 1.62 * Math.sin(a), 0]; }), 0.24, { sides: n(8), steps: n(32), closed: true, flat: 1.2 });
  const frame = [[ring(-2.1), {}], [ring(2.1), {}], [pipe([[-0.55, 0.45, 0], [0, 0.72, -0.05], [0.55, 0.45, 0]], 0.2, { sides: n(8), steps: 8 }), {}]];
  for (const k of [-1, 1]) frame.push([block([0.5, 0.7, 0.8], 0.14, { parts: n(2) }), { at: [k * 4.0, 0.4, 0.3] }], [pipe([[k * 3.95, 0.4, 0.75], [k * 1.4, 0.35 - 0.06 * k, 0.95 + 0.1 * k], [-k * 1.6, 0.25, 1.05 + 0.1 * k], [-k * 3.1, -0.7, 1.05 + 0.1 * k]], 0.17, { sides: n(8), steps: n(16), flat: 1.6 }), {}]);
  const toy = kit.group(one, [X0 + 9.4, shelf + 0.8 + 9.6 + 0.25 + 1.32, z - 13.5], 201);
  const lying = kit.group(toy);
  lying.rotation.x = Math.PI / 2 - 0.05;
  kit.put(merge(frame), red, { parent: lying, name: 'toy-glasses' });
  const tint = kit.make('newPlastic', { colour: '#5a3a58', coat: 0.8, coatRough: 0.06, age: [0, 0.35, 0.5, 0] });
  kit.put(merge([-2.1, 2.1].map((cx) => [sphere(4.6, 28, 8, 0, Math.PI * 2, 0, 0.38).rotateX(-Math.PI / 2).translate(cx, 0, 4.32), {}])), tint, { parent: lying, casts: false });
  // On top of it all.
  put(block([44, 20, 34], 0.3, { parts: n(2) }), card('#a78358'), { at: [x - 8, top + 10, Z0 + 26], turn: [0, 6, 0], still: { shape: new THREE.BoxGeometry(44, 20, 34) } });
  yield;
}
