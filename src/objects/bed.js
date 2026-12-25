import * as THREE from 'three';
import { byCm, group, mesh, shape } from './builders.js';
import { holdBy } from './defs.js';
import { BOTTLE } from './bottle.js';
import { FLASHLIGHT, darkness } from './flashlight.js';
import { MUSICBOX } from './musicbox.js';
import { PILLOW } from './pillow.js';
import { RABBIT } from './rabbit.js';
import { createFigures, takesShadow } from './figures.js';
import { fortGeometry } from './fort.js';
import { buildTuck, createTuck } from './tuck.js';
import { createTent, screenGeometry } from './tent.js';
import { clamp, lerp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/**
 * The objects of the bed (docs/SCENES.md part 4): their definitions, in the format of defs.js, and their bodies, as in builders.js.
 * Their home is the place `bed` (ARCHITECTURE §9.7, §10.3).
 *
 * On top of the format:
 *   desk         { x, z }: about where it goes when its place names no spot for it, cm
 *   fits.hands   only when it is held in so many hands
 *   fits.through   the pointer may also be on what lies over the host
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
/** The same in a nest: gathered in under him, inside the rolled rim. */
const NEST = [...COVER.slice(0, 6), [7.4, 4.2, 0.3], [6.4, 2, 0.4], [5.9, 0.3, 0.4]];
const COVER_SIDES = 28;

function coverGeometry(rings) {
  const geometry = new THREE.LatheGeometry(rings.map(([r, y]) => new THREE.Vector2(r, y)), COVER_SIDES);
  const { position, uv } = geometry.attributes;
  let down = 0;
  const along = rings.map(([r, y], i) => (down += i ? Math.hypot(r - rings[i - 1][0], y - rings[i - 1][1]) : 0));
  for (let i = 0; i < position.count; i++) {
    const ring = i % rings.length;
    const side = Math.floor(i / rings.length);
    const a = (side / COVER_SIDES) * Math.PI * 2;
    const [r, y, depth] = rings[ring];
    // Folds go in from the round, never out of it.
    const inward = depth * (0.5 + 0.5 * Math.sin(a * 7 + 0.8 * Math.sin(a * 3)));
    position.setXYZ(i, Math.sin(a) * (r - inward), y + (ring === rings.length - 1 ? 0.35 * Math.sin(a * 5) ** 2 : 0), Math.cos(a) * (r - inward));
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
  const tuck = buildTuck(wool);
  const screen = wool.clone();
  screen.vertexColors = true;
  const cover = mesh(screenGeometry(coverGeometry(COVER)), screen);
  const nested = mesh(screenGeometry(coverGeometry(NEST)), screen);
  const tents = [createTent(cover), createTent(nested)];
  /** Over him and the pillow that stands against him: one for each way it can stand there, made when first needed. */
  const forts = new Map();
  function fortOf(wall) {
    const key = [wall.x, wall.z].map((v) => v.toFixed(1)).join();
    if (!forts.has(key)) {
      const over = mesh(screenGeometry(fortGeometry(COVER, wall)), screen);
      over.visible = false;
      body.add(over);
      forts.set(key, { over, tent: createTent(over) });
    }
    return forts.get(key);
  }

  // On the pillow its ends are rolled up around him: a nest.
  const rim = mesh(shape(byCm(new THREE.TorusGeometry(6.6, 1.5, 6, 22).rotateX(Math.PI / 2)), (v, rng) => {
    const a = Math.atan2(v.z, v.x);
    v.y = v.y * (1 + 0.25 * Math.sin(a * 5)) + 0.5 + 0.35 * Math.sin(a * 3) + (rng() - 0.5) * 0.3;
  }, 10), wool);

  // Something under it, at its corner to the player's right.
  const lump = mesh(shape(byCm(new THREE.IcosahedronGeometry(1, 2).scale(3.5, 2.9, 3.5)), (v, rng) => v.multiplyScalar(0.94 + rng() * 0.1), 13), wool, [4.3, 1.6, 4.3]);

  const body = group(folded, bunched, spread, cape, ...tuck.parts, cover, nested, rim, lump);
  body.userData.shadow = takesShadow(screen);
  body.userData.show = ({ hold, lies, width, swell, larger, nest, fort, tucked, bulge, light }) => {
    folded.visible = !hold && !lies;
    bunched.visible = hold === 'one';
    spread.visible = hold === 'two';
    cape.visible = !hold && lies === 'gotchii.top';
    tuck.show(cape.visible ? tucked : null);
    const covers = !hold && lies === 'gotchii.cover';
    const pulled = covers && fort ? fortOf(fort) : null;
    for (const { over } of forts.values()) over.visible = over === pulled?.over;
    cover.visible = covers && !nest && !pulled;
    nested.visible = rim.visible = covers && !!nest;
    sheet.scale.x = Math.max(6, width);
    lump.visible = covers && !!bulge;
    if (covers) (pulled?.tent ?? tents[nest ? 1 : 0])(light);
    // It breathes with him; pulled tight over the pillow, hardly.
    if (pulled && swell) pulled.over.scale.setScalar(lerp(1, clamp(swell.y, 0.92, 1.12), 0.15));
    if (covers && swell) for (const part of [cover, nested]) part.scale.set(clamp(swell.x, 0.92, 1.12), lerp(1, swell.y, 0.9), clamp(swell.z, 0.92, 1.12));
    // Another shape than the round one: cut to its measure.
    for (const part of [cape, ...tuck.parts]) larger ? part.scale.copy(larger) : part.scale.setScalar(1);
    if (covers && swell && larger) for (const part of [cover, nested, ...(pulled ? [pulled.over] : [])]) part.scale.multiply(larger);
  };
  return body;
}

function behaveBlanket(game, it) {
  const figures = createFigures(game, it);
  const tuck = createTuck(game, it);
  return {
    idle(dt) {
      figures.update();
      tuck.update(dt);
    },
    held: () => tuck.gone(),
    lay(own) {
      figures.lay(own);
      tuck.lay(own);
    },
    gone() {
      figures.gone();
      tuck.gone();
    },
    save: () => ({ ...figures.save(), ...tuck.save() }),
    thing: { patted: tuck.patted, tucks: tuck.tucks, ends: tuck.ends, tuck: tuck.set, plays: figures.plays, figures: figures.state, figurePicture: figures.picture },
    ghost: () => ({ nest: game.gotchii?.seated, fort: game.gotchii?.walled }),
    view: () => ({ tucked: tuck.view(), nest: game.gotchii?.nested, fort: game.gotchii?.fort, bulge: !!game.slots.guest('gotchii.under'), light: { tent: game.interactables.get('flashlight')?.tents?.() ? 1 : 0, dark: darkness(game) } }),
  };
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
    behave: behaveBlanket,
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
  PILLOW,
  BOTTLE,
  RABBIT,
  MUSICBOX,
  FLASHLIGHT,
];
