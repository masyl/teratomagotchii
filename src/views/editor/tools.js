import { HALVES, HANDS } from './stage.js';
import { make } from './panel.js';

/**
 * The bar under the picture: what a hand does on his bare skin (stage.js: `hand`, `reach`); and over it which pictures there are (`halves`). now(): the stage; look(change): another one.
 * → { element, above, draw(), wider(times): the hold of a stroke }
 */
export function createTools({ say, now, look, limits: [least, most] }) {
  const button = (ui, press) => make('button', { type: 'button', 'data-ui': ui, on: { click: press } });
  const wider = (times) => look({ reach: Math.round(Math.min(most, Math.max(least, now().reach * times)) * 10) / 10 });
  const all = [null, ...HANDS].map((hand) => ({ hand, element: button(`editor-hand-${hand ?? 'none'}`, () => look({ hand })) }));
  const reach = [['less', '−', 1 / 1.2], ['more', '+', 1.2]].map(([key, text, times]) => ({ key, text, element: button(`editor-reach-${key}`, () => wider(times)) }));
  const halves = HALVES.map((which) => ({ which, element: button(`editor-halves-${which}`, () => look({ halves: which })) }));
  const above = make('div', { class: 'above chips', role: 'group' }, halves.map((one) => one.element));
  const hint = make('p', { 'data-ui': 'editor-hint' });
  const element = make('div', { class: 'tools' }, [hint, make('div', { class: 'chips', role: 'group' }, [...all, ...reach].map((one) => one.element))]);
  // A press leaves the keys where they were.
  for (const bar of [element, above]) bar.addEventListener('click', ({ target }) => target.closest('button')?.blur());
  return {
    element, above, wider,
    draw() {
      const { hand, reach: its, halves: which } = now();
      for (const one of halves) {
        one.element.textContent = say(`editor.halves.${one.which}`);
        one.element.setAttribute('aria-pressed', String(one.which === which));
      }
      for (const one of all) {
        one.element.textContent = say(one.hand ? `editor.kind.${one.hand}` : 'editor.hand.none');
        one.element.setAttribute('aria-pressed', String(one.hand === hand));
      }
      for (const { key, text, element: one } of reach) {
        one.textContent = text;
        one.title = say(`editor.reach.${key}`);
        one.setAttribute('aria-label', one.title);
        one.hidden = !hand;
        one.disabled = its === (key === 'less' ? least : most);
      }
      hint.textContent = hand ? say(`editor.hint.${hand}`) : '';
    },
  };
}
