import * as THREE from 'three';
import { LIGHTS } from '../render/lights.glsl.js';
import { FURNITURE, MIRROR, ROOM } from './plan.js';

/**
 * The furniture stands in the way of the light (ARCHITECTURE §10.1): no shadow maps, but the way from a point to the light against a few
 * boxes of the floor plan, worked out in the materials of the world (`worldMaterial`). A light that goes `soft` cm or more through a box is gone.
 */

const { floorY } = ROOM;
const { desk, bed, trunk, nightstand, wardrobe } = FURNITURE;
/** [least corner, greatest corner, soft]. A little smaller than what they stand for: its own faces are not in its shade. */
const BOXES = [
  [[desk.x[0] + 2, floorY, desk.z[0]], [desk.x[1] - 2, -4.5, desk.z[1] - 7.5], 16],
  [[bed.x[0], floorY, bed.z[0] + 5], [bed.x[1] - 3, bed.top - 6, bed.z[1]], 16],
  [[trunk.x[0] + 2, floorY, trunk.z[0] + 2], [trunk.x[1] - 2, trunk.top - 2, trunk.z[1] - 2], 12],
  [[nightstand.x[0] + 2, floorY, nightstand.z[0] + 2], [nightstand.x[1] - 2, nightstand.top - 2, nightstand.z[1]], 12],
  [[wardrobe.x[0] + 1, floorY, wardrobe.z[0] + 2], [wardrobe.x[1], wardrobe.top - 2, wardrobe.z[1]], 24],
  [[MIRROR.at[0] - MIRROR.leaf / 2, floorY + 6, MIRROR.at[2] + 1.9], [MIRROR.at[0] + MIRROR.leaf / 2, wardrobe.top - 3, MIRROR.at[2] + 3.1], 1], // the leaf with the mirror
];

/** A point light is stopped by the furniture when its `decay` is one of these: a mark, too small to be seen in its light. */
export const STOPPED = { sky: 1.001, nightstand: 0.501 };

/** What the near view (src/near) leaves of the light away from Gotchii, from … to … cm; toward the eye the way counts less, or the tool would be dark; and what he gets more. */
const DIM = { least: 0.2, from: 9, to: 21, before: 0.35, more: 0.1 };
const uniforms = {
  uPlanOfWorld: { value: new THREE.Matrix4() }, uFurniture: { value: 1 },
  uDimAt: { value: new THREE.Vector3() }, uDimEye: { value: new THREE.Vector3(0, 0, 1) }, uDim: { value: 0 },
};

const vec = (v) => `vec3(${v.map((n) => n.toFixed(2)).join(', ')})`;
const HEAD = /* glsl */ `
uniform mat4 uPlanOfWorld;
uniform float uFurniture;
uniform vec3 uDimAt, uDimEye; // the middle of what stays light, and the way from there to the eye
uniform float uDim; // 0: nothing is darker
/** What is left of the light at a place, as the camera has it. */
float dimmed(vec3 at) {
  if (uDim <= 0.0) return 1.0;
  vec3 away = cameraPosition + transpose(mat3(viewMatrix)) * at - uDimAt;
  float before = max(0.0, dot(away, uDimEye));
  float dark = smoothstep(${DIM.from.toFixed(1)}, ${DIM.to.toFixed(1)}, length(away - before * ${(1 - DIM.before).toFixed(2)} * uDimEye));
  return 1.0 + uDim * mix(${DIM.more.toFixed(2)}, ${(DIM.least - 1).toFixed(2)}, dark);
}
/** How much of a light that is \`far\` cm away toward \`way\` gets by a box, from \`at\`. */
float pastBox(vec3 at, vec3 way, float far, vec3 low, vec3 high, float soft) {
  vec3 a = (low - at) / way, b = (high - at) / way;
  vec3 near = min(a, b), end = max(a, b);
  float through = min(min(end.x, end.y), min(end.z, far)) - max(max(near.x, near.y), max(near.z, 0.0));
  return 1.0 - smoothstep(0.0, soft, through);
}
/** The same past all of the furniture; \`at\` and \`way\` as the camera has them. */
float pastFurniture(vec3 at, vec3 way, float far) {
  if (uFurniture < 0.5) return 1.0;
  mat3 turn = transpose(mat3(viewMatrix));
  at = (uPlanOfWorld * vec4(cameraPosition + turn * at, 1.0)).xyz;
  way = mat3(uPlanOfWorld) * (turn * way);
  way += (1.0 - step(1e-4, abs(way))) * 1e-4;
  return ${BOXES.map(([low, high, soft]) => `pastBox(at, way, far, ${vec(low)}, ${vec(high)}, ${soft.toFixed(1)})`).join('\n    * ')};
}
`;

const POINT = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
const SPOT = 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
const LIT = 'if ( directLight.visible && dot( directLight.direction, geometryNormal ) > 0.0 && directLight.color != vec3( 0.0 ) )';
const marked = Object.values(STOPPED).map((decay) => `abs( pointLight.decay - ${decay.toFixed(3)} ) < 0.0002`).join(' || ');

/** The lights with the furniture in them, for `#include <lights_fragment_begin>`. The sun is the only spot light with a picture (daylight.js). */
export const SHADED_LIGHTS = [
  [POINT, `${LIT} if ( ${marked} ) directLight.color *= pastFurniture( geometryPosition, directLight.direction, length( pointLight.position - geometryPosition ) );`],
  [SPOT, `#if UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_MAPS\n${LIT} directLight.color *= pastFurniture( geometryPosition, directLight.direction, 1e4 );\n#endif`],
].reduce((glsl, [line, more]) => {
  if (!glsl.includes(line)) throw new Error(`room: the lights have no "${line}"`);
  return glsl.replace(line, `${line}\n${more}`);
}, LIGHTS);

/** For the shader of a material that is lit by the room: its uniforms, and what goes before its \`main\`. */
export function addShade(shader) {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${HEAD}\nvoid main() {`).replace('#include <opaque_fragment>', 'outgoingLight *= dimmed(geometryPosition);\n#include <opaque_fragment>');
}

/** The \`onBeforeCompile\` of \`worldMaterial\`: one function, so they all share their programs. */
export function shadeOfRoom(shader) {
  addShade(shader);
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', SHADED_LIGHTS);
}

const _at = new THREE.Vector3();
const _to = new THREE.Vector3();

export const shade = {
  /** `pastFurniture` outside the materials: how much of a point light `far` cm away toward `way` gets to a point of the world. */
  past({ decay }, point, way, far) {
    if (!this.on || !Object.values(STOPPED).includes(decay)) return 1;
    const at = _at.copy(point).applyMatrix4(uniforms.uPlanOfWorld.value).toArray();
    const to = _to.copy(way).transformDirection(uniforms.uPlanOfWorld.value).toArray().map((v) => (Math.abs(v) < 1e-4 ? v + 1e-4 : v));
    return BOXES.reduce((left, [low, high, soft]) => {
      const ends = at.map((v, i) => [(low[i] - v) / to[i], (high[i] - v) / to[i]]);
      const through = Math.min(far, ...ends.map((e) => Math.max(...e))) - Math.max(0, ...ends.map((e) => Math.min(...e)));
      return left * (1 - THREE.MathUtils.smoothstep(through, 0, soft));
    }, 1);
  },
  /** For the checks: whether the furniture stops the light. */
  get on() {
    return uniforms.uFurniture.value > 0.5;
  },
  set on(on) {
    uniforms.uFurniture.value = on ? 1 : 0;
  },
  /** The near view: { at, eye, amount }, world, or null. */
  dim(to) {
    uniforms.uDim.value = to?.amount ?? 0;
    if (!to) return;
    uniforms.uDimAt.value.copy(to.at);
    uniforms.uDimEye.value.copy(to.eye).sub(to.at).normalize();
  },
  /** After the room moved. */
  place: (room) => void uniforms.uPlanOfWorld.value.copy(room.matrixWorld).invert(),
};
