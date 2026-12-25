import { SHAPES } from '../../body/first/index.js';
import { REST, applyPose, createBody, createMotion } from '../../body/index.js';
import { engineFailed, engineName, engineReady, onEngineTrouble } from '../../render/engine.js';
import { VISION_MODES } from '../../vision/modes.js';
import { cardOf } from '../../body/card.js';
import { fitsWeb } from '../../body/web.js';
import { createCamera } from './camera.js';
import { LEVELS, webOf } from './common.js';
import { MAKERS } from './him.js';
import { bodyWith, withHair } from './hair/his.js';
import { createIdle } from './idle.js';
import { createPace } from './pace.js';
import { createPlaced } from './placed.js';
import { partsWord } from './same.js';
import { createStage } from './stage.js';
import { weave as weaveHere } from './weave.js';
import { WORLD_LEVELS, openHouse, placeOf } from './world/index.js';

/**
 * The picture of the view `real` and what lives in it: which of the three he is, his light, his breath, the camera, and how much of it the machine can draw
 * (docs/BODY.md part 7). Everything of three.js comes in through here, and nothing of the page or the game does.
 */

/** ms between two pictures while another view has the hands of the player. */
const ASIDE = 125;
/** s in which a light goes out, and another one comes on. */
const DIM = 0.28;
/** Places that stay as they are beside the one that is shown, so that he is back there at once: the ones that he was at last. */
const KEPT = { full: 2, middle: 3, light: 1 };
/** A level by its name, as those of graphics/settings.js `specOf` are given whole. */
const specOf = (one) => (typeof one === 'string' ? { key: one, name: one, level: LEVELS[one], own: WORLD_LEVELS[one], kept: KEPT[one] } : one);
/** What WebGL says when a picture could not be drawn into, or there was no room for it. */
const WRONG = { 0x0505: 'no memory left on the graphics card', 0x0506: 'this graphics card cannot draw into such a picture' };
/** Where the room was too much: so many times thirty pictures in time on the simple desk, half a minute, before it is tried again with the simplest level; four times as many after each time. */
const AGAIN = 60;
/** Pictures that are drawn at a place with nothing else to do, so that it is known how the machine fares; then the light is made finer. */
const CALM = 80;
/** With that work beside them so many pictures were late: it rests for as long, and what the machine can draw is found out first. */
const [MANY, LATE, PAUSE] = [30, 20, 80];
/** So many ways that his hair was are kept, made. */
const CUTS = 6;
/** ms in which a new picture comes up over the old one (style.js: real-in). */
const FADES = 600;
/** How much of Toma's own way of seeing there is in here: all of it would take the blood out of the skin that this view is for. The other modes are as everywhere. */
const TOMA = 0.4;
function seenIn(mode) {
  const { matrix, saturation } = VISION_MODES[mode] ?? VISION_MODES.toma;
  if (mode !== 'toma') return { matrix, saturation };
  return { matrix: matrix.map((row, r) => row.map((v, c) => (r === c ? 1 : 0) * (1 - TOMA) + v * TOMA)), saturation: 1 + (saturation - 1) * TOMA };
}

/**
 * first: which of the shapes he is, or the name of another one with its `recipe`.
 * box: takes the canvas. hair: `state.hair` (hair/his.js). look: { tone, dirt, wet, tangle, tired, asleep }. levels: names of LEVELS, or specs of graphics/settings.js, that may be used, the best first; isFixed: only the first, unless it fails. isOne: never two graphics contexts at a time: a phone or a tablet. fast: nothing moves by itself.
 * isUsed(): whether this is the view that is played in now.
 * place: the realistic place that he is at, or null: alone on the simple desk, in the light of that name. facts: of the room (facts.js). on: { going(), bare(), room(), first(), still(), level(name), trouble(words), poor(), lost() }; still: the camera has stopped; first: a new one
 * was drawn for the first time; trouble: something failed, and it is tried more simply.
 */
export function createScene({ box, first, recipe: given_ = null, inside, hair = null, place, facts, light, look, levels: given, vision, fast, isFixed, isOne = false, isUsed, on }) {
  const at = { turn: 0, rise: 12, away: 1, spot: null };
  let specs = new Map();
  let levels = [];
  const setLevels = (list) => {
    specs = new Map([...specs, ...list.map(specOf).map((one) => [one.key, one])]);
    levels = list.map((one) => one.key ?? one);
  };
  setLevels(given);
  let pace = createPace(levels);
  const motion = createMotion();
  const wanted = { first, inside, light, place, hair };
  /** That of the game (`state.body`), one at a time, beside the shapes. */
  let mine = given_ && { name: first, recipe: given_ };
  const recipeOf = (name) => SHAPES[name] ?? mine.recipe;
  /** His hair as the game has it, on whichever he is. */
  const haired = (name) => withHair(recipeOf(name), wanted.hair, { isMine: !SHAPES[name] });
  /** A place was too much for this machine, or could not be made: from then on he is on the simple desk. */
  let isBare = false;
  let again = AGAIN;
  const placeNow = () => (isBare ? null : wanted.place);
  /** What of the room has to be worked out before a picture that stands still is right. */
  let settling = Promise.resolve();
  const settle = () => {
    if (!fast || !stage?.settle) return;
    const mine = stage;
    settling = settling.then(() => mine === stage && mine.settle()).then(() => void (isDirty = true));
  };
  let now = null;
  let stage = null;
  let canvas = null;
  let body = null;
  let idle = createIdle(1);
  let numbers = null;
  let shining = { name: light, dim: 0 };
  let pointer = null;
  let isGone = false;
  let isDirty = true;
  let isStill = true;
  let making = null;
  /** It was made anew and not drawn yet. */
  let isNew = false;
  /** Where it was, doing what: for the words when it fails. */
  let doing = 'start';
  /** By which engine. */
  let by = null;
  /** How often it failed, and was tried more simply. */
  let falls = 0;
  const camera = createCamera({ at, ground: (from, way) => body?.hit(from, way) ?? null });
  // Nothing goes on by itself for who does not want that.
  if (fast) camera.let = () => {};

  // ─── Made beside the page ───
  let asked = 0;
  const weavers = new Map();
  const woven = new Map();
  /** what: 'mesh' or 'hair': each has a worker of its own. */
  async function weave(what, message) {
    const hand = what === 'rest' ? 'mesh' : what;
    if (!weavers.has(what)) {
      const waits = new Map();
      const worker = new Worker(new URL('./weaver.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        const { good, bad } = waits.get(data.id);
        waits.delete(data.id);
        if (data.error) bad(new Error(data.error));
        else good(data.made);
      };
      worker.onerror = (event) => {
        for (const { bad } of waits.values()) bad(new Error(event.message || 'the worker of the view real did not start'));
        waits.clear();
      };
      weavers.set(what, { worker, waits });
    }
    const { worker, waits } = weavers.get(what);
    const id = ++asked;
    return new Promise((good, bad) => {
      waits.set(id, { good, bad });
      worker.postMessage({ id, what, ...message });
    });
  }
  /** Without a worker the page does it itself, and stands still for a moment. */
  const either = (what, message) => weave(what, message).catch((error) => {
    console.warn(`view real: ${error.message}; it is made in the page`);
    return weaveHere({ what, ...message });
  });
  function ask(what, key, message) {
    const all = `${what} ${key}`;
    if (woven.has(all)) return woven.get(all);
    const answer = either(what, message);
    woven.set(all, answer);
    answer.catch(() => woven.delete(all));
    return answer;
  }
  const bodies = new Map();
  /** Of the ways that his hair was, only the newest are kept: a razor makes many. */
  const cuts = [];
  function forget(cut) {
    if (!cut || cuts.at(-1) === cut) return;
    if (cuts.includes(cut)) cuts.splice(cuts.indexOf(cut), 1);
    cuts.push(cut);
    while (cuts.length > CUTS) {
      const old = cuts.shift();
      for (const made of [woven, bodies]) for (const key of made.keys()) if (key.endsWith(old)) made.delete(key);
    }
  }
  /** cut: what his hair is, as withHair() told it. */
  function partsOf(name, isInside, levelName, cut = '') {
    const { level } = specs.get(levelName);
    const [web, { segments, hairs }] = [webOf(level), level];
    const recipe = cut ? haired(name).recipe : recipeOf(name);
    const message = { recipe, inside: isInside, web, nodes: segments + 1, hairs };
    const about = `${name} ${isInside} ${Object.values(web)} ${segments} ${hairs}`;
    forget(cut);
    // The skin does not know of his hair.
    return {
      woven: Promise.all([ask('mesh', about, { ...message, recipe: recipeOf(name) }), ask('hair', `${about} ${cut}`, message)]).then(([mesh, hair]) => ({ mesh, hair })),
      body: () => {
        const key = `${name} ${isInside} ${cut}`;
        if (!bodies.has(key)) {
          const made = cut ? bodyWith(partsOf(name, isInside, levelName).body(), recipe) : createBody(recipe, { inside: isInside });
          bodies.set(key, made);
          // What he measures himself with is made at the first ray: here nobody waits for it yet.
          if (!cut) setTimeout(() => made.hit([0, 60, 0], [0, -1, 0]));
        }
        return bodies.get(key);
      },
    };
  }

  // ─── The same parts, another shape or other hair: he becomes it (docs/BODY.md part 3.7) ───
  const isKin = (want) => stage && now && ['level', 'place', 'engine', 'inside'].every((key) => now[key] === want[key]) && dressed?.canvas === canvas && partsWord(recipeOf(want.first), want.inside) === partsWord(body.recipe, want.inside);
  /** What he has on that was made beside the page: { hair, canvas: of the stage that has it }. */
  let dressed = null;
  /** → whether he is that one now. Until something else is asked for, what comes a moment later is waited for. */
  async function become(want) {
    const { level: { segments, hairs } } = specs.get(want.level);
    const about = `${want.first} ${want.inside}`;
    const recipe = want.cut ? haired(want.first).recipe : recipeOf(want.first);
    const { mesh } = stage;
    forget(want.cut);
    const isStill = want.first === now.first;
    let bare = bodies.get(`${about} `) ?? body;
    if (!isStill) {
      bare = createBody(recipeOf(want.first), { inside: want.inside, like: body });
      if (!fitsWeb(mesh.web, bare.caps)) return false;
      // These lists are not those of the one before any more.
      for (const key of woven.keys()) if (key.startsWith('mesh ')) woven.delete(key);
      bare.fit(mesh, cardOf());
    }
    const next = want.cut ? bodyWith(bare, recipe) : bare;
    if (!isStill) {
      if (!stage.follow(next, { hair: dressed.hair }, false)) return false;
      for (const key of bodies.keys()) if (key.startsWith(about)) bodies.delete(key);
      bodies.set(`${about} `, bare);
      if (want.cut) bodies.set(`${about} ${want.cut}`, next);
    }
    body = next;
    taken(want);
    const isLeft = () => isGone || dressed?.canvas !== canvas || !sameAs(wants(), want);
    const measured = bare.measured;
    const later = async () => {
      const hair = await ask('hair', `${about} ${Object.values(webOf(specs.get(want.level).level))} ${segments} ${hairs} ${want.cut}`, { recipe, inside: want.inside, nodes: segments + 1, hairs });
      if (isLeft()) return;
      stage.follow(next, { hair }, true);
      dressed = { hair, canvas };
      isDirty = true;
      if (isStill) return;
      const found = await either('rest', { recipe: recipeOf(want.first), inside: want.inside, measured, mesh: { position: mesh.position, normal: mesh.normal } });
      if (isLeft()) return;
      stage.rest({ ...found, isHurried: fast });
      isDirty = true;
    };
    await Promise.race([later(), new Promise((go) => (another = go))]);
    another = null;
    return true;
  }
  /** To be called when something else is asked for. */
  let another = null;

  // ─── Which one, how fine: made again when either is another ───
  const sameAs = (a, b) => a && a.first === b.first && a.inside === b.inside && a.cut === b.cut && a.level === b.level && a.place === b.place && a.engine === b.engine;
  /**
   * The house (world/house.js) that the places stand in: { it, canvas, level, stood: Map(id → placed), him }; null while he is on the simple desk. Another level is
   * another house, and the old one stays in the picture until the new one is there.
   */
  let house = null;
  /** The house is at work for another place, with the light that the picture would need: the picture stands still. */
  let isHeld = false;
  /** The house can take another place: it is as fine as is asked for, and of the engine in use. */
  const isGood = (level) => house !== null && house.level === level && house.engine === engineName();
  function openFor(level) {
    const sheet = document.createElement('canvas');
    return { it: openHouse({ canvas: sheet, level: specs.get(level).level, own: specs.get(level).own, makers: MAKERS, look: { ...look, flush: 0, gaze: [0, 0] } }), canvas: sheet, level, engine: engineName(), stood: new Map(), him: null };
  }
  function close(one) {
    for (const placed of one.stood.values()) placed.dispose();
    one.it.dispose();
    one.it.renderer.forceContextLoss();
  }
  /** Room for one more: of those that are not shown, the one that he was at the longest ago goes. */
  function clearOut(home, id) {
    const others = [...home.stood.keys()].filter((key) => key !== id && home.stood.get(key) !== stage);
    const shown = home.stood.get(id) !== stage && [...home.stood.values()].includes(stage);
    for (const key of others.slice(0, Math.max(0, others.length + (shown ? 1 : 0) - specs.get(home.level).kept))) {
      home.stood.get(key).dispose();
      home.stood.delete(key);
    }
  }
  /** Before another house is opened: only what is in the picture. */
  function clearAll() {
    for (const [key, placed] of house.stood) if (placed !== stage) placed.dispose(), house.stood.delete(key);
  }
  /** → what shows that place in that house, as the game has it now, with him there */
  async function stand(home, { first: name, inside: isInside, cut, place: id }, { woven: web, body: bodyOf }) {
    const him = `${name} ${isInside} ${cut}`;
    const coming = web.then(({ mesh, hair }) => ({ body: bodyOf(), mesh, seeds: { hair } }));
    coming.catch(() => {}); // whoever waits for it says so
    let placed = home.stood.get(id);
    if (!placed) {
      clearOut(home, id);
      placed = await createPlaced({ house: home.it, place: id, level: specs.get(home.level).level, facts, him: coming });
      try {
        placed.vision(seenIn(vision));
        placed.size(...size);
        await placed.ready(fast, on.far);
      } catch (error) {
        placed.dispose();
        throw error;
      }
      if (isGone) return placed;
    } else {
      const { body: next, mesh, seeds } = await coming;
      if (home.him !== him) home.it.wear(next, mesh, seeds);
      placed.enter();
    }
    home.him = him;
    // The last of them is the one that he was at last.
    home.stood.delete(id);
    home.stood.set(id, placed);
    return placed;
  }
  const wants = () => ({ first: wanted.first, inside: wanted.inside, cut: haired(wanted.first).key, level: pace.level, place: placeNow(), engine: engineName() });
  /** → whether all is as it was asked for */
  async function makeOne() {
    await engineReady();
    const want = wants();
    if (stage && sameAs(now, want)) {
      // Another place was asked for and then not: the house was at work for that one.
      stage.enter?.();
      return true;
    }
    by = want.engine;
    doing = `${want.place ?? 'simple desk'}, ${specs.get(want.level).name}`;
    if (isKin(want) && (await become(want))) return false;
    const web = partsOf(want.first, want.inside, want.level, want.cut);
    const isSame = stage && now && now.level === want.level && now.place === want.place && now.engine === want.engine;
    const next = web.body();
    if (isSame) {
      const { mesh, hair } = await web.woven;
      if (isGone || !sameAs(wants(), want)) return false;
      body = next;
      stage.enter?.();
      stage.swap(next, mesh, { hair });
      dressed = { hair, canvas };
      if (house) house.him = `${want.first} ${want.inside} ${want.cut}`;
      settle();
    } else {
      let made = null;
      let home = null;
      // One context at a time: the old picture stays as a still, and what drew it goes first.
      const isLast = isOne && stage && (!want.place || !isGood(want.level));
      if (stage && now.place !== want.place && !(isGood(want.level) && house.stood.has(want.place))) on.going();
      if (isLast) {
        ghost(true);
        drop();
        now = null;
      }
      if (want.place) {
        home = isGood(want.level) ? house : null;
        try {
          // The words are seen before the work begins.
          if (!home) await new Promise((r) => setTimeout(r));
          if (!home && house) clearAll();
          home ??= openFor(want.level);
          isHeld = home === house;
          made = await stand(home, want, web);
        } catch (error) {
          if (home && home !== house) close(home);
          throw error;
        }
      } else {
        const { mesh, hair } = await web.woven;
        if (isGone || !sameAs(wants(), want)) return false;
        const sheet = document.createElement('canvas');
        try {
          made = createStage({ canvas: sheet, body: next, level: specs.get(want.level).level, look: { ...look, flush: 0, gaze: [0, 0] }, makers: MAKERS, mesh, seeds: { hair }, light: shining.name });
          made.vision(seenIn(vision));
          made.camera.spot = null;
          made.size(...size);
          if (!fast) await made.ready();
        } catch (error) {
          made?.dispose();
          made?.renderer.forceContextLoss();
          throw error;
        }
        home = { canvas: sheet };
      }
      // Another one may have been asked for while this one was made ready.
      if (isGone || !sameAs(wants(), want)) {
        if (want.place && home !== house) close(home);
        else if (!want.place) made.dispose(), made.renderer.forceContextLoss();
        return false;
      }
      if (made.renderer.getContext().isContextLost()) {
        if (want.place && home !== house) close(home);
        throw new Error('the graphics card was lost while he was made ready');
      }
      if (home.canvas !== canvas) {
        ghost();
        drop();
        canvas = home.canvas;
        canvas.addEventListener('webglcontextlost', lost);
        box.append(canvas);
        house = want.place ? home : null;
      }
      [stage, body] = [made, next];
      // Where no other place is kept, the one that he came from goes now.
      if (house && !specs.get(house.level).kept) clearOut(house, want.place);
      made.size(...size);
      stage.look(look);
      made.light(shining.name, shining.dim);
      // What changed in the game meanwhile.
      if (made.set?.(facts, { fast: true }) || fast) settle();
    }
    const { hair } = await web.woven;
    dressed = { hair, canvas };
    taken(want);
    return false;
  }
  /** That is what is in the picture from now on. */
  function taken(want) {
    // The one of the game goes on where he is.
    const isOther = seenAs?.inside !== want.inside || seenAs.place !== want.place || (seenAs.first !== want.first && !(SHAPES[seenAs.first] === undefined && SHAPES[want.first] === undefined));
    if (house) house.him = `${want.first} ${want.inside} ${want.cut}`;
    now = seenAs = want;
    motion.feel = body.recipe.feel;
    calm = 0;
    if (isOther) {
      idle = createIdle(body.recipe.seed);
      camera.home(homeOf(), true);
      for (let i = 0; i < 4; i++) motion.release(i);
    }
    Object.assign(stage.camera, at);
    stage.fine(isFixed ? 1 : pace.fine);
    isDirty = isNew = true;
    isHeld = false;
  }
  let isAsked = false;
  /** What was shown last, also while there is nothing. */
  let seenAs = null;
  async function make() {
    while (!isGone) {
      isAsked = false;
      try {
        if (await makeOne()) return;
      } catch (error) {
        if (isGone) return;
        isHeld = false;
        if (!fall(error)) throw error;
      }
    }
  }
  /** Something failed. One level lower it is tried once more, then on the simple desk → false: there is nothing simpler left. */
  function fall(error) {
    console.warn(`view real: ${doing}: ${error.stack ?? error}`);
    on.trouble?.(`${doing}: ${String(error.message ?? error).slice(0, 200)}`);
    // Another engine first, as fine as before; from then on it is three.js that fails.
    if (by === 'playcanvas' && !error.isLost) {
      engineFailed(error.message ?? error);
      return true;
    }
    const next = levels.indexOf(pace.level) + 1;
    if (!falls && next < levels.length) {
      levels = levels.slice(next);
      pace = createPace(levels);
    } else if (placeNow()) {
      isBare = true;
      again = Infinity; // it is not the machine
      on.bare();
    } else return false;
    falls++;
    return true;
  }
  /** Where the camera begins: at a place where its own front view is. */
  const homeOf = () => (stage?.rise ? [0, stage.rise] : wanted.first);
  /** The old picture, until the new one has come up over it. */
  let frozen = null;
  /** isLong: until the new one is drawn, however long that takes. */
  function ghost(isLong = false) {
    if (!stage || (fast && !isLong) || canvas.width < 2) return;
    frozen?.remove();
    const still = document.createElement('canvas');
    [still.width, still.height] = [canvas.width, canvas.height];
    stage.frame(0);
    still.getContext('2d').drawImage(canvas, 0, 0);
    still.style.cssText = canvas.style.cssText;
    still.className = 'ghost';
    box.append(still);
    if (isLong) frozen = still;
    else setTimeout(() => still.remove(), FADES);
  }
  function drop() {
    if (!stage) return;
    canvas.removeEventListener('webglcontextlost', lost);
    if (house) close(house);
    else {
      stage.dispose();
      stage.renderer.forceContextLoss();
    }
    canvas.remove();
    [stage, house, canvas] = [null, null, null];
  }
  function lost() {
    if (isGone) return;
    drop(); // else the engine would bring all of it back, for nobody
    now = null;
    const error = Object.assign(new Error('the graphics card was lost'), { isLost: true });
    if (!document.hidden) return trouble(error);
    // Taken while nobody looked, as phones do: it is made again as fine as it was, once somebody looks.
    console.warn(`view real: ${error.message}, out of sight`);
    on.going();
    const seen = () => document.hidden || (document.removeEventListener('visibilitychange', seen), isGone || remake());
    document.addEventListener('visibilitychange', seen);
  }
  function trouble(error) {
    if (fall(error)) remake();
    else on.lost(error);
  }
  const remake = () => {
    another?.();
    isAsked = true;
    making ??= make().catch((error) => on.lost(error)).finally(() => {
      making = null;
      isHeld = false;
      // Asked for while it was just done.
      if (isAsked && !isGone) remake();
    });
  };

  // ─── Frames ───
  let size = [1, 1, 1];
  let frame = 0;
  let last = null;
  let drawn = 0;
  /** Pictures since something was made. */
  let calm = 0;
  const strain = [];
  /** The way from his open eye to the pointer, degrees aside and up from how it is turned by itself. */
  function towardPointer() {
    const eye = body.parts.find(({ kind, open }) => kind === 'eye' && open > 0);
    if (!pointer || !eye || now.inside) return null;
    const { from, way } = stage.aim(...pointer);
    const reach = Math.hypot(...from) * 0.6;
    const to = eye.position.map((v, a) => from[a] + way[a] * reach - v);
    const long = Math.hypot(...to);
    const [x, y, z] = [eye.across, eye.up, eye.out].map((side) => side.reduce((sum, v, a) => sum + v * to[a], 0) / long);
    return z < 0.25 ? null : [(Math.atan2(x, z) * 180) / Math.PI - (eye.aimX ?? 0), (Math.asin(y) * 180) / Math.PI - (eye.aimY ?? 0)];
  }
  function shine(seconds) {
    if (now.place) return void (shining = { name: wanted.light, dim: 1 });
    const { name, dim } = shining;
    if (name === wanted.light && dim === 1) return;
    if (fast) shining = { name: wanted.light, dim: 1 };
    else if (name !== wanted.light) shining = dim > 0 ? { name, dim: Math.max(0, dim - seconds / DIM) } : { name: wanted.light, dim: 0 };
    else shining = { name, dim: Math.min(1, dim + seconds / (DIM * 1.6)) };
    stage.light(shining.name, shining.dim * shining.dim * (3 - 2 * shining.dim));
    isDirty = true;
  }
  function draw(seconds) {
    const moves = camera.step(seconds, fast);
    if (moves || !motion.settled) isDirty = true;
    if (isStill === moves) {
      isStill = !moves;
      if (isStill) on.still({ ...at });
    }
    shine(seconds);
    if (fast && !isDirty) return;
    Object.assign(stage.camera, at);
    const own = fast ? { squeeze: { tall: 1, wide: 1 }, gaze: [0, 0] } : idle.step(seconds, { tired: look.tired, asleep: look.asleep, pointer: towardPointer() });
    motion.asleep = look.asleep;
    motion.squeeze(own.squeeze);
    const pose = fast && motion.settled ? REST : motion.step(seconds);
    numbers = stage.pose(pose);
    stage.look({ gaze: own.gaze });
    // Twice where nothing comes after it: how fine a hair is drawn goes by the picture before.
    stage.frame(fast ? 0 : seconds, fast || calm > CALM);
    if (fast) stage.frame(0);
    isDirty = false;
    drawn++;
    if (!isNew) return;
    isNew = false;
    // Now it is known whether the card could do what was asked.
    const { renderer } = stage;
    const wrong = renderer.broken ?? WRONG[renderer.getContext().getError()];
    if (wrong) {
      if (canvas) drop();
      now = null;
      return void trouble(new Error(wrong));
    }
    const still = frozen;
    frozen = null;
    if (still) setTimeout(() => still.remove(), fast ? 0 : FADES);
    on.first({ ...now, level: specs.get(now.level).name });
  }
  function onFrame(time) {
    frame = requestAnimationFrame(onFrame);
    if (!stage || isHeld) return void (last = null);
    last ??= time - 16;
    const ms = time - last;
    const isMine = isUsed();
    if (!isMine && ms < ASIDE) return;
    last = time;
    draw(Math.min(0.1, ms / 1000));
    if (!stage) return;
    // While light is worked out beside the pictures, or he is made anew, they say nothing about this machine.
    calm++;
    if (isFixed || fast || !isMine || making) return;
    if (stage.busy?.(calm > CALM)) {
      strain.push(ms);
      if (strain.length < MANY) return;
      if (strain.sort((a, b) => a - b)[MANY >> 1] > LATE) calm = Math.min(calm, CALM - PAUSE);
      strain.length = 0;
      return;
    }
    const isCalm = isStill && motion.settled;
    const hasChanged = pace.frame(ms, at.away, isCalm);
    if (isBare && isCalm && pace.steady >= again) {
      again *= 4;
      isBare = false;
      pace = createPace(levels, levels.length - 1);
      on.room();
      return void remake();
    }
    if (!hasChanged) return;
    if (pace.isPoor && now.place) {
      isBare = true;
      pace = createPace(levels);
      on.bare();
      return void remake();
    }
    if (pace.isPoor) return on.poor();
    if (pace.level === now.level) return stage.fine(pace.fine);
    // The old picture stays as it is until the other one is there.
    if (levels.indexOf(pace.level) > levels.indexOf(now.level)) on.level(specs.get(pace.level).name);
    remake();
  }
  /** A shader failed, maybe in the middle: the old picture stays until three.js has made the new one. */
  const offTrouble = onEngineTrouble(() => isGone || remake());
  // The code of the place comes with that of the view.
  if (place) placeOf(place).catch(() => {});
  remake();
  frame = requestAnimationFrame(onFrame);

  return {
    camera, at,
    /** recipe: of one that is none of the shapes; another name for another one. */
    first(name, recipe = null) {
      if (recipe && mine?.name !== name) {
        // What was made for the one before is not asked for again.
        for (const made of [woven, bodies]) for (const key of made.keys()) if (mine && key.includes(mine.name)) made.delete(key);
        mine = { name, recipe };
      }
      wanted.first = name;
      remake();
    },
    /** `state.hair`, each time. */
    hair(next) {
      if (next === wanted.hair) return;
      wanted.hair = next;
      remake();
    },
    light(name) {
      wanted.light = name;
      isDirty = true;
    },
    /** To the place of that id; null: to the simple desk. */
    place(id) {
      if (id === wanted.place) return;
      wanted.place = id;
      remake();
    },
    /** Other levels, the best first, as at the beginning: the old picture stays until the new one is there. */
    levels(list, { isFixed: isSo = isFixed } = {}) {
      const before = pace.level;
      setLevels(list);
      isFixed = isSo;
      [isBare, falls, again] = [false, 0, AGAIN];
      pace = createPace(levels);
      if (pace.level === before && stage) stage.fine(1);
      // It is told when it is drawn, also when nothing had to be made anew.
      isDirty = true;
      if (pace.level === now?.level) isNew = true;
      remake();
    },
    /** What the game says of the room: all of it, each time. */
    facts(next) {
      facts = next;
      if (stage?.set?.(next, { fast })) {
        settle();
        isDirty = true;
      }
    },
    home: () => camera.home(homeOf()),
    /** What lies at the place: [{ id, seen }]. */
    get things() { return stage?.things ?? []; },
    /** What the game says of him; look: as it comes, or only what is another. */
    look(change) {
      const { inside: isInside, ...others } = change;
      Object.assign(look, others);
      stage?.look(look);
      isDirty = true;
      if (isInside !== undefined && isInside !== wanted.inside) {
        wanted.inside = isInside;
        remake();
      }
    },
    vision(mode) {
      vision = mode;
      stage?.vision(seenIn(mode));
      isDirty = true;
    },
    size(w, h, ratio) {
      size = [w, h, ratio];
      stage?.size(w, h, ratio);
      isDirty = true;
    },
    /** Where the pointer is, shares of the picture from the top left corner; null: nowhere. */
    pointer: (to) => (pointer = to),
    /** What of him is there in the picture → { position, normal } on the shape at rest, or null. */
    hit(x, y) {
      if (!stage) return null;
      const { from, way } = stage.aim(x, y);
      const met = body.hit(from, way, numbers);
      return met && body.at(met.dir);
    },
    /** The body that is shown, null before the first picture; and where a point of its shape at rest is in the picture now. */
    get body() { return stage && body; },
    see: (point) => stage.see(applyPose([...point], numbers)),
    /** From the camera through a point of the picture → { from, way }. */
    aim: (x, y) => stage.aim(x, y),
    press: (spot, deep) => motion.press({ at: spot.position, normal: spot.normal, deep }),
    move: (id, spot) => motion.move(id, { at: spot.position, normal: spot.normal }),
    release: (id) => motion.release(id),
    /** The code of the other places, and the others that he can be, made while nothing else is to be done. */
    async ahead() {
      for (const id of ['desk', 'bed', 'window', 'floor', 'mirror']) await placeOf(id).catch(() => {});
      for (const name of Object.keys(SHAPES)) if (!isGone) await partsOf(name, false, pace.level).woven.catch(() => {});
    },
    /** The parts of him that are on the side of the camera, as body.parts has them. */
    parts() {
      const [t, r] = [at.turn, at.rise].map((v) => (v * Math.PI) / 180);
      const side = [Math.sin(t) * Math.cos(r), Math.sin(r), Math.cos(t) * Math.cos(r)];
      return body.parts.filter(({ out, seen }) => !['under', 'deep'].includes(seen) && out[0] * side[0] + out[1] * side[1] + out[2] * side[2] > 0.2);
    },
    where(id) {
      const part = body?.part(id);
      return part ? stage.see(applyPose([...(part.surface ?? part.position)], numbers)) : null;
    },
    /** All that was asked for is there and drawn (beside a view in use that takes a moment), and nothing moves but his breath. */
    async settled() {
      // What was asked a moment ago is taken up with the next picture.
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      for (;;) {
        while (making) await making;
        await settling;
        if (isGone || !stage || (isStill && motion.settled && !making && shining.dim === 1 && shining.name === wanted.light && !isDirty)) return;
        await new Promise(requestAnimationFrame);
      }
    },
    /** How heavy it is: bytes on the card by what they are for, triangles of the room, the place and him. */
    get mesh() { return stage?.mesh ?? null; },
    get weight() { return { bytes: stage?.bytes?.() ?? null, triangles: stage?.triangles?.() ?? null }; },
    get isBusy() { return Boolean(making); },
    get drawn() { return drawn; },
    get now() { return now && { ...now, key: now.level, level: specs.get(now.level).name, light: wanted.light, size: canvas && [canvas.width, canvas.height], fine: isFixed ? 1 : pace.fine, ms: pace.ms, drawn, took: stage?.took, card: stage && { ...stage.renderer.info.memory }, engine: canvas?.dataset.engine, isFine: !stage?.busy?.(true), isWhole: !stage?.busy?.() }; },
    dispose() {
      isGone = true;
      offTrouble();
      cancelAnimationFrame(frame);
      for (const { worker } of weavers.values()) worker.terminate();
      frozen?.remove();
      drop();
    },
  };
}
