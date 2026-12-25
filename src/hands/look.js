import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { displayColor } from '../render/displayColor.js';
import { HAND_LOOK_GLSL } from './handLook.glsl.js';
import { createHandMaterial } from './handMaterial.js';
import { clamp, lerp } from '../util/math.js';

const _ray = new THREE.Vector3();
const _from = new THREE.Vector3();

/**
 * The look of Toma's hands (ARCHITECTURE §6.3): flat, in the player's skin colour, crisp pixels, a thin dark outline,
 * dithered tones, a slight tint from the scene's light, and a hand that dissolves at the wrist.
 */
export function createHandLook(game) {
  const { camera } = game;

  // Shared by both hands.
  const material = {
    uLight: { value: new THREE.Vector3(-0.4, 0.8, 0.45).normalize() },
    uAmbient: { value: 0.55 },
    uFacing: { value: 0.45 },
    uLampAt: { value: new THREE.Vector3(0, 100, 0) },
    uLampDown: { value: new THREE.Vector3(0, -1, 0) },
    uLampCone: { value: new THREE.Vector4(0, 1, 0, 25) },
    uLift: { value: new THREE.Vector2(1.8, 0.6) },
    uWristFade: { value: new THREE.Vector2(-3, 3.5) },
  };
  const chunk = {
    glsl: HAND_LOOK_GLSL,
    uniforms: {
      uHandLit: { value: new THREE.Color() },
      uHandShade: { value: new THREE.Color() },
      uHandDark: { value: new THREE.Color() },
      uHandInk: { value: new THREE.Color() },
      uHandTint: { value: new THREE.Color(1, 1, 1) },
      uHandLampTint: { value: new THREE.Color(1, 1, 1) },
      uHandRoom: { value: 1 },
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
  let room = 1;
  let luma = 1;
  /** A dark skin loses little of its light out of the lamp's, or its fingers would run together. */
  const dim = () => void (u.uHandRoom.value = room + (1 - room) * THREE.MathUtils.clamp(1 - luma / 0.45, 0, 1));
  const wear = ({ base, dark, deep }) => {
    u.uHandLit.value.copy(displayColor(base));
    u.uHandShade.value.copy(displayColor(dark));
    u.uHandDark.value.copy(displayColor(deep));
    // On a dark skin the ink goes toward black, or the lines between the fingers sink into it.
    const { r, g, b } = u.uHandLit.value;
    luma = 0.299 * r + 0.587 * g + 0.114 * b;
    u.uHandInk.value.copy(displayColor(PALETTE.ink)).multiplyScalar(THREE.MathUtils.clamp((luma - 0.12) / 0.24, 0.2, 1));
    dim();
  };
  wear(game.skin.shades);
  game.events.on('skin', ({ shades }) => wear(shades));

  // The live numbers: each entry reads and writes its uniform (colours as '#rrggbb').
  const params = {
    /** A hand seen from its heel: gone this far under the wrist on the screen, over this length, cm. */
    heelEnd: 1.5,
    frontLength: 4.5,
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
  Object.defineProperty(params, 'room', { enumerable: true, get: () => room, set: (v) => ((room = v), dim()) }); // brightness out of the lamp's light
  number('lampStrength', material.uLampCone.value, 'z'); // 0..1
  number('wristLift', material.uLift.value, 'x'); // drawn nearer at the wrist, cm …
  number('liftSlope', material.uLift.value, 'y'); // … and more per cm past it
  number('wristStart', material.uWristFade.value, 'x'); // cm past the wrist: solid until here …
  number('wristEnd', material.uWristFade.value, 'y'); // … gone here

  const makeFront = () => ({ uWrist: { value: new THREE.Vector3() }, uWristDown: { value: new THREE.Vector3(0, -1, 0) }, uWristFront: { value: new THREE.Vector3(0, 1, 0) } });
  const front = { left: makeFront(), right: makeFront() };


  const look = {
    chunk,
    params,
    createMaterial: (side) => createHandMaterial({ ...material, ...front[side], uDepthBias: { value: 0 }, uSide: { value: side === 'left' ? 1 : 2 } }),
    /**
     * Every frame, all in the world: `wrist`, the way the hand points (`forward`, length 1) and the point it comes `from`. A heel turned to
     * the eye hides what is past it: the more it is, the more the hand ends in a front across the screen, under the wrist.
     */
    fadeWrist(side, { wrist, forward, from }) {
      const { uWrist, uWristDown, uWristFront } = front[side];
      const ray = _ray.setFromMatrixPosition(camera.matrixWorld).sub(wrist).negate().normalize();
      const facing = clamp(forward.dot(ray)); // 1: the hand points straight away from the eye
      const t = clamp((facing - 0.1) / 0.5);
      const weight = t * t * (3 - 2 * t);
      const down = uWristDown.value.copy(forward).negate().addScaledVector(_from.subVectors(from, wrist).normalize(), 0.4 * facing);
      down.addScaledVector(ray, -down.dot(ray)).normalize();
      uWrist.value.copy(wrist);
      uWristFront.value.set(lerp(params.wristEnd, params.heelEnd, weight), params.frontLength, weight);
    },
    /**
     * Any of: `direction` world vector to the light, `tint` '#rrggbb', `ambient` 0..1, `room` the hands'
     * brightness in that light, 0..1, and `lamp`, any of { position, target, angle, penumbra, tint, strength }:
     * a cone of light in the world (angle: half of it, degrees) in which the hands have their full brightness.
     */
    setLight({ direction, tint, ambient, room: brightness, lamp }) {
      // Only the hue: a dim light tints the hands, `room` darkens them.
      const hue = (uniform, hex) => {
        const c = uniform.value.copy(displayColor(hex));
        c.multiplyScalar(1 / Math.max(c.r, c.g, c.b, 1e-3));
      };
      if (direction) material.uLight.value.fromArray(direction).normalize();
      if (ambient !== undefined) material.uAmbient.value = ambient;
      if (tint) hue(u.uHandTint, tint);
      if (brightness !== undefined) params.room = brightness;
      if (!lamp) return;
      const { uLampAt, uLampDown, uLampCone } = material;
      if (lamp.position) uLampAt.value.fromArray(lamp.position);
      if (lamp.position && lamp.target) {
        uLampDown.value.fromArray(lamp.target).sub(uLampAt.value);
        uLampCone.value.w = uLampDown.value.length();
        uLampDown.value.normalize();
      }
      if (lamp.angle !== undefined) {
        const angle = THREE.MathUtils.degToRad(lamp.angle);
        uLampCone.value.x = Math.cos(angle);
        uLampCone.value.y = Math.cos(angle * (1 - (lamp.penumbra ?? 0)));
      }
      if (lamp.tint) hue(u.uHandLampTint, lamp.tint);
      if (lamp.strength !== undefined) uLampCone.value.z = lamp.strength;
    },
  };

  // While a close-up is open the hands are in its light (ARCHITECTURE §10.2); what the room's becomes meanwhile is kept for later.
  const shine = look.setLight;
  const LIT = [...Object.values(material), u.uHandTint, u.uHandLampTint];
  let roomLight = null;
  const lightNow = () => ({ values: LIT.map(({ value }) => value.clone?.() ?? value), room });
  const putLight = ({ values, room: brightness }) => {
    LIT.forEach((uniform, i) => (uniform.value.copy ? uniform.value.copy(values[i]) : (uniform.value = values[i])));
    params.room = brightness;
  };
  look.setLight = (light) => {
    if (!roomLight) return shine(light);
    const own = lightNow();
    putLight(roomLight);
    shine(light);
    roomLight = lightNow();
    putLight(own);
  };
  /** The light of a close-up, as for setLight, or null: the room's again. */
  look.setCloseupLight = (light) => {
    if (roomLight) putLight(roomLight);
    roomLight = light ? lightNow() : null;
    if (light) shine(light);
  };
  return look;
}
