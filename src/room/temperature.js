import { value } from '../game/read.js';

/**
 * How warm the bedroom is, whole °C (ARCHITECTURE §10.1): the game's (`Thermostat has Degrees 20`), which follows a change made here (src/views/three/tools.js). It does nothing by
 * itself: whoever wants to feel it (Gotchii's warmth, one day) reads `room.temperature` and listens to the event `temperature`.
 */
export const TEMPERATURE = { min: 10, max: 30 };
const START = 20;

export function createTemperature({ link, events }) {
  const clean = (celsius) => Math.round(Math.min(TEMPERATURE.max, Math.max(TEMPERATURE.min, celsius)));
  let now = clean(value(link.state, 'Thermostat', 'Degrees') ?? START);
  const temperature = {
    get: () => now,
    set(celsius) {
      if (!Number.isFinite(celsius)) throw new Error(`room: not a temperature: ${celsius}`);
      if (clean(celsius) === now) return;
      now = clean(celsius);
      events.emit('temperature', { celsius: now });
    },
    reset: () => temperature.set(START),
  };
  return temperature;
}
