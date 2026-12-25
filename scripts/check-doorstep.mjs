#!/usr/bin/env bun
/**
 * The bedroom door from the rug (ARCHITECTURE §10.5), every package real, at 1280x800 and 390x844: the knock, whoever walks by stops behind it, the
 * ball goes out under it and comes back, notes come in, and what they say can be read in every way it can be drawn. → shots/doorstep-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);

const install = (game) => {
  const { debug, time, controls, objects, room } = game;
  const heard = [];
  game.events.on('act', (e) => heard.push(`${e.id.replace(/-\d$/, '')} ${e.what}`));
  const at = (x, y, z) => room.group.getObjectByName('door').localToWorld(game.camera.position.clone().set(x, y, z)).toArray();
  window.door = {
    heard,
    at,
    get ball() { return objects.get('ball'); },
    tap(target) {
      debug.moveTo(target);
      time.advance(0.35);
      debug.click(target);
      time.advance(0.7);
    },
    fresh() {
      controls.drop('all', { force: true });
      game.reset.scene();
      game.gotchii.reset();
      game.gotchii.setCare({ fatigue: 0 });
      time.advance(1);
      heard.length = 0;
    },
    out: () => door.ball.slot === 'hall.ball',
    /** Into the hand, and pressed on the gap. */
    send() {
      door.tap('ball');
      door.tap(at(10, 3, 1.4));
      time.advance(3);
    },
    /** The ball is thrown from `from` with this velocity. */
    throw(from, velocity) {
      const { ball } = door;
      Object.assign(ball, { slot: null, spot: null });
      ball.object3D.position.fromArray(from);
      ball.onRelease({ thrown: true, velocity: game.camera.position.clone().fromArray(velocity) });
      ball.spot = null;
      time.advance(6);
    },
    /** Until `when()`, s; null after `most` s. */
    until(when, most = 90) {
      for (let t = 0; t < most; t += 0.1) {
        if (when()) return t;
        time.advance(0.1);
      }
      return null;
    },
    notes: () => objects.list.filter(({ def }) => def.made === 'note'),
    /** Somebody comes and goes again. */
    visit() {
      room.doorstep.call();
      return door.until(() => !room.doorstep.visit);
    },
  };
};

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const say = (what) => `${size.join('x')} ${what}`;
  const h = await launch({ size, query: 'scene=floor&mode=right&footsteps=0&bulb=0' });
  const { game: g } = h;
  const reload = async () => {
    await g((game) => (game.store.save(), null));
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
  };
  const goTo = (id) => g(async (game, id) => {
    const cut = game.scenes.goTo(id, { fade: 0 });
    game.time.advance(0.5);
    await cut;
  }, id);
  try {
    await g(install);
    // --- A knock ---
    let s = await g(() => {
      door.fresh();
      door.tap(door.at(-20, 14, 2));
      const out = [[...door.heard]];
      door.tap('ball');
      door.heard.length = 0;
      door.tap(door.at(-10, 40, 2));
      return [...out, door.heard.includes('door knock')];
    });
    assert.deepEqual(s, [['door knock'], false]);
    passed(say('a finger knocks on it, a hand with something does not'));

    // --- The ball: out, nowhere, back ---
    s = await g((game) => {
      door.fresh();
      door.send();
      const { ball } = door;
      const out = { out: door.out(), heard: door.heard.filter((e) => e.startsWith('ball')), hidden: ball.object3D.position.z < -80 };
      let picked = 0;
      const { at } = door;
      for (let x = -30; x <= 30; x += 6) {
        door.tap(at(x, 4, 1.4));
        if (game.controls.holding('right')?.id === 'ball') picked++;
      }
      out.picked = picked;
      return out;
    });
    assert(s.out && s.hidden && s.picked === 0, JSON.stringify(s));
    assert(s.heard.includes('ball under'), JSON.stringify(s));
    await h.shot(`doorstep-gone${tag}`);
    await reload();
    assert.equal(await g(() => door.out()), true, 'still out there after a reload');
    await goTo('bed');
    assert.deepEqual(await g((game) => (game.time.advance(80), [!!game.objects.get('ball'), game.room.doorstep.visit])), [false, null], 'nobody comes while the player is away');
    await goTo('floor');
    s = await g((game) => {
      const out = { out: door.out() };
      out.comes = door.until(() => game.room.doorstep.visit);
      out.stands = door.until(() => game.room.doorstep.visit.stands[0] + 1 < game.room.doorstep.visit.time);
      const feet = [0, 1].map((n) => game.room.group.getObjectByName(`door-foot-${n}`));
      out.feet = feet.map(({ visible, position }) => [visible, +position.x.toFixed(1)]);
      return out;
    });
    assert(s.out && s.comes !== null && s.comes <= 13 && s.stands !== null, JSON.stringify(s));
    assert(s.feet.every(([seen]) => seen) && Math.abs(s.feet[1][1] - s.feet[0][1] - 13) < 1, `two feet side by side: ${JSON.stringify(s)}`);
    await h.shot(`doorstep-feet${tag}`);
    s = { ...s, ...(await g((game) => {
      const { ball } = door;
      const out = { back: door.until(() => !door.out()) };
      door.until(() => ball.object3D.position.z > -40);
      return out;
    })) };
    await h.shot(`doorstep-back${tag}`);
    s = { ...s, ...(await g((game) => {
      const { ball } = door;
      const { bounds } = game.scenes.current;
      game.time.advance(5);
      const { x, z } = ball.object3D.position;
      const out = { lies: ball.lying && !!ball.spot && x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ, at: [x, z].map(Math.round), heard: door.heard.filter((e) => e.startsWith('ball')) };
      door.until(() => !game.room.doorstep.visit);
      out.feet = [0, 1].some((n) => game.room.group.getObjectByName(`door-foot-${n}`).visible);
      door.tap('ball');
      out.held = game.controls.holding('right')?.id;
      return out;
    })) };
    assert(s.back !== null && s.lies && s.heard.includes('ball back') && !s.feet && s.held === 'ball', JSON.stringify(s));
    passed(say('the ball under the door is gone, over a reload and another place too; whoever comes rolls it back'), s);

    // --- Rolled there by itself; the wall beside the door holds it; Reset › Scene ---
    s = await g((game) => {
      door.fresh();
      const { bounds } = game.scenes.current;
      const out = {};
      door.throw([-8, 4, -20], [0, 0, -90]);
      out.gap = door.out();
      game.reset.scene();
      game.time.advance(1);
      out.home = [door.out(), !!door.ball.spot, game.room.doorstep.visit];
      const beside = [];
      if (bounds.maxX > 12) {
        door.throw([14, 4, -20], [0, 0, -90]);
        beside.push(door.out());
      }
      // Too slow to reach it.
      door.throw([-8, 3, -20], [0, 0, -30]);
      out.slow = [door.out(), door.ball.lying, door.ball.object3D.position.z > bounds.minZ];
      return { ...out, beside };
    });
    assert(s.gap && !s.home[0] && s.home[1] && s.home[2] === null && !s.beside.includes(true) && s.slow.join() === 'false,true,true', JSON.stringify(s));
    passed(say('it goes out by itself too, only through the gap; the reset brings it home'), s);

    // --- Forty visits: notes, never two of the same, never more than there are ---
    s = await g((game) => {
      door.fresh();
      const counts = [];
      const says = new Set();
      let twice = false;
      for (let i = 0; i < 40; i++) {
        door.visit();
        const all = door.notes();
        counts.push(all.length);
        all.forEach(({ own }) => says.add(own.says));
        if (new Set(all.map(({ own }) => own.says)).size !== all.length) twice = true;
        if (all.length === 6) for (const { id } of all) game.objects.discard(id);
      }
      let came = 0;
      counts.forEach((n, i) => (came += n > (i && counts[i - 1] !== 6 ? counts[i - 1] : 0) ? 1 : 0));
      return { came, says: says.size, twice, most: Math.max(...counts), errors: game.debug.errors };
    });
    assert(s.came > 14 && s.came < 34 && s.says === 8 && !s.twice && s.most === 6 && !s.errors.length, JSON.stringify(s));
    passed(say('a note comes with part of the visits'), s);

    // --- Heard: the walks of the sound package themselves stop here, and the feet keep to them; from the desk they pass by as ever ---
    await h.page.mouse.click(size[0] / 2, size[1] - 30); // the browser lets sound start in a gesture
    s = await g(async (game) => {
      const { footsteps } = game.sound;
      const out = { here: [] };
      door.fresh();
      for (let i = 0; i < 6; i++) {
        footsteps.set(false);
        footsteps.set(true);
        const walk = footsteps.walk();
        const { visit } = game.room.doorstep;
        const same = !!walk && visit?.stands === walk.stands;
        door.until(() => game.room.doorstep.visit.time > walk.stands[0] + 1);
        const feet = [0, 1].map((n) => game.room.group.getObjectByName(`door-foot-${n}`).visible);
        out.here.push([walk.kind !== 'by' && walk.stands[1] - walk.stands[0] >= 4, same, footsteps.walking, ...feet].every(Boolean));
        door.until(() => !game.room.doorstep.visit);
      }
      const cut = game.scenes.goTo('desk', { fade: 0 });
      game.time.advance(0.5);
      await cut;
      const kinds = new Set();
      out.by = true;
      for (let i = 0; i < 40; i++) {
        footsteps.set(false);
        footsteps.set(true);
        const walk = footsteps.walk();
        kinds.add(walk.kind);
        if ((walk.kind === 'by') !== (walk.stands === null)) out.by = false;
      }
      out.kinds = [...kinds].sort();
      footsteps.set(false);
      const back = game.scenes.goTo('floor', { fade: 0 });
      game.time.advance(0.5);
      await back;
      return { ...out, errors: game.debug.errors };
    });
    assert.deepEqual(s, { here: Array(6).fill(true), by: true, kinds: ['back', 'by', 'stops'], errors: [] }, JSON.stringify(s));
    passed(say('the footsteps that are heard stop here, with the feet; from the desk some pass by'));

    // --- One note: picked up, read, kept, thrown away ---
    s = await g((game) => {
      door.fresh();
      for (let i = 0; i < 12 && !door.notes().length; i++) door.visit();
      const [note] = door.notes();
      const out = { id: note.id, spot: !!note.spot, lies: note.lying, slid: door.heard.includes('note slide') };
      door.tap(note.id);
      out.held = game.controls.holding('right')?.id;
      out.key = note.own.words;
      return out;
    });
    assert(s.spot && s.lies && s.slid && s.held === s.id, JSON.stringify(s));
    const ui = (id) => h.page.locator(`[data-ui="${id}"]`);
    const words = [];
    for (const lang of ['en', 'fr']) {
      await g((game, lang) => (game.i18n.setLang(lang), game.time.advance(0.1), null), lang);
      const [text, wanted] = await g((game, key) => [document.querySelector('[data-ui="words"]').textContent, game.i18n.t(key)], s.key);
      assert.equal(text, wanted);
      words.push(text);
      const [box, action, bar] = [await ui('words').boundingBox(), await ui('action').boundingBox(), await h.page.locator('#hud .bar').boundingBox()];
      assert(box.x >= 0 && box.x + box.width <= size[0] && box.y > bar.y + bar.height && box.y + box.height <= action.y, JSON.stringify([box, action, bar]));
      await h.shot(`doorstep-note-${lang}${tag}`);
    }
    assert.notEqual(...words);
    await g((game) => (game.i18n.setLang('en'), null));
    await reload();
    s = { ...s, ...(await g((game, id) => {
      const note = game.objects.get(id);
      const out = { kept: [note?.own.words, note?.spot && note.lying] };
      door.tap(id);
      game.controls.action();
      game.time.advance(0.2);
      out.first = !!game.objects.get(id);
      game.controls.action();
      game.time.advance(0.5);
      out.second = !!game.objects.get(id);
      out.words = document.querySelector('[data-ui="words"]').textContent;
      for (let i = 0; i < 12 && !door.notes().length; i++) door.visit();
      out.more = door.notes().length;
      game.reset.scene();
      out.swept = door.notes().length;
      return out;
    }, s.id)) };
    assert.deepEqual([s.kept, s.first, s.second, s.words, s.more, s.swept], [[s.key, true], true, false, '', 1, 0], JSON.stringify(s));
    passed(say('a note is picked up, read in both languages, kept, thrown away; the reset sweeps them up'), { words });

    // --- Whatever it says fits on it, and stands out from the paper at every pixel size ---
    const least = {};
    await g((game) => {
      door.fresh();
      game.gotchii.setCare({ fatigue: 0 });
      return null;
    });
    for (const [time, hour] of [['night', 22.5], ['noon', 12]]) for (const renderer of ['stable', 'classic']) for (const vision of ['toma', 'full']) for (const step of [0, 1, 2, 3, 4]) {
      const says = 1 + (step % 8);
      s = await g((game, [hour, renderer, vision, step, says]) => {
        game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
        game.pipeline.setRenderer(renderer);
        game.vision.set(vision);
        game.pipeline.setDensity(step);
        game.i18n.setLang(step % 2 ? 'fr' : 'en');
        game.controls.drop('all', { force: true });
        for (const { id } of door.notes()) game.objects.discard(id);
        const it = game.objects.produce('note', { slot: 'gap.note', own: { says } });
        it.own.slide(game.placement.find(it, { x: 0, z: 9, yaw: 0 }));
        game.time.advance(1.5);
        door.tap(it.id);
        game.debug.moveTo([4, 0, 9]);
        game.time.advance(1);
        const { w, h, data } = game.debug.pixels();
        const V = game.camera.position.constructor;
        const lights = [];
        const spots = new Set();
        for (let x = -4.8; x <= 2.6; x += 0.1) for (let z = -3; z <= 3; z += 0.1) {
          const q = game.debug.screenOf(it.body.localToWorld(new V(x, 0.12, z)).toArray());
          const k = 4 * (Math.floor((1 - q.y / innerHeight) * h) * w + Math.floor((q.x / innerWidth) * w));
          if (spots.has(k)) continue;
          spots.add(k);
          lights.push(0.3 * data[k] + 0.59 * data[k + 1] + 0.11 * data[k + 2]);
        }
        lights.sort((a, b) => a - b);
        const part = (u) => lights[Math.floor(u * (lights.length - 1))];
        return { held: game.controls.holding('right')?.id, apart: part(0.8) - part(0.05), words: document.querySelector('[data-ui="words"]').textContent };
      }, [hour, renderer, vision, step, says]);
      assert(s.held && s.words, JSON.stringify(s));
      if (!(least[time]?.[0] <= s.apart)) least[time] = [Math.round(s.apart), renderer, vision, step];
      if (time === 'night' || (renderer === 'stable' && step === 1)) await h.shot(`doorstep-${time}-${renderer}-${vision}-px${step}${tag}`);
    }
    for (const [d] of Object.values(least)) assert(d > 50, JSON.stringify(least));
    assert.deepEqual(await g((game) => game.debug.errors), []);
    passed(say('the letters stand out from the paper at every pixel size'), least);
  } finally {
    await h.close();
  }
}
console.log('check-doorstep ok');
