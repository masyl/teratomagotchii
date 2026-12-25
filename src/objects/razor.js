import * as THREE from 'three';
import { byCm, group, mesh, shape } from './builders.js';
import { holdBy } from './defs.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { damp } from '../util/math.js';

/**
 * The electric razor (ARCHITECTURE §9.12): it is in the hand while the player shaves, and nowhere else (hairTools.js). Where its blade is moved over Gotchii his hair
 * comes off to stubble (`gotchii.groom.shave`). It hums; in hair it hums higher.
 */

const TEAL = '#3f8f8c';
const TEAL_DARK = '#2b6664';
const TEAL_LIGHT = '#6fb9b1';
const CREAM = '#eadfc4';
const STEEL = '#c3cad2';
const STEEL_DARK = '#7f8894';

function buildRazor() {
  const plastic = worldMaterial({
    map: pixelTexture({
      size: [16, 8],
      seed: 307,
      draw(put, rng) {
        put(0, 0, TEAL, 16, 8);
        for (let i = 0; i < 8; i++) put(rng() * 16, rng() * 8, i % 2 ? TEAL_LIGHT : TEAL_DARK, 2, 1);
      },
    }),
  });
  const dark = worldMaterial({ color: TEAL_DARK });
  const cream = worldMaterial({ color: CREAM });
  const steel = worldMaterial({ color: STEEL });
  const steelDark = worldMaterial({ color: STEEL_DARK });
  // Its body gets thicker toward the head, and has a round end.
  const body = mesh(
    shape(byCm(new THREE.BoxGeometry(8.4, 2, 2.6, 6, 2, 2), 4), (v) => {
      const t = (4.2 - v.x) / 8.4; // 0 at its end … 1 at the head
      const k = 0.72 + 0.36 * t - 0.25 * Math.max(0, 0.18 - t) * 4;
      v.y *= k * (Math.abs(v.z) > 1 ? 0.72 : 1);
      v.z *= k;
    }),
    plastic,
    [1.1, 0, 0],
  );
  const band = mesh(new THREE.BoxGeometry(0.7, 2.3, 3), cream, [-2.1, 0, 0]);
  const knob = mesh(new THREE.BoxGeometry(1.7, 0.5, 1), cream, [0.7, 1.05, 0]);
  const head = group(mesh(new THREE.BoxGeometry(1.5, 1.4, 3.4), steelDark, [-3.3, 0, 0]));
  // Two combs along each other, one of which goes to and fro.
  const teeth = (y, material, aside) => group(...Array.from({ length: 5 }, (_, i) => mesh(new THREE.BoxGeometry(1.1, 0.36, 0.42), material, [-4.5, y, (i - 2) * 0.76 + aside])));
  const still = teeth(-0.3, steel, 0);
  const moves = teeth(0.14, steelDark, 0);
  head.add(mesh(new THREE.BoxGeometry(0.5, 1, 3.6), steel, [-4.1, -0.1, 0]), still, moves);
  const light = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), worldMaterial({ color: '#8ee08a', emissive: '#4fa04c' }), [2.6, 0.95, 0]);
  const all = group(body, band, knob, head, light, mesh(new THREE.CylinderGeometry(0.42, 0.5, 1, 6).rotateZ(Math.PI / 2), dark, [5.6, 0, 0]));
  const model = group(all);
  model.userData.show = ({ time, loud }) => {
    moves.position.z = 0.2 * Math.sin(time * 90);
    // It shakes in the hand, more in the hair.
    all.position.set(0, 0.035 * (1 + loud) * Math.sin(time * 77), 0.03 * (1 + loud) * Math.sin(time * 61));
  };
  return model;
}

function behave(game, it) {
  /** How much hair is in it, 0..1. */
  let loud = 0;
  let time = 0;
  const tip = new THREE.Vector3();
  return {
    held(dt) {
      time += dt;
      const { gotchii, objects, events, controls } = game;
      const him = game.interactables.get('gotchii');
      let cut = 0;
      if (controls.working?.(it.heldBy[0]) === him) {
        const contact = gotchii.contact(it.tipWorld(tip), it.def.tipRadius);
        if (contact) {
          const off = gotchii.groom.shave({ point: contact.point, dt, by: it.id });
          cut = off.cut;
          if (off.tuft) objects.tufts.drop(contact.point, { size: Math.min(1.5, 0.75 + 0.4 * off.tuft) });
        }
      }
      loud = Math.max(cut > 0 ? 1 : 0, damp(loud, 0, 5, dt));
      it.body.userData.show({ time, loud });
      events.emit('shave', { id: it.id, strength: loud });
    },
    get loud() {
      return loud;
    },
  };
}

export const RAZOR = {
  id: 'razor',
  nameKey: 'object.razor',
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    // In the palm, its head past the thumb.
    hold: { one: holdBy({ point: [2.2, 0, 0], at: [-1.1, 2.7, -2.3], x: [0.8, -0.6, 0], up: [0.25, 0.35, -0.9] }) },
    depthBias: 0.6,
  },
  pickRadius: 3.8,
  build: buildRazor,
  behave,
  tip: [-4.8, -0.2, 0],
  tipRadius: 2.2,
  /** The camera comes near with it (§10.7). */
  closeWork: { lift: 0.25 },
  use: { kind: 'shave', own: true },
};
