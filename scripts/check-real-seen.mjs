#!/usr/bin/env bun
/**
 * What once looked wrong at the realistic places (docs/REALROOM.md part 2.3), each with the one number that shows it, at the simplest level, one place and hour each:
 *   sun      on the rug and the desk in the morning sun he keeps the colour of skin: not burnt out, nowhere green or yellow
 *   pane     the window at night by the lamp: the room in the glass is one soft glow, no streaks, no rings
 *   glass    before the mirror he has the colour of skin in the glass too, not much darker than from the front
 *   round    from every side, far and near, nothing stands before him
 *   lens     the reading glass on the sill makes the ladybird under it larger than it is without it
 *   brush    the bristles on the desk are brown in the morning sun, not white
 *   controllers  the one is terracotta, the other olive
 *   bun scripts/check-real-seen.mjs [brush controllers sun pane glass round lens …]
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const asked = process.argv.slice(2);
const game = await launch({ view: 'told', withEngine: true, size: [640, 400] });
/** A place with him, all of him, at the level `light`. `run(world, tools, more)` runs in the page; tools.him(): the colours of him in the picture, 0..1, with where they are. */
const at = (id, state, run, more = null) => game.page.evaluate(async ([id, state, run, more]) => {
  const { createWorld, placeOf } = await import('/src/views/real/world/index.js');
  const { LEVELS } = await import('/src/views/real/common.js');
  const { MAKERS } = await import('/src/views/real/him.js');
  const { createBody } = await import('/src/body/index.js');
  const { FIRST } = await import('/src/body/first/index.js');
  const body = createBody(FIRST.slumps);
  const world = createWorld({ place: await placeOf(id), size: 'light', level: LEVELS.light, body, makers: MAKERS, look: { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false }, state: { weather: 'fair', lamp: false, bulb: false, ...state } });
  world.size(640, 400, 1);
  await world.load();
  world.pose({ breath: 0 });
  const pen = new OffscreenCanvas(640, 400).getContext('2d', { willReadFrequently: true });
  const look = () => {
    world.frame(0);
    pen.drawImage(world.renderer.domElement, 0, 0);
    const { data } = pen.getImageData(0, 0, 640, 400);
    return (x, y) => [0, 1, 2].map((c) => data[(Math.floor(y * 400) * 640 + Math.floor(x * 640)) * 4 + c] / 255);
  };
  const him = () => {
    const colour = look();
    const out = [];
    for (let y = 0.02; y < 1; y += 0.02) for (let x = 0.01; x < 1; x += 0.0125) {
      const { from, way } = world.aim(x, y);
      if (body.hit(from, way)) out.push({ x, y, c: colour(x, y) });
    }
    return out;
  };
  try {
    return await (0, eval)(`(${run})`)(world, { look, him, body }, more);
  } finally {
    world.dispose();
  }
}, [id, state, String(run), more]);

/** The mean colour of a part of the picture: from x, y to x, y, 0..1. */
const mean = (id, state, box) => at(id, state, (world, { look }, [x0, y0, x1, y1]) => {
  const [colour, sum] = [look(), [0, 0, 0]];
  for (let i = 0; i < 400; i++) colour(x0 + ((x1 - x0) * (i % 20)) / 20, y0 + ((y1 - y0) * Math.floor(i / 20)) / 20).forEach((v, c) => (sum[c] += v / 400));
  return sum.map((v) => Math.round(v * 1000) / 1000);
}, box);

const PARTS = {
  async brush() {
    const bristles = await mean('desk', { hour: 8.5, lamp: true }, [0.595, 0.715, 0.67, 0.775]);
    console.log(`     the bristles in the morning sun: ${bristles}`);
    assert(bristles[1] < 0.74, `the bristles are pale: ${bristles}`);
    console.log('ok   the bristles are brown in the sun');
  },
  async controllers() {
    const [mine, his] = [await mean('floor', { hour: 13 }, [0.675, 0.69, 0.765, 0.715]), await mean('floor', { hour: 13 }, [0.295, 0.63, 0.385, 0.66])];
    console.log(`     the shells: ${mine}; ${his}`);
    assert(mine[0] - mine[2] > 0.1 && his[1] - his[2] > 0.05, `not our own colours: ${mine}; ${his}`);
    console.log('ok   the controllers have their own colours');
  },
  async lens() {
    // In the sun, with nothing else that is red near it; the brass of the glass is brown.
    const [gone, there] = [{ away: true }, { at: [11.4, 7.6] }];
    const told = await at('window', { hour: 13, marks: { globe: gone, mister: gone, magnifier: there } }, (world, { look }, gone) => {
      const red = () => {
        const colour = look();
        let n = 0;
        for (let y = 260; y < 400; y++) for (let x = 340; x < 500; x++) { const [r, g] = colour((x + 0.5) / 640, (y + 0.5) / 400); n += r > g * 1.8 && r > 0.3; }
        return n;
      };
      const through = red();
      world.set({ marks: { globe: gone, mister: gone, magnifier: gone } }, { fast: true });
      return { through, bare: red() };
    }, gone);
    assert(told.through > 12 && told.through > 2.2 * Math.max(1, told.bare), `the reading glass does not magnify ${JSON.stringify(told)}`);
    console.log(`ok   the ladybird under the reading glass: ${JSON.stringify(told)}`);
  },
  async sun() {
    for (const id of ['floor', 'desk']) {
      const told = await at(id, { hour: 8.5 }, (world, { him }) => {
        const all = him().map(({ c }) => c), lit = all.filter(([r]) => r > 0.62);
        const share = (test) => lit.filter(test).length / lit.length;
        return { all: all.length, lit: lit.length, burnt: share((c) => Math.min(...c) > 0.965), green: share(([r, g]) => g > r + 0.005), warm: lit.reduce((sum, [r, , b]) => sum + r - b, 0) / lit.length };
      });
      assert(told.lit > 40, `${id}: the sun does not lie on him ${JSON.stringify(told)}`);
      assert(told.burnt < 0.03 && told.green < 0.01 && told.warm > 0.1, `${id}: he is burnt out ${JSON.stringify(told)}`);
      console.log(`ok   sun on him, ${id}: ${JSON.stringify(told)}`);
    }
  },
  async pane() {
    // What the lamplight adds in the glass, seen through a roof: how unruly it is from one spot to the next, for how bright it is.
    const told = await at('window', { hour: 23, lamp: true, bulb: true }, (world, { look }) => {
      const colour = look(), lum = (x, y) => colour(x, y).reduce((a, b) => a + b, 0) / 3;
      let [sum, rough, most, count] = [0, 0, 0, 0];
      for (let y = 0.03; y < 0.42; y += 0.0025) for (let x = 0.36; x < 0.66; x += 0.0015625) {
        const here = lum(x, y);
        sum += here; count += 1; most = Math.max(most, here);
        rough += Math.abs(2 * here - lum(x - 0.003125, y) - lum(x + 0.003125, y));
      }
      return { mean: sum / count, rough: rough / sum, most };
    });
    assert(told.rough < 0.032 && told.most < 0.45, `the pane is unruly ${JSON.stringify(told)}`);
    console.log(`ok   the room in the pane: ${JSON.stringify(told)}`);
  },
  async glass() {
    for (const [hour, lit] of [[22.5, true], [8.5, false]]) {
      const told = await at('mirror', { hour, lamp: lit, bulb: lit }, (world, { look, him }) => {
        const colour = (look(), look()); // a small device draws the glass every other time
        const mean = (all) => [0, 1, 2].map((c) => all.reduce((sum, one) => sum + one[c], 0) / all.length);
        const glass = [];
        for (let y = 0.41; y < 0.48; y += 0.01) for (let x = 0.465; x < 0.53; x += 0.006) glass.push(colour(x, y));
        const [there, here] = [mean(glass), mean(him().map(({ c }) => c))];
        return { there, here, warm: there[0] / there[2], bright: there[0] / here[0] };
      });
      assert(told.warm > 1.35 && told.bright > 0.65 && told.bright < 1.2, `he is grey in the glass at ${hour} ${JSON.stringify(told)}`);
      console.log(`ok   he in the glass, ${hour} h: ${JSON.stringify(told)}`);
    }
  },
  async round() {
    for (const id of ['desk', 'bed', 'window', 'floor', 'mirror']) {
      const told = await at(id, { hour: 13, lamp: true, bulb: true }, (world, { look, body }) => {
        const out = {};
        for (const away of [1, 0.5]) for (let turn = 0; turn < 360; turn += 45) {
          Object.assign(world.camera, { turn, rise: 6, away });
          const there = look();
          for (const { object } of world.kinds) object.visible = false;
          const gone = look();
          for (const { object } of world.kinds) object.visible = true;
          let [all, seen] = [0, 0];
          for (let y = 0.02; y < 1; y += 0.02) for (let x = 0.01; x < 1; x += 0.0125) {
            const { from, way } = world.aim(x, y);
            if (!body.hit(from, way)) continue;
            all += 1;
            const [a, b] = [there(x, y), gone(x, y)];
            if (a.some((v, c) => Math.abs(v - b[c]) > 0.008)) seen += 1;
          }
          out[`${turn}/${away}`] = [all, Math.round((100 * seen) / all)];
        }
        return out;
      });
      const worst = Object.entries(told).filter(([, [all, seen]]) => all < 60 || !(seen >= 80)); // what stands beside him, as near as he is, may cover an edge of him
      console.log(`     ${id}: ${JSON.stringify(told)}`);
      assert.deepEqual(worst.filter(([key]) => !key.startsWith('0/1')), [], `${id}: he is not to be seen from there`);
    }
  },
};
try {
  for (const [name, run] of Object.entries(PARTS)) if (!asked.length || asked.includes(name)) await run();
} finally {
  await game.close();
}
console.log('check-real-seen: ok');
