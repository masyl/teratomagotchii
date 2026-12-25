import { createBody, prove } from '../../body/index.js';
import { crossings } from '../../body/mesh.js';
import { contactOf } from '../real/contact.js';
import { growHair } from '../real/hair/grow.js';

/** What takes long about a body that is being changed (docs/VIEWS.md, editor): worker.js does it beside the page. Pure: no three.js. */

/** How fine the sheets are that his hairs are laid on while his hair changes, cm. */
const SOON = 0.26;
/** The triangles on which it is looked whether he goes through himself. */
const CROSSED = { rows: 18, fine: 1 };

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
  /** Whether his skin goes through itself. */
  crossed(of) {
    const { position, index } = bodyOf(of).mesh({ ...CROSSED, thickness: false });
    const points = Array.from({ length: position.length / 3 }, (_, i) => Array.from(position.subarray(i * 3, i * 3 + 3)));
    return crossings(points, index.filter((_, i) => index[i - (i % 3)] !== index[i - (i % 3) + 1]), 1).length > 0;
  },
  proved: ({ recipe }) => prove(recipe).wrong,
};
