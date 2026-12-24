import * as THREE from 'three';
import { group, mesh } from './builders.js';
import { holdBy } from './defs.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { damp } from '../util/math.js';

/**
 * The hair scissors (docs/SCENES.md part 4; ARCHITECTURE §9.11). Each snip shortens the locks under them (`gotchii.trim`), and what falls is dirt on him and
 * tufts on the table (tufts.js). Pressed on the wool hat they cut two holes for his eyes in it.
 */

const STEEL = '#b4bcc6';
const STEEL_DARK = '#7f8894';
const HANDLE = '#e08a34';
const HANDLE_DARK = '#a85f1f';
const REST = 0.45;
/** Seconds from one snip to the next while they are pressed on hair; the first comes a little after they get there. */
const EVERY = 0.38;
/** How far they open, radians, each half. */
const OPEN = 0.3;
/** As far as that on the table, 0..1: they stay on their squares. */
const LIES = 0.08;

function buildScissors() {
  const steel = worldMaterial({ color: STEEL });
  const steelDark = worldMaterial({ color: STEEL_DARK });
  const orange = worldMaterial({ color: HANDLE });
  const orangeDark = worldMaterial({ color: HANDLE_DARK });
  const half = (side) => {
    // The blade on one side of the pivot, its ring on the other.
    const blade = new THREE.BufferGeometry();
    const [w, h] = [0.62 * side, 0.16];
    const y = side * 0.14;
    const corners = [[-5.7, y, 0], [0.4, y - h, -0.05 * side], [0.4, y - h, w], [0.4, y + h, -0.05 * side], [0.4, y + h, w], [-3.6, y + h, w * 0.75], [-3.6, y - h, w * 0.75]];
    blade.setAttribute('position', new THREE.Float32BufferAttribute([[0, 3, 5], [3, 4, 5], [0, 6, 1], [1, 6, 2], [0, 1, 3], [0, 5, 6], [5, 4, 2], [5, 2, 6]].flat().flatMap((i) => corners[i]), 3));
    blade.computeVertexNormals();
    const metal = side > 0 ? steel : steelDark;
    metal.side = THREE.DoubleSide;
    const colour = side > 0 ? orange : orangeDark;
    const shank = mesh(new THREE.BoxGeometry(2.6, 0.4, 0.55).rotateY(side * 0.3), metal, [1.4, y, -side * 0.35]);
    const ring = mesh(new THREE.TorusGeometry(0.76, 0.3, 5, 10).rotateX(Math.PI / 2).scale(1.4, 1, 1), colour, [4.05, y, -side * 0.68]);
    return group(new THREE.Mesh(blade, metal), shank, ring);
  };
  const [upper, lower] = [half(1), half(-1)];
  const body = group(upper, lower, mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.6, 7), steelDark));
  body.userData.show = ({ open = LIES }) => {
    upper.rotation.y = -OPEN * open;
    lower.rotation.y = OPEN * open;
  };
  return body;
}

function behave(game, it) {
  let open = LIES;
  /** Seconds until the next snip on what they are pressed on. */
  let due = EVERY / 2;
  const tip = new THREE.Vector3();

  /** They close: what is between them is cut. */
  function snip(on = null) {
    open = 0;
    game.events.emit('act', { id: it.id, what: 'snip', by: 'player' });
    const { gotchii, objects } = game;
    it.tipWorld(tip);
    if (on?.cuttable) return void on.cut({ tip, by: it.id });
    if (on && on.id !== 'gotchii') return;
    const contact = gotchii.contact(tip, it.def.tipRadius);
    if (contact?.zone !== 'hair') return;
    const cut = gotchii.trim({ point: contact.point, by: it.id, fine: game.near?.on });
    if (cut > 0.03) objects.tufts.drop(contact.point, { size: Math.min(1.15, 0.7 + cut) });
  }
  return {
    held(dt) {
      const on = game.controls.working?.(it.heldBy[0]) ?? null;
      open = damp(open, on ? 1 : 0.35, 12, dt);
      due = on ? due - dt : EVERY / 2;
      if (due > 0) return;
      due = EVERY;
      snip(on);
    },
    idle: (dt) => void (open = damp(open, LIES, 8, dt)),
    actionKey: 'action.snip',
    action: () => snip(),
    view: () => ({ open }),
  };
}

export const SCISSORS = {
  id: 'scissors',
  nameKey: 'object.scissors',
  category: 'brushing',
  home: 'mirror',
  desk: { x: 14, z: -15 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    // By the rings, the blades past the thumb.
    hold: { one: holdBy({ point: [3.6, 0, 0], at: [-1.2, 2.6, -2.6], x: [0.8, -0.6, 0], up: [0.25, 0.35, -0.9] }) },
    depthBias: 0.6,
  },
  pickRadius: 3.8,
  rest: REST,
  footprint: { half: [5.7, 1.9] },
  build: buildScissors,
  behave,
  tip: [-4, 0, 0],
  tipRadius: 2.4,
  needs: null,
  takes: null,
  gives: null,
  closeWork: { lift: 0.25 },
  use: { kind: 'cut', own: true, cuts: true },
};
