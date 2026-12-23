import { damp } from '../util/math.js';
import { CARE } from './careConfig.js';

/**
 * What lies around Gotchii and does him good (ARCHITECTURE §9.6), read from the slots in every frame: how settled he is, and how much
 * faster he rests. The numbers are in careConfig.js.
 */
export function createComfort(game) {
  const { slots } = game;
  const comfort = {
    /** 0..1, slow: he breathes slowly, his lids are heavy, he does not twitch. */
    settled: 0,
    /** 0..1: how far what covers all of him is over him. */
    veil: 0,
    /** The same for what lies over his head. */
    top: 0,
    /** All of him is under something. */
    get hidden() {
      return !!slots.guest('gotchii.cover');
    },
    /** Multiplies how fast fatigue falls while he is inside-out. */
    get rest() {
      return comfort.hidden ? CARE.comfort.rest.covered : 1;
    },
    /** `soothe`: what would change his warmth and mood. */
    update(dt, soothe) {
      const head = slots.guest('gotchii.top');
      const cover = slots.guest('gotchii.cover');
      const over = cover ?? head;
      const good = CARE.comfort.by[over?.id];
      comfort.settled = damp(comfort.settled, good?.settles ?? 0, good ? CARE.comfort.settling : CARE.comfort.waking, dt);
      comfort.veil = damp(comfort.veil, cover && !cover.falling ? 1 : 0, 14, dt);
      comfort.top = damp(comfort.top, head ? 1 : 0, 12, dt);
      if (good) for (const [state, rate] of Object.entries(good.soothes)) soothe({ state, amount: rate * dt, by: over.id });
    },
    /** As if it had always been so (a reload). */
    wake() {
      comfort.settled = 0;
    },
  };
  return comfort;
}
