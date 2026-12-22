import { h, nextId, paintRange } from './dom.js';

/** Transition length range (s) and the slider's resolution: each step is ~6 % longer. */
export const TRANSITION_MIN = 0.1;
export const TRANSITION_MAX = 2;
const STEPS = 52;
const SPAN = Math.log(TRANSITION_MAX / TRANSITION_MIN);

const clamp = (v) => Math.min(TRANSITION_MAX, Math.max(TRANSITION_MIN, v));
const round = (v) => Math.round(v * 100) / 100;
const toTrack = (v) => Math.round((Math.log(clamp(v) / TRANSITION_MIN) / SPAN) * STEPS);
/**
 * Seconds at a track step, to the millisecond. Steps are only ~6 ms apart at the short end, so a
 * coarser value would map back to another step and the 'settings' echo would move the thumb (an
 * arrow key skipping a step, or stuck above the minimum).
 */
const fromTrack = (step) => Math.round(TRANSITION_MIN * Math.exp((step / STEPS) * SPAN) * 1000) / 1000;

/**
 * The Look section's "Transition" slider: settings.transition, the length of an animated pose
 * change in seconds, on a log track (0.1–2 s) with a readout in s. Disabled while "Animated
 * transitions" is off. Every hand that reads settings.transition picks the new length up on its
 * next pose change.
 */
export function transitionField(app) {
  const id = nextId('range');
  const input = h('input', {
    id,
    type: 'range',
    class: 'bb-range',
    min: '0',
    max: String(STEPS),
    step: '1',
    'aria-describedby': `${id}-hint`,
  });
  const output = h('output', { class: 'bb-value', for: id });

  /** Show `v` seconds; a value off the track (URL, code) pins the thumb, the readout tells the truth. */
  const show = (v, { track = true } = {}) => {
    const seconds = Number(v);
    if (track) input.value = String(toTrack(seconds));
    const text = Number.isFinite(seconds) ? `${seconds.toFixed(2)} s` : '—';
    output.textContent = text;
    input.setAttribute('aria-valuetext', Number.isFinite(seconds) ? `${round(seconds)} seconds` : 'off');
    paintRange(input);
  };
  const sync = () => {
    input.disabled = app.settings.animate === false;
    el.classList.toggle('bb-field--off', input.disabled);
  };

  input.addEventListener('input', () => {
    const seconds = fromTrack(Number(input.value));
    show(seconds, { track: false });
    app.setSetting('transition', seconds);
  });

  const el = h(
    'div',
    { class: 'bb-field', title: 'How long an animated pose change takes' },
    h('label', { class: 'bb-field-label', for: id }, 'Transition'),
    input,
    output,
    h('span', { class: 'bb-sr', id: `${id}-hint` }, 'Length of an animated pose change, 0.1 to 2 seconds.'),
  );

  show(app.settings.transition);
  sync();
  app.on('settings', ({ key, value }) => {
    if (key === 'transition') show(value);
    else if (key === 'animate') sync();
  });
  return el;
}
