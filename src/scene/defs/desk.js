import * as THREE from 'three';
import { PALETTE } from '../../palette.js';
import { pixelTexture } from '../../util/pixelTexture.js';
import { box, group, panel, place, speckle } from '../parts.js';
import { books, cactus, corkboard, curtains, ceilingBulb, desklamp, door, pencilMug, radio as deskRadio, shelf } from './deskProps.js';

/** Toma's desk top: a table against the back wall between two side walls that open toward the player. */

/** The room, cm. Scenery stands behind `bounds`, on the strip between it and the back wall. */
const ROOM = {
  backZ: -43,
  /** Half the width of the back wall, and the angle the side walls open by (a stage's raked wings). */
  backX: 43.5,
  splay: 7,
  sideLength: 130,
  floorY: -72,
  topY: 110,
  tableFront: 21,
};

/** The faint light from everywhere: a cool sky over a dim floor. */
const AMBIENT_LIGHT = 0.4;
/** The bare bulb that hangs from the ceiling over the front of the table: 3000 K, 30 W, about 350 lumens. */
const BULB = [6, 88, 20];
const BULB_COLOR = '#ffb16e';
/** Its light in three's units at 1 cm; it falls with the square of the distance. */
const BULB_LIGHT = 13000;
/** The lamp's light, in three's units at 1 cm. */
const LAMP_LIGHT = 20;
/** Gone this far from the lamp, cm: nothing casts shadows, so its light would reach the floor through the table. */
const LAMP_REACH = 62;

/** The whole table top as one picture, 1 texel = 1 cm: planks, wear, and shade where the set stands on it. */
function tableTexture(width, depth) {
  const x0 = width / 2;
  return pixelTexture({
    size: [width, depth],
    seed: 21,
    draw(put, rng) {
      const tones = ['#96704a', '#9d774f', '#8d6743', '#a27c53', '#936c46'];
      const plank = 13;
      for (let y = 0, i = 0; y < depth; y += plank, i++) {
        put(0, y, tones[i % tones.length], width, plank);
        for (let k = 0; k < 13; k++) put(rng() * width, y + 2 + rng() * (plank - 3), rng() < 0.6 ? '#80603f' : '#ab875c', 6 + Math.floor(rng() * 16), 1);
        put(0, y, PALETTE.woodDark, width, 1);
        const joint = Math.floor(rng() * width);
        put(joint, y, PALETTE.woodDark, 1, plank);
      }
      // A ring left by a mug, and a worn lighter patch where the arms lie.
      const ring = [x0 + 17, 25];
      for (let a = 0; a < 40; a++) {
        const t = (a / 40) * Math.PI * 2;
        if (a < 31) put(ring[0] + Math.cos(t) * 4, ring[1] + Math.sin(t) * 4, '#744a31');
      }
      // Shade along the back wall and under what stands on the strip.
      put(0, 0, '#3d2723', width, 2);
      put(0, 2, '#5a3b2c', width, 2);
      for (const [x, y, w, h] of [[-42, 5, 13, 8], [-26, 4, 17, 9], [11, 5, 19, 7], [30, 5, 10, 8]]) put(x0 + x, y, '#5a3b2c', w, h);
    },
  });
}

/** Faded stripes with a small lozenge. */
const wallpaper = (base, stripe, mark, seed) =>
  pixelTexture({
    size: [12, 12],
    seed,
    draw(put) {
      put(0, 0, base, 12, 12);
      put(0, 0, stripe, 5, 12);
      put(8, 5, mark, 1, 3);
      put(7, 6, mark, 3, 1);
    },
  });

function sideWall(side, paper, skirting) {
  const { backX, backZ, splay, sideLength, floorY, topY } = ROOM;
  const height = topY - floorY;
  const wall = group(
    side < 0 ? 'left-wall' : 'right-wall',
    panel([sideLength, height], paper, { at: [(side * sideLength) / 2, floorY + height / 2, 0], cm: 1.5 }),
    box([sideLength, 9, 1.5], skirting, { at: [(side * sideLength) / 2, floorY + 4.5, 0.75] }),
  );
  // Its frame: x = side × distance from the back corner, y up, z into the room.
  return place(wall, [side * backX, 0, backZ], [0, -side * (90 - splay), 0]);
}

function build({ game }) {
  const { backX, backZ, floorY, topY, tableFront } = ROOM;
  const set = group('desk');

  // The table runs on behind the side walls, which cut it.
  const width = 120;
  const depth = tableFront - backZ;
  const top = tableTexture(width, depth);
  const edge = speckle('#7d5237', [[PALETTE.woodDark, 10, 8, 1]], { size: [32, 4], seed: 4 });
  const table = box([width, 4, depth], '#ffffff', { at: [0, -2, backZ + depth / 2] });
  table.material.dispose();
  const [topMaterial, edgeMaterial] = [panel([1, 1], top), panel([1, 1], edge)].map((p) => (p.geometry.dispose(), p.material));
  table.material = [edgeMaterial, edgeMaterial, topMaterial, edgeMaterial, edgeMaterial, edgeMaterial];

  const height = topY - floorY;
  const back = panel([backX * 2, height], wallpaper('#8f8cb0', '#7b779d', '#b3abc9', 1), { at: [0, floorY + height / 2, backZ], cm: 1.5 });
  const floor = panel([260, 260], speckle('#4a4254', [['#3b3446', 40, 5, 1], ['#575063', 20, 3, 1]], { size: [32, 32], seed: 8 }), {
    at: [0, floorY, 40],
    turn: [-90, 0, 0],
    cm: 2.5,
  });

  const left = sideWall(-1, wallpaper('#7f7ab0', '#6d689b', '#9f99c6', 2), '#3f3a55');
  left.add(shelf(-1));
  const right = sideWall(1, wallpaper('#a98599', '#947185', '#c6a6b6', 3), '#4a4159');
  right.add(corkboard(), door(floorY));

  // Dark trim where the walls meet: the three faces read apart.
  for (const side of [-1, 1]) set.add(box([2.6, height, 2.6], '#4a3f58', { at: [side * (backX - 0.4), floorY + height / 2, backZ + 0.4] }));

  const lamp = desklamp(backZ, desk.handLight.lamp);
  const radio = deskRadio(backZ);
  set.add(
    table, back, floor, left, right,
    curtains(backZ), lamp.group, ceilingBulb(BULB, topY), books(backZ), pencilMug(backZ), radio.group, cactus(backZ),
  );

  // Light: what little the room gives back, the bulb on the ceiling, and the lamp's pool on the table.
  const ambient = new THREE.HemisphereLight('#aeb8ee', '#7d5c4c', AMBIENT_LIGHT);
  const bulb = new THREE.PointLight(BULB_COLOR, BULB_LIGHT, 0, 2);
  bulb.position.fromArray(BULB);
  const { position, target, angle, penumbra, tint } = desk.handLight.lamp;
  const pool = new THREE.SpotLight(tint, 0, LAMP_REACH, THREE.MathUtils.degToRad(angle), penumbra, 0.5);
  pool.position.fromArray(position);
  pool.target.position.fromArray(target);
  set.add(ambient, bulb, pool, pool.target);
  return {
    group: set,
    radio,
    lamp: {
      ...lamp,
      /** Everything the lamp does, lit or dark. */
      shine(on) {
        lamp.shine(on);
        pool.intensity = on ? LAMP_LIGHT : 0;
        game.handLook.setLight({ lamp: { strength: on ? 1 : 0 } });
      },
    },
  };
}

export const desk = {
  id: 'desk',
  camera: {
    position: [0, 36, 44],
    /** High enough for the head of the lamp to show under the bar. */
    target: [0, 4, -4],
    fov: 52,
    /** The least that shows on each side of the middle, as a slope: a narrow screen widens the fov for it. */
    minHalfWidth: 0.42,
  },
  /** Beyond the set: the dark side of the room. */
  background: '#17131f',
  handLight: {
    direction: [0.06, 0.9, 0.42], tint: '#ffb16e', ambient: 0.45, room: 0.66,
    /** The desk lamp: `position` is the middle of its shade's opening, over the table. */
    lamp: { position: [-10, 24, -6], target: [1, 0, 0], angle: 48, penumbra: 0.6, tint: '#ffd9a2' },
  },
  /** Where things may be put, whole: whole squares of `surface`, 6 cm or more from the scenery. */
  bounds: { minX: -38, maxX: 38, minZ: -24.8, maxZ: 17 },
  /**
   * The invisible grid of the table top (ARCHITECTURE §8.1): the corner at the back left, the squares, and what stands
   * there for good: `at` [x, z], `half` its half sizes.
   */
  surface: {
    cell: 3.8,
    x: -38,
    z: -43.8,
    cols: 20,
    rows: 16,
    props: [
      { id: 'lamp', at: [-36, -36], half: [4.8, 4.8] },
      { id: 'books', at: [-17.5, -35.5], half: [7.9, 4.6] },
      { id: 'pencils', at: [-4.5, -38], half: [2.8, 2.8] },
      { id: 'radio', at: [20.5, -36], half: [8.8, 4] },
      { id: 'cactus', at: [36, -36], half: [4.4, 4.4] },
    ],
  },
  /** Each on whole squares, and no two share one, on both layouts. */
  spawns: {
    gotchii: [0, 0, -2],
    sponge: [-32.3, 0, 1.8],
    basin: [-28.5, 0, -15.3],
    towel: [-13.3, 0, 11.3],
    brush: [13.3, 0, 13.2],
    spoon: [30.4, 0, 3.7],
    bowl: [30.4, 0, -13.4],
  },
  /** Where the right hand lies when nobody drives it; x is mirrored for the left. */
  rest: [22, 3, 16],
  /** On an upright screen (width / height below `aspect`) everything stands closer to the middle. */
  narrow: {
    aspect: 0.9,
    spawns: {
      gotchii: [0, 0, -5.8],
      sponge: [-13.3, 0, 1.8],
      basin: [-17.1, 0, -15.3],
      towel: [-9.5, 0, 11.3],
      brush: [9.5, 0, 13.2],
      spoon: [15.2, 0, -0.1],
      bowl: [15.2, 0, -17.2],
    },
    rest: [10, 3, 22],
  },
  looks: { front: { yaw: 0, pitch: 0 }, left: { yaw: 55, pitch: 16 }, right: { yaw: -55, pitch: 16 } },
  build,
};
