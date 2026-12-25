import { openingOf } from '../closeups/stage.js';
import { icon } from '../ui/icons.js';
import './near.css';

/** The buttons of the near view: Step back, with the look and the place of the one that closes a close-up, and Closer in its place after that. */
export function createNearButtons({ i18n, pipeline }, { back, closer }) {
  const root = document.querySelector('#hud');
  const make = (ui, className, onClick, ...inside) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.ui = ui;
    button.hidden = true;
    button.append(...inside);
    // The focus stays with the hands: Space and Tab are their keys.
    button.addEventListener('pointerdown', (e) => e.preventDefault());
    button.addEventListener('click', () => (button.blur(), onClick()));
    root.append(button);
    return button;
  };
  const close = make('near-close', 'closeup-close', back, icon('close'));
  const again = make('near-closer', 'near-closer', closer);

  let last = '';
  return {
    show(state) {
      const now = [state.near, state.closer, i18n.lang, ...pipeline.sizes.css].join();
      if (now === last) return;
      last = now;
      close.hidden = !state.near;
      again.hidden = !state.closer;
      const { left, top, width } = openingOf(pipeline.sizes.css);
      for (const button of [close, again]) Object.assign(button.style, { left: `${left + width}px`, top: `${top}px` });
      for (const name of ['title', 'aria-label']) close.setAttribute(name, i18n.t('text.key', { label: i18n.t('near.back'), key: 'Esc' }));
      again.textContent = state.closer ? i18n.t('near.closer') : '';
    },
  };
}
