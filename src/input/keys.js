/** The keys of this package (ARCHITECTURE §4): 1 2 3 and Tab, F or Space, Q. */
export function bindKeys(controls, dropDriven) {
  const byCode = {
    Digit1: () => controls.setMode('left'),
    Digit2: () => controls.setMode('right'),
    Digit3: () => controls.setMode('both'),
    Tab: () => controls.cycleMode(),
    Space: () => controls.action(),
  };
  byCode.Numpad1 = byCode.Digit1;
  byCode.Numpad2 = byCode.Digit2;
  byCode.Numpad3 = byCode.Digit3;
  // Letters go by what is printed on the key, whatever the layout.
  const byLetter = { f: () => controls.action(), q: dropDriven };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('select, textarea, [contenteditable], input:not([type=range], [type=checkbox], [type=color])')) return;
    const run = byCode[e.code] ?? byLetter[e.key.toLowerCase()];
    if (!run) return;
    e.preventDefault(); // Tab keeps the focus, Space does not press the last HUD button used
    if (!e.repeat) run();
  });
}
