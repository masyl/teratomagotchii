import * as THREE from 'three';
import { LIGHT_GLSL, OUT_GLSL, definesFor } from '../real/common.js';
import { SPOTS, contactOf } from '../real/contact.js';

/** What is under him and behind him on the editor stage: one plain colour, that takes his shadow near him and goes over into the same colour farther off. Made as createDesk() of the view `real` (../real/desk.js). */

/** From here on there is no light and no shadow on it any more, only its colour, cm. */
const PLAIN = [26, 70];
const VERTEX = 'out vec3 vFrom; void main() { vFrom = position; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition * float(ROOM) + position, 1.0); }';
/** The colour far from him: lighter at the height of the eye than under it and over it. */
const FAR = 'uniform vec3 uGround; uniform float uBright; vec3 far(vec3 d) { return uGround * uBright * (0.42 - 0.16 * smoothstep(0.0, 0.9, abs(d.y))); }';

export function createGround({ shared, level, colour = '#8d857e' }) {
  const open = new THREE.DataTexture(new Uint8Array(SPOTS * SPOTS).fill(255), SPOTS, SPOTS, THREE.RedFormat);
  open.minFilter = open.magFilter = THREE.LinearFilter;
  const own = { uGround: { value: new THREE.Color(colour) }, uBright: { value: 1 }, uOpen: { value: open }, uOpenAt: { value: new THREE.Vector3(0, 0, 1) }, uTone: { value: new THREE.Color() } };
  const material = (room, fragmentShader, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...shared, ...own }, defines: { ...definesFor(level), ROOM: room }, vertexShader: VERTEX, fragmentShader: `${LIGHT_GLSL}${OUT_GLSL}${FAR} in vec3 vFrom; ${fragmentShader}`, ...more });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), material(0, `
uniform sampler2D uOpen; uniform vec3 uOpenAt; uniform vec3 uTone;
void main() {
  vec3 p = vFrom;
  vec2 beside = (p.xz - uOpenAt.xy) / uOpenAt.z;
  vec2 rim = smoothstep(vec2(0.0), vec2(0.12), beside) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - beside);
  float kept = (1.0 - texture(uOpen, beside).r) * rim.x * rim.y;
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 light = lampLight(p) * max(0.0, lampFrom(p).y) * lampReaches(p, up) + roomLight(up) * (1.0 - kept);
  light += uTone * kept * (1.0 - kept) * lampLight(p) * 0.05;
  vec3 near = uGround * 0.55 * light;
  oLight = vec4(0.0);
  oShine = vec4(mix(near, far(normalize(p - cameraPosition)), smoothstep(${PLAIN.map((v) => v.toFixed(1)).join(', ')}, length(p.xz))), 1.0);
}`));
  const room = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), material(1, 'void main() { oLight = vec4(0.0); oShine = vec4(far(normalize(vFrom)), 1.0); }', { side: THREE.BackSide, depthWrite: false }));
  // Last of what is not seen through: where he is, neither is worked out.
  top.renderOrder = 0.4;
  room.renderOrder = 0.5;
  for (const one of [top, room]) one.frustumCulled = false;
  return {
    object: new THREE.Group().add(top, room),
    /** wall: of the light (../real/lights.js): how bright a room is round it. */
    light: ({ wall }) => (own.uBright.value = Math.min(1, 0.2 + 5 * wall[1][1])),
    colour: (to) => own.uGround.value.set(to),
    tone: (to) => own.uTone.value.set(to),
    focus() {},
    under({ box }, { position, contact }) {
      const { data, from, wide } = contact ?? contactOf(position, box);
      open.image.data.set(data);
      open.needsUpdate = true;
      own.uOpenAt.value.set(...from, wide);
    },
    dispose() {
      for (const one of [top, room]) {
        one.geometry.dispose();
        one.material.dispose();
      }
      open.dispose();
    },
  };
}
