#!/usr/bin/env bun
/**
 * The stable renderer (ARCHITECTURE §15): it is the classic picture when no grid is its own, it leaves no
 * trace on the classic one, and how much the picture of a moving thing changes from frame to frame in
 * both, once its displacement is taken out. Sequences under shots/stable-*.png: the top row classic, the
 * bottom row stable.
 *
 *   bun scripts/check-stable.mjs            everything
 *   bun scripts/check-stable.mjs --shots    the sequences only
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const shotsOnly = process.argv.includes('--shots');
const h = await launch({ query: 'vision=full&renderer=classic' });
const check = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) h.errors.push(text);
};
const pct = (n) => `${(n * 100).toFixed(2)} %`;

/** In the page: `lab`, what every measurement uses. */
await h.game((game) => {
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
    use(id, options = {}) {
      pipeline.setRenderer(id);
      for (const [name, on] of Object.entries({ objects: true, hands: true, hold: false, tint: false, ...options })) pipeline.stable.set(name, on);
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
    object(id, motion, steps = 96) {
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
      const out = lab.measure(steps, put, rigid ? (i) => (put(i), game.debug.screenOf(position.toArray())) : null);
      position.copy(p0);
      quaternion.copy(q0);
      back();
      return out;
    },
    /** `roots(hand)`: what is seen; the hand moves by its aim, what it holds follows. */
    hand(motion, { arm = false, held = false, steps = 96, side = 'right' } = {}) {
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
      const out = lab.measure(steps, put, rigid ? () => game.debug.screenOf(hand.markerWorld('palm_center').toArray()) : null);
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
});

const save = (name, url) => {
  mkdirSync('shots', { recursive: true });
  writeFileSync(`shots/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`     shots/${name}.png`);
};
const line = (name, c, s) =>
  console.log(
    `     ${name.padEnd(40)} classic ${pct(c.mean).padStart(8)} a frame, still ${pct(c.still).padStart(8)} | stable ${pct(s.mean).padStart(8)}, most ${pct(s.most).padStart(8)}, still ${pct(s.still).padStart(8)}` +
      (s.stray ? ` | strays ${c.stray.toFixed(1)} / ${s.stray.toFixed(1)} CSS px` : ''),
  );

try {
  await h.game((game) => game.time.advance(1));

  if (!shotsOnly) {
    // --- The same picture, by the other path ---
    for (const step of [0, 1, 2, 3, 4]) {
      const same = await h.game((game, step) => {
        const { lab } = window;
        game.pipeline.setDensity(step);
        lab.use('classic');
        const a = lab.frame();
        lab.use('stable', { objects: false, hands: false });
        const b = lab.frame();
        let bad = 0;
        const where = [];
        for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
          const k = Math.floor(((y + 0.5) * a.h) / b.h) * a.w + Math.floor(((x + 0.5) * a.w) / b.w);
          if (a.data[k] !== b.data[y * b.w + x] && bad++ % 97 === 0 && where.length < 12) where.push([x, y]);
        }
        lab.use('stable');
        lab.frame();
        lab.use('classic');
        const c = lab.frame();
        return { size: game.pipeline.pixel.size, bad, where, back: c.data.length === a.data.length && c.data.every((v, i) => v === a.data[i]), canvas: [b.w, b.h] };
      }, step);
      // (Tiles are larger than the classic target: a hand's edge through the very middle of a pixel can round the other way.)
      check(same.bad <= 3 * same.size ** 2, `${same.size} px: without grids of their own the stable picture is the classic one (${same.bad} pixels differ, canvas ${same.canvas}${same.bad ? `, at ${JSON.stringify(same.where)}` : ''})`);
      check(same.back, `${same.size} px: classic after stable is what it was`);
    }

    // --- The switch ---
    const now = () => h.game((game) => [game.pipeline.rendererId, game.settings.get('renderer'), document.querySelector('[data-ui="renderer"]').getAttribute('aria-pressed')]);
    await h.game(() => window.lab.use('classic'));
    await h.page.keyboard.press('r');
    check(String(await now()) === 'stable,stable,true', 'R goes to the stable renderer, and the setting and the button follow');
    await h.page.click('[data-ui="renderer"]');
    check(String(await now()) === 'classic,classic,false', 'the button goes back');

    const away = await h.game((game) => {
      // Turned away, with things beside and behind the camera: nothing of theirs may show up in the view.
      const { camera } = game;
      const { position } = game.interactables.get('bowl').object3D;
      const [p0, q0] = [position.clone(), camera.quaternion.clone()];
      position.set(0, 36, 60);
      const counts = ['classic', 'stable'].map((id) => {
        window.lab.use(id);
        const back = window.lab.alone([game.interactables.get('bowl').object3D]);
        const { data } = window.lab.frame();
        back();
        return data.filter((v) => v !== data[0]).length;
      });
      position.copy(p0);
      camera.quaternion.copy(q0);
      return counts;
    });
    check(away[0] === 0 && away[1] === 0, `a thing behind the camera shows in neither (${away})`);

    // --- Things on their own grids ---
    const both = async (name, fn, arg) => {
      const c = await h.game(fn, { ...arg, id: 'classic' });
      const s = await h.game(fn, { ...arg, id: 'stable' });
      line(name, c, s);
      return { c, s };
    };
    const object = (game, { id, thing, motion, options, step = 1 }) => {
      game.pipeline.setDensity(step);
      window.lab.use(id, options);
      return window.lab.object(thing, motion);
    };
    console.log('objects: part of the pixels that change per frame, an eighth of a pixel of travel each');
    for (const thing of ['sponge', 'spoon', 'bowl', 'brush', 'basin', 'towel']) {
      const { c, s } = await both(`${thing} sideways`, object, { thing, motion: 'sideways' });
      // (The towel gains least: its folds lie in one another and its weave is as fine as a pixel.)
      const gain = { basin: 3, towel: 1.5 }[thing] ?? 4;
      check(s.mean < c.mean / gain && s.still > 0.8, `${thing}: at least ${gain} times stiller, and eight frames in ten do not change`);
      check(s.stray < 3, `${thing}: its picture follows it within a pixel (${s.stray.toFixed(2)} CSS px)`);
    }
    for (const motion of ['upward', 'diagonal', 'approach', 'turning']) await both(`sponge ${motion}`, object, { thing: 'sponge', motion });
    for (const motion of ['sideways', 'approach', 'turning']) await both(`sponge ${motion}, view held`, object, { thing: 'sponge', motion, options: { hold: true } });
    for (const step of [0, 2, 3, 4]) {
      const { c, s } = await both(`sponge sideways, density ${step + 1}`, object, { thing: 'sponge', motion: 'sideways', step });
      check(s.mean < c.mean / 3, `density ${step + 1}: stiller too`);
    }

    console.log('hands');
    const hand = (game, { id, motion, options, ...rest }) => {
      game.pipeline.setDensity(1);
      window.lab.use(id, options);
      return window.lab.hand(motion, rest);
    };
    for (const motion of ['sideways', 'upward', 'diagonal', 'approach', 'turning']) {
      const { c, s } = await both(`hand ${motion}`, hand, { motion });
      if (motion === 'sideways' || motion === 'upward') check(s.mean < c.mean / 4 && s.still > 0.8, `hand ${motion}: at least four times stiller`);
    }
    for (const motion of ['sideways', 'approach', 'turning']) await both(`hand ${motion}, view held`, hand, { motion, options: { hold: true } });
    await both('hand and forearm sideways', hand, { motion: 'sideways', arm: true });
    await h.game((game) => {
      game.debug.click('sponge');
      game.time.advance(1);
    });
    const holding = await h.game((game) => game.hands.left.holding ?? game.hands.right.holding);
    check(holding === 'sponge', 'a click takes the sponge');
    const side = await h.game((game) => (game.hands.left.holding ? 'left' : 'right'));
    for (const motion of ['sideways', 'diagonal', 'approach', 'turning']) {
      const { c, s } = await both(`hand with the sponge ${motion}`, hand, { motion, side, held: true });
      if (motion === 'sideways') check(s.mean < c.mean / 4, 'hand with the sponge: at least four times stiller');
    }
    // As it is played: the pointer goes across the table in a second and the hand follows, sponge and arm with it.
    for (const [name, arm, hold] of [['', false, false], [', with the forearm', true, false], [', view held', false, true]]) {
      const { c, s } = await both(`carried by the pointer${name}`, (game, { id, arm, hold }) => {
      window.lab.use(id, { hold });
      const hand = game.hands[game.hands.left.holding ? 'left' : 'right'];
      let back = () => {};
      const put = (i) => {
        back(); // a step of the game shows again what it animates: hide the rest after each
        game.debug.pointer('move', 380 + i * 6, 430 - i * 0.8);
        game.time.advance(i ? 1 / 60 : 1);
        back = window.lab.alone([hand.mirror, ...(arm ? [hand.forearm.object] : []), game.interactables.get('sponge').object3D]);
      };
      const out = window.lab.measure(60, put, null, () => game.debug.screenOf(hand.markerWorld('palm_center').toArray()));
      back();
      return out;
    }, { arm, hold });
      check(s.mean < c.mean / 2, `carried by the pointer${name}: at least twice as still`);
    }
    const on = await h.game((game) => {
      window.lab.use('stable');
      game.pipeline.render();
      return game.pipeline.stable.state().on;
    });
    check(on.sponge === side && on.bowl === 'bowl', `the held sponge is on the hand's grid ${JSON.stringify(on)}`);
    await h.game((game) => {
      game.controls.drop(game.hands.left.holding ? 'left' : 'right');
      game.time.advance(1);
      game.objects.reset();
      game.debug.click('basin');
      game.time.advance(1);
    });
    const two = await h.game((game) => {
      window.lab.use('stable');
      game.pipeline.render();
      return { on: game.pipeline.stable.state().on, held: game.interactables.get('basin').heldBy };
    });
    check(two.held.length === 2 && ['basin', 'left', 'right'].every((k) => two.on[k] === 'pair'), `two hands and the basin share one grid ${JSON.stringify(two.on)}`);
    await h.game((game) => {
      game.controls.drop('left');
      game.time.advance(1);
      game.objects.reset();
      game.time.advance(1);
    });
  }

  // --- Sequences to look at ---
  await h.game((game) => {
    game.pipeline.setDensity(1);
    game.objects.reset();
    game.time.advance(1);
  });
  save('stable-sponge-slide', await h.game((game) => {
    const { lab } = window;
    const { position } = game.interactables.get('sponge').object3D;
    const p0 = position.clone();
    const { px, right } = lab.ruler(p0);
    return lab.strip(4, (i) => position.copy(p0).addScaledVector(right, (i / 3) * px), game.debug.screenOf('sponge'));
  }));
  save('stable-sponge-behind-gotchii', await h.game((game) => {
    const { lab } = window;
    const { position } = game.interactables.get('sponge').object3D;
    const p0 = position.clone();
    const spots = [[-9, 3, -9], [-6, 6, -9], [-9, 6, 4], [-4, 5, 8]];
    const url = lab.strip(4, (i) => position.set(...spots[i]), game.debug.screenOf('gotchii'), { size: [300, 260] });
    position.copy(p0);
    return url;
  }));
  save('stable-hand-slide', await h.game((game) => {
    const { lab } = window;
    const hand = game.hands.right;
    const a0 = hand._aim.clone();
    const { px, right } = lab.ruler(a0);
    const at = game.debug.screenOf(hand.markerWorld('palm_center').toArray());
    return lab.strip(4, (i) => (hand.aim(a0.clone().addScaledVector(right, (i / 3) * px)), hand.snap()), at, { size: [320, 240] });
  }));
  // A hand behind him, then before him; and hands that touch, then cross, on two grids.
  const put = (spots, at, size) => h.game((game, { spots, at, size }) => {
    const { V } = window.lab;
    const places = (i) => {
      for (const side of ['left', 'right']) {
        const hand = game.hands[side];
        hand.setPose('palm-down');
        hand.setFacing([-50, 0, 0]);
        hand.aim(new V(...spots[i][side]));
        hand.snap();
      }
    };
    const url = window.lab.strip(spots.length, places, at, { size, zoom: 1.5 });
    for (const side of ['left', 'right']) game.hands[side].setFacing(null);
    game.time.advance(1);
    return url;
  }, { spots, at, size });
  save('stable-hand-behind', await put([
    { left: [-25, 4, 9], right: [5, 9, -13] },
    { left: [-14, 5, -17], right: [25, 4, 9] },
    { left: [-25, 4, 9], right: [3, 9, 9] },
  ], { x: 560, y: 380 }, [560, 440]));
  save('stable-hands-touch', await put([
    { left: [-4.6, 9, 9], right: [4.6, 9, 9] },
    { left: [-2.2, 9, 9], right: [2.2, 11, 7] },
    { left: [5, 8, 7], right: [-3, 13, 11] },
  ], { x: 640, y: 480 }, [480, 440]));
  await h.game((game) => {
    game.debug.click('sponge');
    game.time.advance(0.5);
    game.debug.moveTo('gotchii');
    game.time.advance(1);
  });
  save('stable-held-on-gotchii', await h.game((game) => {
    const { lab } = window;
    const hand = game.hands[game.hands.left.holding ? 'left' : 'right'];
    const a0 = hand._aim.clone();
    const { px, right } = lab.ruler(a0);
    const put = (i) => (hand.aim(a0.clone().addScaledVector(right, (i / 3) * px)), hand.snap(), game.controls.lateUpdate(0));
    return lab.strip(3, put, game.debug.screenOf('gotchii'), { size: [420, 340] });
  }));
  await h.game(() => window.lab.use('stable', { tint: true }));
  await h.shot('stable-tint');
  await h.game((game) => {
    window.lab.use('stable');
    game.controls.drop(game.hands.left.holding ? 'left' : 'right');
    game.time.advance(1);
    game.objects.reset();
    game.debug.click('basin');
    game.time.advance(1);
  });
  save('stable-two-hands', await h.game((game) => window.lab.strip(2, (i) => {
    for (const side of ['left', 'right']) {
      const hand = game.hands[side];
      hand._a0 ??= hand._aim.clone();
      hand.aim(hand._a0.clone().add({ x: i * 0.3, y: 0, z: 0 }));
      hand.snap();
    }
    game.controls.lateUpdate(0);
  }, { x: 340, y: 420 }, { size: [640, 700], zoom: 1 })));
  await h.game((game) => {
    game.controls.drop('left');
    game.time.advance(1);
    game.objects.reset();
    game.controls.setMode('both');
    game.debug.click('gotchii');
    game.time.advance(1);
  });
  check((await h.game((game) => game.interactables.get('gotchii').heldBy.length)) === 2, 'two hands take Gotchii');
  save('stable-gotchii-held', await h.game((game) => window.lab.strip(1, () => {}, { x: 640, y: 420 }, { size: [700, 600], zoom: 1 })));
  await h.game((game) => {
    game.controls.drop('left');
    game.time.advance(1);
    game.controls.setMode('right');
    game.pipeline.setDensity(4);
    window.lab.use('stable');
    game.time.advance(1);
  });
  await h.shot('stable-density-5');
  // What a frame costs, the GPU's work included.
  for (const id of ['classic', 'stable']) {
    const ms = await h.game((game, id) => {
      game.pipeline.setDensity(1);
      window.lab.use(id);
      window.lab.frame();
      const start = performance.now();
      for (let i = 0; i < 30; i++) {
        game.pipeline.render();
        const gl = game.pipeline.renderer.getContext();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // waits for the GPU
      }
      return (performance.now() - start) / 30;
    }, id);
    console.log(`     ${id}: ${ms.toFixed(2)} ms to draw a frame at 1280×800`);
  }
} catch (err) {
  h.errors.push(err.stack);
} finally {
  await h.close();
}
console.log('check-stable ok');
