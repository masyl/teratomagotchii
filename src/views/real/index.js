/**
 * The view `real`: Gotchii alone on the desk, as he would look (docs/BODY.md part 7). It looks and does nothing in the game: what is so of him is shown, and he is
 * cared for in the other views. Which body he has (`first`), the light and how fine the picture is are its own, in `localStorage` (`ttg:real`) and in the address.
 */
import { createSkin } from '../../core/skin.js';
import { is, value } from '../../game/read.js';
import { paper } from '../shared/paper.js';
import { createStatus } from '../shared/status.js';
import { lightOf, LIGHTS } from './lights.js';
import { STRINGS } from './strings.js';
import { STYLE } from './style.js';

const KEPT = 'ttg:real';
const FIRSTS = ['slumps', 'rises', 'spreads'];
const LEVELS = ['full', 'middle', 'light'];
/** ms that a word about the picture stands there. */
const SAID = 6000;

/** The skin setting as a colour. */
const hexOf = (skin) => createSkin({ settings: { get: () => skin, set() {} }, events: { emit() {} } }).hex;

const ICONS = {
  lamp: '<path d="M5 3.5h6l2 5H3zM8 8.500v5M5 13.500h6"/>',
  day: '<circle cx="8" cy="8" r="2.700"/><path d="M8 1.500v1.500M8 13v1.500M1.500 8H3M13 8h1.500M3.400 3.400l1 1M11.600 11.600l1 1M3.400 12.600l1-1M11.600 4.400l1-1"/>',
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
/** WebGL 2 with pictures of half floats, and not worked out by the processor. isAsked: a level was asked for by name, so it is tried all the same. */
function canShow(isAsked) {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !isAsked });
  if (!gl) return false;
  const good = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) && gl.getParameter(gl.MAX_SAMPLES) >= 4;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return good;
}

export async function mount({ root, link, page }) {
  const say = page.t(STRINGS);
  const query = asked();
  const own = { ...kept() };
  const pick = (name, list, other) => [query.get(name), own[name]].find((one) => list.includes(one)) ?? other;
  let first = pick('first', FIRSTS, FIRSTS[0]);
  let light = lightOf(pick('light', Object.keys(LIGHTS), 'lamp'));
  const quality = pick('quality', LEVELS, null);
  /** Kept as they are chosen; what the address said is not a choice. */
  function keep(change) {
    Object.assign(own, change);
    try {
      localStorage.setItem(KEPT, JSON.stringify(own));
    } catch {
      // Not allowed: it holds until the page is closed.
    }
  }

  const picture = make('div', { class: 'picture', 'data-ui': 'real-picture', role: 'img' });
  const firsts = make('div', { class: 'firsts', role: 'group' }, FIRSTS.map((name) => make('button', { type: 'button', 'data-ui': `real-${name}` })));
  const lamp = make('button', { type: 'button', 'data-ui': 'real-light' });
  const note = make('p', { class: 'note', 'data-ui': 'real-note' });
  const text = make('p');
  const again = make('button', { type: 'button', 'data-ui': 'real-again', hidden: true });
  const words = make('div', { class: 'words', 'data-ui': 'real-words', role: 'status' }, [text, again]);
  /** Says anew what is seen when he has been turned, for who hears the page. */
  const heard = make('p', { class: 'unseen', 'aria-live': 'polite', 'data-ui': 'real-heard' });
  const status = createStatus(page);
  status.element.classList.add('unseen');
  const menu = page.menu();
  const low = make('div', { class: 'low' }, [make('div', { class: 'set', 'data-ui': 'real-set' }, [firsts, lamp]), note]);
  const box = make('main', { class: 'real', 'data-fast': page.fast }, [picture, words, make('div', { class: 'menu' }, [menu]), low, heard, status.element]);
  root.append(make('style', { text: STYLE }), box);
  // A press with a pointer leaves the keys where they were.
  box.addEventListener('mousedown', (event) => !event.target.closest('[data-ui="page-menu-list"]') && event.preventDefault());

  await link.ready;
  let state = link.state;
  let scene = null;
  let message = null;
  let isTurned = false;
  let saying = 0;
  const has = (what) => Number(value(state, 'Gotchii', what) ?? 0);
  const lookOf = () => ({
    tone: hexOf(page.get('skin')), dirt: has('Dirt'), wet: has('Wetness'), tangle: has('Tangle'), tired: Math.max(0, (has('Fatigue') - 0.3) / 0.7),
    asleep: is(state, 'Gotchii is Asleep') || is(state, 'Gotchii is Inside Out'), inside: is(state, 'Gotchii is Inside Out'),
  });

  // ─── Words ───
  function nameOfAll() {
    if (!scene?.now) return say('real.wait');
    const inLight = say(`real.name.${light}`);
    if (scene.now.inside) return say('real.name.inside', { light: inLight });
    const { turn, rise } = scene.camera.goal;
    const side = rise > 60 ? 'above' : ['front', 'right', 'back', 'left'][((Math.round(turn / 90) % 4) + 4) % 4];
    const kinds = new Set(scene.parts().map(({ kind, open, surface }) => (kind === 'eye' && !(open > 0) ? 'bulge' : surface && kind)));
    const parts = ['eye', 'bulge', 'mouth', 'tooth', 'nail', 'bone', 'scar', 'hair'].filter((kind) => kinds.has(kind)).map((kind) => say(`real.part.${kind}`));
    return say('real.name', { first: say(`real.name.${scene.now.first}`), light: inLight, side: say(`real.side.${side}`), parts: parts.join(', ') || say('real.part.none') });
  }
  function draw() {
    FIRSTS.forEach((name, i) => {
      const button = firsts.children[i];
      button.textContent = say(`real.first.${name}`);
      button.setAttribute('aria-pressed', name === first);
    });
    firsts.setAttribute('aria-label', say('real.first'));
    firsts.title = say('real.first');
    lamp.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[light]}</svg>`;
    lamp.append(say(`real.light.${light}`));
    lamp.setAttribute('aria-label', say('real.light', { name: say(`real.light.${light}`) }));
    note.textContent = say('real.note');
    text.textContent = message ? say(message) : '';
    again.textContent = say('real.again');
    again.hidden = message !== 'real.lost';
    // Nothing to choose where he cannot be shown.
    low.hidden = ['real.none', 'real.poor'].includes(message);
    const name = nameOfAll();
    picture.setAttribute('aria-label', name);
    if (isTurned) heard.textContent = name;
    isTurned = false;
    status.draw(state);
    const now = scene?.now;
    for (const [key, to] of Object.entries({ first: now?.first, light: now && light, level: now?.level, inside: now && String(now.inside) })) {
      if (to) picture.dataset[key] = to;
      else delete picture.dataset[key];
    }
  }
  const tell = (key) => {
    message = key;
    draw();
  };

  // ─── The picture ───
  let off = [];
  async function start() {
    tell('real.wait');
    if (!canShow(quality !== null)) return tell('real.none');
    const [{ createScene }, { createTouch }] = await Promise.all([import('./scene.js'), import('./touch.js')]);
    if (isGone) return undefined;
    // Beside other views it takes no more than a part of the machine.
    const isAlone = page.shared.views.length < 2;
    const levels = quality ? [quality] : page.touch ? ['light'] : isAlone ? LEVELS : LEVELS.slice(1);
    scene = createScene({
      box: picture, first, light, levels, isFixed: quality !== null, fast: page.fast, vision: page.get('vision'), isUsed: () => page.audible, look: lookOf(), inside: lookOf().inside,
      on: {
        first() {
          if (message === 'real.wait') message = null;
          draw();
          if (isAlone && !page.fast && !page.touch) setTimeout(() => scene?.ahead(), 1500);
        },
        still() {
          isTurned = scene.now !== null && hasMoved;
          if (isTurned) draw();
        },
        level() {
          note.textContent = say('real.simpler');
          clearTimeout(saying);
          saying = setTimeout(draw, SAID);
        },
        poor: () => end('real.poor'),
        lost(error) {
          if (error) console.warn(`view real: ${error.stack ?? error}`);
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
    const old = scene;
    scene = null;
    old?.dispose();
    if (key) tell(key);
  }
  function resize() {
    const [w, h] = [picture.clientWidth, picture.clientHeight];
    if (w && h) scene?.size(w, h, devicePixelRatio || 1);
  }

  // ─── What is asked of it ───
  const goBack = () => {
    hasMoved = true;
    scene?.camera.home(first);
  };
  function choose(name) {
    if (name === first) return;
    first = name;
    keep({ first });
    scene?.first(name);
    draw();
  }
  function change() {
    const all = Object.keys(LIGHTS);
    light = all[(all.indexOf(light) + 1) % all.length];
    keep({ light });
    scene?.light(light);
    draw();
  }
  [...firsts.children].forEach((button, i) => button.addEventListener('click', () => choose(FIRSTS[i])));
  lamp.addEventListener('click', change);
  let starting = null;
  const begin = () => (starting = start());
  again.addEventListener('click', begin);

  const HELD = { ArrowLeft: ['turn', -1], ArrowRight: ['turn', 1], ArrowUp: ['rise', 1], ArrowDown: ['rise', -1], Equal: ['near', -1], NumpadAdd: ['near', -1], Minus: ['near', 1], NumpadSubtract: ['near', 1] };
  const PRESSED = { Digit1: () => choose(FIRSTS[0]), Digit2: () => choose(FIRSTS[1]), Digit3: () => choose(FIRSTS[2]), Digit0: goBack, KeyK: change };
  /** By what they write too: + and − lie elsewhere on other keyboards. */
  const keyOf = ({ key, code }) => ({ '+': 'Equal', '=': 'Equal', '-': 'Minus', 0: 'Digit0', 1: 'Digit1', 2: 'Digit2', 3: 'Digit3' })[key] ?? code;
  const lies = new Map();
  function onKeyDown(event) {
    if (event.defaultPrevented) return undefined;
    if (page.key(event)) return event.preventDefault();
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, select, textarea, [popover]')) return undefined;
    const key = keyOf(event);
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
    return PRESSED[key]();
  }
  function onKeyUp({ code }) {
    const what = lies.get(code);
    lies.delete(code);
    if (what && ![...lies.values()].includes(what)) scene?.camera.hold(what, 0);
  }
  const letGo = () => [...lies.keys()].forEach((code) => onKeyUp({ code }));
  let isGone = false;
  const watch = new ResizeObserver(resize);
  watch.observe(picture);
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', letGo);
  const offs = [
    paper(box, page),
    link.on((turn) => {
      state = turn.state;
      scene?.look(lookOf());
      draw();
    }),
    page.on(({ key, value: to }) => {
      if (key === 'skin') scene?.look({ tone: hexOf(to) });
      if (key === 'vision') scene?.vision(to);
      if (key === 'lang') draw();
    }),
    () => ['keydown', 'keyup', 'blur'].forEach((type, i) => removeEventListener(type, [onKeyDown, onKeyUp, letGo][i])),
    () => watch.disconnect(),
    () => clearTimeout(saying),
    () => menu.remove(),
  ];
  draw();
  begin();

  return {
    unmount() {
      isGone = true;
      offs.forEach((each) => each());
      end();
      root.replaceChildren();
    },
    /** It only looks. */
    plan: () => null,
    async settled() {
      await starting;
      await scene?.settled();
    },
    /** Of him it draws what it can; all the rest is in its words, which a screen reader hears. */
    shown: () => status.shown(),
    /** For the checks: what the picture is now. */
    get picture() {
      return scene?.now ? { ...scene.now, ...scene.at } : null;
    },
    /** For the checks: where a part of him is in the picture, shares from its top left corner. */
    where: (id) => scene?.where(id) ?? null,
  };
}
