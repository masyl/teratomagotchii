import * as THREE from 'three';
import { byCm, group, mesh, shape } from './builders.js';
import { holdBy } from './defs.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { clamp, damp } from '../util/math.js';

/**
 * The tube of hair cream (ARCHITECTURE §9.12): in the hand while the player uses it, and nowhere else (hairTools.js). A press on Gotchii's skin squeezes a dab on that
 * very place (`gotchii.groom.dab`); moved over it, the tube rubs it in. Where there is no place for one, the words over the action button say why.
 * `tube()` makes any tube of that kind: the other one is in remover.js.
 */

const WHITE = '#f3ead6';
const WHITE_DARK = '#cfc1a4';
const ROSE = '#c9566b';
const ROSE_DARK = '#8f3a4d';
const HAIR = '#4a332c';
/** How long the words stay, s of game time. */
const SAYS = 3.5;
/** How near his skin the nozzle rubs, cm. */
const RUBS = 6;
/** So long after the press at the latest there is a dab, s. */
const LATEST = 0.4;

/** `colours`: { band, dark, drop }; `label(put)`: the drawing on it, 24 × 12. From the side one sees its rows 10, 11, 0 and 1, from the top down, and the columns 12 to 23 at the nozzle. */
function buildTube({ band, dark: shade, drop: colour, label }) {
  const paper = worldMaterial({
    map: pixelTexture({
      size: [24, 12],
      seed: 311,
      draw(put, rng) {
        put(0, 0, WHITE, 24, 12);
        put(0, 0, band, 5, 12);
        put(5, 0, shade, 1, 12);
        for (let i = 0; i < 5; i++) put(17 + rng() * 6, rng() * 12, WHITE_DARK, 2, 1);
        label(put);
      },
    }),
  });
  const rose = worldMaterial({ color: band });
  const dark = worldMaterial({ color: shade });
  const white = worldMaterial(colour);
  // Round at the nozzle, flat at its end.
  const skin = mesh(
    shape(byCm(new THREE.BoxGeometry(8, 2.6, 2.6, 6, 2, 2), 8), (v) => {
      const t = clamp((v.x + 4) / 8); // 0 at the nozzle … 1 at the flat end
      const round = Math.abs(v.y) > 1 && Math.abs(v.z) > 1 ? 0.8 : 1;
      v.y *= round * (1 - 0.86 * t ** 1.3);
      v.z *= round * (1 + 0.3 * t);
    }),
    paper,
    [0.8, 0, 0],
  );
  const fold = mesh(new THREE.BoxGeometry(0.8, 0.6, 3.5), dark, [5, 0, 0]);
  const neck = mesh(new THREE.CylinderGeometry(0.75, 1.15, 0.8, 7).rotateZ(Math.PI / 2), rose, [-3.5, 0, 0]);
  const nozzle = mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.9, 6).rotateZ(Math.PI / 2), white, [-4.2, 0, 0]);
  const drop = mesh(new THREE.IcosahedronGeometry(0.55, 0), white, [-4.8, 0, 0]);
  const all = group(skin, fold, neck, nozzle, drop);
  all.userData.show = ({ squeeze }) => {
    skin.scale.set(1, 1 - 0.35 * squeeze, 1 + 0.12 * squeeze);
    drop.scale.setScalar(0.65 + 0.7 * squeeze);
  };
  return all;
}

/** `dab(groom, where)` → what came of it: one of `works`, 'rub', or why nothing. */
const behaves = ({ dab, works }) => function behave(game, it) {
  let squeeze = 0;
  /** Whether it was on him in the frame before: one press, one dab. */
  let was = false;
  let says = 0;
  const tip = new THREE.Vector3();
  const last = new THREE.Vector3();
  let isFirst = true;
  /** For how long the nozzle has been on its way to the place of the press, s, or null; that place. */
  let comes = null;
  const where = new THREE.Vector3();
  function squeezeOut(side) {
    const { how } = dab(game.gotchii.groom, { point: where });
    if (works.includes(how)) {
      squeeze = 1;
      own.words = null;
      game.events.emit('act', { id: it.id, what: 'squeeze', by: 'player' });
      return;
    }
    if (how === 'rub') return;
    own.words = `hair.no.${how}`;
    says = SAYS;
    game.controls.refuse?.(it, [side], how);
  }
  const own = {
    /** What the HUD writes over the action button: why there is no dab (src/ui/words.js). */
    words: null,
    held(dt) {
      const { gotchii, controls, events } = game;
      const him = game.interactables.get('gotchii');
      const [side] = it.heldBy;
      const on = controls.working?.(side) === him;
      it.tipWorld(tip);
      const contact = gotchii.contact(tip, on ? it.def.tipRadius : RUBS);
      const at = on && !was && controls.workingAt?.(side);
      if (at) {
        was = true;
        comes = 0;
        where.copy(at);
      }
      if (!on) was = false;
      const cm = isFirst ? 0 : last.distanceTo(tip);
      // The nozzle comes to rest on the very place of the press before it is squeezed; a short press is over before that.
      if (comes !== null) {
        comes += dt;
        if (!on || comes > LATEST || (contact && comes > 0.05 && cm < 2.4 * dt)) {
          comes = null;
          squeezeOut(side);
        }
      }
      if (contact && cm > 0.01 && gotchii.groom.rub(contact.point, cm)) events.emit('smear', { id: it.id, speed: cm / dt });
      last.copy(tip);
      isFirst = false;
      squeeze = damp(squeeze, 0, 6, dt);
      says -= dt;
      if (says <= 0) own.words = null;
      it.body.userData.show({ squeeze });
    },
    /** In a hand again. */
    begin() {
      Object.assign(own, { words: null });
      squeeze = says = 0;
      was = false;
      comes = null;
      isFirst = true;
    },
  };
  return own;
};

export const tube = ({ id, look, dab, works }) => ({
  id,
  nameKey: `object.${id}`,
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    hold: { one: holdBy({ point: [1.8, 0, 0], at: [-1.1, 2.7, -2.3], x: [0.8, -0.6, 0], up: [0.25, 0.35, -0.9] }) },
    depthBias: 0.6,
  },
  pickRadius: 3.8,
  build: () => buildTube(look),
  behave: behaves({ dab, works }),
  tip: [-5, 0, 0],
  tipRadius: 2,
  /** The camera comes near with it (§10.7). */
  closeWork: { lift: 0.25 },
  use: { kind: id, own: true },
});

export const CREAM = tube({
  id: 'cream',
  look: {
    band: ROSE,
    dark: ROSE_DARK,
    drop: { color: '#f6efdf', emissive: '#2e2a24' },
    // A round head with three hairs.
    label(put) {
      put(15, 11, ROSE, 5, 1);
      put(15, 0, ROSE, 5, 2);
      for (const x of [15, 17, 19]) put(x, 10, HAIR, 1, 1);
      put(17, 11, HAIR);
    },
  },
  dab: (groom, at) => groom.dab(at),
  works: ['new', 'larger', 'thicker'],
});
