import { createBody } from '../../body/index.js';
import { websOf } from '../../body/web.js';

/** The skin of the shared body as the pixel 3D needs it (docs/BODY.md part 7.7): made once, in maker.js beside the page. Pure: no three.js. */

/** What a mouth looks like at so many steps from as his recipe has it to wide open. */
export const STEPS = 6;
/** A wide open one is so much longer than the recipe's; and as high as the ring round it leaves room for. */
const LONGER = 1.12;
const ROOM = 0.5;

/** Him inside out: the same body, and his mouth shut, which is only a seam there. */
export const createInside = (recipe, how = {}) =>
  createBody({ ...recipe, parts: recipe.parts.map((part) => (part.kind === 'mouth' ? { ...part, open: 0 } : part)) }, { ...how, inside: true });

/** The normal of each spot, from the triangles round it. */
export function normalsOf(position, index, out = new Float32Array(position.length)) {
  out.fill(0);
  for (let f = 0; f < index.length; f += 3) {
    const [a, b, c] = [index[f] * 3, index[f + 1] * 3, index[f + 2] * 3];
    const [ux, uy, uz] = [position[b] - position[a], position[b + 1] - position[a + 1], position[b + 2] - position[a + 2]];
    const [vx, vy, vz] = [position[c] - position[a], position[c + 1] - position[a + 1], position[c + 2] - position[a + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) {
      out[i] += x;
      out[i + 1] += y;
      out[i + 2] += z;
    }
  }
  for (let i = 0; i < out.length; i += 3) {
    const long = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
    out[i] /= long;
    out[i + 1] /= long;
    out[i + 2] /= long;
  }
  return out;
}

/** How a hole is at `share` 0 … 1 of the way open: → { half, high }, cm, half its length and half its height; `hole`: its cap as the recipe has it. */
export function opened({ half, gape, open, reach }, share) {
  const high = (gape / 2) * open;
  return { half: half * (1 + (LONGER - 1) * share), high: high + Math.max(0, ROOM * reach - high) * share };
}

/**
 * → { measured, mesh, normal, held, heldNormal, mouths }: body.mesh() with about so many triangles, and its normals; the same as nothing is under him; and
 * inside: inside out; for each mouth { id, spots, position, normal }: how far its spots go from those of the mesh, at each of STEPS steps, one after the other.
 */
export function makeSkin({ recipe, triangles, inside = false }) {
  const body = inside ? createInside(recipe) : createBody(recipe);
  const mesh = body.mesh({ ...websOf(triangles, body.caps), thickness: false });
  const list = () => new Float32Array(mesh.position.length);
  const made = { measured: body.measured, mesh, normal: list(), held: list(), heldNormal: list(), mouths: null };
  lie(made, body);
  holdSkin(made, body);
  made.mouths = mouthsOf(made, body);
  return made;
}

/** The same skin for another shape with the same kinds of parts (`fitsWeb`), in place: `body` is that one. card: as body.fit() takes it. Its mouths are null: mouthsOf() makes them when one opens; and `isHeld` is false: holdSkin(). */
export function fitSkin(made, body, card = null) {
  body.fit(made.mesh, card);
  made.mouths = null;
  made.isHeld = false;
  lie(made, body);
}

/** How his spots lie when nothing is under him, into `held` and `heldNormal`: after fitSkin() only when somebody picks him up. */
export function holdSkin(made, body) {
  const { mesh: { position, index }, held, heldNormal } = made;
  for (let i = 0; i < position.length; i += 3) held.set(body.lifted([position[i], Math.max(position[i + 1], 0), position[i + 2]]), i);
  normalsOf(held, index, heldNormal);
  made.isHeld = true;
}

const spotIn = (globe) => (i, cap) => globe[i * 3] * cap.dir[0] + globe[i * 3 + 1] * cap.dir[1] + globe[i * 3 + 2] * cap.dir[2] > cap.cos;

/** All that follows from where its spots are. */
function lie(made, body) {
  const { mesh, normal } = made;
  const { position, globe, rim, index, count } = mesh;
  normalsOf(position, index, normal);
  // Behind an eye two caps have each a rim of their own: the one of a lid is told from that of a lip by its sign.
  const at = spotIn(globe);
  for (const cap of body.caps) if (cap.type !== 'hole') for (let i = 0; i < count; i++) if (at(i, cap)) rim[i] *= -1;
}

/** How far the spots of each of his mouths go when it opens. */
export function mouthsOf({ mesh, normal }, body) {
  const { position, globe, index, count } = mesh;
  const at = spotIn(globe);
  return body.inside ? [] : body.caps.filter((cap) => cap.part.kind === 'mouth').map((cap) => {
    const spots = Uint32Array.from(Array.from({ length: count }, (_, i) => i).filter((i) => at(i, cap)));
    const dirs = new Float32Array(spots.length * 3);
    spots.forEach((i, n) => dirs.set(globe.subarray(i * 3, i * 3 + 3), n * 3));
    const asIs = { half: cap.half, gape: cap.gape, open: cap.open, reach: cap.reach };
    const made = { id: cap.id, spots, position: new Float32Array(spots.length * 3 * STEPS), normal: new Float32Array(spots.length * 3 * STEPS) };
    const whole = Float32Array.from(position);
    for (let step = 0; step < STEPS; step++) {
      const share = step / (STEPS - 1);
      const { half, high } = opened(asIs, share);
      const open = asIs.open + (1 - asIs.open) * share;
      Object.assign(cap, { half, open, gape: (2 * high) / (open || 1) });
      const moved = body.many(dirs);
      spots.forEach((i, n) => whole.set(moved.subarray(n * 3, n * 3 + 3), i * 3));
      const turned = normalsOf(whole, index);
      spots.forEach((i, n) => {
        for (let k = 0; k < 3; k++) {
          const o = (step * spots.length + n) * 3 + k;
          made.position[o] = whole[i * 3 + k] - position[i * 3 + k];
          made.normal[o] = turned[i * 3 + k] - normal[i * 3 + k];
        }
      });
    }
    Object.assign(cap, asIs);
    return made;
  });
}

/** Its arrays, to hand over. */
export const buffersOf = (made) => [...new Set([made, made.mesh, made.mesh.web, ...made.mouths].flatMap((part) => Object.values(part)).filter(ArrayBuffer.isView).map(({ buffer }) => buffer))];
