import * as THREE from 'three';
import { clamp } from '../util/math.js';
import { DEFAULT_MODE, EASE_SECONDS, VISION_MODES } from './modes.js';
import { VISION_LOOK_GLSL } from './visionLook.glsl.js';

/** How Toma sees (ARCHITECTURE §11). `mode` is the mode asked for; the picture eases to it. */
export function createVision({ settings, events }) {
  const modes = Object.keys(VISION_MODES);
  const stored = settings.get('vision');

  /** A mode as ten numbers: the matrix row by row, then the saturation. */
  const numbers = (mode) => [...VISION_MODES[mode].matrix.flat(), VISION_MODES[mode].saturation];
  const uniforms = { uVisionMatrix: { value: new THREE.Matrix3() }, uVisionSaturation: { value: 1 } };
  let shown;
  const show = (values) => {
    shown = values;
    uniforms.uVisionMatrix.value.set(...values.slice(0, 9)); // set() takes rows
    uniforms.uVisionSaturation.value = values[9];
  };

  let from;
  let elapsed = EASE_SECONDS;

  const vision = {
    modes,
    mode: modes.includes(stored) ? stored : DEFAULT_MODE,
    set(mode) {
      if (!modes.includes(mode) || mode === vision.mode) return;
      vision.mode = mode;
      from = shown;
      elapsed = 0;
      settings.set('vision', mode);
      events.emit('vision', { mode });
    },
    cycle: () => vision.set(modes[(modes.indexOf(vision.mode) + 1) % modes.length]),
    chunk: { uniforms, glsl: VISION_LOOK_GLSL },
    update(dt) {
      if (elapsed >= EASE_SECONDS || dt <= 0) return;
      elapsed += dt;
      const t = clamp(elapsed / EASE_SECONDS);
      const eased = t * t * (3 - 2 * t);
      const to = numbers(vision.mode);
      show(to.map((v, i) => from[i] + (v - from[i]) * eased));
    },
  };
  show(numbers(vision.mode));
  return vision;
}
