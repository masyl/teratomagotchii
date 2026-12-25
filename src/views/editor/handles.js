import { onto, twicePart, withPart, withoutPart } from './edit.js';

/**
 * What a hand does to him on the picture itself (docs/VIEWS.md, editor): it chooses a part, takes it over his skin and turns it. It lies over the picture as lines and knobs, and knows of a
 * picture only what `half()` gives: { seat(id), hit(x, y), held(without) }, all in shares of the picture and places of the globe (scene.js), so that any picture of him will do.
 * Whatever a hand does here is done by `edit`, as a slider does it. A pointer that it takes does not come to the picture any more; the others turn the view and poke him as before.
 */

/** px: how near a knob has to be met; the least ring round a part, for a mouse and for a finger; a press that went less far is a click. */
const NEAR = 22;
const RING = { mouse: 36, touch: 48 };
const STILL = { mouse: 4, touch: 9 };
/** The knob that turns him is as large as this, px. */
const KNOB = { mouse: 7, touch: 11 };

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
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const round = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/**
 * box: the element with the picture. now(): { recipe, picked: the id of the part that is chosen, or null }. pick(id | null). edit: as index.js has it. name(part): what it is called.
 * → { draw(): after each picture, remove(): of the chosen one, get isBusy, off() }
 */
export function createHandles({ box, half, now, pick, edit, name }) {
  const [over, mark, ring] = [line('circle', 'over'), line('circle', 'mark'), line('circle', 'ring')];
  const spoke = line('line', 'spoke');
  const knob = line('circle', 'knob');
  const word = node('text', { class: 'word', 'text-anchor': 'middle' });
  const chosen = node('g', { 'data-ui': 'editor-chosen' }, [mark.element, spoke.element, ring.element, knob.element]);
  const sheet = node('svg', { class: 'handles', 'aria-hidden': 'true' }, [over.element, word, chosen]);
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
  const knobOf = (its, size) => [its.at[0] + size * Math.cos(its.turn), its.at[1] + size * Math.sin(its.turn)];

  /** The part under a spot of the picture: a hard one before a hole, and hair only where there is nothing else. */
  function partAt(p) {
    let [best, least] = [null, Infinity];
    for (const { id, kind } of now().recipe.parts) {
      const its = seat(id);
      if (!its?.isBefore || its.isDeep) continue;
      const k = far(p, its.at) / Math.max(its.r, by({ mouse: 9, touch: 18 }));
      const all = k + (kind === 'hair' ? 10 : ['mouth', 'orifice', 'scar'].includes(kind) ? 0.3 : 0);
      if (k <= 1 && all < least && seat(id, { isExact: true }).isSeen) [best, least] = [id, all];
    }
    return best;
  }
  /** What a hand would take there: { do, part }. */
  function under(p) {
    const { picked } = now();
    const its = picked && seat(picked);
    if (its?.isBefore) {
      const size = ringOf(its);
      if (far(p, knobOf(its, size)) <= NEAR) return { do: 'turn', part: picked };
      const away = far(p, its.at);
      if (away <= Math.max(Math.min(its.r, size - 8), 12)) return { do: 'move', part: picked };
      if (Math.abs(away - size) <= by({ mouse: 8, touch: 14 })) return { do: 'turn', part: picked };
    }
    const part = partAt(p);
    return part && { do: 'move', part };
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
        const caps = half().body?.caps ?? [];
        return (recipe) => (it.twin ? onto(twicePart(recipe, it.first).recipe, it.twin, dir, caps, it.first) : onto(recipe, it.first, dir, caps));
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
  };
  function move(p) {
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
    if (!it?.change) return;
    edit(it.change);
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
    if (!what || (isFinger && what.part !== now().picked)) return void others.set(event.pointerId, { from: p, moved: false, part: what?.part ?? null });
    event.stopPropagation();
    box.setPointerCapture(event.pointerId);
    held = { ...what, id: event.pointerId, from: p, moved: false, altKey: event.altKey };
    if (what.part !== now().picked) pick(what.part);
    show();
  });
  listen('pointermove', (event) => {
    const p = spot(event);
    if (held?.id === event.pointerId) {
      event.stopPropagation();
      if (!held.moved) {
        if (far(p, held.from) < by(STILL) || !half()?.where(held.part)) return;
        held.moved = true;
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
    hovered = what && !held && what.part !== picked ? what.part : null;
    box.dataset.hand = what ? (held?.moved ? 'holds' : what.do) : '';
    const its = hovered && seat(hovered);
    for (const one of [over.element, word]) one.style.display = its ? '' : 'none';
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
    const [kx, ky] = knobOf(mine, size);
    const [ex, ey] = knobOf(mine, Math.min(size, Math.max(mine.r, 6) + 4));
    mark.put({ cx: mine.at[0], cy: mine.at[1], r: Math.max(mine.r, 6) + 4 });
    ring.put({ cx: mine.at[0], cy: mine.at[1], r: size });
    spoke.put({ x1: ex, y1: ey, x2: kx, y2: ky });
    knob.put({ cx: kx, cy: ky, r: by(KNOB) });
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
