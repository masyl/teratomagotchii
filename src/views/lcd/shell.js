/**
 * The object: a slab of cream plastic with everything on it in its place, in units of one dot of its screen, so that it stays one thing at every size.
 * What moves on it beside the dial and the three buttons is in controls.js.
 */
import { createControls } from './controls.js';
import { seen } from '../shared/vision.js';
import { LAYOUTS } from './fit.js';
import { createRow, OVER, shape, UNDER } from './icons.js';
import { make, svg } from './make.js';

const COLOURS = {
  cream: '#e6dbc0', high: '#f8f1df', low: '#cbbc99', deep: '#a08f6d', dark: '#6b5d45', stain: '#c9a35c',
  rubber: '#566670', 'rubber-high': '#8496a0', 'rubber-low': '#2d383f', red: '#c9563c', 'red-high': '#ec8a6b', 'red-low': '#7e2d1d',
  bezel: '#30332f', 'bezel-high': '#4d514a', 'bezel-low': '#171916', print: '#b9bda8', lcd: '#a9b592', 'lcd-high': '#bcc6a4', 'lcd-low': '#8a9775', ink: '#1a2620',
  metal: '#b5b1a4', 'metal-high': '#efece0', 'metal-low': '#6c675b', tape: '#ebe8dc', 'tape-low': '#cfcabb', pen: '#2a3a6e',
  table: '#54392e', 'table-low': '#1e161b', paper: '#fdf8ea', 'paper-low': '#e2d7bd', word: '#2b2230', soft: '#6a5b62', note: '#f2d978', 'note-low': '#d9b94f',
  amber: '#eda32f', 'amber-low': '#a4611a', strip: '#24345c', 'strip-low': '#151f3b',
  cord: '#8c3b3f', good: '#3f7a56', bad: '#a13b2b',
};
/** The colours of all of it on an element, as Toma sees them. */
export function paint(element, page) {
  for (const [name, hex] of Object.entries(COLOURS)) element.style.setProperty(`--${name}`, seen(hex, page.get('vision')));
}
export const inkOf = (page) => seen(COLOURS.ink, page.get('vision'));

/** Grain: what light finds on moulded plastic. Made once, from a row of numbers that is the same each time. */
let grain = null;
function grainOf() {
  if (grain) return grain;
  const canvas = make('canvas', { width: 128, height: 128 });
  const context = canvas.getContext('2d');
  const image = context.createImageData(128, 128);
  let seed = 7;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const one = seed / 2147483647;
    image.data.set(one > 0.5 ? [255, 255, 255, (one - 0.5) * 46] : [60, 40, 10, (0.5 - one) * 40], i);
  }
  context.putImageData(image, 0, 0);
  grain = `url(${canvas.toDataURL()})`;
  return grain;
}

const cap = (kind, picture) => make('span', { class: `cap ${kind}` }, [picture]);
const MARK = {
  select: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>',
  do: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="3.5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l-5 5 5 5M4.5 11H15a4 4 0 0 1 0 8h-3"/></svg>',
};
const LOOP = '<svg viewBox="0 0 66 54" aria-hidden="true"><path class="cord-shade" d="M38 33C36 8 22-2 9 5-6 14 2 34 18 27c9-4 15-1 20 6"/><path class="cord" d="M38 31C36 6 22-4 9 3-6 12 2 32 18 25c9-4 15-1 20 6"/><path class="cord-light" d="M38 31C36 6 22-4 9 3-6 12 2 32 18 25c9-4 15-1 20 6"/><path class="ring" fill-rule="evenodd" d="M27 24h22a9 9 0 0 1 9 9v21H18V33a9 9 0 0 1 9-9zm3 6a4 4 0 0 0-4 4v5h24v-5a4 4 0 0 0-4-4z"/><path class="cord" d="M37 24l1 14"/><path class="cord-light" d="M37 24l1 14"/></svg>';
/** TOMA, in four goes of a pen that was not made for tape. */
const NAME = '<svg viewBox="0 0 132 44" aria-hidden="true"><g><path d="M14 12.5c7-1.5 15-1.5 23-2M26 11c-.5 8-.2 15 .5 22.5"/><path d="M53 11.5c-7 .5-11 6-10.5 12 .5 6.5 5 10 10 9.5 6-.5 10-6 9-12.5-.7-6-5-9.5-10.5-9"/><path d="M68 33.5c.5-8 1.5-15 3-22 3 6 5 10 8 14.5 2.5-5 4.5-9.5 7.5-15 1.5 7 2.5 14 3.5 21.5"/><path d="M96 33c3-8 6-14.5 9.5-22 4 7 7 14 10 21.5M99 25.5c5-1 9-1 13.5-.5"/></g></svg>';
const WEAR = '<svg class="wear" viewBox="0 0 172 124" preserveAspectRatio="none" aria-hidden="true"><path d="M14 119l9-4M17 122l5-2M150 6l12 3M132 119l14-2M133 121l6-1M27 5l7 1"/><path class="light" d="M14 119.5l9-4M150 6.5l12 3M132 119.5l14-2"/></svg>';

/** The key of each part, as it is written on the strip. */
const KEYS = { dial: '↑ ↓', select: '←', do: '↵', back: '⌫', 'pad-left': 'A', 'pad-right': 'D', talk: 'T', lamp: 'K', latch: 'F', crank: 'W', bars: 'B', grille: 'M', pinhole: 'O', place: '1 – 5', radio: 'R' };

/** say: page.t(STRINGS); menu: the page's; on: { select, do, back, next, previous, look, turn(steps), pin } and those of controls.js → the parts that change. */
export function createShell({ page, say, menu, on }) {
  const device = make('div', { class: 'device', 'data-ui': 'lcd-device' });
  const parts = {};
  const put = (name, children, attributes = {}) => {
    const { class: also = '', ...rest } = attributes;
    parts[name] = make('div', { class: `part ${name} ${also}`, 'data-part': name, ...rest }, children);
    return parts[name];
  };

  // ─── The body ───
  put('loop', [svg(LOOP)], { 'aria-hidden': 'true' });
  const body = make('div', { class: 'body' }, [svg(WEAR), make('div', { class: 'seam' })]);

  // ─── The glass ───
  const canvas = make('canvas', { class: 'dots', role: 'img' });
  const over = createRow(OVER);
  const under = createRow(UNDER);
  put('glass', [make('div', { class: 'lcd' }, [over.element, canvas, under.element]), make('div', { class: 'shine', 'aria-hidden': 'true' })]);

  // ─── The controls ───
  const buttons = {};
  const button = (name, press, children, attributes = {}) => {
    const node = make('button', { type: 'button', 'data-ui': `lcd-${name}`, ...attributes }, children);
    node.addEventListener('click', press);
    buttons[name] = node;
    return node;
  };
  const labels = {};
  for (const name of ['select', 'do', 'back']) {
    labels[name] = make('span', { class: 'label', 'aria-hidden': 'true' });
    put(name, [button(name, () => on[name](), [cap(name === 'do' ? 'red' : 'grey', svg(MARK[name]))]), labels[name]], { class: 'well' });
  }
  const options = make('div', { class: 'options' });
  const wheel = make('div', { class: 'wheel', role: 'listbox', tabindex: '0', 'data-ui': 'lcd-dial' }, [options, make('i', { class: 'ridges' })]);
  put('dial', [wheel, button('previous', () => on.previous(), [], { tabindex: '-1' }), button('look', () => on.look(), [], { tabindex: '-1' }), button('next', () => on.next(), [], { tabindex: '-1' })]);
  const controls = createControls({ put, button, fast: page.fast, on });
  Object.assign(labels, controls.labels);
  put('tape', [svg(NAME)], { 'aria-hidden': 'true' });
  const menuLabel = make('span', { class: 'label', 'aria-hidden': 'true' });
  put('pinhole', [menu, menuLabel]);
  menu.querySelector('[data-ui="page-menu-open"]').addEventListener('click', () => on.pin());
  put('screw-a', [make('i')], { 'aria-hidden': 'true' });
  put('screw-b', [make('i')], { 'aria-hidden': 'true' });

  /** A strip out of a label maker: what the control under the mouse is, its key, and what it does now. */
  const strip = make('div', { class: 'strip', 'aria-hidden': 'true', 'data-ui': 'lcd-strip' });
  // In the order in which Tab goes through them.
  device.append(parts.loop, body, ...['glass', 'tape', 'screw-a', 'screw-b', 'dial', 'select', 'do', 'back', 'pad-left', 'pad-right', 'talk', 'crank', 'latch', 'place', 'lamp', 'radio', 'bars', 'grille', 'pinhole'].map((name) => parts[name]), strip);
  device.style.setProperty('--grain', grainOf());

  // ─── The strip ───
  let words = {};
  let pointedAt = null;
  function point(name) {
    pointedAt = KEYS[name] ? name : null;
    strip.classList.toggle('shown', pointedAt !== null);
    if (pointedAt === null) return;
    const { title, what } = words[name];
    strip.replaceChildren(make('b', { text: title }), make('kbd', { text: { dial: `${KEYS.dial} ${say('space')}`, radio: `R ${say('shift')}+R` }[name] ?? KEYS[name] }), ...(what ? [make('span', { text: what })] : []));
  }
  const partOf = (event) => event.target.closest?.('.part')?.dataset.part ?? null;
  device.addEventListener('pointerover', (event) => event.pointerType === 'mouse' && point(partOf(event)));
  device.addEventListener('pointerleave', () => point(null));
  device.addEventListener('focusin', (event) => event.target.matches(':focus-visible') && point(partOf(event)));
  device.addEventListener('focusout', () => point(null));
  // A finger that stays on a control asks for no menu.
  device.addEventListener('contextmenu', (event) => event.preventDefault());

  // ─── The dial, dragged or with a mouse's wheel ───
  let grip = null;
  let turned = 0;
  let isDragged = false;
  const step = () => Math.max(12, parts.dial.clientHeight / 9);
  const roll = (steps) => {
    turned += steps;
    wheel.style.setProperty('--turned', turned);
  };
  parts.dial.addEventListener('pointerdown', (event) => {
    grip = { id: event.pointerId, y: event.clientY };
    isDragged = false;
  });
  const onMove = (event) => {
    if (grip?.id !== event.pointerId) return;
    const steps = Math.trunc((event.clientY - grip.y) / step());
    if (!steps) return;
    isDragged = true;
    grip.y += steps * step();
    on.turn(steps);
  };
  const onUp = (event) => grip?.id === event.pointerId && (grip = null);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  // What ends a turn of the dial is no press of it.
  parts.dial.addEventListener('click', (event) => {
    if (!isDragged) return;
    isDragged = false;
    event.stopPropagation();
  }, true);
  let wheeled = 0;
  parts.dial.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheeled += event.deltaY;
    const steps = Math.trunc(wheeled / 40);
    if (!steps) return;
    wheeled -= steps * 40;
    on.turn(Math.sign(steps));
  }, { passive: false });

  return {
    element: device,
    canvas,
    over,
    under,
    wheel,
    roll,
    show: controls.show,
    wind: controls.wind,
    jam: controls.jam,
    hold: controls.hold,
    placeAt: controls.placeAt,
    stationAt: controls.stationAt,
    turnOf: controls.turnOf,
    /** layout: 'wide', 'tall' or 'low'; unit: the px of one dot; under: the room under the device, px. */
    place(layout, unit, under) {
      const { size, out, parts: where } = LAYOUTS[layout];
      // Under the device where there is room for it, else over the lowest part of its glass, where it covers no control.
      strip.classList.toggle('inside', under < 44);
      strip.style.top = under < 44 ? `${(where.glass[1] + where.glass[3] - 4) * unit}px` : '';
      device.dataset.layout = layout;
      device.style.setProperty('--u', `${unit}px`);
      device.style.width = `${size[0] * unit}px`;
      device.style.height = `${size[1] * unit}px`;
      device.style.margin = [1, 2, 3, 0].map((side) => `${out[side] * unit}px`).join(' ');
      for (const [name, [x, y, w, h]] of Object.entries(where)) Object.assign(parts[name].style, { left: `${x * unit}px`, top: `${y * unit}px`, width: `${w * unit}px`, height: `${h * unit}px` });
    },
    /**
     * The words on it and for who cannot see it. targets: [[id, name]], and which of them the dial is on; what: { part: what it does now, or null }, for the
     * strip, and for the names of those that say it: the grips and the crank; `what.station` is what the radio is tuned to; lamp: the key of the word at the switch.
     */
    name({ targets, target, screen, what, lamp }) {
      // The switch is wired to the lamp that is within reach.
      const titles = { 'pad-left': 'left', 'pad-right': 'right', pinhole: 'menu', lamp };
      words = Object.fromEntries(Object.keys(KEYS).map((id) => [id, { title: say(titles[id] ?? id), what: what[id] ?? null }]));
      for (const id of Object.keys(labels)) labels[id].textContent = say(titles[id] ?? id);
      for (const id of ['select', 'do', 'back', 'lamp', 'latch', 'talk', 'bars', 'grille']) buttons[id].setAttribute('aria-label', say(titles[id] ?? id));
      buttons.radio.setAttribute('aria-label', `${say('radio')}: ${what.station}`);
      parts.place.querySelector('[role="slider"]').setAttribute('aria-label', say('place'));
      for (const id of ['pad-left', 'pad-right', 'crank']) buttons[id].setAttribute('aria-label', what[id] ? `${words[id].title}: ${what[id]}` : words[id].title);
      if (pointedAt) point(pointedAt);
      for (const id of ['next', 'previous', 'look']) buttons[id].setAttribute('aria-label', say(id));
      menuLabel.textContent = say('menu');
      canvas.setAttribute('aria-label', `${say('screen')}: ${screen}`);
      wheel.setAttribute('aria-label', say('dial'));
      options.replaceChildren(...targets.map(([id, text]) => make('span', { role: 'option', id: `lcd-option-${id.replace(/\W+/g, '-')}`, 'data-target': id, 'aria-selected': id === target, text })));
      wheel.setAttribute('aria-activedescendant', `lcd-option-${target.replace(/\W+/g, '-')}`);
    },
    /** A key goes down or up: its button goes with it. */
    push: (name, isDown) => (parts[name] ?? null)?.classList.toggle('down', isDown),
    unmount() {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
    },
  };
}
