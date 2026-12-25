import { SHAPES } from '../../../body/first/index.js';
import { createBody } from '../../../body/index.js';
import { bodyWith, withHair } from '../../real/hair/his.js';
import { webOf } from '../../real/common.js';
import { weave as weaveHere } from '../../real/weave.js';

/**
 * Gotchii of the zoo in 3D realism: his body, his skin as triangles and his hairs, worked out beside the page by the worker of the view `real`. Asked for again and again; only the
 * last that was asked for is told.
 */
export function createHim({ level, made: told }) {
  let worker = null;
  let count = 0;
  const waits = new Map();
  function weave(what, message) {
    if (!worker) {
      worker = new Worker(new URL('../../real/weaver.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        waits.get(data.id)?.(data);
        waits.delete(data.id);
      };
      worker.onerror = () => {
        for (const done of waits.values()) done({ error: 'the worker did not start' });
        waits.clear();
      };
    }
    const id = ++count;
    return new Promise((done) => {
      waits.set(id, done);
      worker.postMessage({ id, what, ...message });
    }).then(({ made, error }) => {
      if (!error) return made;
      console.warn(`view zoo: ${error}; it is made in the page`);
      return weaveHere({ what, ...message });
    });
  }
  /** Of each way that he was: his flesh and his skin, which do not know of his hair. */
  const skins = new Map();
  let last = null;
  let isGone = false;
  /** shape: a name of SHAPES, or null with a `recipe`; inside: he is inside out; hair: `state.hair` → { body, mesh, seeds } once it is there, or null when another was asked for meanwhile */
  async function ask({ shape, recipe: his = null, inside, hair }) {
    const recipe = shape ? SHAPES[shape] : his;
    const cut = withHair(recipe, hair, { isMine: !shape });
    const key = `${shape} ${inside} ${cut.key}`;
    if (key === last) return null;
    last = key;
    const about = { inside, web: webOf(level), nodes: level.segments + 1, hairs: level.hairs };
    const skin = `${shape} ${inside}`;
    if (!skins.has(skin)) skins.set(skin, { body: createBody(recipe, { inside }), mesh: weave('mesh', { recipe, ...about }) });
    const { body, mesh } = skins.get(skin);
    const made = { body: cut.key ? bodyWith(body, cut.recipe) : body, mesh: await mesh, seeds: { hair: await weave('hair', { recipe: cut.recipe, ...about }) } };
    return isGone || last !== key ? null : made;
  }
  return {
    ask,
    /** He is asked for and told when he is another. */
    be: (what) => ask(what).then((made) => made && told(made)),
    get key() {
      return last;
    },
    dispose() {
      isGone = true;
      worker?.terminate();
    },
  };
}
