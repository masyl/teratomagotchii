import { clamp } from '../util/math.js';
import { SIDES } from './modes.js';

/**
 * Hand sources (ARCHITECTURE §7.3): what decides for a hand. Each is { kind, sample(dt, ctx) } and
 * gives a HandIntent. The player's intents carry two more fields that a script may leave out:
 *   pointers  ids of the pointers behind it, the driving one first. Two hands whose intents name the
 *             same one act together, on each side of the spot.
 *   coarse    a finger, which has no hover: dragging carries, only a tap puts down.
 */

const SPREAD = [0.5, 2];
/** Held in two hands, a soft thing can be squeezed or drawn out a little, never let go of. */
const HELD_SPREAD = [0.5, 1.25];
/** Spread per wheel px: a notch (100) is about 14 %. */
const WHEEL = 0.0015;

/** An intent with every field, from whatever a source returned. */
export function fullIntent(raw) {
  return { active: false, ray: null, point: null, press: false, action: false, spread: 1, coarse: false, pointers: null, ...raw };
}

/** @param pairHeld () → true while one thing is held in both hands */
export function createSources({ game, modes, pairHeld }) {
  const { pointer, events } = game;
  let gap = 1;
  let squeeze = 1;
  let wasHeld = false;
  /** Presses since the last frame, so that a click shorter than a frame counts. */
  const clicked = new Set();
  let clicks = new Set();
  /** Two fingers in 'both' mode: the finger of each hand. */
  let fingers = null;
  let pinch = null;

  events.on('pointerdown', ({ pointerId }) => clicked.add(pointerId));

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function pollFingers(both, held) {
    const down = pointer.touches;
    const two = both && down.length >= 2;
    if (!two) fingers = null;
    else if (!fingers || !SIDES.every((side) => down.includes(fingers[side]))) {
      const [a, b] = down;
      fingers = a.x <= b.x ? { left: a, right: b } : { left: b, right: a };
    }
    if (two && held) {
      pinch ??= { from: Math.max(20, distance(fingers.left, fingers.right)), squeeze };
      squeeze = clamp((pinch.squeeze * distance(fingers.left, fingers.right)) / pinch.from, ...HELD_SPREAD);
    } else pinch = null;
  }

  return {
    /** Once per frame, before any sample. */
    poll() {
      const held = pairHeld();
      if (held && !wasHeld) squeeze = 1;
      wasHeld = held;
      const both = modes.effective === 'both';
      const factor = Math.exp(-pointer.takeWheel() * (game.near?.on ? 0 : WHEEL)); // near him it turns him
      if (held) squeeze = clamp(squeeze * factor, ...HELD_SPREAD);
      else if (both) gap = clamp(gap * factor, ...SPREAD);
      clicks = new Set(clicked);
      clicked.clear();
      pollFingers(both, held);
    },
    get spread() {
      return wasHeld ? squeeze : gap;
    },

    player(side) {
      return {
        kind: 'player',
        sample() {
          const own = fingers && !wasHeld ? fingers[side] : null;
          const p = own ?? pointer.primary;
          const two = fingers && wasHeld ? fingers : null;
          const nx = two ? (two.left.nx + two.right.nx) / 2 : p.nx;
          const ny = two ? (two.left.ny + two.right.ny) / 2 : p.ny;
          return {
            active: true,
            ray: pointer.ray(nx, ny + (p.pointerType === 'touch' ? (game.near?.above ?? 0) : 0)),
            press: p.down || clicks.has(p.pointerId),
            spread: wasHeld ? squeeze : gap,
            coarse: p.pointerType === 'touch',
            pointers: own ? [p.pointerId] : [p.pointerId, ...pointer.touches.map((t) => t.pointerId).filter((id) => id !== p.pointerId)],
          };
        },
      };
    },
    // A hand nobody drives rests, or stays put with what it holds: the grab system sees to both.
    idle: () => ({ kind: 'idle', sample: () => ({ active: false }) }),
    script: (fn) => ({ kind: 'script', sample: fn }),
  };
}
