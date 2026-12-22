import peace from './peace.js';
import fist from './fist.js';
import fuckYou from './fuck-you.js';
import stop from './stop.js';
import pointer from './pointer.js';
import callMe from './call-me.js';
import horns from './horns.js';
import pinched from './pinched.js';
import wave from './wave.js';
import raisedBack from './raised-back.js';
import splayed from './splayed.js';
import vulcan from './vulcan.js';
import loveYou from './love-you.js';
import pointUp from './point-up.js';
import pointRight from './point-right.js';
import pointLeft from './point-left.js';
import pointDown from './point-down.js';
import pointAtYou from './point-at-you.js';
import thumbsUp from './thumbs-up.js';
import thumbsDown from './thumbs-down.js';
import oncomingFist from './oncoming-fist.js';
import palmUp from './palm-up.js';
import rightwards from './rightwards.js';
import pinkyUp from './pinky-up.js';
import hookNine from './hook-nine.js';
import fingerGun from './finger-gun.js';
import loserL from './loser-l.js';
import threeFingerSalute from './three-finger-salute.js';
import cornaDown from './corna-down.js';
import pinchDrag from './pinch-drag.js';
import okHand from './ok-hand.js';
import pinching from './pinching.js';
import crossedFingers from './crossed-fingers.js';
import fingerHeart from './finger-heart.js';
import palmDown from './palm-down.js';
import leftwards from './leftwards.js';
import leftFacingFist from './left-facing-fist.js';
import rightFacingFist from './right-facing-fist.js';
import pushLeft from './push-left.js';
import pushRight from './push-right.js';
import thumbLeft from './thumb-left.js';
import thumbRight from './thumb-right.js';
import thumbPoint from './thumb-point.js';
import hitchhike from './hitchhike.js';
import southernSeven from './southern-seven.js';
import reversedV from './reversed-v.js';
import polishSalute from './polish-salute.js';
import threeThumb from './three-thumb.js';
import fourThumb from './four-thumb.js';
import shaka from './shaka.js';
import four from './four.js';
import foldTwo from './fold-two.js';
import foldThree from './fold-three.js';
import northernSeven from './northern-seven.js';
import downEight from './down-eight.js';
import crossTen from './cross-ten.js';
import aslA from './asl-a.js';
import aslB from './asl-b.js';
import aslC from './asl-c.js';
import aslD from './asl-d.js';
import aslE from './asl-e.js';
import aslF from './asl-f.js';
import aslG from './asl-g.js';
import aslH from './asl-h.js';
import aslI from './asl-i.js';
import aslJ from './asl-j.js';
import aslK from './asl-k.js';
import aslL from './asl-l.js';
import aslM from './asl-m.js';
import aslN from './asl-n.js';
import aslO from './asl-o.js';
import aslP from './asl-p.js';
import aslQ from './asl-q.js';
import aslR from './asl-r.js';
import aslS from './asl-s.js';
import aslT from './asl-t.js';
import aslU from './asl-u.js';
import aslV from './asl-v.js';
import aslW from './asl-w.js';
import aslX from './asl-x.js';
import aslY from './asl-y.js';
import aslZ from './asl-z.js';
import asl0 from './asl-0.js';
import asl1 from './asl-1.js';
import asl2 from './asl-2.js';
import asl3 from './asl-3.js';
import asl4 from './asl-4.js';
import asl5 from './asl-5.js';
import asl6 from './asl-6.js';
import asl7 from './asl-7.js';
import asl8 from './asl-8.js';
import asl9 from './asl-9.js';
import asl10 from './asl-10.js';
import lsqM from './lsq-m.js';
import lsqN from './lsq-n.js';
import lsqX from './lsq-x.js';
import aslYes from './asl-yes.js';
import aslNo from './asl-no.js';
import aslWhere from './asl-where.js';
import aslBye from './asl-bye.js';
import aslNeed from './asl-need.js';
import aslBathroom from './asl-bathroom.js';
import aslBlue from './asl-blue.js';
import aslYellow from './asl-yellow.js';
import aslMilk from './asl-milk.js';

/** Bind pose: back of the hand to the camera, fingers fanned, thumb flat. Not listed in the UI. */
export const REST_POSE = {
  id: 'rest',
  label: 'Rest',
  glyph: '🖐',
  hotspot: 'middle_tip',
  facing: 'back',
  root: [0, 0, 0],
  joints: {},
};

/** UI order, grouped by pack: each set lists its poses in this order. Runtime poses (registerPose) follow. */
export const POSES = [
  peace, fist, fuckYou, stop, pointer, callMe, horns, pinched,
  wave, raisedBack, splayed, vulcan,
  loveYou, pointUp, pointRight, pointLeft, pointDown,
  pointAtYou, thumbsUp, thumbsDown, oncomingFist,
  palmUp, rightwards,
  pinkyUp, hookNine, fingerGun, loserL,
  threeFingerSalute, cornaDown,
  pinchDrag,
  okHand, pinching, crossedFingers, fingerHeart, palmDown, leftwards,
  leftFacingFist, rightFacingFist, pushLeft, pushRight, thumbLeft, thumbRight,
  thumbPoint, hitchhike, southernSeven, reversedV, polishSalute, threeThumb, fourThumb,
  shaka, four, foldTwo, foldThree, northernSeven, downEight, crossTen,
  aslA, aslB, aslC, aslD, aslE, aslF, aslG, aslH, aslI,
  aslJ, aslK, aslL, aslM, aslN, aslO, aslP, aslQ, aslR,
  aslS, aslT, aslU, aslV, aslW, aslX, aslY, aslZ,
  asl0, asl1, asl2, asl3, asl4, asl5, asl6, asl7, asl8, asl9, asl10,
  lsqM, lsqN, lsqX,
  aslYes, aslNo, aslWhere, aslBye, aslNeed, aslBathroom, aslBlue, aslYellow, aslMilk,
];

/**
 * Tags that flag a reading to handle with care (docs/TAGS.md): 'rude' (obscene or an insult) and
 * 'sensitive' (offensive, political, sacred or threatening somewhere, or when turned around).
 */
export const FLAG_TAGS = ['rude', 'sensitive'];

/** Ends the sign sets' descriptions (docs/research/collections/sign-language.md §8: respectful use). */
const SIGN_NOTE =
  'Drawn for illustration and not yet reviewed by Deaf signers: a few handshapes are not the language; learn it from Deaf teachers.';

/**
 * Packs in UI order: the panel's pose sets (src/poses/sets.js, one tab each, with its count). A pose
 * is in its `pack`'s set and in each of its extra `sets` (fist: launch and emoji). A set with no
 * poses is not shown; a pack missing here gets a set after these, titled from its id.
 * `description`: the tab's tooltip. `order` (optional): pose ids the set lists first, in that order;
 * its other poses follow in POSES order.
 */
export const PACKS = [
  { id: 'launch', label: 'Launch', description: 'The first poses: the brand hands' },
  { id: 'emoji', label: 'Emoji', description: 'The Unicode hand emoji' },
  { id: 'cultural', label: 'Cultural', description: 'Gestures and their readings around the world' },
  { id: 'asl-alphabet', label: 'ASL A–Z', description: `American Sign Language handshapes: the fingerspelled alphabet, seen from the viewer. ${SIGN_NOTE}` },
  { id: 'asl-numbers', label: 'ASL numbers', description: `American Sign Language handshapes: the numbers, seen from the viewer. ${SIGN_NOTE}` },
  { id: 'lsq', label: 'LSQ', description: `Langue des signes québécoise: the numbers it shares with ASL, and the letters that differ. ${SIGN_NOTE}` },
  { id: 'sign-words', label: 'Sign words', description: `Handshapes of common signed words; their movement plays as an emote. ${SIGN_NOTE}` },
  /** Counting on one hand (pose.sets), by number: zero (France) to ten (China). */
  {
    id: 'counting',
    label: 'Counting',
    description: 'Numbers on one hand around the world, from zero to ten',
    order: [
      'ok-hand', 'point-up', 'peace', 'fold-two', 'three-finger-salute', 'three-thumb', 'fold-three', 'four',
      'four-thumb', 'pinky-up', 'splayed', 'shaka', 'northern-seven', 'southern-seven', 'loser-l', 'down-eight',
      'hook-nine', 'cross-ten',
    ],
  },
  /** What the hand cursor shows on its own (src/ui/Cursor*.js): pinch & drag… */
  { id: 'cursor', label: 'Cursor', description: 'What the hand cursor shows on its own' },
  /** The user's own poses, added while the app runs (app.addPose: the hand-tracking capture). */
  { id: 'mine', label: 'Mine', description: 'Your own poses' },
];

const POSE_MAP = new Map([...POSES, REST_POSE].map((p) => [p.id, p]));

export function getPose(id) {
  return POSE_MAP.get(id) ?? pointer;
}

/** Ids of the poses added while the app runs (registerPose), not from a file. */
const RUNTIME = new Set();

/** True for a pose added at runtime (it has no thumbnail file). */
export const isRuntimePose = (id) => RUNTIME.has(id);

/**
 * Add a pose while the app runs (app.addPose: a captured pose), listed after the built-in ones, or
 * replace the runtime pose with its id. A built-in id throws: a file is never shadowed.
 */
export function registerPose(pose) {
  if (POSE_MAP.has(pose.id) && !RUNTIME.has(pose.id)) throw new Error(`Pose "${pose.id}" is built in`);
  const at = POSES.findIndex((p) => p.id === pose.id);
  if (at >= 0) POSES[at] = pose;
  else POSES.push(pose);
  POSE_MAP.set(pose.id, pose);
  RUNTIME.add(pose.id);
  return pose;
}

/** Remove a pose added at runtime; false for a built-in or unknown id. */
export function unregisterPose(id) {
  if (!RUNTIME.has(id)) return false;
  RUNTIME.delete(id);
  POSE_MAP.delete(id);
  POSES.splice(POSES.findIndex((p) => p.id === id), 1);
  return true;
}
