/**
 * The menu of Gotchii's physical condition, beside the time selector (ARCHITECTURE §11): four steps for all of him, and his four states one by one. E opens it;
 * while it is open 1 to 4 are the steps, and 5 to 8 give hunger, dirt, tangles and fatigue their next level. It says it to the game (src/game/condition.js), and what
 * the game then has is what shows.
 */
import { createCondition, LEVELS, STATES, STEPS } from '../game/condition.js';

/** `hud`: the Hud, whose button this is. → the button with its menu */
export function conditionMenu(hud, icon) {
  const { game } = hud;
  // (The stubs of the checks have no game behind them.)
  const condition = game.link ? createCondition(game.link) : null;
  let of = null;
  let last = null;
  /** Read anew only when the game has another state. */
  const now = () => {
    if (condition && last !== game.link.state) {
      last = game.link.state;
      of = condition.now();
    }
    return of;
  };
  /** What a hand did to him that the game does not know of yet comes first. */
  const press = (how) => () => {
    if (!condition) return;
    game.say?.flush();
    how();
  };
  const levels = Object.keys(LEVELS);
  const isOff = (what) => !condition || (what === 'tangle' && Boolean(now()?.isBald));
  const does = [
    ...Object.keys(STEPS).map((id) => press(() => condition.step(id))),
    ...STATES.map((what) => press(() => isOff(what) || condition.level(what, levels[(levels.indexOf(now().levels[what]) + 1) % levels.length]))),
  ];

  const steps = Object.keys(STEPS).map((id, i) =>
    hud._button(`condition-${id}`, {
      text: () => hud._t(`condition.${id}`),
      name: () => hud._t('text.key', { label: hud._t(`condition.${id}`), key: i + 1 }),
      pressed: () => now()?.step === id,
      onClick: does[i],
    }),
  );
  const rows = STATES.map((what, i) => {
    const row = document.createElement('div');
    row.className = 'state';
    row.setAttribute('role', 'group');
    hud._attr(row, 'aria-label', () => hud._t('text.key', { label: hud._t(`care.${what}`), key: steps.length + 1 + i }));
    const label = hud._text('span', () => hud._t(`care.${what}`));
    const buttons = levels.map((id) => {
      const button = hud._button(`condition-${what}-${id}`, {
        text: () => hud._t(`condition.${id}`),
        name: () => hud._pair(`care.${what}`, hud._t(`condition.${id}`)),
        pressed: () => now()?.levels[what] === id,
        onClick: press(() => condition.level(what, id)),
      });
      hud._bind(() => isOff(what), (off) => (button.disabled = off));
      return button;
    });
    row.append(label, ...buttons);
    return row;
  });

  const heading = document.createElement('header');
  heading.append(hud._text('h2', () => hud._t('condition.label')), hud._button('condition-close', { name: () => hud._t('debug.close'), onClick: () => hud.setMenu(null) }, icon('close')));
  const note = hud._text('p.note', () => (now()?.isBald ? hud._t('condition.bald') : ''));
  note.setAttribute('role', 'status');
  hud._bind(() => !now()?.isBald, (none) => (note.hidden = none));

  // Before the hands' keys (input/keys.js), whose 1, 2 and 3 are the hands.
  addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea, [popover]')) return;
      if (e.code === 'KeyE' && !e.shiftKey) hud.menu === 'condition' ? hud.close() : hud.setMenu('condition');
      if (hud.menu !== 'condition') return;
      const which = Number(/^(?:Digit|Numpad)([1-8])$/.exec(e.code)?.[1]);
      if (!which) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      does[which - 1]();
    },
    true,
  );
  return hud._popover('condition', { name: () => hud._t('text.key', { label: hud._t('condition.label'), key: 'E' }), children: [icon('heart')] }, heading, ...steps, ...rows, note);
}
