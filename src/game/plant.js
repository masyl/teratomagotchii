/**
 * The geranium on the windowsill (docs/VIEWS.md part 6.5), a part of the game that every view shares: how much water it has and how far it has grown, 0..1. It lives by the
 * game's clock: with water it grows, without it hangs its leaves and waits. A view with a spray says how much came on it (`control('plant', …)`); `Toma mists Geranium.` is three
 * puffs here. Pure: no DOM, no three.js.
 */

/** Days from full of water to dry, and days with water from the first state to full size; under how much water it hangs; what one whole puff gives; the first state. */
export const LIFE = { lasts: 3, grows: 7, thirsty: 0.25, puff: 0.2, start: { water: 0.6, grown: 0 } };
/** From so much on it is in flower for everybody to see. */
const FLOWERS = 0.55;
const PUFFS = 3;
const DAY = 24 * 3600 * 1000;

const isShare = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
export const isPlant = (it) => isShare(it?.water) && isShare(it?.grown);
/** 0: it stands; 1: it hangs all the way. */
export const thirstOf = (water) => 1 - Math.min(1, Math.max(0, water / LIFE.thirsty));
/** What so many days do to it. */
export function lived({ water, grown }, days) {
  const good = Math.min(days, water * LIFE.lasts);
  return { water: Math.max(0, water - days / LIFE.lasts), grown: Math.min(1, grown + good / LIFE.grows) };
}

/** saved: what save() gave; before: the record `plant` of the pixel 3D from when only it knew. */
export function createPlant({ saved = null, before = null } = {}) {
  const found = [saved, before].find(isPlant);
  let { water, grown } = found ?? LIFE.start;
  /** The clock's time up to which it has lived, ms; null: from the next time on. */
  let at = Number.isFinite(found?.at) ? found.at : null;
  return {
    /** What the time since the last one did to it. A clock that was set back changes nothing. */
    live(now) {
      const days = at === null ? 0 : Math.max(0, now - at) / DAY;
      at = now;
      if (days) ({ water, grown } = lived({ water, grown }, days));
    },
    drink: () => void (water = Math.min(1, water + PUFFS * LIFE.puff)),
    /** → null, or why not */
    set(to) {
      if (!isPlant(to)) return 'it is not said how the plant is';
      ({ water, grown } = to);
      return null;
    },
    reset(now) {
      ({ water, grown } = LIFE.start);
      at = now;
    },
    /** What the text says of it: fact → whether it is so. */
    told: () => ({ 'Geranium is Thirsty': thirstOf(water) > 0.3, 'Geranium is Flowering': grown >= FLOWERS }),
    /** As `state.plant` has it. */
    look: () => ({ water: +water.toFixed(4), grown: +grown.toFixed(5) }),
    save: () => ({ water: +water.toFixed(4), grown: +grown.toFixed(5), at }),
  };
}
