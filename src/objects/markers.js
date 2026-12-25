import * as THREE from 'three';
import { INKS } from '../util/inks.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { holdBy } from './defs.js';

/**
 * The markers (docs/SCENES.md, no. 22; ARCHITECTURE §9.6): four in a rubber band, one of them out of its cap. They draw on
 * paper and on Gotchii, where it is dirt that has to be washed off.
 */

/** cm. The four lie along X, tips to −X. */
const LENGTH = 6.4;
const THICK = 0.72;
/** How far the open one is pushed out. */
const OUT = 1.1;
/** Moved back this much, so that its middle is the middle of the whole. */
const BACK = 0.8;
/** Its tip is this near to what it draws on, cm, and the hand has had it for this long, s. */
const NEAR = 0.9;
const AFTER = 0.25;
/** Where the open one is in the bundle: below. */
const PLACE = [-THICK * 0.95, 0];

function buildMarkers() {
  const body = new THREE.Group();
  const bundle = new THREE.Group();
  body.add(bundle);
  const pens = INKS.map((hex, i) => {
    const map = pixelTexture({
      size: [8, 8],
      seed: 60 + i,
      draw(put) {
        // Around it runs x, along it y: the coloured end is where the cap is.
        put(0, 0, '#e9e2d0', 8, 8);
        put(0, 3, '#cfc6b0', 8, 1);
        put(0, 6, hex, 8, 2);
        put(2, 1, '#b9af9a', 3, 1);
      },
    });
    const pen = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(THICK, THICK, LENGTH, 7), worldMaterial({ map }));
    const ink = worldMaterial({ color: hex });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(THICK * 1.12, THICK * 1.12, 2.2, 7), ink);
    cap.position.y = -LENGTH / 2 - 0.4;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(THICK * 0.8, THICK * 0.45, 0.9, 7), worldMaterial({ color: '#cfc6b0' }));
    neck.position.y = -LENGTH / 2 - 0.45;
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(THICK * 0.4, THICK * 0.2, 0.8, 5), ink);
    felt.position.y = -LENGTH / 2 - 1.2;
    pen.add(barrel, cap, neck, felt);
    const angle = (i * Math.PI) / 2;
    pen.position.set(0, Math.cos(angle) * PLACE[0], Math.sin(angle) * PLACE[0]);
    pen.rotation.z = -Math.PI / 2; // its −Y, the tip, to −X
    bundle.add(pen);
    return { pen, cap, neck, felt };
  });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.6, 8), worldMaterial({ color: '#b98a5a' }));
  band.rotation.z = Math.PI / 2;
  band.position.x = BACK + 1.2;
  body.add(band);
  body.userData.show = ({ colour = 0 }) => {
    bundle.rotation.x = (-colour * Math.PI) / 2;
    pens.forEach(({ pen, cap, neck, felt }, i) => {
      const open = i === colour;
      pen.position.x = BACK - (open ? OUT : 0);
      cap.visible = !open;
      neck.visible = felt.visible = open;
    });
  };
  return body;
}

function behave(game, it) {
  let colour = 0;
  /** Laid down just now: the game says which one is open (src/views/three/tools.js). */
  let isNew = true;
  /** Where it drew a moment ago, and on what. */
  let last = null;
  let on = null;
  const tip = new THREE.Vector3();

  function draw(what, dt) {
    if (what !== on) last = null;
    on = what;
    if (!what || it.heldFor < AFTER) return void (last = null);
    it.tipWorld(tip);
    const speed = last && dt > 0 ? last.distanceTo(tip) / dt : 0;
    if (what.id === 'gotchii') {
      const touch = game.gotchii.contact(tip, NEAR);
      if (!touch) return void (last = null);
      game.gotchii.applyCare({ kind: 'draw', amount: 0, colour, from: last, point: tip, fine: game.near?.on, tool: it.id, speed });
    } else {
      if (!what.own?.draw?.(last, tip, colour, NEAR)) return void (last = null);
      game.events.emit('draw', { id: it.id, on: what.id, speed });
    }
    last = tip.clone();
  }

  return {
    actionKey: 'action.colour',
    action() {
      colour = (colour + 1) % INKS.length;
      last = null;
      game.events.emit('act', { id: it.id, what: 'cap' });
    },
    held: (dt) => draw(game.controls.working?.(it.heldBy[0]) ?? null, dt),
    lay() {
      isNew = true;
      colour = 0;
      last = on = null;
    },
    thing: {
      setting: () => (isNew ? null : colour),
      set(to) {
        isNew = false;
        colour = to;
      },
    },
    view: () => ({ colour }),
  };
}

export const MARKERS = {
  id: 'markers',
  nameKey: 'object.markers',
  category: 'play',
  home: 'floor',
  desk: { x: 11, z: 10 },
  grab: {
    hands: 'one',
    pose: { one: 'pinch' },
    // As the spoon: between the thumb and index pads, the tips ahead of them.
    hold: { one: holdBy({ point: [0.4, 0, 0], at: [-2.9, -0.6, -4.8], x: [0.8, -0.35, 0.3], up: [0.2, -0.1, 1] }) },
    depthBias: 0.6,
  },
  pickRadius: 4,
  rest: 1.55,
  footprint: { half: [5.6, 1.8] },
  build: buildMarkers,
  tip: [BACK - LENGTH / 2 - OUT - 1.6, PLACE[0], 0],
  tipRadius: 0.3,
  needs: null,
  takes: null,
  gives: null,
  closeWork: { lift: 0.3 },
  /** It draws on him, and on what is `drawable` (GrabSystem). */
  use: { kind: 'draw', own: true, draws: true },
  behave,
};
