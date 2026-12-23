import { NormalBlending } from 'three';

/**
 * Which things get a pixel grid of their own (ARCHITECTURE §15), worked out in every frame from the interactables, so
 * nobody has to know about this renderer to add one. Whatever is not in the list is drawn with the room, as in
 * the classic renderer: right, only not steadier.
 */

/** Drawn alone in a tile it looks as it does in the room: solid, lit by the scene, no light of its own. */
function suits(root) {
  let fits = true;
  root.traverse((node) => {
    if (node.isLight || node.isPoints || node.isLine || node.isSprite) fits = false;
    if (!node.isMesh) return;
    for (const m of [node.material].flat()) if (m.isShaderMaterial || m.transparent || !m.depthWrite || !m.depthTest || m.blending !== NormalBlending) fits = false;
  });
  return fits;
}

/** In `world`, with nothing hidden on the way, and not a part of another thing in `roots`. */
function stands(object, world, roots) {
  for (let node = object; node; node = node.parent) {
    if (node === world) return true;
    if (!node.visible || (node !== object && roots.has(node))) return false;
  }
  return false;
}

/**
 * → { own, others }. A thing that moves (any kind but 'fixture') gets a grid by itself; a fixture stands still, so it
 * gets one only when it says `ownGrid: true`. `ownGrid: false` keeps anything in the room. At most `most`.
 */
export function ownThings(list, world, most) {
  const wanted = list.filter((it) => it.object3D && (it.ownGrid ?? it.kind !== 'fixture'));
  const roots = new Set(wanted.map((it) => it.object3D));
  const own = wanted.filter((it) => stands(it.object3D, world, roots) && suits(it.object3D)).slice(0, most);
  return { own, others: list.filter((it) => !own.includes(it)) };
}
