/**
 * The view `editor` (docs/VIEWS.md, editor): Gotchii alone on a plain ground, and a panel with everything that he is made of. What is changed is seen while it is changed.
 * Nothing done here touches the game, but for the button that gives him to it. What is edited and what was saved under a name is kept in the browser (store.js).
 */
import { SHAPES } from '../../body/first/index.js';
import { placeOf, tidy, validate } from '../../body/index.js';
import { createSkin } from '../../core/skin.js';
import { engineReady } from '../../render/engine.js';
import { ratioOf } from '../real/graphics/settings.js';
import { paper } from '../shared/paper.js';
import { reasonOf } from './edit.js';
import { createHandles } from './handles.js';
import { createPanel, make } from './panel.js';
import { REACH, STAGE, hungryTone, levelOf, stageFrom } from './stage.js';
import { createStore } from './store.js';
import { STRINGS } from './strings.js';
import { STYLE } from './style.js';
import { createTools } from './tools.js';

/** So many steps back. */
const STEPS = 100;
/** ms that a word about what was done stands there. */
const SAID = 5000;
/** A poke of the button: how deep, and how long, ms. */
const POKE = { deep: 0.9, ms: 130 };
/** What handles.js has to know of a picture (grip.js). */
const grips = ({ seat, where, held, hit, grab, round }) => ({ seat, where, held, hit, grab, round });
/** Folded out at first. */
const OPEN = ['who', 'flesh'];

const hexOf = (skin) => createSkin({ settings: { get: () => skin, set() {} }, events: { emit() {} } }).hex;
const queryOf = (win) => new URL(win.performance.getEntriesByType('navigation')[0]?.name ?? win.location.href).searchParams;
function asked() {
  try {
    return queryOf(window.parent);
  } catch {
    return queryOf(window);
  }
}
/** WebGL 2 with pictures of half floats. */
function canDraw() {
  const gl = document.createElement('canvas').getContext('webgl2');
  const isGood = gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(isGood);
}

export async function mount({ root, link, page, engine }) {
  const say = page.t(STRINGS);
  const query = asked();
  const store = createStore();
  const { all } = store;
  /** How he is looked at (stage.js). */
  let stage = stageFrom(all.stage, query);
  /** What of it was changed here: only that is kept, and nothing that the address asked for. */
  const touched = new Set();
  const { tones } = createSkin({ settings: { get: () => null, set() {} }, events: { emit() {} } });
  const lookOf = () => ({ tone: hungryTone(stage.tone ?? hexOf(page.get('skin')), stage.hunger), dirt: stage.dirt, wet: stage.wet, tangle: stage.tangle, tired: stage.tired, asleep: stage.asleep || stage.inside, wire: stage.wire });

  // ─── What he is, and what he was ───
  let from = all.from;
  let recipe = all.now;
  let base = all.base ?? recipe;
  const first = Object.hasOwn(SHAPES, query.get('first')) ? query.get('first') : null;
  if (first || !recipe) {
    from = `first:${first ?? 'slumps'}`;
    recipe = base = tidy(SHAPES[first ?? 'slumps']);
  }
  const [past, future] = [[], []];
  /** The last of which it is known that he can be so. */
  let proven = recipe;
  /** While a slider or he himself is held: { before, now: the last that could be, sure: the last of which no two parts share skin }. */
  let drag = null;
  let refused = null;
  let [note, noting] = [null, 0];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const nameOf = (one) => (one?.startsWith('first:') ? say(`editor.shape.${one.slice(6)}`) : one ?? '');
  function sayFor(words) {
    note = words;
    clearTimeout(noting);
    noting = setTimeout(() => ((note = null), panel.draw()), SAID);
  }
  function keep() {
    if (!store.keep({ now: recipe, base, from })) sayFor(say('editor.save.full'));
  }

  /** Something else is in the picture, and that is what counts. */
  function take(next) {
    recipe = next;
    showNow(recipe);
    keep();
    time();
    panel.draw();
  }
  function showNow(next, how = {}) {
    scene?.show(next, { inside: stage.inside, ...how });
    pixels?.show(next, how);
  }
  const pixelLook = () => ({ ...stage, tone: stage.tone ?? hexOf(page.get('skin')) });
  function lookNow() {
    scene?.look(lookOf());
    pixels?.look(pixelLook());
  }
  /** Another light, another condition, finer: he is the same. */
  function look(change, { isDragged = false } = {}) {
    const was = stage;
    stage = { ...stage, ...change };
    const isOther = (...keys) => keys.some((key) => was[key] !== stage[key]);
    for (const key of Object.keys(stage)) if (isOther(key)) touched.add(key);
    if (isOther('halves')) arrange();
    if (isOther('light')) [scene, pixels].forEach((each) => each?.light(stage.light));
    // The handles of a part would lie where the tool is to go.
    if (isOther('hand') && stage.hand) pick(null, { isOnHim: true });
    if (isOther('ground')) [scene, pixels].forEach((each) => each?.ground(stage.ground));
    if (isOther('hunger', 'dirt', 'tangle', 'tired', 'wet', 'asleep', 'inside', 'tone', 'wire')) lookNow();
    if (isOther('inside')) showNow(recipe);
    // What has to be made anew waits until the slider is let go.
    if (!isDragged) {
      store.keep({ stage: { ...all.stage, ...Object.fromEntries([...touched].map((key) => [key, stage[key]])) } });
      scene?.level(levelOf(stage));
      resize();
      time();
    }
    panel.draw();
    tools.draw();
    drawHands();
  }
  /** What the picture is made of, and how long one takes; looked at only while somebody can read it. */
  let drawn = { ms: null, triangles: 0, hairs: 0, size: [0, 0], pixels: null };
  async function time() {
    if (!panel.isTimed) return;
    await scene?.settled();
    if (isGone || !scene?.shown) return;
    const { hair } = scene.shown;
    drawn = { ms: scene.time(), triangles: scene.triangles, hairs: hair.count, size: scene.drawnSize, isReal: stage.halves !== 'pixels', pixels: pixels && stage.halves !== 'real' ? { triangles: pixels.triangles, size: pixels.drawnSize } : null };
    panel.draw();
  }
  function edit(change, { key = null, isDragged = false } = {}) {
    drag ??= { before: recipe, now: recipe, sure: recipe };
    const next = tidy(change(drag.before));
    const wrong = validate(next);
    refused = wrong.length ? { key, why: reasonOf(wrong[0]) } : null;
    if (!wrong.length) drag.now = next;
    if (isDragged) {
      drag.key = key;
      if (!wrong.length) showNow(next, { isDragged: true });
      // The rows stay as the hand has them; only what is said about them is new.
      return void panel.draw();
    }
    const { before, now, sure, bad } = drag;
    drag = null;
    if (bad?.recipe === now && refused === null) {
      refused = { key, why: bad.why };
      return settleOn(before, sure);
    }
    settleOn(before, now);
    proving = prove(before, now, sure, key);
    return undefined;
  }
  function settleOn(before, now) {
    if (!same(before, now)) {
      past.push(before);
      if (past.length > STEPS) past.shift();
      future.length = 0;
    }
    take(now);
  }
  let proving = null;
  /** His flesh cannot go through itself (src/body/flesh.js), only a lid or a lip can fold over the skin beside it: that is how he looks, and nothing that takes a stroke back. */
  const isWrong = (words) => reasonOf(words) !== 'skin';
  /** What only his shape can tell is known a moment later: then he goes back to the last that was good. */
  async function prove(before, now, sure, key) {
    if (!scene || same(before, now)) return;
    const all = await scene.prove(now);
    const wrong = all.filter(isWrong);
    if (isGone) return;
    if (!wrong.length) {
      proven = now;
      // A fold is said, and is his.
      if (all.length && recipe === now && !drag) (refused = { key, why: reasonOf(all[0]) }), panel.draw();
      return;
    }
    // What was wrong is no step to go back to, either.
    for (const list of [past, future]) for (let i = list.length; i--;) if (list[i] === now) list.splice(i, 1);
    if (recipe !== now) return;
    const good = same(sure, now) || same(sure, before) || (await scene.prove(sure)).some(isWrong) ? proven : sure;
    if (isGone || recipe !== now) return;
    refused = { key, why: reasonOf(wrong[0]) };
    if (same(past.at(-1), good)) past.pop();
    if (!drag) return void take(good);
    // The next slider is held already: it goes on from there.
    recipe = drag.before = drag.sure = good;
  }
  function step(to, back) {
    if (!to.length) return;
    back.push(recipe);
    refused = null;
    take(to.pop());
  }
  const undo = () => step(past, future);
  const redo = () => step(future, past);
  function start(name, its) {
    refused = null;
    from = name;
    proven = base = tidy(its);
    settleOn(recipe, base);
  }
  const names = {
    save(name) {
      if (!name) return false;
      from = name;
      base = recipe;
      const isKept = store.keep({ saved: [...all.saved.filter((one) => one.name !== name), { name, recipe }] });
      keep();
      sayFor(say(isKept ? 'editor.save.done' : 'editor.save.full', { name }));
      panel.draw();
      return true;
    },
    rename(old, name) {
      if (!name || (name !== old && all.saved.some((one) => one.name === name))) return false;
      if (from === old) from = name;
      store.keep({ saved: all.saved.map((one) => (one.name === old ? { ...one, name } : one)), from });
      return true;
    },
    remove(name) {
      if (from === name) from = null;
      store.keep({ saved: all.saved.filter((one) => one.name !== name), from });
      panel.draw();
    },
  };

  /** Whether the one that is seen is the one of the game. */
  const isUsed = () => Boolean(link.state.body) && same(link.state.body.recipe, recipe);
  const game = {
    /** He is this one in the game from now on, in every view that can draw him (docs/BODY.md part 6). */
    async use() {
      await proving;
      const its = recipe;
      const wrong = same(its, proven) || !scene ? [] : (await scene.prove(its)).filter(isWrong);
      if (isGone || recipe !== its) return;
      const name = all.saved.find((one) => same(one.recipe, its))?.name ?? null;
      if (!wrong.length) await link.control('body', { recipe: its, name });
      sayFor(say(same(link.state.body?.recipe, its) ? 'editor.use.done' : 'editor.use.not'));
      panel.draw();
    },
    async back() {
      await link.control('body', 'back');
      sayFor(say(link.state.body ? 'editor.use.back.done' : 'editor.use.back.none'));
      panel.draw();
    },
  };

  // ─── Which part is chosen: in the panel, or on him ───
  let picked = null;
  /** The stroke that is chosen in the panel, by its place in the list. */
  let stroke = null;
  /** isOnHim: a hand did it on the picture; from the panel the view goes round to where it is. */
  function pick(id, { isOnHim = false } = {}) {
    if (isOnHim) panel.stroke = stroke = null;
    if (id === picked) return;
    picked = id;
    if (isOnHim) panel.choose(id);
    const part = !isOnHim && id && scene?.body?.part(id);
    if (part && !scene.seat(id)?.isBefore) {
      const [az, el] = placeOf(part.out);
      const { turn, rise } = scene.camera.goal;
      scene.camera.turn(((((az - turn + 180) % 360) + 360) % 360) - 180, el - rise);
    }
    drawHands();
  }

  // ─── The page ───
  const picture = make('div', { class: 'picture', 'data-ui': 'editor-picture', role: 'img' });
  /** The other half: the same one in the pixel 3D (pixels.js). */
  const beside = make('div', { class: 'picture', 'data-ui': 'editor-pixels', role: 'img' }, [make('p')]);
  const halves = make('div', { class: 'halves' }, [picture, beside]);
  const text = make('p');
  const again = make('button', { type: 'button', 'data-ui': 'editor-again', hidden: true, on: { click: () => begin() } });
  const words = make('div', { class: 'words', role: 'status' }, [text, again]);
  const menu = page.menu();
  const panel = createPanel({
    say, edit, start, names, game, look, tones, choosing: (id) => pick(id), marking: (i) => ((stroke = i), drawHands()), poke, undo, redo,
    reset: () => ((refused = null), settleOn(recipe, base)),
    open: all.open ?? OPEN,
    folded: (keys) => (store.keep({ open: keys }), time()),
    now: () => ({ stage, stageBase: STAGE, drawn, body: link.state.body, isUsed: isUsed(), recipe: drag?.now ?? recipe, base, from, saved: all.saved, refused, note, held: drag?.key ?? null, turn: scene?.camera.goal.turn ?? 0, canUndo: past.length > 0, canRedo: future.length > 0, isChanged: !same(recipe, base), name: nameOf(from) }),
  });
  const tools = createTools({ say, now: () => stage, look: (change) => look(change), limits: REACH });
  const box = make('main', { class: 'editor', 'data-fast': page.fast }, [halves, words, tools.element, tools.above, panel.element, make('div', { class: 'menu' }, [menu])]);
  root.append(make('style', { text: STYLE }), box);

  let message = 'editor.wait';
  function tell(key) {
    message = key;
    text.textContent = key ? say(key) : '';
    again.textContent = say('editor.again');
    again.hidden = key !== 'editor.lost';
    for (const half of [picture, beside]) half.setAttribute('aria-label', say('editor.picture', { parts: [...new Set(recipe.parts.map(({ kind }) => say(`editor.kind.${kind}`)))].join(', ') }));
  }

  // ─── The picture ───
  let [scene, pixels, isGone] = [null, null, false];
  /** What a hand does on each of the pictures that are there (handles.js). */
  const hands = [];
  const touches = [];
  const drawHands = () => hands.forEach((each) => each.draw());
  /** ms from a change to its picture, for the checks and the report. */
  const took = [];
  function shown({ isDragged, ms }) {
    took.push(Math.round(ms));
    if (took.length > 100) took.shift();
    if (message === 'editor.wait') tell(null);
    if (stage.halves !== 'real') beginPixels();
    if (!isDragged || !drag || stage.inside) return;
    const { recipe: its } = scene.shown.want;
    if (!scene.isNear) return void (drag.sure = its);
    drag.bad = { recipe: its, why: 'near' };
    if (drag.now !== its) return;
    refused = { key: drag.key, why: 'near' };
    panel.draw();
  }
  async function start_() {
    tell('editor.wait');
    if (!canDraw()) return tell('editor.none');
    engine();
    const [{ createScene }, touch] = await Promise.all([import('./scene.js'), import('../real/touch.js'), engineReady()]);
    ({ createTouch } = touch);
    if (isGone) return undefined;
    scene = createScene({
      box: picture, level: levelOf(stage), light: stage.light, ground: stage.ground, vision: page.get('vision'), fast: page.fast, isUsed: () => page.audible,
      look: { ...lookOf(), tattoos: [] },
      on: {
        shown,
        drawn: () => hands[0]?.draw(),
        lost(error) {
          console.warn(`view editor: ${error.stack ?? error}`);
          end();
          tell('editor.lost');
        },
      },
    });
    takeHold(picture, scene, () => (scene?.shown && stage.halves !== 'pixels' ? scene : null));
    scene.rest(stage.halves === 'pixels');
    resize();
    showNow(recipe);
    time();
    return undefined;
  }
  let starting = null;
  const begin = () => (starting = start_());
  /** What a press on one of the pictures does, both of him do. */
  const both = {
    press(spot, deep) {
      return [scene, pixels].map((each) => each?.press(spot, deep) ?? null);
    },
    move: (ids, spot) => [scene, pixels].forEach((each, i) => ids[i] !== null && each?.move(ids[i], spot)),
    release: (ids) => [scene, pixels].forEach((each, i) => ids[i] !== null && each?.release(ids[i])),
    pointer() {},
    home: () => scene?.home(),
  };
  let createTouch = null;
  /** Hands on one of the pictures. half(): him in it, once he can be taken. */
  function takeHold(element, him, half) {
    hands.push(createHandles({
      box: element, wider: tools.wider, pick: (id) => pick(id, { isOnHim: true }), edit,
      half: () => half() && { ...grips(him), hold: scene.hold, body: him.body },
      now: () => {
        const its = drag?.now ?? recipe;
        return { recipe: its, picked, hand: stage.hand, reach: stage.reach, stroke: its.flesh.strokes[stroke] ?? null };
      },
      name: ({ kind }) => say(`editor.kind.${kind}`), word: (key) => say(`editor.hand.${key}`),
    }));
    touches.push(createTouch({ element, scene: { ...both, camera: scene.camera, hit: him.hit }, back: both.home }));
  }
  /** A finger pokes him where he is nearest. */
  function poke() {
    const him = stage.halves === 'pixels' ? pixels : scene;
    const spot = [0.5, 0.6, 0.4, 0.7, 0.8].map((y) => him?.hit(0.5, y)).find(Boolean);
    if (!spot) return;
    const ids = both.press(spot, POKE.deep);
    setTimeout(() => both.release(ids), POKE.ms);
  }
  let making = null;
  /** The pixel half comes once the other one is there, the first time that it is wanted. */
  function beginPixels() {
    making ??= (async () => {
      const [text] = beside.children;
      text.textContent = say('editor.wait');
      try {
        const { createPixels } = await import('./pixels.js');
        if (isGone || !scene) return;
        const made = await createPixels({ box: beside, page, at: scene.at, recipe, look: pixelLook(), light: stage.light, ground: stage.ground, on: { drawn: () => {
          hands[1]?.draw();
          // Before this one is drawn the other one follows too: the card is asked for both shapes while it has nothing to draw.
          scene?.follow();
        } } });
        if (isGone || !scene) return void made.dispose();
        pixels = made;
        text.textContent = '';
        // What was changed meanwhile.
        pixels.show(drag?.now ?? recipe);
        pixels.look(pixelLook());
        pixels.light(stage.light);
        pixels.ground(stage.ground);
        pixels.rest(stage.halves === 'real');
        takeHold(beside, pixels, () => (pixels?.body && stage.halves !== 'real' ? pixels : null));
        time();
      } catch (error) {
        console.warn(`view editor: ${error.stack ?? error}`);
        text.textContent = say('editor.pixels.none');
      }
    })();
  }
  /** One picture, or both beside each other. */
  function arrange() {
    box.dataset.halves = stage.halves;
    picture.hidden = stage.halves === 'pixels';
    beside.hidden = stage.halves === 'real';
    scene?.rest(picture.hidden);
    pixels?.rest(beside.hidden);
    if (scene?.shown && !beside.hidden) beginPixels();
    resize();
  }
  function end() {
    for (const each of hands.splice(0)) each.off();
    for (const each of touches.splice(0)) each();
    const old = [scene, pixels];
    scene = pixels = making = null;
    old.forEach((each) => each?.dispose());
  }
  function resize() {
    const [w, h] = [picture.clientWidth, picture.clientHeight];
    if (w && h) scene?.size(w, h, ratioOf(stage.graphics.ppi, w, h, devicePixelRatio || 1, page.touch));
  }

  // ─── Keys ───
  const HELD = { ArrowLeft: ['turn', -1], ArrowRight: ['turn', 1], ArrowUp: ['rise', 1], ArrowDown: ['rise', -1], Equal: ['near', -1], Minus: ['near', 1] };
  const lies = new Map();
  function onKeyDown(event) {
    const isTyping = event.target.closest?.('input[type="text"], input[type="number"]');
    if (event.defaultPrevented) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && ['z', 'y'].includes(event.key.toLowerCase()) && !isTyping) {
      event.preventDefault();
      if (event.shiftKey || event.key.toLowerCase() === 'y') redo();
      else undo();
      return;
    }
    if (isTyping || event.target.closest?.('select, input')) return;
    if (page.key(event)) return void event.preventDefault();
    if (event.ctrlKey || event.metaKey || event.altKey || !scene) return;
    if (event.code === 'Digit0') return void scene.home();
    if (event.code === 'Delete' || event.code === 'Backspace') return void (event.preventDefault(), hands[0]?.remove());
    if (event.code === 'Escape' && picked) return void pick(null, { isOnHim: true });
    if (!HELD[event.code]) return;
    event.preventDefault();
    if (event.repeat) return;
    const [what, to] = HELD[event.code];
    lies.set(event.code, what);
    if (what === 'near') scene.camera.near(to < 0 ? 0.88 : 1 / 0.88);
    else scene.camera.turn(what === 'turn' ? to * 6 : 0, what === 'rise' ? to * 4 : 0);
    if (!page.fast) scene.camera.hold(what, to);
  }
  function onKeyUp({ code }) {
    const what = lies.get(code);
    lies.delete(code);
    if (what && ![...lies.values()].includes(what)) scene?.camera.hold(what, 0);
  }
  const letGo = () => [...lies.keys()].forEach((code) => onKeyUp({ code }));
  const watch = new ResizeObserver(resize);
  watch.observe(picture);
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', letGo);
  const offs = [
    paper(box, page),
    link.on(() => panel.draw()),
    page.on(({ key, value }) => {
      if (key === 'skin') lookNow();
      if (key === 'vision') [scene, pixels].forEach((each) => each?.vision(value));
      if (key === 'lang') tell(message), panel.draw(), tools.draw();
    }),
    () => ['keydown', 'keyup', 'blur'].forEach((type, i) => removeEventListener(type, [onKeyDown, onKeyUp, letGo][i])),
    () => watch.disconnect(),
    () => clearTimeout(noting),
    () => menu.remove(),
  ];
  arrange();
  panel.draw();
  tools.draw();
  begin();
  await link.ready;

  return {
    unmount() {
      isGone = true;
      offs.forEach((each) => each());
      end();
      root.replaceChildren();
    },
    plan: () => null,
    async settled() {
      await starting;
      await scene?.settled();
      await proving;
      await scene?.settled();
      await making;
      pixels?.game.time.advance(0.1);
    },
    shown: () => [],
    /** For the checks: what is edited, what is in the picture, and how long it took. */
    get now() {
      return { stage, drawn, recipe: drag?.now ?? recipe, picked, from, took, refused, triangles: scene?.triangles ?? 0, hairs: scene?.shown?.hair.count ?? 0 };
    },
    get scene() { return scene; },
    get pixels() { return pixels; },
    edit,
  };
}
