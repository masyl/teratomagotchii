/** The most triangles that a place may have at Low, whole: the room, its things and him, whatever stands behind the camera too (docs/REALROOM.md part 3.6). */
export const MOST = 50000;

/** How many triangles stand under `root`: of what is seen, hair by hair; not what only throws a shadow. */
export function trianglesOf(root) {
  let n = 0;
  root?.traverseVisible((one) => {
    if (!one.isMesh || !one.layers.isEnabled(0) || one.userData.shade === one.material) return;
    const { geometry } = one;
    const times = one.isInstancedMesh ? one.count : geometry.isInstancedBufferGeometry ? geometry.instanceCount : 1;
    n += ((geometry.index ?? geometry.attributes.position).count / 3) * (Number.isFinite(times) ? times : 1);
  });
  return Math.round(n);
}
