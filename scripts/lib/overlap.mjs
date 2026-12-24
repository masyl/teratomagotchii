/**
 * For the checks of placement and separation: how things stand to each other, measured on their meshes as they are in
 * the world, not on the footprints they declare. Runs in the page: `await h.game(installOverlap)`, then window.solid.
 */
export function installOverlap(game) {
  const V = game.camera.position.constructor;
  const ids = () => ['gotchii', ...game.objects.list.map((it) => it.id)];
  /** Every vertex of the visible meshes of a thing, world; not of his hair and his drool, which are soft and may hang over a neighbour. */
  const points = (id) => {
    const { object3D } = game.interactables.get(id);
    object3D.updateMatrixWorld(true);
    const out = [];
    object3D.traverseVisible((o) => {
      const p = o.geometry?.attributes.position;
      if (!o.isMesh || !p || o.name === 'hair' || o.name === 'drool') return;
      for (let i = 0; i < p.count; i++) out.push(new V().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
    });
    return out;
  };
  /** The outline of a thing seen from above: a convex polygon of [x, z]. */
  const hull = (list) => {
    const p = list.map(({ x, z }) => [x, z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => {
      const h = [];
      for (const q of list) {
        while (h.length > 1) {
          const [a, b] = h.slice(-2);
          if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
          h.pop();
        }
        h.push(q);
      }
      return h.slice(0, -1);
    };
    return [...half(p), ...half([...p].reverse())];
  };
  /** How deep two convex polygons are in each other, cm; 0 or less: apart. */
  const depth = (a, b) => {
    let least = Infinity;
    for (const poly of [a, b]) for (let i = 0; i < poly.length; i++) {
      const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
      const n = [q[1] - p[1], p[0] - q[0]];
      const l = Math.hypot(...n) || 1;
      const on = (poly) => poly.map(([x, z]) => (x * n[0] + z * n[1]) / l);
      const [u, v] = [on(a), on(b)];
      least = Math.min(least, Math.max(...u) - Math.min(...v), Math.max(...v) - Math.min(...u));
    }
    return least;
  };
  window.solid = {
    ids,
    points,
    hull,
    depth,
    /** Pairs of resting things that overlap seen from above, things not on the table, things out of the picture, and what is wrong in a slot. */
    faults(slack = 0.3) {
      const faults = [];
      const resting = ids().filter((id) => { const it = game.interactables.get(id); return !it.heldBy.length && !it.slot; });
      const shapes = resting.map((id) => { const p = points(id); return { id, p, low: Math.min(...p.map(({ y }) => y)), top: Math.max(...p.map(({ y }) => y)) }; });
      shapes.forEach((a, i) => {
        if (Math.abs(a.low) > 0.7) faults.push(`${a.id} stands at ${a.low.toFixed(2)}`);
        const { x, y } = game.debug.screenOf(a.id);
        if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) faults.push(`${a.id} is out of the picture: ${Math.round(x)}, ${Math.round(y)}`);
        for (const b of shapes.slice(i + 1)) {
          // Up to the lower one's top: his hair hangs over a flat thing without touching it.
          const top = Math.min(a.top, b.top) + 0.3;
          const d = depth(...[a, b].map(({ p }) => hull(p.filter(({ y }) => y <= top))));
          if (d > slack) faults.push(`${a.id} and ${b.id} overlap by ${d.toFixed(2)}`);
        }
      });
      return [...faults, ...window.solid.guestFaults()];
    },
    /** What is in a slot: exactly where its slot is, alone in it, and touching nothing but its hosts and what else sits there. */
    guestFaults(slack = 0.6) {
      const faults = [];
      const guests = ids().map((id) => game.interactables.get(id)).filter((it) => it.slot);
      if (new Set(guests.map((it) => it.slot)).size < guests.length) faults.push(`two things in one slot: ${guests.map((it) => it.slot)}`);
      for (const it of guests) {
        const hosts = game.slots.hosts(it);
        const away = new V().setFromMatrixPosition(game.slots.matrix(it, it.slot)).distanceTo(it.object3D.position);
        if (!it.falling && away > 0.3) faults.push(`${it.id} is ${away.toFixed(2)} off ${it.slot}`);
        const own = points(it.id);
        for (const id of ids()) {
          const other = game.interactables.get(id);
          // In a fort the blanket is over the pillow too.
          if (id === 'pillow' && it.slot === 'gotchii.cover' && game.gotchii.fort) continue;
          if (other === it || hosts.includes(other) || other.slot || other.heldBy.length) continue;
          const theirs = points(id);
          const top = Math.max(...theirs.map(({ y }) => y));
          const low = own.filter(({ y }) => y < top);
          const d = low.length > 2 ? depth(hull(low), hull(theirs)) : 0;
          if (d > slack) faults.push(`${it.id} in ${it.slot} and ${id} overlap by ${d.toFixed(2)}`);
        }
      }
      return faults;
    },
  };
}
