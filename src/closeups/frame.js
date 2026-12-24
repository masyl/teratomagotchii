import { icon } from '../ui/icons.js';
import './closeups.css';

/**
 * What a close-up has of the page's own (ARCHITECTURE §10.2), in the look of the bar: the button that closes it, and a line that
 * says what the object shows, for eyes and for screen readers.
 */
export function createFrame({ i18n }, close) {
  const root = document.querySelector('#hud');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'closeup-close';
  button.dataset.ui = 'closeup-close';
  button.append(icon('close'));
  // The focus stays with the hands: Space and Tab are their keys.
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  button.addEventListener('click', () => (button.blur(), close()));
  const line = document.createElement('p');
  line.className = 'closeup-says';
  line.dataset.ui = 'closeup-says';
  line.setAttribute('role', 'status');
  button.hidden = line.hidden = true;
  root.append(button, line);

  let last = '';
  return {
    /** null hides both. */
    show(state) {
      const now = state ? [Object.values(state.opening), state.says, i18n.lang].join() : '';
      if (now === last) return;
      last = now;
      button.hidden = !state;
      line.hidden = !state?.says;
      if (!state) return;
      const { left, top, width } = state.opening;
      button.style.left = `${left + width}px`;
      line.style.left = `${left}px`;
      line.style.maxWidth = `${width - 78}px`; // up to the button
      button.style.top = line.style.top = `${top}px`;
      for (const name of ['title', 'aria-label']) button.setAttribute(name, i18n.t('text.key', { label: i18n.t('closeup.close'), key: 'Esc' }));
      line.textContent = state.says;
    },
  };
}
