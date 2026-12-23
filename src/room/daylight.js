import * as THREE from 'three';
import { pixelTexture, repaint } from '../util/pixelTexture.js';
import { clamp, lerp } from '../util/math.js';
import { WINDOW } from './plan.js';
import { STOPPED } from './shade.js';
import { wireAt } from './wire.js';

/**
 * The daylight of the bedroom by the time of day (ARCHITECTURE §10.1): what is seen through the panes, the light of the sky
 * that comes in at the window and is thrown back by the room, and the sun, which falls through the panes and nowhere else.
 */

/**
 * The day, by hour; between two of them everything is mixed. `sky`: from the top down to the roofs. `house`: the near roofs
 * and the far ones. `lit`: the share of the windows over there with a light in them. `sun` and `day` (the light of the sky): colour and strength.
 * From 21 h to 5 h no light at all comes in: the room has its own only.
 */
const DAY = [
  { at: 0, sky: ['#0e1226', '#141a36', '#20264a'], house: ['#0c0d1a', '#15172c'], lit: 0.08, stars: 1, sun: ['#ffad7a', 0], day: ['#5a6ab0', 0] },
  { at: 5, sky: ['#10152c', '#1a2144', '#2c3058'], house: ['#0e0f1e', '#181a32'], lit: 0.08, stars: 1, sun: ['#ffad7a', 0], day: ['#5a6ab0', 0] },
  { at: 5.6, sky: ['#26315c', '#54507c', '#a06c7c'], house: ['#17182c', '#2a2b48'], lit: 0.25, stars: 0.3, sun: ['#ff9a6a', 0], day: ['#8088c4', 0.22] },
  { at: 6.2, sky: ['#4a62a0', '#a88cae', '#f2a88a'], house: ['#2a2a42', '#4c4a68'], lit: 0.3, stars: 0, sun: ['#ff9c70', 0.55], day: ['#b4a4d0', 0.42] },
  { at: 7.2, sky: ['#4c7ec4', '#94b2da', '#f0cca4'], house: ['#3e3c50', '#6c6a84'], lit: 0.1, stars: 0, sun: ['#ffc48a', 0.8], day: ['#c4cce8', 0.68] },
  { at: 9, sky: ['#3c84d0', '#6aaee4', '#b4d8ec'], house: ['#5c4a4c', '#7c7688'], lit: 0, stars: 0, sun: ['#ffe2b4', 1], day: ['#d4e2f6', 0.88] },
  { at: 12, sky: ['#4090e0', '#6cb4ee', '#b0dcf6'], house: ['#6e5650', '#8e8488'], lit: 0, stars: 0, sun: ['#fff2dc', 1.1], day: ['#e2ecf8', 1] },
  { at: 15.5, sky: ['#4a8cce', '#80b2dc', '#dccfae'], house: ['#6a5450', '#8a7c80'], lit: 0, stars: 0, sun: ['#ffdca0', 1], day: ['#e4e2e8', 0.86] },
  { at: 17, sky: ['#5c80bc', '#bca4b8', '#f8c08a'], house: ['#48404e', '#7a7084'], lit: 0.1, stars: 0, sun: ['#ffb468', 0.9], day: ['#d8c4cc', 0.62] },
  { at: 18, sky: ['#40508e', '#a07098', '#f48c5c'], house: ['#2c2840', '#544a66'], lit: 0.4, stars: 0, sun: ['#ff8848', 0.7], day: ['#b494b8', 0.4] },
  { at: 18.8, sky: ['#2c3666', '#604f80', '#bc6c6c'], house: ['#1c1a2e', '#383450'], lit: 0.6, stars: 0.1, sun: ['#ff7840', 0], day: ['#7c74ac', 0.2] },
  { at: 20, sky: ['#181e40', '#262c58', '#443e68'], house: ['#121224', '#20203a'], lit: 0.7, stars: 0.6, sun: ['#ff7840', 0], day: ['#5a62a4', 0.07] },
  { at: 21, sky: ['#121730', '#1a2144', '#2c3058'], house: ['#0e0f1e', '#181a32'], lit: 0.6, stars: 1, sun: ['#ffad7a', 0], day: ['#5a6ab0', 0] },
  { at: 24, sky: ['#0e1226', '#141a36', '#20264a'], house: ['#0c0d1a', '#15172c'], lit: 0.08, stars: 1, sun: ['#ffad7a', 0], day: ['#5a6ab0', 0] },
];

/** In three's units at 1 cm, for a strength of 1. */
const SUN_LIGHT = 4.2;
const SKY_LIGHT = 300;
const BOUNCE_LIGHT = 1.5;

/** What a lightning far away adds to the view, and to the light of the sky. */
const FLASH = { view: 1, light: 0.35 };

/** The sun is up from one to the other, at most this high (degrees), and goes from before the desk to behind Toma. */
const SUN = { rise: 5.5, set: 18.6, highest: 48, from: -22, to: 38 };
/** How far off the sun stands, cm. */
const FAR = 4000;
/** The panes, in the frame of the window's wall. */
const PANE = -WINDOW.deep + 3;

const color = new THREE.Color();
export const mix = (a, b, t) => `#${color.set(a).convertLinearToSRGB().lerp(new THREE.Color(b).convertLinearToSRGB(), t).convertSRGBToLinear().getHexString()}`;

/** The daylight at an hour (0..24): { sky, house, lit, stars, sun, day, toSun }; `toSun` points at the sun, in the room's frame. */
export function daylightAt(hour) {
  const next = Math.max(1, DAY.findIndex(({ at }) => at > hour));
  const [a, b] = [DAY[next - 1], DAY[next]];
  const t = clamp((hour - a.at) / (b.at - a.at));
  const light = ([ca, sa], [cb, sb]) => ({ color: mix(ca, cb, t), strength: lerp(sa, sb, t) });
  const u = clamp((hour - SUN.rise) / (SUN.set - SUN.rise));
  const height = THREE.MathUtils.degToRad(Math.sin(u * Math.PI) * SUN.highest);
  const side = THREE.MathUtils.degToRad(lerp(SUN.from, SUN.to, u));
  return {
    sky: a.sky.map((hex, i) => mix(hex, b.sky[i], t)),
    house: a.house.map((hex, i) => mix(hex, b.house[i], t)),
    lit: lerp(a.lit, b.lit, t),
    stars: lerp(a.stars, b.stars, t),
    sun: light(a.sun, b.sun),
    day: light(a.day, b.day),
    toSun: [-Math.cos(height) * Math.cos(side), Math.sin(height), Math.cos(height) * Math.sin(side)],
  };
}

/** The picture behind the panes, cm and cm per block of 2 x 2 texels; the middle of it in the frame of the wall. */
const VIEW = { size: [110, 84], cm: 2, at: [(WINDOW.x[0] + WINDOW.x[1]) / 2, (WINDOW.y[0] + WINDOW.y[1]) / 2 - 6, -WINDOW.deep - 16] };
const BESIDE = 90;
/** Where the eye of the desk is, in the frame of the wall: the sun shows in the picture where it stands for it. */
const EYE = [-44, 36, 125];

function drawView({ sky, house, lit, stars, sun, toSun }) {
  const [w, h] = VIEW.size;
  return (fine, rng) => {
    const put = (x, y, tone, across = 1, down = 1) => fine(Math.floor(x) * 2, Math.floor(y) * 2, tone, across * 2, down * 2);
    const rows = 9;
    for (let i = 0; i < rows; i++) {
      const u = (i / (rows - 1)) * 2;
      put(0, i * 7, mix(sky[Math.min(1, Math.floor(u))], sky[Math.min(1, Math.floor(u)) + 1], u - Math.min(1, Math.floor(u))), w, h - i * 7);
    }
    for (let i = 0; i < 46; i++) {
      const [x, y, faint] = [rng() * w, rng() * 52, rng()];
      if (faint < stars) put(x, y, faint < 0.35 ? '#e8e6f4' : '#7c84b4');
    }
    if (stars > 0.5) for (const [x, y, n] of [[84, 14, 5], [83, 15, 7], [83, 16, 7], [83, 17, 7], [84, 18, 5]]) put(x, y, x + n > 89 ? '#e6e2cc' : '#f4f0dc', n, 1);
    // The sun, where a look from the desk finds it.
    const [dx, dy, dz] = [-toSun[2], toSun[1], toSun[0]]; // in the frame of the wall
    const reach = (VIEW.at[2] - EYE[2]) / dz;
    const [sx, sy] = [(EYE[0] + dx * reach - VIEW.at[0]) / VIEW.cm + w / 2, (VIEW.at[1] - EYE[1] - dy * reach) / VIEW.cm + h / 2];
    if (sun.strength > 0.05) for (const [y, half] of [[-3, 1], [-2, 2], [-1, 3], [0, 3], [1, 3], [2, 2], [3, 1]]) put(sx - half, sy + y, mix(sun.color, '#fff8e0', 0.55), 2 * half + 1, 1);
    for (const [x, y, n] of [[12, 15, 20], [20, 17, 22], [64, 26, 26], [58, 28, 18]]) put(x, y, mix(mix(sky[1], sky[2], 0.5), stars > 0.5 ? sky[2] : '#ffffff', 0.35), n, 1);
    // Two rows of houses: a gable each, and windows, some with somebody behind them.
    for (const [tone, base, step] of [[house[1], 61, 19], [house[0], 70, 25]]) {
      for (let x = -6; x < w; x += step) {
        const top = base - Math.floor(rng() * 7);
        const half = Math.floor(step / 2);
        for (let k = 0; k < half; k++) put(x + half - k, top - 6 + Math.floor(k / 1.6), tone, 2 * k + 1, 1);
        put(x, top, tone, step, h - top);
        put(x + 4, top - 7, tone, 2, 6);
        const [dark, edge] = [mix(tone, '#101020', 0.45), mix(tone, sky[2], 0.18)];
        for (let k = 0; k < half; k++) fine((x + half - k) * 2, (top - 6 + Math.floor(k / 1.6)) * 2, edge, 2, 1); // the light on the roof
        for (const at of [4, 11]) {
          const on = rng() < lit;
          put(x + at, top + 5, on ? '#e8b868' : dark, 3, 4);
          fine((x + at) * 2 + 3, (top + 5) * 2, on ? '#9a6a3c' : edge, 1, 8);
          fine((x + at) * 2, (top + 5) * 2 + 3, on ? '#9a6a3c' : edge, 6, 1);
        }
        // The far ones have an aerial.
        if (tone === house[1]) {
          fine((x + step - 5) * 2, (top - 9) * 2, dark, 1, 14);
          for (const [dy, n] of [[0, 7], [3, 5]]) fine((x + step - 5) * 2 - (n >> 1), (top - 9) * 2 + dy, dark, n, 1);
        }
      }
    }
    put(0, 80, mix(house[0], '#101020', 0.4), w, 4);
    // The wire from house to house, where the birds sit (weather.js).
    const line = mix(house[0], '#101020', 0.55);
    for (let x = 0; x < w * 2; x++) fine(x, (VIEW.at[1] - wireAt(VIEW.at[0] + x - w)) + h, line);
  };
}

/** What the sun's rays meet on their way in, on the plane of the panes: black but for the glass. `cm` per texel. */
const MASK = { cm: 2, size: [512, 512], at: [(WINDOW.x[0] + WINDOW.x[1]) / 2, 170] };
const mask = () =>
  pixelTexture({
    size: MASK.size,
    draw(put) {
      const [w, h] = MASK.size;
      put(0, 0, '#000000', w, h);
      const { x: [x0, x1], y: [y0, y1] } = WINDOW;
      const middle = (x0 + x1) / 2;
      const rail = y0 + (y1 - y0) * 0.68;
      const glass = (xa, xb, ya, yb) => put((xa - MASK.at[0]) / MASK.cm + w / 2, (MASK.at[1] - yb) / MASK.cm + h / 2, '#ffffff', Math.round((xb - xa) / MASK.cm), Math.round((yb - ya) / MASK.cm));
      for (const [xa, xb] of [[x0 + 4, middle - 4], [middle + 4, x1 - 4]]) for (const [ya, yb] of [[y0 + 4, rail - 1], [rail + 1, y1 - 4]]) glass(xa, xb, ya, yb);
    },
  });

/**
 * → { view, lights, show(state, on), flash(amount), place() }. `view` and `lights` are in the frame of the window's wall. The lights are
 * always there, dark at night: another number of lights would compile every material again.
 */
export function createDaylight() {
  let texture = null;
  const paint = (state) => {
    const draw = drawView(state);
    if (texture) repaint(texture, { seed: 15, draw });
    else texture = pixelTexture({ size: VIEW.size.map((n) => n * 2), seed: 15, draw });
  };
  paint(daylightAt(0));
  const [w, h] = VIEW.size.map((n) => n * VIEW.cm);
  // It goes on past the end by the desk, from its beginning again: for a look along the wall, from the bed.
  const plane = new THREE.PlaneGeometry(w + BESIDE, h).translate(BESIDE / 2, 0, 0);
  const { uv, position } = plane.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, position.getX(i) / w + 0.5);
  const view = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: texture }));
  view.name = 'outside';
  view.position.fromArray(VIEW.at);

  // The sun is a spot light from afar with a picture in its way (`map`): three.js looks the picture up through the matrix of the
  // light's shadow, shadows or not. Here that matrix lays the picture on the plane of the panes, and not across the beam.
  const sun = new THREE.SpotLight('#ffffff', 0, 0, 0.3, 0, 0);
  sun.map = mask();
  sun.shadow.updateMatrices = () => {};
  sun.name = 'sun';
  // The sky: from behind the panes, so that the wall around the window and the frames stay dark against it.
  const day = new THREE.PointLight('#ffffff', 0, 0, STOPPED.sky);
  day.name = 'sky-light';
  day.position.set(VIEW.at[0], VIEW.at[1] + 6, -WINDOW.deep - 8);
  const bounce = new THREE.HemisphereLight('#ffffff', '#ffffff', 0);

  const local = new THREE.Matrix4();
  let shown = [1, 0]; // how bright the view is, and the light of the sky, without lightning
  return {
    view,
    lights: [sun, sun.target, day, bounce],
    /** `on`: whether it comes into the room at all; the view shows the hour either way. */
    show(state, on) {
      paint(state);
      const [x, y, z] = [-state.toSun[2], state.toSun[1], state.toSun[0]].map((v) => v * FAR); // from the room's frame to the wall's
      sun.position.set(MASK.at[0] + x, 60 + y, PANE + z);
      sun.target.position.set(MASK.at[0], 60, PANE);
      sun.color.set(state.sun.color);
      sun.intensity = on ? state.sun.strength * SUN_LIGHT : 0;
      day.color.set(state.day.color);
      shown = [1 + 0.55 * state.day.strength, on ? state.day.strength * SKY_LIGHT : 0]; // by day the view is brighter than anything in the room
      day.intensity = shown[1];
      view.material.color.setScalar(shown[0]);
      bounce.color.set(state.day.color);
      bounce.groundColor.set(mix(state.day.color, '#a07858', 0.5));
      bounce.intensity = on ? state.day.strength * BOUNCE_LIGHT : 0;
      // A point of the wall's frame → where the ray from the sun through it meets the panes → that place of the picture.
      const { x: sx, y: sy, z: sz } = sun.position;
      const [kx, ky] = [1 / (MASK.size[0] * MASK.cm), 1 / (MASK.size[1] * MASK.cm)];
      const [ox, oy] = [0.5 - MASK.at[0] * kx, 0.5 - MASK.at[1] * ky];
      const d = PANE - sz; // meet = s + (p − s) · d / (p.z − s.z), so w = p.z − s.z
      local.set(
        kx * d, 0, kx * sx + ox, -kx * sx * PANE - ox * sz,
        0, ky * d, ky * sy + oy, -ky * sy * PANE - oy * sz,
        0, 0, 0.5, -0.5 * sz,
        0, 0, 1, -sz,
      );
      this.place();
    },
    /** The light of a lightning, 0 to 1. `on`: whether it comes in. */
    flash(amount, on) {
      view.material.color.setScalar(shown[0] + FLASH.view * amount);
      day.intensity = shown[1] + (on ? FLASH.light * SKY_LIGHT * amount : 0);
    },
    /** After the room moved, or the sun. */
    place() {
      view.parent?.updateWorldMatrix(true, false);
      if (view.parent) sun.shadow.matrix.copy(view.parent.matrixWorld).invert().premultiply(local);
    },
  };
}
