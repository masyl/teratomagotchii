import { FLAT } from './shapes.js';

const D2R = Math.PI / 180;
/** Height of the palm centre (the anchor) over the heel of the hand (u): the hinge turns about the heel. */
const HEEL = 31;
/**
 * Half the palm-centre distance when two CLAP hands touch (u), measured on the rig (the surface gap
 * along the palm's normal at the strike): thumbs and every finger meet within ±0.6 u, the hollows of
 * the palms 4 u apart. A thumb change moves the skinned palm centre: measure again after one.
 */
export const CLAP_CONTACT = 6.6;

/**
 * A clapping hand: FLAT cupped a touch at the knuckles (the fingers meet the other hand's too), the
 * thumb laid along the index so the two thumbs only touch (laid further back, a crease shows at the heel).
 */
export const CLAP = {
  ...FLAT,
  thumb_cmc: [4, -4, -30],
  thumb_mcp: [-2, 0, 0],
  thumb_ip: [-4, 0, 0],
  index_mcp: [13, -8, 0],
  index_pip: [4, 0, 0],
  middle_mcp: [9, -2, 0],
  middle_pip: [4, 0, 0],
  ring_mcp: [5, 5, 0],
  ring_pip: [4, 0, 0],
  pinky_mcp: [3, 12, 0],
  pinky_pip: [4, 0, 0],
};

/**
 * Both hands of a clapping duet, from a rhythm and a few amplitudes (the clapping duets).
 *
 * The pair is turned toward the viewer like 👏: our hand behind with its palm to the viewer, the
 * helping hand in front showing its back, the palms parallel and facing each other along
 * n = (cos face, 0, −sin face) (from the helper to us). Each beat the hands come apart to an apex,
 * along n and opened like a book about the heels by `hinge` (a tilt in the screen plane: the
 * fingertips part first; a pitch would turn a wrist's end to the viewer), then strike back together,
 * accelerating, at the beat: palms parallel, `contact` u each side of the meeting line (the measured
 * touch), held `hold` s. After the last beat they part to a relaxed `end` and the duet takes them home.
 *
 * Options (u, s, degrees; `open`, `hinge` and `bob` may be fn(beat index)):
 *   beats    strike times, ascending; the first key (both apart) is at `start`
 *   face     turn of the pair toward the viewer (0: edge-on)
 *   centre   [x, y] of the meeting point at a strike (the palm centres either side of it)
 *   contact  half the palm-centre distance at a strike
 *   open     half the palm-centre distance at the apex, before the hinge (which parts the fingertips more)
 *   lead     share of the opening our hand moves (0.5: both alike)
 *   hinge    tilt of each hand at the apex, fingertips apart
 *   apex     where the apex falls between two strikes (0–1 of the interval)
 *   hold     contact hold at each strike
 *   shape    { strike, apex, end } handshapes (joints objects)
 *   inEase / outEase   into the strike / out of it to the apex
 *   bob      fn(i, apex) → [dx, dy]: the pair moved at beat i's strike (apex false) or apex (true)
 *   end      { hold, after, open, hinge, ease } the release after the last strike (`hold`: the
 *            last contact held longer)
 */
export function clapHands({
  beats,
  start = 0.3,
  face = 30,
  centre = [0, -12],
  contact = CLAP_CONTACT,
  open = 16,
  lead = 0.55,
  hinge = 12,
  apex = 0.45,
  hold = 0,
  shape = {},
  inEase = 'quadIn',
  outEase = 'cubicOut',
  bob = null,
  end = {},
} = {}) {
  const f = face * D2R;
  const n = [Math.cos(f), -Math.sin(f)];
  const value = (v, i) => (typeof v === 'function' ? v(i) : v);
  const strike = shape.strike ?? CLAP;
  const apexShape = shape.apex ?? strike;
  const endShape = shape.end ?? apexShape;
  const round = (v) => Math.round(v * 100) / 100;

  const hand = (side) => {
    const share = side > 0 ? lead : 1 - lead;
    /** Root: our hand's palm to the viewer by `face`, the helper's back (its root read in its mirror). */
    const root = (tilt) => [0, 90 + side * face, -tilt];
    /** Anchor: `apart` u of opening (our share) out along n, the hinge about the heel, the bob. */
    const at = (i, apart, tilt, isApex) => {
      const d = contact + 2 * share * apart;
      const a = tilt * D2R;
      const [bx, by] = bob ? bob(i, isApex) : [0, 0];
      return [round(centre[0] + bx + side * (d * n[0] + HEEL * Math.sin(a))), round(centre[1] + by - HEEL * (1 - Math.cos(a))), round(side * d * n[1])];
    };
    const keys = [];
    beats.forEach((t, i) => {
      const from = i === 0 ? null : beats[i - 1] + hold;
      const tilt = value(hinge, i);
      const apexKey = { t: i === 0 ? start : round(from + (t - from) * apex), ease: i === 0 ? 'cubicOut' : outEase, root: root(tilt), at: at(i, value(open, i) - contact, tilt, true) };
      if (i === 0 || apexShape !== strike) apexKey.shape = apexShape;
      const strikeKey = { t, ease: inEase, root: root(0), at: at(i, 0, 0, false) };
      if (apexShape !== strike) strikeKey.shape = strike;
      const held = hold + (i === beats.length - 1 ? (end.hold ?? 0) : 0);
      if (held) strikeKey.hold = held;
      keys.push(apexKey, strikeKey);
    });
    const last = beats.length - 1;
    const tilt = end.hinge ?? value(hinge, last);
    const rest = { t: round(beats[last] + hold + (end.hold ?? 0) + (end.after ?? 0.3)), ease: end.ease ?? 'cubicOut', root: root(tilt), at: at(last, (end.open ?? value(open, last)) - contact, tilt, true) };
    if (endShape !== strike) rest.shape = endShape;
    keys.push(rest);
    return { anchor: 'palm_center', keys };
  };
  return { right: hand(1), left: hand(-1) };
}

/**
 * Impact ticks on every strike, fanned up over the fingertips (`at`: [x, y] u around the meeting
 * point; fn(beat index) for one that moves). Only the poster's shows in the reduced-motion still.
 */
export function clapTicks(beats, { at = [0, 66], poster = null, ...tick } = {}) {
  return beats.map((t, i) => {
    const [x, y] = typeof at === 'function' ? at(i) : at;
    return { type: 'ticks', t, at: [x, y, 40], count: 3, fan: [55, 125], r0: 12, len: 9, grow: 5, life: 0.2, hold: 0.04, ...tick, still: poster != null && Math.abs(t - poster) < 1e-6 };
  });
}
