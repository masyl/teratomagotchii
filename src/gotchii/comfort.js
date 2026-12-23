import { damp } from '../util/math.js';
import { CARE } from './careConfig.js';

/**
 * What lies around Gotchii and does him good (ARCHITECTURE §9.7), read from the slots in every frame: how settled he is, and how much
 * faster he rests. The numbers are in careConfig.js.
 */
export function createComfort(game) {
  const { slots } = game;

  /** The bottle against him, under his blanket with him, or beside him; and how it leaves him again. */
  function warm(dt, soothe) {
    const { warmth } = CARE.comfort;
    const bottle = game.interactables.get('bottle');
    const him = game.interactables.get('gotchii');
    const beside = () => bottle?.spot && !bottle.heldBy.length && him?.spot && !him.heldBy.length && Math.hypot(bottle.spot.x - him.spot.x, bottle.spot.z - him.spot.z) < warmth.near;
    const from = comfort.held > 0.1 ? 'held' : slots.guest('gotchii.under') ? 'under' : beside() ? 'beside' : null;
    const { to, rate } = warmth[from] ?? { to: 0, rate: 0 };
    if (comfort.heat < to) {
      comfort.heat = Math.min(to, comfort.heat + rate * dt);
    } else comfort.heat = Math.max(to, comfort.heat - (comfort.hidden ? warmth.coolsCovered : warmth.cools) * dt);
    if (from) soothe({ state: 'warmth', amount: warmth.soothes * to * dt, by: 'bottle' });
    comfort.hot = comfort.heat > warmth.hot && from === 'held' ? comfort.hot + dt : 0;
    comfort.sweat = damp(comfort.sweat, comfort.hot > warmth.bearable ? 1 : 0, 0.8, dt);
    comfort.held = 0;
  }
  const comfort = {
    /** 0..1, slow: he breathes slowly, his lids are heavy, he does not twitch. */
    settled: 0,
    /** 0..1: how far what covers all of him is over him. */
    veil: 0,
    /** The same for what lies over his head. */
    top: 0,
    /** 0..1: how warm his skin is. He goes pink with it. */
    heat: 0,
    /** 0..1: how much he sweats. */
    sweat: 0,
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
    /** Seconds that he has been too warm. */
    hot: 0,
    /** The bottle is held against him in this frame, `amount` 0..1 of it. */
    held: 0,
    /** `soothe`: what would change his warmth and mood. */
    update(dt, soothe) {
      const head = slots.guest('gotchii.top');
      const cover = slots.guest('gotchii.cover');
      warm(dt, soothe);
      const around = [slots.guest('gotchii.under'), cover ?? head, comfort.seated && game.interactables.get('pillow')].filter((it) => it && CARE.comfort.by[it.id]);
      const goal = Math.max(0, ...around.map(({ id }) => CARE.comfort.by[id].settles));
      comfort.settled = damp(comfort.settled, goal, goal > comfort.settled ? CARE.comfort.settling : CARE.comfort.waking, dt);
      comfort.veil = damp(comfort.veil, cover && !cover.falling ? 1 : 0, 14, dt);
      comfort.top = damp(comfort.top, head ? 1 : 0, 12, dt);
      for (const { id } of around) for (const [state, rate] of Object.entries(CARE.comfort.by[id].soothes)) soothe({ state, amount: rate * dt, by: id });
    },
    /** For a reload, and a reset: 0. */
    setHeat(heat) {
      Object.assign(comfort, { heat, hot: 0, sweat: 0, held: 0 });
    },
    /** As if it had always been so (a reload). */
    wake() {
      comfort.settled = 0;
    },
  };
  return comfort;
}
