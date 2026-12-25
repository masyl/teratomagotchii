import * as THREE from 'three';

/** What lies on the duvet and what that does to it: each thing on its mark, him in the middle, and the blanket and the pillow when they have to do with him. */

/** What of a thing touches the bed, cm: smaller than its footprint. reach: how far round it the fill gives way. */
const TOUCHES = {
  blanket: { half: [5.4, 3.3], round: 0.8, reach: 4.2 },
  pillow: { half: [6.2, 5.4], round: 2.4, reach: 4.6 },
  bottle: { half: [5.0, 3.0], round: 2.2, reach: 4.0 },
  rabbit: { half: [3.0, 3.2], round: 2.0, reach: 3.6 },
  musicbox: { half: [3.6, 2.9], round: 0.4, reach: 3.4 },
  flashlight: { half: [3.6, 1.3], round: 0.9, reach: 3.2 },
};
const PARTS = 48;

export function createLying(kit, world, duvet, made) {
  let known = null;
  let radii = null;
  let last = '';
  /** How far what he stands on reaches from his middle, for each way: from his own mesh, so that every shape of him sinks in as it is. */
  function outline() {
    const { mesh } = world;
    if (!mesh) return null;
    if (mesh === known) return radii;
    known = mesh;
    radii = new Float32Array(PARTS);
    const { position } = mesh;
    for (let i = 0; i < mesh.count; i++) {
      const [x, y, z] = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
      if (y > 1.0) continue;
      const k = Math.round((Math.atan2(x, z) / (2 * Math.PI) + 1) * PARTS) % PARTS;
      radii[k] = Math.max(radii[k], Math.hypot(x, z));
    }
    for (let pass = 0; pass < 2; pass++) radii = radii.map((_, i) => (radii[(i + PARTS - 1) % PARTS] + 2 * radii[i] + radii[(i + 1) % PARTS]) / 4);
    return radii;
  }
  const state = {};
  return {
    show(id, own) {
      state[id] = own;
      const one = made[id];
      one.set?.({ wet: own.wet ?? 0 });
      if (id === 'musicbox' || id === 'flashlight') one.show(own);
    },
    settle() {
      const him = kit.root.position.clone().negate();
      const seat = kit.things.get('pillow').object.position;
      const up = !!state.pillow.up;
      const onPillow = !!world.mesh && him.y > 1 && Math.hypot(him.x - seat.x, him.z - seat.z) < 4;
      made.pillow.show({ weight: onPillow ? 1 : 0, up: up ? 1 : 0 });
      const slot = /^gotchii\.(top|cover)$/.exec(state.blanket.slot ?? (state.blanket.on === 'gotchii' ? 'gotchii.top' : ''))?.[1] ?? null;
      const wraps = slot && world.mesh ? slot : null;
      made.blanket.show({ on: wraps, body: world.mesh, tucked: state.blanket.tucked?.map(Number) });
      if (wraps) { const { object } = kit.things.get('blanket'); object.position.copy(him); object.rotation.set(0, 0, 0); object.visible = true; }
      const presses = [];
      if (outline() && him.y < 1) {
        const all = radii;
        presses.push({ x: him.x, z: him.z, reach: 9.5, rays: 0.42, steep: 1.5, outline: (a) => { const more = wraps ? 2.4 : 0, t = ((a / (2 * Math.PI) + 1) * PARTS) % PARTS, i = Math.floor(t); return more + all[i % PARTS] + (all[(i + 1) % PARTS] - all[i % PARTS]) * (t - i); } });
      }
      for (const [id, touch] of Object.entries(TOUCHES)) {
        const { object } = kit.things.get(id);
        if (!object.visible || state[id].slot || (id === 'blanket' && wraps) || object.position.y - kit.things.get(id).rest > 0.8) continue;
        const half = id === 'pillow' && up ? [6.6, 2.0] : touch.half;
        presses.push({ ...touch, half, x: object.position.x, z: object.position.z, turn: object.rotation.y });
      }
      const key = JSON.stringify(presses, (_, v) => (typeof v === 'number' ? Math.round(v * 100) : v)) + (known ? known.count : 0) + wraps;
      if (key !== last) duvet.press(presses);
      last = key;
      beam();
    },
  };
  /** The flashlight throws a spot on the cloth. */
  function beam() {
    const { object } = kit.things.get('flashlight');
    const on = state.flashlight.on && object.visible && state.flashlight.slot !== 'gotchii.tent';
    const { uBeamAt, uBeamTo, uBeam } = duvet.uniforms;
    object.updateWorldMatrix(true, true);
    made.flashlight.all.localToWorld(uBeamAt.value.set(3.4, 0, 0));
    uBeamTo.value.set(1, 0, 0).transformDirection(made.flashlight.all.matrixWorld);
    uBeam.value.set(26, 19.5, 11.5, on ? 1 : 0);
  }
}
