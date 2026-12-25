import { SHAPES } from '../../body/first/index.js';
import { REST, applyPose, createBody, createMotion } from '../../body/index.js';
import { VISION_MODES } from '../../vision/modes.js';
import { createCamera } from './camera.js';
import { LEVELS } from './common.js';
import { MAKERS } from './him.js';
import { createIdle } from './idle.js';
import { createPace } from './pace.js';
import { createPlaced } from './placed.js';
import { createStage } from './stage.js';

/**
 * The picture of the view `real` and what lives in it: which of the three he is, his light, his breath, the camera, and how much of it the machine can draw
 * (docs/BODY.md part 7). Everything of three.js comes in through here, and nothing of the page or the game does.
 */

/** ms between two pictures while another view has the hands of the player. */
const ASIDE = 125;
/** s in which a light goes out, and another one comes on. */
const DIM = 0.28;
/** How much of Toma's own way of seeing there is in here: all of it would take the blood out of the skin that this view is for. The other modes are as everywhere. */
const TOMA = 0.4;
function seenIn(mode) {
  const { matrix, saturation } = VISION_MODES[mode] ?? VISION_MODES.toma;
  if (mode !== 'toma') return { matrix, saturation };
  return { matrix: matrix.map((row, r) => row.map((v, c) => (r === c ? 1 : 0) * (1 - TOMA) + v * TOMA)), saturation: 1 + (saturation - 1) * TOMA };
}

/**
 * box: takes the canvas. look: { tone, dirt, wet, tangle, tired, asleep }. levels: names of LEVELS that may be used, the best first. fast: nothing moves by itself.
 * isUsed(): whether this is the view that is played in now.
 * place: the realistic place that he is at, or null: alone on the simple desk, in the light of that name. facts: of the room (facts.js). on: { going(), bare(), first(), still(), level(name), poor(), lost() }; still: the camera has stopped.
 */
export function createScene({ box, first, inside, place, facts, light, look, levels, vision, fast, isFixed, isUsed, on }) {
  const at = { turn: 0, rise: 12, away: 1, spot: null };
  let pace = createPace(levels);
  const motion = createMotion();
  const wanted = { first, inside, light, place };
  /** A place was too much for this machine, or could not be made: from then on he is on the simple desk. */
  let isBare = false;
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
  const camera = createCamera({ at, ground: (from, way) => body?.hit(from, way) ?? null });
  // Nothing goes on by itself for who does not want that.
  if (fast) camera.let = () => {};

  // ─── Made beside the page ───
  let weaver = null;
  let asked = 0;
  const waits = new Map();
  const woven = new Map();
  function ask(key, message) {
    if (woven.has(key)) return woven.get(key);
    if (!weaver) {
      weaver = new Worker(new URL('./weaver.js', import.meta.url), { type: 'module' });
      weaver.onmessage = ({ data }) => {
        const { good, bad } = waits.get(data.id);
        waits.delete(data.id);
        if (data.error) bad(new Error(data.error));
        else good(data);
      };
      weaver.onerror = (event) => {
        for (const { bad } of waits.values()) bad(new Error(event.message || 'the worker of the view real did not start'));
        waits.clear();
      };
    }
    const id = ++asked;
    const answer = new Promise((good, bad) => {
      waits.set(id, { good, bad });
      weaver.postMessage({ id, ...message });
    });
    woven.set(key, answer);
    answer.catch(() => woven.delete(key));
    return answer;
  }
  const bodies = new Map();
  function partsOf(name, isInside, levelName) {
    const { edge, segments, hairs } = LEVELS[levelName];
    const recipe = SHAPES[name];
    return {
      woven: ask(`${name} ${isInside} ${levelName}`, { recipe, inside: isInside, edge, nodes: segments + 1, hairs }),
      body: () => {
        const key = `${name} ${isInside}`;
        if (!bodies.has(key)) bodies.set(key, createBody(recipe, { inside: isInside }));
        return bodies.get(key);
      },
    };
  }

  // ─── Which one, how fine: made again when either is another ───
  const sameAs = (a, b) => a && a.first === b.first && a.inside === b.inside && a.level === b.level && a.place === b.place;
  async function make() {
    while (!isGone) {
      const wants = () => ({ first: wanted.first, inside: wanted.inside, level: pace.level, place: placeNow() });
      const want = wants();
      if (sameAs(now, want)) return;
      const isSame = now && now.level === want.level && now.place === want.place;
      if (stage && now.place !== want.place) {
        // Two rooms are more than a card should have to hold.
        drop();
        now = null;
        on.going();
      }
      const { woven: web, body: bodyOf } = partsOf(want.first, want.inside, want.level);
      const { mesh, hair } = await web;
      if (isGone || !sameAs(wants(), want)) continue;
      const next = bodyOf();
      const level = LEVELS[want.level];
      if (isSame) {
        body = next;
        stage.swap(next, mesh, { hair });
        settle();
      } else {
        const sheet = document.createElement('canvas');
        const given = { canvas: sheet, body: next, level, look: { ...look, flush: 0, gaze: [0, 0] }, makers: MAKERS, mesh, seeds: { hair } };
        let made = null;
        try {
          made = want.place ? await createPlaced({ ...given, place: want.place, size: want.level, facts }) : createStage({ ...given, light: shining.name });
          made.vision(seenIn(vision));
          made.camera.spot = null;
          made.size(size[0], size[1], size[2]);
          if (want.place || !fast) await made.ready();
        } catch (error) {
          made?.dispose();
          made?.renderer.forceContextLoss();
          if (!want.place) throw error;
          console.warn(`view real: ${want.place}: ${error.stack ?? error}`);
          isBare = true;
          on.bare();
          continue;
        }
        // Another one may have been asked for while the card was made ready.
        if (isGone || (want.place && !sameAs(wants(), want))) {
          made.dispose();
          made.renderer.forceContextLoss();
          if (isGone) return;
          continue;
        }
        drop();
        if (made.renderer.getContext().isContextLost()) throw new Error('the card was lost while he was made ready');
        [stage, canvas, body] = [made, sheet, next];
        sheet.addEventListener('webglcontextlost', lost);
        box.append(sheet);
        made.light(shining.name, shining.dim);
        // What changed in the game meanwhile.
        if (made.set?.(facts, { fast: true })) settle();
      }
      const isOther = now?.first !== want.first || now.inside !== want.inside || now.place !== want.place;
      now = want;
      if (isOther) {
        idle = createIdle(next.recipe.seed);
        camera.home(homeOf(), true);
        for (let i = 0; i < 4; i++) motion.release(i);
      }
      Object.assign(stage.camera, at);
      stage.fine(isFixed ? 1 : pace.fine);
      isDirty = true;
      on.first({ ...now });
    }
  }
  /** Where the camera begins: at a place where its own front view is. */
  const homeOf = () => (stage?.rise ? [0, stage.rise] : wanted.first);
  function drop() {
    if (!stage) return;
    canvas.removeEventListener('webglcontextlost', lost);
    stage.dispose();
    stage.renderer.forceContextLoss();
    canvas.remove();
    stage = null;
  }
  function lost() {
    if (isGone) return;
    canvas.remove();
    [stage, now] = [null, null];
    on.lost();
  }
  const remake = () => (making ??= make().catch((error) => on.lost(error)).finally(() => (making = null)));

  // ─── Frames ───
  let size = [1, 1, 1];
  let frame = 0;
  let last = null;
  let drawn = 0;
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
    stage.frame(fast ? 0 : seconds);
    if (fast) stage.frame(0);
    isDirty = false;
    drawn++;
  }
  function onFrame(time) {
    frame = requestAnimationFrame(onFrame);
    if (!stage || making) return void (last = null);
    last ??= time - 16;
    const ms = time - last;
    const isMine = isUsed();
    if (!isMine && ms < ASIDE) return;
    last = time;
    draw(Math.min(0.1, ms / 1000));
    // While light is worked out beside the pictures they say nothing about this machine.
    if (isFixed || fast || !isMine || stage.busy) return;
    if (!pace.frame(ms, at.away)) return;
    if (pace.isPoor && now.place) {
      isBare = true;
      pace = createPace(levels);
      on.bare();
      return void remake();
    }
    if (pace.isPoor) return on.poor();
    if (pace.level === now.level) return stage.fine(pace.fine);
    // The old picture stays as it is until the simpler one is there.
    on.level(pace.level);
    remake();
  }
  remake();
  frame = requestAnimationFrame(onFrame);

  return {
    camera, at,
    first(name) {
      wanted.first = name;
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
    /** The others, made while nothing else is to be done. */
    async ahead() {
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
    get now() { return now && { ...now, light: wanted.light, fine: isFixed ? 1 : pace.fine, ms: pace.ms, drawn }; },
    dispose() {
      isGone = true;
      cancelAnimationFrame(frame);
      weaver?.terminate();
      drop();
    },
  };
}
