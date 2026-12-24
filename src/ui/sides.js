/**
 * Looking to the sides of the place (ARCHITECTURE §11): a button in each lower corner and the keys ← →. A button shows only when
 * there is something further on that side, and none while a close-up is open.
 */
const ORDER = ['left', 'front', 'right'];

/** `hud`: the Hud, whose buttons these are. → the two buttons */
export function sideButtons(hud, icon) {
  const { game } = hud;
  /** The look further to that side, or null. */
  const further = (step) => {
    const { current, looking } = game.scenes;
    if (game.near?.on) return 'around'; // of him: there is always more
    if (game.closeups?.current || !current?.def?.looks) return null;
    const name = ORDER[Math.max(0, ORDER.indexOf(looking ?? 'front')) + step];
    return name && current.def.looks[name] ? name : null;
  };
  const go = (step) => {
    const name = further(step);
    if (name === 'around') game.near.around(step);
    else if (name) hud._look(name);
  };
  addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
    if (!step || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea')) return;
    go(step);
  });
  return [['left', -1, '←'], ['right', 1, '→']].map(([side, step, key]) => {
    const button = hud._button(`turn-${side}`, { name: () => hud._t('text.key', { label: hud._t(game.near?.on ? `near.${side}` : `look.${side}`), key }), onClick: () => go(step) }, icon(side === 'left' ? 'before' : 'after'));
    button.classList.add('turn', side);
    hud._bind(() => !further(step), (none) => (button.hidden = none));
    return button;
  });
}
