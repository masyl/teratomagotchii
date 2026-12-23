/**
 * What the checks of the stable renderer measure with (ARCHITECTURE §15). `installLab` runs in the page:
 * `await h.game(installLab)`; it leaves `window.lab`.
 */
export function installLab(game) {
  const V = game.camera.position.constructor;
  const { pipeline, world, camera } = game;
  const lab = {
    V,
    /** Draw and read the canvas: { w, h, data: Uint32Array }, one entry per pixel of the canvas. */
    frame() {
      pipeline.render();
      const gl = pipeline.renderer.getContext();
      const [w, tall] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const bytes = new Uint8Array(w * tall * 4);
      gl.readPixels(0, 0, w, tall, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      return { w, h: tall, data: new Uint32Array(bytes.buffer) };
    },
    use(id, { size = 2, ...rest } = {}) {
      pipeline.stable.texelSize = size;
      pipeline.setRenderer(id);
      for (const [name, on] of Object.entries({ objects: true, hands: true, hold: false, tint: false, gotchii: true, texelObjects: false, texelHands: false, texelGotchii: false, dither: true, fine: true, ...rest })) pipeline.stable.set(name, on);
    },
    /** Only the meshes under `roots` draw, on black. Returns the way back. */
    alone(roots) {
      const kept = new Set();
      for (const root of roots) root.traverse((o) => kept.add(o));
      const hidden = [];
      world.traverse((o) => o.isMesh && !kept.has(o) && o.visible && hidden.push(o));
      for (const o of hidden) o.visible = false;
      const { background } = world;
      world.background = null;
      return () => {
        for (const o of hidden) o.visible = true;
        world.background = background;
      };
    },
    /** cm of one game pixel at a world point, and the camera's axes. */
    ruler(at) {
      camera.updateMatrixWorld();
      const depth = -at.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const px = (2 * Math.tan((camera.fov * Math.PI) / 360) * depth) / (innerHeight / pipeline.pixel.size);
      const [right, up, back] = [new V(), new V(), new V()];
      camera.matrixWorld.extractBasis(right, up, back);
      return { px, right, up, toward: back };
    },
    /**
     * Frames of put(0), put(1), …: between two, the part of the thing's pixels that changed, at the shift
     * that fits best (within 2 pixels of where `guide(i)`, CSS px, says it went); and how far the middle of its picture strays from where `where(i)` (CSS px) says.
     */
    measure(steps, put, where, guide = null) {
      put(0);
      let before = null;
      let last = null;
      const changes = [];
      let stray = 0;
      let start = null;
      let covered = 0;
      for (let i = 0; i <= steps; i++) {
        put(i);
        const f = lab.frame();
        const empty = f.data[0];
        let [x0, y0, x1, y1, n, sx, sy] = [f.w, f.h, 0, 0, 0, 0, 0];
        for (let y = 0, k = 0; y < f.h; y++)
          for (let x = 0; x < f.w; x++, k++) {
            if (f.data[k] === empty) continue;
            n++;
            sx += x;
            sy += y;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        covered = n;
        const unit = [innerWidth / f.w, innerHeight / f.h];
        const true_ = where?.(i);
        const middle = true_ && [(sx / n) * unit[0] - true_.x, -(sy / n) * unit[1] - true_.y];
        start ??= middle;
        if (middle) stray = Math.max(stray, Math.hypot(middle[0] - start[0], middle[1] - start[1]));
        const g = guide?.(i) ?? { x: 0, y: 0 };
        if (before) {
          let best = Infinity;
          const [gx, gy] = [Math.round((last.x - g.x) / unit[0]), Math.round((g.y - last.y) / unit[1])];
          const reach = 2 + Math.max(Math.abs(gx), Math.abs(gy));
          for (let dy = gy - 2; dy <= gy + 2 && best; dy++)
            for (let dx = gx - 2; dx <= gx + 2 && best; dx++) {
              let bad = 0;
              for (let y = Math.max(y0 - 3, reach); y <= Math.min(y1 + 3, f.h - 1 - reach) && bad < best; y++)
                for (let x = Math.max(x0 - 3, reach); x <= Math.min(x1 + 3, f.w - 1 - reach); x++)
                  if (f.data[y * f.w + x] !== before.data[(y + dy) * f.w + x + dx]) bad++;
              best = Math.min(best, bad);
            }
          changes.push(best / n);
        }
        before = f;
        last = g;
      }
      const sum = changes.reduce((a, b) => a + b, 0);
      return { mean: sum / changes.length, sum, most: Math.max(...changes), still: changes.filter((c) => c === 0).length / changes.length, stray, covered };
    },
    /**
     * What the paint of a thing does on its surface. Points spread evenly over the meshes under `roots` are
     * followed through put(0), put(1), …; between two frames, the part of those in plain view that show
     * another colour. A thing painted for good scores what the size of the pixels alone makes of it.
     * `flicker`: the part that changed and is back two frames later. `inside`: points a pixel and a half
     * or more from every edge.
     */
    track(steps, put, roots, { count = 5000, grid = null } = {}) {
      const { renderer } = pipeline;
      const [Target, Material] = [pipeline.sceneTarget.constructor, pipeline._quad.material.constructor];
      const [w, tall] = [innerWidth, innerHeight];
      const target = new Target(w, tall, { type: 1015, minFilter: 1003, magFilter: 1003 });
      const material = new Material({
        vertexShader: 'varying float d; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); d = -v.z; gl_Position = projectionMatrix * v; }',
        fragmentShader: 'varying float d; void main() { gl_FragColor = vec4(d, 0.0, 0.0, 1.0); }',
        side: 2,
        blending: 0,
      });
      const depths = new Float32Array(w * tall * 4);
      put(0);
      world.updateMatrixWorld();
      const meshes = [];
      for (const root of roots) root.traverseVisible((o) => o.isMesh && meshes.push(o));
      // Triangles, by area.
      const [a, b, c] = [new V(), new V(), new V()];
      const corners = (mesh, f) => {
        const { index, attributes: { position } } = mesh.geometry;
        [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, index ? index.getX(f * 3 + k) : f * 3 + k).applyMatrix4(mesh.matrixWorld));
      };
      const area = () => b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
      const tris = [];
      let total = 0;
      for (const mesh of meshes) {
        const n = (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
        for (let f = 0; f < n; f++) {
          corners(mesh, f);
          total += area();
          tris.push([mesh, f, total]);
        }
      }
      let seed = 1;
      const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      const points = [];
      for (let i = 0, k = 0; i < count; i++) {
        while (k < tris.length - 1 && tris[k][2] < ((i + 0.5) / count) * total) k++;
        let [u, v] = [rng(), rng()];
        if (u + v > 1) [u, v] = [1 - u, 1 - v];
        points.push({ mesh: tris[k][0], f: tris[k][1], u, v, colours: [] });
      }
      const eye = camera.position;
      const p = new V();
      const reach = Math.ceil(1.5 * pipeline.pixel.size);
      for (let i = 0; i <= steps; i++) {
        put(i);
        world.updateMatrixWorld();
        const f = lab.frame();
        const own = pipeline.rendererId === 'stable' && pipeline.stable.state();
        const g = own && own.grids[own.on[grid]];
        const [dx0, dy0] = g ? [g.shift[0] - g.shown[0], g.shift[1] - g.shown[1]] : [0, 0];
        const layers = camera.layers.mask;
        camera.layers.enableAll();
        world.overrideMaterial = material;
        renderer.setRenderTarget(target);
        renderer.setClearColor(0, 1);
        renderer.clear();
        renderer.render(world, camera);
        renderer.readRenderTargetPixels(target, 0, 0, w, tall, depths);
        renderer.setRenderTarget(null);
        world.overrideMaterial = null;
        camera.layers.mask = layers;
        const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= tall ? 0 : depths[(y * w + x) * 4]);
        for (const q of points) {
          corners(q.mesh, q.f);
          p.copy(a).addScaledVector(b.clone().sub(a), q.u).addScaledVector(c.clone().sub(a), q.v);
          const normal = b.sub(a).cross(c.sub(a)).normalize();
          const facing = Math.abs(normal.dot(eye.clone().sub(p).normalize()));
          const depth = -p.clone().applyMatrix4(camera.matrixWorldInverse).z;
          p.project(camera);
          const [x, y] = [Math.floor(((p.x + 1) / 2) * w), Math.floor(((p.y + 1) / 2) * tall)];
          // (Its picture stands where its grid was put, up to half a CSS px from the true place.)
          const cx = Math.floor((((p.x + 1) / 2) * w + dx0) * f.w / w);
          const cy = Math.floor((((p.y + 1) / 2) * tall + dy0) * f.h / tall);
          const level = (dx, dy) => Math.abs(at(x + dx, y + dy) - depth) < 0.25 + (0.05 * Math.hypot(dx, dy)) / Math.max(facing, 0.1);
          let colour = -1;
          if (facing > 0.2 && level(0, 0) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => level(dx * reach, dy * reach)))
            colour = f.data[cy * f.w + cx];
          q.colours.push(colour);
        }
      }
      target.dispose();
      material.dispose();
      let [seen, changed, twice, flickers] = [0, 0, 0, 0];
      for (const { colours: k } of points)
        for (let i = 1; i <= steps; i++) {
          if (k[i] < 0 || k[i - 1] < 0) continue;
          seen++;
          if (k[i] !== k[i - 1]) changed++;
          if (i < 2 || k[i - 2] < 0) continue;
          twice++;
          if (k[i] === k[i - 2] && k[i] !== k[i - 1]) flickers++;
        }
      return { surface: changed / seen, flicker: flickers / twice, inside: seen / steps };
    },
    /**
     * What `root` does while `step(i)` runs the game, kept: → put(i), the same frames for every renderer
     * (Gotchii blinks when he likes).
     */
    record(root, steps, step) {
      const frames = [];
      for (let i = 0; i <= steps; i++) {
        if (i) step(i);
        const frame = [];
        root.traverse((o) => {
          const live = o.isMesh ? Object.values(o.geometry.attributes).filter((a) => a.usage === 35048).map((a) => [a, a.array.slice()]) : [];
          frame.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.visible, live, o.material?.color?.clone()]);
        });
        frames.push(Object.assign(frame, { centre: game.gotchii.center() }));
      }
      const put = (i) => {
        put.centre = frames[i].centre;
        for (const [o, position, quaternion, scale, visible, live, color] of frames[i]) {
          o.position.copy(position);
          o.quaternion.copy(quaternion);
          o.scale.copy(scale);
          o.visible = visible;
          if (color) o.material.color.copy(color);
          for (const [attribute, array] of live) {
            attribute.array.set(array);
            attribute.needsUpdate = true;
          }
        }
      };
      return put;
    },
    /** Gotchii while he breathes, is poked, squeezed or turned, kept as put(i). */
    gotchii(what, steps = 90) {
      const it = game.interactables.get('gotchii');
      const { gotchii } = game;
      gotchii.reset();
      for (let i = 0; i < 240; i++) gotchii.update(1 / 60);
      if (what === 'poked') it.onPoke({ point: gotchii.center().add({ x: 3, y: 3, z: 6 }) });
      if (what === 'turned inside-out') gotchii.flip(true);
      return lab.record(it.object3D, steps, () => gotchii.update(1 / 60));
    },
    /** The motions of a check: i → offset (Vector3) and turn (radians about world up). */
    motions(at, steps) {
      const { px, right, up, toward } = lab.ruler(at);
      const by = (v, cm) => (i) => ({ offset: v.clone().multiplyScalar((i / steps) * cm), turn: 0 });
      const travel = (steps / 8) * px; // an eighth of a pixel per frame
      return {
        sideways: by(right, travel),
        upward: by(up, travel),
        diagonal: by(right.clone().addScaledVector(up, 0.6).normalize(), travel),
        approach: by(toward, 12),
        turning: (i) => ({ offset: new V(), turn: ((i / steps) * 30 * Math.PI) / 180 }),
      };
    },
    object(id, motion, { steps = 96, track = false } = {}) {
      const it = game.interactables.get(id);
      const { position, quaternion } = it.object3D;
      const [p0, q0] = [position.clone(), quaternion.clone()];
      const back = lab.alone([it.object3D]);
      const move = lab.motions(p0, steps)[motion];
      const put = (i) => {
        const { offset, turn } = move(i);
        position.copy(p0).add(offset);
        quaternion.setFromAxisAngle(new V(0, 1, 0), turn).multiply(q0);
      };
      const rigid = motion !== 'turning' && motion !== 'approach';
      const out = track ? lab.track(steps, put, [it.object3D], { grid: id }) : lab.measure(steps, put, rigid ? () => game.debug.screenOf(position.toArray()) : null, () => game.debug.screenOf(position.toArray()));
      position.copy(p0);
      quaternion.copy(q0);
      back();
      return out;
    },
    /** `roots(hand)`: what is seen; the hand moves by its aim, what it holds follows. */
    hand(motion, { arm = false, held = false, steps = 96, side = 'right', track = false } = {}) {
      const hand = game.hands[side];
      const it = held && game.interactables.get(hand.holding);
      const back = lab.alone([hand.mirror, ...(arm ? [hand.forearm.object] : []), ...(it ? [it.object3D] : [])]);
      const a0 = hand._aim.clone();
      const facing = hand._poser.pose.root;
      const move = lab.motions(a0, steps)[motion];
      const put = (i) => {
        const { offset, turn } = move(i);
        hand.setFacing([facing[0], facing[1] + (turn * 180) / Math.PI, facing[2]]);
        hand.aim(a0.clone().add(offset));
        hand.snap();
        if (it) game.controls.lateUpdate(0);
      };
      const rigid = motion !== 'turning' && motion !== 'approach' && !arm;
      const out = track ? lab.track(steps, put, [hand.mirror], { grid: side }) : lab.measure(steps, put, rigid ? () => game.debug.screenOf(hand.markerWorld('palm_center').toArray()) : null, () => game.debug.screenOf(hand.markerWorld('palm_center').toArray()));
      hand.setFacing(null);
      hand.aim(a0);
      hand.snap();
      back();
      return out;
    },
    /** Pictures of put(0..count-1) in both renderers, cut out around `at` (CSS px), as one PNG. */
    strip(count, put, at, { size = [220, 180], zoom = 2, options } = {}) {
      const sheet = document.createElement('canvas');
      sheet.width = count * (size[0] * zoom + 6);
      sheet.height = 2 * (size[1] * zoom + 6);
      const g = sheet.getContext('2d');
      g.imageSmoothingEnabled = false;
      ['classic', 'stable'].forEach((id, row) => {
        lab.use(id, options);
        for (let i = 0; i < count; i++) {
          put(i);
          pipeline.render();
          const c = pipeline.canvas;
          const [kx, ky] = [c.width / innerWidth, c.height / innerHeight];
          g.drawImage(c, (at.x - size[0] / 2) * kx, (at.y - size[1] / 2) * ky, size[0] * kx, size[1] * ky, i * (size[0] * zoom + 6), row * (size[1] * zoom + 6), size[0] * zoom, size[1] * zoom);
        }
      });
      put(0);
      return sheet.toDataURL('image/png');
    },
  };
  window.lab = lab;
}
