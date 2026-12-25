import * as THREE from 'three';

/**
 * The faint outline around what each hand would act on, or around the place where what it holds would end up when that is
 * not the free table (ARCHITECTURE §5, §7.4, §8.2). The controls decide what that is, the pipeline draws it; this only
 * hands it over, once per frame: one thing per hand at most.
 */
export function createOutline(game) {
  const { controls, slots, scenes, pipeline, world } = game;
  /** The second body of each thing that has slots, to draw the outline around: made when first needed. */
  const ghosts = new Map();

  function ghostOf({ it, slot, x, z, yaw }) {
    if (!ghosts.has(it)) {
      const ghost = new THREE.Group().add(it.def?.build() ?? it.ghost());
      ghost.name = `ghost-${it.id}`;
      ghost.matrixAutoUpdate = false;
      ghost.traverse((node) => node.layers.disableAll()); // no picture shows it, only the pass of the outline
      world.add(ghost);
      ghosts.set(it, ghost);
    }
    const ghost = ghosts.get(it);
    if (slot) slots.matrix(it, slot, ghost.matrix);
    else ghost.matrix.makeRotationY(yaw).setPosition(x, (scenes.current.supportAt(x, z) ?? 0) + it.def.rest, z);
    ghost.updateMatrixWorld(true);
    ghost.children[0].userData.show?.({ flags: it.flags ?? {}, charge: it.charge, hold: null, lies: slot ?? null, width: 0, time: 0, ...it.own?.ghost?.() });
    return ghost;
  }

  return {
    update() {
      const marked = ['left', 'right'].map((side) => {
        const landing = controls.landing?.(side);
        if (landing?.slot || landing?.beside) return ghostOf(landing);
        return game.near?.on ? null : controls.target(side)?.object3D; // near him there is nothing else to tell him from
      });
      pipeline.marked = [...new Set(marked.filter(Boolean))];
    },
  };
}
