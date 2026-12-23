import { damp } from '../util/math.js';
import { CARE } from './careConfig.js';

/**
 * What lies around Gotchii and does him good (ARCHITECTURE §9.7), read from the slots in every frame: how settled he is, and how much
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
    /** He sits on the pillow. */
    get seated() {
      return game.interactables.get('gotchii')?.slot === 'pillow.seat';
    },
    /** Under the blanket on the pillow. */
    get nested() {
      return comfort.hidden && comfort.seated;
    },
    /** Multiplies how fast fatigue falls while he is inside-out. */
    get rest() {
      const { covered, nest } = CARE.comfort.rest;
      return comfort.nested ? nest : comfort.hidden ? covered : 1;
    },
    /** `soothe`: what would change his warmth and mood. */
    update(dt, soothe) {
      const head = slots.guest('gotchii.top');
      const cover = slots.guest('gotchii.cover');
      const around = [cover ?? head, comfort.seated && game.interactables.get('pillow')].filter((it) => it && CARE.comfort.by[it.id]);
      const goal = Math.max(0, ...around.map(({ id }) => CARE.comfort.by[id].settles));
      comfort.settled = damp(comfort.settled, goal, goal > comfort.settled ? CARE.comfort.settling : CARE.comfort.waking, dt);
      comfort.veil = damp(comfort.veil, cover && !cover.falling ? 1 : 0, 14, dt);
      comfort.top = damp(comfort.top, head ? 1 : 0, 12, dt);
      for (const { id } of around) for (const [state, rate] of Object.entries(CARE.comfort.by[id].soothes)) soothe({ state, amount: rate * dt, by: id });
    },
    /** As if it had always been so (a reload). */
    wake() {
      comfort.settled = 0;
    },
  };
  return comfort;
}
