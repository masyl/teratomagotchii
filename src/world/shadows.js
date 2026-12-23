import * as THREE from 'three';
import { clamp } from '../util/math.js';

/**
 * A soft dark spot on the support under everything that can leave it (not the scene's fixtures): Gotchii, the objects and the
 * hands. Shadow maps are off (ARCHITECTURE §5); this is what tells how high a carried thing is.
 */

const OPACITY = 0.5;
/** Height at which a shadow is gone, cm, and how much it has grown by then. */
const GONE = 38;
const GROWTH = 0.5;
/** Of the pick radius. Hands have none: cm. */
const SHARE = 1.08;
const HAND = 5;

export function createShadows(game) {
  const geometry = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const point = new THREE.Vector3();

  const spots = [];
  /** `it`: whose shadow, or none for a hand. */
  function add(radius, below, strength = 1, it = null) {
    // Two discs: a dark middle and a lighter rim, which the scene look dithers.
    const group = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: '#2a1717', transparent: true, depthWrite: false });
    for (const size of [1, 0.72]) {
      const disc = new THREE.Mesh(geometry, material);
      disc.scale.setScalar(size);
      group.add(disc);
    }
    group.name = 'shadow';
    game.world.add(group);
    spots.push({ group, material, radius, below, strength, it });
  }

  for (const hand of [game.hands.left, game.hands.right]) add(HAND, (target) => hand.markerWorld('palm_center', target), 0.6);

  return {
    update() {
      // Things come and go.
      const things = game.interactables.list().filter((it) => it.kind !== 'fixture');
      for (const it of things) if (!spots.some((spot) => spot.it === it)) add(it.pickRadius * SHARE, (target) => it.pickCenter(target).setY(target.y - it.pickRadius * 0.7), 1, it);
      for (const { group, material, radius, below, strength, it } of spots) {
        group.visible = false;
        if (it && (!things.includes(it) || it.casts?.() === false)) continue;
        below(point);
        const support = game.scenes.current.supportAt(point.x, point.z);
        const height = clamp((point.y - (support ?? 0)) / GONE);
        group.visible = support !== null && height < 1;
        if (!group.visible) continue;
        group.position.set(point.x, support + 0.06, point.z);
        group.scale.setScalar(radius * (1 + GROWTH * height));
        // Two layers over each other come to OPACITY in the middle.
        material.opacity = OPACITY * strength * (1 - height) * 0.6;
      }
    },
  };
}
