import * as THREE from 'three';
import { CREAM } from './cream.js';
import { RAZOR } from './razor.js';
import { REMOVER } from './remover.js';

/**
 * The razor and the two tubes, hair cream and hair removal cream (ARCHITECTURE §9.12), and by the same rules what puts a water tattoo on him (tattooTools.js). They are no things of a place: the menu "Hair" puts one into the working hand, and it is gone when it is put
 * away, by the menu, the action button, Escape or Q, by whatever else is taken, by a close-up, another place or a reset. So they have no footprint and no slot; that a hand has one the game knows (src/views/three/kit.js); `passing`
 * says to the controls that a press beside Gotchii does not lay it down.
 */
/** defs: of a family of such tools, one of which is in a hand at a time. One with `quiet` has no action button. */
export function createHairTools(game, defs = [RAZOR, CREAM, REMOVER]) {
  const { interactables, world, events } = game;
  /** The one in a hand, or null; those whose last frame it is. */
  let current = null;
  const all = Object.fromEntries(defs.map((def) => [def.id, make(def)]));

  function make(def) {
    const object3D = new THREE.Group();
    object3D.name = def.id;
    const body = def.build();
    object3D.add(body);
    const it = {
      id: def.id,
      kind: 'object',
      nameKey: def.nameKey,
      passing: true,
      object3D,
      body,
      def,
      flags: {},
      pickRadius: def.pickRadius,
      grab: { forceMode: null, ...def.grab },
      touch: null,
      heldBy: [],
      tipWorld: (target = new THREE.Vector3()) => {
        object3D.updateMatrixWorld(true);
        return body.localToWorld(target.fromArray(def.tip));
      },
      onHeld: ({ dt }) => dt > 0 && it.own.held(dt),
      onRelease: () => gone(it),
      ...(!def.quiet && { onAction: (name) => name === 'primary' && putAway(), actionKey: 'action.putAway' }),
    };
    it.own = def.behave(game, it);
    return it;
  }

  function gone(it) {
    it.object3D.removeFromParent();
    interactables.remove(it.id);
    if (current === it) current = null;
    events.emit('act', { id: it.id, what: 'away' });
  }

  function putAway() {
    for (const side of [...(current?.heldBy ?? [])]) game.controls.drop(side, { force: true });
  }

  // Something else is taken, with whatever hand.
  events.on('grab', ({ id }) => current && id !== current.id && putAway());
  // Escape: first the menu that is open, then a step back from him, then the tool.
  addEventListener('keydown', (e) => e.code === 'Escape' && !e.repeat && !game.hud?.menu && !game.hud?.shelf && !game.closeups?.current && !game.near?.on && putAway(), true);

  return {
    /** The things themselves, by id. */
    all,
    /** Which one is in a hand: 'razor', 'cream', 'remover' or null. */
    get current() {
      return current?.id ?? null;
    },
    /** Into the hand that works, or that one; what that one holds goes down first → whether it did: with no room for that the hand keeps it, and shakes. */
    take(id, asked = null) {
      const it = all[id];
      if (current === it) return true;
      putAway();
      const { controls, hands } = game;
      const side = asked ?? (controls.effectiveMode === 'left' ? 'left' : 'right');
      // It comes up from under the picture, where his pockets are.
      it.object3D.position.copy(hands[side].wrist).add(new THREE.Vector3(0, -6, 4));
      it.object3D.quaternion.identity();
      if (!controls.give?.(it, side, () => (world.add(it.object3D), interactables.add(it)))) return false;
      current = it;
      it.own.begin?.();
      return true;
    },
    putAway,
  };
}
