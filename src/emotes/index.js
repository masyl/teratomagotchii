import byeBye from './bye-bye.js';
import shakeOff from './shake-off.js';
import pointDown from './point-down.js';
import jabDown from './jab-down.js';
import quickTap from './quick-tap.js';
import thumbsUp from './thumbs-up.js';
import thumbsDown from './thumbs-down.js';
import aslJ from './asl-j.js';
import aslZ from './asl-z.js';
import asl10 from './asl-10.js';
import lsqX from './lsq-x.js';
import aslYesNod from './asl-yes-nod.js';
import aslNoSnap from './asl-no-snap.js';
import aslWhereWag from './asl-where-wag.js';
import aslByeFold from './asl-bye-fold.js';
import aslNeedBend from './asl-need-bend.js';
import aslBathroomShake from './asl-bathroom-shake.js';
import aslBlueTwist from './asl-blue-twist.js';
import aslYellowTwist from './asl-yellow-twist.js';
import aslMilkSqueeze from './asl-milk-squeeze.js';

/** Emotes in UI order; each names its own key (B, S, D, A, Q, U, N). */
export const EMOTES = [
  byeBye, shakeOff, pointDown, jabDown, quickTap, thumbsUp, thumbsDown,
  // Pose motions (a pose's `motion`, listed: false): letters and sign words.
  aslJ, aslZ, asl10, lsqX, aslYesNod, aslNoSnap, aslWhereWag, aslByeFold, aslNeedBend, aslBathroomShake, aslBlueTwist, aslYellowTwist, aslMilkSqueeze,
];
