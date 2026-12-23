/**
 * How warm the bedroom is, whole °C (ARCHITECTURE §10.1): a setting, as the lights are. It does nothing by itself: whoever wants to
 * feel it (Gotchii's warmth, one day) reads `room.temperature` and listens to the event `temperature`.
 */
export const TEMPERATURE = { min: 10, max: 30 };

export function createTemperature({ settings, events }) {
  const clean = (celsius) => Math.round(Math.min(TEMPERATURE.max, Math.max(TEMPERATURE.min, celsius)));
  const start = settings.defaultOf('temperature');
  const temperature = {
    get() {
      const kept = Number(settings.get('temperature')); // (the address or an old store can hold anything)
      return Number.isFinite(kept) ? clean(kept) : start;
    },
    set(celsius) {
      if (!Number.isFinite(celsius)) throw new Error(`room: not a temperature: ${celsius}`);
      const now = clean(celsius);
      if (now === temperature.get()) return;
      settings.set('temperature', now);
      events.emit('temperature', { celsius: now });
    },
    reset: () => temperature.set(start),
  };
  return temperature;
}
