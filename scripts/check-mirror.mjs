#!/usr/bin/env bun
/**
 * The place before the wardrobe mirror (ARCHITECTURE §10.4), every package real, at both sizes: the view, that the glass really shows
 * Gotchii and the hands (in both renderers, at all five pixel sizes), that a bank of fog without a shape hides where Toma is, for the eye and for a photo, the
 * camera at home there, the resets, a reload, and what the reflection costs. → shots/mirror-*.png
 *   --cost   only the cost
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';
import { endsWell, wristEnds } from './lib/wrist.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const V = game.camera.position.constructor;
  const [mirror] = game.pipeline.mirrors;
  const glass = mirror.mesh;
  const across = (p) => {
    const q = glass.worldToLocal(p.clone());
    q.z *= -1;
    return glass.localToWorld(q);
  };
  const ndc = (p, camera = game.camera) => p.clone().project(camera);
  window.m = {
    V, mirror, glass,
    /** Where a point of the world shows in the glass: pixels of the game from the bottom left. */
    image(p) {
      const [w, h] = game.pipeline.sizes.scene;
      const { x, y } = ndc(across(p));
      return [((x + 1) / 2) * w, ((y + 1) / 2) * h];
    },
    /** The rectangle of the glass on the screen, CSS px from the top left. */
    rect() {
      const { width } = glass.geometry.parameters;
      const at = (x, y) => ndc(new V(x, y, glass.getWorldPosition(new V()).z)); // straight across, at that height over the trunk
      const [low, l, r] = [at(0, 0), at(-width / 2, 20), at(width / 2, 20)];
      return { left: ((l.x + 1) / 2) * innerWidth, right: ((r.x + 1) / 2) * innerWidth, bottom: ((1 - low.y) / 2) * innerHeight, top: ((1 - at(0, 100).y) / 2) * innerHeight };
    },
    /** What changes in the glass between two pictures: how many pixels, their middle and what they span; `above`: rows from there up only. */
    apart(a, b, above = 0) {
      const { left, right } = m.rect();
      const k = a.w / innerWidth;
      let [n, x, y] = [0, 0, 0];
      const span = [Infinity, Infinity, -Infinity, -Infinity];
      for (let j = Math.ceil(above); j < a.h; j++) for (let i = Math.ceil(left * k); i < right * k; i++) {
        const at = (j * a.w + i) * 4;
        if (Math.abs(a.data[at] - b.data[at]) + Math.abs(a.data[at + 1] - b.data[at + 1]) + Math.abs(a.data[at + 2] - b.data[at + 2]) < 24) continue;
        n++;
        x += i;
        y += j;
        [span[0], span[1], span[2], span[3]] = [Math.min(span[0], i), Math.min(span[1], j), Math.max(span[2], i), Math.max(span[3], j)];
      }
      return { n, at: [x / n, y / n], span };
    },
    /**
     * The fog alone: everything but the glass is gone, and what is behind it all is white, then black. → for each pixel how much of that
     * the glass lets through, 0..1; `take`: what makes the picture, as rows of [r, g, b, …] of `per` numbers.
     */
    fog(take) {
      const gone = [];
      game.world.traverse((o) => (o.isMesh || o.isPoints || o.isLine) && o !== glass && o.visible && gone.push(o));
      const { background } = game.world;
      try {
        for (const o of gone) o.visible = false;
        const [white, black] = ['#ffffff', '#000000'].map((color) => {
          game.world.background = background.clone().set(color);
          return take();
        });
        return white.map((v, i) => v - black[i]);
      } finally {
        for (const o of gone) o.visible = true;
        game.world.background = background;
      }
    },
    async go(id) {
      const there = game.scenes.goTo(id, { fade: 0 });
      game.time.advance(0.1);
      await there;
      game.time.advance(0.5);
    },
    tap(target, settle = 1) {
      game.debug.moveTo(target);
      game.time.advance(0.35);
      const { x, y } = game.debug.screenOf(target);
      game.debug.pointer('down', x, y);
      game.time.advance(0.12);
      game.debug.pointer('up', x, y);
      game.time.advance(settle);
    },
    /** The hands out of the way, everything as at the start. */
    fresh() {
      game.controls.drop('all', { force: true });
      game.controls.setMode('right');
      game.gotchii.reset();
      game.objects.reset();
      game.debug.moveTo([innerWidth < 500 ? 8 : 16, 0, 16]);
      game.time.advance(1.5);
    },
  };
  return null;
};
const reload = async (h, query) => {
  const url = new URL(h.page.url());
  await h.page.goto(`${url.origin}/?paused=1&footsteps=0${query}`);
  await h.page.waitForFunction(() => window.__game?.ready);
  await h.game((game) => game.ready.then(() => null));
  await h.game(installOverlap);
  await h.game(install);
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right&scene=mirror&vision=full', size });
  const g = h.game;
  try {
    await g(installOverlap);
    await g(install);

    // --- The view ---
    let s = await g((game) => {
      m.fresh();
      const { mirror: glass, ...rest } = m;
      const him = game.gotchii.center();
      const eye = game.camera.position.clone();
      const k = innerWidth / game.pipeline.sizes.scene[0];
      const css = ([x, y]) => [x * k, innerHeight - y * k];
      const bar = Math.max(...[...document.querySelectorAll('[data-ui="place"], [data-ui="reset"], [data-ui="time"]')].map((b) => b.getBoundingClientRect().bottom));
      return {
        id: game.scenes.current.id, name: document.querySelector('[data-ui="place"]').textContent.trim(), here: game.objects.list.map((o) => o.id), toTry: game.objects.toTry.some((o) => o.id === 'camera'),
        rect: m.rect(), bar, him: css(m.image(him)), face: css(m.image(eye)), real: game.debug.screenOf('gotchii'), faults: solid.faults(),
        unseen: game.objects.list.filter((o) => { const { x, y } = game.debug.screenOf(o.id); return !(x > 8 && x < innerWidth - 8 && y > bar && y < innerHeight - 60); }).map((o) => o.id),
        ceiling: game.room.plan.topY - game.room.plan.floorY,
      };
    });
    await h.shot(`mirror${tag}`);
    assert.deepEqual([s.id, s.name, s.here, s.toTry, s.faults, s.unseen], ['mirror', 'Mirror', ['camera', 'hat', 'sock', 'comb', 'scissors'], false, [], []], JSON.stringify(s));
    assert(s.rect.left > size[0] * 0.1 && s.rect.right < size[0] * 0.9 && s.rect.top < 0 && s.rect.bottom > size[1] * 0.4, JSON.stringify(s.rect));
    for (const [name, [x, y]] of [['him', s.him], ['the face', s.face]]) assert(x > s.rect.left && x < s.rect.right && y > s.bar && y < s.rect.bottom, `${name} at ${[x, y]}, ${JSON.stringify(s)}`);
    assert(s.real.y - s.him[1] > 60, 'his image is clear of him');
    passed(`the view${tag}`, s);

    // --- It shows Gotchii and the hands, where a mirror does ---
    for (const renderer of ['stable', 'classic']) for (const step of [0, 1, 2, 3, 4]) {
      s = await g((game, [renderer, step]) => {
        game.pipeline.setRenderer(renderer);
        game.pipeline.setDensity(step);
        m.fresh();
        const px = game.pipeline.pixel.size;
        const out = {};
        // Gotchii: taken away, what changes over his own top is his image.
        const him = game.interactables.get('gotchii').object3D;
        const top = m.image(game.gotchii.center())[1];
        const real = game.debug.screenOf([him.position.x, game.interactables.get('gotchii').crown(), him.position.z]);
        const above = (innerHeight - real.y) / px + 30 / px;
        const withHim = game.debug.pixels();
        him.visible = false;
        const without = game.debug.pixels();
        him.visible = true;
        const seen = m.apart(withHim, without, above);
        out.him = { n: seen.n, off: Math.abs(seen.at[0] - m.image(game.gotchii.center())[0]) * px, high: seen.span[3] - top };
        // A hand, held up beside him.
        game.debug.moveTo([9, 6, -6]);
        game.time.advance(1.5);
        const hand = game.hands.right;
        const palm = hand.markerWorld('palm_center', new m.V());
        const mirror = hand.mirror;
        const a = game.debug.pixels();
        const there = m.image(palm);
        mirror.visible = false;
        const b = game.debug.pixels();
        mirror.visible = true;
        const own = (innerHeight - game.debug.screenOf(palm.toArray()).y) / px;
        const change = m.apart(a, b, own + 70 / px);
        out.hand = { n: change.n, off: Math.hypot(change.at[0] - there[0], change.at[1] - there[1]) * px };
        return out;
      }, [renderer, step]);
      const px = [2, 3, 4, 6, 9][step];
      const note = `${renderer}, ${px} px${tag}`;
      assert(s.him.n > 1500 / px ** 2 && s.him.off < 26 && s.him.high > 0, `${note}: ${JSON.stringify(s)}`);
      assert(s.hand.n > 500 / px ** 2 && s.hand.off < 70, `${note}: ${JSON.stringify(s)}`);
      await h.shot(`mirror-${renderer}-px${step + 1}${tag}`);
      passed(`he and the hand are in the glass: ${note}`, s);
      await g((game) => (game.debug.moveTo([0, 6, -16]), game.time.advance(1), null));
      const ends = await h.game(wristEnds, 'right');
      assert(endsWell(ends), `${note}: the hand ends ${ends}`);
    }
    await g((game) => (game.pipeline.setRenderer('stable'), game.pipeline.setDensity(1)));

    // --- Fogged where Toma would be; clear beside him ---
    s = await g((game) => {
      m.fresh();
      const [x, y] = m.image(game.camera.position).map(Math.round);
      const read = (picture, x, y, r = 4) => {
        let [n, sum] = [0, [0, 0, 0]];
        for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++, n++) for (let c = 0; c < 3; c++) sum[c] += picture.data[(j * picture.w + i) * 4 + c];
        return sum.map((v) => v / n);
      };
      const diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
      const before = game.debug.pixels();
      const desk = game.room.part('desk').group;
      desk.visible = false;
      const wall = game.room.group.getObjectByName('wall-desk');
      wall.visible = false;
      const after = game.debug.pixels();
      desk.visible = wall.visible = true;
      // Beside him, under the bank, the room is seen.
      const { n } = m.apart(before, after, before.h * 0.55);
      const low = Math.round(y - m.image(game.camera.position.clone().add(new m.V(0, -12, 0)))[1]);
      return { face: read(before, x, y), leaks: diff(read(before, x, y), read(after, x, y)), chest: diff(read(before, x, y - low), read(after, x, y - low)), beside: n };
    });
    assert(s.leaks < 14 && s.chest < 14 && s.beside > 150 && Math.max(...s.face) > 60, JSON.stringify(s));
    passed(`fogged where he would be${tag}`, s);

    // --- The bank has no shape: whole from side to side over the place of his head, an uneven edge under it, and no trace of where he is ---
    for (const renderer of ['stable', 'classic']) for (const look of ['front', 'left', 'right']) {
      s = await g(async (game, [renderer, look]) => {
        game.pipeline.setRenderer(renderer);
        m.fresh();
        await game.scenes.look(look, { duration: 0 });
        game.time.advance(0.3);
        const { V, glass } = m;
        const [w, h] = game.pipeline.sizes.scene;
        const eye = game.camera.position.clone();
        const clear = m.fog(() => Array.from({ length: w * h }, ((picture) => (_, i) => (picture.data[i * 4] + picture.data[i * 4 + 1] + picture.data[i * 4 + 2]) / 765)(game.debug.pixels())));
        // Every other centimetre across the glass and up it: how high over his eyes the line through there is at his distance.
        const { width, height } = glass.geometry.parameters;
        const from = glass.worldToLocal(eye.clone());
        const columns = [];
        for (let x = -width / 2 + 1; x < width / 2; x += 1) {
          const column = [];
          for (let y = -height / 2 + 1; y < height / 2; y += 0.5) {
            const p = glass.localToWorld(new V(x, y, 0)).project(game.camera);
            const [px, py] = [Math.floor(((p.x + 1) / 2) * w), Math.floor(((p.y + 1) / 2) * h)];
            if (p.z < 1 && px >= 0 && px < w && py >= 0 && py < h) column.push([(y - from.y) * 2, clear[py * w + px]]);
          }
          if (column.length && column[0][0] < -40 && column.at(-1)[0] > -9) columns.push([x, column]); // seen from under the bank to his head
        }
        const all = columns.flatMap(([, column]) => column);
        const over = all.filter(([high]) => high > -9);
        const under = all.filter(([high]) => high < -38);
        const mean = (list) => list.reduce((sum, [, v]) => sum + v, 0) / list.length;
        // Where each column is half clear.
        const edge = columns.map(([, column]) => column.filter(([high, v]) => high > -45 && high < 0 && v > 0.45).reduce((top, [high]) => Math.max(top, high), -45));
        // How alike it is on both sides of the middle, −1..1.
        const half = edge.reduce((a, b) => a + b, 0) / edge.length;
        const alike = edge.reduce((sum, v, i) => sum + (v - half) * (edge.at(-1 - i) - half), 0) / edge.reduce((sum, v) => sum + (v - half) ** 2, 0);
        await game.scenes.look('front', { duration: 0 });
        game.time.advance(0.3);
        return { alike: +alike.toFixed(2), columns: columns.length, over: Math.max(...over.map(([, v]) => v)), under: +mean(under).toFixed(2), edge: [Math.min(...edge), Math.max(...edge)], uneven: new Set(edge).size };
      }, [renderer, look]);
      const note = `${renderer}, ${look}${tag}: ${JSON.stringify(s)}`;
      if (look !== 'front' && !s.columns) continue; // on a narrow screen a look to the side can have next to nothing of the glass
      assert(s.columns > 0 && s.over < 0.36 && s.under > 0.8, note);
      assert(s.edge[0] > -34 && s.edge[1] < -12, note);
      // From the front all of it is in view.
      if (look === 'front') assert(s.columns > 28 && s.edge[1] - s.edge[0] > 4 && s.uneven > 6 && s.alike < 0.3, note);
      passed(`the bank has no shape: ${renderer}, ${look}${tag}`, s);
    }
    await g((game) => (game.pipeline.setRenderer('stable'), game.time.advance(0.1)));
    // The same for a photo, from where the camera is held and from elsewhere: and Toma farther to one side changes no pixel of it.
    s = await g(async (game) => {
      const { takePicture, pixelsOf } = await import('/src/render/snapshot.js');
      const { V, glass } = m;
      m.fresh();
      const size = 32;
      const out = [];
      const eye = glass.worldToLocal(game.camera.position.clone());
      for (const from of [[0, 13, 18], [-6, 8, 11], [6, 17, 2], [9, 22, 12], [-14, 30, 20]]) {
        const lens = game.camera.clone();
        lens.position.set(...from);
        lens.lookAt(0, 24, -30);
        lens.fov = 56;
        lens.aspect = 1;
        lens.updateProjectionMatrix();
        lens.updateMatrixWorld();
        const take = () => takePicture(game, { matrix: lens.matrixWorld.clone(), fov: 56, size });
        const clear = m.fog(() => pixelsOf(take()).map(([r, g, b]) => (r + g + b) / 765));
        const at = glass.worldToLocal(lens.position.clone());
        const { width, height } = glass.geometry.parameters;
        let [over, n, under] = [0, 0, null]; // null: what is under the bank is not in the picture
        for (let x = -width / 2 + 1.5; x < width / 2 - 1; x += 1) for (let y = -height / 2 + 1; y < height / 2; y += 1) {
          const p = glass.localToWorld(new V(x, y, 0)).project(lens);
          const [px, py] = [Math.floor(((p.x + 1) / 2) * size), Math.floor(((1 - p.y) / 2) * size)];
          if (px < 0 || px >= size || py < 0 || py >= size) continue;
          const high = at.y + ((y - at.y) * (at.z + eye.z)) / at.z - eye.y;
          const v = clear[py * size + px];
          if (high > -6) (over = Math.max(over, v)), n++;
          else if (high < -42) under = +Math.max(under, v).toFixed(2);
        }
        const here = take();
        const x = game.camera.position.x;
        game.camera.position.x = x + 14;
        const aside = take();
        game.camera.position.x = x;
        out.push({ from, over: +over.toFixed(2), n, under, same: here === aside });
      }
      return out;
    });
    assert(s.every(({ over, n, under, same }) => n > 60 && over < 0.36 && (under === null || under > 0.8) && same) && s.filter(({ under }) => under).length >= 3, JSON.stringify(s));
    passed(`nor in a photo, from anywhere${tag}`, s);

    // --- The camera at home: framed, a photo of him before the glass, fogged where Toma stands ---
    s = await g((game) => {
      m.fresh();
      m.tap('camera', 0.5);
      game.debug.moveTo('gotchii');
      game.time.advance(1);
      return { holding: game.state().controls.holding };
    });
    await h.shot(`mirror-camera${tag}`);
    assert.deepEqual(s.holding, { left: 'camera', right: 'camera' });
    s = await g(async (game) => {
      game.controls.action();
      game.time.advance(17);
      const slot = game.objects.get('photo-1')?.slot;
      m.tap(innerWidth < 500 ? [-9, 0, 12] : [-19, 0, 6], 1.5);
      m.tap('photo-1', 1.2);
      return { slot, held: game.state().controls.holding.right };
    });
    await h.shot(`mirror-photo${tag}`);
    assert.deepEqual(s, { slot: 'camera.out', held: 'photo-1' });
    s = await g(async (game) => {
      const { takePicture, pixelsOf } = await import('/src/render/snapshot.js');
      const size = 32;
      // A lens beside him, straight at the glass; then the same with the desk's end of the room gone, and without Gotchii, who is only in the glass there.
      const lens = game.camera.clone();
      lens.position.set(9, 22, 12);
      lens.lookAt(0, 24, -30);
      lens.fov = 56;
      lens.aspect = 1;
      lens.updateProjectionMatrix();
      lens.updateMatrixWorld();
      const take = () => pixelsOf(takePicture(game, { matrix: lens.matrixWorld.clone(), fov: 56, size }));
      const a = take();
      const hidden = [game.room.part('desk').group, game.room.group.getObjectByName('wall-desk')];
      for (const o of hidden) o.visible = false;
      const b = take();
      for (const o of hidden) o.visible = true;
      const him = game.interactables.get('gotchii').object3D;
      him.visible = false;
      const c = take();
      him.visible = true;
      // Where his head is in that picture.
      const head = m.glass.worldToLocal(game.camera.position.clone());
      head.z *= -1;
      const at = m.glass.localToWorld(head).project(lens);
      const [cx, cy] = [((at.x + 1) / 2) * size, ((1 - at.y) / 2) * size].map(Math.floor);
      const change = (x, y) => Math.max(...a[y * size + x].map((v, i) => Math.abs(v - b[y * size + x][i])));
      let n = 0;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) n += Math.max(...a[y * size + x].map((v, i) => Math.abs(v - c[y * size + x][i]))) > 40;
      // Shown big, for the eye.
      const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
      a.forEach((c, i) => { const c2 = canvas.getContext('2d'); c2.fillStyle = `rgb(${c})`; c2.fillRect(i % size, Math.floor(i / size), 1, 1); });
      const hands = game.debug.pixels(); // the screen's own picture is back in the glass
      Object.assign(canvas.style, { position: 'fixed', left: '10px', top: '180px', width: '320px', imageRendering: 'pixelated', zIndex: 99 });
      document.body.append(canvas);
      window.shown = canvas;
      return { at: [cx, cy], face: a[cy * size + cx], leak: change(cx, cy), him: n, again: hands.w };
    });
    await h.shot(`mirror-picture${tag}`);
    await g(() => window.shown.remove());
    assert(s.at.every((v) => v > 2 && v < 30) && s.leak <= 24 && s.him > 6 && Math.max(...s.face) > 60, JSON.stringify(s));
    passed(`a photo of the glass is fogged where he stands${tag}`, s);

    // --- The light of the room is in the glass ---
    const mean = () => g((game) => {
      const { data, w } = game.debug.pixels();
      const { left, right } = m.rect();
      const k = w / innerWidth;
      let [n, sum] = [0, 0];
      for (let i = 0; i < data.length; i += 4) {
        const [x, y] = [(i / 4) % w, Math.floor(i / 4 / w)];
        if (x < left * k || x > right * k || y < (data.length / 4 / w) * 0.6) continue;
        sum += data[i] + data[i + 1] + data[i + 2];
        n++;
      }
      return sum / n / 3;
    });
    const light = {};
    for (const [name, hour, bulb, lamp] of [['night', 22, true, true], ['morning', 9, true, true], ['evening', 18, false, true], ['dark', 23, false, false]]) {
      await g((game, [hour, bulb, lamp]) => {
        m.fresh();
        game.clock.setTime(hour);
        game.room.lights.set('bulb', bulb);
        game.room.lights.set('lamp', lamp);
        game.time.advance(0.3);
      }, [hour, bulb, lamp]);
      light[name] = Math.round(await mean());
      await h.shot(`mirror-${name}${tag}`);
    }
    assert(light.morning > light.night && light.night > light.dark * 1.2, JSON.stringify(light));
    passed(`the light is in the glass too${tag}`, light);
    await g((game) => (game.reset.scene(), game.vision.set?.('toma'), game.time.advance(0.5)));
    for (const name of ['left', 'right']) {
      await g(async (game, name) => (await game.scenes.look(name, { duration: 0 }), game.time.advance(0.5)), name);
      await h.shot(`mirror-look-${name}${tag}`);
    }

    // --- Kept, reset, and nothing drawn elsewhere ---
    s = await g(async (game) => {
      game.scenes.reset();
      game.store.save();
      return { photos: game.objects.list.map((o) => o.id), camera: { ...game.objects.get('camera').spot }, faults: solid.faults() };
    });
    assert.deepEqual([s.photos, s.faults], [['camera', 'hat', 'sock', 'comb', 'scissors', 'photo-1'], []], JSON.stringify(s));
    await reload(h, '&vision=toma');
    const again = await g((game) => ({ id: game.scenes.current.id, photos: game.objects.list.map((o) => o.id), camera: { ...game.objects.get('camera').spot } }));
    assert.deepEqual(again, { id: 'mirror', photos: s.photos, camera: s.camera });
    await g((game) => (m.fresh(), game.debug.moveTo('gotchii'), game.time.advance(1)));
    await h.shot(`mirror-toma${tag}`);
    s = await g(async (game) => {
      const out = { mirror: m.mirror.draw(game.camera) };
      for (const id of ['bed', 'desk']) {
        await m.go(id);
        out[id] = [];
        for (const name of ['front', 'left', 'right']) {
          await game.scenes.look(name, { duration: 0 });
          out[id].push(m.mirror.draw(game.camera));
        }
      }
      out.here = game.objects.list.some((o) => o.id === 'camera');
      return out;
    });
    assert.deepEqual(s, { mirror: true, bed: [false, false, false], desk: [false, false, false], here: false });
    passed(`kept over a reload; at the desk and on the bed the glass is not drawn${tag}`);
  } finally {
    await h.close();
  }
}

/** What the reflection costs: calls, triangles, and the time of a frame with and without it, the graphics card waited for. */
async function cost() {
  const h = await launch({ query: 'footsteps=0&mode=both&scene=mirror' });
  try {
    await h.game(install);
    const s = await h.game((game) => {
      const { pipeline } = game;
      const { info } = pipeline.renderer;
      const gl = pipeline.renderer.getContext();
      const bytes = new Uint8Array(4);
      info.autoReset = false;
      const out = {};
      for (const renderer of ['stable', 'classic']) {
        pipeline.setRenderer(renderer);
        for (const on of [true, false]) {
          m.mirror.on = on;
          const times = [];
          for (let i = 0; i < 90; i++) {
            info.reset();
            const t = performance.now();
            pipeline.render();
            const cpu = performance.now() - t;
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
            if (i > 15) times.push([cpu, performance.now() - t]);
          }
          const median = (k) => times.map((t) => t[k]).sort((a, b) => a - b)[times.length >> 1];
          out[`${renderer} ${on ? 'with' : 'without'}`] = { ms: +median(1).toFixed(2), cpu: +median(0).toFixed(2), calls: info.render.calls, triangles: info.render.triangles };
        }
      }
      m.mirror.on = true;
      return out;
    });
    console.log('cost', JSON.stringify(s, null, 1));
  } finally {
    await h.close();
  }
}

if (!process.argv.includes('--cost')) {
  await suite([1280, 800]);
  await suite([390, 844]);
}
await cost();
console.log('mirror ok');
