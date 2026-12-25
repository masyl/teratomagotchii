#!/usr/bin/env bun
/**
 * Things carried in the hands to another place (ARCHITECTURE §9.4, §10), on the places of lib/places.js: one per hand, one in both hands
 * with what sits in it, used there, left there, a reload, both resets, no room. Every package real, at 1280x800 and 390x844, in both
 * renderers. → shots/carry-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const install = (game) => {
  const id = (it) => it?.id ?? null;
  window.carry = {
    of: (id) => game.objects.get(id),
    held: () => [id(game.controls.holding('left')), id(game.controls.holding('right'))],
    here: () => game.objects.list.map(id).sort(),
    async go(place, { fade = 0.4 } = {}) {
      const there = game.scenes.goTo(place, { fade });
      game.time.advance(2 * fade + 0.1);
      await there;
    },
    /** Point at it and click, with the hands of `mode`. */
    tap(target, mode = 'right') {
      game.controls.setMode(mode);
      game.debug.moveTo(target);
      game.time.advance(0.35);
      game.debug.click(target);
      game.time.advance(0.6);
    },
    /** Take it: a click on a point where it, and nothing before it or in it, is under the pointer. */
    take(id, mode = 'right') {
      const { x, y } = game.debug.screenOf(id);
      let best = null;
      for (let dx = -90; dx <= 90; dx += 6) for (let dy = -90; dy <= 90; dy += 6) {
        const near = Math.hypot(dx, dy);
        if ((best && best.near <= near) || y + dy < 90 || x + dx < 5 || x + dx > innerWidth - 5) continue;
        const ray = game.pointer.ray(((x + dx) / innerWidth) * 2 - 1, 1 - ((y + dy) / innerHeight) * 2);
        if (game.interactables.pick(ray, (it) => !it.heldBy.length)?.it.id === id) best = { near, at: ray.at(40, ray.origin.clone()).toArray() };
      }
      if (best) carry.tap(best.at, mode);
      else throw new Error(`${id} is nowhere under the pointer`);
    },
    drop: () => (game.controls.drop('all'), game.time.advance(1)),
    spot: (id) => { const { spot } = game.objects.get(id); return spot && [spot.x, spot.z].map((v) => +v.toFixed(2)); },
    /** A thing is there once only: as an object, a thing to touch, and a body in the world. */
    faults() {
      const { list } = game.objects;
      const ids = list.map(id);
      const out = solid.faults();
      if (new Set(ids).size < ids.length) out.push(`twice: ${ids}`);
      const known = game.interactables.list().filter((it) => it.kind === 'object').length;
      const shown = game.world.children.filter((node) => list.some((it) => it.object3D === node)).length;
      if (known !== ids.length || shown !== ids.length) out.push(`${ids.length} objects, ${known} known, ${shown} shown`);
      return out;
    },
    /** How far from the palm the held thing is, and whether it is in the picture. */
    inHand(side) {
      const it = game.controls.holding(side);
      const palm = game.hands[side].markerWorld('palm_center');
      const { x, y } = game.debug.screenOf(it.id);
      return { away: palm.distanceTo(it.object3D.position), seen: x > 0 && x < innerWidth && y > 0 && y < innerHeight };
    },
  };
};

let failed = 0;
const DESK = ['basin', 'bowl', 'brush', 'jar', 'sponge', 'spoon', 'towel'];
const BED = ['blanket', 'bottle', 'flashlight', 'musicbox', 'pillow', 'rabbit'];
for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const h = await launch({ size, places: true, query: 'mode=right&footsteps=0&fresh=1' });
  const g = h.game;
  const open = async (query = '') => {
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0&mode=right${query}`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(installOverlap);
    await g(install);
  };
  const reload = async () => {
    await g((game) => game.store.save());
    await open();
  };
  const check = async (what, run) => {
    try {
      const note = await run();
      console.log(`ok  ${size.join('x')} ${what}${note === undefined ? '' : `  ${JSON.stringify(note)}`}`);
    } catch (err) {
      failed++;
      console.log(`FAIL  ${size.join('x')} ${what}\n      ${String(err.stack).slice(0, 1200)}`);
    }
  };
  /** The same moment in both renderers. */
  const shots = async (name) => {
    for (const renderer of ['stable', 'classic']) {
      await g((game, r) => (game.pipeline.setRenderer(r), game.time.advance(0.05)), renderer);
      await h.shot(`carry-${name}-${renderer}${tag}`);
    }
    await g((game) => (game.pipeline.setRenderer('stable'), game.time.advance(0.05)));
  };

  try {
    await check('the flashlight from the bed, lit, to the dark desk: it never leaves the hand, shines there, stays there, is gone from the bed', async () => {
      await open('&fresh=1&scene=bed');
      const s = await g(async (game) => {
        const log = [];
        for (const name of ['grab', 'release', 'land']) game.events.on(name, (p) => log.push([name, p.id]));
        carry.take('flashlight');
        game.controls.action();
        game.time.advance(0.2);
        const out = { took: carry.held() };
        log.length = 0;
        const there = game.scenes.goTo('desk');
        let far = 0;
        for (let t = 0; t < 1.2; t += 1 / 60) {
          game.time.advance(1 / 60);
          if (carry.held()[1]) far = Math.max(far, carry.inHand('right').away);
        }
        await there;
        const now = { ...carry.inHand('right'), held: carry.held(), here: carry.here(), log, far };
        for (const light of ['bulb', 'lamp']) game.room.lights.set(light, false);
        game.debug.moveTo([13, 0, 4]);
        game.time.advance(0.8);
        return { ...out, ...now, light: game.world.getObjectByName('flashlight-beam').intensity, faults: carry.faults() };
      });
      assert.deepEqual([s.took, s.held], [[null, 'flashlight'], [null, 'flashlight']]);
      assert.deepEqual([s.here, s.log, s.faults], [[...DESK, 'flashlight'].sort(), [], []]);
      assert(s.light > 1 && s.seen && s.far < 12, JSON.stringify(s));
      await shots('flashlight-desk');
      const down = await g((game) => {
        carry.drop();
        for (const light of ['bulb', 'lamp']) game.room.lights.set(light, true);
        return { spot: carry.spot('flashlight'), on: carry.of('flashlight').own.save(), faults: carry.faults() };
      });
      assert(down.spot && down.on.on, JSON.stringify(down));
      assert.deepEqual(down.faults, []);
      // It is not at the bed, and waits on the desk; also after a reload at either place.
      assert.deepEqual(await g(async () => (await carry.go('bed'), carry.here())), BED.filter((id) => id !== 'flashlight'));
      await reload();
      assert.deepEqual(await g(async () => [carry.here(), carry.faults()]), [BED.filter((id) => id !== 'flashlight'), []]);
      await g(() => carry.go('desk'));
      await reload();
      assert.deepEqual(await g(() => [carry.here(), carry.spot('flashlight'), carry.of('flashlight').own.save(), carry.faults()]), [[...DESK, 'flashlight'].sort(), down.spot, { on: true }, []]);
      return { far: +s.far.toFixed(1) };
    });

    await check('the reset of the place it is at sends it home; so does the reset of its home', async () => {
      const s = await g(async (game) => {
        game.reset.scene();
        game.time.advance(1);
        const out = { desk: carry.here(), faults: carry.faults() };
        await carry.go('bed');
        out.bed = carry.here();
        out.home = carry.spot('flashlight');
        out.on = carry.of('flashlight').own.save().on;
        // Again, and now the bed is reset while it is on the desk.
        carry.take('flashlight');
        await carry.go('desk');
        carry.drop();
        out.left = carry.here().includes('flashlight');
        await carry.go('bed');
        out.without = carry.here();
        game.reset.scene();
        game.time.advance(1);
        out.again = [carry.here(), carry.spot('flashlight')];
        out.bedFaults = carry.faults();
        await carry.go('desk');
        out.after = carry.here();
        // In the hand when the place is reset: it goes home too.
        await carry.go('bed');
        carry.take('flashlight');
        await carry.go('desk');
        game.reset.scene();
        game.time.advance(1);
        out.inHand = [carry.held(), carry.here()];
        await carry.go('bed');
        out.last = [carry.here(), carry.spot('flashlight')];
        return out;
      });
      assert.deepEqual([s.desk, s.faults, s.bed, s.on], [DESK, [], BED, false]);
      assert.deepEqual([s.left, s.without], [true, BED.filter((id) => id !== 'flashlight')]);
      assert.deepEqual([s.again, s.bedFaults, s.after], [[BED, s.home], [], DESK]);
      assert.deepEqual([s.inHand, s.last], [[[null, null], DESK], [BED, s.home]]);
    });

    await check('one in each hand: the blanket and the rabbit from the bed to the rug, the blanket over him there, both left there, and home by hand', async () => {
      const s = await g(async (game) => {
        carry.take('blanket', 'left');
        carry.take('rabbit', 'right');
        const out = { took: carry.held() };
        game.controls.setMode('both');
        game.debug.moveTo([0, 0, 10]);
        game.time.advance(0.3);
        await carry.go('floor');
        return { ...out, held: carry.held(), hands: [carry.inHand('left'), carry.inHand('right')], here: carry.here(), faults: carry.faults() };
      });
      assert.deepEqual([s.took, s.held], [['blanket', 'rabbit'], ['blanket', 'rabbit']]);
      assert(s.here.includes('ball') && s.here.includes('blanket') && !s.here.includes('pillow'));
      assert.deepEqual(s.faults, []);
      for (const { seen, away } of s.hands) assert(seen && away < 14, JSON.stringify(s.hands));
      await shots('two-floor');
      const down = await g((game) => {
        game.controls.drop('right');
        game.time.advance(0.6);
        carry.tap('gotchii', 'left');
        const slot = carry.of('blanket').slot;
        game.time.advance(1);
        return { slot, rabbit: carry.spot('rabbit'), faults: carry.faults(), held: carry.held() };
      });
      assert.deepEqual([down.slot, down.faults, down.held], ['gotchii.top', [], [null, null]]);
      assert(down.rabbit);
      await shots('left-floor');
      await reload();
      const back = await g(async () => {
        const out = { slot: carry.of('blanket').slot, rabbit: carry.spot('rabbit') };
        // Gotchii leaves: what is on him stays there, though it is not from there.
        await carry.go('bed');
        out.bed = carry.here();
        await carry.go('floor');
        out.floor = [carry.of('blanket').slot, !!carry.spot('blanket'), carry.faults()];
        carry.take('blanket');
        await carry.go('bed');
        carry.drop();
        out.home = [carry.here(), carry.faults()];
        await carry.go('floor');
        out.last = carry.here().filter((id) => ['blanket', 'rabbit'].includes(id));
        return out;
      });
      assert.deepEqual([back.slot, back.rabbit], ['gotchii.top', down.rabbit]);
      assert.deepEqual(back.bed, BED.filter((id) => !['blanket', 'rabbit'].includes(id)));
      assert.deepEqual(back.floor, [null, true, []]);
      assert.deepEqual([back.home, back.last], [[BED.filter((id) => id !== 'rabbit'), []], ['rabbit']]);
    });

    await check('in both hands: the basin with the sponge in its water; the hands stay forced, it finds its squares there, he can be washed there', async () => {
      await open('&fresh=1');
      const s = await g(async (game) => {
        carry.take('sponge');
        game.controls.drop('right', { spot: { slot: 'basin.water' } });
        game.time.advance(1);
        carry.take('basin');
        const out = { took: carry.held(), forced: game.controls.forced?.mode };
        await carry.go('bed');
        game.time.advance(0.3);
        return { ...out, held: carry.held(), still: game.controls.forced?.mode, slot: carry.of('sponge').slot, faults: carry.faults(), here: carry.here() };
      });
      assert.deepEqual([s.took, s.held, s.forced, s.still], [['basin', 'basin'], ['basin', 'basin'], 'both', 'both']);
      assert.deepEqual([s.slot, s.faults], ['basin.water', []]);
      assert.deepEqual(s.here, [...BED, 'basin', 'sponge'].sort());
      await shots('basin-bed');
      const down = await g(async (game) => {
        carry.drop();
        const out = { held: carry.held(), forced: game.controls.forced, spot: carry.spot('basin') };
        if (!out.spot) return out;
        out.faults = carry.faults();
        game.gotchii.setCare({ dirt: 0.8 });
        carry.take('sponge');
        out.sponge = [carry.held()[1], carry.of('sponge').flags.wet];
        const { x, y } = game.debug.screenOf('gotchii');
        game.debug.pointer('move', x, y);
        game.time.advance(0.35);
        game.debug.pointer('down', x, y);
        for (let t = 0; t < 1; t += 1 / 60) {
          game.debug.pointer('move', x + Math.sin(t * 14) * 14, y);
          game.time.advance(1 / 60);
        }
        game.debug.pointer('up', x, y);
        game.time.advance(0.2);
        out.dirt = game.gotchii.care.dirt;
        return out;
      });
      if (down.spot) {
        assert.deepEqual([down.held, down.forced, down.faults, down.sponge], [[null, null], null, [], ['sponge', true]]);
        assert(down.dirt < 0.75, `${down.dirt}`);
        await g((game) => (game.grid.set(true), game.time.advance(0.1)));
        await h.shot(`carry-basin-down${tag}`);
        await g((game) => game.grid.set(false));
      } else assert.deepEqual(down.held, ['basin', 'basin'], 'no room: the hands keep it');
      const home = await g(async (game) => {
        game.reset.scene();
        game.time.advance(1);
        const out = { bed: carry.here(), faults: carry.faults(), held: carry.held() };
        await carry.go('desk');
        return { ...out, desk: carry.here(), slot: carry.of('sponge').slot, wet: carry.of('sponge').flags.wet, deskFaults: carry.faults() };
      });
      assert.deepEqual([home.bed, home.faults, home.held], [BED, [], [null, null]]);
      assert.deepEqual([home.desk, home.slot, home.wet, home.deskFaults], [DESK, null, false, []]);
      return { room: !!down.spot };
    });

    await check('Gotchii: out of the hands as before; on the pillow in the hands he gets off, and the pillow comes', async () => {
      await open('&fresh=1&scene=bed');
      const s = await g(async (game) => {
        const him = game.interactables.get('gotchii');
        carry.tap('gotchii', 'both');
        const out = { lifted: him.heldBy.length };
        await carry.go('desk');
        out.after = [him.heldBy.length, game.controls.forced, !!him.spot];
        await carry.go('bed');
        carry.tap('gotchii', 'both');
        carry.tap('pillow', 'both');
        game.time.advance(1.5);
        out.sat = him.slot;
        const it = carry.of('pillow');
        // By a corner that shows under him.
        carry.tap([it.spot.x - 5, 2.4, it.spot.z + 4.5], 'both');
        out.took = carry.held();
        await carry.go('floor');
        out.there = [carry.held(), him.slot, !!him.spot, it.heldBy.length];
        carry.drop();
        out.down = [carry.held(), carry.faults()];
        return out;
      });
      assert.deepEqual([s.lifted, s.after, s.sat], [2, [0, null, true], 'pillow.seat']);
      assert.deepEqual([s.took, s.there], [['pillow', 'pillow'], [['pillow', 'pillow'], null, true, 2]]);
      assert.deepEqual(s.down[1], []);
      return { down: s.down[0] };
    });

    await check('the music box goes on playing under way; what a press was about to do at the cut is off; a cut to the same place changes nothing', async () => {
      await open('&fresh=1&scene=bed');
      const s = await g(async (game) => {
        carry.take('musicbox');
        game.controls.action();
        game.time.advance(4);
        const plays = () => !!carry.of('musicbox').playing();
        const out = { before: plays() };
        await carry.go('desk');
        out.after = plays();
        await carry.go('desk');
        out.same = [carry.held(), carry.here().includes('musicbox')];
        // Put down in the last moment before the dark: it is still in the hand, and stays there.
        const there = game.scenes.goTo('floor');
        game.time.advance(0.37);
        const { x, y } = game.debug.screenOf([-16, 0, 13]);
        game.debug.pointer('move', x, y);
        game.debug.pointer('down', x, y);
        game.time.advance(0.8);
        await there;
        out.kept = carry.held();
        game.debug.pointer('up', x, y);
        game.time.advance(0.5);
        out.still = carry.held();
        carry.drop();
        out.faults = carry.faults();
        return out;
      });
      assert.deepEqual([s.before, s.after, s.same], [true, true, [[null, 'musicbox'], true]]);
      assert.deepEqual([s.kept, s.still, s.faults], [[null, 'musicbox'], [null, 'musicbox'], []]);
    });

    await check('held at a place that is not its own when the game is closed: what the game has is in the hand still, any other thing lies there', async () => {
      await open('&fresh=1&scene=bed');
      await g(async (game) => {
        carry.take('rabbit');
        await carry.go('desk');
        game.debug.moveTo([10, 0, 4]);
        game.time.advance(0.6);
      });
      await reload();
      const s = await g(async () => {
        const out = { here: carry.here(), held: carry.held(), faults: carry.faults(), spot: carry.spot('rabbit') };
        await carry.go('bed');
        return { ...out, bed: carry.here() };
      });
      assert.deepEqual([s.here, s.held, s.faults], [[...DESK, 'rabbit'].sort(), [null, 'rabbit'], []]);
      assert.deepEqual(s.bed, BED, 'brought home in the hand');
      await open('&fresh=1&scene=floor');
      await g(async (game) => {
        carry.take('ball');
        await carry.go('desk');
        game.debug.moveTo([10, 0, 4]);
        game.time.advance(0.6);
      });
      await reload();
      const ball = await g(async () => {
        const out = { here: carry.here(), held: carry.held(), faults: carry.faults(), spot: carry.spot('ball') };
        await carry.go('floor');
        return { ...out, isHome: carry.here().includes('ball') };
      });
      assert.deepEqual([ball.here, ball.held, ball.faults, ball.isHome], [[...DESK, 'ball'].sort(), [null, null], [], false]);
      assert(ball.spot);
    });

    await check('everything of the bed carried to the desk, one by one: each lies there or stays in the hand, none is lost or doubled', async () => {
      await open('&fresh=1&scene=bed');
      const s = await g(async (game, ids) => {
        const out = { left: [], refused: [], faults: [] };
        game.events.on('refuse', ({ id, why }) => why === 'full' && out.refused.push(id));
        for (const id of ids) {
          await carry.go('bed');
          carry.drop(); // one that found no room there is still in the hand
          carry.take(id);
          if (!carry.held().includes(id)) out.faults.push(`${id} was not taken`);
          await carry.go('desk');
          carry.drop();
          if (!carry.held().includes(id)) out.left.push(id);
          out.faults.push(...carry.faults());
        }
        out.desk = carry.here();
        game.reset.scene();
        game.time.advance(1);
        out.after = carry.here();
        await carry.go('bed');
        out.bed = [carry.here(), carry.faults()];
        return out;
      }, BED);
      assert.deepEqual(s.faults, []);
      assert.deepEqual([...new Set([...s.left, ...s.refused])].sort(), BED);
      assert.deepEqual([s.after, s.bed], [DESK, [BED, []]]);
      return { left: s.left, refused: s.refused };
    });

    await check('a full desk: the hand keeps what finds no room, and takes it back; Gotchii reset among them: nothing is lost or doubled', async () => {
      await open('&fresh=1&scene=bed');
      const s = await g(async (game, [bed, desk]) => {
        const out = { left: [], full: null, faults: [] };
        const floor = [];
        const fetch = async (from, id) => {
          await carry.go(from);
          carry.take(id);
          await carry.go('desk');
          carry.drop();
          if (id === 'ball') game.time.advance(4); // it bounces
          if (carry.held().includes(id)) out.full = id;
          else out.left.push(id);
          out.faults.push(...carry.faults());
        };
        for (const id of bed) if (!out.full) await fetch('bed', id);
        await carry.go('floor');
        floor.push(...carry.here());
        for (const id of ['paper', 'controller', 'controller-2', 'ball', 'markers']) if (!out.full) await fetch('floor', id);
        out.kept = carry.held();
        await carry.go('desk');
        // He sits down in the middle: those that lie there move.
        game.reset.gotchii();
        game.time.advance(3);
        out.held = carry.held();
        out.after = carry.faults();
        const at = {};
        for (const place of ['desk', 'bed', 'floor']) {
          await carry.go(place);
          for (const id of carry.here()) if (!carry.held().includes(id)) (at[id] ??= []).push(place);
        }
        const all = [...bed, ...desk, ...floor];
        out.wrong = all.filter((id) => (at[id]?.length ?? 0) + (carry.held().includes(id) ? 1 : 0) !== 1);
        return out;
      }, [BED, DESK]);
      assert.deepEqual([s.faults, s.after, s.wrong], [[], [], []], JSON.stringify(s));
      if (tag) assert(s.full, 'the desk of a phone was never full');
      if (s.full) assert(s.kept.includes(s.full) && s.held.includes(s.full), JSON.stringify(s));
      return { left: s.left, full: s.full };
    });

    await check('to a place with another view and narrower bounds: at the palm from the first frame, and the jump is no rubbing, no wiggle, no startle', async () => {
      // As the wardrobe mirror will have it.
      const other = "import { DEFS as all } from '/scripts/lib/places.js'; export const DEFS = all.map((def) => (def.id === 'floor' ? { ...def, camera: { ...def.camera, position: [0, 34, 48], target: [0, 15, -10] }, bounds: { minX: -26.6, maxX: 15.2, minZ: -24.8, maxZ: 5.6 }, spawns: { gotchii: [-3.8, 0, -9.6] } } : def));";
      const route = (route) => route.fulfill({ contentType: 'text/javascript', body: other });
      await h.page.route('**/src/scene/defs/index.js*', route);
      try {
        await open('&fresh=1&scene=bed');
        const s = await g(async (game) => {
          const out = [];
          const felt = [];
          for (const name of ['care', 'felt', 'touch']) game.events.on(name, (p) => felt.push([name, p.kind ?? p.how ?? p.verb]));
          for (const [place, id] of [['bed', 'rabbit'], ['bed', 'blanket'], ['desk', 'sponge'], ['desk', 'brush']]) {
            await carry.go(place);
            if (id === 'blanket') {
              carry.of(id).onRelease({ sides: ['right'], spot: { slot: 'gotchii.top' } });
              game.time.advance(1.5);
            }
            game.gotchii.setCare({ dirt: 0.8, tangle: 0.8, fatigue: 0.95 }); // too tired to lean over his controller
            carry.take(id);
            if (id !== 'blanket') game.debug.moveTo([4, 0, 6]);
            if (id === 'sponge') game.link.control('set', 'Sponge is Wet, has Water 4.');
            if (id !== 'blanket') game.time.advance(0.6);
            const there = game.scenes.goTo('floor', { fade: 0 });
            felt.length = 0;
            let away = 0;
            const ways = [];
            for (let i = 0; i < 20; i++) {
              game.time.advance(1 / 60);
              ways.push(carry.inHand('right').away);
            }
            away = Math.max(...ways) - Math.min(...ways);
            await there;
            const events = [...felt];
            carry.drop();
            const { bounds } = game.scenes.current;
            const kept = carry.held().includes(id); // no room left there
            const { x, z } = carry.of(id).spot ?? { x: 0, z: 0 };
            out.push({ id, away: +away.toFixed(2), first: +ways[0].toFixed(1), events, kept, inside: kept || x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ, faults: carry.faults() });
          }
          return out;
        });
        for (const one of s) assert(one.away < 6 && one.first < 14 && one.inside && !one.events.length && !one.faults.length, JSON.stringify(one));
        await shots('other-view');
        assert(s.some(({ kept }) => !kept));
        return s.map(({ id, first, away, kept }) => [id, first, away, kept]);
      } finally {
        await h.page.unroute('**/src/scene/defs/index.js*', route);
      }
    });

    await check('no room for the things of a place, because of one that was left there: that one goes home', async () => {
      await open('&fresh=1&scene=bed');
      const s = await g(async (game) => {
        carry.take('rabbit');
        await carry.go('desk');
        carry.drop();
        await carry.go('bed');
        await game.store.save();
        // Another screen since: the desk has no square free but for its own.
        const { bounds } = game.scenes.current;
        const real = game.placement.find;
        game.placement.find = (it, at, how) => (it.id === 'rabbit' && game.scenes.current.id === 'desk' ? null : real(it, at, how));
        await carry.go('desk');
        const out = { desk: carry.here(), faults: carry.faults() };
        game.placement.find = real;
        await carry.go('bed');
        return { ...out, bed: carry.here(), bedFaults: carry.faults(), bounds: !!bounds };
      });
      assert.deepEqual([s.desk, s.faults, s.bed, s.bedFaults], [DESK, [], BED, []]);
    });

    await check('the camera with a photo in it: the photo comes along, is taken out there, and stays there when the camera goes home', async () => {
      await open('&fresh=1&spawn=camera');
      const s = await g(async (game) => {
        carry.take('camera');
        const out = { took: carry.held() };
        await carry.go('bed');
        game.debug.moveTo([12, 0, 10]);
        game.time.advance(0.6);
        game.controls.action();
        game.time.advance(3);
        out.slot = carry.of('photo-1')?.slot;
        await carry.go('floor');
        out.along = [carry.held(), carry.of('photo-1')?.slot];
        return out;
      });
      assert.deepEqual([s.took, s.slot, s.along], [['camera', 'camera'], 'camera.out', [['camera', 'camera'], 'camera.out']]);
      await shots('camera-floor');
      const t = await g(async (game) => {
        carry.drop();
        const out = { held: carry.held(), faults: carry.faults() };
        game.reset.scene();
        game.time.advance(1);
        out.after = [carry.here().includes('camera'), carry.here().includes('photo-1'), carry.of('photo-1')?.slot ?? null];
        await carry.go('desk');
        out.desk = [carry.here().includes('camera'), carry.here().includes('photo-1'), carry.faults()];
        return out;
      });
      assert.deepEqual([t.faults, t.after, t.desk], [[], [false, true, null], [true, false, []]]);
      return { down: t.held };
    });

    await check('one whose own place is not built yet is on the desk or where it was carried, never both; a reset sends it back to the desk', async () => {
      await h.page.route('**/src/scene/defs/index.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: "import { DEFS as all } from '/scripts/lib/places.js'; export const DEFS = all.filter(({ id }) => id !== 'floor');" }));
      await open('&fresh=1&spawn=ball');
      const s = await g(async (game) => {
        const says = () => game.objects.toTry.find(({ id }) => id === 'ball').here;
        carry.take('ball');
        const out = { took: carry.held()[1] };
        await carry.go('bed');
        carry.drop();
        game.time.advance(3); // it bounces
        out.bed = [carry.here().includes('ball'), says(), game.objects.spawn('ball'), carry.faults()];
        await carry.go('desk');
        out.desk = [carry.here().includes('ball'), says(), game.objects.spawn('ball'), carry.here().includes('ball')];
        return out;
      });
      assert.deepEqual([s.took, s.bed, s.desk], ['ball', [true, true, true, []], [false, true, true, false]]);
      await g((game) => game.store.save());
      await open('&spawn=ball');
      const t = await g(async (game) => {
        const out = { desk: carry.here().includes('ball') };
        await carry.go('bed');
        out.bed = carry.here().includes('ball');
        game.reset.scene();
        game.time.advance(1);
        out.gone = carry.here().includes('ball');
        await carry.go('desk');
        out.back = [carry.here().includes('ball'), carry.faults()];
        game.objects.unspawn('ball');
        out.away = [carry.here().includes('ball'), game.objects.toTry.find(({ id }) => id === 'ball').here];
        return out;
      });
      assert.deepEqual(t, { desk: false, bed: true, gone: false, back: [true, []], away: [false, false] });
    });
    assert.deepEqual(await g((game) => game.debug.errors), []);
  } finally {
    await h.close();
  }
}
// The game's own places, as the player has them.
for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const h = await launch({ size, query: 'mode=right&footsteps=0&fresh=1' });
  const g = h.game;
  try {
    await g(installOverlap);
    await g(install);
    const places = await g((game) => game.scenes.list());
    const s = await g(async (game, places) => {
      const homes = {};
      for (const place of places) {
        await carry.go(place);
        homes[place] = carry.here();
      }
      const out = { trips: [], faults: [] };
      for (const from of places) for (const id of homes[from]) for (const to of places) {
        if (to === from) continue;
        await carry.go(from);
        game.reset.scene();
        game.time.advance(1);
        carry.take(id, game.objects.get(id).grab.hands === 'two' ? 'both' : 'right');
        const took = carry.held().includes(id);
        await carry.go(to);
        const came = carry.held().includes(id) && carry.inHand(carry.held()[1] === id ? 'right' : 'left').seen;
        carry.drop();
        game.time.advance(3); // the ball bounces, Gotchii sways
        const down = !carry.held().includes(id);
        out.faults.push(...carry.faults().map((fault) => `${id} at the ${to}: ${fault}`));
        if (!took || !came) out.faults.push(`${id} from the ${from} to the ${to}: ${took ? 'did not come' : 'not taken'}`);
        out.trips.push(`${id} ${from} → ${to}${down ? '' : ' (no room)'}`);
        game.reset.scene();
        game.time.advance(1);
      }
      for (const place of places) {
        await carry.go(place);
        if (String(carry.here()) !== String(homes[place])) out.faults.push(`${place}: ${carry.here()}`);
      }
      return out;
    }, places);
    assert.deepEqual(s.faults, []);
    const tools = await g(async (game, places) => {
      const wrong = [];
      const trips = [];
      for (const id of ['mister', 'handfan', 'magnifier', 'globe']) {
        await carry.go('window');
        game.reset.scene();
        game.time.advance(1);
        carry.take(id);
        if (id !== 'magnifier') carry.of(id).own.action?.({ phase: 'press' });
        game.time.advance(0.5);
        for (const to of [...places.filter((place) => place !== 'window'), 'window']) {
          await carry.go(to);
          game.time.advance(0.5);
          if (!carry.held().includes(id)) wrong.push(`${id} did not come to the ${to}`);
          trips.push(`${id} → ${to}`);
        }
        carry.drop();
        wrong.push(...carry.faults());
      }
      game.reset.scene();
      game.time.advance(1);
      return { wrong, trips };
    }, places);
    assert.deepEqual(tools.wrong, []);
    s.trips.push(...tools.trips);
    if (places.includes('bed')) {
      await g(async (game) => {
        await carry.go('desk');
        carry.take('bowl'); // the largest that finds room
        await carry.go('bed');
        carry.drop();
        game.debug.moveTo([20, 0, 14]);
        game.grid.set(true);
        game.time.advance(0.5);
      });
      for (const renderer of ['stable', 'classic']) {
        await g((game, r) => (game.pipeline.setRenderer(r), game.time.advance(0.05)), renderer);
        await h.shot(`carry-grid-${renderer}${tag}`);
      }
      await g((game) => (game.grid.set(false), game.pipeline.setRenderer('stable')));
      await g(async (game) => {
        carry.take('blanket');
        await carry.go('desk');
        game.time.advance(0.3);
      });
      await h.shot(`carry-blanket-desk${tag}`);
    }
    console.log(`ok  ${size.join('x')} every object of every place, carried to every other one and sent home  ${s.trips.length} trips, no room: ${s.trips.filter((trip) => trip.endsWith('(no room)')).join(', ') || 'none'}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${size.join('x')} the game's own places\n      ${String(err.stack).slice(0, 1500)}`);
  } finally {
    await h.close();
  }
}
console.log(failed ? `${failed} failed` : 'check-carry ok');
process.exitCode = failed ? 1 : 0;
