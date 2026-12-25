import { REST, applyPose, createBody, createMotion } from '../../body/index.js';
import { overlapping } from '../../body/recipe.js';
import { engineFailed, engineName, engineReady, onEngineTrouble } from '../../render/engine.js';
import { VISION_MODES } from '../../vision/modes.js';
import { createCamera } from '../real/camera.js';
import { webOf } from '../real/common.js';
import { MAKERS } from '../real/him.js';
import { createIdle } from '../real/idle.js';
import { mostOf } from '../real/hair/most.js';
import { createBake } from '../real/skin/bake.js';
import { createStage } from '../real/stage.js';
import { createGround } from './ground.js';
import { createWire } from './wire.js';
import { keysOf } from './keys.js';
import { WORK } from './weave.js';

/**
 * Him alone on the editor stage, in a body that is changed while one looks (docs/VIEWS.md, editor). While his triangles stay (keys.js), a change is in the next picture: he follows it,
 * as fine as he is. Another place or size of a hole, a lid or hair is made by workers: while a slider moves, a coarse skin of the newest value and never of two at a time; when it is
 * let go, the fine one. Everything of three.js comes in here.
 */

/** He, without the paper of the tattoos; and the lines of his triangles. */
const HIM = [...MAKERS.slice(0, 3), createWire];
/** ms that a poke lasts; and pictures that are timed. */
const POKE = 130;
const TIMED = 7;
/** So many heads of hair are kept: to go back and forth between them at once. */
const KEPT = 6;

/** One worker, one job at a time → ask(what, given): a promise. Where none comes up the page does it itself. */
function createHand() {
  const waits = new Map();
  let id = 0;
  let isBroken = false;
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const { good, bad } = waits.get(data.id);
    waits.delete(data.id);
    if (data.error) bad(new Error(data.error));
    else good(data.made);
  };
  worker.onerror = () => {
    isBroken = true;
    for (const { what, given, good, bad } of waits.values()) Promise.resolve().then(() => WORK[what](given)).then(good, bad);
    waits.clear();
  };
  return {
    ask: (what, given) => (isBroken ? Promise.resolve().then(() => WORK[what](given)) : new Promise((good, bad) => {
      waits.set(++id, { what, given, good, bad });
      worker.postMessage({ id, what, ...given });
    })),
    stop: () => worker.terminate(),
  };
}

/** The newest few of what was made, by key; a promise that fails is forgotten. */
function createKept(most) {
  const all = new Map();
  return (key, make) => {
    const one = all.get(key) ?? make();
    all.delete(key);
    all.set(key, one);
    one.catch(() => all.delete(key));
    while (all.size > most) all.delete(all.keys().next().value);
    return one;
  };
}

/**
 * box: takes the canvas. level: of stage.js. ground: a colour. look: { tone, dirt, wet, tangle, tired, asleep }. fast: nothing moves by itself.
 * on: { shown({ isFine, ms }): he is in the picture as he was asked for, so long after it, lost(error) }.
 */
export function createScene({ box, level, look, light = 'lamp', ground: colour, vision, fast, isUsed, on }) {
  const at = { turn: 0, rise: 14, away: 1, spot: null };
  const [quick, fine, other, judge] = [createHand(), createHand(), createHand(), createHand()];
  const hairs = createKept(KEPT);
  const motion = createMotion();
  let floor = null;
  // What the makers hold: it is changed, not replaced.
  level = { ...level };
  let [stage, canvas, body, numbers, idle] = [null, null, null, null, createIdle(1)];
  let [size, isDirty, isGone, frame, last, drawn] = [[1, 1, 1], true, false, 0, null, 0];
  /** { recipe, inside, isDragged, since } that was asked for last; and what is in the picture, with the keys of what it was made of. */
  let [wanted, shown] = [null, null];
  const camera = createCamera({ at, ground: (from, way) => body?.hit(from, way) ?? null });
  if (fast) camera.let = () => {};

  // ─── The maps of his skin: made again only when what is on them is another ───
  /** { bake, maps, skin: keys }: those that the next ones may be shown with. */
  let baked = null;
  const spent = [];
  /** For who gives it back before it has had its time. */
  const lent = (bake, dispose = () => {}) => Object.create(bake, { dispose: { value: dispose } });
  const bakeFor = (keys, isCoarse) => ({ geometry, body: of, size: wide }) => {
    if (baked && baked.maps === keys.maps && baked.mesh === keys.mesh) return lent(baked.bake);
    // A coarse one shows the maps of the last fine one: they stick to the globe, and only a hole that moves is a little off until he is let go.
    if (isCoarse && baked && baked.bake.marks === null === !of.recipe.surface?.marks?.length) {
      const bake = createBake({ geometry, body: of, size: wide, like: baked.bake });
      return lent(bake, () => spent.push(bake));
    }
    const bake = createBake({ geometry, body: of, size: isCoarse ? Math.min(wide, 256) : wide });
    if (baked) spent.push(baked.bake);
    baked = { bake, maps: keys.maps, mesh: keys.mesh };
    return lent(bake);
  };

  // ─── Made anew ───
  const nodes = () => level.segments + 1;
  const how = () => (level.triangles ? { triangles: level.triangles } : webOf(level));
  const wovenAs = () => Object.values(how()).join();
  /** Only where his skin is, or how something on it looks, is another: he follows, with the next picture. */
  const canFollow = ({ keys }) => Boolean(stage && shown?.isFine && shown.keys.web === keys.web && shown.keys.hair === keys.hair && shown.woven === wovenAs());
  function follow(want) {
    const { recipe, inside, isDragged } = want;
    const isStill = shown.keys.skin === want.keys.skin;
    const next = createBody(recipe, { inside, like: body, ...(isStill && { measured: shown.measured }) });
    if (!isStill) next.fit(shown.mesh);
    if (!stage.follow(next, { hair: shown.hair, bake: () => null }, isStill)) return void ((shown.isFine = false), scene.show(recipe, want));
    body = next;
    motion.feel = recipe.feel;
    if (baked) Object.assign(baked, { maps: want.keys.maps, mesh: `${want.keys.skin} ${wovenAs()}` });
    shown = { ...shown, want, keys: want.keys, measured: next.measured, isWhole: !isDragged };
    if (!isDragged && shown.rested !== restOf(want)) rest(want);
    told(want);
  }
  /** What is not known at once of him as he is now comes in a moment later, softly. */
  function rest(want) {
    const { mesh, measured, web } = shown;
    const { position, normal } = mesh;
    resting = other.ask('rest', { recipe: want.recipe, inside: want.inside, measured, web: { globe: web.globe, index: web.index }, mesh: { position, normal } })
      .then((found) => { if (!isGone && wanted === want && shown?.mesh === mesh) (shown.rested = restOf(want)), stage?.rest({ ...found, isHurried: fast }), (isDirty = true); })
      .catch(trouble);
  }
  let resting = null;
  const restOf = ({ keys }) => keys.skin + keys.maps;
  function told(want) {
    on.shown({ isFine: shown.isWhole, isDragged: want.isDragged, ms: performance.now() - want.since, triangles: shown.mesh.index.length / 3, hairs: shown.hair.count });
  }
  async function make(want) {
    if (canFollow(want)) return undefined;
    const { recipe, inside, isDragged, keys } = want;
    const hair = `${keys.skin} ${keys.hair} ${level.segments} ${level.hairs}`;
    const isStale = () => isGone || wanted !== want;
    const message = { recipe, inside, nodes: nodes() };
    const show = (parts) => put(want, keys, parts);
    // With the skin that is there already, nothing has to wait for a coarse one.
    if (shown?.keys.skin === keys.skin && shown.isFine && shown.woven === wovenAs()) {
      const { measured, web, mesh: skin } = shown;
      if (shown.keys.hair === keys.hair && (shown.isWhole || isDragged)) return show({ measured, web, mesh: skin, hair: shown.hair, isFine: true, isWhole: shown.isWhole });
      const tufts = isDragged ? await quick.ask('tufts', { ...message, measured, web }) : await hairs(hair, () => other.ask('hair', { ...message, measured, web, most: mostOf(level.hairs) }));
      return isStale() && !isDragged ? undefined : show({ measured, web, mesh: skin, hair: tufts, isFine: true, isWhole: !isDragged });
    }
    const rough = await quick.ask('rough', message);
    if (isGone) return undefined;
    const { measured, mesh: web } = rough;
    const isNew = shown?.keys.skin !== keys.skin || shown.keys.hair !== keys.hair;
    if (isNew && (isDragged || wanted === want)) show({ measured, web, mesh: web, hair: rough.hair, isFine: false, isWhole: false });
    if (isDragged || isStale()) return undefined;
    const [finer, grown] = await Promise.all([
      fine.ask('mesh', { ...message, measured, web, how: how() }),
      hairs(hair, () => other.ask('hair', { ...message, measured, web, most: mostOf(level.hairs) })),
    ]);
    return isStale() ? undefined : show({ measured, web, mesh: finer, hair: grown, isFine: true, isWhole: true });
  }
  function put(want, keys, { measured, web, mesh, hair, isFine, isWhole }) {
    const next = createBody(want.recipe, { inside: want.inside, measured, web });
    // While he changes nobody looks at what an eye has before it: that is only for the width of its pupil.
    if (want.isDragged) next.rays = () => [];
    const known = { ...keys, mesh: isFine ? `${keys.skin} ${wovenAs()}` : null };
    const seeds = { hair, bake: bakeFor(known, !isFine) };
    body = next;
    motion.feel = want.recipe.feel;
    if (stage) stage.swap(next, mesh, seeds);
    else open(next, mesh, seeds);
    if (fast && look.asleep) lids();
    shown = { want, keys, measured, web, mesh, hair, isFine, isWhole, woven: isFine ? wovenAs() : null, rested: isWhole ? restOf(want) : null };
    draw(0);
    for (const bake of spent.splice(0)) bake.dispose();
    told(want);
  }
  /** Where nothing moves by itself his lids are at once where they would come to. */
  function lids() {
    for (let i = 0; i < 40; i++) for (const kind of stage?.kinds ?? []) kind.update(0.1, { ...look, gaze: [0, 0], flush: 0 });
  }
  function open(first, mesh, seeds) {
    const sheet = document.createElement('canvas');
    stage = createStage({ canvas: sheet, body: first, level, look: { ...look, flush: 0, gaze: [0, 0] }, makers: HIM, mesh, seeds, light, ground: (at_) => (floor = createGround({ ...at_, colour })) });
    stage.vision(VISION_MODES[vision] ?? VISION_MODES.full);
    stage.size(...size);
    sheet.addEventListener('webglcontextlost', lost);
    canvas = sheet;
    box.append(sheet);
  }
  function close() {
    if (!stage) return;
    canvas.removeEventListener('webglcontextlost', lost);
    baked?.bake.dispose();
    stage.dispose();
    stage.renderer.forceContextLoss();
    canvas.remove();
    [stage, canvas, baked, shown] = [null, null, null, null];
  }
  let falls = 0;
  function trouble(error) {
    if (isGone) return;
    console.warn(`view editor: ${error.stack ?? error}`);
    if (engineName() === 'playcanvas') engineFailed(error.message ?? error);
    else if (++falls > 1) return void (close(), on.lost(error));
    close();
    if (wanted) scene.show(wanted.recipe, wanted);
  }
  function lost() {
    trouble(new Error('the graphics card was lost'));
  }
  const offTrouble = onEngineTrouble(() => isGone || (close(), wanted && scene.show(wanted.recipe, wanted)));
  /** One after the other: whatever was asked for meanwhile, only the newest is made next. */
  let working = null;
  let isWorking = false;
  async function work() {
    isWorking = true;
    await engineReady();
    for (let done = null; !isGone && wanted !== done;) {
      done = wanted;
      try {
        // A new drag does not wait for the fine one of the drag before it.
        await Promise.race([make(done), new Promise((go) => (done.leave = go))]);
      } catch (error) {
        trouble(error);
        done = null;
        if (falls > 1) break;
      }
    }
    isWorking = false;
  }

  // ─── Frames ───
  function draw(seconds) {
    if (!stage) return;
    if (camera.step(seconds, fast) || !motion.settled) isDirty = true;
    if (fast && !isDirty && seconds > 0) return;
    Object.assign(stage.camera, at);
    const own = fast ? null : idle.step(seconds, { tired: look.tired, asleep: look.asleep });
    motion.asleep = look.asleep;
    motion.squeeze(own?.squeeze ?? { tall: 1, wide: 1 });
    numbers = stage.pose(fast && motion.settled ? REST : motion.step(seconds));
    stage.frame(fast ? 0 : seconds, fast);
    isDirty = false;
    drawn++;
    if (stage.renderer.broken) trouble(new Error(stage.renderer.broken));
  }
  function onFrame(time) {
    frame = requestAnimationFrame(onFrame);
    if (!stage || !isUsed()) return void (last = null);
    const seconds = Math.min(0.1, (time - (last ?? time - 16)) / 1000);
    last = time;
    if (shown && wanted !== shown.want && canFollow(wanted)) follow(wanted);
    draw(Math.max(1e-4, seconds));
  }
  frame = requestAnimationFrame(onFrame);

  const scene = {
    camera, at,
    /** isDragged: it goes on changing: a coarse one, soon. */
    show(recipe, { inside = false, isDragged = false } = {}) {
      const before = wanted;
      wanted = { recipe, inside, isDragged, since: performance.now(), keys: keysOf(recipe, inside) };
      if (before && !before.isDragged) before.leave?.();
      if (!isWorking) working = work().catch(trouble);
    },
    look(change) {
      const slept = look.asleep;
      Object.assign(look, change);
      stage?.look(look);
      isDirty = true;
      if (fast && look.asleep !== slept) lids();
    },
    light(name) {
      light = name;
      stage?.light(name);
      isDirty = true;
    },
    ground(to) {
      colour = to;
      floor?.colour(to);
      isDirty = true;
    },
    /** Another level: only for other triangles or hairs the picture stays. */
    level(next) {
      const isOther = Object.keys(next).some((key) => !['triangles', 'hairs'].includes(key) && next[key] !== level[key]);
      if (!isOther && next.triangles === level.triangles && next.hairs === level.hairs) return;
      Object.assign(level, next);
      if (isOther) close();
      else if (shown) shown = { ...shown, isWhole: false, keys: { ...shown.keys, hair: null } };
      if (wanted) scene.show(wanted.recipe, wanted);
    },
    /** A finger pokes him where he is nearest. */
    poke() {
      const spot = [0.5, 0.6, 0.4, 0.7, 0.8].map((y) => scene.hit(0.5, y)).find(Boolean);
      const id = spot ? scene.press(spot) : null;
      if (id !== null) setTimeout(() => scene.release(id), POKE);
    },
    /** ms that one picture takes, the page and the card together: the middle one of some, each waited for. null: there is none. */
    time() {
      if (!stage) return null;
      const gl = canvas.getContext('webgl2');
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      const all = Array.from({ length: TIMED }, () => {
        wait();
        const from = performance.now();
        // With its shadow, as while he moves.
        stage.pose(motion.pose);
        stage.frame(0, true);
        wait();
        return performance.now() - from;
      });
      return all.sort((a, b) => a - b)[TIMED >> 1];
    },
    vision(mode) {
      vision = mode;
      stage?.vision(VISION_MODES[mode] ?? VISION_MODES.full);
      isDirty = true;
    },
    size(w, h, ratio) {
      size = [w, h, ratio];
      stage?.size(...size);
      isDirty = true;
    },
    /** What is wrong with his shape, in the words of prove(): [] when nothing is. */
    prove: (recipe) => judge.ask('proved', { recipe }),
    /** Of the one in the picture: two of his parts share skin. */
    get isNear() { return overlapping(body?.caps ?? []).length > 0; },
    /** Of the one in the picture: whether his skin goes through itself. */
    crossed: () => (shown ? judge.ask('crossed', { recipe: shown.want.recipe, inside: shown.want.inside, measured: shown.measured, web: { globe: shown.web.globe, index: shown.web.index } }) : Promise.resolve(false)),
    pointer() {},
    hit(x, y) {
      if (!stage || !body) return null;
      const { from, way } = stage.aim(x, y);
      const met = body.hit(from, way, numbers);
      return met && body.at(met.dir);
    },
    press: (spot, deep) => motion.press({ at: spot.position, normal: spot.normal, deep }),
    move: (id, spot) => motion.move(id, { at: spot.position, normal: spot.normal }),
    release: (id) => motion.release(id),
    home: () => camera.home([0, 14]),
    where(id) {
      const part = body?.part(id);
      return part && stage ? stage.see(applyPose([...(part.surface ?? part.position)], numbers)) : null;
    },
    get body() { return body; },
    get shown() { return shown; },
    get isCalm() { return motion.settled; },
    get drawn() { return drawn; },
    get drawnSize() { return [canvas?.width ?? 0, canvas?.height ?? 0]; },
    get stage() { return stage; },
    async settled() {
      while (!isGone && (isWorking || (shown && wanted !== shown.want))) {
        await working;
        if (shown && wanted !== shown.want && canFollow(wanted)) follow(wanted);
      }
      await resting;
      if (fast && isDirty) draw(0);
    },
    dispose() {
      isGone = true;
      wanted?.leave?.();
      cancelAnimationFrame(frame);
      offTrouble();
      for (const hand of [quick, fine, other, judge]) hand.stop();
      close();
    },
  };
  return scene;
}
