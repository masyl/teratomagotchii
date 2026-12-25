#!/usr/bin/env bun
/**
 * The lamp on the nightstand and the light of the room on the hands (ARCHITECTURE §10, §10.1), every package real, at 1280x800 and 390x844: a real tap puts
 * it on and off, in every hand mode, with its click; what it lights and what stands in its way; kept over a reload, Reset › Scene, the address; and at
 * every place, hour and switch the hands are no brighter than what lies beside them. → shots/nightlamp-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installProbe } from './lib/probe.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const say = (what) => `${size.join('x')} ${what}`;
  const h = await launch({ size, query: 'scene=bed&mode=right&footsteps=0' });
  const { game: g } = h;
  const open = async (query) => {
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0&mode=right${query}`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
  };
  try {
    await g(installProbe);
    let s = await g(async (game) => {
      const log = [];
      for (const name of ['light', 'touch', 'grab']) game.events.on(name, (e) => log.push([name, e.name ?? e.id, e.on ?? e.verb]));
      const out = { lights: [game.room.lights.get('nightstand')], front: !!game.interactables.pick(game.pointer.ray(0, 0)) };
      await game.scenes.look('right', { duration: 0 });
      game.time.advance(0.5);
      const { x, y } = game.debug.screenOf('nightstand');
      out.seen = document.elementFromPoint(x, y)?.id === 'view';
      out.at = [x, y].map(Math.round);
      for (const mode of ['right', 'left', 'both', 'right']) {
        game.controls.setMode(mode);
        game.debug.moveTo('nightstand');
        game.time.advance(0.8);
        const { left, right } = game.state().controls.targets;
        out.targets = [...(out.targets ?? []), left ?? right];
        game.debug.click('nightstand');
        game.time.advance(0.6);
        out.lights.push(game.room.lights.get('nightstand'));
      }
      out.holding = game.state().controls.holding;
      return { ...out, log };
    });
    assert.deepEqual([s.lights, s.seen, s.targets], [[true, false, true, false, true], true, Array(4).fill('nightstand')], JSON.stringify(s));
    assert(!s.holding.left && !s.holding.right);
    assert.deepEqual(s.log, [false, true, false, true].flatMap((on) => [['light', 'nightstand', on], ['touch', 'nightstand', 'poke']]));
    passed(say('a tap puts it on and off with either hand'), { at: s.at });

    // The hand at it, lit and dark.
    for (const [name, on] of [['on', true], ['off', false]]) for (const vision of ['toma', 'full']) {
      await g((game, [on, vision]) => {
        game.room.lights.set('nightstand', on);
        game.vision.set(vision);
        game.debug.moveTo('nightstand');
        game.time.advance(1);
      }, [on, vision]);
      await h.shot(`nightlamp-touch-${name}-${vision}${tag}`);
    }

    // What it lights: the bed; not the floor under the nightstand, nor what is behind the leaf with the mirror, nor the desk.
    s = await g((game) => {
      const { room } = game;
      game.clock.setTime(23, 0);
      const places = { duvet: [-80, -19, 185], pillow: [-60, -5, 235], nightstand: [-28, -19, 230], 'the trunk, behind the leaf': [-2, -45, 185], 'the floor under it': [-14, -71, 242], desk: [0, 0.5, 0], rug: [48, -70, 64] };
      const read = (on) => (room.lights.set('nightstand', on), Object.fromEntries(Object.entries(places).map(([k, p]) => [k, probe.light(p)])));
      const [off, on] = [read(false), read(true)];
      return Object.fromEntries(Object.keys(places).map((k) => [k, [off[k], on[k]].map((v) => +v.toFixed(3))]));
    });
    // By night, the bulb lit in both: the lamp gives the bed most of what the bulb does again.
    for (const [name, times] of [['duvet', 1.7], ['pillow', 1.7], ['nightstand', 4]]) assert(s[name][1] > s[name][0] * times, `${name}: ${JSON.stringify(s)}`);
    for (const name of ['the trunk, behind the leaf', 'the floor under it', 'desk']) assert(s[name][1] - s[name][0] < 0.004, `${name}: ${JSON.stringify(s)}`);
    passed(say('it lights the bed, and the furniture stops it'), s);

    // The light on the hands beside that on a white sheet in the same spot, at every place.
    const rows = await g(async (game) => {
      const V = game.camera.position.constructor;
      const lightness = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
      game.vision.set('full');
      game.sound.set?.('storm', false);
      const out = [];
      for (const renderer of ['stable', 'classic']) {
        game.pipeline.setRenderer(renderer);
        for (const place of game.scenes.list()) {
          await game.scenes.goTo(place, { fade: 0 });
          // Where the back of the hand is well inside the picture.
          const back = () => game.hands.right.markerWorld('back_center', new V());
          const inside = () => {
            const { x, y } = back().project(game.camera);
            return Math.abs(x) < 0.85 && Math.abs(y) < 0.85;
          };
          const spots = [12, 6, 0, -6].flatMap((z) => (innerWidth < 500 ? [8, 5, 2] : [20, 14]).map((x) => [x, 0, z]));
          const spot = spots.find((at) => (game.debug.moveTo(at), game.time.advance(0.8), inside()));
          if (!spot) throw new Error(`${place}: the hand is nowhere in the picture`);
          for (const hour of [6.2, 12, 18, 23]) for (const lit of [true, false]) {
            for (const name of ['bulb', 'lamp', 'nightstand']) game.room.lights.set(name, lit);
            game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
            game.time.advance(0.8);
            // A white sheet where the hand is, as the picture shows it: looking up, and looking at us.
            const at = back();
            const eye = game.camera.position.clone().sub(at).normalize();
            const m = game.room.group.matrixWorld.elements;
            const inPlan = (v) => [0, 4, 8].map((c) => v.x * m[c] + v.y * m[c + 1] + v.z * m[c + 2]);
            const plan = game.room.group.worldToLocal(at).toArray();
            const sheet = [new V(0, 1, 0), eye].map((n) => +(probe.light(plan, inPlan(n)) ** (1 / 2.2) * game.scenes.params.gain).toFixed(2));
            out.push({ renderer, place, hour, lit, spot, sheet, light: +game.handLook.params.room.toFixed(2), hand: Math.round(lightness(game.debug.colorAt(back(), 2))), him: Math.round(lightness(game.debug.colorAt('gotchii', 5))) });
          }
        }
      }
      return out;
    });
    const what = ({ renderer, place, hour, lit, spot, sheet, light, hand, him }) => `${renderer} ${place} [${spot}] ${hour} h${lit ? '' : ', lights off'}: light on the hand ${light}, on a sheet ${sheet}; hand ${hand}, him ${him}`;
    if (process.argv.includes('--rows')) console.log(rows.map(what).join('\n'));
    // The place has one light for the hands (scene/index.js), and near a lamp it is not the same everywhere: hence the 15 %.
    for (const row of rows) assert(row.light <= Math.max(0.3, Math.max(...row.sheet) * 1.15) && row.light > Math.min(...row.sheet) * 0.8 && row.hand < 255 * Math.max(...row.sheet) * 0.85 && row.hand > 18, what(row));
    for (const { renderer, place, hand } of rows.filter(({ hour, lit }) => hour === 23 && !lit)) {
      const by = (hour, lit) => rows.find((r) => r.renderer === renderer && r.place === place && r.hour === hour && r.lit === lit).hand;
      assert(hand < by(23, true) - 8 && hand < by(12, false) - 12, `${renderer} ${place}: ${hand} in the dark, ${by(23, true)} with the lights, ${by(12, false)} by day`);
    }
    passed(say('the hands have the light of the place'), Object.fromEntries(rows.filter((r) => r.renderer === 'stable' && r.hour === 23).map((r) => [`${r.place}${r.lit ? '' : ' dark'}`, [r.hand, r.him]])));

    // Kept, taken back, and the address, which is told to the game: so it stays.
    await g((game) => (game.reset.scene(), game.room.lights.set('nightstand', false), game.store.save()));
    await open('&scene=bed');
    const kept = await g((game) => [game.room.lights.get('nightstand'), game.room.group.getObjectByName('nightstand-light').intensity]);
    await open('&scene=bed&nightstand=1');
    const asked = await g((game) => game.room.lights.get('nightstand'));
    await open('&scene=bed');
    const again = await g((game) => game.room.lights.get('nightstand'));
    const reset = await g(async (game) => (game.room.lights.set('nightstand', false), game.time.advance(0.1), game.reset.scene(), game.time.advance(0.1), [game.room.lights.get('nightstand'), game.room.group.getObjectByName('nightstand-light').intensity > 0]));
    assert.deepEqual([kept, asked, again, reset], [[false, 0], true, true, [true, true]]);
    // In both languages; and at the desk there is nothing of it to touch.
    const words = await g(async (game) => {
      const out = ['en', 'fr'].map((lang) => (game.i18n.setLang(lang), game.i18n.t('object.nightlamp')));
      game.i18n.setLang('en');
      await game.scenes.goTo('desk', { fade: 0 });
      return [...out, !!game.interactables.get('nightstand')];
    });
    assert.deepEqual(words, ['Bedside lamp', 'Lampe de chevet', false]);
    passed(say('kept over a reload, lit again by Reset › Scene, and the address wins'));

    const wanted = [['bed', 'front'], ['bed', 'right'], ['desk', 'front'], ['window', 'left'], ['mirror', 'front']];
    for (const [renderer, vision] of tag ? [['stable', 'toma']] : [['stable', 'toma'], ['stable', 'full'], ['classic', 'toma']]) for (const [scene, look] of wanted) for (const [time, hour, bulb, lamp, night] of [['night', 23, 1, 1, 1], ['night-lamp', 23, 0, 0, 1], ['dark', 23, 0, 0, 0], ['dawn', 6.2, 1, 1, 1], ['noon', 12, 1, 1, 1]]) {
      if (time !== 'night' && scene === 'mirror') continue;
      await g(async (game, [renderer, vision, scene, look, hour, ...lights]) => {
        game.pipeline.setRenderer(renderer);
        game.vision.set(vision);
        if (game.scenes.current.id !== scene) await game.scenes.goTo(scene, { fade: 0 });
        await game.scenes.look(look, { duration: 0 });
        ['bulb', 'lamp', 'nightstand'].forEach((name, i) => game.room.lights.set(name, !!lights[i]));
        game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
        game.debug.moveTo([innerWidth < 500 ? 8 : 16, 0, 14]);
        game.time.advance(1);
      }, [renderer, vision, scene, look, hour, bulb, lamp, night]);
      await h.shot(`nightlamp-${scene}-${look}-${time}-${renderer}-${vision}${tag}`);
    }
  } finally {
    await h.close();
  }
}
console.log('nightlamp ok');
