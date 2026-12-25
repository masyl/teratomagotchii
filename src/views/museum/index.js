/**
 * The museum (docs/VIEWS.md part 16, museum): every object of the game in one row on a table without an end, to look at from all sides, in every state it has, and to take into the hand. It is the
 * pixel 3D itself (src/main.js) on a bare stage, with a game of its own in memory: nothing done here touches the saved one.
 *   view=museum&item=sponge&lit=dark&state=wet&real=1
 */
import { start } from '../../main.js';
import { engineReady, onEngineTrouble } from '../../render/engine.js';
import { nameOf } from '../three/names.js';
import { PROPS } from '../three/props.js';
import { createOwnGame } from '../shared/ownGame.js';
import { paper } from '../shared/paper.js';
import { DEFINED, LEFT_OUT, createExhibits, themeKey } from './exhibits.js';
import { createNobody } from './nobody.js';
import { createPanel } from './panel.js';
import { createRow } from './row.js';
import { LIGHTS, ROW_Z, createTable } from './stage.js';
import { STRINGS } from './strings.js';
import { STRINGS as GAME } from '../../i18n/strings.js';
import { STYLE } from './style.js';

/** A press that moved less than this is a tap, px; so much of a turn for a px, rad; the wheel: a notch, px, and cm for a px of a smooth one. */
const TAP = 7;
const TURNS = 0.011;
const NOTCH = 60;
const WHEEL = 0.09;
/** All that a hand takes in the text lies on this table for the game in memory, and no lamp of the room is lit. */
const SAID = [...PROPS.map((id) => `${nameOf(id)} is on the Desk.`), 'Lamp is Off. Bulb is Off. Nightstand Lamp is Off. Radio is Off.'].join(' ');

export async function mount({ root, page, settings, updater, updates }) {
  const words = { en: { ...GAME.en, ...STRINGS.en }, fr: { ...GAME.fr, ...STRINGS.fr } };
  const say = page.t(words);
  const address = new URLSearchParams(location.search);
  const table = createTable();
  let row = null;
  let isHands = false;

  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.className = 'of-museum';
  const style = document.createElement('style');
  style.textContent = STYLE;
  root.append(style, canvas, hud);

  let isLeft = false;
  const offTrouble = onEngineTrouble(() => ((isLeft = true), page.shared.again()));
  const own = createOwnGame({ settings, page, by: 'museum', said: SAID });
  const stage = { def: table.def, packages: { gotchii: createNobody }, update: (dt) => row?.update(dt, { isHands }) };
  const game = await start({ canvas, page, updater, updates, ...own, stage }).catch((error) => {
    if (isLeft) return new Promise(() => {});
    throw error;
  });

  // ─── What there is ───
  const exhibits = createExhibits(game);
  const themes = [];
  for (const { id, theme } of exhibits) if (themes.at(-1)?.id !== theme) themes.push({ id: theme, first: id, title: () => say(themeKey(theme)) });
  const lang = () => page.get('lang');
  const number = (value, digits) => value.toLocaleString(lang() === 'fr' ? 'fr-CA' : 'en-CA', { maximumFractionDigits: digits });

  /** Its size and its triangles, as it is: worked out when it comes to the middle and when it changes. */
  let sized = null;
  let isDrawn = false;
  const redraw = () => ((sized = null), (isDrawn = false));
  function now() {
    const { exhibit, index, state } = row.middle;
    if (!sized && exhibit.isHere) sized = row.measure();
    const [where, place] = exhibit.where;
    return {
      exhibit, index, state, light: table.light, near: row.near > 0, isTurned: row.isTurned, isHands, real: isReal,
      wait: !isReal ? null : real ? (real.shows(row.middle) ? null : say(real.has(exhibit.id) ? 'museum.real.state' : 'museum.real.none')) : say(trouble ?? 'museum.real.wait'),
      facts: [
        `${exhibit.id} · ${exhibit.file}`,
        [sized && size(sized), sized && say('museum.triangles', { n: number(isReal && real?.has(exhibit.id) ? real.triangles(exhibit.id) : sized.triangles) }), say(where, { place: place && say(place) })].filter(Boolean).join(' · '),
      ],
    };
  }
  /** As it is in the game; what stands here smaller says how much. */
  function size({ box }) {
    const { scale = 1 } = row.middle.exhibit;
    const [x, y, z] = ['x', 'y', 'z'].map((k) => number((box.max[k] - box.min[k]) / scale, scale < 1 ? 0 : 1));
    return `${say('museum.size', { x, y, z })}${scale < 1 ? ` ${say('museum.scale', { n: number(1 / scale, 1) })}` : ''}`;
  }

  /** The address says what is looked at: a reload comes back to it. It stays there in the next view, so none of these words may be one of another view (`light` is of `real`). */
  function keep() {
    const url = new URL(location.href);
    url.searchParams.set('item', row.middle.exhibit.id);
    url.searchParams.set('lit', table.light);
    if (isReal) url.searchParams.set('real', '1');
    else url.searchParams.delete('real');
    history.replaceState(history.state, '', url);
  }

  // ─── 3D realism ───
  const drawPixels = game.pipeline.render.bind(game.pipeline);
  let [isReal, real, trouble, coming] = [false, null, null, null];
  /** The words on the table: a card for each thing that is near, and for what it does not have yet, that. */
  function labels() {
    if (!real) return [];
    const { camera } = game;
    return row.slots.filter((slot) => slot.isNear && slot.exhibit.isHere).map((slot) => {
      const isMissing = !real.has(slot.exhibit.id);
      spot.set(row.xOf(slot), 0, ROW_Z + (isMissing ? 0 : slot.deep + 1.5)).project(camera);
      const name = slot.exhibit.name[lang()];
      return { id: slot.exhibit.id, text: isMissing ? `${name}: ${say('museum.real.none')}` : name, x: ((spot.x + 1) / 2) * innerWidth, y: ((1 - spot.y) / 2) * innerHeight, isMissing };
    }).filter(({ x }) => x > -80 && x < innerWidth + 80);
  }
  const spot = game.camera.position.clone();
  function drawReal() {
    try {
      real.frame();
      panel.label(row.near ? [] : labels());
    } catch (error) {
      fail(error);
    }
  }
  function fail(error) {
    console.warn(`view museum: ${error.stack ?? error}`);
    real?.dispose();
    real = null;
    trouble = 'museum.real.lost';
    game.pipeline.render = drawPixels;
    panel.label([]);
    redraw();
  }
  /** The other rendering of the same row. The first time it takes a moment, and the pixels stay until it is there. */
  function realism(to) {
    if (to === isReal) return coming;
    if (to) hands(false);
    isReal = to;
    keep();
    redraw();
    if (!to) {
      if (real) real.canvas.hidden = true;
      panel.label([]);
      game.pipeline.render = drawPixels;
      return null;
    }
    if (real) {
      real.canvas.hidden = false;
      game.pipeline.render = drawReal;
      return coming;
    }
    trouble = null;
    return (coming = Promise.all([import('./real/index.js'), engineReady()])
      .then(([{ createRealRow }]) => createRealRow({ game, row, box: panel.element, page, query: address, light: table.light, say }))
      .then((made) => {
        if (isLeft) return void made?.dispose();
        real = made;
        real.canvas.hidden = !isReal;
        panel.glass.before(real.canvas);
        real.light(table.light);
        if (isReal) game.pipeline.render = drawReal;
        redraw();
      })
      .catch((error) => isLeft || fail(error)));
  }

  // ─── The hands, or the eye ───
  const { controls } = game;
  function hands(to, { takes = true } = {}) {
    if (to === isHands) return;
    if (to) {
      row.near = 0;
      row.upright();
    }
    isHands = to;
    for (const side of ['left', 'right']) {
      controls.setSource(side, to ? null : controls.sources.idle());
      game.hands[side].mirror.visible = to;
      if (to) game.hands[side].cut?.();
    }
    if (to && takes) row.take();
    if (!to) row.tidy();
    redraw();
  }

  const panel = createPanel({
    say, lang, exhibits, themes, now, menu: page.menu(),
    go: (id) => (row.go(id), redraw()),
    step: (by) => row.step(by),
    light(id) {
      table.light = id;
      real?.light(id);
      keep();
      redraw();
    },
    near: (to) => ((row.near = to ? 1 : 0), redraw()),
    upright: () => (row.upright(), redraw()),
    be: (state) => (row.be(row.middle, state), redraw()),
    hands,
    real: realism,
  });
  const offPaper = paper(panel.element, page);
  hud.before(panel.element);

  row = createRow(game, {
    exhibits, table, free: panel.free,
    signOf: (exhibit, isTheme, its = lang()) => (isTheme ? words[its][themeKey(exhibit.theme)] : exhibit.name[its]),
    moved: () => (redraw(), keep()),
  });
  for (const side of ['left', 'right']) {
    controls.setSource(side, controls.sources.idle());
    game.hands[side].mirror.visible = false;
  }
  if (LIGHTS.includes(address.get('lit'))) table.light = address.get('lit');
  if (address.has('item') && !row.go(address.get('item'), { isAtOnce: true })) console.warn(`[ttg] museum: no "${address.get('item')}"`);
  row.update(0, { isHands });
  const asked = row.middle.exhibit.states.find(({ id }) => id === address.get('state'));
  if (asked) row.be(row.middle, asked);
  if (address.get('real') === '1') realism(true);

  // ─── The pointer on the table ───
  const { glass } = panel;
  const fingers = new Map();
  /** What the first finger does: { slot: it turns that, x, y, moved, speed, last } */
  let drag = null;
  let pinch = 0;
  const spread = () => (([a, b]) => Math.hypot(a.x - b.x, a.y - b.y))([...fingers.values()]);
  const rayAt = ({ x, y }) => game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
  glass.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    glass.setPointerCapture(event.pointerId);
    document.activeElement?.blur();
    const at = { x: event.clientX, y: event.clientY };
    fingers.set(event.pointerId, at);
    if (fingers.size === 2) {
      pinch = spread();
      drag = null;
      return;
    }
    if (fingers.size > 1) return;
    const slot = row.pick(rayAt(at));
    drag = { id: event.pointerId, slot, isTurn: slot === row.middle && row.isStill, moved: 0, speed: 0, last: event.timeStamp };
  });
  glass.addEventListener('pointermove', (event) => {
    const was = fingers.get(event.pointerId);
    if (!was) return;
    const [dx, dy] = [event.clientX - was.x, event.clientY - was.y];
    Object.assign(was, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2 && pinch) {
      if (Math.abs(spread() - pinch) < 24) return;
      row.near = spread() > pinch ? 1 : 0;
      pinch = spread();
      return redraw();
    }
    if (drag?.id !== event.pointerId) return undefined;
    drag.moved += Math.hypot(dx, dy);
    if (drag.moved < TAP) return undefined;
    if (drag.isTurn) {
      if (!row.isTurned) redraw();
      return row.turn(dx * TURNS, dy * TURNS);
    }
    const cm = -dx * row.scale;
    const seconds = Math.max(1, event.timeStamp - drag.last) / 1000;
    drag.speed = drag.speed * 0.6 + (cm / seconds) * 0.4;
    drag.last = event.timeStamp;
    return row.slide(cm, { isFinger: true });
  });
  const up = (event) => {
    fingers.delete(event.pointerId);
    if (fingers.size < 2) pinch = 0;
    if (drag?.id !== event.pointerId) return;
    const { slot, isTurn, moved, speed, last } = drag;
    drag = null;
    if (moved < TAP) {
      if (slot && event.type === 'pointerup') panel.free && row.go(slot.exhibit.id);
    } else if (!isTurn) row.drop(event.timeStamp - last < 80 ? speed : 0);
  };
  glass.addEventListener('pointerup', up);
  glass.addEventListener('pointercancel', up);
  function wheel({ deltaX, deltaY, ctrlKey }) {
    const by = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
    if (ctrlKey) {
      if (!isHands && by) row.near = by < 0 ? 1 : 0;
      return redraw();
    }
    if (Math.abs(by) >= NOTCH) return row.step(Math.sign(by));
    return row.slide(by * WHEEL);
  }
  glass.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheel({ deltaX: event.deltaX * (event.deltaMode ? 40 : 1), deltaY: event.deltaY * (event.deltaMode ? 40 : 1), ctrlKey: event.ctrlKey });
  }, { passive: false });
  // With the hands on the table the wheel moves it too, but for both hands, whose distance it is.
  game.events.on('wheel', (deltas) => isHands && controls.effectiveMode !== 'both' && wheel(deltas));

  // ─── Keys ───
  const KEYS = {
    ArrowLeft: () => row.step(-1), ArrowRight: () => row.step(1), PageUp: () => row.theme(-1), PageDown: () => row.theme(1),
    ArrowUp: () => ((row.near = 1), redraw()), ArrowDown: () => ((row.near = 0), redraw()), Equal: () => ((row.near = 1), redraw()), Minus: () => ((row.near = 0), redraw()),
    Enter: () => isReal || hands(!isHands), Escape: () => (isHands ? hands(false) : (row.upright(), (row.near = 0), redraw())),
  };
  const TURN = { ArrowLeft: [-0.26, 0], ArrowRight: [0.26, 0], ArrowUp: [0, -0.26], ArrowDown: [0, 0.26] };
  /** The keys of the room that have nothing to do here: its places, its list of resets. */
  const NOT_HERE = ['KeyG', 'KeyR'];
  function onKey(event) {
    if (event.target.closest?.('input, select, textarea, [popover]') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (NOT_HERE.includes(event.code)) return void event.stopImmediatePropagation();
    if (event.code === 'KeyO') return void (page.key(event) && event.preventDefault());
    if (event.target.closest?.('button') && event.code === 'Enter') return;
    if (event.shiftKey && !isHands && TURN[event.code]) {
      event.preventDefault();
      row.turn(...TURN[event.code]);
      return void redraw();
    }
    // Without hands on the table their keys do nothing, and Tab goes from button to button.
    if (!isHands && ['Tab', 'Space', 'Digit1', 'Digit2', 'Digit3', 'KeyF', 'KeyQ'].includes(event.code)) return void event.stopImmediatePropagation();
    if (!KEYS[event.code]) return;
    event.preventDefault();
    KEYS[event.code]();
  }
  addEventListener('keydown', onKey, true);

  // ─── The page ───
  const put = { lang: (to) => (game.i18n.setLang(to), row.words(), redraw()), vision: (to) => (game.vision.set(to), real?.vision(to)), volume: (to) => game.sound.setVolume(to), radiovolume: (to) => game.sound.radio.setVolume(to), skin: (to) => game.skin.set(to) };
  const off = page.on(({ key, value: to }) => put[key]?.(to));
  const onSize = () => real?.size();
  addEventListener('resize', onSize);
  let drawing = 0;
  (function frame() {
    drawing = requestAnimationFrame(frame);
    if (isDrawn) return;
    isDrawn = true;
    panel.draw();
  })();
  panel.draw();

  return {
    notices: true,
    /** For the checks (scripts/check-museum.mjs). */
    game, row, exhibits, table, hands, own, realism,
    get real() {
      return real;
    },
    defined: DEFINED,
    leftOut: LEFT_OUT,
    draw: () => ((sized = null), panel.draw()),
    async settled() {
      // One step at least: what is in the middle after a jump is known with the next.
      for (let i = 0; i < 80 && (i < 1 || !row.isStill); i++) game.time.advance(0.1);
      panel.draw();
    },
    shown: () => [],
    plan: () => null,
    unmount() {
      isLeft = true;
      real?.dispose();
      removeEventListener('resize', onSize);
      cancelAnimationFrame(drawing);
      game.time.pause();
      game.follow.off();
      offTrouble();
      offPaper();
      off();
      removeEventListener('keydown', onKey, true);
      const { renderer } = game.pipeline;
      game.pipeline.render = () => {};
      renderer.dispose();
      renderer.forceContextLoss();
      for (const node of [style, canvas, hud, panel.element]) node.remove();
    },
  };
}
