import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';

/**
 * The bodies of the six objects: chunky low-poly parts with low-colour pixel textures. At the
 * largest density a pixel is about 0.7 cm, so nothing is thinner than about 1.5 cm. Each builder returns a Group centred on
 * the object's origin; `userData.show(view)`, when there is one, draws the object's state:
 * view = { flags, charge (0..1), hold (null | 'one' | 'two'), lies (null | the slot it is in), width, time,
 * swell (what it lies over, as it is stretched now: { x, y, z } around 1) }.
 */

const SPONGE_DARK = '#c08f2c';
const SPONGE_WET = '#ab9a7c';
const SCRUB = '#4d8a57';
const SCRUB_DARK = '#35683f';
const RIM = '#3c62a0';
const WATER_LIGHT = '#a5d9e2';
const GLAZE = '#4d74a8';
const GLAZE_DARK = '#35517f';
const FOOD_LIGHT = '#e2c266';
const FOOD_DARK = '#8f6a2a';
const HANDLE = '#7d559c';
const HANDLE_DARK = '#5b3b78';
const BRISTLE = '#f0e3c0';
const BRISTLE_DARK = '#a08a68';
const STRIPE = '#b0564c';
const METAL_LIGHT = '#d5dbe0';
const METAL_DARK = '#6f7885';

export const mesh = (geometry, material, [x, y, z] = [0, 0, 0]) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
};

export const group = (...parts) => new THREE.Group().add(...parts);

/** One colour with random texels of others: `spots` = [[colour, count, size], …]. */
export const speckled = (size, seed, base, spots) =>
  pixelTexture({
    size,
    seed,
    draw(put, rng) {
      put(0, 0, base, ...size);
      for (const [color, count, w = 1] of spots) for (let i = 0; i < count; i++) put(rng() * size[0], rng() * size[1], color, w, 1);
    },
  });

/** Moves every vertex by `move(v, rng)`; vertices at the same place move together. */
export function shape(geometry, move, seed = 1) {
  const rng = mulberry32(seed);
  const { position } = geometry.attributes;
  const moved = new Map();
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const key = v.toArray().map((n) => n.toFixed(3)).join();
    if (!moved.has(key)) {
      move(v, rng);
      moved.set(key, v.clone());
    }
    position.setXYZ(i, ...moved.get(key).toArray());
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A turned open vessel: outside from the foot to the rim, then down inside to its floor. */
function vessel(profile, material) {
  material.side = THREE.DoubleSide;
  return mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12), material);
}

const rim = (radius, y, tube, color) => {
  const ring = mesh(new THREE.TorusGeometry(radius, tube, 4, 12), worldMaterial({ color }), [0, y, 0]);
  ring.rotation.x = Math.PI / 2;
  return ring;
};

export function buildSponge() {
  const foam = worldMaterial({ map: speckled([9, 7], 11, PALETTE.sponge, [[SPONGE_DARK, 11], ['#f7e08a', 6]]) });
  const pad = worldMaterial({ map: speckled([9, 7], 12, SCRUB, [[SCRUB_DARK, 14]]) });
  const round = (v, rng) => {
    // Cut the corners and leave it a little uneven.
    if (Math.abs(v.x) > 4 && Math.abs(v.z) > 2.5) v.multiply(new THREE.Vector3(0.9, 1, 0.84));
    v.x += (rng() - 0.5) * 0.4;
    v.z += (rng() - 0.5) * 0.4;
  };
  const top = mesh(shape(new THREE.BoxGeometry(9, 3, 6.2, 3, 1, 3), round, 4), foam, [0, 0.7, 0]);
  const bottom = mesh(shape(new THREE.BoxGeometry(9, 1.4, 6.2, 3, 1, 3), round, 4), pad, [0, -1.5, 0]);
  const body = group(top, bottom);
  const dry = new THREE.Color('#ffffff');
  const soaked = new THREE.Color(SPONGE_WET);
  const padSoaked = new THREE.Color('#8a94a0');
  body.userData.show = ({ flags, charge }) => {
    const wet = flags.wet ? 0.55 + 0.45 * charge : 0;
    foam.color.lerpColors(dry, soaked, wet);
    pad.color.lerpColors(dry, padSoaked, wet);
    // Heavy with water it slumps a little.
    body.scale.set(1 + 0.05 * wet, 1 - 0.1 * wet, 1 + 0.05 * wet);
  };
  return body;
}

export function buildBasin() {
  const enamel = worldMaterial({ map: speckled([24, 6], 21, PALETTE.enamel, [['#c3cbd2', 12, 2], [RIM, 3]]) });
  const tub = vessel([[0, -3.5], [6.6, -3.5], [9, 3], [8.2, 3], [6.2, -2.4], [0, -2.4]], enamel);
  const ripples = speckled([10, 10], 22, PALETTE.water, [[WATER_LIGHT, 9, 3], ['#4787a8', 10, 2]]);
  const water = mesh(new THREE.CircleGeometry(7.8, 12), worldMaterial({ map: ripples, emissive: '#10242c' }), [0, 1.8, 0]);
  water.rotation.x = -Math.PI / 2;
  const body = group(tub, rim(8.7, 3.1, 0.75, RIM), water);
  body.userData.show = ({ time }) => {
    // The water moves by whole texels, twice a second.
    const step = Math.floor(time * 2);
    ripples.offset.set((step % 10) / 10, (Math.floor(step / 3) % 10) / 10);
  };
  return body;
}

export function buildTowel() {
  const weave = pixelTexture({
    size: [16, 12],
    seed: 31,
    draw(put, rng) {
      put(0, 0, PALETTE.cloth, 16, 12);
      for (let i = 0; i < 22; i++) put(rng() * 16, rng() * 12, '#f1e3bd');
      for (let i = 0; i < 8; i++) put(rng() * 16, rng() * 12, PALETTE.clothDark);
      for (const x of [3, 12]) put(x, 0, STRIPE, 1, 12);
    },
  });
  const cloth = worldMaterial({ map: weave });
  cloth.side = THREE.DoubleSide;
  const uneven = (v, rng) => v.add(new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.4, rng() - 0.5).multiplyScalar(0.6));

  // On the table: folded in three.
  const folded = group(
    mesh(shape(new THREE.BoxGeometry(11, 1.2, 8.6, 3, 1, 2), uneven, 1), cloth, [0, -1.2, 0]),
    mesh(shape(new THREE.BoxGeometry(10.6, 1.2, 8.2, 3, 1, 2), uneven, 2), cloth, [0.2, 0, -0.1]),
    mesh(shape(new THREE.BoxGeometry(10.8, 1.2, 8, 3, 1, 2), uneven, 3), cloth, [-0.1, 1.2, 0.1]),
  );

  // In one hand: bunched, with the ends hanging.
  const bunch = mesh(shape(new THREE.IcosahedronGeometry(3.6, 1), (v, rng) => v.multiplyScalar(0.85 + rng() * 0.35), 5), cloth);
  const tail = (width, length, seed, at) =>
    mesh(
      shape(
        new THREE.BoxGeometry(width, length, 1.2, 2, 4, 1),
        (v, rng) => {
          const t = 0.5 - v.y / length;
          v.x *= 0.7 + 0.5 * t;
          v.z += Math.sin(t * 5 + v.x) * 0.7 + (rng() - 0.5) * 0.3;
        },
        seed,
      ),
      cloth,
      at,
    );
  const bunched = group(bunch, tail(5.6, 9, 6, [-1, -5, 0.6]), tail(4.4, 6.5, 7, [2, -4, -1]));

  // In two hands: stretched from one to the other (x is a fraction of the gap), sagging in the middle.
  const sheet = mesh(
    shape(
      new THREE.BoxGeometry(1, 8, 1.4, 8, 3, 1),
      (v) => {
        const middle = 1 - 4 * v.x * v.x;
        v.y = v.y * (0.65 + 0.35 * middle) - 1.4 * middle;
        v.z += Math.sin(v.x * 12) * 0.5;
      },
      8,
    ),
    cloth,
  );
  const stretched = group(sheet);

  // Over an edge that is level with the origin, the outside toward +z: one end in, a longer one out, along the curve of the rim.
  const over = mesh(
    shape(new THREE.BoxGeometry(9.5, 0.6, 12.4, 5, 1, 14), (v, rng) => {
      const arc = 0.85 + v.y + 0.3;
      const s = v.z + 2.2;
      const turn = Math.min(Math.abs(s) / 0.95, Math.PI / 2);
      const down = Math.max(0, Math.abs(s) - 0.95 * (Math.PI / 2));
      v.y = -0.75 + arc * Math.cos(turn) - down;
      // The wall of a tub leans in: the outer end lies against it, the inner one follows it to the water.
      v.z = Math.sign(s) * arc * Math.sin(turn) - 0.34 * down - (v.x * v.x) / 17;
      v.x = v.x * (1 - 0.02 * down) + (rng() - 0.5) * 0.3 * Math.min(1, down);
    }, 9),
    cloth,
  );
  // Over something round, its top at the origin.
  const draped = mesh(
    shape(new THREE.BoxGeometry(19, 0.8, 15, 10, 1, 8), (v, rng) => {
      const flat = Math.hypot(v.x, v.z);
      const [cx, cz] = flat ? [v.x / flat, v.z / flat] : [0, 0];
      const angle = flat / 8.4;
      const folds = 1 + 0.07 * Math.sin(Math.atan2(cz, cx) * 6) * angle * angle;
      const out = (8.4 + v.y) * folds;
      v.set(cx * out * Math.sin(angle), out * Math.cos(angle) - 8 + (rng() - 0.5) * 0.2, cz * out * Math.sin(angle));
    }, 10),
    cloth,
  );

  const body = group(folded, bunched, stretched, over, draped);
  body.userData.show = ({ hold, lies, width }) => {
    over.visible = !hold && lies === 'basin.edge';
    draped.visible = !hold && lies === 'gotchii.top';
    folded.visible = !hold && !lies;
    bunched.visible = hold === 'one';
    stretched.visible = hold === 'two';
    sheet.scale.x = Math.max(6, width);
  };
  return body;
}

/** Lies on its back, the bristles up: that is what makes it a brush at this resolution. */
export function buildBrush() {
  const wood = worldMaterial({ map: speckled([12, 4], 41, HANDLE, [[HANDLE_DARK, 4, 3], ['#9d74bb', 3, 2]]) });
  const bristles = worldMaterial({
    map: pixelTexture({
      size: [10, 4],
      draw(put) {
        put(0, 0, BRISTLE, 10, 4);
        for (let x = 0; x < 10; x += 2) put(x, 0, BRISTLE_DARK, 1, 4);
      },
    }),
  });
  const head = mesh(new THREE.CylinderGeometry(1, 0.9, 1.8, 10), wood, [-4, -1.1, 0]);
  head.scale.set(4.4, 1, 3.3);
  const tufts = [-1.5, 0, 1.5].map((z) => mesh(new THREE.BoxGeometry(z ? 4.6 : 6.4, 2.4, 0.9), bristles, [-4, 0.9, z]));
  const handle = mesh(
    shape(new THREE.BoxGeometry(8.6, 1.7, 2.2, 3, 1, 1), (v) => {
      v.z *= v.x > 0 ? 1.15 : 0.8; // a neck, then a fatter end
    }),
    wood,
    [3.8, -1.1, 0],
  );
  return group(head, ...tufts, handle);
}

export function buildSpoon() {
  const metal = worldMaterial({ map: speckled([10, 3], 51, PALETTE.metal, [[METAL_LIGHT, 5, 3], [METAL_DARK, 3, 2]]) });
  const handle = mesh(new THREE.BoxGeometry(10, 1.1, 1.6), metal, [2.6, 0.1, 0]);
  const cup = mesh(new THREE.CylinderGeometry(1, 0.6, 1.8, 10), metal, [-4.8, 0, 0]);
  cup.scale.set(3.1, 1, 2.6);
  const hollow = mesh(new THREE.CylinderGeometry(1, 1, 0.2, 10), worldMaterial({ color: METAL_DARK }), [-4.8, 0.9, 0]);
  hollow.scale.set(2.3, 1, 1.8);
  const mush = mesh(lump(61), mushMaterial(), [-4.8, 1.2, 0]);
  mush.scale.set(2.5, 1.6, 2.1);
  const body = group(handle, cup, hollow, mush);
  body.userData.show = ({ flags }) => {
    mush.visible = !!flags.loaded;
  };
  return body;
}

const mushMaterial = () =>
  worldMaterial({ map: speckled([8, 8], 62, PALETTE.food, [[FOOD_DARK, 9], [FOOD_LIGHT, 9]]), emissive: '#1c1404' });

const lump = (seed) => shape(new THREE.IcosahedronGeometry(1, 1), (v, rng) => v.multiplyScalar(0.85 + rng() * 0.3), seed);

export function buildBowl() {
  const glaze = worldMaterial({
    map: pixelTexture({
      size: [16, 8],
      seed: 71,
      draw(put, rng) {
        put(0, 0, GLAZE, 16, 8);
        for (let i = 0; i < 14; i++) put(rng() * 16, rng() * 8, GLAZE_DARK, 2, 1);
      },
    }),
  });
  const pot = vessel([[0, -2.6], [3.4, -2.6], [5.2, -0.6], [6, 2.4], [5.2, 2.4], [4.4, 0], [0, 0]], glaze);
  const mush = mesh(shape(new THREE.CylinderGeometry(5.3, 5, 1.2, 10, 1), (v, rng) => {
    if (v.y > 0) v.y += (rng() - 0.5) * 0.6;
  }, 63), mushMaterial(), [0, 1, 0]);
  const heap = mesh(lump(64), mushMaterial(), [-0.8, 1.5, -0.6]);
  heap.scale.set(3, 1.5, 2.6);
  return group(pot, rim(5.6, 2.5, 0.65, PALETTE.enamel), mush, heap);
}

/** Texture coordinates of a sheet, or of a box, by its own cm before it is bent. */
export function byCm(geometry, cm = 11) {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [nx, ny] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i))];
    uv.setXY(i, (nx > 0.7 ? z : x) / cm, (ny > 0.7 ? z : y) / cm);
  }
  return geometry;
}
