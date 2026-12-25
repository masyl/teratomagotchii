import { createBody } from '../../body/index.js';
import recipe from '../../body/first/round.js';
import { Color } from 'three';
import { PALETTE } from '../../palette.js';
import { createInside, makeSkin } from './make.js';
import { createSharedFace } from './face.js';
import { createSharedHair } from './hair.js';
import { createSharedShape } from './shape.js';
import { createSharedSkin } from './skin.js';

/**
 * Gotchii of the pixel 3D from the shared body (docs/BODY.md part 7.7): the same shape, parts and soft material as in 3D realism, in the pixel game's own light, colours and
 * dots. Any recipe will do. It takes the place of shape.js, of the skin of body.js and of face.js, with their interfaces: index.js does not know which it has.
 */

function made(order) {
  return new Promise((resolve) => {
    const here = () => resolve(makeSkin(order));
    let worker;
    try {
      worker = new Worker(new URL('./maker.js', import.meta.url), { type: 'module' });
    } catch {
      return here();
    }
    worker.onmessage = ({ data }) => {
      worker.terminate();
      if (data.made) resolve(data.made);
      else here();
    };
    worker.onerror = () => {
      worker.terminate();
      here();
    };
    worker.postMessage(order);
  });
}

/** When there is nothing else to do: the first picture does not wait for it. */
const whenIdle = () => new Promise((resolve) => (window.requestIdleCallback ? requestIdleCallback(resolve, { timeout: 3000 }) : setTimeout(resolve, 300)));

/** Not in the middle of a turn. */
const untilStill = async (shape) => {
  while (shape.turning) await new Promise((resolve) => setTimeout(resolve, 100));
};

/** → { shape, eyes, createSkin(…), createLining(), createFace(…), createHair(…) } */
export async function createModel({ triangles, hairs, of = recipe }) {
  const skin = await made({ recipe: of, triangles });
  const body = createBody(of, { measured: skin.measured });
  const shape = createSharedShape(body);
  return {
    recipe: of,
    shape,
    /** For the bags under them, and what is kept off them: { dir, radius }. */
    eyes: shape.eyes,
    createSkin: (how) => createSharedSkin(shape, skin, how),
    /** His inside: until this is there it is the plain ball of body.js. */
    async createLining() {
      await whenIdle();
      const inside = await made({ recipe: of, triangles, inside: true });
      const lining = createSharedSkin(shape, inside, { plain: 1, lining: new Color(PALETTE.lining) });
      const inner = createInside(of, { measured: inside.measured });
      await untilStill(shape);
      shape.inner = inner;
      return lining;
    },
    createHair: (what) => createSharedHair(shape, body, hairs, what),
    createFace: (tones) => createSharedFace(shape, body, tones),
  };
}
