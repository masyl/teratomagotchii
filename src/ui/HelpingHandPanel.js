import './helper.css';
import { h, nextId, rangeField, section, toggleField } from './dom.js';
import { DEFAULT_HELPER_COLOR, HELPER_COLORS } from '../anim/HelpingHand.js';
import { handOf, otherHand } from '../anim/HandSwap.js';
import { isTyping } from './EmotesPanel.js';
import { textureField } from './TextureField.js';

/** The two hands, in the switch's order. */
const HANDS = [
  ['right', 'Right'],
  ['left', 'Left'],
];

/** The key that switches two-handed mode (not bound elsewhere: see docs/ARCHITECTURE.md). */
const TWO_HANDS_KEY = 'h';

/**
 * The "Helping hand" panel section: which hand you are (the helping hand is the other; double-tap
 * Ctrl swaps them anywhere), two-handed mode (both hands yours, the cursor point between them; H
 * switches it anywhere) and the gap between your two hands, the helping hand's switch, its costume
 * colour, how far from the hand cursor it keeps and how quickly it follows. Every control goes
 * through app.setSetting (dominant, twoHanded, handSpacing, helper, helperColor, helperDistance,
 * helperSpeed); null when there is no helping hand. In two-handed mode there is no AI hand to trade
 * with: the hand switch waits (it says which hand the AI comes back as), and so do its follow
 * settings.
 */
export function helpingHandSection(app) {
  if (!app.helpingHand) return null;
  const { settings } = app;

  // Your hand: a two-way switch. It works with the helping hand off too (the hand cursor's side), and
  // on touch (no hand cursor: the helping hand and the duets still follow it).
  const handLabel = nextId('your-hand');
  const handButtons = HANDS.map(([id, label]) =>
    h(
      'button',
      {
        type: 'button',
        class: 'bb-seg-btn',
        dataset: { hand: id },
        'aria-pressed': 'false',
        // While both hands are yours it waits (aria-disabled keeps the focus where it is).
        onclick: () => settings.twoHanded !== true && app.setSetting('dominant', id),
      },
      label,
    ),
  );
  const yourHand = h(
    'div',
    { class: 'bb-field bb-field--select' },
    h('span', { class: 'bb-field-label', id: handLabel }, 'Your hand'),
    h('div', { class: 'bb-seg', role: 'group', 'aria-labelledby': handLabel }, handButtons),
  );
  const swapHint = h('p', { class: 'bb-hint bb-hint--below' }, 'double-tap Ctrl to swap hands');
  /** Says each swap and each switch of two-handed mode: a key does both from anywhere, the focus far from here. */
  const live = h('p', { class: 'bb-sr', role: 'status' });
  const say = (text) => {
    live.textContent = '';
    setTimeout(() => (live.textContent = text), 50);
  };
  let announced = null;
  const showHand = (value, { announce = false } = {}) => {
    const hand = handOf(value);
    for (const button of handButtons) button.setAttribute('aria-pressed', String(button.dataset.hand === hand));
    showMode();
    if (announce && hand !== announced) say(`You are the ${hand} hand; the helping hand is the ${otherHand(hand)}.`);
    announced = hand;
  };

  // Two-handed mode: both hands yours, the crosshair between them, and the gap between them.
  const twoHands = toggleField({
    label: 'Two hands (H)',
    wide: true,
    checked: settings.twoHanded === true,
    onchange: (v) => app.setSetting('twoHanded', v),
  });
  twoHands.input.setAttribute('aria-keyshortcuts', 'H');
  const spacing = rangeField({
    label: 'Spacing',
    min: 0,
    max: 120,
    step: 2,
    value: settings.handSpacing,
    format: (v) => `${v} px`,
    oninput: (v) => app.setSetting('handSpacing', v),
  });
  /** The section's state for the mode: hints, what waits while both hands are yours. */
  const showMode = () => {
    const two = settings.twoHanded === true;
    const hand = handOf(settings.dominant);
    hint.textContent = two ? 'both hands · you' : `${otherHand(hand)} hand · AI`;
    // One line either way (the header says both hands are yours): H never shifts the panel under the pointer.
    swapHint.textContent = two ? `the AI comes back as your ${otherHand(hand)}` : 'double-tap Ctrl to swap hands';
    for (const button of handButtons) button.setAttribute('aria-disabled', String(two));
    off(spacing, !two);
    enable(settings.helper !== false);
  };

  const toggle = toggleField({
    label: 'Helping hand',
    wide: true,
    checked: settings.helper !== false,
    onchange: (v) => app.setSetting('helper', v),
  });

  // Colour: a select of the costumes, with a chip of the one chosen.
  const selectId = nextId('helper-color');
  const chip = h('span', { class: 'bb-helper-chip', 'aria-hidden': 'true' });
  const select = h(
    'select',
    { id: selectId, class: 'bb-select bb-helper-select', onchange: () => app.setSetting('helperColor', select.value) },
    Object.entries(HELPER_COLORS).map(([id, { label }]) => h('option', { value: id }, label)),
  );
  const showColor = (id) => {
    const key = HELPER_COLORS[id] ? id : DEFAULT_HELPER_COLOR;
    select.value = key;
    chip.style.background = HELPER_COLORS[key].fill;
  };
  showColor(settings.helperColor);
  const color = h(
    'div',
    { class: 'bb-field bb-field--select' },
    h('label', { class: 'bb-field-label', for: selectId }, 'Colour'),
    h('span', { class: 'bb-helper-color' }, chip, select),
  );

  const distance = rangeField({
    label: 'Distance',
    min: 0,
    max: 160,
    step: 2,
    value: settings.helperDistance,
    format: (v) => `${v} px`,
    oninput: (v) => app.setSetting('helperDistance', v),
  });
  const speed = rangeField({
    label: 'Speed',
    min: 0.25,
    max: 3,
    step: 0.05,
    value: settings.helperSpeed,
    format: (v) => `${v.toFixed(2)}×`,
    oninput: (v) => app.setSetting('helperSpeed', v),
  });

  /** The AI's settings: its colour while it is on, how it follows only while it follows (one hand). */
  const enable = (on) => {
    select.disabled = !on;
    for (const field of [distance, speed]) off(field, !on || settings.twoHanded === true);
  };
  /** A range that does nothing right now: disabled, its label and value dimmed. */
  const off = (field, disabled) => {
    field.input.disabled = disabled;
    field.el.classList.toggle('bb-field--off', disabled);
  };

  app.on('settings', ({ key, value }) => {
    if (key === 'dominant') showHand(value, { announce: true });
    else if (key === 'twoHanded') {
      twoHands.set(value === true);
      showMode();
      say(value === true ? 'Two hands: both are yours, the cursor point between them.' : `One hand: the helping hand is back as your ${otherHand(settings.dominant)}.`);
    } else if (key === 'handSpacing') spacing.set(value);
    else if (key === 'helper') {
      toggle.set(value !== false);
      enable(value !== false);
    } else if (key === 'helperColor') showColor(value);
    else if (key === 'helperDistance') distance.set(value);
    else if (key === 'helperSpeed') speed.set(value);
  });

  // H switches two-handed mode anywhere (not while typing, not with a modifier: Ctrl+H is the browser's).
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key.toLowerCase() !== TWO_HANDS_KEY || isTyping(event.target)) return;
    event.preventDefault();
    app.setSetting('twoHanded', settings.twoHanded !== true);
  });

  const el = section(
    'Helping hand',
    { hint: 'left hand · AI', className: 'bb-helper' },
    yourHand,
    swapHint,
    live,
    h('div', { class: 'bb-toggles' }, twoHands.el, toggle.el),
    spacing.el,
    color,
    // Its costume's texture; in two-handed mode it is your hand and wears yours (the Look section's).
    textureField(app, 'helperTexture', { waits: (s) => s.helper === false || s.twoHanded === true }),
    distance.el,
    speed.el,
  );
  const hint = el.querySelector('.bb-sec-head .bb-hint');
  showHand(settings.dominant);
  return el;
}
