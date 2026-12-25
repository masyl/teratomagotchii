import { createBody } from '../../body/index.js';
import { growHair } from './hair/grow.js';
import { mostOf } from './hair/most.js';

/** His skin as triangles (`mesh`), or where his hairs grow (`hair`): weaver.js does it beside the page, and scene.js in it where no worker comes up. */
export function weave({ what, recipe, inside, edge, nodes, hairs }) {
  const body = createBody(recipe, { inside });
  return what === 'mesh' ? body.mesh({ edge }) : growHair({ body, nodes, most: mostOf(hairs) });
}
