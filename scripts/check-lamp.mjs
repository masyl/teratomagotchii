#!/usr/bin/env bun
/**
 * The light of the scene (ARCHITECTURE §10), every package real, on a wide and an upright screen: the
 * desk lamp over the table, its pool on the table, on what stands in it and on the hands; the faint room
 * and the bulb on the ceiling; and that everything stays readable, with the lamp and without it.
 * Shots: shots/lamp-*.png.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

let count = 0;
async function check(name, fn) {
  const note = await fn();
  count++;
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}

/** Helpers in the page, as window.l. */
const install = (game) => {
  const { pipeline, debug, time } = game;
  const V = game.camera.position.constructor;
  const l = (window.l = {
    V,
    /** Both hands far away, or back to the player. */
    hands(away) {
      for (const side of ['left', 'right']) game.controls.setSource(side, away ? game.controls.sources.script(() => ({ active: true, point: new V(side === 'left' ? -300 : 300, 0, 0) })) : null);
      time.advance(1.5);
    },
    pixels() {
      pipeline.render();
      const gl = pipeline.renderer.getContext();
      const [w, h] = pipeline.sizes.scene;
      const data = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return { w, h, data };
    },
    /** The mean colour around a point of the world, and its lightness 0..255. */
    at(target, r = 4, { w, h, data } = l.pixels()) {
      const { x, y } = debug.screenOf(target);
      const [cx, cy] = [Math.floor((x / innerWidth) * w), Math.floor((1 - y / innerHeight) * h)];
      const sum = [0, 0, 0];
      for (let py = cy - r; py <= cy + r; py++) for (let px = cx - r; px <= cx + r; px++) for (let c = 0; c < 3; c++) sum[c] += data[(py * w + px) * 4 + c];
      const rgb = sum.map((v) => v / (2 * r + 1) ** 2);
      return { rgb: rgb.map(Math.round), light: Math.round(0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) };
    },
    /**
     * How a thing stands out from what is around it: the mean colour distance (0..441) between the pixels of
     * its rim and their neighbours outside, on the finished picture.
     */
    stands(id) {
      const { w, h, data } = l.pixels();
      const { target } = pipeline.marks;
      const half = new Uint16Array(w * h * 4);
      const { marked } = pipeline;
      pipeline.marked = [game.interactables.get(id).object3D];
      pipeline.render();
      pipeline.renderer.readRenderTargetPixels(target, 0, 0, w, h, half);
      pipeline.marked = marked;
      let sum = 0;
      let n = 0;
      for (let i = 0; i < w * h; i++) {
        if (!half[i * 4 + 3]) continue;
        for (const j of [i - 1, i + 1, i - w, i + w]) {
          if (j < 0 || j >= w * h || half[j * 4 + 3]) continue;
          sum += Math.hypot(...[0, 1, 2].map((c) => data[i * 4 + c] - data[j * 4 + c]));
          n++;
        }
      }
      return Math.round(sum / n);
    },
    lamp(on) {
      game.scenes.setLamp(on);
      return on;
    },
  });
};

for (const size of [[1280, 800], [390, 844]]) {
  const narrow = size[0] < size[1];
  const tag = narrow ? '-390x844' : '';
  const h = await launch({ query: 'renderer=classic&mode=right&vision=full', size });
  const g = h.game;
  const say = (name) => `${name} (${size.join('x')})`;
  try {
    await g(install);

    await check(say('the lamp is tall, its head hangs over the table, in view'), async () => {
      const s = await g((game) => {
        const { lamp, bounds } = game.scenes.current;
        lamp.group.updateWorldMatrix(true, true);
        let top = 0;
        lamp.group.traverse((o) => {
          if (!o.isMesh) return;
          const p = o.geometry.attributes.position;
          for (let i = 0; i < p.count; i++) top = Math.max(top, new l.V().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).y);
        });
        const head = lamp.head.getWorldPosition(new l.V());
        const { x, y } = game.debug.screenOf(head);
        const over = head.x > bounds.minX && head.x < bounds.maxX && head.z > bounds.minZ && head.z < bounds.maxZ;
        return { top, head: head.toArray(), over, onCanvas: document.elementFromPoint(x, y)?.id === 'view', screen: [x, y] };
      });
      assert(s.top > 28, `${s.top} cm tall`); // it was 21
      assert(s.over && s.head[1] > 20 && s.onCanvas, JSON.stringify(s));
      return { top: Math.round(s.top), screen: s.screen.map(Math.round) };
    });

    await check(say('a touch turns it off and on: on its head and on the table; it cannot be taken'), async () => {
      const s = await g((game) => {
        l.hands(false);
        const log = [];
        for (const name of ['touch', 'grab', 'lamp']) game.events.on(name, (e) => log.push(name === 'lamp' ? `lamp ${e.on}` : `${name} ${e.id} ${e.verb ?? ''}`));
        const look = () => {
          game.debug.moveTo([20, 0, 14]);
          time.advance(1);
          const head = game.scenes.current.lamp.head;
          return { on: game.state().lamp, bulb: l.at(head.localToWorld(new l.V(0, -1.2, 0)), 1).light, table: l.at([2, 0, 8], 3).light };
        };
        const { time } = game;
        const out = { views: [look()], held: [], targets: [] };
        for (const mode of ['right', 'left', 'both', 'right']) {
          game.controls.setMode(mode);
          game.debug.moveTo('lamp');
          time.advance(0.6);
          const { left, right } = game.state().controls.targets;
          out.targets.push([left, right].filter(Boolean));
          game.debug.click('lamp');
          time.advance(0.5);
          out.held.push(game.state().controls.holding);
          out.views.push(look());
        }
        return { ...out, log };
      });
      assert.deepEqual(s.views.map((v) => v.on), [true, false, true, false, true]);
      for (const { on, bulb, table } of s.views) assert(on ? bulb > 180 && table > 110 : bulb < 120 && table < 95, JSON.stringify(s.views));
      assert(s.targets.every((t) => String(t) === 'lamp'), JSON.stringify(s.targets));
      assert(s.held.every(({ left, right }) => !left && !right));
      assert.deepEqual(s.log, [false, true, false, true].flatMap((on) => [`lamp ${on}`, 'touch lamp poke']));
      return s.views.slice(0, 2);
    });

    await check(say('it hides nothing from the pointer, has no dark spot under it, and outlives a cut'), async () => {
      const s = await g(async (game) => {
        const { time } = game;
        const pick = (id) => {
          const { x, y } = game.debug.screenOf(id);
          return game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2))?.it.id;
        };
        const ids = game.interactables.list().map((it) => it.id);
        const out = { ids: ids.length, wrong: ids.filter((id) => pick(id) !== id) };
        out.spots = game.world.children.filter((o) => o.name === 'shadow').length;
        // A tool in the hand: no effect, and it is not dropped.
        game.controls.setMode('right');
        game.debug.click('sponge');
        time.advance(0.5);
        game.debug.click('lamp');
        time.advance(0.5);
        out.tool = [game.state().lamp, game.state().controls.holding.right];
        game.controls.drop('all');
        game.objects.reset();
        l.lamp(false);
        const cut = game.scenes.goTo('desk');
        time.advance(1.2);
        await cut;
        game.debug.moveTo([20, 0, 14]);
        time.advance(1);
        out.dark = [game.state().lamp, l.at([2, 0, 8], 3).light, game.interactables.list().length];
        game.debug.click('lamp');
        time.advance(0.5);
        out.lit = game.state().lamp;
        return out;
      });
      assert.deepEqual([s.wrong, s.ids, s.spots, s.tool, s.lit], [[], 12, 10, [true, 'sponge'], true], JSON.stringify(s));
      assert(s.dark[0] === false && s.dark[1] < 95 && s.dark[2] === 12, JSON.stringify(s));
    });

    await check(say('its pool: bright under the head, on the table and on Gotchii, falling off in steps to nothing'), async () => {
      const s = await g((game) => {
        l.hands(true);
        const spots = { under: [2, 0, 8], gotchii: [-5, 9.5, 0], corner: [-31, 0, 14], far: innerWidth < 500 ? [17, 0, -22] : [22, 0, -22] }; // bare table, on an upright screen between the jar and the bowl
        // The handle of the spoon, which lies across the bowl, is higher up and in the light: it is taken out for the table under it.
        const spoon = game.interactables.get('spoon').object3D;
        spoon.visible = false;
        const read = () => Object.fromEntries(Object.entries(spots).map(([k, at]) => [k, l.at(at, 3).light]));
        l.lamp(true);
        const on = read();
        l.lamp(false);
        const off = read();
        l.lamp(true);
        spoon.visible = true;
        return Object.fromEntries(Object.keys(spots).map((k) => [k, [on[k], off[k]]]));
      });
      assert(s.under[0] - s.under[1] > 25, JSON.stringify(s));
      assert(s.gotchii[0] - s.gotchii[1] > 12, JSON.stringify(s));
      assert(Math.abs(s.far[0] - s.far[1]) < 10, JSON.stringify(s));
      if (!narrow) assert(Math.abs(s.corner[0] - s.corner[1]) < 6, JSON.stringify(s)); // out of the view of an upright screen
      return s;
    });

    await check(say('a hand under the lamp is lit by it, one beside the pool is not'), async () => {
      const s = await g((game) => {
        const out = {};
        for (const [name, point] of [['under', [0, 14, 2]], ['beside', [31, 5, -10]]]) {
          for (const side of ['left', 'right']) game.controls.setSource(side, game.controls.sources.script(() => ({ active: true, point: side === 'right' ? new l.V(...point) : new l.V(-300, 0, 0) })));
          game.time.advance(1.5);
          const back = game.hands.right.markerWorld('palm_center', new l.V());
          l.lamp(true);
          const on = l.at(back, 3).light;
          l.lamp(false);
          out[name] = [on, l.at(back, 3).light];
          l.lamp(true);
        }
        l.hands(false);
        return out;
      });
      assert(s.under[0] - s.under[1] > 12, JSON.stringify(s));
      if (!narrow) assert(Math.abs(s.beside[0] - s.beside[1]) < 8, JSON.stringify(s));
      return s;
    });

    await check(say('the room is faint, the bulb warm and modest, the lamp clearly brighter'), async () => {
      const s = await g((game) => {
        l.hands(true);
        const spots = { table: [2, 0, 8], wall: [10, 18, -43], corner: [narrowed() ? -14 : -30, 2, -42] };
        const read = () => Object.fromEntries(Object.entries(spots).map(([k, at]) => [k, l.at(at, 3)]));
        const on = read();
        l.lamp(false);
        const off = read();
        l.lamp(true);
        l.hands(false);
        return { pool: on.table.light, bulb: off.table.light, warm: off.table.rgb, wall: off.wall.light, corner: off.corner.light };
        function narrowed() {
          return innerWidth < innerHeight;
        }
      });
      assert(s.bulb > 45 && s.bulb < 95, JSON.stringify(s)); // out of 255
      assert(s.pool > s.bulb * 1.5 && s.wall < s.bulb * 1.2, JSON.stringify(s));
      assert(s.warm[0] > s.warm[2] * 1.8, JSON.stringify(s));
      return s;
    });

    await check(say('Gotchii and the objects stand out: skins, neglect, visions, densities, lamp on and off'), async () => {
      const rows = await g((game) => {
        const { pipeline, time } = game;
        const rows = [];
        game.debug.moveTo([4, 0, 12]);
        for (const skin of ['beige', 'honey', 'ebony']) for (const neglect of [0, 1]) {
          game.skin.set(skin);
          game.gotchii.setCare({ hunger: neglect, dirt: neglect, tangle: neglect, fatigue: neglect, wet: 0 });
          for (const vision of ['toma', 'full']) {
            game.vision.set(vision);
            time.advance(0.6);
            for (const on of [true, false]) {
              l.lamp(on);
              for (const step of [0, 1, 2, 3, 4]) {
                pipeline.setDensity(step);
                const ids = skin === 'beige' && !neglect ? ['gotchii', 'sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl'] : ['gotchii'];
                for (const id of ids) rows.push([l.stands(id), id, skin, neglect, vision, on, step + 1]);
              }
            }
          }
        }
        pipeline.setDensity(1);
        game.skin.set('beige');
        game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0 });
        l.lamp(true);
        return rows;
      });
      const least = {};
      for (const row of rows) if (!least[row[1]] || row[0] < least[row[1]][0]) least[row[1]] = row;
      const worst = Object.values(least);
      assert(worst.every(([d]) => d > 20), JSON.stringify(worst));
      return worst.map((row) => row.join(' '));
    });

    await check(say('the hands’ dark outline keeps them apart from the table, in every skin (a honey or umber hand has nearly the colour of the wood)'), async () => {
      const s = await g((game) => {
        game.vision.set('toma');
        for (const side of ['left', 'right']) game.controls.setSource(side, game.controls.sources.script(() => ({ active: true, point: new l.V(side === 'right' ? 6 : -300, 6, 6) })));
        game.time.advance(1.5);
        const palm = game.hands.right.markerWorld('palm_center', new l.V());
        const out = {};
        for (const { id } of game.skin.tones) {
          game.skin.set(id);
          out[id] = [true, false].map((on) => {
            l.lamp(on);
            game.time.advance(0);
            const [hand, wood] = [l.at(palm, 2), l.at([-2, 0, 9], 2)];
            const ink = game.handLook.chunk.uniforms.uHandInk.value.toArray().map((v) => v * 255);
            const far = (rgb) => Math.round(Math.hypot(...hand.rgb.map((v, i) => v - rgb[i])));
            return [far(wood.rgb), far(ink)];
          });
        }
        game.skin.set('beige');
        l.lamp(true);
        l.hands(false);
        return out;
      });
      for (const [id, states] of Object.entries(s)) assert(states.every(([, ink]) => ink > 40), `${id}: ${JSON.stringify(s)}`);
      return s;
    });

    for (const [skin, neglect, on] of [['beige', 0, false], ['ebony', 0, true], ['ebony', 0, false], ['ebony', 1, false], ['honey', 1, true]]) {
      await g((game, [skin, neglect, on]) => {
        game.skin.set(skin);
        game.gotchii.setCare({ hunger: neglect, dirt: neglect, tangle: neglect, fatigue: neglect });
        game.vision.set('toma');
        game.debug.moveTo([12, 0, 12]);
        game.time.advance(1);
        l.lamp(on);
      }, [skin, neglect, on]);
      await h.shot(`room-${skin}${neglect ? '-neglected' : ''}${on ? '' : '-lamp-off'}${tag}`);
    }
    await g((game) => (game.skin.set('beige'), game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0 }), l.lamp(true), null));
    for (const vision of ['full', 'toma']) {
      await g((game, vision) => (game.vision.set(vision), game.debug.moveTo([20, 0, 14]), game.time.advance(1)), vision);
      await h.shot(`lamp-${vision}${tag}`);
    }
    await g((game) => (l.lamp(false), game.debug.moveTo('lamp'), game.time.advance(1), null));
    await h.shot(`lamp-off${tag}`);
    await g((game) => (l.lamp(true), game.time.advance(1), null));
    await h.shot(`lamp-touch${tag}`);
    for (const step of [0, 2, 3, 4]) {
      await g((game, step) => (game.pipeline.setDensity(step), game.time.advance(0)), step);
      await h.shot(`lamp-density-${step + 1}${tag}`);
    }
  } finally {
    await h.close();
  }
}
console.log(`lamp ok, ${count} checks`);
