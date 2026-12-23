import * as THREE from 'three';
import { group, mesh, shape } from './builders.js';
import { holdBy } from './defs.js';
import { clamp, lerp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/**
 * The objects of the bed (docs/SCENES.md part 4): their definitions, in the format of defs.js, and their bodies, as in builders.js.
 * Their home is the place `bed`; until the room has it, the player tries them on the desk (ARCHITECTURE §9.5, §9.6).
 *
 * On top of the format:
 *   desk         { x, z }: about where it goes when it is tried on the desk, cm
 *   fits.hands   only when it is held in so many hands
 */

const WOOL = '#4e8079';
const WOOL_DARK = '#34595a';
const WOOL_LIGHT = '#76a497';
const LINE = '#dcc58a';

/** Checks with a thin light line: `cm` covered by one repeat of 16 texels. */
const plaid = () =>
  pixelTexture({
    size: [16, 16],
    seed: 81,
    draw(put, rng) {
      put(0, 0, WOOL, 16, 16);
      put(0, 0, WOOL_DARK, 7, 7);
      put(7, 7, WOOL_LIGHT, 9, 9);
      put(11, 0, LINE, 1, 16);
      put(0, 11, LINE, 16, 1);
      for (let i = 0; i < 14; i++) put(rng() * 16, rng() * 16, i % 2 ? WOOL_DARK : WOOL, 1, 1);
    },
  });

/** Texture coordinates of a sheet, or of a box, by its own cm before it is bent. */
function byCm(geometry, cm = 11) {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [nx, ny] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i))];
    uv.setXY(i, (nx > 0.7 ? z : x) / cm, (ny > 0.7 ? z : y) / cm);
  }
  return geometry;
}

/** A sheet laid over a ball of radius `r` whose top is at the origin: past its side it hangs straight down, to `low` at most. */
function overBall(r, low, folds) {
  return (v, rng) => {
    const flat = Math.hypot(v.x, v.z);
    const [cx, cz] = flat ? [v.x / flat, v.z / flat] : [0, 0];
    const round = r * (Math.PI / 2);
    const angle = Math.min(flat, round) / r;
    const hang = Math.max(0, flat - round);
    const out = (r + v.y) * Math.sin(angle) * (1 + folds * Math.sin(Math.atan2(cz, cx) * 7) * angle * angle);
    v.set(cx * out, Math.max(low, (r + v.y) * Math.cos(angle) - r - hang + (rng() - 0.5) * 0.2), cz * out);
  };
}

/** Over all of him, from the floor (y = 0) to a little over his head: { r, y } from the top down, and how deep the folds are there. */
const COVER = [[0, 13.7, 0], [2.6, 13.4, 0], [4.8, 12.4, 0], [6.6, 10.7, 0.05], [7.7, 8.6, 0.12], [8.05, 6.2, 0.2], [8, 3.8, 0.45], [7.9, 1.8, 0.8], [8.1, 0.1, 1.1]];
const COVER_SIDES = 28;

function coverGeometry() {
  const geometry = new THREE.LatheGeometry(COVER.map(([r, y]) => new THREE.Vector2(r, y)), COVER_SIDES);
  const { position, uv } = geometry.attributes;
  let down = 0;
  const along = COVER.map(([r, y], i) => (down += i ? Math.hypot(r - COVER[i - 1][0], y - COVER[i - 1][1]) : 0));
  for (let i = 0; i < position.count; i++) {
    const ring = i % COVER.length;
    const side = Math.floor(i / COVER.length);
    const a = (side / COVER_SIDES) * Math.PI * 2;
    const [r, y, depth] = COVER[ring];
    // Folds go in from the round, never out of it.
    const inward = depth * (0.5 + 0.5 * Math.sin(a * 7 + 0.8 * Math.sin(a * 3)));
    position.setXYZ(i, Math.sin(a) * (r - inward), y + (ring === COVER.length - 1 ? 0.35 * Math.sin(a * 5) ** 2 : 0), Math.cos(a) * (r - inward));
    // The checks as on a sheet laid over him.
    uv.setXY(i, (Math.sin(a) * along[ring]) / 11, (Math.cos(a) * along[ring]) / 11);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildBlanket() {
  const wool = worldMaterial({ map: plaid() });
  wool.side = THREE.DoubleSide;
  const uneven = (v, rng) => v.add(new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.5, rng() - 0.5).multiplyScalar(0.7));
  const layer = (size, seed, at) => mesh(shape(byCm(new THREE.BoxGeometry(...size, 4, 1, 3)), uneven, seed), wool, at);

  // On the table: a fat pile, folded in three.
  const folded = group(layer([10.8, 1.9, 7.2], 1, [0, -1.75, 0]), layer([10.4, 1.8, 6.9], 2, [0.2, 0, 0.1]), layer([10.6, 1.7, 7], 3, [-0.1, 1.65, -0.1]));

  // In one hand: a big bunch, with the ends hanging.
  const bunch = mesh(shape(byCm(new THREE.IcosahedronGeometry(4.6, 1)), (v, rng) => v.multiplyScalar(0.82 + rng() * 0.36), 5), wool);
  const tail = (width, length, seed, at) =>
    mesh(shape(byCm(new THREE.BoxGeometry(width, length, 1.5, 3, 4, 1)), (v, rng) => {
      const t = 0.5 - v.y / length;
      v.x *= 0.7 + 0.6 * t;
      v.z += Math.sin(t * 5 + v.x) * 0.9 + (rng() - 0.5) * 0.4;
    }, seed), wool, at);
  const bunched = group(bunch, tail(7.5, 10, 6, [-1, -5.4, 0.8]), tail(5.5, 7.5, 7, [2.6, -4.4, -1.4]));

  // In two hands: spread from one to the other (x is a fraction of the gap), ready to be laid over something: it sags, the front lower.
  const sheet = mesh(shape(byCm(new THREE.BoxGeometry(18, 0.8, 15, 8, 1, 6)), (v) => {
    v.x /= 18;
    const middle = 1 - 4 * v.x * v.x;
    const along = v.z / 7.5;
    v.y += -1.9 * middle - 2.4 * along * along + Math.sin(v.x * 14 + v.z) * 0.35;
    v.z *= 0.8 + 0.2 * middle;
  }, 8), wool);
  const spread = group(sheet);

  // Over his head and back like a cape, his face free; and over all of him.
  const cape = mesh(shape(byCm(new THREE.BoxGeometry(25, 0.8, 19, 14, 1, 11).translate(0, 0, -4)), overBall(8, -11.6, 0.035), 9), wool);
  const cover = mesh(coverGeometry(), wool);

  const body = group(folded, bunched, spread, cape, cover);
  body.userData.show = ({ hold, lies, width, swell }) => {
    folded.visible = !hold && !lies;
    bunched.visible = hold === 'one';
    spread.visible = hold === 'two';
    cape.visible = !hold && lies === 'gotchii.top';
    cover.visible = !hold && lies === 'gotchii.cover';
    sheet.scale.x = Math.max(6, width);
    // It breathes with him.
    if (cover.visible && swell) cover.scale.set(clamp(swell.x, 0.92, 1.12), lerp(1, swell.y, 0.9), clamp(swell.z, 0.92, 1.12));
  };
  return body;
}

export const BED_DEFS = [
  {
    id: 'blanket',
    nameKey: 'object.blanket',
    category: 'comfort',
    home: 'bed',
    desk: { x: 0, z: 10 },
    grab: {
      hands: 'either',
      pose: { one: 'grip', two: 'cup' },
      hold: { one: holdBy({ at: [-4.6, 3, -4.4], x: [1, 0, 0], up: [0, 0, 1] }) },
      width: 18,
      depthBias: 0.6,
    },
    pickRadius: 5.6,
    rest: 2.75,
    footprint: { half: [5.7, 3.8] },
    level: true,
    build: buildBlanket,
    tip: null,
    tipRadius: 0,
    needs: null,
    takes: null,
    gives: null,
    use: null,
    /** Whisked off him, it startles him. */
    startles: true,
    fits: [
      // One hand throws it around him; two hands, or one when he is inside-out and has no face to leave free, cover him.
      { slot: 'gotchii.top', hands: 1, where: ['side'], at: [0, 1, 0], pick: { at: [0, -1.5, -1], radius: 5 } },
      { slot: 'gotchii.cover', where: ['side'], at: [0, 0, 0], pick: { at: [0, 9.6, -0.5], radius: 5 } },
    ],
  },
];
