import { createBody, prove } from '../../body/index.js';
import { contactOf } from '../real/contact.js';
import { growHair } from '../real/hair/grow.js';

/** What takes long about a body that is being changed (docs/VIEWS.md, editor): worker.js does it beside the page. Pure: no three.js. */

/** How fine the sheets are that his hairs are laid on while his hair changes, cm. */
const SOON = 0.26;

const bodyOf = ({ recipe, inside, measured }) => createBody(recipe, { inside, measured });
/** What is known of a shape only when all of it is there: how thick he is behind each spot, and what he keeps from the ground, for ground.js. */
const found = (body, mesh) => ({ thickness: body.thicken(mesh), contact: contactOf(mesh.position, body.box) });

export const WORK = {
  /** His skin; measured: what the page needs to make the same body itself. */
  mesh({ how, ...of }) {
    const body = bodyOf(of);
    const mesh = body.mesh({ ...how, thickness: false });
    return { measured: body.measured, mesh: { ...mesh, ...found(body, mesh) } };
  },
  rest: ({ mesh, ...of }) => found(bodyOf(of), mesh),
  hair: ({ nodes, most, isSoon, ...of }) => growHair({ body: bodyOf(of), nodes, most, ...(isSoon && { step: SOON }) }),
  proved: ({ recipe }) => prove(recipe).wrong,
};
