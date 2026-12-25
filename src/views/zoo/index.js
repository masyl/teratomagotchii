/**
 * The zoo (docs/VIEWS.md part 16, zoo): a series of small stages, each with Gotchii and only the objects that belong together, to play with and to try their combinations. It is the pixel 3D
 * itself (src/main.js) on a bare stage, with a game of its own in memory: nothing done here touches the saved one.
 *   view=zoo&stage=wash&stagelight=dark&zoobody=slumps&zooreal=1
 */
import { start } from '../../main.js';
import { SHAPES } from '../../body/first/index.js';
import { createSkin } from '../../core/skin.js';
import { is, value } from '../../game/read.js';
import { engineReady, onEngineTrouble } from '../../render/engine.js';
import { STRINGS as GAME } from '../../i18n/strings.js';
import { TATTOOS } from '../../tattoos/strings.js';
import { NUMBERS } from '../three/desk.js';
import { nameOf } from '../three/names.js';
import { PROPS } from '../three/props.js';
import { createOwnGame } from '../shared/ownGame.js';
import { paper } from '../shared/paper.js';
import { LIGHTS } from '../museum/stage.js';
import { createGround } from './ground.js';
import { createPanel } from './panel.js';
import { STAGES } from './stages.js';
import { STRINGS } from './strings.js';
import { STYLE } from './style.js';
import { TRIES, hasOf, triesWith } from './tries.js';

/** All that a hand takes in the text is here for the game in memory, whatever stands on the stage. */
const HERE = PROPS.map((id) => `${nameOf(id)} is on the Desk.`).join(' ');
/** The light is the game's own too: the flashlight, the sun and the hands go by it. */
const HOURS = { day: [12, 0], lamp: [23, 0], dark: [23, 0] };
/** On the table the desk lamp, at a place of the room the bulb. */
const lampSaid = (light, place) => `Lamp is ${light === 'lamp' && !place ? 'On' : 'Off'}. Bulb is ${light === 'lamp' && place ? 'On' : 'Off'}. Nightstand Lamp is Off. Radio is Off.`;
const WEATHERS = { fair: ['birds'], rain: ['rain'], storm: ['storm'] };
/** Whom he can be: the model that the pixel 3D has always had, then the shared one in each of its shapes, and that of the saved game when somebody made him one. */
const OLD = 'own';
const MINE = 'mine';
/** The folder of tattoos is no thing of its own: its papers are. */
const FOLDER = 'tattoo';

export async function mount({ root, link: saved, page, settings, updater, updates }) {
  const words = { en: { ...GAME.en, ...TATTOOS.en, ...STRINGS.en }, fr: { ...GAME.fr, ...TATTOOS.fr, ...STRINGS.fr } };
  const say = page.t(words);
  const address = new URLSearchParams(location.search);
  const ground = createGround();

  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.className = 'of-zoo';
  const style = document.createElement('style');
  style.textContent = STYLE;
  root.append(style, canvas, hud);

  let isLeft = false;
  const offTrouble = onEngineTrouble(() => ((isLeft = true), page.shared.again()));
  // His shape and his model are chosen once for a page: another one begins it anew.
  const bodies = [OLD, ...Object.keys(SHAPES), ...(saved?.state.body ? [MINE] : [])];
  const body = bodies.includes(address.get('zoobody')) ? address.get('zoobody') : OLD;
  const recipe = body === MINE ? saved.state.body.recipe : SHAPES[body] ?? null;
  const own = createOwnGame({ settings, page, by: 'zoo', said: `${HERE} ${lampSaid('day')}`, ways: { near: settings.get('near'), body: recipe ? 'shared' : 'own', first: null } });
  if (recipe) own.link.control('body', { recipe, name: null });
  let stage = STAGES.find(({ id }) => id === address.get('stage')) ?? STAGES[0];
  if (address.has('stage') && stage.id !== address.get('stage')) console.warn(`[ttg] zoo: no stage "${address.get('stage')}"`);
  ground.set(stage);
  /** What can be tried now, and what of it has happened since the stage began. */
  let tries = [];
  const done = new Set();
  /** Those that were not so once since then: what only fades from the stage before (light in his skin) is nothing that was tried here. */
  const was = new Set();
  /** The stage is being laid: nothing of that was tried. */
  let isLaying = true;
  let isFull = false;
  let isDrawn = false;
  const redraw = () => void (isDrawn = false);
  const happened = (id) => done.has(id) || (done.add(id), redraw());

  const game = await start({ canvas, page, updater, updates, ...own, stage: { def: ground.def, packages: {}, update: heed } }).catch((error) => {
    if (isLeft) return new Promise(() => {});
    throw error;
  });
  const { link, objects, controls } = game;
  const set = (text) => link.control('set', text).then(({ ok, why }) => ok || console.warn(`[ttg] zoo: \`${text}\`: ${why}`));

  // ─── What happens ───
  for (const name of new Set(TRIES.flatMap(({ on }) => (on ? [on[0]] : [])))) {
    game.events.on(name, (event) => {
      if (isLaying) return;
      for (const { id, on } of tries) if (on?.[0] === name && !done.has(id) && on[1](event, game)) happened(id);
    });
  }
  function heed(dt) {
    if (isLaying || !(dt > 0)) return;
    for (const { id, is: isSo } of tries) {
      if (!isSo || done.has(id)) continue;
      if (!isSo(game)) was.add(id);
      else if (was.has(id)) happened(id);
    }
    const now = [...objects.list.map(({ id }) => id), objects.hairTools.current, objects.tattooTools.current, link.state.facts.length, game.gotchii.flipped].join();
    if (now !== seen) (seen = now), listTries(), redraw();
  }
  let seen = '';
  const tools = () => stage.tools ?? [];
  const listTries = () => void (tries = triesWith(hasOf(stage, objects.list.map(({ id }) => id))));

  // ─── The stages ───
  let light = LIGHTS.includes(address.get('stagelight')) ? address.get('stagelight') : stage.light;
  function shine(to) {
    light = to;
    ground.light = to;
    set(lampSaid(to, stage.place));
    game.clock.setTime(...((to === 'day' && stage.hour) || HOURS[to]));
    redraw();
  }
  /** What is outside goes with the sounds, as in the room; null: neither. */
  let weather = null;
  function blow(to) {
    weather = to;
    for (const id of Object.values(WEATHERS).flat()) game.sound.set(id, WEATHERS[to]?.includes(id) ?? false);
    redraw();
  }
  /** What is not of the stage goes. */
  function clear() {
    for (const it of [...objects.list]) {
      if (it.def.made) objects.discard(it.id);
      else if (!(it.id in stage.things)) objects.takeAway(it);
    }
  }
  /** All of it as at the start, at once: he, the things, the light. */
  function begin() {
    isLaying = true;
    isFull = false;
    game.say.flush();
    controls.drop('all', { force: true });
    objects.hairTools.putAway();
    objects.tattooTools.putAway();
    game.say.flush(); // the game too has nothing in a hand now, or it would give it back
    if (ground.set(stage)) game.scenes.cutTo('desk', { fade: 0 });
    clear();
    link.control('reset', 'gotchii');
    link.control('reset', 'scene');
    clear();
    for (const [key, data] of Object.entries(stage.give ?? {})) own.store.give(key, data);
    blow(stage.place === 'window' ? 'fair' : null);
    // The reset turns him back, which takes a moment; a stage begins at once.
    game.gotchii.lie(Boolean(stage.inside));
    const his = `Gotchii is ${stage.inside ? '' : 'not '}Inside Out, has Hunger 0, has Dirt 0, has Tangle 0, has Fatigue 0, has Wetness ${stage.wet ?? 0}. ${stage.say ?? ''}`;
    set(`${HERE} ${his}`);
    shine(light);
    game.time.advance(0.05);
    // What still played or shone in that frame did something to him: he is as the row says, at once.
    set(his);
    game.gotchii.setCare(Object.fromEntries(Object.entries(NUMBERS).map(([what, key]) => [key, value(link.state, 'Gotchii', what)])));
    done.clear();
    was.clear();
    listTries();
    if (isReal && real?.place !== (stage.place ?? null)) realism(true, { isAnew: true });
    keep();
    isLaying = false;
    redraw();
  }
  function go(id) {
    stage = STAGES.find((each) => each.id === id) ?? stage;
    light = stage.light;
    begin();
  }
  const step = (by) => go(STAGES[(STAGES.indexOf(stage) + by + STAGES.length) % STAGES.length].id);
  /** The address says which stage: a reload begins it. The words stay in the address in the next view, so none of them may be one of another view. */
  function keep() {
    const url = new URL(location.href);
    url.searchParams.set('stage', stage.id);
    if (light === stage.light) url.searchParams.delete('stagelight');
    else url.searchParams.set('stagelight', light);
    for (const [word, to] of [['zooreal', isReal ? '1' : null], ['zoobody', body === OLD ? null : body]]) {
      if (to) url.searchParams.set(word, to);
      else url.searchParams.delete(word);
    }
    history.replaceState(history.state, '', url);
  }
  function become(to) {
    if (to === body) return;
    const url = new URL(location.href);
    url.searchParams.set('zoobody', to);
    history.replaceState(history.state, '', url);
    location.reload();
  }

  // ─── 3D realism ───
  const drawPixels = game.pipeline.render.bind(game.pipeline);
  /** real: what shows it (real/index.js), once it is there; trouble: the key of what went wrong. */
  let [isReal, real, trouble, coming, asked] = [false, null, null, null, 0];
  const hexOf = (skin) => createSkin({ settings: { get: () => skin, set() {} }, events: { emit() {} } }).hex;
  /** That of the pixel 3D has the round one's shape. */
  const facts = () => ({ place: stage.place ?? null, light, weather, tone: hexOf(page.get('skin')), shape: body === MINE ? null : body === OLD ? 'round' : body, recipe });
  function close() {
    asked++;
    game.pipeline.render = drawPixels;
    real?.dispose();
    real = null;
  }
  function fail(error) {
    console.warn(`view zoo: ${error.stack ?? error}`);
    close();
    trouble = 'zoo.real.lost';
    redraw();
  }
  function drawReal() {
    try {
      real.frame();
    } catch (error) {
      fail(error);
    }
  }
  /** The other rendering of the same stage. It takes a moment the first time, and at another place; the pixels stay until it is there. */
  function realism(to, { isAnew = false } = {}) {
    if (to === isReal && !isAnew) return coming;
    isReal = to;
    trouble = null;
    keep();
    redraw();
    if (isAnew || (real && real.place !== (stage.place ?? null))) close();
    real?.show(to);
    game.pipeline.render = to && real ? drawReal : drawPixels;
    if (!to || real) return coming;
    const mine = ++asked;
    return (coming = Promise.all([import('./real/index.js'), engineReady()])
      .then(([{ createRealStage }]) => (mine === asked ? createRealStage({ game, after: canvas, page, query: address, now: facts, say }) : null))
      .then((made) => {
        if (isLeft || mine !== asked) return void made?.dispose();
        real = made;
        real.show(isReal);
        if (isReal) game.pipeline.render = drawReal;
        redraw();
      })
      .catch((error) => isLeft || mine !== asked || fail(error)));
  }

  // ─── More, or less, on it ───
  const nameIt = ({ nameKey }) => say(nameKey);
  /** What can come: all but what is a piece of another thing, or made by one. */
  const canCome = objects.all.filter(({ def }) => !def.of && !def.made);
  function add(id) {
    const it = canCome.find((each) => each.id === id);
    if (!it || objects.list.includes(it)) return;
    const { x, z } = { x: 14, z: 10, ...it.def.desk };
    const spot = game.placement.find(it, { x, z, yaw: 0 });
    isFull = !spot;
    if (spot) objects.put(it, spot);
    redraw();
  }
  function away(id) {
    const it = objects.get(id);
    if (it?.def.made) objects.discard(id);
    else if (it) objects.takeAway(it);
    isFull = false;
    redraw();
  }
  function tool(id) {
    if (id === FOLDER) return void game.tattooing.open();
    if (objects.hairTools.current === id) objects.hairTools.putAway();
    else objects.hairTools.take(id);
    redraw();
  }

  const panel = createPanel({
    say, lang: () => page.get('lang'), menu: page.menu(), stages: STAGES, bodies, isRoomy: innerWidth > 720 && innerHeight > 480,
    now: () => ({
      stage, light, weather, tries, done, isFull, body, real: isReal, wait: !isReal || real ? null : say(trouble ?? 'zoo.real.wait'),
      wet: (value(link.state, 'Gotchii', 'Wetness') ?? 0) > 0.04, inside: is(link.state, 'Gotchii is Inside Out'),
      things: objects.list.filter(({ def }) => !def.of).map((it) => ({ id: it.id, name: nameIt(it) })),
      others: canCome.filter((it) => !objects.list.includes(it)).map((it) => ({ id: it.id, name: nameIt(it) })).sort((a, b) => a.name.localeCompare(b.name)),
      tools: tools().map((id) => ({ id, name: id === FOLDER ? game.tattooing.label : nameIt(objects.hairTools.all[id]), isHeld: objects.hairTools.current === id })),
    }),
    go, step, again: begin, add, away, tool,
    light: (to) => (shine(to), keep()), blow, weathers: Object.keys(WEATHERS),
    wet: (to) => (game.say.flush(), set(`Gotchii has Wetness ${to ? 1 : 0}.`), redraw()),
    inside: (to) => (game.say.flush(), set(`Gotchii is ${to ? '' : 'not '}Inside Out.`), redraw()),
    real: realism, become,
    moved: (y) => [root, hud].forEach((node) => node.style.setProperty('--under', `${y}px`)),
  });
  const offPaper = paper(panel.element, page);
  root.append(panel.element);
  begin();
  if (address.get('zooreal') === '1') realism(true);

  // ─── Keys ───
  const KEYS = { PageUp: () => step(-1), PageDown: () => step(1), KeyR: begin };
  /** The keys of the room that have nothing to do here: its places. */
  const NOT_HERE = ['KeyG'];
  function onKey(event) {
    if (event.target.closest?.('input, select, textarea, [popover]') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (NOT_HERE.includes(event.code)) return void event.stopImmediatePropagation();
    if (event.code === 'KeyO') return void (page.key(event) && event.preventDefault());
    if (!KEYS[event.code] || event.repeat) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    KEYS[event.code]();
  }
  addEventListener('keydown', onKey, true);

  // ─── The page ───
  const put = { lang: (to) => (game.i18n.setLang(to), redraw()), vision: (to) => (game.vision.set(to), real?.vision(to)), volume: (to) => game.sound.setVolume(to), radiovolume: (to) => game.sound.radio.setVolume(to), skin: (to) => game.skin.set(to) };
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
    /** For the checks (scripts/check-zoo.mjs). */
    game, own, stages: STAGES, go, begin, add, away, done, body, realism,
    get real() {
      return real;
    },
    get stage() {
      return stage;
    },
    get tries() {
      return tries;
    },
    draw: () => panel.draw(),
    async settled() {
      game.time.advance(0.2);
      panel.draw();
    },
    shown: () => [],
    plan: () => null,
    unmount() {
      isLeft = true;
      removeEventListener('resize', onSize);
      close();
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
      root.style.removeProperty('--under');
    },
  };
}
