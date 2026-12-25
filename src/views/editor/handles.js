import { KINDS, LIMITS } from '../../body/index.js';
import { RADIUS, clamp } from '../../body/globe.js';
import { onto, restOn, strokeOf, twicePart, withNewStroke, withPart, withRoom, withoutPart } from './edit.js';

/**
 * What a hand does to him on the picture itself (docs/VIEWS.md, editor): it chooses a part, takes it over his skin, turns it, and makes it larger or deeper; and with a
 * tool it pulls, presses and turns his flesh. It lies over the picture as lines and knobs, and knows of a
 * picture only what `half()` gives: { seat(id), where(id), held(id), hit(x, y), grab(x, y), round(place, cm), hold(is) }, all in shares of the picture and places of the globe (scene.js), so that any picture of him will do.
 * Whatever a hand does here is done by `edit`, as a slider does it. A pointer that it takes does not come to the picture any more; the others turn the view and poke him as before.
 */

/** px: how near a knob has to be met; the least ring round a part, for a mouse and for a finger; a press that went less far is a click. */
const NEAR = 22;
const RING = { mouse: 36, touch: 48 };
const STILL = { mouse: 4, touch: 9 };
/** The knobs are as large as this, px; those for its size and its depth lie so far outside the ring, to the lower right and the lower left. */
const KNOB = { mouse: 8, touch: 12 };
const OUTSIDE = { mouse: 24, touch: 34 };
/** What is drawn on them, on a square from -4 to 4. */
const SIGNS = { size: 'M-3 3L3 -3M-0.5 -3H3V0.5M0.5 3H-3V-0.5', depth: 'M0 -4V4M-3 1L0 4L3 1' };

const SVG = 'http://www.w3.org/2000/svg';
const node = (tag, attributes = {}, children = []) => {
  const one = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) one.setAttribute(name, value);
  one.append(...children);
  return one;
};
const put = (one, values) => {
  for (const [name, value] of Object.entries(values)) one.setAttribute(name, typeof value === 'number' ? value.toFixed(1) : value);
};
/** Light over dark, to be seen on any skin and any ground. */
const line = (tag, name) => {
  const both = [node(tag, { class: 'dark' }), node(tag, { class: 'light' })];
  return { element: node('g', { class: name }, both), put: (values) => both.forEach((one) => put(one, values)) };
};
/** Where a stroke does half of what it does in its middle, of its reach: that is the line round it (flesh.js: (1 - rho^2)^3). */
const halfway = ({ reach, core = 0 }) => reach * (core + (1 - core) * 0.454);
/** A press goes so far in by a cm of the hand; a turn by so many degrees for a px. */
const PRESSES = 0.3;
const TURNS = 0.7;

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const round = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/**
 * box: the element with the picture. now(): { recipe, picked: the id of the part that is chosen, or null; hand, reach: of stage.js; stroke: one whose hold is to be seen, or null }.
 * wider(times): the reach. pick(id | null). edit: as index.js has it. name(part): what it is called; word(do): what a knob is for.
 * → { draw(): after each picture, remove(): of the chosen one, get isBusy, off() }
 */
export function createHandles({ box, half, now, pick, edit, name, wider, word: wordFor }) {
  const [over, mark, ring] = [line('circle', 'over'), line('circle', 'mark'), line('circle', 'ring')];
  const hold = line('path', 'hold');
  const spoke = line('line', 'spoke');
  const knob = line('circle', 'knob turn');
  /** For its size and its depth. */
  const more = Object.fromEntries(Object.entries(SIGNS).map(([key, d]) => {
    const [own, sign] = [line('circle', `knob ${key}`), node('path', { d, class: 'sign' })];
    own.element.append(sign);
    return [key, { element: own.element, put(x, y, size) {
      own.put({ cx: x, cy: y, r: size });
      put(sign, { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(size / 8).toFixed(2)})` });
    } }];
  }));
  const word = node('text', { class: 'word', 'text-anchor': 'middle' });
  const chosen = node('g', { 'data-ui': 'editor-chosen' }, [mark.element, spoke.element, ring.element, knob.element, more.size.element, more.depth.element]);
  const sheet = node('svg', { class: 'handles', 'aria-hidden': 'true' }, [over.element, hold.element, word, chosen]);
  box.append(sheet);

  let isFinger = matchMedia('(pointer: coarse)').matches;
  const by = (sizes) => sizes[isFinger ? 'touch' : 'mouse'];
  /** What the hand holds: { id: of the pointer, do, part, from, moved, … }; and those pointers that the picture has. */
  let held = null;
  const others = new Map();
  /** Where a mouse is over him, px, and what is under it. */
  let [at, hovered] = [null, null];

  const wide = () => [box.clientWidth || 1, box.clientHeight || 1];
  const spot = ({ clientX, clientY }) => {
    const { left, top } = box.getBoundingClientRect();
    return [clientX - left, clientY - top];
  };
  const share = (p) => wide().map((size, i) => p[i] / size);
  const partOf = (id) => now().recipe.parts.find((part) => part.id === id) ?? null;
  /** Where a part is in the picture, px: { at, r: how large, turn: of its up, isBefore: on this side of him, isSeen: nothing of him is before it }. */
  function seat(id, how) {
    const its = half()?.seat(id, how);
    if (!its) return null;
    const [w, h] = wide();
    return { ...its, at: [its.at[0] * w, its.at[1] * h], r: its.r * h };
  }
  const ringOf = ({ r }) => Math.min(Math.max(by(RING), r * 1.3 + 8), Math.min(...wide()) * 0.42);
  const onRing = ({ at: [x, y], turn }, size) => [x + size * Math.cos(turn), y + size * Math.sin(turn)];
  /** Where the knobs of a part are: they stay in the picture. */
  function knobsOf(id, its) {
    const size = ringOf(its);
    const { most } = KINDS[partOf(id).kind];
    const aside = (size + by(OUTSIDE)) * Math.SQRT1_2;
    const inside = (p) => p.map((v, i) => clamp(v, NEAR, wide()[i] - NEAR));
    return { turn: onRing(its, size), size: inside([its.at[0] + aside, its.at[1] + aside]), ...(most > 0 && { depth: inside([its.at[0] - aside, its.at[1] + aside]) }) };
  }

  /** The part under a spot of the picture: a hard one before a hole, and hair only where there is nothing else. */
  function partAt(p, { isBare = false } = {}) {
    let [best, least] = [null, Infinity];
    for (const { id, kind } of now().recipe.parts) {
      if (isBare && (kind === 'hair' || kind === 'scar')) continue;
      const its = seat(id);
      if (!its?.isBefore || its.isDeep) continue;
      const k = far(p, its.at) / Math.max(its.r, by({ mouse: 9, touch: 18 }));
      const all = k + (kind === 'hair' ? 10 : ['mouth', 'orifice', 'scar'].includes(kind) ? 0.3 : 0);
      if (k <= 1 && all < least && seat(id, { isExact: true }).isSeen) [best, least] = [id, all];
    }
    return best;
  }
  /** What a hand would take there: { do, part }, or with a tool his flesh: { do: 'stroke', what }. */
  function under(p) {
    const { picked, hand } = now();
    const its = picked && partOf(picked) && seat(picked);
    if (its?.isBefore) {
      const size = ringOf(its);
      const [near] = Object.entries(knobsOf(picked, its)).map(([key, on]) => ({ do: key, part: picked, away: far(p, on) })).sort((a, b) => a.away - b.away);
      if (near.away <= NEAR) return near;
      const away = far(p, its.at);
      if (away <= Math.max(Math.min(its.r, size - 8), 12)) return { do: 'move', part: picked };
      if (Math.abs(away - size) <= by({ mouse: 8, touch: 14 })) return { do: 'turn', part: picked };
    }
    // With a tool a finger takes his skin wherever it is, and a mouse where nothing sits in it.
    const part = hand && isFinger ? null : partAt(p, { isBare: Boolean(hand) });
    if (part) return { do: 'move', part };
    const dir = hand && half().hit(...share(p))?.dir;
    return dir ? { do: 'stroke', what: hand, dir } : null;
  }

  // ─── What is held ───
  const DO = {
    /** The part goes where the hand is on his skin, as he is without it; beside him, along his edge. */
    move: {
      begin(it, { altKey }) {
        const own = half().held(it.part);
        it.off = share([0, 1].map((i) => half().where(it.part)[i] * wide()[i] - it.from[i]));
        it.ground = (p) => own(...share(p).map((v, i) => v + it.off[i]));
        if (altKey) it.twin = twicePart(now().recipe, it.part)?.id ?? null;
        it.first = it.part;
      },
      to(it, p) {
        const dir = it.ground(p);
        if (!dir) return null;
        const { body } = half();
        const [id, of] = [it.twin ?? it.first, (recipe) => (it.twin ? twicePart(recipe, it.first).recipe : recipe)];
        it.last = (recipe) => restOn(of(recipe), id, dir, body, it.first);
        return (recipe) => onto(of(recipe), id, dir, body?.caps ?? [], it.first);
      },
    },
    turn: {
      begin(it) {
        it.middle = seat(it.part).at;
        it.angle = Math.atan2(it.from[1] - it.middle[1], it.from[0] - it.middle[0]);
        it.was = partOf(it.part).turn ?? 0;
      },
      to(it, p) {
        const angle = Math.atan2(p[1] - it.middle[1], p[0] - it.middle[0]);
        // Down is more on a screen: against the clock is less there, and more for a part.
        const turn = round(it.was - ((angle - it.angle) * 180) / Math.PI);
        return (recipe) => withPart(recipe, it.part, (part) => ({ ...part, turn }));
      },
    },
    /** As much larger as the hand is farther from its middle. */
    size: {
      begin: (it) => ((it.middle = seat(it.part).at), (it.was = partOf(it.part))),
      to(it, p) {
        const [least, most] = KINDS[it.was.kind].sizes;
        const size = clamp((it.was.size * far(p, it.middle)) / Math.max(1, far(it.from, it.middle)), least, most);
        return (recipe) => withPart(recipe, it.part, (part) => ({ ...part, size }));
      },
    },
    /** Down is deeper, by as many cm of him as the hand goes. */
    depth: {
      begin(it) {
        it.was = partOf(it.part);
        it.cm = it.was.size / seat(it.part).r;
      },
      to(it, p) {
        const depth = clamp((it.was.depth ?? 0) + (((p[1] - it.from[1]) * it.cm) / RADIUS) * 100, 0, KINDS[it.was.kind].most);
        return (recipe) => withPart(recipe, it.part, (part) => ({ ...part, depth }));
      },
    },
  };
  /** One stroke, from where the hand took him. */
  DO.stroke = {
    begin(it) {
      it.grab = half().grab(...share(it.from));
      // As many as there can be: the older ones are melted together, once.
      it.room = withRoom(now().recipe);
    },
    to(it, p) {
      if (!it.grab) return null;
      const { reach } = now();
      const stroke = strokeOf(it.what, { ...it.grab, reach });
      const [dx, dy] = [p[0] - it.from[0], p[1] - it.from[1]];
      if (it.what === 'pull') {
        const by = it.grab.by(...share(p));
        const k = Math.min(1, (LIMITS.pull * reach * 0.99) / Math.max(1e-6, Math.hypot(...by)));
        stroke.by = by.map((v) => v * k);
      } else if (it.what === 'press') stroke.amount = clamp((dy / wide()[1] / it.grab.high) * PRESSES, -LIMITS.press, LIMITS.press);
      // To the right is with the clock.
      else stroke.angle = clamp(-dx * TURNS, -LIMITS.turn, LIMITS.turn);
      const isNothing = Math.hypot(dx, dy) < 2;
      return (recipe) => (isNothing ? recipe : withNewStroke(it.room, stroke));
    },
  };
  function move(p) {
    held.at = p;
    const change = DO[held.do].to(held, p);
    if (!change) return;
    held.change = change;
    edit(change, { isDragged: true });
    // The copy is there once it has room.
    if (held.twin && now().picked !== held.twin && partOf(held.twin)) pick(held.twin);
  }
  function letGo() {
    const it = held;
    held = null;
    if (it?.moved) half()?.hold(false);
    if (!it?.change) return;
    edit(it.last ?? it.change);
    if (it.twin && !partOf(it.twin)) pick(it.first);
  }

  // ─── The pointers ───
  const offs = [];
  const listen = (type, fn) => {
    box.addEventListener(type, fn, true);
    offs.push(() => box.removeEventListener(type, fn, true));
  };
  const isButton = ({ target }) => Boolean(target.closest?.('button'));
  listen('pointerdown', (event) => {
    if (isButton(event) || !half()) return;
    if (held) return void event.stopPropagation();
    if (event.button > 0) return;
    isFinger = event.pointerType === 'touch';
    const p = spot(event);
    const what = others.size ? null : under(p);
    // A finger that goes round him may begin on a part: it takes only the one that is chosen.
    if (!what || (isFinger && what.do !== 'stroke' && what.part !== now().picked)) return void others.set(event.pointerId, { from: p, moved: false, part: what?.part ?? null });
    event.stopPropagation();
    box.setPointerCapture(event.pointerId);
    held = { ...what, id: event.pointerId, from: p, moved: false, altKey: event.altKey };
    if ((what.part ?? null) !== now().picked) pick(what.part ?? null);
    show();
  });
  listen('pointermove', (event) => {
    const p = spot(event);
    if (held?.id === event.pointerId) {
      event.stopPropagation();
      if (!held.moved) {
        // On a knob nothing else can be meant.
        if (far(p, held.from) < (['move', 'stroke'].includes(held.do) ? by(STILL) : 2) || !half() || (held.part && !half().where(held.part))) return;
        held.moved = true;
        half().hold(true);
        DO[held.do].begin(held, held);
      }
      return void move(p);
    }
    const other = others.get(event.pointerId);
    if (other && far(p, other.from) >= by(STILL)) other.moved = true;
    if (event.pointerType !== 'touch' && !event.buttons) {
      at = isButton(event) ? null : p;
      show();
    }
  });
  const up = (event) => {
    if (held?.id === event.pointerId) {
      event.stopPropagation();
      // A click on what is chosen already chooses the one that lies on it.
      const isClick = !held.moved && held.do === 'move' && event.type === 'pointerup';
      letGo();
      if (isClick) pick(partAt(spot(event)) ?? now().picked);
      return void show();
    }
    const other = others.get(event.pointerId);
    others.delete(event.pointerId);
    if (other && !other.moved && event.type === 'pointerup' && !others.size) pick(other.part);
  };
  listen('pointerup', up);
  listen('pointercancel', up);
  listen('lostpointercapture', (event) => held?.id === event.pointerId && letGo());
  // The wheel over his skin, with a tool: a larger or a smaller hold. Two fingers that pinch come nearer as ever.
  listen('wheel', (event) => {
    if (event.ctrlKey || !(held ? held.do === 'stroke' : at && half() && under(at)?.do === 'stroke')) return;
    event.preventDefault();
    event.stopPropagation();
    const by_ = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    wider(Math.exp(clamp(-by_ * 0.0015, -0.2, 0.2)));
    if (held?.moved) move(held.at);
    show();
  });
  const leave = () => ((at = null), show());
  box.addEventListener('pointerleave', leave);
  offs.push(() => box.removeEventListener('pointerleave', leave));

  // ─── What is seen ───
  let asked = 0;
  /** With the next picture of the page. */
  const show = () => (asked ||= requestAnimationFrame(() => ((asked = 0), draw())));
  function draw() {
    const { picked } = now();
    const what = held ?? (at && half() ? under(at) : null);
    hovered = what?.part && !held && what.part !== picked ? what.part : null;
    box.dataset.hand = what ? (held?.moved ? 'holds' : what.do) : '';
    // The hold of a stroke: of the one that a hand would make or makes, or of the one that is chosen in the panel.
    const { reach, stroke } = now();
    const ofStroke = what?.do === 'stroke' ? { ...strokeOf(what.what, { dir: [0, 0, 1], reach }), at: what.grab?.dir ?? what.dir } : stroke;
    const edge = ofStroke && half() ? half().round(ofStroke.at, halfway(ofStroke)) : [];
    hold.element.style.display = edge.length ? '' : 'none';
    if (edge.length) hold.put({ d: `M${edge.map(([x, y]) => `${(x * wide()[0]).toFixed(1)} ${(y * wide()[1]).toFixed(1)}`).join('L')}Z` });
    const its = hovered && seat(hovered);
    over.element.style.display = its ? '' : 'none';
    word.textContent = '';
    if (its) {
      const r = Math.max(its.r, 9) + 4;
      over.put({ cx: its.at[0], cy: its.at[1], r });
      word.textContent = name(partOf(hovered));
      put(word, { x: its.at[0], y: Math.max(16, its.at[1] - r - 7) });
    }
    const mine = picked && partOf(picked) && seat(picked);
    chosen.style.display = mine ? '' : 'none';
    if (!mine) return;
    // On his other side, or in him: only where it is.
    chosen.setAttribute('class', `chosen${mine.isBefore ? '' : ' behind'}${mine.isDeep ? ' deep' : ''}`);
    const size = ringOf(mine);
    const knobs = knobsOf(picked, mine);
    const [kx, ky] = knobs.turn;
    const [ex, ey] = onRing(mine, Math.min(size, Math.max(mine.r, 6) + 4));
    mark.put({ cx: mine.at[0], cy: mine.at[1], r: Math.max(mine.r, 6) + 4 });
    ring.put({ cx: mine.at[0], cy: mine.at[1], r: size });
    spoke.put({ x1: ex, y1: ey, x2: kx, y2: ky });
    knob.put({ cx: kx, cy: ky, r: by(KNOB) });
    for (const [key, one] of Object.entries(more)) {
      one.element.style.display = knobs[key] ? '' : 'none';
      if (knobs[key]) one.put(...knobs[key], by(KNOB));
    }
    // What the one under the mouse, or in the hand, is for.
    const on = what?.part === picked && mine.isBefore && knobs[what.do];
    if (on) {
      word.textContent = wordFor(what.do);
      put(word, { x: clamp(on[0], 40, wide()[0] - 40), y: on[1] > wide()[1] - 40 || what.do === 'turn' ? on[1] - by(KNOB) - 8 : on[1] + by(KNOB) + 16 });
    }
  }

  return {
    draw,
    /** Of the part that is chosen. */
    remove() {
      const { picked } = now();
      if (!picked || held || !partOf(picked)) return;
      pick(null);
      edit((recipe) => withoutPart(recipe, picked));
    },
    get isBusy() { return Boolean(held?.moved); },
    off() {
      letGo();
      cancelAnimationFrame(asked);
      offs.forEach((off) => off());
      sheet.remove();
    },
  };
}
