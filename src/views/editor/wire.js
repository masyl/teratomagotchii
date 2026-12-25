import * as THREE from 'three';
import { ORDER, OUT_GLSL, POSE_GLSL } from '../real/common.js';

/** The sides of the triangles of his skin, as lines over it, while `look.wire` is on; made as the kinds of ../real/him.js are, and only once somebody wants to see them. */
export function createWire({ mesh, shared, look }) {
  const object = new THREE.Group();
  let made = null;
  function make() {
    const sides = [];
    const { index, position, normal } = mesh;
    // Each side is in two triangles, the other way round.
    for (let i = 0; i < index.length; i += 3) if (index[i] !== index[i + 1]) for (let k = 0; k < 3; k++) {
      const [a, b] = [index[i + k], index[i + ((k + 1) % 3)]];
      if (a < b) sides.push(a, b);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(position, (v, i) => v + normal[i] * 0.02), 3));
    geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(sides), 1));
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: shared, depthWrite: false,
      vertexShader: `${POSE_GLSL} void main() { gl_Position = projectionMatrix * viewMatrix * vec4(poseBody(position), 1.0); }`,
      fragmentShader: `${OUT_GLSL} void main() { oLight = vec4(0.0); oShine = vec4(0.02, 0.12, 0.16, 1.0); }`,
    });
    const lines = new THREE.LineSegments(geometry, material);
    lines.frustumCulled = false;
    lines.renderOrder = ORDER.wet + 1;
    object.add(lines);
    made = [geometry, material];
  }
  const kind = {
    object,
    update(_, { wire }) {
      if (wire && !made) make();
      object.visible = Boolean(wire);
    },
    dispose: () => made?.forEach((one) => one.dispose()),
  };
  kind.update(0, look);
  return kind;
}
