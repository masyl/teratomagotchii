/** Which body the pixel 3D draws him with (docs/BODY.md part 7.7): that of src/gotchii/ alone, or the shared one, whose code is loaded only for it. */

export const BODIES = ['own', 'shared'];
/** Triangles of the shared skin, by how fine he is wanted. */
export const DETAILS = { low: 4000, medium: 12000, high: 30000 };
/** And of its hair: strands in all, to a lock at most, nodes to a strand. */
export const HAIRS = { low: { most: 210, each: 5, nodes: 5 }, medium: { most: 340, each: 9, nodes: 6 }, high: { most: 640, each: 16, nodes: 8 } };

const known = (value, list, otherwise) => (list.includes(value) ? value : otherwise);
export const bodyOf = (settings) => known(settings.get('body'), BODIES, 'own');
export const detailOf = (settings) => known(settings.get('detail'), Object.keys(DETAILS), 'medium');

let begun = null;
/** Begins to load it, while the code of the view is still coming (src/host/index.js). */
export function beginModel(settings, body) {
  begun = load(settings, body);
}
/** What was begun, once; else it begins now. */
export function loadModel(settings, body) {
  const model = begun ?? load(settings, body);
  begun = null;
  return model;
}

/** recipe: of `state.body`, when the game has one. → the shared model, ready to be drawn, or null for the other one: also when it cannot be made, which is said in the console. */
async function load(settings, { recipe } = {}) {
  if (bodyOf(settings) !== 'shared') return null;
  try {
    const [{ createModel }, { SHAPES }] = await Promise.all([import('./shared/index.js'), import('../body/first/index.js')]);
    // `first=slumps|rises|spreads|round` in the address, as in 3D realism: to look at one of those; the game keeps the body it has. (A view with a game of its own that says `first: null` is not looked at so.)
    const asked = settings.get('first') === null ? null : new URLSearchParams(globalThis.location?.search).get('first');
    const isFixed = Object.hasOwn(SHAPES, asked);
    return Object.assign(await createModel({ triangles: DETAILS[detailOf(settings)], hairs: HAIRS[detailOf(settings)], of: isFixed ? SHAPES[asked] : recipe }), { isFixed });
  } catch (err) {
    console.error('[ttg] the shared model of Gotchii failed, he is drawn as before:', err);
    return null;
  }
}
