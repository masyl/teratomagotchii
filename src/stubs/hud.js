/** Stub HUD: nothing visible. */
export function createHud({ settings }) {
  const hud = {
    debugOpen: settings.get('hud'),
    setDebug: (open) => void (hud.debugOpen = !!open),
    refresh() {},
    update() {},
  };
  return hud;
}
