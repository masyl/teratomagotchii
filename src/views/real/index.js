/**
 * The view `real`: Gotchii at his place in the room, as he would look, or alone on a simple desk in a light of its own (docs/BODY.md part 7). What is so of him in the game is shown, and he is
 * cared for in the other views; it only goes to another place, and puts tattoos on him (docs/TATTOOS.md part 6). Which body he has (`first`), the light and how fine the picture is are its own, in `localStorage` (`ttg:real`) and in the address.
 */
import { createSkin } from '../../core/skin.js';
import { is, value } from '../../game/read.js';
import { paper } from '../shared/paper.js';
import { createStatus } from '../shared/status.js';
import { DEFAULT_ENGINE, engineFailed, engineName, engineReady } from '../../render/engine.js';
import { litBy, PLACES, placeOf, roomOf, wayTo } from './facts.js';
import { createFolder } from './folder.js';
import { FOLDER_STYLE } from './folder-style.js';
import { GRAPHICS_STYLE, createGraphics } from './graphics/panel.js';
import { LOWEST, askedChoice, choiceFrom, ratioOf, specOf, stepsFrom } from './graphics/settings.js';
import { createStartNote } from './graphics/start.js';
import { LIGHTS } from './lights.js';
import { createShapes, SHAPES_STYLE } from './shapes.js';
import { STRINGS } from './strings.js';
import { STYLE } from './style.js';
import { MOST } from '../../game/tattoos.js';
import { LAYING_STYLE } from './tattoos/hints.js';
import { createLaying } from './tattoos/laying.js';

const KEPT = 'ttg:real';
/** In the room, in the light that is there; and the three lights of the simple desk. */
const SEEN = ['room', ...Object.keys(LIGHTS)];
/** The first is who he is when nothing was chosen; the keys 1, 2, 3, 4 have them in this order, and the menu (shapes.js) in its own. */
const FIRSTS = ['slumps', 'rises', 'spreads', 'round'];
const LISTED = ['slumps', 'round', 'rises', 'spreads'];
/** The one of the game, when somebody made one. */
const MINE = 'mine';
const LEVELS = ['full', 'middle', 'light'];
/** ms that a word about the picture stands there. */
const SAID = 6000;

/** The skin setting as a colour. */
const hexOf = (skin) => createSkin({ settings: { get: () => skin, set() {} }, events: { emit() {} } }).hex;

const ICONS = {
  lamp: '<path d="M5 3.5h6l2 5H3zM8 8.500v5M5 13.500h6"/>',
  day: '<circle cx="8" cy="8" r="2.700"/><path d="M8 1.500v1.500M8 13v1.500M1.500 8H3M13 8h1.500M3.400 3.400l1 1M11.600 11.600l1 1M3.400 12.600l1-1M11.600 4.400l1-1"/>',
  room: '<path d="M2.500 13.500v-6.500L8 2.500l5.500 4.500v6.500zM6.500 13.500v-4h3v4"/>',
  behind: '<path d="M4 13a4 4 0 0 1 8 0z"/><path d="M8 2v2.500M3 4.500l1.700 1.700M13 4.500l-1.700 1.700"/>',
};

function make(tag, { text, ...rest } = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, given] of Object.entries(rest)) if (given !== false) node.setAttribute(name, given === true ? '' : given);
  if (text !== undefined) node.textContent = text;
  node.append(...children);
  return node;
}

/** What the address asks for: of this page, or of the page around this pane. */
function asked() {
  const of = (win) => new URL(win.performance.getEntriesByType('navigation')[0]?.name ?? win.location.href).searchParams;
  try {
    return of(window.parent);
  } catch {
    return of(window);
  }
}
function kept() {
  try {
    return JSON.parse(localStorage.getItem(KEPT)) ?? {};
  } catch {
    return {};
  }
}
/** WebGL 2 with pictures of half floats, and not worked out by the processor. isAsked: a level was asked for by name, so it is tried all the same → what is missing, or null. */
function whatIsMissing(isAsked) {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !isAsked });
  if (!gl) return 'no WebGL 2';
  const good = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return good ? null : 'no half-float pictures';
}

export async function mount({ root, link, page, engine }) {
  const say = page.t(STRINGS);
  const query = asked();
  const own = { ...kept() };
  const pick = (name, list, other, as = name) => [query.get(name), own[as]].find((one) => list.includes(one)) ?? other;
  // `first` of the record is from when all three were there to be tried, and is no choice.
  let first = pick('first', FIRSTS, FIRSTS[0], 'shape');
  /** He as the game has him (`state.body`): in the scene each is one more shape, by the name of its version. He is shown until another shape is chosen here, and again when he is another. */
  const mineOf = (body) => body && `mine ${body.version} ${body.name ?? ''} ${JSON.stringify(body.recipe).length}`;
  const isMine = () => Boolean(state.body) && !(own.not === mineOf(state.body));
  let isFirst = FIRSTS.includes(query.get('first'));
  const shownFirst = () => (isMine() && !isFirst ? MINE : first);
  const sceneFirst = () => (shownFirst() === MINE ? [mineOf(state.body), state.body.recipe] : [first]);
  // `light` of the record is from before there was a room, and says nothing about it.
  let light = [query.get('light'), own.seen].find((one) => SEEN.includes(one)) ?? 'room';
  // The levels as the benches have them, by their names: for the checks. They are no choice of a player, and nothing of them is kept.
  let quality = LEVELS.find((name) => name === query.get('quality')) ?? null;
  /** How fine the picture is (graphics/settings.js): what the player chose, else the lowest preset, on every device. */
  let choice = choiceFrom(own.graphics);
  /** What the view may go down to by itself when pictures are late. */
  let adjusts = own.adjusts !== false;
  if (query.get('adjusts')) adjusts = query.get('adjusts') !== '0';
  const askedFor = askedChoice(query, choice);
  if (askedFor) choice = askedFor;
  /** Kept as they are chosen; what the address said is not a choice. */
  function keep(change) {
    Object.assign(own, change);
    try {
      localStorage.setItem(KEPT, JSON.stringify(own));
    } catch {
      // Not allowed: it holds until the page is closed.
    }
  }

  /** A start that did not come to its picture: the next one begins with less. */
  const startNote = createStartNote({ kept: own.start, keep: (start) => keep({ start }) });
  let trouble = own.trouble ?? null;
  if (startNote.before && !quality && !askedFor) {
    choice = LOWEST;
    keep({ graphics: choice });
  }
  let missing = whatIsMissing(quality !== null);
  if (!missing) engine();
  /** It did not come at the lowest either: with the other engine it may (ARCHITECTURE §5.1). */
  const isOther = !missing && startNote.before > 1 && engineName() !== DEFAULT_ENGINE;
  if (isOther) engineFailed('the page ended before the picture was there');
  const picture = make('div', { class: 'picture', 'data-ui': 'real-picture', role: 'img' });
  const shapes = createShapes({ page, names: LISTED, choose });
  const graphics = createGraphics({
    page,
    now: () => ({
      choice, adjusts, trouble, isBusy: Boolean(scene?.isBusy), drawn: scene?.drawn ?? 0,
      size: (ppi) => sizeOf().map((v) => Math.round(v * ratioOf(ppi, ...sizeOf(), devicePixelRatio || 1, page.touch))),
      shown: scene?.now && { size: scene.now.size.map((v) => Math.round(v * scene.now.fine)), engine: scene.now.engine, isLower: scene.now.fine < 1 || scene.now.key !== specOf(choice).key },
    }),
    choose: (change_) => refine({ ...choice, ...change_ }),
    adjust: (may) => refine(choice, may),
  });
  const lamp = make('button', { type: 'button', 'data-ui': 'real-light' });
  const names = Object.keys(PLACES);
  const places = make('div', { class: 'firsts', role: 'group', 'data-ui': 'real-places' }, names.map((name) => make('button', { type: 'button', 'data-ui': `real-place-${PLACES[name]}` })));
  const folder = createFolder({
    page,
    look: () => state.tattoos,
    seen: () => link.control('tattoos', 'seen'),
    turned: (number) => keep({ folder: number }),
    toggled: (shown) => over(shown),
    take(id) {
      if (!laying.can()) return false;
      folder.shut();
      return laying.begin(id);
    },
  });
  /** Over all the rest, which is out of reach meanwhile. */
  function over(shown) {
    if (shown) box.append(shown);
    for (const node of box.children) if (node !== shown) node.inert = shown !== null;
  }
  const laying = createLaying({ page, picture, scene: () => scene, toggled: over, put: (tattoo) => link.control('tattoos', { put: tattoo }), more: () => folder.open() });
  const note = make('p', { class: 'note', 'data-ui': 'real-note' });
  const text = make('p');
  /** How far the picture is, while one waits for it. */
  const far = make('div', { class: 'far', 'aria-hidden': 'true' });
  /** What went wrong, short enough to be read out to somebody. */
  const why = make('p', { class: 'why', 'data-ui': 'real-why' });
  const again = make('button', { type: 'button', 'data-ui': 'real-again', hidden: true });
  const words = make('div', { class: 'words', 'data-ui': 'real-words', role: 'status' }, [text, far, why, again]);
  /** Says anew what is seen when he has been turned, for who hears the page. */
  const heard = make('p', { class: 'unseen', 'aria-live': 'polite', 'data-ui': 'real-heard' });
  const status = createStatus(page);
  status.element.classList.add('unseen');
  const menu = page.menu();
  const low = make('div', { class: 'low' }, [make('div', { class: 'set', 'data-ui': 'real-set' }, [shapes.opener, lamp, folder.opener]), make('div', { class: 'set' }, [places]), note, shapes.list]);
  const fine = make('div', { class: 'set fine' }, [graphics.opener, graphics.list]);
  const box = make('main', { class: 'real', 'data-fast': page.fast }, [picture, words, make('div', { class: 'menu' }, [menu]), low, fine, heard, status.element]);
  root.append(make('style', { text: STYLE + SHAPES_STYLE + GRAPHICS_STYLE + FOLDER_STYLE + LAYING_STYLE }), box);
  // A press with a pointer leaves the keys where they were.
  box.addEventListener('mousedown', (event) => !event.target.closest('[data-ui="page-menu-list"]') && event.preventDefault());

  /** Begun before the game is there: this is most of what has to come over the wire. Not where it is of no use. */
  let code = null;
  const fetched = () => (code ??= Promise.all([import('./scene.js'), import('./touch.js'), engineReady()]));
  if (!missing) fetched().catch(() => {}); // whoever waits for it says so
  await link.ready;
  let state = link.state;
  let scene = null;
  let message = null;
  /** The place that he is shown at: null on the simple desk. */
  const placeShown = () => (light === 'room' && !isBare ? placeOf(state) : null);
  /** The room is too much for this machine. */
  let isBare = false;
  const facts = () => roomOf(state);
  let isTurned = false;
  let saying = 0;
  let said = null;
  const has = (what) => Number(value(state, 'Gotchii', what) ?? 0);
  const lookOf = () => ({
    tone: hexOf(page.get('skin')), dirt: has('Dirt'), wet: has('Wetness'), tangle: has('Tangle'), tired: Math.max(0, (has('Fatigue') - 0.3) / 0.7),
    asleep: is(state, 'Gotchii is Asleep') || is(state, 'Gotchii is Inside Out'), inside: is(state, 'Gotchii is Inside Out'),
    tattoos: laying.with(state.tattoos.on),
  });

  // ─── Words ───
  function nameOfAll() {
    if (!scene?.now) return say('real.wait');
    const inLight = say(`real.name.${scene.now.place ? litBy(facts()) : light === 'room' ? 'lamp' : light}`);
    const at = say(`real.at.${scene.now.place ?? 'desk'}`);
    if (scene.now.inside) return say('real.name.inside', { at, light: inLight });
    const { turn, rise } = scene.camera.goal;
    const side = rise > 65 ? 'above' : ['front', 'right', 'back', 'left'][((Math.round(turn / 90) % 4) + 4) % 4];
    const kinds = new Set(scene.parts().map(({ kind, open, tooth, surface }) => (kind === 'eye' && open > 0.8 ? 'round' : kind === 'eye' && !(open > 0) ? 'bulge' : tooth !== undefined ? 'smile' : surface && kind)));
    const parts = ['round', 'eye', 'bulge', 'smile', 'mouth', 'tooth', 'nail', 'bone', 'scar', 'hair'].filter((kind) => kinds.has(kind)).map((kind) => say(`real.part.${kind}`));
    return say('real.name', { at, first: say(`real.name.${scene.now.first.split(' ')[0]}`), light: inLight, side: say(`real.side.${side}`), parts: parts.join(', ') || say('real.part.none') });
  }
  function draw() {
    shapes.draw(shownFirst(), state.body && (state.body.name ?? say('real.first.mine')));
    graphics.draw();
    folder.draw();
    laying.draw();
    names.forEach((name, i) => {
      const button = places.children[i];
      button.textContent = say(`real.place.${PLACES[name]}`);
      button.setAttribute('aria-pressed', name === state.here);
      button.disabled = name !== state.here && !wayTo(state, name);
    });
    places.setAttribute('aria-label', say('real.places'));
    places.title = say('real.places');
    // One place is nothing to choose from; the simple desk stands nowhere.
    places.parentElement.hidden = names.length < 2 || light !== 'room';
    lamp.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[light]}</svg>`;
    lamp.append(say(`real.light.${light}`));
    lamp.setAttribute('aria-label', say('real.light', { name: say(`real.light.${light}`) }));
    note.textContent = say(said ?? 'real.note');
    text.textContent = message ? say(message) : '';
    why.textContent = ['real.none', 'real.poor', 'real.lost'].includes(message) && trouble ? say('real.why', { why: trouble }) : '';
    again.textContent = say('real.again');
    again.hidden = message !== 'real.lost';
    // Nothing to choose where he cannot be shown, but how fine: with less of it he may be.
    low.hidden = ['real.none', 'real.poor'].includes(message);
    fine.hidden = message === 'real.none';
    const name = nameOfAll();
    picture.setAttribute('aria-label', name);
    picture.toggleAttribute('data-waits', ['real.wait', 'real.goes'].includes(message));
    if (isTurned) heard.textContent = name;
    isTurned = false;
    status.draw(state);
    const now = scene?.now;
    for (const [key, to] of Object.entries({ first: now?.first.split(' ')[0], light: now && light, place: now && (now.place ?? 'none'), level: now?.level, inside: now && String(now.inside) })) {
      if (to) picture.dataset[key] = to;
      else delete picture.dataset[key];
    }
  }
  const tell = (key) => {
    message = key;
    draw();
  };

  /** In the place of the note for a moment. */
  function sayFor(key) {
    said = key;
    clearTimeout(saying);
    saying = setTimeout(() => ((said = null), draw()), SAID);
    draw();
  }

  // ─── The picture ───
  const isFixed = () => quality !== null || !adjusts;
  const levelsNow = () => (quality ? [quality] : stepsFrom(choice));
  let off = [];
  /** That it begins with the lowest graphics is said once. */
  let isTold = false;
  async function start() {
    tell('real.wait');
    if (missing) {
      missing = whatIsMissing(quality !== null);
      if (!missing) engine();
    }
    if (missing) {
      trouble = missing;
      return tell('real.none');
    }
    const [{ createScene }, { createTouch }] = await fetched();
    if (isGone) return undefined;
    // The start before this one did not even come up on the lowest level: he is on the simple desk now.
    isBare = startNote.before > 1 && !isOther;
    if (startNote.before > 2 && !isAgain && !isOther) {
      startNote.forget();
      return tell('real.lost');
    }
    startNote.begin();
    // Beside other views it takes no more than a part of the machine.
    const isAlone = page.shared.views.length < 2;
    const levels = levelsNow();
    scene = createScene({
      box: picture, first: sceneFirst()[0], recipe: sceneFirst()[1], light: light === 'room' ? 'lamp' : light, place: placeShown(), facts: facts(), levels, isFixed: isFixed(), isOne: page.touch, fast: page.fast, vision: page.get('vision'), isUsed: () => page.audible, look: lookOf(), inside: lookOf().inside, hair: state.hair,
      on: {
        first() {
          startNote.end();
          if (startNote.before && !isTold) sayFor('real.lowest');
          isTold = true;
          if (['real.wait', 'real.goes'].includes(message)) message = null;
          draw();
          // On the lowest level nothing is fetched before it is asked for.
          if (isAlone && !page.fast && !page.touch && levels[0].kept !== 0) setTimeout(() => scene?.ahead(), 1500);
        },
        still() {
          isTurned = scene.now !== null && hasMoved;
          if (isTurned) draw();
        },
        level: () => sayFor('real.simpler'),
        trouble(words) {
          trouble = words;
          keep({ trouble });
        },
        far: (share) => far.style.setProperty('--far', share),
        going: () => (far.style.setProperty('--far', 0), tell('real.goes')),
        bare() {
          isBare = true;
          tell('real.bare');
          clearTimeout(saying);
          saying = setTimeout(() => message === 'real.bare' && tell(null), SAID);
        },
        /** The machine has time for the room again. */
        room() {
          isBare = false;
          scene.place(placeShown());
        },
        poor: () => end('real.poor'),
        lost(error) {
          if (error) console.warn(`view real: ${error.stack ?? error}`);
          startNote.end();
          end('real.lost');
        },
      },
    });
    off = [createTouch({ element: picture, scene: moving(scene), back: goBack })];
    resize();
    return undefined;
  }
  /** Whether a hand or a key has moved the camera: only then is it said what is seen now. */
  let hasMoved = false;
  const moving = (one) => ({ ...one, camera: { ...one.camera, drag: (...by) => ((hasMoved = true), one.camera.drag(...by)), near: (...by) => ((hasMoved = true), one.camera.near(...by)) } });
  function end(key) {
    off.forEach((each) => each());
    off = [];
    laying.stop();
    const old = scene;
    scene = null;
    old?.dispose();
    if (key) tell(key);
  }
  const sizeOf = () => [picture.clientWidth, picture.clientHeight];
  function resize() {
    const [w, h] = sizeOf();
    if (w && h) scene?.size(w, h, quality ? devicePixelRatio || 1 : ratioOf(choice.ppi, w, h, devicePixelRatio || 1, page.touch));
  }

  // ─── What is asked of it ───
  /** How fine it is, by the player: seen at once, or when it is made; until then the old picture stays. */
  function refine(next, may = adjusts) {
    [choice, adjusts, quality] = [next, may, null];
    keep({ graphics: choice, adjusts });
    if (isBare) isBare = false;
    if (message === 'real.bare') message = null;
    if (scene) {
      // A page that a phone ends here says nothing: the next start is a careful one.
      startNote.begin();
      scene.levels(levelsNow(), { isFixed: isFixed() });
      scene.place(placeShown());
      resize();
      draw();
    } else if (message !== 'real.wait') {
      isAgain = true;
      begin();
    }
  }
  const goBack = () => {
    hasMoved = true;
    scene?.home();
  };
  function choose(name) {
    shapes.close();
    if (name === shownFirst() || (name === MINE && !state.body)) return;
    isFirst = false;
    if (name === MINE) keep({ not: null });
    else {
      first = name;
      keep({ shape: first, ...(state.body && { not: mineOf(state.body) }) });
    }
    scene?.first(...sceneFirst());
    draw();
  }
  function change() {
    light = SEEN[(SEEN.indexOf(light) + 1) % SEEN.length];
    keep({ seen: light });
    scene?.light(light === 'room' ? 'lamp' : light);
    scene?.place(placeShown());
    draw();
  }
  /** As in every view, by the sentence: the picture follows when the game says so. */
  async function go(name) {
    const way = wayTo(state, name);
    if (way) await link.do(way);
  }
  const goNext = (by) => names.length > 1 && light === 'room' && go(names[(Math.max(0, names.indexOf(state.here)) + by + names.length) % names.length]);
  lamp.addEventListener('click', change);
  [...places.children].forEach((button, i) => button.addEventListener('click', () => go(names[i])));
  let starting = null;
  /** Asked for with a press: then it is tried, whatever was before. */
  let isAgain = false;
  const begin = () => (starting = start());
  again.addEventListener('click', () => {
    isAgain = true;
    begin();
  });

  const HELD = { ArrowLeft: ['turn', -1], ArrowRight: ['turn', 1], ArrowUp: ['rise', 1], ArrowDown: ['rise', -1], Equal: ['near', -1], NumpadAdd: ['near', -1], Minus: ['near', 1], NumpadSubtract: ['near', 1] };
  const PRESSED = { ...Object.fromEntries(FIRSTS.map((name, i) => [`Digit${i + 1}`, () => choose(name)])), Digit0: goBack, KeyK: change, KeyT: () => folder.open(), KeyG: ({ shiftKey }) => goNext(shiftKey ? -1 : 1) };
  /** By what they write too: + and − lie elsewhere on other keyboards. */
  const keyOf = ({ key, code }) => ({ '+': 'Equal', '=': 'Equal', '-': 'Minus', 0: 'Digit0', ...Object.fromEntries(FIRSTS.map((_, i) => [i + 1, `Digit${i + 1}`])) })[key] ?? code;
  const lies = new Map();
  function onKeyDown(event) {
    if (event.defaultPrevented) return undefined;
    // The page's menu is under the folder.
    if (!(folder.isOpen && event.code === 'KeyO') && page.key(event)) return event.preventDefault();
    if (folder.isOpen) {
      if (!event.ctrlKey && !event.metaKey && !event.altKey && folder.key(event)) event.preventDefault();
      return undefined;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, select, textarea, [popover]:not([data-ui="real-shapes"], [data-ui="real-graphics"])')) return undefined;
    const key = keyOf(event);
    // What it does not know turns the camera; the rest waits.
    if (laying.isOn && (laying.key(event) || (PRESSED[key] && key !== 'KeyK'))) return event.preventDefault();
    if (HELD[key]) {
      event.preventDefault();
      if (event.repeat || !scene) return undefined;
      const [what, to] = HELD[key];
      hasMoved = true;
      lies.set(event.code, what);
      // A short press does something too.
      if (what === 'near') scene.camera.near(to < 0 ? 0.88 : 1 / 0.88);
      else scene.camera.turn(what === 'turn' ? to * 6 : 0, what === 'rise' ? to * 4 : 0);
      if (!page.fast) scene.camera.hold(what, to);
      return undefined;
    }
    if (!PRESSED[key] || event.repeat) return undefined;
    event.preventDefault();
    return PRESSED[key](event);
  }
  function onKeyUp({ code }) {
    const what = lies.get(code);
    lies.delete(code);
    if (what && ![...lies.values()].includes(what)) scene?.camera.hold(what, 0);
  }
  const letGo = () => [...lies.keys()].forEach((code) => onKeyUp({ code }));
  let isGone = false;
  const watch = new ResizeObserver(() => (resize(), folder.size()));
  watch.observe(picture);
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', letGo);
  const offs = [
    paper(box, page),
    link.on((turn) => {
      const was = mineOf(state.body);
      state = turn.state;
      if (mineOf(state.body) !== was) {
        isFirst = false;
        scene?.first(...sceneFirst());
      }
      scene?.place(placeShown());
      scene?.facts(facts());
      scene?.look(lookOf());
      scene?.hair(state.hair);
      draw();
    }),
    page.on(({ key, value: to }) => {
      if (key === 'skin') scene?.look({ tone: hexOf(to) });
      if (key === 'vision') scene?.vision(to);
      if (key === 'lang') draw();
      if (key === 'vision') folder.draw();
    }),
    () => ['keydown', 'keyup', 'blur'].forEach((type, i) => removeEventListener(type, [onKeyDown, onKeyUp, letGo][i])),
    () => watch.disconnect(),
    () => startNote.leave(),
    () => graphics.stop(),
    () => clearTimeout(saying),
    () => menu.remove(),
  ];
  folder.page = own.folder;
  draw();
  begin();
  const asksFolder = Number(query.get('folder'));
  if (asksFolder >= 1 && asksFolder <= 4) folder.open(asksFolder);
  const asksTattoo = query.get('tattoo');
  if (state.tattoos.have[asksTattoo] && state.tattoos.on.length >= MOST) folder.open();
  else if (state.tattoos.have[asksTattoo]) starting.then(() => scene?.settled()).then(() => !isGone && laying.begin(asksTattoo));

  return {
    unmount() {
      isGone = true;
      offs.forEach((each) => each());
      end();
      laying.dispose();
      root.replaceChildren();
    },
    /** A tattoo is half on him: not the time for a new version. */
    get midway() {
      return laying.isOn;
    },
    /** What a sentence says is done in the other views. */
    plan: () => null,
    async settled() {
      await starting;
      do await scene?.settled();
      while (scene && laying.isBusy);
    },
    /** Of him it draws what it can; all the rest is in its words, which a screen reader hears. */
    shown: () => status.shown(),
    /** For the checks: what the picture is now. */
    get picture() {
      return scene?.now ? { ...scene.now, light, ...scene.at, things: scene.things } : null;
    },
    /** For the checks: the page of the folder that is up, null when it is shut. */
    get folder() {
      return folder.now;
    },
    /** For the checks and the stills: scene.js, to show him as no game has him. */
    get scene() {
      return scene;
    },
    /** One of the folder, to be put on him now → whether it can be. */
    lay: (design) => Boolean(state.tattoos.have[design]) && state.tattoos.on.length < MOST && laying.begin(design),
    /** For the checks: how far the tattoo is that is being put on him, null when there is none. */
    get laying() {
      return laying.now;
    },
    /** For the checks: where a part of him is in the picture, shares from its top left corner. */
    where: (id) => scene?.where(id) ?? null,
  };
}
