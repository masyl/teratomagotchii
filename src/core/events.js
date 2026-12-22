/** The game's event bus: on(name, fn) → off(), emit(name, payload). */
export function createEvents() {
  const listeners = new Map();
  return {
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
      return () => listeners.get(name).delete(fn);
    },
    emit(name, payload = {}) {
      for (const fn of [...(listeners.get(name) ?? [])]) fn(payload);
    },
  };
}
