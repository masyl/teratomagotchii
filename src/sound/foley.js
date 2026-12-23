import { clamp } from '../util/math.js';

/** Landing speeds, cm/s: put down on the table with care, and dropped from as high as a hand goes. */
const [SOFT, HARD] = [40, 160];
/** A tool goes in with the loudest splash at this speed, cm/s. */
const SPLASH = 90;
/** A tool that trembles on the surface is not heard again before this, ms. */
const AGAIN = 250;

/**
 * What the hands do → which effect is heard (ARCHITECTURE §11). It only listens to the game's events;
 * `play(name, params)` ignores a name that has no effect.
 */
export function createFoley({ events }, play) {
  const held = new Set();
  /** Name → when it was last played, ms. */
  const last = new Map();
  /** Once per AGAIN at most. */
  function playOnce(name, params) {
    const now = performance.now();
    if (now - (last.get(name) ?? -Infinity) < AGAIN) return;
    last.set(name, now);
    play(name, params);
  }

  events.on('grab', ({ id }) => {
    // Passing from two hands to one is a grab too, but nothing is picked up.
    if (!held.has(id)) play(`${id}.grab`);
    held.add(id);
  });
  events.on('release', ({ id }) => held.delete(id));
  events.on('land', ({ id, speed }) => play(`${id}.land`, { strength: clamp((speed - SOFT) / (HARD - SOFT)) }));
  events.on('dip', ({ id, dipped, speed }) => playOnce(`${id}.${dipped ? 'dip' : 'lift'}`, { strength: clamp(speed / SPLASH) }));
}
