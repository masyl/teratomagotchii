import { createBody } from '../../body/index.js';
import recipe from '../../body/first/round.js';
import { makeSkin } from './make.js';
import { createSharedFace } from './face.js';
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

/** → { shape, eyes, createSkin(…), createFace(…) } */
export async function createModel({ triangles, of = recipe }) {
  const making = made({ recipe: of, triangles });
  const body = createBody(of);
  const shape = createSharedShape(body);
  const skin = await making;
  return {
    recipe: of,
    shape,
    /** For the bags under them, and what is kept off them: { dir, radius }. */
    eyes: shape.eyes,
    createSkin: (how) => createSharedSkin(shape, skin, how),
    createFace: (tones) => createSharedFace(shape, body, tones),
  };
}
