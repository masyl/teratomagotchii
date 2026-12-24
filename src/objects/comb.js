import * as THREE from 'three';
import { byCm, group, mesh, shape } from './builders.js';
import { holdBy } from './defs.js';
import { STYLES } from '../gotchii/hairdo.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/**
 * The comb (docs/SCENES.md part 4; ARCHITECTURE §9.11): after the brush it gives his hair a style, before it it snags. Which style is on the button.
 * What it does to him is `applyCare` of kind `comb`; the styles are in src/gotchii/hairdo.js.
 */

const PINK = '#d8779a';
const PINK_DARK = '#a94f72';
const PINK_LIGHT = '#efa9c0';
const REST = 0.4;

function buildComb() {
  const plastic = worldMaterial({
    map: pixelTexture({
      size: [16, 8],
      seed: 211,
      draw(put, rng) {
        put(0, 0, PINK, 16, 8);
        for (let i = 0; i < 9; i++) put(rng() * 16, rng() * 8, i % 2 ? PINK_LIGHT : PINK_DARK, 2, 1);
      },
    }),
  });
  const shade = worldMaterial({ color: PINK_DARK });
  const spine = mesh(byCm(new THREE.BoxGeometry(6.6, 0.75, 0.9), 4), plastic, [-2.1, 0, -1.05]);
  const handle = mesh(
    shape(byCm(new THREE.BoxGeometry(4.6, 0.7, 1.7, 4, 1, 1), 4), (v) => {
      v.z *= 1 - 0.32 * ((v.x + 2.3) / 4.6);
    }),
    plastic,
    [3.2, 0, -0.65],
  );
  // Fine ones, but at this resolution only the gaps between them say so.
  const teeth = Array.from({ length: 9 }, (_, i) => mesh(new THREE.BoxGeometry(0.4, 0.4, i === 0 ? 2.5 : 2.2), i % 2 ? shade : plastic, [-5.2 + i * 0.74, 0, 0.4]));
  return group(spine, handle, ...teeth);
}

function behave(game, it) {
  let style = 0;
  // For the checks and to show someone: ?comb=spike, until the player chooses, or a reset.
  let asked = STYLES.indexOf(new URLSearchParams(location.search).get('comb'));
  let started = false;
  /** The button says what it combs now. */
  const name = () => void (it.actionKey = `action.comb.${STYLES[style]}`);
  return {
    actionKey: 'action.comb.part',
    action() {
      asked = -1;
      style = (style + 1) % STYLES.length;
      name();
      game.events.emit('act', { id: it.id, what: 'style', by: 'player' });
    },
    /** More for `applyCare`. */
    held: () => void (started = true),
    idle: () => void (started = true),
    how: () => ({ style: STYLES[style] }),
    lay(own) {
      // The first one is at the start; what is saved comes after it, and the address goes before that.
      if (started && !own) asked = -1;
      style = asked >= 0 ? asked : Math.max(0, STYLES.indexOf(own?.style));
      name();
    },
    save: () => (style ? { style: STYLES[style] } : undefined),
  };
}

export const COMB = {
  id: 'comb',
  nameKey: 'object.comb',
  category: 'brushing',
  home: 'mirror',
  desk: { x: -14, z: -9 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    // By its handle, the teeth away from the palm.
    hold: { one: holdBy({ point: [3, 0, -0.65], at: [-1.2, 2.6, -2.6], x: [0.8, -0.6, 0], up: [-0.54, -0.72, -0.43] }) },
    depthBias: 0.6,
  },
  pickRadius: 3.8,
  rest: REST,
  footprint: { half: [5.7, 1.8] },
  build: buildComb,
  behave,
  tip: [-2.4, 0, 1],
  tipRadius: 2.2,
  needs: null,
  takes: null,
  gives: null,
  closeWork: { lift: 0.2 },
  use: { kind: 'comb', rate: 1, zone: 'hair', rub: true },
};
