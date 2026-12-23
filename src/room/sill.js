import * as THREE from 'three';
import { bar, box, group, leaf, place, prism, speckle } from '../scene/parts.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { WINDOW } from './plan.js';
import { SILL, SILL_PROPS } from './sillPlan.js';

/**
 * The sill of the window (ARCHITECTURE §10.4), in the frame of its wall: a deep painted board that goes out over the radiator, and what
 * always stands on it, two things that grow. The window itself is in shell.js.
 */

const [X0, X1] = WINDOW.x;
const TOP = WINDOW.y[0];

/** Blue-grey paint, old: scratches, chips down to the white under it and to the wood. What is pale stands out on it. */
const paint = () =>
  speckle('#646d90', [['#5b6486', 60, 9, 1], ['#6f799b', 46, 7, 1], ['#b4b2c0', 9, 2, 1], ['#80664f', 5, 2, 1]], { size: [96, 48], seed: 12 });

/** The stone of an avocado on three toothpicks, over an old mustard glass with a duck: it has a root and a first leaf. */
function stone() {
  const pit = place(new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), worldMaterial({ color: '#8c5a35' })), [0, 5.9, 0]);
  pit.scale.y = 1.2;
  return group(
    'avocado',
    prism([2.6, 2.2, 5], '#8fb6c4', { sides: 10 }),
    prism([2.65, 2.45, 1.6], '#e0b64c', { at: [0, 1.6, 0], sides: 10 }),
    prism([2.2, 2.2, 0.2], '#5f8a9c', { at: [0, 4.9, 0], sides: 10 }),
    pit,
    ...[0, 120, 240].map((a) => place(bar([0, 0, 0], [3.7, 0.1, 0], 0.35, '#e8d3a0'), [Math.cos((a * Math.PI) / 180) * 1.85, 5.6, Math.sin((a * Math.PI) / 180) * 1.85], [0, -a, 0])),
    bar([0, 8, 0], [0.4, 12.6, 0], 0.5, '#8a9a4a'),
    place(leaf(3.4, 1.7, '#7fb04e', 0.5), [0.4, 12.4, 0], [0, 25, 20]),
    place(leaf(2.8, 1.5, '#69a048', 0.5), [0.4, 11.8, 0], [0, 190, 20]),
  );
}

/** `plant`: the model of the geranium (plant.js). → { group }. */
export function buildSill(plant) {
  const deep = WINDOW.deep + SILL.out;
  const props = { plant, avocado: stone() };
  for (const { id, at: [x, z] } of SILL_PROPS) place(props[id], [SILL.at[0] + x, TOP, SILL.at[1] + z], [0, id === 'plant' ? 20 : -30, 0]);
  return {
    group: group(
      'sill',
      box([X1 - X0 + 7, 3, deep], paint(), { at: [(X0 - 5 + X1 + 2) / 2, TOP - 1.5, SILL.out - deep / 2], cm: 0.8 }),
      // Two iron brackets under the part that stands out.
      ...[X0 + 14, (X0 + X1) / 2, X1 - 12].map((x) => bar([x, TOP - 14, 1], [x, TOP - 3, SILL.out - 3], 1.6, '#4a3f58')),
      ...Object.values(props),
    ),
  };
}
