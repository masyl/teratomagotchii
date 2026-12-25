import * as THREE from 'three';
import { byCm, group, mesh, shape } from './builders.js';
import { holdBy } from './defs.js';
import { createWorn, wear } from './worn.js';
import { EYES } from '../gotchii/face.js';
import { bell, direction, makeAnchor } from '../gotchii/shape.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/**
 * The wool hat (docs/SCENES.md part 4; ARCHITECTURE §9.11), a toque. Two hands put it on him properly. One hand gets hold of one side of it
 * only, and pulls it down over his eyes. What he makes of it is in src/gotchii/dress.js.
 */

const WOOL = '#a8493a';
const WOOL_DARK = '#843329';
const WOOL_LIGHT = '#c4695a';
const CREAM = '#e6d6b2';
const CREAM_DARK = '#c4ad84';

const REST = 2.3;

/** Knitted ribs that go up, with a row of `dots` across. */
const knit = (base, dark, light, seed, dots = null) =>
  pixelTexture({
    size: [8, 12],
    seed,
    draw(put, rng) {
      put(0, 0, base, 8, 12);
      for (const x of [0, 4]) put(x, 0, dark, 1, 12);
      for (let i = 0; i < 9; i++) put(rng() * 8, rng() * 12, i % 3 ? light : dark, 1, 1);
      if (dots) {
        put(0, 3, dots, 8, 1);
        for (let x = 0; x < 8; x += 4) put(x + 1, 5, dots, 2, 2);
        put(0, 8, dots, 8, 1);
      }
    },
  });

/** A hat nobody wears: its brim lies on the table. `r`: of the brim, `h`: its height, `falls`: how far its top hangs to the side. */
function loose(r, h, falls, { wool, cuff, tuft }) {
  const slouch = (v, rng) => {
    const t = Math.max(0, v.y / h);
    v.x += falls * t * t + (rng() - 0.5) * 0.2;
    v.y *= 1 - 0.25 * Math.abs(falls / r) * t;
    v.z += (rng() - 0.5) * 0.25;
  };
  const profile = [[r * 0.94, 0.9], [r * 1.02, h * 0.42], [r * 0.9, h * 0.68], [r * 0.58, h * 0.9], [0, h]];
  const crown = mesh(shape(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 14), slouch, 31), wool);
  crown.geometry.attributes.uv.array.forEach((v, i, uv) => i % 2 === 0 && (uv[i] = v * 5));
  const band = mesh(shape(byCm(new THREE.TorusGeometry(r, 0.95, 5, 16).rotateX(Math.PI / 2).scale(1, 1.25, 1).translate(0, 1.15, 0), 5), (v, rng) => (v.y += (rng() - 0.5) * 0.2), 32), cuff);
  const ball = mesh(shape(new THREE.IcosahedronGeometry(1.7, 1), (v, rng) => v.multiplyScalar(0.86 + rng() * 0.28), 33), tuft, [falls * 1.05, h * (1 - 0.25 * Math.abs(falls / r)) + 0.7, 0]);
  return group(crown, band, ball);
}

const RIM = [
  { at: 0, out: 0.2, v: 0 },
  { at: 0.8, out: 1.35, v: 0.15 },
  { at: -5, out: 1.6, v: 0.5 },
  { at: -11, out: 1.4, v: 0.85 },
  { at: -13, out: 0.6, v: 1 },
];
const TIP = makeAnchor(new THREE.Vector3(0, 1, 0));

/** On his head: the brim is a circle `edge` degrees around `axis`, `top` gives the crown over it, from the brim up. */
function onHead({ axis, edge, top, lumps = null, sides, keeps }, { wool, cuff, tuft }) {
  const over = lumps ? (out) => (_, dir) => out + lumps(dir) : (out) => out;
  const band = createWorn({ axis, rings: RIM.map(({ at, out, v }) => ({ at: edge + at, out: over(out), v })), material: cuff, around: 9, sides });
  const crown = createWorn({ axis, rings: top.map(([at, out], i) => ({ at, out: over(out), v: i / (top.length - 1) })), material: wool, around: 5, sides, keeps });
  const ball = mesh(shape(new THREE.IcosahedronGeometry(1.9, 1), (v, rng) => v.multiplyScalar(0.86 + rng() * 0.28), 33), tuft);
  const tip = makeAnchor(axis);
  tip.radius = TIP.radius + top.at(-1)[1] + 1.2;
  const all = group(band.mesh, crown.mesh, ball);
  const fit = (surface = null) => {
    band.fit(surface);
    crown.fit(surface);
    crown.place(tip, surface, ball.position);
  };
  fit();
  return { all, fit };
}

/** His eyes are under it: two bumps in the wool. */
const eyesUnder = (dir) => EYES.reduce((out, { dir: eye, radius }) => Math.max(out, radius * 0.75 * bell(dir, eye, 0.045)), 0);

/** With holes cut for them: a rough round where each of them is. */
const HOLES = [Math.cos(0.25), Math.cos(0.18)];
const eyesFree = (dir) => EYES.every(({ dir: eye }, i) => dir.dot(eye) < HOLES[i]);
/** The rings of the crown over them, close together. */
const CLOSE = Array.from({ length: 11 }, (_, i) => [52 - 3 * i, 0.9 + 0.06 * i]);

function buildHat() {
  const stuff = {
    wool: worldMaterial({ map: knit(WOOL, WOOL_DARK, WOOL_LIGHT, 181, CREAM) }),
    cuff: worldMaterial({ map: knit(CREAM, CREAM_DARK, '#f3e8cc', 182) }),
    tuft: worldMaterial({ color: CREAM }),
  };
  const lies = loose(2.75, 3.6, 0.9, stuff);
  lies.position.y = -REST;
  // In one hand it hangs from its side; between two it is held open, by the brim.
  const hangs = loose(3.4, 4.6, -1.8, stuff);
  hangs.position.y = -REST;
  const open = loose(5, 5.2, 0, stuff);
  open.position.y = -1.6;
  // Worn right, it sits back on his head; pulled down, it goes to his mouth.
  const right = onHead({ axis: direction(180, 74), edge: 53, top: [[42, 0.9], [34, 1.5], [25, 2.2], [15, 3], [7, 3.5], [0, 3.7]] }, stuff);
  const down = onHead({ axis: direction(0, 76), edge: 63, top: [[52, 0.9], [44, 1.1], [35, 1.2], [25, 1.7], [15, 2.4], [7, 2.8], [0, 3]], lumps: eyesUnder }, stuff);

  const cut = onHead({ axis: direction(0, 76), edge: 63, top: [...CLOSE, [15, 2.4], [7, 2.8], [0, 3]], sides: 48, keeps: eyesFree }, stuff);
  // The two holes in it while nobody wears it, at the front.
  const dark = worldMaterial({ color: '#2a1512' });
  const holes = [[lies, 2.75, 2], [hangs, 3.4, 2.5], [open, 5, 2.9]].map(([shown, r, y]) => {
    const pair = group(...[-0.42, 0.42].map((turn) => {
      const hole = mesh(new THREE.CircleGeometry(r * 0.24, 7), dark, [Math.sin(turn) * r * 1.08, y, Math.cos(turn) * r * 1.08]);
      hole.rotation.y = turn;
      return hole;
    }));
    shown.add(pair);
    return pair;
  });

  const body = group(lies, hangs, open, right.all, down.all, cut.all);
  body.userData.show = ({ hold, lies: slot, width, holed = false }) => {
    lies.visible = !hold && !slot;
    hangs.visible = hold === 'one';
    open.visible = hold === 'two';
    right.all.visible = !hold && slot === 'gotchii.hat';
    down.all.visible = !hold && slot === 'gotchii.eyes' && !holed;
    cut.all.visible = !hold && slot === 'gotchii.eyes' && holed;
    for (const pair of holes) pair.visible = holed;
    body.userData.worn['gotchii.eyes'] = holed ? cut : down;
    open.scale.x = Math.max(0.6, width / 12);
  };
  body.userData.worn = { 'gotchii.hat': right, 'gotchii.eyes': down };
  return body;
}

const PICK = { at: [0, 0.6, -1.5], radius: 4.4 };

function behave(game, it) {
  /** The scissors cut holes for his eyes in it: only Reset › Scene brings a whole one. */
  let holed = false;
  /** `cuttable`: the scissors have something to do on it; `cutOpen`: he looks out of it. */
  const be = (cut) => void Object.assign(it, { cuttable: !cut, cutOpen: (holed = cut) });
  // (That it is cut the game says: src/views/three/bed.js.)
  return {
    prepare: () => be(holed),
    view: () => ({ holed }),
    thing: {
      fit: wear(game, it, () => it.body.userData.worn[it.slot]),
      beCut: be,
      cut({ tip }) {
        be(true);
        for (let i = 0; i < 2; i++) game.objects.tufts.drop(tip, { size: 0.8, wool: true });
        game.events.emit('act', { id: it.id, what: 'cut', by: 'player' });
      },
    },
  };
}

export const HAT = {
  id: 'hat',
  nameKey: 'object.hat',
  category: 'dress',
  home: 'mirror',
  desk: { x: 12, z: 4 },
  grab: {
    hands: 'either',
    pose: { one: 'grip', two: 'cup' },
    hold: { one: holdBy({ at: [-4.2, 3.4, -3.2], x: [1, 0, 0], up: [0, 0, 1] }) },
    width: 12,
    depthBias: 0.6,
  },
  pickRadius: 4,
  rest: REST,
  footprint: { half: [3.8, 3.8], round: true },
  level: true,
  build: buildHat,
  behave,
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  worn: true,
  startles: true,
  fits: [
    { slot: 'gotchii.hat', hands: 2, where: ['side'], at: [0, 0, 0], pick: PICK, says: { in: 'on', out: 'off' } },
    { slot: 'gotchii.eyes', hands: 1, where: ['side'], at: [0, 0, 0], pick: PICK, says: { in: 'down', out: 'off' } },
  ],
};
