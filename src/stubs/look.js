import * as THREE from 'three';
import { HANDS_LAYER } from '../render/layers.js';

/** Stub hand look: white hands in two flat tones, a plain cylinder as the forearm, no outline. */

const VERTEX = /* glsl */ `
uniform float uDepthBias;
out vec3 vNormal;
out float vDepth;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vNormal = transpose(inverse(mat3(modelMatrix))) * normal; // the forearm is stretched
  vDepth = -view.z - uDepthBias;
  gl_Position = projectionMatrix * view;
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uLight;
in vec3 vNormal;
in float vDepth;
out vec4 outHand;
void main() {
  outHand = vec4(clamp(dot(normalize(vNormal), uLight) * 0.5 + 0.5, 0.0, 1.0), 1.0, vDepth, 1.0);
}`;

const CHUNK = /* glsl */ `
vec4 handLook(vec2 handPx, float sceneDepth) {
  vec4 h = handTexel(handPx);
  if (h.a < 0.5 || h.b > sceneDepth + 0.4) return vec4(0.0);
  return vec4(vec3(h.r > 0.62 ? 1.0 : 0.8), 1.0);
}`;

const UP = new THREE.Vector3(0, 1, 0);

export function createHandLook({ settings, events }) {
  const uLight = { value: new THREE.Vector3(-0.4, 0.8, 0.45).normalize() };
  const createMaterial = () =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { uDepthBias: { value: 0 }, uLight },
      blending: THREE.NoBlending, // the target holds data, not colour
    });
  const arms = [];
  let forearms = settings.get('forearms') !== false;
  return {
    get forearms() {
      return forearms;
    },
    setForearms(on) {
      if (!!on === forearms) return;
      forearms = !!on;
      for (const arm of arms) arm.visible = forearms;
      settings.set('forearms', forearms);
      events.emit('forearms', { on: forearms });
    },
    chunk: { uniforms: {}, glsl: CHUNK },
    createMaterial,
    createForearm() {
      // Unit height, y from the wrist (−0.5) to the elbow (+0.5).
      const object = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 2.6, 1, 10), createMaterial());
      object.layers.set(HANDS_LAYER);
      object.visible = forearms;
      arms.push(object);
      const axis = new THREE.Vector3();
      return {
        object,
        update({ wrist, elbow }) {
          axis.subVectors(elbow, wrist);
          const length = axis.length();
          object.quaternion.setFromUnitVectors(UP, axis.divideScalar(length));
          object.position.addVectors(wrist, elbow).multiplyScalar(0.5);
          object.scale.y = length;
        },
      };
    },
    setLight({ direction }) {
      if (direction) uLight.value.fromArray(direction).normalize();
    },
    params: {},
  };
}
