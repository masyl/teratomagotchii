/**
 * View 3, the room from above (docs/VIEWS.md part 11): Toma walks through it in sixteen colours, and what he faces is what he does something with. It
 * keeps nothing of the game: where he stands, what is open in the box and what is moving can all be made again from a State.
 */
import { can, is, nameOf, plain } from '../../game/read.js';
import { createStatus } from '../shared/status.js';
import { scaleFor } from '../shared/pixels.js';
import { lines, placeLines, storyLines } from '../shared/told.js';
import { endOf, firstFor, lettersOf, listHigh, pagesOf, paintIdle, paintList, paintStrip, paintTell, roomIn, rowsOf, TELL } from './box.js';
import { actionsAt, lying, takenBy } from './marks.js';
import { mixed, packed, palettes } from './palette.js';
import { createPicture, moveOf, RIDES } from './picture.js';
import { isFree, keyOf, MARKS, next, pathTo, placeOf, reaching, sameTile, STANDS, standsAt, TILE, tilesOf } from './plan.js';
import { HEIGHT, WIDTH } from './room.js';
import { createScreen } from './screen.js';
import { createSounds } from './sounds.js';
import { STRINGS } from './strings.js';
import { isDark } from './light.js';
import { STYLE } from './style.js';

/** This view, as whoever asked for a turn. */
const ME = 'top';
/** One tile takes so long, ms; what is done, so long. */
const STEP = 210;
const DEED = 420;
/** To stand before another place for so long is to stop there: who walks by one press after the other does not. */
const STOP = 220;
/** Gotchii gets up on Toma's head in so long, and down again. */
const HOP = 260;
/** The colours of the next period come in so many steps, one every so many ms. */
const FADE = { steps: 6, ms: 90 };
/** Twice a second everybody breathes. */
const BEAT = 500;
/** The strip under the picture, in its pixels; the box is that far from the picture's edge. */
const STRIP = 24;
const MARGIN = 6;
/** The buttons for a finger: so high at the bottom, so wide at a side, px. */
const PADS = 200;
const SIDE = 130;
/** So many turns stay in the log. */
const KEPT = 200;
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
const ARROWS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const clamp = (value, least, most) => Math.min(most, Math.max(least, value));

function make(tag, { text, ...rest } = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(rest)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  node.append(...children);
  return node;
}

/** A canvas that shows a screen of palette numbers. */
function createSurface(className) {
  const canvas = make('canvas', { class: className, 'aria-hidden': 'true' });
  const context = canvas.getContext('2d');
  let image = null;
  return {
    canvas,
    /** x, y, wide, high: the part of the screen that is seen; light: 1 where the first colours hold, else the second; without it, the first. */
    show(screen, [x, y, wide, high], [day, dark], light) {
      if (canvas.width !== wide || canvas.height !== high || !image) {
        canvas.width = wide;
        canvas.height = high;
        image = context.createImageData(wide, high);
      }
      const to = new Uint32Array(image.data.buffer);
      for (let j = 0; j < high; j++) {
        for (let i = 0; i < wide; i++) {
          const at = (y + j) * screen.width + x + i;
          const colour = screen.data[at];
          to[j * wide + i] = colour > 15 ? 0 : light && !light[at] ? dark[colour] : day[colour];
        }
      }
      context.putImageData(image, 0, 0);
    },
    place(left, top, wide, high) {
      Object.assign(canvas.style, { left: `${left}px`, top: `${top}px`, width: `${wide}px`, height: `${high}px` });
    },
  };
}

export async function mount({ root, link, page }) {
  const say = page.t(STRINGS);
  const sounds = createSounds(page);
  const picture = createPicture();
  const views = page.menu();
  const status = createStatus(page);
  const [roomSurface, stripSurface, boxSurface] = [createSurface('room'), createSurface(''), createSurface('')];
  const over = make('nav', { class: 'over' });
  const viewBox = make('div', { class: 'view' }, [roomSurface.canvas, over]);
  const strip = make('div', { class: 'strip' }, [stripSurface.canvas, make('div', { class: 'views' }, [views])]);
  const choices = make('div', { role: 'group' });
  const box = make('div', { class: 'box', 'data-ui': 'box' }, [boxSurface.canvas, choices]);
  const pads = make('div', { class: 'pads', hidden: '' });
  const log = make('div', { role: 'log', 'aria-live': 'polite' });
  const read = make('div', { class: 'read' }, [log, status.element]);
  const main = make('main', { class: 'top' }, [viewBox, strip, box, pads, read]);
  root.append(make('style', { text: STYLE }), main);

  await link.ready;
  let state = link.state;
  let things = lying(state);

  // ─── What it looks like: the colours, and what goes where ───

  /** The room's two sets as numbers, and those of everything around it. */
  let colours;
  let pageColours;
  /** The sets that are shown, as '#rrggbb', and the period they are of; from: the ones before, while they change; since: from when on. */
  let sets;
  let painted = null;
  let fade = null;
  function paint() {
    const { page: own, day, dark } = palettes({ skin: page.get('skin'), vision: page.get('vision'), period: state.time.period });
    pageColours = [packed(own), packed(own)];
    own.forEach((hex, i) => main.style.setProperty(`--p${i}`, hex));
    const { period } = state.time;
    // By day the picture has no dark of its own: it comes from the day's colours, and goes to them from what most of the room was.
    const from = () => (isDark(painted) && isDark(period) ? sets : isDark(painted) && !is(state, 'Bulb is On') ? [sets[1], sets[1]] : [sets[0], sets[0]]);
    fade = painted !== null && painted !== period && !page.fast ? { from: from(), since: performance.now(), step: 0 } : null;
    painted = period;
    sets = [day, dark];
    colours = (fade?.from ?? sets).map(packed);
  }
  /** One step on, when it is time for one. → whether the colours changed */
  function blend() {
    if (!fade) return false;
    const step = Math.min(FADE.steps, Math.floor((performance.now() - fade.since) / FADE.ms));
    if (step === fade.step) return false;
    fade.step = step;
    colours = sets.map((set, i) => packed(set.map((hex, n) => mixed(fade.from[i][n], hex, step / FADE.steps))));
    if (step === FADE.steps) fade = null;
    return true;
  }
  paint();

  /**
   * scale; view: [left, top, wide, high] in px of the screen; seen: what is seen of the room at once, in its own pixels; isOver: the box is over the
   * picture, else it has a place of its own; boxAt: [left, bottom] px, and boxWide in pixels; isLarge: rows for a finger; most: so high can a list be, in pixels.
   */
  let where;
  let isTouch = null;
  function arrange() {
    const { width, height } = main.getBoundingClientRect();
    isTouch = page.touch;
    const isOwn = height >= width * 1.2 && height >= 560;
    let scale = scaleFor(width, height, { fit: [WIDTH, HEIGHT + STRIP] });
    if (isOwn) scale = Math.max(2, Math.floor(width / 195));
    const padsHigh = isTouch && isOwn ? Math.min(PADS, Math.floor(height * 0.26)) : 0;
    const under = STRIP * scale + (isOwn ? (TELL + 4) * scale + padsHigh : 0);
    const seen = [Math.min(WIDTH, Math.max(1, Math.floor(width / scale))), Math.min(HEIGHT, Math.max(1, Math.floor((height - under) / scale)))];
    const [wide, high] = [seen[0] * scale, seen[1] * scale];
    const left = Math.floor((width - wide) / 2);
    const top = Math.max(0, Math.floor((height - high - under) / 2));
    const stripWide = Math.max(1, Math.min(WIDTH, Math.floor(width / scale)));
    const boxWide = Math.max(60, isOwn ? stripWide - 2 : Math.min(seen[0] - MARGIN * 2, 296));
    where = { scale, left, top, wide, high, seen, isOwn, stripWide, boxWide, isLarge: isTouch, most: isOwn ? clamp(seen[1] - 20, TELL, 156) : clamp(Math.floor(seen[1] * 0.4), TELL, 96) };
    main.style.setProperty('--s', scale);
    Object.assign(viewBox.style, { left: `${left}px`, top: `${top}px`, width: `${wide}px`, height: `${high}px` });
    const stripLeft = Math.floor((width - stripWide * scale) / 2);
    Object.assign(strip.style, { left: `${stripLeft}px`, top: `${top + high}px`, width: `${stripWide * scale}px`, height: `${STRIP * scale}px` });
    stripSurface.place(0, 0, stripWide * scale, STRIP * scale);
    where.boxLeft = isOwn ? stripLeft + scale : left + Math.floor((seen[0] - boxWide) / 2) * scale;
    where.boxTop = top + high + (STRIP + 2) * scale;
    layPads(padsHigh, width, height);
  }

  // ─── The buttons for a finger ───

  /** high: what they have for themselves at the bottom; else they are at the picture's sides, when there is room; else only B and the menu, in its corner. */
  function layPads(high, width, height) {
    pads.hidden = !isTouch;
    pads.replaceChildren();
    if (!isTouch) return;
    const add = (id, text, label, [x, y, w, h], listen) => {
      const node = make('button', { type: 'button', 'data-pad': id, 'aria-label': label, tabindex: '-1', text });
      Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      node.addEventListener('mousedown', (event) => event.preventDefault());
      listen(node);
      pads.append(node);
    };
    const tap = (fn) => (node) => node.addEventListener('click', fn);
    /** Held down, he goes on. A press without a finger (a screen reader's) is one tile. */
    const hold = (way) => (node) => {
      node.addEventListener('pointerdown', (event) => {
        node.setPointerCapture(event.pointerId);
        node.setAttribute('data-down', '');
        press(way);
      });
      for (const type of ['pointerup', 'pointercancel']) {
        node.addEventListener(type, () => {
          node.removeAttribute('data-down');
          letGo(way);
        });
      }
      node.addEventListener('click', ({ detail }) => {
        if (detail) return;
        press(way);
        letGo(way);
      });
    };
    const isFull = high > 0 || where.left >= SIDE;
    if (!isFull) {
      const [x, y] = [where.left + where.wide - 118, where.top + 6];
      add('b', 'B', say('b'), [x, y, 44, 44], tap(pressB));
      add('menu', say('menu'), say('menu'), [x + 50, y, 62, 44], tap(pressMenu));
      return;
    }
    const least = high ? height - high : height - 230;
    const tall = high || 220;
    const size = Math.floor(Math.min((tall - 14) / 3, high ? 60 : (where.left - 12) / 3));
    const [x, y] = [high ? 14 : 6, least + Math.floor((tall - size * 3) / 2)];
    const hub = make('div', { class: 'hub' });
    Object.assign(hub.style, { left: `${x + size - 3}px`, top: `${y + size - 3}px`, width: `${size + 6}px`, height: `${size + 6}px` });
    add('up', '▲', say('up'), [x + size, y, size, size], hold('up'));
    add('left', '◀', say('left'), [x, y + size, size, size], hold('left'));
    add('right', '▶', say('right'), [x + size * 2, y + size, size, size], hold('right'));
    add('down', '▼', say('down'), [x + size, y + size * 2, size, size], hold('down'));
    pads.append(hub);
    const right = width - (high ? 14 : 6);
    if (high) {
      add('a', 'A', say('a'), [right - 76, y, 76, 76], tap(pressA));
      add('b', 'B', say('b'), [right - 156, y + 34, 70, 70], tap(pressB));
      add('menu', say('menu'), say('menu'), [right - 116, y + size * 3 - 44, 92, 44], tap(pressMenu));
    } else {
      add('menu', say('menu'), say('menu'), [right - 84, y - 60, 84, 44], tap(pressMenu));
      add('a', 'A', say('a'), [right - 76, y, 76, 76], tap(pressA));
      add('b', 'B', say('b'), [right - 100, y + 84, 70, 70], tap(pressB));
    }
  }

  // ─── Toma, and where he is ───

  const toma = { tile: [...(STANDS[state.here] ?? STANDS.Desk).first], way: (STANDS[state.here] ?? STANDS.Desk).way, from: null, since: 0, steps: 0 };
  /** The ways he still has to go, and what he does when he is there. */
  let path = [];
  let arrive = null;
  /** The ways that are held down, the last one first. */
  const held = [];
  /** A way that was pressed and let go while he was between two tiles. */
  let wanted = null;
  const taken = () => takenBy(things);
  const facing = () => next(toma.tile, toma.way);
  const isWalking = () => Boolean(toma.from) || path.length > 0;
  /** He stands before another place since then, and has not said so yet: { place, since }. */
  let stops = null;
  /** The place he last asked to go to by standing there. Refused, he is told once, until he has left its tiles. */
  let tried = null;
  /** Whether he is walked, by a tap or a list, and not by a key held down. */
  let isLed = false;
  /** Between two places Gotchii rides on Toma's head; at the one where they are he sits on his mark. The game has him at a place all the time. */
  const isAway = (tile) => standsAt(tile) !== state.here;
  const rides = () => isAway(toma.tile) || (Boolean(toma.from) && isAway(toma.from));
  /** His way up or down: { isUp, since, from: [x, y] }. */
  let hop = null;
  let wasRiding = false;
  function lift() {
    const isUp = rides();
    if (isUp === wasRiding) return;
    wasRiding = isUp;
    if (page.fast) return;
    const [left, top, wide, high] = shownSpots.Gotchii ?? [0, 0, 0, 0];
    hop = { isUp, since: now(), from: [left + wide / 2, top + high] };
    if (isUp) sounds.up();
    else sounds.down();
  }

  /** One tile on, or only a turn when something stands there. → whether he goes */
  function step(way) {
    toma.way = way;
    const to = next(toma.tile, way);
    if (!isFree(to, taken())) return false;
    stops = null;
    toma.from = toma.tile;
    toma.tile = to;
    toma.since = performance.now();
    toma.steps += 1;
    if (page.fast) land();
    return true;
  }
  /** He is on the tile he went to. */
  function land() {
    toma.from = null;
    if (toma.steps % 2) sounds.step();
    const place = standsAt(toma.tile);
    if (place !== tried) tried = null;
    if (!place || place === state.here || place === tried) return stepAside();
    // With a way still held he goes by: only stopping somewhere is going there. So is to have something to do there.
    const on = page.fast || open.kind || arrive ? null : (held[0] ?? wanted);
    if (path.length || (on && isFree(next(toma.tile, on), taken()))) return undefined;
    stops = { place, since: now() };
    if (page.fast || isLed) stop();
    return undefined;
  }
  /** He stops before another place, and that is going there: said even when the way is shut, since the game knows why. */
  function stop() {
    if (!stops) return;
    const { place } = stops;
    stops = null;
    tried = place;
    held.length = 0;
    deed(can(state, `Toma goes to ${place}.`)?.sentence ?? `Toma goes to ${place}.`);
  }
  /** On the rug something can be put where he stands, Gotchii first of all: one step off it, and he looks at it. */
  function stepAside() {
    if (toma.from || path.length || !taken().has(keyOf(...toma.tile))) return;
    const tile = toma.tile;
    const away = reaching(tile, state.here).find((spot) => isFree(spot.tile, taken()));
    if (!away) return;
    const way = pathTo(tile, (one) => sameTile(one, away.tile), taken());
    if (way) walk({ path: way, way: away.way }, arrive);
  }
  /** Goes on, when there is somewhere to go; then does what he came for. */
  function goOn() {
    while (!toma.from) {
      if (path.length) {
        isLed = true;
        if (step(path.shift())) {
          if (page.fast) continue;
          return;
        }
        path = [];
        arrive = null;
        return;
      }
      if (arrive) {
        const then = arrive;
        arrive = null;
        then();
        return;
      }
      const way = held[0] ?? wanted;
      wanted = null;
      isLed = false;
      if (way && !page.fast && open.kind === null) step(way);
      return;
    }
  }
  /** The nearest place from which he reaches one of these tiles: { path, way, tile }, or null. */
  function wayTo(tiles, place, from = toma.tile, shut = taken()) {
    const spots = tiles.flatMap((tile) => reaching(tile, place).filter((spot) => isFree(spot.tile, taken())).map((spot) => ({ ...spot, isThere: standsAt(spot.tile) === place && spot.way === STANDS[place]?.way })));
    const best = spots.map((spot) => ({ ...spot, path: pathTo(from, (tile) => sameTile(tile, spot.tile), shut) })).filter((spot) => spot.path);
    return best.sort((a, b) => b.isThere - a.isThere || a.path.length - b.path.length)[0] ?? null;
  }
  function walk(way, then) {
    path = [...way.path];
    // The tile he is on its way to is done first.
    arrive = () => {
      if (way.way) toma.way = way.way;
      draw();
      then?.();
    };
    goOn();
    draw();
  }
  /** Walks up to a thing and does what A does. */
  function visit(tiles, place, isThing = false) {
    const way = wayTo(tiles, place);
    const was = state.here;
    if (!way) return;
    // At another place the going comes first, and its answer: refused, that is what there is to read; and to have come is all there is to do with a bed.
    walk(way, () => answered(() => {
      if (place && (state.here !== place || (!isThing && was !== place))) return;
      if (open.kind === 'tell' && !open.isLight) return;
      useWhatIsThere();
    }));
  }

  // ─── What is asked of the game ───

  /** What was asked for here and has not come back. */
  const sent = new Set();
  function deed(sentence) {
    const asking = link.do(sentence).finally(() => sent.delete(asking));
    sent.add(asking);
  }
  /** Does it when the game has answered everything: at once, when nothing was asked. */
  function answered(then) {
    if (!sent.size) return then();
    waiting += 1;
    return Promise.all(sent).then(() => {
      waiting -= 1;
      return answered(then);
    });
  }
  let waiting = 0;
  /** What the hands took, the last one last: B puts that down first. */
  let order = [state.hands.right, state.hands.left].filter(Boolean);

  // ─── The box ───

  /** The thing whose button was pressed last. */
  let visited = null;
  /** kind: null (closed), 'tell' or 'list'. */
  let open = { kind: null };
  const CLOSED = { kind: null };
  /**
   * chunks: [{ text, voice }]. The newest is what is shown, whichever view asked for it; the log has the rest. isLight: it can be walked away from
   * before it is read; asks: after it comes the question whether he goes where the story wants him.
   */
  function tell(chunks, { isLight = false, asks = false } = {}) {
    if (!chunks.length) return;
    open = { kind: 'tell', chunks, isLight, asks, pages: pagesOf(chunks, where.boxWide) };
    turnTo(0);
  }
  function turnTo(n) {
    const texts = open.pages[n];
    const length = lettersOf(texts);
    Object.assign(open, { page: n, length, letters: page.fast ? length : 0, since: performance.now(), lasts: sounds.speak(texts.map(({ text }) => text).join(' '), texts[0].voice) });
  }
  const isTyping = () => open.kind === 'tell' && open.letters < open.length;
  /** A on what is told: all the letters, the next page, or done. */
  function readOn() {
    if (isTyping()) open.letters = open.length;
    else if (open.page < open.pages.length - 1) turnTo(open.page + 1);
    else if (open.asks && state.asked) list(answers(), nameOf(state, state.asked));
    else close();
  }
  function close() {
    const hadKeys = choices.contains(document.activeElement);
    open = CLOSED;
    // Whoever came by Tab goes back to the thing it was about.
    if (hadKeys) (over.querySelector(`[data-thing="${visited}"]`) ?? over.firstElementChild ?? main).focus({ preventScroll: true });
  }
  /** entries: [{ text, sentence } or { text, id, run }] */
  function list(entries, title) {
    if (!entries.length) return;
    sounds.open();
    open = { kind: 'list', entries, title, index: 0, first: 0 };
    measure();
  }
  function measure() {
    if (open.kind === 'tell') {
      const at = open.page / open.pages.length;
      open.pages = pagesOf(open.chunks, where.boxWide);
      open.page = Math.min(open.pages.length - 1, Math.floor(at * open.pages.length));
      open.length = lettersOf(open.pages[open.page]);
      open.letters = open.length;
    }
    if (open.kind !== 'list') return;
    open.rows = rowsOf(open.entries, where.boxWide, where.isLarge);
    open.high = listHigh(open.rows, where.most);
    open.first = firstFor(open.rows, open.first, open.index, roomIn(open.high));
  }
  function choose(index) {
    const { sentence, run } = open.entries[index];
    close();
    if (run) run();
    else deed(sentence);
    draw();
  }
  function select(index) {
    open.index = (index + open.entries.length) % open.entries.length;
    open.first = firstFor(open.rows, open.first, open.index, roomIn(open.high));
    sounds.move();
  }
  /** The next part of a long list, or the one before. */
  function turnList(by) {
    open.first = by > 0 ? endOf(open.rows, open.first, roomIn(open.high)) : firstFor(open.rows, 0, Math.max(0, open.first - 1), roomIn(open.high));
    open.index = open.first;
    sounds.move();
    draw();
  }

  const quoted = (text) => (page.get('lang') === 'fr' ? `« ${text} »` : `“${text}”`);
  const entryOf = ({ sentence, text }) => ({ sentence, text });
  /** What there is to answer to a story that wants him somewhere: go there, when there is a way, or stay. */
  const answers = () => (state.asked ? [`Toma goes to ${state.asked}.`, 'Toma stays.'].map((sentence) => can(state, sentence)).filter(Boolean).map(entryOf) : []);
  /** What A gives at a tile. */
  function entriesAt(tile) {
    const { names, actions } = actionsAt(state, things, tile);
    if (!names.length) return { title: '', entries: [entryOf(can(state, 'Toma looks around.') ?? { sentence: 'Toma looks around.', text: '' })] };
    // Out of reach: the game says so.
    if (!actions.length) return { title: '', entries: [{ sentence: `Toma looks at ${names[0]}.`, text: '' }] };
    return { title: nameOf(state, names[0]), entries: actions.map(entryOf) };
  }
  /** What he can walk up to: what lies about, the nearest first, and of every place its own furniture, where nothing lies before it. */
  const targets = () => [
    ...[...things].reverse().map(({ thing, tiles, place }) => ({ thing, tiles, place })),
    ...Object.keys(STANDS).map((place) => ({ thing: null, place, tiles: tilesOf(place).filter((tile) => !things.some(({ tiles }) => tiles.some((one) => sameTile(one, tile)))) })),
  ];
  /** What he can say, what his hands hold, the story, time; and whatever is nowhere in the picture, such as the bulb. */
  function menuEntries() {
    const inHands = [...order].reverse().flatMap((thing) => state.actions.filter(({ sentence }) => [`Toma puts ${thing} on ${state.here}.`, `Toma looks at ${thing}.`].includes(sentence)));
    const asked = answers();
    const own = ['Toma goes to', 'Toma stays.', 'Toma waits.', 'Toma ends Act.', 'Toma gives up.', 'Toma looks around.'].flatMap((start) => state.actions.filter(({ sentence }) => sentence.startsWith(start) && !asked.some((one) => one.sentence === sentence)));
    const seen = new Set([...targets().filter(({ tiles, place }) => place === state.here && wayTo(tiles, place)).flatMap(({ tiles }) => tiles.flatMap((tile) => actionsAt(state, things, tile).actions)), ...inHands, ...own, ...asked].map(({ sentence }) => sentence));
    const others = state.actions.filter(({ sentence }) => !seen.has(sentence) && !/^Toma (takes|puts)\b/.test(sentence));
    return [
      ...asked,
      ...state.lines.map(({ name, text }) => ({ sentence: `Toma says ${name}.`, text: quoted(text || name) })),
      ...own.filter(({ sentence }) => sentence === 'Toma ends Act.').map(entryOf),
      ...(state.act.phase === 'open' ? [] : [{ id: 'story', text: say('story'), run: tellStory }]),
      ...inHands.map(entryOf),
      ...own.filter(({ sentence }) => sentence !== 'Toma ends Act.').map(entryOf),
      ...others.map(entryOf),
      { id: 'help', text: say('help'), run: () => tell([hint()]) },
      { id: 'page', text: say('page'), run: () => page.key(new KeyboardEvent('keydown', { code: 'KeyO' })) },
    ];
  }
  const hint = () => ({ text: say(page.touch ? 'hint.touch' : 'hint.keys'), voice: 'asks' });
  function tellStory() {
    tell(storyLines(state).map((text) => ({ text, voice: 'told' })));
  }
  function useWhatIsThere() {
    const { entries, title } = entriesAt(facing());
    if (entries.length > 1) list(entries, title);
    else if (entries.length) deed(entries[0].sentence);
    draw();
  }

  // ─── What the player does: the same for a key, a button and a finger ───

  /** What is asked for while he walks waits until he is there. */
  function pressA() {
    if (stops) {
      stop();
      return draw();
    }
    if (open.kind === 'tell') readOn();
    else if (open.kind === 'list') choose(open.index);
    else if (isWalking()) {
      // Before another place that is going there, as it is while he stands.
      if (!arrive) arrive = pressA;
    } else if (!sent.size) useWhatIsThere();
    return draw();
  }
  function pressB() {
    if (stops) {
      stop();
      return answered(pressB);
    }
    // What he brought is put down at once: that he has come needs no reading.
    if (open.isLight && order.length) close();
    if (open.kind === 'tell') readOn();
    else if (open.kind === 'list') {
      sounds.close();
      close();
    } else if (order.length && !sent.size) {
      const sentence = `Toma puts ${order.at(-1)} on ${state.here}.`;
      const place = STANDS[state.here];
      const isThere = !place || place.tiles.some((tile) => sameTile(tile, toma.tile));
      // From across the room he walks back to the place first.
      const back = isThere ? null : pathTo(toma.tile, (tile) => place.tiles.some((one) => sameTile(one, tile)), taken());
      if (back) walk({ path: back, way: place.way }, () => deed(sentence));
      else deed(sentence);
    }
    return draw();
  }
  function pressMenu() {
    if (open.kind === 'tell' && !open.isLight && (isTyping() || open.page < open.pages.length - 1)) readOn();
    else if (open.kind === 'list') {
      sounds.close();
      close();
    } else list(menuEntries(), say('menu'));
    draw();
  }
  function press(way) {
    if (open.kind === 'list') {
      if (way === 'up') select(open.index - 1);
      if (way === 'down') select(open.index + 1);
      return draw();
    }
    // What is told is read to its end; walking away then closes it.
    if (open.kind === 'tell') {
      if (!open.isLight && (isTyping() || open.page < open.pages.length - 1)) return undefined;
      close();
    }
    if (!held.includes(way)) held.unshift(way);
    isLed = false;
    path = [];
    arrive = null;
    if (toma.from) wanted = way;
    else if (!step(way) && !page.fast) sounds.bump();
    return draw();
  }
  function letGo(way) {
    if (held.includes(way)) held.splice(held.indexOf(way), 1);
  }

  function onKey(event) {
    const { target, code } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (views.contains(target)) {
      if (!isPressed || views.querySelector(':popover-open')) return;
      target.blur();
    }
    // A button that has the keys takes these itself.
    const isButton = target instanceof HTMLButtonElement && main.contains(target);
    if (isButton && ['Enter', 'Space', 'NumpadEnter'].includes(code)) return;
    const does = KEYS[code] ? () => !event.repeat || open.kind === 'list' ? press(KEYS[code]) : undefined : { KeyZ: pressA, Space: pressA, KeyX: pressB, Enter: pressMenu, NumpadEnter: pressMenu, Escape: () => open.kind === 'list' && pressB() }[code];
    if (does && !event.shiftKey) {
      event.preventDefault();
      if (KEYS[code] || !event.repeat) does();
    } else if (page.key(event)) event.preventDefault();
  }
  const onKeyUp = ({ code }) => KEYS[code] && letGo(KEYS[code]);
  const onBlur = () => held.splice(0);

  /** Where a point of the page is in the room, in its pixels. */
  function pointIn({ clientX, clientY }) {
    const { left, top } = viewBox.getBoundingClientRect();
    const [x, y] = camera();
    return [Math.floor((clientX - left) / where.scale) + x, Math.floor((clientY - top) / where.scale) + y];
  }
  function onTap(event) {
    if (open.isLight) close();
    if (open.kind === 'tell') return pressA();
    if (open.kind === 'list') return pressB();
    const [x, y] = pointIn(event);
    const isOn = ([left, top, wide, high], more) => x >= left - more && x < left + wide + more && y >= top - more && y < top + high + more;
    const found = [0, 3].map((more) => [...things].reverse().find(({ thing }) => shownSpots[thing] && isOn(shownSpots[thing], more))).find(Boolean);
    if (found) return visit(found.tiles, found.place, true);
    const tile = [Math.floor(x / TILE), Math.floor(y / TILE)];
    if (isFree(tile, taken())) {
      const way = pathTo(toma.tile, (one) => sameTile(one, tile), taken());
      if (way) walk({ path: way }, null);
      return undefined;
    }
    // Furniture: up to it, and what there is to do with it.
    const place = placeOf(tile);
    if (place) visit(tilesOf(place), place);
    else visit([tile], null);
    return undefined;
  }

  // ─── What is drawn ───

  /** What is being done, for as long as it is seen: { how, tool, thing, since }. */
  let move = null;
  let shownFacts = [];
  let shownSpots = {};
  let shownStrip = [];
  let boxHigh = 0;
  const now = () => performance.now();
  /** Where his feet are, px. */
  function feet() {
    const part = toma.from ? clamp((now() - toma.since) / STEP, 0, 1) : 1;
    const [x, y] = toma.from ? [0, 1].map((i) => toma.from[i] + (toma.tile[i] - toma.from[i]) * part) : toma.tile;
    return { x: Math.round(x * TILE) + 8, y: Math.round(y * TILE) + TILE, way: toma.way, step: toma.from ? (toma.steps % 2) * 2 + (part < 0.55 ? 1 : 0) : 0 };
  }
  /** The top left of what is seen of the room, when his feet are there: he stays in the middle, and the picture ends where the room does. */
  const cameraAt = ({ x, y }, [wide, high]) => [clamp(Math.round(x - wide / 2), 0, WIDTH - wide), clamp(Math.round(y - 12 - high / 2), 0, HEIGHT - high)];
  const camera = () => cameraAt(feet(), where.seen);

  function draw() {
    if (!where) return;
    if (painted !== state.time.period) paint();
    lift();
    const beat = page.fast ? 0 : Math.floor(now() / BEAT);
    const person = feet();
    const at = move ? clamp((now() - move.since) / DEED, 0, 1) : 0;
    const front = open.kind === null && !isWalking() ? things.findLast(({ tiles }) => tiles.some((tile) => sameTile(tile, facing()))) : null;
    const [x, y] = cameraAt(person, where.seen);
    const part = hop ? clamp((now() - hop.since) / HOP, 0, 1) : 1;
    const ride = wasRiding ? { at: hop ? part : 1, from: hop?.from ?? [person.x, person.y] } : null;
    const lands = !wasRiding && hop ? { at: part, from: hop.from } : null;
    const { facts, spots, screen, light } = picture.draw(state, { ride, lands, view: [x, y, ...where.seen], toma: person, things, beat, move: move && { ...move, at }, mark: front?.thing ?? null, isBlinking: !page.fast && now() % 4300 < 130 });
    roomSurface.show(screen, [x, y, ...where.seen], colours, light);
    roomSurface.place(0, 0, where.wide, where.high);
    shownFacts = facts;
    if (JSON.stringify([spots, x, y, where.scale]) !== overDrawn) layOver(spots, x, y);
    shownSpots = spots;
    const inFront = actionsAt(state, things, facing()).names[0];
    drawStrip(inFront ? nameOf(state, inFront) : '');
    drawBox(beat, person.y - y);
  }

  /** Where a story wants him, in words. */
  const askedFor = () => (state.asked ? (can(state, `Toma goes to ${state.asked}.`)?.text ?? nameOf(state, state.asked)) : '');
  let stripDrawn = '';
  function drawStrip(facingName) {
    const wanted = state.asked ? (where.stripWide > 300 ? askedFor() : nameOf(state, state.asked)) : '';
    const from = JSON.stringify([state.hands, state.act, state.lang, facingName, wanted, where.stripWide]);
    if (from === stripDrawn) return;
    stripDrawn = from;
    const s = createScreen(where.stripWide, STRIP);
    shownStrip = paintStrip(s, { state, names: (thing) => nameOf(state, thing), facing: facingName, asked: wanted });
    stripSurface.show(s, [0, 0, s.width, s.height], pageColours);
  }

  /** A button over each thing, for who has no pointer: it takes no press of a finger away from the picture. */
  let overDrawn = '';
  function layOver(spots, x, y) {
    overDrawn = JSON.stringify([spots, x, y, where.scale]);
    over.setAttribute('aria-label', say('things'));
    const wanted = things.filter(({ place }) => place === state.here);
    const nodes = new Map([...over.children].map((node) => [node.dataset.thing, node]));
    for (const { thing } of wanted) {
      const node = nodes.get(thing) ?? make('button', { type: 'button', 'data-thing': thing });
      if (!nodes.has(thing)) {
        node.addEventListener('click', () => {
          if (open.kind !== null) close();
          visited = thing;
          const found = things.find((one) => one.thing === thing);
          if (found) visit(found.tiles, found.place, true);
        });
        over.append(node);
      }
      nodes.delete(thing);
      node.textContent = nameOf(state, thing);
      const [left, top, wide, high] = spots[thing] ?? [0, 0, 1, 1];
      Object.assign(node.style, { left: `${(left - x) * where.scale}px`, top: `${(top - y) * where.scale}px`, width: `${wide * where.scale}px`, height: `${high * where.scale}px` });
    }
    nodes.forEach((node) => {
      const hadKeys = node === document.activeElement;
      node.remove();
      if (hadKeys) over.firstElementChild?.focus({ preventScroll: true });
    });
  }

  let boxDrawn = '';
  function drawBox(beat, feetAt) {
    const { scale, boxWide, isOwn } = where;
    const high = open.kind === 'list' ? open.high : TELL;
    box.hidden = open.kind === null && !isOwn;
    const inFront = actionsAt(state, things, facing()).names[0];
    const from = JSON.stringify([open.kind, open.page, open.letters, open.index, open.first, open.kind === 'list' ? open.entries.map(({ text }) => text) : open.pages, high, boxWide, scale, open.kind ? beat % 2 : inFront, open.kind ? null : state.asked, state.lang]);
    if (!box.hidden && (from !== boxDrawn || choicesOf !== open)) {
      boxDrawn = from;
      const s = createScreen(boxWide, high);
      let rows = [];
      if (open.kind === 'tell') paintTell(s, open.pages[open.page], open.letters, { isLast: open.page === open.pages.length - 1, beat });
      else if (open.kind === 'list') rows = paintList(s, open);
      else paintIdle(s, inFront ? `► ${nameOf(state, inFront)}` : '', state.asked ? `► ${askedFor()}` : '');
      boxSurface.show(s, [0, 0, boxWide, high], pageColours);
      boxSurface.place(0, 0, boxWide * scale, high * scale);
      Object.assign(box.style, { width: `${boxWide * scale}px`, height: `${high * scale}px` });
      layChoices(rows, high);
    }
    // Under him (over his shoes at most), or over his head when he stands where it would be; with a place of its own, a long list grows over the picture.
    const isLow = feetAt - 6 > where.seen[1] - high - MARGIN;
    const corner = isTouch && where.left < SIDE ? 48 : 0;
    const top = isOwn ? where.boxTop + (TELL - high) * scale : where.top + corner * Number(isLow) + (isLow ? MARGIN : where.seen[1] - high - MARGIN) * scale;
    Object.assign(box.style, { left: `${where.boxLeft}px`, top: `${Math.max(0, top)}px` });
    boxHigh = high;
  }

  /** The real buttons of the box, over what is drawn: an entry each, or the one that goes on. */
  let choicesOf = null;
  function layChoices(rows, high) {
    const { scale, boxWide } = where;
    const put = (node, [x, y, w, h]) => Object.assign(node.style, { left: `${x * scale}px`, top: `${y * scale}px`, width: `${w * scale}px`, height: `${h * scale}px` });
    if (choicesOf !== open) {
      const hadKeys = choices.contains(document.activeElement) || over.contains(document.activeElement);
      choicesOf = open;
      choices.replaceChildren();
      if (open.kind === 'tell') {
        const node = make('button', { type: 'button', 'data-ui': 'box-next', text: say('next') });
        node.addEventListener('mousedown', (event) => event.preventDefault());
        node.addEventListener('click', pressA);
        choices.append(node);
      }
      if (open.kind === 'list') {
        const mine = open;
        choices.setAttribute('aria-label', open.title);
        open.entries.forEach(({ text, sentence, id }, i) => {
          const node = make('button', { type: 'button', ...(sentence ? { 'data-do': sentence } : { 'data-entry': id }), 'data-index': i, text });
          node.addEventListener('mousedown', (event) => event.preventDefault());
          node.addEventListener('focus', () => {
            if (open !== mine || open.index === i) return;
            select(i);
            draw();
          });
          node.addEventListener('click', () => open === mine && choose(i));
          choices.append(node);
        });
        for (const [ui, by] of [['more', 1], ['less', -1]]) {
          const node = make('button', { type: 'button', 'data-ui': `list-${ui}`, tabindex: '-1', text: say(ui) });
          node.addEventListener('mousedown', (event) => event.preventDefault());
          node.addEventListener('click', () => open === mine && turnList(by));
          choices.append(node);
        }
      }
      // Whoever plays with Tab and Enter stays in what has opened.
      if (hadKeys) choices.querySelector('button')?.focus({ preventScroll: true });
    }
    if (open.kind === 'tell') put(choices.firstElementChild, [0, 0, boxWide, high]);
    if (open.kind !== 'list') return;
    const seen = new Map(rows.map((row) => [row.index, row]));
    for (const node of choices.querySelectorAll('[data-index]')) {
      const row = seen.get(Number(node.dataset.index));
      node.classList.toggle('away', !row);
      // The arrows at the right have their own place.
      if (row) put(node, [4, row.y, boxWide - 28, row.high]);
      else node.removeAttribute('style');
    }
    const end = endOf(open.rows, open.first, roomIn(open.high));
    const arrows = { 'list-less': [open.first > 0, 0], 'list-more': [end < open.rows.length, high - 20] };
    for (const [ui, [isThere, y]] of Object.entries(arrows)) {
      const node = choices.querySelector(`[data-ui="${ui}"]`);
      node.hidden = !isThere;
      put(node, [boxWide - 24, y, 24, 20]);
    }
  }

  /** One frame: what moves goes on; nothing is drawn while nothing changes. */
  let frame = 0;
  let last = '';
  function run() {
    frame = requestAnimationFrame(run);
    const time = now();
    if (toma.from && time - toma.since >= STEP) {
      land();
      goOn();
    } else if (!toma.from) goOn();
    if (stops && !toma.from && time - stops.since >= STOP) stop();
    if (hop && time - hop.since >= HOP) hop = null;
    if (move && time - move.since >= DEED) move = null;
    if (isTyping()) open.letters = Math.min(open.length, Math.floor(((time - open.since) / Math.max(1, open.lasts)) * open.length) + 1);
    const so = [Boolean(toma.from) && Math.floor((time - toma.since) / 26), move && Math.floor((time - move.since) / 33), Math.floor(time / BEAT), time % 4300 < 130, open.letters, toma.tile, toma.way].join();
    if (!blend() && so === last && !hop) return;
    last = so;
    draw();
  }

  // ─── What comes from the game ───

  function noteTurn(turn) {
    const texts = lines(turn, page);
    if (!texts.length) return;
    log.append(make('div', {}, texts.map((text) => make('p', { text }))));
    while (log.childElementCount > KEPT) log.firstElementChild.remove();
  }
  /** The places whose description he was given already, since this view is here: coming back, he is only told that he goes. */
  const known = new Set();
  const isGoing = ({ action }) => /^Going To The /.test(action ?? '');
  /** Whether a turn is no more than going somewhere. */
  const isOnlyGoing = (turn) => turn.ok && isGoing(turn) && turn.telling.every(({ kind }) => kind === 'told' || kind === 'place');
  /** What is told of a turn, each with the voice that says it. */
  function chunksOf(turn) {
    if (!turn.ok) return lines(turn, page).map((text) => ({ text, voice: 'no' }));
    // The first time he is told what the place is, not that he went: that he has seen.
    const isNew = isGoing(turn) && !known.has(state.here);
    const went = isNew ? turn.telling.find(({ kind, by }) => kind === 'told' && !by) : null;
    return turn.telling.filter((entry) => entry !== went).flatMap((entry) => {
      // Of a place that he goes to only what it is, and once: the rest is in the picture.
      if (entry.kind === 'place' && isGoing(turn)) return isNew ? (known.add(state.here), [{ text: entry.text, voice: 'told' }]) : [];
      return lines({ ...turn, telling: [entry] }, page).map((text) => ({ text, voice: entry.kind === 'said' ? 'said' : entry.kind === 'asked' ? 'asks' : 'told' }));
    });
  }
  function begin() {
    const told = [...placeLines(state), ...storyLines(state)];
    log.replaceChildren(make('div', {}, told.map((text) => make('p', { text }))));
    status.draw(state);
    order = [state.hands.right, state.hands.left].filter(Boolean);
    move = null;
    known.clear();
    known.add(state.here);
    const asks = state.asked ? lines({ ok: true, telling: [{ kind: 'asked', name: state.asked, text: nameOf(state, state.asked) }], state }, page) : [];
    // Of the place only what it is: the rest is in the picture.
    tell([{ text: placeLines(state)[0], voice: 'told' }, ...storyLines(state).map((text) => ({ text, voice: 'told' })), hint(), ...asks.map((text) => ({ text, voice: 'asks' }))], { asks: asks.length > 0 });
  }
  function standAt(place) {
    if (!STANDS[place]) return;
    toma.from = null;
    path = [];
    arrive = null;
    stops = null;
    tried = null;
    [toma.tile, toma.way] = [[...STANDS[place].first], STANDS[place].way];
  }
  function onTurn(turn) {
    const before = state;
    state = turn.state;
    const isMine = turn.by === ME;
    const wereThings = things;
    things = lying(state);
    const holds = [state.hands.right, state.hands.left].filter(Boolean);
    order = [...order.filter((thing) => holds.includes(thing)), ...holds.filter((thing) => !order.includes(thing))];
    overDrawn = '';
    if (turn.sentence === 'pulse') {
      status.draw(state);
      return draw();
    }
    if (turn.ok && turn.kind === 'control') {
      if (['open', 'close', 'reset', 'back', 'lang'].includes(turn.sentence)) {
        if (turn.sentence !== 'lang') standAt(state.here);
        begin();
        return draw();
      }
    }
    status.draw(state);
    noteTurn(turn);
    // Nobody is told of what another view was refused.
    if (!turn.ok && !isMine) return draw();
    if (open.kind === 'list') close();
    const sounded = turn.telling.some(({ kind }) => kind === 'resolved') ? sounds.resolved : turn.telling.some(({ kind }) => kind === 'beat') ? sounds.beat : null;
    if (!turn.ok) sounds.refuse();
    else if (sounded) sounded();
    else if (turn.action) sounds.deed(turn.action);
    if (turn.ok) act(turn, before, wereThings, isMine);
    tell(chunksOf(turn), { isLight: isOnlyGoing(turn), asks: turn.telling.some(({ kind }) => kind === 'asked') });
    if (!isWalking()) stepAside();
    return draw();
  }
  /** What is seen of a deed: its movement, and, when it was asked for elsewhere, Toma on his way to where it is done. */
  function act(turn, before, wereThings, isMine) {
    const how = moveOf(turn.action);
    const [, object, , second] = /^Toma \w+(?: at)? ([^.]+?)(?: (in|on) ([^.]+))?\.$/.exec(turn.sentence) ?? [];
    const tool = how === 'take' || how === 'put' || how === 'dip' ? object : turn.hand && how !== 'click' ? before.hands[turn.hand] : null;
    const thing = how === 'dip' ? second : object;
    if (before.here !== state.here && !(standsAt(toma.tile) === state.here)) {
      const way = page.fast ? null : pathTo(toma.tile, (tile) => sameTile(tile, STANDS[state.here]?.first ?? tile), taken());
      if (way) walk({ path: way, way: STANDS[state.here].way }, null);
      else standAt(state.here);
    } else if (!isMine && !isWalking()) {
      const target = [...things, ...wereThings].find((one) => one.thing === thing);
      const way = target && wayTo(target.tiles, target.place);
      if (way) walk(way, null);
    }
    if (page.fast || !how) return;
    // What was taken is not there any more, and is seen leaving from where it was.
    if (how === 'take' && !things.some((one) => one.thing === thing)) {
      const was = wereThings.find((one) => one.thing === thing);
      if (was) move = { how, tool, thing, since: now(), was };
      return;
    }
    move = { how, tool, thing, since: now() };
  }

  // ─── To the page, and away again ───

  // The last event of a tap: a list that opens under the finger must not be pressed by it.
  viewBox.addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    onTap(event);
    draw();
  });
  // Which first pointer it is changes what is on the page: buttons for a finger.
  const onPointer = () => {
    if (page.touch === isTouch) return;
    arrange();
    refresh();
  };
  // After a press the keys are his again, not the button's of the page menu.
  let isPressed = false;
  const onDown = () => (isPressed = true);
  const onTab = ({ code }) => code === 'Tab' && (isPressed = false);
  views.addEventListener('toggle', () => isPressed && setTimeout(() => views.contains(document.activeElement) && document.activeElement.blur()), true);
  function refresh() {
    [overDrawn, stripDrawn, boxDrawn] = ['', '', ''];
    choicesOf = null;
    measure();
    draw();
  }
  function name() {
    log.setAttribute('aria-label', say('log'));
    main.setAttribute('aria-label', say('title'));
  }
  const observer = new ResizeObserver(() => {
    arrange();
    refresh();
  });

  arrange();
  name();
  begin();
  draw();
  observer.observe(main);
  const listens = [['keydown', onKey], ['keyup', onKeyUp], ['blur', onBlur], ['pointerdown', onDown, true], ['keydown', onTab, true], ['pointerup', onPointer]];
  for (const [type, fn, capture = false] of listens) addEventListener(type, fn, capture);
  const offs = [
    link.on(onTurn),
    page.on(({ key }) => {
      if (key === 'vision' || key === 'skin') paint();
      if (key === 'lang') {
        name();
        arrange();
        if (open.kind === 'list') close();
      }
      if (['vision', 'skin', 'lang'].includes(key)) refresh();
    }),
  ];
  if (!page.fast) frame = requestAnimationFrame(run);

  // ─── For the checks: what makes this view say a sentence ───

  /** Where the first px of the view's area is for something in the room, seen from a tile. */
  function pointOf([x, y], tile) {
    const [left, top] = cameraAt({ x: tile[0] * TILE + 8, y: tile[1] * TILE + TILE }, where.seen);
    const [wide, high] = where.seen;
    const isSeen = x - left >= 3 && x - left < wide - 3 && y - top >= 3 && y - top < high - 3;
    return isSeen ? [where.left + (x - left + 0.5) * where.scale, where.top + (y - top + 0.5) * where.scale] : null;
  }
  function plan(asked) {
    const line = state.lines.find(({ name: each }) => plain(`Toma says ${each}.`) === plain(asked));
    const wanted = line ? `Toma says ${line.name}.` : (can(state, asked)?.sentence ?? plain(asked));
    const isFinger = page.touch;
    const steps = [];
    const add = (...more) => more.forEach((one) => steps.push(one, ...(page.fast ? [] : [{ wait: 'settled' }])));
    if (open.kind === 'tell') for (let i = open.page; i < open.pages.length; i++) add(isFinger ? { click: '[data-ui="box-next"]' } : { press: 'KeyZ' });
    if (open.kind === 'list' || (open.kind === 'tell' && open.asks && answers().length)) add(isFinger ? { click: '[data-pad="b"]' } : { press: 'KeyX' });

    /** Chooses one of these entries, the list open. */
    const pick = (entries) => {
      const index = entries.findIndex(({ sentence }) => sentence === wanted);
      if (!isFinger) {
        for (let i = 0; i < index; i++) add({ press: 'ArrowDown' });
        return add({ press: 'KeyZ' });
      }
      const rows = rowsOf(entries, where.boxWide, where.isLarge);
      const room = roomIn(listHigh(rows, where.most));
      for (let first = 0; endOf(rows, first, room) <= index; first = endOf(rows, first, room)) add({ click: '[data-ui="list-more"]' });
      return add({ click: `[data-do="${wanted}"]` });
    };

    if (order.length && wanted === `Toma puts ${order.at(-1)} on ${state.here}.`) {
      add(isFinger ? { click: '[data-pad="b"]' } : { press: 'KeyX' });
      return [...steps, { wait: 'settled' }];
    }
    /** The point of a tile that is tapped, and whether a thing would take the tap when he stands on a tile. */
    const middle = ([x, y]) => [x * TILE + 8, y * TILE + 12];
    const isOver = (point, tile) => things.some(({ thing }) => isIn(spotFrom(thing, tile), point));
    /** Walks by taps, along the floor, until a point of the room is seen, and taps it; spot(tile): the point, when he stands there. → whether there is a way */
    const tapOn = (spot, end, own, shut) => {
      let from = toma.tile;
      for (let i = 0; i < 6 && !pointOf(spot(from), from); i++) {
        const path_ = pathTo(from, (one) => sameTile(one, end), shut) ?? pathTo(from, (one) => sameTile(one, end), taken());
        const on = path_?.map(((at) => (each) => (at = next(at, each)))(from)).findLast((one) => pointOf(middle(one), from) && [null, own, state.here].includes(standsAt(one)) && !isOver(middle(one), from));
        if (!on || sameTile(on, from)) return false;
        add({ tap: pointOf(middle(on), from) });
        from = on;
      }
      const point = pointOf(spot(from), from);
      if (point) add({ tap: point });
      return Boolean(point);
    };
    /** Round the tiles of the other places: one press after the other he stops at every tile, and to stop before a place is to go there. */
    const around = (own) => new Set([...taken(), ...Object.keys(STANDS).filter((one) => one !== own && one !== state.here).flatMap((one) => STANDS[one].tiles).map((one) => keyOf(...one))]);

    const goal = Object.keys(STANDS).find((place) => wanted === `Toma goes to ${place}.`);
    if (goal && standsAt(toma.tile) !== goal) {
      const shut = around(goal);
      const isThere = (one) => standsAt(one) === goal && !sameTile(one, MARKS['Floor Middle'].tile) && !(isFinger && isOver(middle(one), toma.tile));
      const path_ = pathTo(toma.tile, isThere, shut) ?? pathTo(toma.tile, isThere, taken());
      if (!path_) return null;
      const end = path_.reduce(next, toma.tile);
      if (!isFinger) path_.forEach((each) => add({ press: ARROWS[each] }));
      else if (!tapOn(() => middle(end), end, goal, shut)) return null;
      return [...steps, { wait: 'settled' }];
    }
    // Walking up to a bed is going there, not looking at it: of the other places, what the menu has.
    for (const { thing, tiles, place } of line ? [] : targets().filter((one) => one.place === state.here)) {
      const shut = around(place);
      const way = wayTo(tiles, place, toma.tile, shut) ?? wayTo(tiles, place);
      if (!way) continue;
      const tile = tiles.find((one) => sameTile(one, next(way.tile, way.way)));
      const { entries } = entriesAt(tile);
      if (!entries.some(({ sentence }) => sentence === wanted)) continue;
      if (isFinger) {
        const middleOf = ([left, top, wide, high]) => [Math.round(left + wide / 2), Math.round(top + high / 2)];
        if (!tapOn((from) => (thing ? middleOf(spotFrom(thing, from)) : [tile[0] * TILE + 8, tile[1] * TILE + 8]), way.tile, place, shut)) return null;
      } else {
        for (const each of way.path) add({ press: ARROWS[each] });
        const facesIt = way.path.length ? way.path.at(-1) === way.way : toma.way === way.way;
        if (!facesIt) add({ press: ARROWS[way.way] });
        add({ press: 'KeyZ' });
      }
      if (entries.length > 1) pick(entries);
      return [...steps, { wait: 'settled' }];
    }
    const entries = menuEntries();
    if (!entries.some(({ sentence }) => sentence === wanted)) return null;
    add(isFinger ? { click: '[data-pad="menu"]' } : { press: 'Enter' });
    pick(entries);
    return [...steps, { wait: 'settled' }];
  }
  /** Where a thing is in the picture when Toma stands on a tile: Gotchii is on his head, or on his mark. */
  function spotFrom(thing, tile) {
    const spot = shownSpots[thing] ?? [0, 0, 0, 0];
    if (thing !== 'Gotchii') return spot;
    const [x, y] = isAway(tile) ? [tile[0] * TILE + 8, tile[1] * TILE + TILE + RIDES] : things.find((one) => one.thing === thing).at;
    return [x - spot[2] / 2, y - spot[3], spot[2], spot[3]];
  }
  const isIn = ([left, top, wide, high] = [0, 0, 0, 0], [x, y]) => x >= left - 3 && x < left + wide + 3 && y >= top - 3 && y < top + high + 3;

  return {
    unmount() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const [type, fn, capture = false] of listens) removeEventListener(type, fn, capture);
      offs.forEach((off) => off());
      sounds.end();
      views.remove();
      root.replaceChildren();
    },
    plan,
    async settled() {
      while (sent.size || waiting || (!page.fast && (isWalking() || arrive || stops || move || hop || fade || isTyping()))) await (sent.size ? Promise.all(sent) : new Promise((done) => setTimeout(done, 16)));
    },
    shown: () => [...new Set([...shownFacts, ...shownStrip])].sort(),
    /** For the checks: where he is, who is on his head, what is open. */
    now: () => ({ tile: [...toma.tile], way: toma.way, rides: rides(), isBetween: Boolean(toma.from), feet: [feet().x, feet().y], gotchii: shownSpots.Gotchii, open: open.kind, page: open.page, pages: open.pages?.length, entries: open.entries?.map(({ text, sentence }) => sentence ?? text), index: open.index, scale: where.scale, seen: where.seen, boxHigh, box: open.kind === 'tell' ? open.pages[open.page].map(({ text }) => text) : null }),
  };
}
