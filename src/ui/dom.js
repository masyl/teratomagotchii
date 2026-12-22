/** Small DOM helpers for the panel: an element builder and labelled controls. */
import { collapsible, sectionKey } from './panelState.js';

let uid = 0;
export const nextId = (prefix = 'bb') => `${prefix}-${++uid}`;

/**
 * h('button', { class: 'x', type: 'button', onclick }, 'Label')
 * `on*` functions become listeners, booleans/numbers set properties, strings set attributes.
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key === 'html') el.innerHTML = value;
    else if (typeof value === 'boolean' || typeof value === 'number') {
      if (key in el) el[key] = value;
      else el.setAttribute(key, String(value));
    } else el.setAttribute(key, value);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

/**
 * Keep the filled part of a range track in sync: ink from zero (or the minimum, if zero is out of
 * range) to the value. CSS reads --lo and --hi.
 */
export function paintRange(input) {
  const min = Number(input.min);
  const max = Number(input.max);
  const at = (v) => (max > min ? ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * 100 : 0);
  const p = at(Number(input.value));
  const z = at(0);
  input.style.setProperty('--lo', `${Math.min(p, z)}%`);
  input.style.setProperty('--hi', `${Math.max(p, z)}%`);
}

/**
 * A labelled range with a live value readout.
 * Returns { el, input, set(value) }; `oninput(value)` fires while dragging.
 * A value outside [min, max] (from the URL or code) pins the thumb at the end of the track, but the
 * readout shows the value actually in use.
 */
export function rangeField({ label, min, max, step = 1, value, format = String, oninput }) {
  const id = nextId('range');
  const output = h('output', { class: 'bb-value', for: id });
  const input = h('input', { id, type: 'range', class: 'bb-range', min: String(min), max: String(max), step: String(step) });
  const set = (v) => {
    input.value = String(v);
    output.textContent = format(Number(v));
    paintRange(input);
  };
  input.addEventListener('input', () => {
    set(input.value);
    oninput?.(Number(input.value));
  });
  set(value);
  const el = h('div', { class: 'bb-field' }, h('label', { class: 'bb-field-label', for: id }, label), input, output);
  return { el, input, set };
}

/** A checkbox drawn as a switch. Returns { el, input, set(checked) }. */
export function toggleField({ label, checked, onchange, wide = false }) {
  const input = h('input', { type: 'checkbox', role: 'switch', class: 'bb-switch-input' });
  input.checked = !!checked;
  input.addEventListener('change', () => onchange?.(input.checked));
  const el = h(
    'label',
    { class: `bb-toggle${wide ? ' bb-toggle--wide' : ''}` },
    input,
    h('span', { class: 'bb-switch', 'aria-hidden': 'true' }),
    h('span', { class: 'bb-toggle-text' }, label),
  );
  return { el, input, set: (v) => (input.checked = !!v) };
}

const CHEVRON = '<svg viewBox="0 0 10 10" width="10" height="10"><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * Section wrapper with a mono label heading and an optional right-aligned hint. The heading is a
 * button that collapses the section to its head, remembered per viewer under `key` (panelState.js;
 * the title's slug by default); `open` is its state on a first visit and after Reset.
 */
export function section(title, { hint, id = nextId('sec'), className = '', key = sectionKey(title), open = true } = {}, ...children) {
  const toggle = h('button', { type: 'button', class: 'bb-sec-toggle' }, h('span', { class: 'bb-chevron', 'aria-hidden': 'true', html: CHEVRON }), title);
  const el = h(
    'section',
    { class: `bb-sec ${className}`.trim(), 'aria-labelledby': id },
    h('div', { class: 'bb-sec-head' }, h('h2', { class: 'bb-label', id }, toggle), hint ? h('span', { class: 'bb-hint' }, hint) : null),
    ...children,
  );
  collapsible(el, toggle, key, { open });
  return el;
}

/**
 * A labelled range on a logarithmic track (equal steps multiply the value, e.g. a zoom in %) with a
 * number field for typing a value. Returns { el, input, number, set(value) }; `oninput(value)` fires
 * while dragging and when a typed value is committed (clamped to [min, max]).
 */
export function logRangeField({ label, min, max, value, unit = '', unitName = unit, digits = 0, oninput }) {
  const id = nextId('range');
  const steps = 1000;
  const span = Math.log(max / min);
  const clamp = (v) => Math.min(max, Math.max(min, v));
  const round = (v) => Number(v.toFixed(digits));
  const input = h('input', { id, type: 'range', class: 'bb-range', min: '0', max: String(steps), step: '1' });
  const number = h('input', {
    type: 'number',
    class: 'bb-number',
    min: String(min),
    max: String(max),
    step: 'any',
    'aria-label': `${label}, ${unitName}`,
  });
  let current = value;
  const show = (v, { track = true, field = true } = {}) => {
    current = v;
    if (track) input.value = String(Math.round((Math.log(clamp(v) / min) / span) * steps));
    input.setAttribute('aria-valuetext', `${round(v)} ${unitName}`);
    if (field) number.value = String(round(v));
    paintRange(input);
  };
  input.addEventListener('input', () => {
    const v = min * Math.exp((Number(input.value) / steps) * span);
    show(v, { track: false });
    oninput?.(v);
  });
  number.addEventListener('change', () => {
    if (number.value === '' || Number.isNaN(number.valueAsNumber)) {
      number.value = String(round(current));
      return;
    }
    const v = clamp(number.valueAsNumber);
    show(v);
    oninput?.(v);
  });
  // A value arriving from elsewhere (the wheel) leaves a field being typed in alone; it catches up
  // when the field loses focus ('change' has committed any typed value by then).
  const set = (v) => show(Number(v), { field: document.activeElement !== number });
  number.addEventListener('blur', () => {
    number.value = String(round(current));
  });
  show(Number(value));
  const el = h(
    'div',
    { class: 'bb-field' },
    h('label', { class: 'bb-field-label', for: id }, label),
    input,
    h('span', { class: 'bb-unit-field' }, number, unit ? h('span', { class: 'bb-unit', 'aria-hidden': 'true' }, unit) : null),
  );
  return { el, input, number, set };
}
