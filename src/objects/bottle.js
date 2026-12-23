import * as THREE from 'three';
import { group, mesh, shape } from './builders.js';
import { holdBy } from './defs.js';
import { damp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/**
 * The hot-water bottle (docs/SCENES.md part 4; ARCHITECTURE §9.7): Toma's own, for his pains. Held against Gotchii, laid beside
 * him or slipped under his blanket it warms him (src/gotchii/comfort.js says how much); it does not cool by itself.
 */

const RUBBER = '#b5474c';
const RUBBER_DARK = '#8e3440';

/** The outline of the bottle seen from above, half its width at each place along it: shoulders, then the neck. */
const WIDTH = [[-5.4, 2.6], [-4.8, 3.3], [-3, 3.6], [0, 3.5], [2, 3.4], [3.3, 2.5], [4, 1.1], [5.4, 1.15]];
const widthAt = (x) => {
  const i = Math.max(1, WIDTH.findIndex(([at]) => at >= x - 1e-6));
  const [[a, u], [b, w]] = [WIDTH[i - 1], WIDTH[i]];
  return u + ((w - u) * (x - a)) / (b - a);
};

function buildBottle() {
  const rubber = worldMaterial({
    map: pixelTexture({
      size: [16, 16],
      seed: 101,
      draw(put, rng) {
        put(0, 0, RUBBER, 16, 16);
        for (let y = 1; y < 16; y += 3) put(0, y, RUBBER_DARK, 16, 1); // its ribs
        for (let i = 0; i < 6; i++) put(rng() * 16, rng() * 16, '#cc6163', 2, 1);
      },
    }),
  });
  const stopper = worldMaterial({ color: '#e0cfa2' });
  const skin = shape(new THREE.BoxGeometry(10.8, 2, 2, 12, 2, 6), (v, rng) => {
    const x = v.x;
    const half = widthAt(x);
    const full = Math.sqrt(Math.max(0, 1 - v.z ** 4));
    const thick = x > 3.6 ? 0.75 : 1.45 - 0.3 * Math.abs(x / 5.4) ** 3;
    v.z *= half;
    v.y *= thick * (0.35 + 0.65 * full);
    if (x < 3) v.y += (rng() - 0.5) * 0.12;
  }, 14);
  {
    const { position, uv } = skin.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 9, position.getZ(i) / 9);
  }
  const plug = (at) => mesh(new THREE.CylinderGeometry(0.8, 0.95, 1.1, 7).rotateZ(Math.PI / 2), stopper, at);
  const flat = group(mesh(skin, rubber), plug([5.6, 0, 0]));
  flat.position.x = -0.35; // its middle, with the stopper: it stays on its squares

  // Under the blanket only its neck is seen: out of the lump, up a little.
  const neck = group(mesh(new THREE.CylinderGeometry(1.1, 1.35, 2.6, 7).rotateZ(Math.PI / 2), rubber), plug([1.5, 0, 0]));
  neck.rotation.set(0, -Math.PI / 4, 0.2, 'YXZ');

  const body = group(flat, neck);
  body.userData.show = ({ hold, lies }) => {
    neck.visible = !hold && lies === 'gotchii.under';
    flat.visible = !neck.visible;
    // Between two hands it stands up, its flat side to him.
    flat.rotation.x = hold === 'two' ? Math.PI / 2 : 0;
    flat.position.z = hold === 'two' ? 1.6 : 0;
  };
  return body;
}

function behave(game, it) {
  /** How much it gives as it is laid against him, 0..1: a soft weight, not a tap. */
  let near = 0;
  const point = new THREE.Vector3();
  return {
    held(dt) {
      const him = game.interactables.get('gotchii');
      const { gotchii } = game;
      const on = game.controls.working?.(it.heldBy[0]) === him && !gotchii.wrapped && gotchii.contact(it.tipWorld(point), 2.4);
      near = damp(near, on ? 1 : 0, 8, dt);
      if (on) gotchii.warm({ amount: near, point: on.point, dt, by: it.id });
    },
  };
}

export const BOTTLE = {
  id: 'bottle',
  nameKey: 'object.bottle',
  category: 'comfort',
  home: 'bed',
  desk: { x: 12, z: 6 },
  grab: {
    hands: 'either',
    pose: { one: 'grip', two: 'cup' },
    hold: { one: holdBy({ at: [-3, 3.2, -2.6], x: [1, 0.15, 0], up: [0, 0, 1] }) },
    width: 12.5,
    depthBias: 0.6,
  },
  pickRadius: 5,
  rest: 1.45,
  footprint: { half: [5.7, 3.7] },
  build: buildBottle,
  behave,
  tip: [0, -0.8, 0],
  tipRadius: 2.4,
  needs: null,
  takes: null,
  gives: null,
  use: { kind: 'warm', own: true },
  fits: [
    // Under the blanket that covers him, its neck out at the corner; the pointer may be on the blanket.
    { slot: 'gotchii.under', where: ['side'], through: true, at: [6.1, 2.2, 6.1], pick: { at: [0, 0, 0], radius: 2.6 } },
    // In the sock with him while he rests, upright against his side.
    { slot: 'gotchii.pocket', where: ['side'], at: [8.3, 10, 0], turn: [0, 0, 90], pick: { at: [0, 5.6, 0], radius: 2.6 } },
    { slot: 'gotchii.side', beside: true, where: ['near'], reach: 5, yaw: 90 },
  ],
};
