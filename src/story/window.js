import { compact, twoHomes } from '../ui/compact.js';
import { icon } from '../ui/icons.js';
import './story.css';

/**
 * The window in which Toma talks to himself (docs/STORY.md part 4b): what was said lately, and under it the lines he can
 * say now. Beside it, on their own: the buttons that ask before he goes to another place, and, while the window is
 * closed, the last thing said, for a few seconds. Plain DOM in the look of the HUD, under #hud. In a compact window its button is in the bar's
 * row, an icon alone, and a press on the scene closes the window.
 */

const KEPT = 6;
/** How long a sentence shows while the window is closed, s. */
const SHOWN = 6;

export function el(name, className, ui) {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (ui) node.setAttribute('data-ui', ui);
  if (name === 'button') node.type = 'button';
  return node;
}

/** lines() → [{ name, text }] on offer; say(name); accept(): go to the place that is asked for; stay(): or not. */
export function createWindow(game, access, { lines, say, accept, stay }) {
  const { i18n, events } = game;
  const root = el('div', 'story');
  const prompt = el('div', 'story-prompt');
  const go = el('button', 'story-go', 'story-go');
  const no = el('button', '', 'story-stay');
  prompt.append(go, no);
  const caption = el('p', 'story-caption', 'story-caption');
  const panel = el('div', 'story-window', 'story-window');
  const log = el('div', 'story-said', 'story-said');
  const offer = el('div', 'story-lines', 'story-lines');
  const toggle = el('button', 'story-toggle', 'story');
  const [thought, cross] = [icon('thought'), icon('close')];
  const name = el('span', 'label');
  toggle.append(thought, cross, name);
  // The live region says what is said, whether this is open or not.
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'off');
  panel.setAttribute('role', 'region');
  access.join(root);
  panel.append(log, offer);
  root.append(prompt, caption, panel, toggle);
  document.querySelector('#hud').append(root);
  access.join(toggle);
  twoHomes(toggle, game.hud.far);

  let available = false;
  let open = false;
  let asked = null;
  let left = 0;
  let offered = '';
  /** Opened with the key: the first line takes the focus. */
  let toFocus = false;

  function dress() {
    toggle.hidden = !available;
    panel.hidden = !(available && open);
    caption.hidden = !(left > 0) || !panel.hidden;
    prompt.hidden = !asked;
    log.hidden = !log.childElementCount;
    const label = i18n.t(open ? 'story.close' : 'story.talk');
    name.textContent = label;
    toggle.setAttribute('aria-label', label);
    thought.toggleAttribute('hidden', open);
    cross.toggleAttribute('hidden', !open);
    panel.setAttribute('aria-label', i18n.t('story.talk'));
    toggle.title = i18n.t('text.key', { label, key: 'T' });
    toggle.setAttribute('aria-expanded', String(open));
    no.textContent = i18n.t('story.stay');
    if (asked) go.textContent = i18n.t('story.go', { place: i18n.t(`scene.${asked}`) });
  }

  function setOpen(to) {
    open = to;
    dress();
    log.scrollTop = log.scrollHeight;
  }

  function fill(now) {
    offer.replaceChildren(
      ...now.map((line) => {
        const button = el('button', 'story-offer');
        button.dataset.line = line.name;
        button.textContent = line.text;
        button.addEventListener('click', () => say(line.name));
        return button;
      }),
    );
  }

  toggle.addEventListener('click', () => setOpen(!open));
  document.querySelector('#view').addEventListener('pointerdown', () => compact.on && open && setOpen(false));
  go.addEventListener('click', accept);
  no.addEventListener('click', stay);
  // A control keeps no focus: Space and Tab are the hands' keys.
  root.addEventListener('pointerdown', (e) => e.preventDefault());
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyT' || !available || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('input, select, textarea, [contenteditable]') || game.hud.menu || game.closeups.current) return;
    if (open && root.contains(document.activeElement)) document.activeElement.blur();
    setOpen(!open);
    toFocus = open;
  });
  events.on('lang', dress);
  dress();

  return {
    /** Whether the story has any line: without one there is no window and no button. */
    setAvailable(on) {
      if (on === available) return;
      available = on;
      if (!on) open = false;
      dress();
    },
    said({ who, text }) {
      const line = el('p', 'story-line');
      line.textContent = who === 'Toma' ? text : i18n.t('text.pair', { label: who, value: text });
      log.append(line);
      while (log.childElementCount > KEPT) log.firstElementChild.remove();
      caption.textContent = line.textContent;
      access.speak(line.textContent);
      left = SHOWN;
      dress();
      log.scrollTop = log.scrollHeight;
    },
    /** Ask whether to go to the place `id`; null: no longer. */
    prompt(id) {
      asked = id;
      access.redraw(root, dress);
      if (id) access.speak(go.textContent);
    },
    clear() {
      log.replaceChildren();
      left = 0;
      dress();
    },
    update(dt) {
      if (left > 0) {
        left -= dt;
        if (left <= 0) dress();
      }
      if (panel.hidden) return;
      const now = lines();
      const text = JSON.stringify(now);
      if (text !== offered) access.redraw(offer, () => fill(now));
      offered = text;
      if (toFocus) (offer.firstElementChild ?? toggle).focus();
      toFocus = false;
    },
  };
}
