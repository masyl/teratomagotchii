import { applyPose, createBody, dirOf, poseNumbers } from '/src/body/index.js';
import { FIRST } from '/src/body/first/index.js';
import { LEVELS } from '/src/views/real/common.js';
import { createStage } from '/src/views/real/stage.js';
import { createHair, createParts, createSkin as plainSkin } from '/src/views/real/standins.js';
import { createSkin } from '/src/views/real/skin/index.js';

/** In the page: one picture of the real skin, for scripts/skin-stills.mjs and scripts/check-real-skin.mjs. */

export const LOOK = { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };
/** The light of a picture, in place of the desk at night. */
export const LIGHTS = {
  lamp: {},
  /** By day: the window is the lamp, wide and white, and all of the sky comes with it. */
  day: { uLampAt: [46, 34, 26], uLampColour: [11, 10.6, 10], uLampWide: 17, uWindowTo: [0.74, 0.5, 0.44], uWindowColour: [0.55, 0.62, 0.72] },
  behind: { uLampAt: [7, 15, -25], uLampColour: [3.2, 2.6, 1.9] },
  /** A dark room, and a flashlight held against his back. */
  torch: { uLampColour: [0.05, 0.045, 0.04], uWindowColour: [0.02, 0.028, 0.044] },
};
const bodies = new Map();
const meshes = new Map();
const kept = (map, key, make) => (map.has(key) ? map : map.set(key, make())).get(key);

export function stageOf({ name, inside = false, level = 'full', light = 'lamp', look = {}, bare = false, size = [1200, 900], ratio = 2, skin = createSkin }) {
  const body = kept(bodies, `${name}${inside}`, () => createBody(FIRST[name], { inside }));
  const mesh = kept(meshes, `${name}${inside}${level}`, () => body.mesh({ edge: LEVELS[level].edge }));
  const stage = createStage({ body, mesh, level: LEVELS[level], look: { ...LOOK, ...look }, makers: bare ? [skin] : [skin, createParts, createHair] });
  for (const [key, value] of Object.entries(LIGHTS[light])) stage.shared[key].value = value;
  stage.size(...size, ratio);
  return { stage, body, mesh };
}

export function drawSkin(shot) {
  const start = performance.now();
  const { stage, body } = stageOf(shot);
  if (shot.light === 'torch') {
    // On the far side of him from the one who looks.
    const back = body.at([shot.turn + 180, 5]);
    stage.look({ torch: { at: back.position.map((v, i) => v - back.normal[i] * 0.4), colour: [420, 340, 240] } });
  }
  Object.assign(stage.camera, { turn: shot.turn, rise: shot.rise, away: shot.away });
  if (shot.dent) {
    const { position, normal } = body.at(shot.dent.at);
    stage.pose({ dents: [{ at: position, normal, deep: shot.dent.deep, wide: 2.6 }] });
  } else stage.pose(shot.pull ?? {});
  if (shot.close) {
    // The stage looks at his middle; what is asked for is brought there by the camera of this picture alone.
    const spot = shot.close.includes('/') ? body.at(shot.close.split('/').map(Number)) : body.at(body.part(shot.close).dir);
    const from = dirOf([shot.turn, shot.rise]);
    const render = stage.renderer.render.bind(stage.renderer);
    stage.renderer.render = (scene, camera) => {
      if (camera.isPerspectiveCamera && Math.abs(camera.fov - 26) < 1e-6 && stage.renderer.getRenderTarget()?.textures?.length === 2) {
        const out = spot.normal.map((v, i) => v * 0.8 + from[i] * 0.45);
        const long = Math.hypot(...out);
        const far = 50 * shot.away;
        camera.position.set(...spot.position.map((v, i) => v + (out[i] / long) * far));
        camera.near = 0.5;
        camera.lookAt(...spot.position);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
      }
      render(scene, camera);
    };
  }
  stage.frame(0);
  const gl = stage.renderer.getContext();
  const picture = stage.renderer.domElement.toDataURL('image/png');
  const error = gl.getError();
  stage.dispose();
  stage.renderer.forceContextLoss();
  return { picture, error, made: Math.round(performance.now() - start) };
}

// ─── For scripts/check-real-skin.mjs ───

const TONES = ['#f3dccb', '#4a2c1e', '#e58f98'];
/** The picture as numbers. */
function read(stage) {
  const gl = stage.renderer.getContext();
  const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const all = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, all);
  return { all, w, h };
}
/** The mean of a square round a place of the picture (0 … 1 each way, up from the bottom), wide: of the picture's height. */
function mean({ all, w, h }, x = 0.5, y = 0.5, wide = 0.06) {
  const sum = [0, 0, 0];
  let n = 0;
  const r = Math.round((wide * h) / 2);
  for (let j = Math.round(y * h) - r; j <= Math.round(y * h) + r; j++) for (let i = Math.round(x * w) - r; i <= Math.round(x * w) + r; i++) {
    const k = (j * w + i) * 4;
    for (let c = 0; c < 3; c++) sum[c] += all[k + c];
    n++;
  }
  return sum.map((v) => v / n);
}
const total = (rgb) => rgb[0] + rgb[1] + rgb[2];
const end = (stage) => {
  stage.dispose();
  stage.renderer.forceContextLoss();
};

/** The black that goes on for longer than a spot of a sum that fails, which is at most ten pixels wide: 1 for each pixel in it. */
function longSlits({ all, w, h }) {
  const isBlack = (at) => all[at * 4] + all[at * 4 + 1] + all[at * 4 + 2] < 9;
  const seen = new Uint8Array(w * h);
  const slits = new Uint8Array(w * h);
  for (let from = 0; from < w * h; from++) {
    if (seen[from] || !isBlack(from)) continue;
    const part = [from];
    seen[from] = 1;
    let [least, most, low, high] = [w, 0, h, 0];
    for (const at of part) {
      const [x, y] = [at % w, Math.floor(at / w)];
      [least, most, low, high] = [Math.min(least, x), Math.max(most, x), Math.min(low, y), Math.max(high, y)];
      for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) {
        const next = j * w + i;
        if (seen[next] || !isBlack(next)) continue;
        seen[next] = 1;
        part.push(next);
      }
    }
    if (Math.max(most - least, high - low) > 14) for (const at of part) slits[at] = 1;
  }
  return slits;
}

export function tonesOf({ name, inside, levels = ['light'] }) {
  const told = [];
  for (const level of levels) {
    const { stage } = stageOf({ name, inside, level, bare: true, size: [640, 480], ratio: 1 });
    for (const tone of TONES) {
      stage.look({ tone });
      stage.frame(0);
      const picture = read(stage);
      // A single pixel that is far from all four beside it, in full green or blue, is a fault of the sums.
      let bad = 0;
      const { all, w, h } = picture;
      const slits = longSlits(picture);
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
        const k = (j * w + i) * 4;
        const beside = Math.max(all[k + 5], all[k - 3], all[k + 1 + w * 4], all[k + 1 - w * 4]);
        // And so is a black one with lit skin close by on all four sides. A slit is empty here, without his parts, and is no fault: it goes on. Ebony is too dark
        // for this to be seen on, but where a sum fails goes by his form, the same in every tone.
        if (all[k + 1] > beside + 110 || (all[k + 2] > all[k] + 90) || (all[k] + all[k + 1] + all[k + 2] === 0 && !slits[j * w + i] && [4, -4, w * 4, -w * 4].every((step) => [1, 2, 3, 4, 5].some((far) => all[k + 1 + step * far] > 40)))) bad++;
      }
      told.push({ level, tone, middle: mean(picture, 0.5, 0.48), bad, error: stage.renderer.getContext().getError() });
    }
    end(stage);
  }
  return told;
}

/** Where a spot of him is in the picture, 0 … 1 each way, up from the bottom. The stage's own camera is known by what it draws with. */
function seenAt(stage, position) {
  let camera = null;
  const { renderer } = stage;
  const render = renderer.render;
  renderer.render = (scene, one) => {
    if (one.isPerspectiveCamera && one.fov === 26) camera = one;
    render.call(renderer, scene, one);
  };
  stage.frame(0);
  renderer.render = render;
  const p = camera.position.clone().set(...position).project(camera);
  return [p.x * 0.5 + 0.5, p.y * 0.5 + 0.5];
}

export function factsOf() {
  const small = { name: 'slumps', bare: true, size: [640, 480], ratio: 1 };
  const facts = {};
  {
    const { stage, body } = stageOf(small);
    stage.frame(0);
    const spot = body.at([4, 24]);
    const place = seenAt(stage, spot.position);
    const red = () => {
      const c = mean(read(stage), ...place, 0.03);
      return { sum: total(c), red: c[0] / c[1] };
    };
    const rest = red();
    const one = read(stage).all;
    stage.frame(0);
    const two = read(stage).all;
    facts.steady = one.reduce((most, v, i) => Math.max(most, Math.abs(v - two[i])), 0);
    const dents = [{ at: spot.position, normal: spot.normal, deep: 0.7, wide: 2.6 }];
    stage.pose({ dents });
    stage.frame(1 / 60);
    const pressed = red();
    stage.pose({ dents: [] });
    stage.frame(1 / 60);
    const after = red();
    stage.frame(30);
    const later = red();
    facts.dent = { rest: rest.sum, pressed: pressed.sum, redRest: rest.red, redPressed: pressed.red, redAfter: after.red, redLater: later.red };

    // Pulled wide, the same spot again: paler, and with less of a grain. The stage goes on looking at his middle, so where it is is asked anew.
    stage.pose({});
    stage.frame(60);
    // From near: from afar there is only the grain of the picture itself.
    const grain = (position) => {
      const before = { ...stage.camera };
      Object.assign(stage.camera, { away: 0.2, spot: position });
      const at = seenAt(stage, position);
      const { all, w, h } = read(stage);
      Object.assign(stage.camera, { spot: null }, before);
      const [x, y] = [Math.round(at[0] * w), Math.round(at[1] * h)];
      let [sum, light] = [0, 0];
      for (let j = y - 14; j <= y + 14; j++) for (let i = x - 14; i <= x + 14; i++) {
        const k = (j * w + i) * 4;
        sum += Math.abs(all[k + 1] * 2 - all[k + 5] - all[k - 3]);
        light += all[k + 1];
      }
      // Of its brightness, in percent: pulled skin is brighter, and all of its grain with it.
      return (100 * sum) / light;
    };
    const slack = { ...red(), grain: grain(spot.position) };
    stage.pose({ wide: 1.35 });
    const there = applyPose([...spot.position], poseNumbers({ wide: 1.35 }, body.box.most[1]));
    const moved = seenAt(stage, there);
    const c = mean(read(stage), ...moved, 0.03);
    facts.pull = { slack, taut: { sum: total(c), red: c[0] / c[1], grain: grain(there) } };
    stage.pose({});

    const sparks = () => {
      const { all, w } = read(stage);
      let n = 0;
      for (let k = w * 4; k < all.length - w * 4; k += 4) if (total([all[k], all[k + 1], all[k + 2]]) > total([all[k + 8], all[k + 9], all[k + 10]]) + 60) n++;
      return n;
    };
    const whole = () => total(mean(read(stage), 0.45, 0.5, 0.25));
    facts.clean = whole();
    facts.drySparks = sparks();
    stage.look({ dirt: 1 });
    stage.frame(0);
    facts.dirt = whole();
    stage.look({ dirt: 0, wet: 1 });
    stage.frame(0);
    facts.wetSparks = sparks();
    end(stage);
  }
  {
    const { stage, body } = stageOf({ ...small, light: 'torch' });
    const tooth = body.part('tooth-under');
    stage.look({ torch: { at: tooth.position.map((v, i) => v - tooth.out[i] * 3.5), colour: [60, 48, 34] } });
    stage.camera.rise = 60;
    stage.frame(0);
    const place = seenAt(stage, tooth.surface);
    const dark = total(mean(read(stage), ...place, 0.015));
    stage.kinds[0].inner.set([]);
    stage.frame(0);
    facts.torch = { dark, plain: total(mean(read(stage), ...place, 0.015)) };
    end(stage);
  }
  {
    // One card for all of it: two skins side by side, then both gone, twice.
    const { stage, body, mesh } = stageOf(small);
    const inked = createBody({ ...FIRST.slumps, surface: { ...FIRST.slumps.surface, marks: [{ line: [[-10, 5], [20, 5]], wide: 0.6, ink: '#20306a', left: 1 }] } });
    const place = seenAt(stage, body.at([5, 5]).position);
    const plain = total(mean(read(stage), ...place, 0.01));
    const { geometries, textures } = stage.renderer.info.memory;
    for (let i = 0; i < 2; i++) {
      stage.swap(inked);
      stage.pose({});
      stage.frame(0);
      if (!i) facts.marked = { plain, ink: total(mean(read(stage), ...place, 0.01)) };
      stage.swap(body, mesh);
      stage.pose({});
      stage.frame(0);
    }
    facts.both = Math.abs(total(mean(read(stage), ...place, 0.01)) - plain) < 1 ? 0 : 1;
    const now = stage.renderer.info.memory;
    const more = { geometries: now.geometries - geometries, textures: now.textures - textures };
    facts.left = { ...more, error: stage.renderer.getContext().getError() };
    end(stage);
  }
  facts.shots = Object.keys(FIRST).flatMap((name) => ['lamp', 'day', 'behind'].map((light) => drawSkin({ name, light, turn: light === 'day' ? 20 : 0, rise: 14, away: 1, look: {}, size: [1000, 750] }).picture));
  return facts;
}

/**
 * What a frame costs with the skin alone on the stage, and with the stand-in in its place: the desk, the shadows, the light that spreads and the plainest skin there can be.
 * And with the skin without its down. They take turns, frame by frame, so that whatever else the card is doing falls on all of them. Told: the middle one, and the quiet tenth, which others disturb least.
 */
export function benchSkin() {
  const rows = [];
  const smooth = (at) => {
    const skin = createSkin(at);
    if (skin.object.children[1]) skin.object.children[1].visible = false;
    return skin;
  };
  const pixel = new Uint8Array(4);
  for (const level of ['full', 'middle', 'light']) for (const ratio of [1, 2]) for (const [where, away, wet] of [['all of him', 1, 0], ['close', 0.12, 0], ['close and wet', 0.12, 0.8]]) {
    const three = [plainSkin, createSkin, smooth].map((skin) => {
      const { stage } = stageOf({ name: 'slumps', bare: true, level, size: [1280, 800], ratio, skin, look: { wet } });
      stage.camera.away = away;
      return { stage, gl: stage.renderer.getContext(), times: [] };
    });
    for (let i = 0; i < 130; i++) for (const { stage, gl, times } of three) {
      const from = performance.now();
      stage.pose({ breath: (i % 10) / 10 });
      stage.frame(1 / 60);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      // The first ones make the maps and the shaders.
      if (i >= 10) times.push(performance.now() - from);
    }
    const size = `${three[1].gl.drawingBufferWidth} × ${three[1].gl.drawingBufferHeight}`;
    const [plain, real, bald] = three.map(({ times }) => times.sort((a, b) => a - b));
    for (const { stage } of three) end(stage);
    const told = (at) => `${real[at].toFixed(1)} ms (without down ${bald[at].toFixed(1)}, stand-in ${plain[at].toFixed(1)})`;
    rows.push(`${level}, ${size}, ${where}: middle ${told(60)}; quiet ${told(12)}`);
  }
  return rows;
}
