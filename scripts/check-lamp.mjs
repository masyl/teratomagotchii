#!/usr/bin/env bun
/**
 * The light of the scene (ARCHITECTURE §10), every package real, on a wide and an upright screen: the
 * desk lamp over the table, its pool on the table, on what stands in it and on the hands.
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
    lamp(on) {
      game.scenes.current.lamp.shine(on);
      return on;
    },
  });
};

for (const size of [[1280, 800], [390, 844]]) {
  const narrow = size[0] < size[1];
  const tag = narrow ? '-390x844' : '';
  const h = await launch({ query: 'mode=right&vision=full', size });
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

    await check(say('its pool: bright under the head, on the table and on Gotchii, falling off in steps to nothing'), async () => {
      const s = await g((game) => {
        l.hands(true);
        const spots = { under: [2, 0, 8], gotchii: [-5, 9.5, 0], corner: [-31, 0, 14], far: [22, 0, -22] };
        const read = () => Object.fromEntries(Object.entries(spots).map(([k, at]) => [k, l.at(at, 3).light]));
        l.lamp(true);
        const on = read();
        l.lamp(false);
        const off = read();
        l.lamp(true);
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
        for (const [name, point] of [['under', [0, 6, 4]], ['beside', [31, 5, -10]]]) {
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

    for (const vision of ['full', 'toma']) {
      await g((game, vision) => (game.vision.set(vision), game.debug.moveTo([20, 0, 14]), game.time.advance(1)), vision);
      await h.shot(`lamp-${vision}${tag}`);
    }
    for (const step of [0, 2, 3, 4]) {
      await g((game, step) => (game.pipeline.setDensity(step), game.time.advance(0)), step);
      await h.shot(`lamp-density-${step + 1}${tag}`);
    }
  } finally {
    await h.close();
  }
}
console.log(`lamp ok, ${count} checks`);
