import { createBody, dirOf } from '/src/body/index.js';
import { FIRST } from '/src/body/first/index.js';
import { LEVELS } from '/src/views/real/common.js';
import { createStage } from '/src/views/real/stage.js';
import { createHair, createParts } from '/src/views/real/standins.js';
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
  } else stage.pose({});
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
