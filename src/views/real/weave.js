import { createBody } from '../../body/index.js';
import { contactOf } from './contact.js';
import { growHair } from './hair/grow.js';
import { mostOf } from './hair/most.js';

/** What is known of a shape only when all of it is there (`rest`; measured: of his body, mesh: { position, normal }): how thick he is behind each spot, and what he keeps from the ground. */
const rest = (body, mesh) => ({ thickness: body.thicken(mesh), contact: contactOf(mesh.position, body.box) });

/** His skin as triangles (`mesh`), or where his hairs grow (`hair`), or the `rest`: weaver.js does it beside the page, and scene.js in it where no worker comes up. */
export function weave({ what, recipe, inside, web, nodes, hairs, measured = null, mesh = null }) {
  const body = createBody(recipe, { inside, measured });
  if (what === 'rest') return rest(body, mesh);
  return what === 'mesh' ? body.mesh(web) : growHair({ body, nodes, most: mostOf(hairs) });
}
