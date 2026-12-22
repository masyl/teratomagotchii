import * as THREE from 'three';
import { facingToQuaternion, quaternionToFacing } from '../rig/skeleton.js';

/*
 * The clasp is built side-on — our hand in front with its back to the viewer, the helping hand
 * behind, palm to palm, fingers pointing to screen-right and thumbs up — then the whole clasp is
 * turned (VIEW) so its knuckles come a little toward the viewer and its top tips forward: the back
 * of our hand, the helper's fingers hooked over our knuckles, and the two thumbs standing side by
 * side on top, ours on the left.
 *
 * The rig's fingers are too short to reach round the back of the other hand, and fingers that
 * interlace through each other leave intersections the ink cannot draw. So nothing the viewer sees
 * goes through anything: the palms do not press into each other (the helper's is held just off
 * ours), the helper's hand sits a finger further toward the fingertips, so its fingers come up just
 * past our curled ones and hook over our knuckles, and our fingers curl into its palm behind our
 * hand, out of sight.
 */

const D2R = Math.PI / 180;
/** Turn of the side-on clasp: its top tipped 30° forward, its knuckles 30° toward the viewer. */
const VIEW = new THREE.Quaternion().setFromEuler(new THREE.Euler(30 * D2R, -30 * D2R, 0, 'XYZ'));
/** The helping hand's root is read in its mirror: the same turn, conjugated by the mirror. */
const VIEW_LEFT = new THREE.Quaternion(VIEW.x, -VIEW.y, -VIEW.z, VIEW.w);

/** A side-on root turned by VIEW (side: 1 ours, −1 the helper's). */
function turned(root, side) {
  const q = facingToQuaternion(root).premultiply(side > 0 ? VIEW : VIEW_LEFT);
  return quaternionToFacing(q, [0, 0, 0], root).map((v) => Math.round(v * 100) / 100);
}
/** A side-on position (u around the meeting point) turned by VIEW. */
function turnedAt(at) {
  return new THREE.Vector3(...at).applyQuaternion(VIEW).toArray().map((v) => Math.round(v * 100) / 100);
}

/** Side-on roots: ours back to the viewer, the helper's palm to it; fingers to the right, thumbs up. */
const OURS = turned([0, 0, -90], 1);
const HELPERS = turned([0, 180, 90], -1);
/**
 * Palm centres, side-on: the helper's hand a finger (17 u) further toward the fingertips, so its
 * fingers rise just past our curled ones, 3 u lower and 1.5 u behind ours. Flush (palms touching,
 * level) its fingers lay on our knuckles with no depth break, and the ink left short white/blue
 * seams where they met our hand's edge; held off a little, every contact the viewer sees is inked.
 */
const OURS_AT = [-6, 0, 0];
const HELPERS_AT = [11, -3, -1.5];

/** Our fingers curl round into the helper's palm (behind our hand). */
const CLASP = {
  index_mcp: [90, 0, 0],
  index_pip: [90, 0, 0],
  index_dip: [20, 0, 0],
  middle_mcp: [90, 0, 0],
  middle_pip: [90, 0, 0],
  middle_dip: [20, 0, 0],
  ring_mcp: [90, 0, 0],
  ring_pip: [90, 0, 0],
  ring_dip: [20, 0, 0],
  pinky_mcp: [90, 0, 0],
  pinky_pip: [90, 0, 0],
  pinky_dip: [20, 0, 0],
};
/** The helper's fingers come up past our knuckles and hook over them, a little tighter. */
const HOOK = {
  index_mcp: [95, 0, 0],
  index_pip: [95, 0, 0],
  index_dip: [30, 0, 0],
  middle_mcp: [95, 0, 0],
  middle_pip: [95, 0, 0],
  middle_dip: [30, 0, 0],
  ring_mcp: [95, 0, 0],
  ring_pip: [95, 0, 0],
  ring_dip: [30, 0, 0],
  pinky_mcp: [95, 0, 0],
  pinky_pip: [95, 0, 0],
  pinky_dip: [30, 0, 0],
};
/** Coming in or letting go: fingers apart and half bent. */
const LOOSE = {
  index_mcp: [34, 10, 0],
  index_pip: [30, 0, 0],
  middle_mcp: [34, 2, 0],
  middle_pip: [30, 0, 0],
  ring_mcp: [34, -6, 0],
  ring_pip: [30, 0, 0],
  pinky_mcp: [34, -14, 0],
  pinky_pip: [30, 0, 0],
};

/**
 * The thumb at phase φ of the twiddle: standing up (spread 38° away from the index), it goes round
 * a cone — swung up and down at its base (spread), a little in and out across the clasp (flex) —
 * a little bent. The helper's goes the same round half a turn behind, which its mirror turns into
 * the other way round: the two lean toward each other and away in turn, one rising over the other
 * as they pass, in front and then behind, never through each other (6.7 u apart at the closest),
 * and both stand clear of the clasp the whole turn.
 */
function thumb(phi) {
  return {
    thumb_cmc: [-18 + 8 * Math.cos(phi), 38 + 22 * Math.sin(phi), 0],
    thumb_mcp: [10, 0, 0],
    thumb_ip: [14, 0, 0],
  };
}

/** When the fingers are locked, the circling, and letting go. */
const LOCK = 0.62;
const SPIN = 0.74;
/** One turn of the thumbs (s); eight keys a turn. */
const TURN = 0.72;
const TURNS = 3;
const STEPS = 8;
const STOP = SPIN + TURN * TURNS;
const RELEASE = STOP + 0.2;

/** Where the helper passes, coming in and going out: under our hand and behind it. */
const UNDER = turnedAt([-30, -70, -46]);

/** Each hand's keys: in (the helper under and behind ours), locked, circling, letting go. */
function hand(side) {
  const ours = side > 0;
  const root = ours ? OURS : HELPERS;
  const home = ours ? OURS_AT : HELPERS_AT;
  const fingers = ours ? CLASP : HOOK;
  // The helper's thumb half a turn behind ours.
  const phase = ours ? 0 : Math.PI;
  // Apart along the palms' normal (side-on z), before locking and after letting go.
  const apart = (d) => turnedAt([home[0] + 4, home[1], home[2] + (ours ? d : -d)]);
  const keys = [];
  if (ours) keys.push({ t: 0.3, ease: 'cubicOut', shape: { ...LOOSE, ...thumb(phase) }, root, at: apart(16) });
  else {
    // From the left of the cursor, under our hand and round behind it.
    keys.push({ t: 0.2, ease: 'sineOut', shape: { ...LOOSE, ...thumb(phase) }, root, at: UNDER });
    keys.push({ t: 0.4, ease: 'sine', at: apart(16) });
  }
  keys.push({ t: LOCK, ease: 'cubicInOut', shape: { ...fingers, ...thumb(phase) }, at: turnedAt(home) });
  for (let k = 1; k <= TURNS * STEPS; k++) {
    const t = SPIN + (TURN * k) / STEPS;
    // The first and last steps ease in and out of the circling.
    const ease = k === 1 ? 'sineIn' : k === TURNS * STEPS ? 'sineOut' : 'linear';
    keys.push({ t: Math.round(t * 1000) / 1000, ease, joints: thumb(phase + (2 * Math.PI * k) / STEPS) });
  }
  keys.push({ t: RELEASE, ease: 'cubicInOut', shape: { ...LOOSE, ...thumb(phase) }, at: apart(14) });
  // The helper leaves the way it came, under our hand, so going home it never sweeps through it.
  if (!ours) keys.push({ t: RELEASE + 0.2, ease: 'sineIn', at: UNDER });
  return { anchor: 'palm_center', keys };
}

/**
 * Twiddling thumbs — bored, waiting: our hand and the helping hand clasp, the two thumbs chase
 * each other round and round, then the hands let go and go back to what they were doing.
 */
export default {
  id: 'twiddling-thumbs',
  label: 'Twiddling thumbs',
  glyph: '⏳',
  tags: ['wait', 'calm', 'playful'],
  description: 'Fingers locked, the two thumbs circling round each other: bored, waiting, nothing to do.',
  duration: RELEASE + 0.62,
  // A turn and a half: both thumbs up side by side over the clasp.
  poster: SPIN + TURN * 1.5,
  reduced: { hold: 1.4 },
  // The clasp is small: both hands play larger than the other duets'.
  scale: 2.1,
  right: hand(1),
  left: hand(-1),
  events: [
    { t: LOCK, type: 'contact' },
    { t: RELEASE, type: 'release' },
  ],
};
