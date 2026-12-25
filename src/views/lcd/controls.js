/**
 * The controls of the shell beside the dial and the three buttons (docs/VIEWS.md part 12): the slider of the places, the wheel of the radio, the two grips, the
 * switch of the lamp, the latch, the talk button, the crank, the button of the bars and the grille. Each is a real button (the slider a real slider) laid over what moves. None keeps anything: `show` puts it where the facts are, and a
 * control that is pushed and may not go there springs back.
 */
import { shape } from './icons.js';
import { make, svg } from './make.js';
import { PLACES } from './model.js';

const part = (name, children = []) => make('i', { class: name, 'aria-hidden': 'true' }, children);
/** The way to turn, moulded round the dish of the crank. */
const ROUND = '<svg viewBox="0 0 48 48" aria-hidden="true"><g><path d="M7.1 17.8A18 18 0 0 1 37.8 12.4"/><path class="head" d="M41.6 17 41.2 9.5 34.3 15.3z"/></g><g transform="rotate(180 24 24)"><path d="M7.1 17.8A18 18 0 0 1 37.8 12.4"/><path class="head" d="M41.6 17 41.2 9.5 34.3 15.3z"/></g></svg>';
/** So far a finger goes before it is a drag and no press, px. */
const SLACK = 5;
/** Held longer than this, the button of the bars is let go of; pressed shorter, it stays down. ms */
const HELD = 350;
/** How far the arm of the crank goes before the ratchet stops it, when time stands still, and from tick to tick. Degrees. */
const [STUCK, TICK] = [20, 45];

/** How far the wheel of the radio goes from one station to the next, as a share of its height. */
const NOTCH = 0.62;

/** What gets which class, which words and which picture beside them; the grips have their picture in the rubber, the slider one at each notch. */
export const LEGENDS = { place: null, radio: null, lamp: 'light', latch: 'turn', talk: null, crank: 'clock', bars: null, grille: 'sound' };

/**
 * put(name, children, attributes): makes a part of the device; button(name, press, children, attributes): its button; fast: nothing moves by itself.
 * on: { left, right, lamp, latch, talk, crank(isTurned), tick, bars(isOpen), grille, place(place), over(place or null: the notch under a hand that has not let go), radio, tune(steps) }
 */
export function createControls({ put, button, fast, on }) {
  const parts = {};
  const labels = {};
  const add = (name, children, node, attributes) => {
    if (name in LEGENDS) labels[name] = make('span', { class: 'word' });
    const legend = labels[name] && make('span', { class: 'legend', 'aria-hidden': 'true' }, [...(LEGENDS[name] ? [shape(LEGENDS[name])] : []), labels[name]]);
    parts[name] = put(name, [...children, ...(legend ? [legend] : []), node], attributes);
    return parts[name];
  };

  /** A press that comes after a drag is none. isDragged() is asked at the moment of the click. */
  function pressed(node, isDragged) {
    node.addEventListener('click', (event) => isDragged() && event.stopPropagation(), true);
  }

  // ─── The grips ───
  for (const [hand, name] of [['left', 'pad-left'], ['right', 'pad-right']]) {
    add(name, [part('paint'), part('grip', [shape(hand)])], button(name, () => on[hand](), [], { 'aria-pressed': 'false' }));
  }

  // ─── The slider of the places: five notches, one below the other ───
  const notches = PLACES.map((place) => make('b', { class: 'notch', 'data-notch': place }, [shape(place.toLowerCase())]));
  const slider = make('div', { class: 'slider', role: 'slider', tabindex: '0', 'data-ui': 'lcd-place', 'aria-orientation': 'vertical', 'aria-valuemin': 1, 'aria-valuemax': PLACES.length }, [part('slot'), ...notches, part('thumb')]);
  add('place', [], slider);
  let pushed = null;
  /** The notch at a height on the page, and how far down the slot that is, in notches from the first. */
  const along = (y) => {
    const { top, height } = slider.getBoundingClientRect();
    return Math.min(PLACES.length - 1, Math.max(0, ((y - top) / height) * PLACES.length - 0.5));
  };
  const at = () => Number(slider.getAttribute('aria-valuenow')) - 1;
  slider.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    pushed = { id: event.pointerId, y: event.clientY, from: at(), over: null };
    slider.setPointerCapture(event.pointerId);
  });
  slider.addEventListener('pointermove', (event) => {
    if (pushed?.id !== event.pointerId || (pushed.over === null && Math.abs(event.clientY - pushed.y) < SLACK)) return;
    const to = along(event.clientY);
    const over = Math.round(to);
    parts.place.classList.add('held');
    slider.style.setProperty('--at', to);
    if (over === pushed.over) return;
    if (pushed.over !== null) on.tick();
    pushed.over = over;
    on.over(PLACES[over]);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    slider.addEventListener(type, (event) => {
      if (pushed?.id !== event.pointerId) return;
      const { from, over } = pushed;
      pushed = null;
      parts.place.classList.remove('held');
      slider.style.removeProperty('--at');
      if (over !== null) on.over(null);
      const to = over ?? Math.round(along(event.clientY));
      // Let go where it was, it stays there.
      if (type === 'pointerup' && (over === null || to !== from)) on.place(PLACES[to]);
    });
  }
  // As a slider goes that has the keys.
  slider.addEventListener('keydown', (event) => {
    const to = { ArrowUp: at() - 1, ArrowDown: at() + 1, Home: 0, End: PLACES.length - 1 }[event.code];
    if (to === undefined || event.repeat) return;
    event.preventDefault();
    if (PLACES[to] && to !== at()) on.place(PLACES[to]);
  });

  // ─── The wheel of the radio: pressed, it clicks on or off; turned, it goes from station to station, whose names are printed around it ───
  const names = part('names', [make('b'), make('b'), make('b')]);
  add('radio', [part('drum', [names])], button('radio', () => on.radio(), [], { role: 'switch', 'aria-checked': 'false' }));
  let rolled = null;
  let isRolled = false;
  let station = 0;
  let print = () => '';
  const letter = (from) => [...names.children].forEach((node, i) => (node.textContent = print(from + i - 1)));
  /** Turned by hand so far, in notches: the names go with it, and round again. */
  const roll = (far) => {
    const whole = Math.round(far);
    letter(station + whole);
    names.style.setProperty('--roll', whole - far);
  };
  pressed(parts.radio, () => isRolled);
  parts.radio.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    isRolled = false;
    rolled = { id: event.pointerId, y: event.clientY, far: 0 };
    event.target.setPointerCapture(event.pointerId);
  });
  parts.radio.addEventListener('pointermove', (event) => {
    if (rolled?.id !== event.pointerId) return;
    const px = rolled.y - event.clientY;
    if (!isRolled && Math.abs(px) < SLACK) return;
    isRolled = true;
    parts.radio.classList.add('held');
    const was = Math.round(rolled.far);
    rolled.far = px / (parts.radio.clientHeight * NOTCH);
    if (Math.round(rolled.far) !== was) on.tick();
    roll(rolled.far);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    parts.radio.addEventListener(type, (event) => {
      if (rolled?.id !== event.pointerId) return;
      const steps = Math.round(rolled.far);
      rolled = null;
      parts.radio.classList.remove('held');
      roll(0);
      if (type === 'pointerup' && steps) on.tune(steps);
      setTimeout(() => (isRolled = false));
    });
  }
  let wheeled = 0;
  parts.radio.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheeled += event.deltaY;
    const steps = Math.trunc(wheeled / 40);
    if (!steps) return;
    wheeled = 0;
    on.tune(Math.sign(steps));
  }, { passive: false });

  // ─── What goes from one side to the other: pushed, or pressed ───
  function slide(name, children, press, share) {
    const node = button(name, press, [], { role: 'switch', 'aria-checked': 'false' });
    const holder = add(name, children, node);
    let grip = null;
    let isDragged = false;
    pressed(holder, () => isDragged);
    const isOver = () => holder.classList.contains('on');
    holder.addEventListener('pointerdown', (event) => {
      if (event.button) return;
      isDragged = false;
      grip = { id: event.pointerId, x: event.clientX, from: Number(isOver()), to: Number(isOver()) };
      event.target.setPointerCapture(event.pointerId);
    });
    holder.addEventListener('pointermove', (event) => {
      if (grip?.id !== event.pointerId) return;
      const far = event.clientX - grip.x;
      if (!isDragged && Math.abs(far) < SLACK) return;
      isDragged = true;
      grip.to = Math.min(1, Math.max(0, grip.from + far / (holder.clientWidth * share)));
      holder.classList.add('held');
      holder.style.setProperty('--at', grip.to);
    });
    const letGo = (event) => {
      if (grip?.id !== event.pointerId) return;
      const { from, to } = grip;
      grip = null;
      holder.classList.remove('held');
      holder.style.removeProperty('--at');
      if (event.type === 'pointerup' && isDragged && Math.abs(to - from) > 0.5) press();
      setTimeout(() => (isDragged = false));
    };
    holder.addEventListener('pointerup', letGo);
    holder.addEventListener('pointercancel', letGo);
  }
  slide('lamp', [part('slot'), part('knob')], () => on.lamp(), 0.44);
  slide('latch', [part('slot'), part('lever', [part('tip')])], () => on.latch(), 0.4);

  // ─── The talk button, and the one of the bars, which stays down while its page is up ───
  const rubber = (picture) => make('span', { class: 'cap grey', 'aria-hidden': 'true' }, [shape(picture)]);
  add('talk', [rubber('talk')], button('talk', () => on.talk(), []), { class: 'well' });

  let since = null;
  const isUp = () => parts.bars.classList.contains('on');
  /** Down: the page comes up. Up again: it goes when it was held, or was up already. */
  const hold = {
    down() {
      since = { at: performance.now(), wasUp: isUp() };
      if (!since.wasUp) on.bars(true);
    },
    up() {
      if (!since) return;
      const { at, wasUp } = since;
      since = null;
      if (wasUp || performance.now() - at > HELD) on.bars(false);
    },
  };
  let isDone = false;
  add('bars', [rubber('bars')], button('bars', ({ detail }) => {
    // A pointer has done it already; a key has not. The click of a finger comes a while after it.
    if (!detail || !isDone) on.bars(!isUp());
    isDone = false;
  }, [], { 'aria-pressed': 'false' }), { class: 'well' });
  parts.bars.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    event.target.setPointerCapture(event.pointerId);
    isDone = false;
    hold.down();
  });
  for (const type of ['pointerup', 'pointercancel']) {
    parts.bars.addEventListener(type, () => {
      if (!since) return;
      hold.up();
      isDone = true;
    });
  }

  // ─── The crank ───
  const arm = part('arm', [part('rod'), part('grasp')]);
  add('crank', [part('dish', [svg(ROUND)]), arm, part('hub')], button('crank', () => on.crank(false), []));
  let rounds = 0;
  const turnTo = (degrees) => arm.style.setProperty('--arm', `${rounds * 360 + degrees}deg`);
  let wound = null;
  let isWound = false;
  pressed(parts.crank, () => isWound);
  const angleOf = (event) => {
    const { left, top, width, height } = parts.crank.getBoundingClientRect();
    const [x, y] = [event.clientX - left - width / 2, event.clientY - top - height / 2];
    return Math.hypot(x, y) < 5 ? null : (Math.atan2(y, x) * 180) / Math.PI;
  };
  parts.crank.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    isWound = false;
    // gone: how far round the finger is; far: how far it ever was, which is where the ratchet holds the arm.
    wound = { id: event.pointerId, angle: angleOf(event), gone: 0, far: 0, isStuck: false };
    event.target.setPointerCapture(event.pointerId);
  });
  parts.crank.addEventListener('pointermove', (event) => {
    if (wound?.id !== event.pointerId) return;
    const angle = angleOf(event);
    if (angle === null) return;
    if (wound.angle !== null) wound.gone += ((angle - wound.angle + 540) % 360) - 180;
    wound.angle = angle;
    if (Math.abs(wound.gone) > 10) isWound = true;
    if (!isWound || wound.isStuck) return;
    const was = wound.far;
    wound.far = Math.max(was, wound.gone);
    arm.classList.add('held');
    if (!parts.crank.classList.contains('on') && wound.far >= STUCK) {
      wound.isStuck = true;
      turnTo(STUCK);
      return on.crank(true);
    }
    if (Math.floor(wound.far / TICK) > Math.floor(was / TICK) && wound.far < 360) on.tick();
    if (wound.far < 360) return turnTo(wound.far);
    // Once round. Whoever goes on turning goes on.
    rounds += 1;
    wound.far -= 360;
    wound.gone -= 360;
    turnTo(wound.far);
    return on.crank(true);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    parts.crank.addEventListener(type, (event) => {
      if (wound?.id !== event.pointerId) return;
      wound = null;
      arm.classList.remove('held');
      turnTo(0);
      setTimeout(() => (isWound = false));
    });
  }

  // ─── The grille: a plate behind the holes ───
  add('grille', [part('holes'), part('plate')], button('grille', () => on.grille(), [], { role: 'switch', 'aria-checked': 'true' }));

  const JAMS = {
    'pad-left': ['.grip', 'translate', ['0', '6%', '0', '4%', '0']],
    'pad-right': ['.grip', 'translate', ['0', '-6%', '0', '-4%', '0']],
    lamp: ['.knob', 'translate', ['0', 'calc(var(--way) * 24%)', '0', 'calc(var(--way) * 10%)', '0']],
    latch: ['.lever', 'translate', ['0', 'calc(var(--way) * 30%)', '0']],
    crank: ['.arm', 'transform', ['rotate(0)', `rotate(${STUCK}deg)`, 'rotate(0)', 'rotate(7deg)', 'rotate(0)']],
    talk: ['.cap', 'scale', ['1', '0.97', '1']],
    radio: ['.names', 'translate', ['0', '0 14%', '0', '0 -7%', '0']],
    place: ['.thumb', 'translate', ['0', '0 26%', '0', '0 -14%', '0']],
  };

  return {
    parts,
    labels,
    hold,
    /** Where everything is: the facts, and nothing else. talk: whether there is something to say; crank: whether it can be turned. */
    show(facts) {
      for (const [name, isOn] of Object.entries(facts)) {
        parts[name].classList.toggle('on', isOn);
        const node = parts[name].querySelector('button, [role="slider"]');
        for (const state of ['aria-pressed', 'aria-checked']) if (node.hasAttribute(state)) node.setAttribute(state, isOn);
      }
    },
    /** The slider: at which place it stands, what that is called, and the notch whose lamp is lit because a story asks to go there, or null. */
    placeAt(place, name, asked) {
      slider.setAttribute('aria-valuenow', PLACES.indexOf(place) + 1);
      slider.setAttribute('aria-valuetext', name);
      slider.style.setProperty('--stands', PLACES.indexOf(place));
      for (const node of notches) {
        node.classList.toggle('here', node.dataset.notch === place);
        node.classList.toggle('asked', node.dataset.notch === asked);
      }
    },
    /** The wheel: the number of its station, and what is printed for each number, over the first and the last one too. */
    stationAt(index, printed) {
      [station, print] = [index, printed];
      if (!rolled) roll(0);
    },
    /** Where a hand goes that turns the wheel so many notches: two points on the page. */
    turnOf(steps) {
      const { left, top, width, height } = parts.radio.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      return [[x, y], [x, y - steps * height * NOTCH]];
    },
    /** Once round, for a press. */
    wind() {
      rounds += 1;
      turnTo(0);
    },
    /** It was pushed, and does not go. */
    jam(name) {
      if (fast || !JAMS[name]) return;
      const [what, how, steps] = JAMS[name];
      parts[name].querySelector(what).animate(steps.map((step) => ({ [how]: step })), { duration: 280, easing: 'ease-out' });
    },
  };
}
