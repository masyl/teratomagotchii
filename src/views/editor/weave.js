import { createBody, prove } from '../../body/index.js';
import { crossings } from '../../body/mesh.js';
import { overlapping } from '../../body/recipe.js';
import { contactOf } from '../real/contact.js';
import { growHair } from '../real/hair/grow.js';

/** What takes long about a body that is being changed (docs/VIEWS.md, editor): worker.js does it beside the page. Pure: no three.js. */

/** The coarse one: about ten thousand triangles. */
const ROUGH = { edge: 0.8, lips: 4 };
/** Of its hairs: how many at the most, and how fine the sheets are that they are laid on, cm. */
const FEW = { most: 700, step: 0.26 };

export const WORK = {
  /** His skin at once, coarse, and all that the page needs to make the same body itself. wrong: two of his parts share skin. */
  rough({ recipe, inside, nodes }) {
    const body = createBody(recipe, { inside, rough: ROUGH });
    const mesh = body.rough;
    return { measured: body.measured, mesh: { ...mesh, contact: contactOf(mesh.position, body.box) }, wrong: overlapping(body.caps), hair: growHair({ body, nodes, ...FEW }) };
  },
  tufts: ({ recipe, inside, nodes, measured, web }) => growHair({ body: createBody(recipe, { inside, measured, web }), nodes, ...FEW }),
  /** contact: what he keeps from the ground, for ground.js. */
  mesh({ recipe, inside, measured, web, edge }) {
    const body = createBody(recipe, { inside, measured, web });
    const mesh = body.mesh({ edge });
    return { ...mesh, contact: contactOf(mesh.position, body.box) };
  },
  hair: ({ recipe, inside, measured, web, nodes, most }) => growHair({ body: createBody(recipe, { inside, measured, web }), nodes, most }),
  /** Whether his skin goes through itself, on the coarse one. */
  crossed: ({ web: { position, index } }) => crossings(Array.from({ length: position.length / 3 }, (_, i) => Array.from(position.subarray(i * 3, i * 3 + 3))), index, 1).length > 0,
  proved: ({ recipe }) => prove(recipe).wrong,
};
