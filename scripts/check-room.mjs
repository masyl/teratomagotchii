#!/usr/bin/env bun
/**
 * The one bedroom (ARCHITECTURE §10.1), every package real, at 1280×800 and 390×844: the plan, what each view of the desk shows of
 * it, the wall spots, the lights and their state, and that a cut leaves it alone. Then shots/room-*.png: the three looks in both
 * renderers and both visions, and the room from the places that have no scene yet.
 *   --shots   only the pictures
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const only = process.argv.includes('--shots');
let count = 0;
async function check(name, fn) {
  count++;
  let note;
  try {
    note = await fn();
  } catch (err) {
    throw new Error(`${name}: ${err.message}`, { cause: err });
  }
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}

/** Helpers in the page, as window.r. */
const install = (game) => {
  const V = game.camera.position.constructor;
  /** What the middle of the way from the eye through a place on the screen (−1..1) meets first of the room: the names above it. */
  const Ray = game.pointer.ray(0, 0).constructor;
  window.r = {
    V,
    async look(name) {
      await game.scenes.look(name, { duration: 0 });
      game.time.advance(0.5);
    },
    /** Rays all over the picture → the named parts of the room they meet, with how many. */
    seen() {
      game.room.group.updateMatrixWorld(true);
      const found = {};
      const meshes = game.room.group.getObjectsByProperty('isMesh', true).filter((o) => o.visible);
      for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
        const ray = game.pointer.ray(((i + 0.5) / 24) * 2 - 1, ((j + 0.5) / 24) * 2 - 1);
        const hit = r.cast(meshes, ray);
        const names = [];
        for (let o = hit?.object; o && o !== game.room.group; o = o.parent) if (o.name) names.push(o.name);
        for (const name of names.length ? names : ['nothing']) found[name] = (found[name] ?? 0) + 1;
      }
      return found;
    },
    cast(meshes, ray) {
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
    },
  };
};

/** Eyes of the places without a scene: what the room looks like from there. */
const PLACES = {
  bed: { eye: [-80, 20, 232], at: [-40, -20, 40] },
  window: { eye: [-60, 34, 20], at: [-125, 26, 20] },
  floor: { eye: [40, -20, 120], at: [80, -50, 20] },
  mirror: { eye: [40, 40, 110], at: [30, 0, 205] },
  corner: { eye: [88, 140, 196], at: [-60, -40, 20] },
  door: { eye: [80, 140, -30], at: [-50, -45, 200] },
};

for (const size of [[1280, 800], [390, 844]]) {
  const narrow = size[0] < size[1];
  const tag = narrow ? '-390x844' : '';
  const say = (name) => `${name} (${size.join('x')})`;
  const h = await launch({ query: 'footsteps=0&mode=right&vision=full', size });
  const g = h.game;
  try {
    await g(install);
    if (!only) {
      await check(say('the plan: four walls around everything, the furniture on its floor, nothing in anything else'), async () => {
        const s = await g((game) => {
          const { plan, group } = game.room;
          group.updateMatrixWorld(true);
          const box = (o) => {
            const out = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
            for (const mesh of o.getObjectsByProperty('isMesh', true)) {
              const { position } = mesh.geometry.attributes;
              for (let i = 0; i < position.count; i++) new r.V().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray().forEach((v, k) => {
                out.min[k] = Math.min(out.min[k], v);
                out.max[k] = Math.max(out.max[k], v);
              });
            }
            return out;
          };
          const names = ['bed', 'nightstand', 'wardrobe', 'trunk', 'radiator', 'desk'];
          return { plan, boxes: Object.fromEntries(names.map((name) => [name, box(group.getObjectByName(name))])), far: game.camera.far, rooms: game.world.children.filter((o) => o === group).length };
        });
        const { minX, maxX, minZ, maxZ, floorY, topY, furniture } = s.plan;
        assert.equal(s.rooms, 1);
        assert(topY - floorY >= 230 && Math.hypot(maxX - minX, maxZ - minZ) < s.far, 'the camera reaches from corner to corner');
        const rects = Object.entries(furniture);
        for (const [name, { x, z }] of rects) assert(x[0] >= minX && x[1] <= maxX && z[0] >= minZ && z[1] <= maxZ, `${name} is in the wall`);
        for (const [i, [a, p]] of rects.entries()) for (const [b, q] of rects.slice(i + 1)) assert(p.x[0] >= q.x[1] || q.x[0] >= p.x[1] || p.z[0] >= q.z[1] || q.z[0] >= p.z[1], `${a} stands in ${b}`);
        for (const [name, { min, max }] of Object.entries(s.boxes)) {
          assert(min[0] > minX - 0.1 && max[0] < maxX + 0.1 && min[2] > minZ - 0.1 && max[2] < maxZ + 0.1 && min[1] > floorY - 0.1, `${name}: ${JSON.stringify([min, max])}`);
          const { x, z } = furniture[name];
          assert(min[0] > x[0] - 5 && max[0] < x[1] + 5 && min[2] > z[0] - 5 && max[2] < z[1] + 5, `${name} is not where the plan says: ${JSON.stringify([min, max])}`);
        }
      });

      await check(say('from the desk: the front as it was; the window wall on the left, the door wall on the right; never out of the room'), async () => {
        const s = await g(async (game) => {
          const out = {};
          for (const name of ['front', 'left', 'right']) {
            await r.look(name);
            out[name] = { seen: r.seen(), eye: game.camera.position.toArray(), forward: game.camera.getWorldDirection(new r.V()).toArray() };
          }
          await r.look('front');
          return out;
        });
        // The view of the desk is fixed: 36 cm over the table, down to just before Gotchii, 55° aside.
        for (const { eye } of Object.values(s)) assert.deepEqual(eye, [0, 36, 44]);
        const angle = ({ forward: [x, y, z] }) => [Math.round((Math.atan2(-x, -z) * 180) / Math.PI), Math.round((Math.asin(y) * 180) / Math.PI)];
        assert.deepEqual([angle(s.front), angle(s.left), angle(s.right)], [[0, -34], [55, -18], [-55, -18]].map((a) => a.map((v) => v || 0)));
        for (const { seen } of Object.values(s)) assert(!seen.nothing, JSON.stringify(seen));
        assert(s.front.seen['wall-desk'] && !s.front.seen['wall-window'] && !s.front.seen['wall-door'], JSON.stringify(s.front.seen));
        assert(s.left.seen.window > 15 && s.left.seen.outside > 5 && !s.left.seen.door, JSON.stringify(s.left.seen));
        assert(s.right.seen.door > 30 && !s.right.seen.window, JSON.stringify(s.right.seen));
        return { left: s.left.seen.window, outside: s.left.seen.outside, right: s.right.seen.door };
      });

      await check(say('the wall spots: on their wall, facing in, free, and in view'), async () => {
        const s = await g(async (game, narrow) => {
          const out = {};
          const bar = Math.max(...[...document.querySelectorAll('#hud [data-ui]')].map((n) => n.getBoundingClientRect()).filter((b) => b.height && b.top < innerHeight / 4).map((b) => b.bottom));
          for (const [name, look] of [['calendar', 'front'], ['plate', 'right']]) {
            await r.look(look);
            const { group, size: [w, h], wall } = game.room.spot(name);
            const at = (x, y, z = 0) => group.localToWorld(new r.V(x * w, y * h, z));
            const corners = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];
            const meshes = game.room.group.getObjectsByProperty('isMesh', true);
            const free = [];
            for (let x = -0.45; x < 0.5; x += 0.15) for (let y = -0.45; y < 0.5; y += 0.15) {
              const { x: sx, y: sy } = game.debug.screenOf(at(x, y));
              const hit = r.cast(meshes, game.pointer.ray((sx / innerWidth) * 2 - 1, 1 - (sy / innerHeight) * 2));
              // Its own: what hangs there.
              let own = false;
              hit.object.traverseAncestors((node) => (own ||= node === group));
              free.push(own || hit.object.parent.name === `wall-${wall}`);
            }
            out[name] = {
              at: at(0, 0).toArray(), into: at(0, 0, 1).sub(at(0, 0)).toArray().map(Math.round), free: free.filter(Boolean).length / free.length,
              screen: corners.map(([x, y]) => game.debug.screenOf(at(x, y))),
            };
          }
          await r.look('front');
          let unknown = false;
          try { game.room.spot('nowhere'); } catch { unknown = true; }
          return { ...out, unknown, bar };
        }, narrow);
        const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.01);
        assert(near(s.calendar.at, [5.5, 11, -43]) && near(s.calendar.into, [0, 0, 1]), JSON.stringify(s.calendar));
        assert(near(s.plate.at, [95, 28, -20]) && near(s.plate.into, [-1, 0, 0]), JSON.stringify(s.plate));
        for (const name of ['calendar', 'plate']) {
          assert(s[name].free > 0.95, `${name}: ${s[name].free}`);
          for (const { x, y } of s[name].screen) assert(x > 0 && x < size[0] && y > s.bar && y < size[1], `${name} at ${JSON.stringify([x, y])}, the bar ends at ${s.bar}`);
        }
        assert(s.unknown);
        return { calendar: s.calendar.free, plate: s.plate.free };
      });

      await check(say('the lights: each by itself, seen on the table, in the whole picture and on the hand; one state for the lamp'), async () => {
        const s = await g((game) => {
          const { room, scenes, events, time } = game;
          const log = [];
          for (const name of ['light', 'lamp']) events.on(name, (e) => log.push([name, e.name ?? '', e.on]));
          const lightness = ([red, green, blue]) => 0.299 * red + 0.587 * green + 0.114 * blue;
          const at = (target) => Math.round(lightness(game.debug.colorAt(target, 3)));
          /** Of the whole picture: a dark spot of the wall may stay on the same of the look's few tones. */
          const mean = () => { const { data } = game.debug.pixels(); let sum = 0; for (let i = 0; i < data.length; i += 4) sum += lightness(data.subarray(i, i + 3)); return Math.round((sum / data.length) * 4); };
          game.debug.moveTo([24, 0, 6]);
          time.advance(1);
          const read = () => ({ pool: at([2, 0, 8]), far: at([-24, 0, -8]), all: mean(), hand: at(game.hands.right.markerWorld('back_center', new r.V())), lamp: scenes.lampOn, lights: room.lights.state(), state: game.state().lights });
          const out = { both: read() };
          room.lights.set('bulb', false);
          out.lampOnly = read();
          scenes.setLamp(false);
          out.none = read();
          room.lights.set('bulb', true);
          room.lights.set('bulb', true); // nothing changes: no event
          out.bulbOnly = read();
          room.lights.set('lamp', true);
          out.again = read();
          let unknown = false;
          try { room.lights.get('sun'); } catch { unknown = true; }
          return { ...out, log, unknown, names: room.lights.names };
        });
        assert.deepEqual(s.names, ['bulb', 'lamp', 'daylight', 'nightstand']);
        assert.deepEqual(s.again, s.both);
        for (const v of [s.both, s.lampOnly, s.none, s.bulbOnly]) assert.deepEqual([v.lights, v.lamp], [v.state, v.lights.lamp]);
        assert(s.both.pool > s.bulbOnly.pool + 25 && s.lampOnly.pool > s.none.pool + 25, JSON.stringify(s));
        for (const spot of ['far', 'all', 'hand']) assert(s.bulbOnly[spot] > s.none[spot] + 4, `${spot}: ${JSON.stringify(s)}`);
        assert(s.none.pool > 8, 'something can still be made out');
        assert.deepEqual(s.log, [['light', 'bulb', false], ['light', 'lamp', false], ['lamp', '', false], ['light', 'bulb', true], ['light', 'lamp', true], ['lamp', '', true]]);
        assert(s.unknown);
        return Object.fromEntries(['both', 'lampOnly', 'bulbOnly', 'none'].map((k) => [k, [s[k].pool, s[k].far, s[k].all, s[k].hand]]));
      });

      await check(say('a cut leaves the room as it is, lights included; Reset › Scene lights the bulb again'), async () => {
        const s = await g(async (game) => {
          const { room } = game;
          room.lights.set('bulb', false);
          const picture = () => { const { data } = game.debug.pixels(); return new Uint32Array(data.buffer); };
          game.scenes.setLamp(false);
          const before = picture();
          const things = game.interactables.list().length;
          await game.scenes.goTo('desk', { fade: 0 });
          game.time.advance(0);
          const after = picture();
          const out = { changed: before.filter((v, i) => v !== after[i]).length, rooms: game.world.children.filter((o) => o.name === 'room').length, things: game.interactables.list().length - things, lights: room.lights.state() };
          game.reset.scene();
          out.reset = room.lights.state();
          return out;
        });
        assert.deepEqual(s, { changed: 0, rooms: 1, things: 0, lights: { bulb: false, lamp: false, daylight: true, nightstand: true }, reset: { bulb: true, lamp: true, daylight: true, nightstand: true } });
      });

      await check(say('another place: the room moves so that it becomes the origin, spots and lights with it'), async () => {
        const s = await g((game) => {
          const { room } = game;
          const at = (o) => o.getWorldPosition(new r.V()).toArray().map((v) => Math.round(v * 10) / 10);
          const bulb = room.group.getObjectByName('bulb-light');
          room.seat({ position: [-80, -22, 200], yaw: 0 });
          const flat = [at(room.spot('calendar').group), at(bulb)];
          room.seat({ position: [95, 28, -20], yaw: -90 });
          const turned = at(room.spot('plate').group);
          room.seat();
          return { flat, turned, back: at(room.spot('calendar').group) };
        });
        assert.deepEqual(s, { flat: [[85.5, 33, -243], [86, 110, -180]], turned: [0, 0, 0], back: [5.5, 11, -43] });
      });

      await check(say('the lights are kept over a reload, and the address wins'), async () => {
        const url = new URL(h.page.url());
        const open = async (query) => {
          await h.page.goto(`${url.origin}/?paused=1&footsteps=0&mode=right&vision=full${query}`);
          await h.page.waitForFunction(() => window.__game?.ready);
          await g((game) => game.ready.then(() => null));
          return g((game) => [game.room.lights.state(), game.room.group.getObjectByName('bulb-light').intensity > 0]);
        };
        await g((game) => game.room.lights.set('bulb', false));
        assert.deepEqual(await open(''), [{ bulb: false, lamp: true, daylight: true, nightstand: true }, false]);
        assert.deepEqual(await open('&bulb=1&lamp=0'), [{ bulb: true, lamp: false, daylight: true, nightstand: true }, true]);
        await open('');
        await g((game) => (game.reset.scene(), null));
        assert.deepEqual(await open(''), [{ bulb: true, lamp: true, daylight: true, nightstand: true }, true]);
        await g(install);
      });
    }

    for (const renderer of ['stable', 'classic']) for (const vision of ['toma', 'full']) for (const look of ['front', 'left', 'right']) {
      await g(async (game, [renderer, vision, look]) => {
        game.pipeline.setRenderer(renderer);
        game.vision.set(vision);
        await r.look('front');
        game.debug.moveTo([22, 0, 10]);
        await r.look(look);
      }, [renderer, vision, look]);
      await h.shot(`room-${look}-${renderer}-${vision}${tag}`);
    }
    await g(async (game) => {
      game.pipeline.setRenderer('stable');
      await r.look('front');
      game.room.lights.set('bulb', false);
      game.time.advance(0.5);
    });
    await h.shot(`room-bulb-off${tag}`);
    await g((game) => (game.scenes.setLamp(false), game.time.advance(0.5), null));
    await h.shot(`room-dark${tag}`);
    await g((game) => (game.reset.scene(), null));
    if (narrow) continue;
    // From the other places: the camera is put there by hand, without the hands and the bar.
    await g(() => (document.querySelector('#hud').style.display = 'none'));
    for (const [name, { eye, at }] of Object.entries(PLACES)) {
      const seen = await g((game, { eye, at }) => {
        for (const side of ['left', 'right']) game.hands[side].rig.object.visible = false;
        game.handLook.setForearms(false);
        game.camera.fov = 60;
        game.camera.updateProjectionMatrix();
        game.camera.position.fromArray(eye);
        game.camera.lookAt(...at);
        game.camera.updateMatrixWorld();
        const seen = r.seen();
        game.scenes.update = () => {}; // it would take the view back
        return seen;
      }, { eye, at });
      if (!only) assert(!seen.nothing, `from ${name} the room has a hole: ${JSON.stringify(seen)}`);
      await h.shot(`room-from-${name}`);
    }
  } finally {
    await h.close();
  }
}
console.log(`room ok, ${count} checks`);
