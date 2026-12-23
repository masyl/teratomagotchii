/** For the checks of the room and its places, in the page: `await h.game(installSeen)`, then window.look. */
export function installSeen(game) {
  const V = game.camera.position.constructor;
  const Ray = game.pointer.ray(0, 0).constructor;
  const cast = (meshes, ray) => {
    let best = null;
    const [a, b, c, p] = [new V(), new V(), new V(), new V()];
    for (const object of meshes) {
      const { position } = object.geometry.attributes;
      const { index } = object.geometry;
      const local = new Ray().copy(ray).applyMatrix4(object.matrixWorld.clone().invert());
      const back = [object.material].flat()[0].side !== 2;
      for (let i = 0, n = index?.count ?? position.count; i < n; i += 3) {
        [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k));
        if (!local.intersectTriangle(a, b, c, back, p)) continue;
        const distance = p.applyMatrix4(object.matrixWorld).distanceTo(ray.origin);
        if (!best || distance < best.distance) best = { object, distance, point: p.toArray() };
      }
    }
    return best;
  };
  const namesOf = (hit) => {
    const names = [];
    for (let o = hit?.object; o && o !== game.room.group; o = o.parent) if (o.name) names.push(o.name);
    return names.length ? names : ['nothing'];
  };
  window.look = {
    /** The camera turned to one of the looks of the place, at once. */
    async to(name) {
      await game.scenes.look(name, { duration: 0 });
      game.time.advance(0.5);
    },
    /** `n` × `n` rays all over the picture → the named parts of the room they meet, with how many. */
    seen(n = 40) {
      game.room.group.updateMatrixWorld(true);
      const meshes = game.room.group.getObjectsByProperty('isMesh', true).filter((o) => o.visible);
      const found = {};
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        for (const name of namesOf(cast(meshes, game.pointer.ray(((i + 0.5) / n) * 2 - 1, ((j + 0.5) / n) * 2 - 1)))) found[name] = (found[name] ?? 0) + 1;
      }
      return found;
    },
    /** What a line straight down at (x, z) meets of the room: { y, names }. */
    below(x, z) {
      const ray = new Ray(new V(x, 60, z), new V(0, -1, 0));
      const hit = cast(game.room.group.getObjectsByProperty('isMesh', true), ray);
      return { y: hit?.point[1] ?? null, names: namesOf(hit) };
    },
  };
}
