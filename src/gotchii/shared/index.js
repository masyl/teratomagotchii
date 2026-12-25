import { createBody } from '../../body/index.js';
import recipe from '../../body/first/round.js';
import { Color } from 'three';
import { PALETTE } from '../../palette.js';
import { cardOf } from '../../body/card.js';
import { fitsWeb } from '../../body/web.js';
import { createInside, fitSkin, makeSkin } from './make.js';
import { createSharedFace } from './face.js';
import { createSharedHair } from './hair.js';
import { createSharedShape } from './shape.js';
import { createSharedSkin } from './skin.js';

/**
 * Gotchii of the pixel 3D from the shared body (docs/BODY.md part 7.7): the same shape, parts and soft material as in 3D realism, in the pixel game's own light, colours and
 * dots. Any recipe will do. It takes the place of shape.js, of the skin of body.js and of face.js, with their interfaces: index.js does not know which it has.
 */

function weave(order) {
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

/**
 * → { shape, eyes, createSkin(…), createLining(), createFace(…), createHair(…), become(recipe) }
 * become: he is that one from the next picture on (docs/BODY.md part 7.7): with the triangles that he has when it has the same kinds of parts, else with others, made here. isOther: whether
 * there are other meshes in his group since then, or other lists in one of them; for whoever asks to put back to false.
 */
export async function createModel({ triangles, hairs, of = recipe }) {
  let made = await weave({ recipe: of, triangles });
  let body = createBody(of, { measured: made.measured });
  const shape = createSharedShape(body);
  let [skin, hair, face] = [null, null, null];
  /** His inside: { skin, made, of: the recipe that it is of }, once it is there. */
  let lining = null;
  /** { next, body, from: the one before } of ask() */
  let asked = null;
  /** The same skin for another body, or another skin. */
  const refit = (old, next, order) => {
    if (!fitsWeb(old.mesh.web, next.caps)) return makeSkin(order);
    fitSkin(old, next, cardOf());
    return old;
  };
  /** Only what is seen is made: his inside when he is turned. */
  function turnInside() {
    if (lining.of === of) return;
    lining.of = of;
    const next = createInside(of, { like: lining.body });
    lining.made = refit(lining.made, next, { recipe: of, triangles, inside: true });
    lining.body = shape.inner = next;
    if (lining.skin.wear(lining.made, next)) model.isOther = true;
  }
  /** All that is drawn of a recipe: his hair is that of the game (hair.js). */
  const wordOf = ({ parts, ...recipe }) => JSON.stringify([recipe, parts.filter(({ kind }) => kind !== 'hair')]);
  const model = {
    isOther: false,
    get recipe() { return of; },
    /** As he is drawn now, for a hand that takes hold of him in the picture (src/views/editor/pixels.js); inner: inside out, once it is there. */
    get body() { return body; },
    get inner() { return lining?.body ?? null; },
    shape,
    /** For the bags under them, and what is kept off them: { dir, radius }. */
    eyes: shape.eyes,
    createSkin: (how) => (skin = createSharedSkin(shape, body, made, how)),
    /** His inside: until this is there it is the plain ball of body.js. */
    async createLining() {
      await whenIdle();
      const its = of;
      const inside = await weave({ recipe: its, triangles, inside: true });
      const inner = createInside(its, { measured: inside.measured });
      const own = createSharedSkin(shape, inner, inside, { plain: 1, lining: new Color(PALETTE.lining) });
      await untilStill(shape);
      shape.inner = inner;
      lining = { skin: own, made: inside, body: inner, of: its };
      return { ...own, update: (tones) => (turnInside(), own.update(tones)) };
    },
    createHair: (what) => (hair = createSharedHair(shape, body, hairs, what)),
    createFace: (tones) => (face = createSharedFace(shape, body, tones)),
    /** He is to become that one in the picture after this: the card begins with it (body.ask). */
    ask(next) {
      if (next === of || wordOf(next) === wordOf(of)) return;
      asked = { next, body: createBody(next, { like: body }), from: body };
      asked.body.ask(made.mesh, cardOf());
    },
    become(next = recipe) {
      const isSame = next === of || wordOf(next) === wordOf(of);
      of = next;
      if (isSame) return;
      body = asked?.next === next && asked.from === body ? asked.body : createBody(of, { like: body });
      asked = null;
      made = refit(made, body, { recipe: of, triangles });
      shape.become(body);
      const isOther = skin.wear(made, body);
      hair.become(body);
      if (face.become(body) || isOther) model.isOther = true;
    },
  };
  return model;
}
