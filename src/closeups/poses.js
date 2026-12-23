import { GAME_POSES } from '../input/gamePoses.js';

/**
 * The hands in a close-up (ARCHITECTURE §10.1): the game's poses, turned for an eye that looks straight ahead at a thing
 * that stands upright. Always these objects themselves, never a copy. Right-hand authoring.
 */
const turned = (pose, id, root, hotspot = pose.hotspot, joints = {}) => ({ ...pose, id, root, hotspot, joints: { ...pose.joints, ...joints } });

export const CLOSEUP_POSES = {
  /** Over nothing in particular. */
  idle: turned(GAME_POSES.idle, 'closeup-idle', [-34, 10, -8]),
  /** Nobody drives it: at the lower edge, only its fingers show. */
  rest: turned(GAME_POSES.idle, 'closeup-rest', [-30, 14, -4], 'middle_tip'),
  /** One finger on a switch, a button, a day. */
  press: turned(GAME_POSES.poke, 'closeup-press', [-50, 8, -8]),
  /** Thumb and fingers around a knob; `setGrasp` closes them. */
  turn: turned(GAME_POSES.reach, 'closeup-turn', [-58, 4, -12]),
};
