import { createBody, prove } from '../../body/index.js';
import { crossings } from '../../body/mesh.js';
import { contactOf } from '../real/contact.js';
import { growHair } from '../real/hair/grow.js';

/** What takes long about a body that is being changed (docs/VIEWS.md, editor): worker.js does it beside the page. Pure: no three.js. */

/** The coarse one: seven to nine thousand triangles. */
const ROUGH = { edge: 1.1, lips: 4 };
/** Of its hairs: how many at the most, and how fine the sheets are that they are laid on, cm. */
const FEW = { most: 700, step: 0.26 };

export const WORK = {
  /** His skin at once, coarse, and all that the page needs to make the same body itself. */
  rough({ recipe, inside, nodes }) {
    const body = createBody(recipe, { inside });
    const mesh = body.mesh({ ...ROUGH, thickness: false });
    mesh.thickness = createBody(recipe, { inside, measured: body.measured, web: mesh }).thicken(mesh);
    return { measured: body.measured, mesh: { ...mesh, contact: contactOf(mesh.position, body.box) }, hair: growHair({ body, nodes, ...FEW }) };
  },
  tufts: ({ recipe, inside, nodes, measured, web }) => growHair({ body: createBody(recipe, { inside, measured, web }), nodes, ...FEW }),
  /** contact: what he keeps from the ground, for ground.js. */
  mesh({ recipe, inside, measured, web, how }) {
    const body = createBody(recipe, { inside, measured, web });
    const mesh = body.mesh(how);
    return { ...mesh, contact: contactOf(mesh.position, body.box) };
  },
  hair: ({ recipe, inside, measured, web, nodes, most }) => growHair({ body: createBody(recipe, { inside, measured, web }), nodes, most }),
  /** What is known of a shape only when all of it is there: how thick he is behind each spot, and what he keeps from the ground. */
  rest({ recipe, inside, measured, web, mesh }) {
    const body = createBody(recipe, { inside, measured, web });
    return { thickness: body.thicken(mesh), contact: contactOf(mesh.position, body.box) };
  },
  /** Whether his skin goes through itself, on the coarse one. */
  crossed({ recipe, inside, measured, web: { globe, index } }) {
    const flat = createBody(recipe, { inside, measured }).many(globe);
    return crossings(Array.from({ length: flat.length / 3 }, (_, i) => Array.from(flat.subarray(i * 3, i * 3 + 3))), index, 1).length > 0;
  },
  proved: ({ recipe }) => prove(recipe).wrong,
};
