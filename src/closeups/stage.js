import * as THREE from 'three';
import { CLOSEUP_LAYER } from '../render/layers.js';
import { box, group, panel } from '../scene/parts.js';
import { isCompact } from '../ui/compact.js';
import { pixelTexture } from '../util/pixelTexture.js';

/**
 * The box a close-up shows its object in (ARCHITECTURE §10.2): a frame, a back wall, a shelf, its lights, and the camera
 * in front of it. Its frame lies on the plane z = 0 of the stage; the object stands in it and may stick out a little.
 */

/** Where the stage is, world: behind everything the room's camera, hands and table know of, with the eye turned away from it. */
export const STAGE = new THREE.Vector3(0, 0, -1000);
const FOV = 52;
/** How deep the box is when its definition does not say, and the frame around it, cm. */
const DEPTH = 8;
const RIM = 0.9;
const RIM_COLOR = '#241d2b';
/** Room around the object inside the frame, cm. */
const AIR = 1;

/** The bar over the picture, CSS px: one row, two under 1240 wide, three under 768, and one again in a compact window (src/ui/hud.css, compact.css). */
const barOf = (w, h) => (isCompact(w, h) ? 66 : w >= 1240 ? 72 : w >= 768 ? 120 : 168);
/** Up to this width an upright window is a phone's. */
const NARROW = 720;

/** The opening of the frame, CSS px: about 80 % of the picture, clear of the bar, with some room left outside to tap. */
export function openingOf([w, h]) {
  const top = barOf(w, h);
  // On an upright phone the sides would be too narrow to tap: the panel is as good as full width there, and the room to tap is under it.
  const upright = w <= NARROW && h > w;
  const aside = Math.round(w * (upright ? 0.015 : 0.05));
  const below = upright ? 42 : Math.max(18, Math.round(h * 0.03));
  return { left: aside, top, width: w - 2 * aside, height: Math.max(120, h - top - below) };
}

/** For `back`: the wallpaper over the desk. */
export const deskWall = () =>
  pixelTexture({
    size: [12, 12],
    draw(put) {
      put(0, 0, '#8f8cb0', 12, 12);
      put(0, 0, '#7b779d', 5, 12);
      put(8, 5, '#b3abc9', 1, 3);
      put(7, 6, '#b3abc9', 3, 1);
    },
  });

export const DEFAULT_LIGHT = {
  sky: '#c9c6e6', ground: '#6d5348', ambient: 1.7,
  lamp: '#ffc890', from: [-14, 26, 34], strength: 2.5,
  hands: { direction: [-0.3, 0.75, 0.6], tint: '#ffc890', ambient: 0.45, room: 0.92, lamp: { strength: 0 } },
};

function lights({ sky, ground, ambient, lamp, from, strength }) {
  const key = new THREE.DirectionalLight(lamp, strength);
  key.position.fromArray(from);
  return [new THREE.HemisphereLight(sky, ground, ambient), key, key.target];
}

const free = (root) => {
  root.removeFromParent();
  root.traverse((node) => {
    node.geometry?.dispose();
    for (const material of [node.material ?? []].flat()) {
      material.map?.dispose();
      material.dispose();
    }
    if (node.isLight) node.dispose();
  });
};

/** `object`: { group, … } from the definition's `build`. */
export function createStage({ world, def, object, size: [contentW, contentH] }) {
  const root = group(`closeup-${def.id}`, object.group, ...lights({ ...DEFAULT_LIGHT, ...def.light }));
  root.position.copy(STAGE);
  let frame = null;
  let fitted = '';
  const back = def.back();
  const deep = def.depth ?? DEPTH;
  const shelf = def.shelf?.() ?? null;

  const stage = {
    root,
    object,
    /** The opening: CSS px, and half its size in cm. */
    opening: null,
    half: [1, 1],
    /** The camera's place for this window, world, and how high the picture is there, cm. */
    eye: new THREE.Vector3(),
    height: 1,
    fov: FOV,
    /** Fit the box to a window of these CSS px. */
    fit(css) {
      if (fitted === css.join()) return;
      fitted = css.join();
      const opening = openingOf(css);
      stage.opening = opening;
      const cm = Math.max((contentW + 2 * AIR) / opening.width, (contentH + 2 * AIR) / opening.height); // per CSS px
      const [w, h] = [opening.width * cm, opening.height * cm];
      stage.half = [w / 2, h / 2];
      stage.height = css[1] * cm;
      const away = stage.height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      stage.eye.set(0, (opening.top + opening.height / 2 - css[1] / 2) * cm, away).add(STAGE);
      if (frame) {
        frame.removeFromParent();
        frame.traverse((node) => (node.geometry?.dispose(), node.material?.dispose())); // (the textures are the definition's, kept for the next one)
      }
      const wall = def.wall;
      frame = group(
        'closeup-frame',
        panel([w, h], back, { at: [0, 0, -deep], cm: def.backCm ?? 0.7 }),
        panel([deep, h], wall, { at: [-w / 2, 0, -deep / 2], turn: [0, 90, 0] }),
        panel([deep, h], wall, { at: [w / 2, 0, -deep / 2], turn: [0, -90, 0] }),
        panel([w, deep], wall, { at: [0, h / 2, -deep / 2], turn: [90, 0, 0] }),
        panel([w, deep], wall, { at: [0, -h / 2, -deep / 2], turn: [-90, 0, 0] }),
        ...[-1, 1].map((s) => box([RIM, h + 2 * RIM, RIM], RIM_COLOR, { at: [s * (w / 2 + RIM / 2), 0, 0] })),
        ...[-1, 1].map((s) => box([w, RIM, RIM], RIM_COLOR, { at: [0, s * (h / 2 + RIM / 2), 0] })),
      );
      if (shelf) {
        // From under the object down to the frame.
        const high = Math.max(0.5, h / 2 - contentH / 2);
        frame.add(box([w, high, deep - 0.1], shelf, { at: [0, -h / 2 + high / 2, -deep / 2 - 0.05], cm: 1 }));
      }
      root.add(frame);
      root.traverse((node) => node.layers.set(CLOSEUP_LAYER));
      root.updateMatrixWorld(true);
    },
    dispose: () => free(root),
  };
  world.add(root);
  return stage;
}

