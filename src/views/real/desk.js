import * as THREE from 'three';
import { LIGHT_GLSL, OUT_GLSL, definesFor } from './common.js';
import { SPOTS, contactOf } from './contact.js';
import { createGpu } from './world/gpu.js';
import { createTiles } from './world/tiles.js';

/**
 * What is round him in the view `real` (docs/BODY.md 7.1): the desk, of the same planks as in the room (world/tiles.js), and behind its edge the dark of a room, never sharp.
 * The eye of the camera is on him: how unsharp a thing is goes by its distance, and is worked out where it is drawn, without a pass of its own.
 */

/** Half of the desk, cm: across and deep. */
const HALF = [76, 46];
/** The planks are so much of the size that they have in the room: along, and across. */
const SCALE = [1.15, 0.6];
/** Of the way to him: how wide the camera's eye is open. */
const OPEN = 0.022;

/** What is seen past the desk in the direction d, as unsharp as `blur` (rad). */
const BEHIND = /* glsl */ `
uniform vec3 uWall[2];
uniform float uPanes;
vec3 behind(vec3 d, float blur) {
  vec3 to = normalize(vec3(uLampAt.x, 0.0, uLampAt.z) + 1e-4);
  vec3 low = uWall[0], high = uWall[1];
  float up = smoothstep(-0.5, 0.45, d.y);
  // The wall that the lamp reaches is a little lighter, and warm.
  vec3 wall = mix(low, high, up) * (1.0 + 1.3 * pow(max(0.0, 0.5 + 0.5 * dot(normalize(d + vec3(0.0, 0.2, 0.0)), to)), 3.0));
  vec3 w = normalize(vec3(uWindowTo.x, 0.24, uWindowTo.z));
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), w));
  float ahead = dot(d, w);
  vec2 q = vec2(dot(d, side), dot(d, cross(w, side))) / max(ahead, 0.05);
  float soft = 0.02 + 1.6 * blur;
  vec2 edge = 1.0 - smoothstep(vec2(0.22, 0.3) - soft, vec2(0.22, 0.3) + soft, abs(q));
  vec2 wood = mix(vec2(0.35), vec2(1.0), smoothstep(vec2(0.0), vec2(0.018 + soft), abs(q)));
  return wall + uWindowColour * uPanes * edge.x * edge.y * wood.x * wood.y * step(0.05, ahead) * (0.45 + 0.35 * smoothstep(-0.3, 0.3, q.y));
}`;

/** → { object, light({ wall, panes }), focus(cm), under(body, mesh), dispose() } */
export function createDesk({ renderer, shared, level }) {
  const gpu = createGpu(renderer);
  const tiles = createTiles(gpu, { shrink: level.shrink ?? (level.samples ? 1 : 2) });
  const planks = tiles.get('planks');
  const own = {
    uWall: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uPanes: { value: 0 }, uFocus: { value: 40 },
    uTint: { value: planks.tint }, uForm: { value: planks.form }, uOpen: { value: null }, uOpenAt: { value: new THREE.Vector3(0, 0, 1) }, uTone: { value: new THREE.Color() },
  };
  const open = new THREE.DataTexture(new Uint8Array(SPOTS * SPOTS).fill(255), SPOTS, SPOTS, THREE.RedFormat);
  open.minFilter = open.magFilter = THREE.LinearFilter;
  own.uOpen.value = open;
  const uniforms = { ...shared, ...own };
  const material = (vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, defines: definesFor(level), vertexShader, fragmentShader, ...more });

  const top = new THREE.Mesh(new THREE.PlaneGeometry(HALF[0] * 4, HALF[1] * 5).rotateX(-Math.PI / 2), material(
    'out vec3 vPoint; void main() { vPoint = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    `${LIGHT_GLSL}${OUT_GLSL}${BEHIND}
uniform float uFocus; uniform sampler2D uTint; uniform sampler2D uForm; uniform sampler2D uOpen; uniform vec3 uOpenAt; uniform vec3 uTone;
in vec3 vPoint;
void main() {
  vec3 from = vPoint - cameraPosition;
  float away = length(from);
  vec3 d = from / away;
  float blur = ${OPEN.toFixed(3)} * abs(1.0 - uFocus / away);
  // The edge of the desk: rounded, and as unsharp as it is far from him.
  vec2 q = abs(vPoint.xz) - vec2(${HALF.map((v) => v.toFixed(1)).join(', ')}) + 2.5;
  float past = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 2.5;
  float pixel = length(vec2(length(dFdx(d)), length(dFdy(d)))) * 0.71;
  float spots = max(1.0, blur / pixel);
  float covers = 1.0 - smoothstep(-spots, spots, past / max(fwidth(past), 1e-5));
  if (covers <= 0.0) discard;
  vec2 uv = (vPoint.xz + vec2(9.0, 3.1)) / vec2(${planks.cm.map((v, i) => (v * SCALE[i]).toFixed(1)).join(', ')});
  float lod = log2(spots);
  // The rings of this wood are told by more than their colour: it is brought together a little.
  vec4 tint = mix(texture(uTint, uv, lod), textureLod(uTint, uv, 7.0), vec4(vec3(0.5), 0.0));
  vec4 form = texture(uForm, uv, lod);
  vec3 n = normalize(vec3((form.x - 0.5) * 2.0, 1.0, (form.y - 0.5) * 2.0));
  // The rounded edge turns down.
  n = normalize(n + vec3(sign(vPoint.x) * step(q.y, q.x), 0.0, sign(vPoint.z) * step(q.x, q.y)) * smoothstep(-1.2, 0.0, past) * 1.2 / spots);
  vec3 to = lampFrom(vPoint);
  float reach = lampReaches(vPoint, vec3(0.0, 1.0, 0.0));
  // He keeps the light of the room from the wood beside him, and gives it some of his colour.
  vec2 beside = (vPoint.xz - uOpenAt.xy) / uOpenAt.z;
  vec2 rim = smoothstep(vec2(0.0), vec2(0.12), beside) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - beside);
  float kept = (1.0 - texture(uOpen, beside).r) * rim.x * rim.y;
  vec3 light = lampLight(vPoint) * max(0.0, dot(n, to)) * reach + roomLight(n) * (1.0 - kept) * form.z;
  light += uTone * kept * (1.0 - kept) * lampLight(vPoint) * 0.05;
  vec3 colour = tint.rgb * 0.34 * light;
  float slant = 1.0 - max(0.0, dot(n, -d));
  float shine = 0.035 + 0.75 * pow(slant, 5.0) * (1.0 - 0.6 * tint.a);
  vec3 r = reflect(d, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.6)));
  colour += shine * roomShine(vPoint, r, tint.a * 0.7) * mix(0.12, 1.0, reach) * (1.0 - kept) * form.z;
  oLight = vec4(0.0);
  oShine = vec4(mix(behind(d, blur), colour, covers), 1.0);
}`));
  const room = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), material(
    'out vec3 vFrom; void main() { vFrom = position; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0); }',
    `${LIGHT_GLSL}${OUT_GLSL}${BEHIND}
in vec3 vFrom;
void main() {
  oLight = vec4(0.0);
  oShine = vec4(behind(normalize(vFrom), ${OPEN.toFixed(3)}), 1.0);
}`, { side: THREE.BackSide, depthWrite: false }));
  // Last of what is not seen through: where he is, neither is worked out.
  top.renderOrder = 0.4;
  room.renderOrder = 0.5;
  for (const one of [top, room]) one.frustumCulled = false;
  const object = new THREE.Group().add(top, room);
  return {
    object,
    light({ wall, panes }) {
      wall.forEach((colour, i) => own.uWall.value[i].fromArray(colour));
      own.uPanes.value = panes;
    },
    tone: (colour) => own.uTone.value.set(colour),
    focus: (cm) => (own.uFocus.value = cm),
    /** Who lies on it: how much of the room he keeps from the wood. */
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
      tiles.dispose();
      gpu.dispose();
    },
  };
}
