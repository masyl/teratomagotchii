import { REST, applyPose, createBody, createMotion, poseFrame } from '../../body/index.js';
import { along, cross, dirOf, dot, minus, times, unit, walk } from '../../body/globe.js';
import { overlapping } from '../../body/recipe.js';
import { fitsWeb, websOf } from '../../body/web.js';
import { engineFailed, engineName, engineReady, onEngineTrouble } from '../../render/engine.js';
import { VISION_MODES } from '../../vision/modes.js';
import { createCamera } from '../real/camera.js';
import { webOf } from '../real/common.js';
import { MAKERS } from '../real/him.js';
import { createIdle } from '../real/idle.js';
import { mostOf } from '../real/hair/most.js';
import { createStage } from '../real/stage.js';
import { createGround } from './ground.js';
import { createWire } from './wire.js';
import { keysOf } from './keys.js';
import { WORK } from './weave.js';

/**
 * Him alone on the editor stage, in a body that is changed while one looks (docs/VIEWS.md, editor). While he has the same parts, wherever they are, a change is in the next picture: he
 * follows it, as fine as he is (docs/BODY.md part 3.7). What is known only of a whole shape, his hair when something about it changed, and one with other parts are made by workers beside
 * the page. Everything of three.js comes in here.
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
 * on: { shown({ isDragged, ms }): he is in the picture as he was asked for, so long after it, drawn(): there is a new picture, lost(error) }.
 */
export function createScene({ box, level, look, light = 'lamp', ground: colour, vision, fast, isUsed, on }) {
  const at = { turn: 0, rise: 14, away: 1, spot: null, frame: null };
  /** A hand has him: the picture stays laid as it is, whatever becomes of him; when it lets go it goes softly round him as he is then. */
  let isHeld = false;
  function lay(seconds) {
    if (!at.frame || isHeld) return;
    const k = fast ? 1 : 1 - 2 ** (-seconds / 0.12);
    let left = 0;
    for (const end of ['least', 'most']) at.frame[end] = at.frame[end].map((v, a) => {
      left = Math.max(left, Math.abs(body.box[end][a] - v));
      return v + (body.box[end][a] - v) * k;
    });
    if (left < 0.01 || k === 1) at.frame = null;
    isDirty = true;
  }
  const [skinner, barber, judge] = [createHand(), createHand(), createHand()];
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

  // ─── Made anew ───
  const nodes = () => level.segments + 1;
  const how = ({ recipe, inside }) => (level.triangles ? websOf(level.triangles, createBody(recipe, { inside, like: body }).caps) : webOf(level));
  /** What of the level his triangles and his hairs are made by. */
  const wovenAs = () => [level.triangles || Object.values(webOf(level))].join();
  const combedAs = () => `${level.segments} ${level.hairs}`;
  const about = ({ recipe, inside }, measured) => ({ recipe, inside, measured });
  const canFollow = (want) => Boolean(stage && shown && !want.isOther && shown.keys.web === want.keys.web && shown.woven === wovenAs());
  /** He is what is wanted, in the picture that comes now; his hair is the one that he has, and goes along. */
  function follow(want) {
    const { recipe, inside, isDragged, keys } = want;
    const isStill = shown.keys.skin === keys.skin;
    const next = createBody(recipe, { inside, like: body, ...(isStill && { measured: shown.measured }) });
    if (!isStill && !fitsWeb(shown.mesh.web, next.caps)) return void ((want.isOther = true), begin());
    if (!isStill) next.fit(shown.mesh);
    stage.follow(next, { hair: shown.hair }, isStill);
    body = next;
    motion.feel = recipe.feel;
    shown = { ...shown, want, keys, measured: next.measured };
    if (!isDragged && shown.rested !== restOf(want)) rest(want);
    comb(want);
    told(want);
  }
  const restOf = ({ keys }) => keys.skin + keys.maps;
  let resting = null;
  /** What is not known at once of him as he is now comes in a moment later, softly. */
  function rest(want) {
    const { mesh, measured } = shown;
    resting = skinner.ask('rest', { ...about(want, measured), mesh: { position: mesh.position, normal: mesh.normal } }).then((found) => {
      if (isGone || wanted !== want || shown?.mesh !== mesh) return;
      shown.rested = restOf(want);
      stage.rest({ ...found, isHurried: fast });
      isDirty = true;
    }).catch(trouble);
  }
  const hairFor = (want, isSoon = false) => hairs(`${want.keys.skin} ${want.keys.hair} ${combedAs()} ${isSoon}`, () => barber.ask('hair', { ...about(want, shown?.keys.skin === want.keys.skin ? shown.measured : null), nodes: nodes(), most: mostOf(level.hairs), isSoon }));
  let combing = null;
  /** Something about his hair is another, or what it goes round: it grows beside the page, one head of hair at a time, the newest; while a slider moves only when it is one of the hair's own. */
  function comb(want) {
    const isSoon = want.isDragged;
    const isAsked = ({ keys, combed }) => (isSoon ? combed.tufts !== keys.tufts : combed.hair !== keys.hair || combed.isSoon) || combed.as !== combedAs();
    if (combing || !isAsked(shown)) return;
    const as = combedAs();
    combing = hairFor(want, isSoon).then((hair) => {
      combing = null;
      if (isGone || !shown || shown.woven !== wovenAs()) return;
      // Grown on the skin that he has now, or on another one.
      if (shown.keys.skin === want.keys.skin && shown.keys.web === want.keys.web && combedAs() === as) {
        shown = { ...shown, hair, combed: { ...want.keys, isSoon, as } };
        stage.follow(body, { hair }, true);
        isDirty = true;
        told(want);
      }
      if (wanted === shown.want) comb(wanted);
    }).catch(trouble);
  }
  function told(want) {
    on.shown({ isDragged: want.isDragged, ms: performance.now() - want.since });
  }
  /** Other parts, another side, other triangles, or the first of all. */
  async function make(want) {
    if (canFollow(want)) return;
    const { recipe, inside, keys } = want;
    const isStale = () => isGone || (wanted !== want && !want.isDragged);
    const [{ measured, mesh }, hair] = await Promise.all([skinner.ask('mesh', { ...about(want), how: how(want) }), hairFor(want)]);
    if (isStale()) return;
    body = createBody(recipe, { inside, measured });
    motion.feel = recipe.feel;
    if (stage) stage.swap(body, mesh, { hair });
    else open(body, mesh, { hair });
    if (fast && look.asleep) lids();
    shown = { want, keys, measured, mesh, hair, woven: wovenAs(), combed: { ...keys, isSoon: false, as: combedAs() }, rested: restOf(want) };
    draw(0);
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
    stage.dispose();
    stage.renderer.forceContextLoss();
    canvas.remove();
    [stage, canvas, shown] = [null, null, null];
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
  const begin = () => { if (!isWorking) working = work().catch(trouble); };
  async function work() {
    isWorking = true;
    await engineReady();
    for (let done = null; !isGone && wanted !== done;) {
      done = wanted;
      try {
        // Who asks for something new does not wait for what was asked for before it.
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
    lay(seconds);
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
    on.drawn?.();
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

  /** The last line that was asked for, at rest. */
  let line = null;
  const scene = {
    camera, at,
    /** isDragged: it goes on changing. */
    show(recipe, { inside = false, isDragged = false } = {}) {
      const before = wanted;
      wanted = { recipe, inside, isDragged, since: performance.now(), keys: keysOf(recipe, inside) };
      if (before && !before.isDragged) before.leave?.();
      begin();
    },
    /** A hand takes him, or lets him go. */
    hold(is) {
      isHeld = is;
      if (is) at.frame = { least: [...body.box.least], most: [...body.box.most] };
      isDirty = true;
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
    /**
     * Where a part is in the picture, for handles.js: { at: shares of it; r: its size, of the height; turn: where its up points, rad, 0 to the right and down is more; isBefore: it is on this
     * side of him; isDeep: nothing of it is seen on his skin }; with isExact also isSeen: nothing of him is before it.
     */
    seat(id, { isExact = false } = {}) {
      const part = body?.part(id);
      if (!part || !stage || !numbers) return null;
      const { position, out, up } = poseFrame(part, numbers);
      const { from } = stage.aim(0.5, 0.5);
      const way = minus(position, from);
      const [at, above] = [stage.see(position), stage.see(along(position, up, 0.5))];
      const aspect = size[0] / size[1];
      const beside = stage.see(along(position, unit(cross(way, [0, 1, 0])), part.size));
      const its = { at, r: Math.abs(beside[0] - at[0]) * aspect, turn: Math.atan2(above[1] - at[1], (above[0] - at[0]) * aspect), isBefore: dot(out, unit(way)) < 0.05, isDeep: ['under', 'deep'].includes(part.seen) };
      if (isExact) {
        const met = body.hit(from, way, numbers);
        its.isSeen = !met || met.away > Math.hypot(...way) - part.size * 1.2 - 0.6;
      }
      return its;
    },
    /**
     * What a hand takes hold of there, as he is now, or null: { dir, normal: of the skin, at rest; high: how much of the height of the picture a cm is there; by(x, y): how far the hand
     * has gone since, side on, cm of his flesh }.
     */
    grab(x, y) {
      if (!stage || !body || !numbers) return null;
      const { from, way } = stage.aim(x, y);
      const met = body.hit(from, way, numbers);
      if (!met) return null;
      const { position, dir } = met;
      const ahead = stage.aim(0.5, 0.5).way;
      const deep = dot(minus(position, from), ahead);
      const large = body.measured.numbers[3];
      return {
        dir, normal: body.at(dir).normal,
        high: (Math.abs(stage.see(along(position, unit(cross(ahead, [0, 1, 0])), 1))[0] - stage.see(position)[0]) * size[0]) / size[1],
        by(x_, y_) {
          const to = stage.aim(x_, y_);
          return times(minus(along(to.from, to.way, deep / dot(to.way, ahead)), position), 1 / large);
        },
      };
    },
    /** A line round a place of the globe on his skin as it is now, so many cm off through the air: shares of the picture. */
    round(place, cm) {
      if (!stage || !body || !numbers) return [];
      const dir = place.length === 2 ? dirOf(place) : place;
      const key = `${dir} ${cm}`;
      if (line?.key !== key || line.of !== body) {
        // Under the skin by a little: over a hole as if it were sealed.
        const at = (one) => body.many(one, 1);
        const middle = at(dir);
        const off = (p) => Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]);
        const points = Array.from({ length: 28 }, (_, i) => {
          let [last, was] = [middle, 0];
          for (let k = 1; k <= 24; k++) {
            const next = at(walk(dir, (i / 28) * 360, Math.min(21, k * cm * 0.22)));
            const now = off(next);
            if (now >= cm) return Array.from(last, (v, a) => v + ((next[a] - v) * (cm - was)) / (now - was));
            [last, was] = [next, now];
          }
          return Array.from(last);
        });
        line = { key, of: body, points };
      }
      return line.points.map((p) => stage.see(applyPose([...p], numbers)));
    },
    /** Him as he is now without one of his parts, for as long as a hand takes that over his skin → (x, y) → the place of the globe there, a unit vector; beside him: at his edge, the nearest way to his middle. */
    held(id) {
      const { want: { recipe, inside }, measured } = shown;
      const bare = createBody({ ...recipe, parts: recipe.parts.filter((part) => part.id !== id) }, { inside, measured });
      const met = ([x, y]) => {
        const { from, way } = stage.aim(x, y);
        return bare.hit(from, way, numbers)?.dir ?? null;
      };
      return (x, y) => {
        let on = met([x, y]);
        if (on) return on;
        const middle = stage.see(applyPose([0, bare.box.most[1] * 0.47, 0], numbers));
        let [near, off] = [0, 1];
        for (let i = 0; i < 9; i++) {
          const k = (near + off) / 2;
          const here = met(middle.map((v, a) => v + ([x, y][a] - v) * k));
          if (here) [near, on] = [k, here];
          else off = k;
        }
        return on;
      };
    },
    get body() { return body; },
    get shown() { return shown; },
    /** Of his skin. */
    get triangles() { return shown ? shown.mesh.web.drawn / 3 - shown.mesh.web.covered.length : 0; },
    get isCalm() { return motion.settled; },
    get drawn() { return drawn; },
    get drawnSize() { return [canvas?.width ?? 0, canvas?.height ?? 0]; },
    get stage() { return stage; },
    async settled() {
      do {
        await working;
        if (shown && wanted !== shown.want && canFollow(wanted)) follow(wanted);
        await resting;
        await combing;
      } while (!isGone && (isWorking || combing));
      if (fast && isDirty) draw(0);
    },
    dispose() {
      isGone = true;
      wanted?.leave?.();
      cancelAnimationFrame(frame);
      offTrouble();
      for (const hand of [skinner, barber, judge]) hand.stop();
      close();
    },
  };
  return scene;
}
