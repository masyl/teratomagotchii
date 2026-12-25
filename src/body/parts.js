import { RADIUS } from './globe.js';

/**
 * What he has on him and in him (docs/BODY.md part 2.2). Every part is `{ id, kind, at: [az, el], depth, turn, size, grown, … }`:
 * depth in %, 0 on the skin, 100 at his middle; turn in degrees, against the clock seen from outside; size in cm, from its middle to
 * its farthest point; grown 0..1, how far it has developed.
 *
 * lift: at depth 0 its middle stands so much of its size above the skin.
 * most: how deep it may lie. sizes: least and most, cm. hole: it opens the skin (holes.js). lids: skin that closes over it.
 * collar: how high the skin stands round it, of its size. more: the numbers and words only this kind has: [least, most] or a list of words.
 */
export const KINDS = {
  eye: { lift: 0.55, most: 100, sizes: [0.3, 2.1], lids: true, more: { open: [0, 1], lid: [0.04, 0.3], iris: ['brown', 'grey', 'green', 'blue', 'milk', 'black'], wide: [0.4, 0.85], pupil: [0.2, 0.9], cloud: [0, 1], aimX: [-40, 40], aimY: [-40, 40] } },
  mouth: { lift: 0, most: 0, sizes: [0.4, 2.6], hole: true, more: { open: [0, 1], gape: [0.1, 3], deep: [0.3, 5], lip: [0.03, 0.6], curve: [-0.8, 0.8], tooth: [-0.8, 0.8] } },
  orifice: { lift: 0, most: 0, sizes: [0.12, 1.6], hole: true, more: { open: [0, 1], gape: [0.1, 3], deep: [0.2, 5], lip: [0.03, 0.6], curve: [-0.8, 0.8] } },
  tooth: { lift: 0.45, most: 100, sizes: [0.12, 1.1], collar: 0.3, more: { shape: ['peg', 'molar', 'shard'] } },
  bone: { lift: 0.3, most: 100, sizes: [0.2, 3], collar: 0.15, more: { shape: ['knob', 'splinter', 'rib'] } },
  nail: { lift: 0.16, most: 100, sizes: [0.12, 0.9], more: { shape: ['flat', 'curl'] } },
  hair: { lift: 0, most: 100, sizes: [0.3, 5], more: { length: [0.1, 9], thick: [0, 1], comb: [-180, 180], dark: [0, 1], stand: [0, 1] } },
  scar: { lift: 0, most: 0, sizes: [0.2, 6], more: { stitches: [0, 30], age: [0, 1], bend: [-1, 1] } },
  thing: { lift: 0.5, most: 100, sizes: [0.1, 2.2], collar: 0.1, more: { what: ['button', 'bead', 'coin', 'pea', 'marble', 'screw', 'ear', 'hat', 'nose'], how: ['plugged', 'swallowed'] } },
};

/** How far under the skin a part's middle is, cm; under 0 it is out of him. */
export const sunkOf = ({ kind, depth = 0, size }, inside = false) => (inside ? (100 - depth) / 100 : depth / 100) * RADIUS - (inside ? 0 : KINDS[kind].lift * size);

/** From here on, of its size under the skin, the skin closes over an eye; before, it lies on him, bare. */
export const LIDDED = 0.05;

/** Flesh over it through which a light still draws its edge, cm; and up to where it is a soft shadow. */
export const SHOWS = { sharp: 0.9, soft: 3.2 };

/**
 * How a part is to be seen: 'outside' (on him, all of it), 'on' (more than half of it), 'half' (the skin comes up round it, or closes
 * over it as a lid), 'under' (nothing on the skin says so; a light through him draws it), 'deep' (a light shows a blur, down to
 * SHOWS.soft, and then nothing; it shows when he is inside out).
 */
export function seenOf(part, inside = false) {
  const { size, kind } = part;
  const sunk = sunkOf(part, inside);
  if (KINDS[kind].most === 0) return inside ? 'deep' : 'on';
  if (inside && kind === 'hair' && (part.depth ?? 0) === 0) return 'deep';
  if (sunk < -0.5 * size) return 'outside';
  if (sunk < LIDDED * size) return 'on';
  if (sunk < size) return 'half';
  return sunk < size + SHOWS.sharp ? 'under' : 'deep';
}
