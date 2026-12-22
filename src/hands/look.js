import * as THREE from 'three';
import { displayColor, PALETTE } from '../palette.js';
import { createForearm } from './forearm.js';
import { HAND_LOOK_GLSL } from './handLook.glsl.js';
import { createHandMaterial } from './handMaterial.js';

/**
 * The look of Toma's hands (ARCHITECTURE §6.3): flat near-white, crisp pixels, a thin dark outline,
 * dithered tones, a slight tint from the scene's light, forearms that dissolve.
 */
export function createHandLook(game) {
  const { camera } = game;

  // Shared by both hands and both forearms.
  const material = {
    uLight: { value: new THREE.Vector3(-0.4, 0.8, 0.45).normalize() },
    uAmbient: { value: 0.55 },
    uFacing: { value: 0.45 },
    uLift: { value: new THREE.Vector3(1.8, 0.6, 8) },
    uEdgeFade: { value: new THREE.Vector2(0.01, 0.1) },
    uNearFade: { value: new THREE.Vector2(4, 10) },
  };
  const chunk = {
    glsl: HAND_LOOK_GLSL,
    uniforms: {
      uHandLit: { value: displayColor(PALETTE.hand) },
      uHandShade: { value: displayColor(PALETTE.handShade) },
      uHandDark: { value: displayColor(PALETTE.handDark) },
      uHandInk: { value: displayColor(PALETTE.ink) },
      uHandTint: { value: new THREE.Color(1, 1, 1) },
      uHandTones: { value: new THREE.Vector4(0.8, 0.7, 0.09, 0.25) },
      uHandLines: { value: new THREE.Vector4(0.35, 0.12, 0.4, 1) },
      uHandContact: { value: new THREE.Vector2(0.35, 0.9) },
      uHandPixel: {
        get value() {
          return (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / game.pipeline.sizes.hand[1];
        },
      },
    },
  };
  const u = chunk.uniforms;

  // The live numbers: each entry reads and writes its uniform (colours as '#rrggbb').
  const params = {
    /** Forearm, cm from the wrist: solid until fadeStart, gone at fadeEnd (sooner near the screen edge). */
    fadeStart: 9,
    fadeEnd: 28,
    /** When the screen edge comes first: the part of the visible arm that stays solid. */
    fadeShare: 0.5,
    /** The arm is gone this far from the screen edge, in half screens. */
    edgeInset: 0.03,
    /** An arm is never shorter than this, cm: near the edge it leaves the screen while it dissolves. */
    fadeLeast: 13,
  };
  const number = (name, holder, key) =>
    Object.defineProperty(params, name, { enumerable: true, get: () => holder[key], set: (v) => void (holder[key] = v) });
  const colour = (name, uniform) =>
    Object.defineProperty(params, name, {
      enumerable: true,
      get: () => `#${uniform.value.clone().convertSRGBToLinear().getHexString()}`,
      set: (hex) => void uniform.value.copy(displayColor(hex)),
    });
  colour('lit', u.uHandLit);
  colour('shade', u.uHandShade);
  colour('dark', u.uHandDark);
  colour('outline', u.uHandInk);
  number('outlineOn', u.uHandLines.value, 'w'); // 1 or 0
  number('shadeBelow', u.uHandTones.value, 'x'); // light 0..1
  number('darkBelow', u.uHandTones.value, 'y');
  number('ditherWidth', u.uHandTones.value, 'z');
  number('tintAmount', u.uHandTones.value, 'w');
  number('depthStep', u.uHandLines.value, 'x'); // cm
  number('creaseDepth', u.uHandLines.value, 'y'); // cm
  number('occlusionSlack', u.uHandLines.value, 'z'); // cm
  number('contactShade', u.uHandContact.value, 'x');
  number('contactRadius', u.uHandContact.value, 'y'); // cm
  number('ambient', material.uAmbient, 'value');
  number('facingShade', material.uFacing, 'value');
  number('wristLift', material.uLift.value, 'x'); // drawn nearer at the wrist, cm …
  number('armLift', material.uLift.value, 'y'); // … more per cm toward the elbow …
  number('liftMost', material.uLift.value, 'z'); // … up to this
  number('edgeStart', material.uEdgeFade.value, 'x'); // half screens from the edge: 0 here …
  number('edgeEnd', material.uEdgeFade.value, 'y'); // … solid here
  number('nearStart', material.uNearFade.value, 'x'); // cm from the camera
  number('nearEnd', material.uNearFade.value, 'y');

  // A hand and its forearm share one depth bias, or a raised one would cut the wrist with a line.
  const bias = { left: { value: 0 }, right: { value: 0 } };
  const ofSide = (side) => ({ ...material, uDepthBias: bias[side], uSide: { value: side === 'left' ? 1 : 2 } });

  return {
    chunk,
    params,
    createMaterial: (side) => createHandMaterial(ofSide(side)),
    createForearm: (side) =>
      createForearm(side, {
        material: createHandMaterial(ofSide(side), { forearm: true }),
        camera,
        params,
      }),
    /** Any of: `direction` world vector to the light, `tint` '#rrggbb', `ambient` 0..1. */
    setLight({ direction, tint, ambient }) {
      if (direction) material.uLight.value.fromArray(direction).normalize();
      if (ambient !== undefined) material.uAmbient.value = ambient;
      if (tint) {
        // Only the hue: a dim light tints the hands, it does not darken them.
        const c = u.uHandTint.value.copy(displayColor(tint));
        c.multiplyScalar(1 / Math.max(c.r, c.g, c.b, 1e-3));
      }
    },
  };
}
