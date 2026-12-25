#!/usr/bin/env bun
/**
 * The small TV by the rug and the game in its console (ARCHITECTURE §10.5), every package real, at 1280x800 and 390x844: its switch, its light,
 * the game against Gotchii (who really mashes), and that the ball and both players can be made out on its screen in every way it can be drawn.
 * → shots/telly-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);

const install = (game) => {
  const { debug, time, controls, objects } = game;
  const heard = [];
  game.events.on('act', (e) => e.id === 'telly' && heard.push(e.by ? `${e.what} ${e.by}` : e.what));
  window.tv = {
    heard,
    get it() { return game.room.telly; },
    tap(target) {
      debug.moveTo(target);
      time.advance(0.35);
      debug.click(target);
      time.advance(0.6);
    },
    /** Where the knob side of the set is on the screen, and a click there. */
    touch() {
      tv.tap(game.interactables.get('telly').pickCenter(game.camera.position.clone()).toArray());
    },
    held: () => controls.holding('right')?.id ?? controls.holding('left')?.id ?? null,
    /** His controller right in front of him, the player's in the hands, the TV on. */
    ready() {
      controls.drop('all', { force: true });
      game.reset.scene();
      game.gotchii.setCare({ fatigue: 0 });
      time.advance(1);
      const his = objects.get('controller-2');
      his.spot = null;
      his.onRelease({ sides: ['right'], spot: game.placement.find(his, { x: 0, z: game.interactables.get('gotchii').spot.z + 11.4 }) });
      time.advance(1.5);
      tv.it.set(true);
      tv.tap('controller');
      heard.length = 0;
    },
    /** One game to its end. `hits(n)`: whether the player meets the n-th ball that comes, or presses too early. → the score */
    play(hits) {
      for (let i = 0; i < 20 && tv.it.game.phase !== 'title'; i++) time.advance(0.5);
      controls.action();
      let n = 0;
      let way = null; // what is done about the ball that comes: 'early', 'due', 'done'
      for (let t = 0; t < 60 * 180; t++) {
        const { phase, ball, score } = tv.it.game;
        if (phase === 'over') return score;
        if (phase === 'title') return null;
        if (phase !== 'fly' || ball.to !== 0) way = null;
        else if (!way && ball.u > 0.4) {
          way = hits(n++) ? 'due' : 'done';
          if (way === 'done') controls.action(); // far too early
        } else if (way === 'due' && ball.u > 0.97) {
          way = 'done';
          controls.action();
        }
        time.advance(1 / 60);
      }
      return null;
    },
  };
};

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const say = (what) => `${size.join('x')} ${what}`;
  const h = await launch({ size, query: 'scene=floor&mode=right&footsteps=0&bulb=0' });
  const { game: g } = h;
  const open = async (query) => {
    await g((game) => (game.store.save(), null));
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0${query}`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
  };
  try {
    await g(install);
    // --- The switch, by a finger; its light on the room, on him and on the hands ---
    let s = await g((game) => {
      const mean = (list) => list.reduce((a, b) => a + b) / list.length;
      const bright = () => { const { data } = game.debug.pixels(); let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2]; return sum / data.length; };
      const out = { off: tv.it.on, light: [], levels: [] };
      game.debug.moveTo([18, 0, 14]);
      game.time.advance(1);
      out.light.push(bright());
      tv.touch();
      out.on = [tv.it.on, tv.heard.at(-1)];
      game.debug.moveTo([18, 0, 14]);
      game.time.advance(1);
      out.light.push(bright());
      const intensity = [];
      for (let i = 0; i < 24; i++) { game.time.advance(1 / 24); intensity.push(tv.it.light.intensity); out.levels.push(tv.it.level); }
      out.flicker = (Math.max(...intensity) - Math.min(...intensity)) / mean(intensity);
      tv.tap('ball');
      const held = tv.held();
      tv.touch();
      out.busy = [held, tv.it.on];
      game.controls.drop('all', { force: true });
      game.time.advance(4);
      return out;
    });
    assert.deepEqual([s.off, s.on, s.busy[0]], [false, [true, 'on'], 'ball'], JSON.stringify(s));
    assert(s.light[1] > s.light[0] + 1 && s.flicker > 0.1 && s.flicker < 0.6, JSON.stringify(s));
    await h.shot(`telly-on${tag}`);
    passed(say('a finger switches it; it flickers, and lights the rug'), { light: s.light.map(Math.round), flicker: +s.flicker.toFixed(2) });

    // --- Kept over a reload; the address wins and is not stored; the scene's reset puts it out ---
    await g(() => tv.it.set(true));
    await open('');
    const kept = await g((game) => [game.scenes.current.id, tv.it.on]);
    await open('&telly=0');
    kept.push(await g(() => tv.it.on));
    await open('');
    kept.push(await g(() => tv.it.on));
    // What the address says is the game's from then on, as with the lamps; and on again, for the reset.
    kept.push(...(await g((game) => { tv.it.set(true); game.time.advance(1); tv.heard.length = 0; game.reset.scene(); game.time.advance(1); return [tv.it.on, tv.it.light.intensity, tv.heard.length]; })));
    assert.deepEqual(kept, ['floor', true, false, false, false, 0, 0]);
    passed(say('kept, set by the address, put out by the reset without a sound'));

    // --- Without the TV the buttons do nothing; without his controller the console asks for it ---
    s = await g((game) => {
      const out = {};
      tv.ready();
      tv.it.set(false);
      game.time.advance(1);
      game.controls.action();
      game.time.advance(0.5);
      out.dark = [tv.it.game.phase, tv.heard.length];
      tv.it.set(true);
      const his = game.objects.get('controller-2');
      const { spot } = his;
      his.spot = null;
      his.onRelease({ sides: ['right'], spot: game.placement.find(his, { x: -14, z: -14 }) });
      game.time.advance(1.5);
      game.controls.action();
      game.time.advance(0.3);
      out.asks = [tv.it.game.phase, [...tv.heard]];
      game.time.advance(7);
      out.gone = tv.it.game.phase;
      game.controls.action();
      his.spot = null;
      his.onRelease({ sides: ['right'], spot });
      game.time.advance(1.3);
      out.starts = [his.own.inFront(), ['serve', 'fly'].includes(tv.it.game.phase)];
      return out;
    });
    assert.deepEqual(s, { dark: ['title', 0], asks: ['wait', ['wait']], gone: 'title', starts: [true, true] });
    passed(say('no game without the TV, or without his controller in front of him'));

    // --- The game: a good player wins, a poor one loses, in between he sometimes wins; his returns are his own mashing ---
    s = await g((game) => {
      tv.ready();
      const out = { good: tv.play(() => true) };
      out.heard = [...new Set(tv.heard)];
      out.poor = tv.play(() => false);
      out.lost = tv.heard.at(-1);
      out.won = [0, 0];
      tv.heard.length = 0;
      for (let k = 0; k < 12; k++) {
        game.gotchii.setCare({ fatigue: 0 });
        const score = tv.play((n) => (n * 7 + k * 3) % 4 !== 0);
        if (score) out.won[score[0] === 3 ? 0 : 1]++;
      }
      out.returns = tv.heard.filter((what) => what === 'back gotchii').length;
      out.errors = game.debug.errors;
      return out;
    });
    assert(s.good[0] === 3 && s.poor[1] === 3 && s.lost === 'lose gotchii', JSON.stringify(s));
    for (const what of ['start', 'hit', 'hit player', 'back gotchii', 'point player', 'win player']) assert(s.heard.includes(what), `${what}: ${JSON.stringify(s)}`);
    assert(s.won[0] >= 2 && s.won[1] >= 2 && s.won[0] + s.won[1] === 12 && s.returns > 12, JSON.stringify(s));
    assert.deepEqual(s.errors, []);
    passed(say('he wins sometimes'), { 'good player': s.good, 'always too early': s.poor, 'misses one of four, 12 games': s.won, 'his returns': s.returns });

    // --- The screen can be read: the ball and both players against the sky, by brightness alone ---
    const least = {};
    for (const [time, hour] of [['night', 22.5], ['noon', 12]]) for (const renderer of ['stable', 'classic']) for (const vision of ['toma', 'full']) for (const step of [0, 1, 2, 3, 4]) {
      const s = await g((game, [hour, renderer, vision, step]) => {
        game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
        game.pipeline.setRenderer(renderer);
        game.vision.set(vision);
        game.pipeline.setDensity(step);
        game.gotchii.setCare({ fatigue: 0 });
        for (let i = 0; i < 1800 && !(tv.it.game.phase === 'fly' && tv.it.game.ball.u > 0.3 && tv.it.game.ball.u < 0.6); i++) {
          if (tv.it.game.phase === 'title') game.controls.action();
          game.time.advance(1 / 60);
        }
        game.controls.action(); // still there
        game.time.advance(1 / 12);
        const { w, h, data } = game.debug.pixels();
        const screen = game.room.group.getObjectByName('tv-screen').children[0];
        const V = game.camera.position.constructor;
        const [W, H] = [20, 15];
        const { width, height } = screen.geometry.parameters;
        /** The mean brightness of some texels of the TV; or that of its brightest pixel: at 9 px on a phone the ball is one or two pixels. */
        const of = (x0, y0, wide, high, most = false) => {
          let [sum, n, top] = [0, 0, 0];
          for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
            const p = new V(((x0 + (wide * (i + 0.5)) / 6) / W - 0.5) * width, (0.5 - (y0 + (high * (j + 0.5)) / 6) / H) * height, 0);
            const q = game.debug.screenOf(screen.localToWorld(p).toArray());
            const k = 4 * (Math.floor((1 - q.y / innerHeight) * h) * w + Math.floor((q.x / innerWidth) * w));
            const light = 0.3 * data[k] + 0.59 * data[k + 1] + 0.11 * data[k + 2];
            top = Math.max(top, light);
            sum += light;
            n++;
          }
          return most ? top : sum / n;
        };
        const [bx, by] = tv.it.game.ball.at.map(Math.round);
        const sky = (of(bx < 10 ? 13 : 3, 5, 3, 2) + of(8, 10, 4, 2)) / 2;
        return { ball: of(bx, by, 2, 2, true) - sky, hand: of(1, 10.5, 2.5, 2) - sky, him: of(15.5, 9.5, 3.5, 2.5) - sky, phase: tv.it.game.phase };
      }, [hour, renderer, vision, step]);
      assert.equal(s.phase, 'fly', JSON.stringify(s));
      for (const what of ['ball', 'hand', 'him']) {
        const key = `${time} ${what}`;
        if (!(least[key]?.[0] <= s[what])) least[key] = [Math.round(s[what]), renderer, vision, step];
      }
      if (time === 'night' ? step === 1 || step === 4 : step === 1 && renderer === 'stable') await h.shot(`telly-${time}-${renderer}-${vision}-px${step + 1}${tag}`);
    }
    for (const [what, [d]] of Object.entries(least)) assert(d > (what.endsWith('ball') ? 60 : 25), `${what}: ${JSON.stringify(least)}`);
    passed(say('the ball and the players stand out from the sky at every pixel size'), least);

    // --- The hand on the screen has the player's skin colour ---
    s = await g((game) => {
      const picture = game.room.group.getObjectByName('tv-screen').children[0].material.emissiveMap.image;
      const has = (hex) => {
        const { data } = picture.getContext('2d').getImageData(0, 0, picture.width, picture.height);
        const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
        for (let i = 0; i < data.length; i += 4) if (want.every((v, k) => Math.abs(v - data[i + k]) < 3)) return true;
        return false;
      };
      const was = game.skin.tone;
      const out = ['beige', 'ebony'].map((tone) => (game.skin.set(tone), game.time.advance(0.3), has(game.skin.shades.light)));
      game.skin.set('beige');
      const before = game.skin.shades.light;
      game.skin.set('ebony');
      game.time.advance(0.3);
      out.push(has(before));
      game.skin.set(was);
      return out;
    });
    assert.deepEqual(s, [true, true, false]);
    passed(say('the hand on the screen has the colour of the setting'));

    // --- Elsewhere: it stays on and flickers, the game is over; his win makes him bob ---
    s = await g(async (game) => {
      game.pipeline.setDensity(1);
      game.pipeline.setRenderer('stable');
      const cut = game.scenes.goTo('bed', { fade: 0 });
      game.time.advance(1);
      await cut;
      return [tv.it.on, tv.it.game.phase, tv.it.light.intensity > 0, game.interactables.get('telly') ?? null, game.debug.errors];
    });
    assert.deepEqual(s, [true, 'title', true, null, []]);
    passed(say('seen from the bed it is still on, and the game is over'));
  } finally {
    await h.close();
  }
}
console.log('check-telly ok');
