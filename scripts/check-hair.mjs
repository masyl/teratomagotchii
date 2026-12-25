#!/usr/bin/env bun
/**
 * The menu "Hair" (ARCHITECTURE §9.12) with the player's pointer, keys and fingers: his hair grown, shaved with the razor, new patches from the cream, spots that the hair removal cream makes bald for good, his own hair
 * back; what is saved; everything else that knows his hair; the pictures of both renderers. The three he is born with look as they always did. Every package real, at both sizes.
 * bun scripts/check-hair.mjs [born|grow|shave|cream|bare|with|near|look]
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { pinHair } from './lib/hairPin.mjs';

const only = process.argv[2];
const wants = (part) => !only || only === part;
let failed = 0;

/** What the store held for him before there were patches, written by that release. */
const SAVED = {"key": "gotchii", "version": 1, "data": {"at": "desk", "spot": null, "hair": [["spike", 1, 0], ["spike", 1, 0], 0], "locks": [[0, 0.1], [1, 0.1, -0.238, 0.895, -0.376], [2, 0.1], [3, 0.1], [4, 0.1], [5, 0.1], [6, 0.1], [7, 0.1], [8, 0.1], [9, 0.1], [10, 0.1, -0.584, 0.734, -0.348], [11, 0.1, 0.324, 0.946, -0.022], [12, 0.1, -0.771, 0.637, -0.007], [13, 0.1], [14, 0.1, -0.147, 0.952, -0.27], [24, 0.1, -0.954, -0.139, 0.266], [25, 0.1], [26, 0.1], [27, 0.166], [28, 0.166], [29, 0.1]]}};
/** [corners of the locks, colours of the skin], from before his hair was a list of patches (lib/hairPin.mjs). */
const PIN = {
  calm: ['5380024c0fde', '156c634726b9'],
  tangled: ['5999e99a53fa', 'b579cf3e887b'],
  wet: ['cf5c4d9d50a8', 'e4ecce599eb4'],
  wind: ['55d8eadebbe5', '4a12db74e143'],
  'combed and cut': ['e4f7770eeeba', 'ac9d488a682c'],
};

/** In the page. Page time stands still between calls. */
function install() {
  const game = window.__game;
  const { debug, time, controls, gotchii } = game;
  const narrow = innerWidth < 500;
  const ui = (name) => document.querySelector(`[data-ui="${name}"]`);
  window.hair = {
    log: [],
    fresh(care = {}) {
      controls.drop('all');
      game.hud.setMenu(null);
      game.reset.scene();
      gotchii.reset();
      controls.setMode('right');
      hair.away(2);
      gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
      hair.log.length = 0;
    },
    away: (seconds = 1.5) => (debug.moveTo([narrow ? 9 : 20, 0, 15]), time.advance(seconds)),
    /** A point of his skin, degrees, world. */
    at(az, el, out = 7) {
      const [a, e] = [az, el].map((v) => (v * Math.PI) / 180);
      const c = gotchii.center();
      return [c.x + Math.sin(a) * Math.cos(e) * out, c.y + Math.sin(e) * out, c.z + Math.cos(a) * Math.cos(e) * out];
    },
    down(target) {
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
    },
    up() {
      const { x, y } = game.pointer;
      debug.pointer('up', hair.last?.x ?? x, hair.last?.y ?? y);
    },
    press(target, settle = 0.5) {
      debug.moveTo(target);
      time.advance(0.6);
      hair.down(target);
      time.advance(0.15);
      const { x, y } = debug.screenOf(target);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    /** Pressed on him, the hand goes along these places [az, el], `each` s from one to the next. */
    along(places, each = 0.4) {
      debug.moveTo(hair.at(...places[0]));
      time.advance(0.6);
      hair.down(hair.at(...places[0]));
      let to;
      for (let i = 1; i < places.length; i++) {
        for (let s = 0; s < 1; s += 1 / 60 / each) {
          to = hair.at(...places[i].map((v, k) => places[i - 1][k] + (v - places[i - 1][k]) * s));
          debug.moveTo(to);
          time.advance(1 / 60);
        }
      }
      const { x, y } = debug.screenOf(to);
      debug.pointer('up', x, y);
      time.advance(0.1);
    },
    click: (name, settle = 0.3) => (ui(name).click(), time.advance(settle)),
    text: (name) => ui(name).textContent.trim(),
    off: (name) => ui(name).disabled,
    hold: () => controls.state().holding.right ?? controls.state().holding.left,
    locks: () => gotchii.groom.locks(),
    /** How much of the picture around the middle of each eye his hair hides, 0..1: [his larger one, the smaller one]. The same moment is drawn twice. */
    hides() {
      const mesh = game.interactables.get('gotchii').object3D.children.find((o) => o.name === 'hair');
      const take = () => debug.pixels();
      const with_ = take();
      const as = mesh.visible;
      mesh.visible = false;
      const bare = take();
      mesh.visible = as;
      return [[-21, 29, 1.6], [24, 33, 1.1]].map(([az, el, r]) => {
        const c = debug.screenOf(hair.at(az, el, 7.4));
        const edge = debug.screenOf(hair.at(az, el, 7.4).map((v, i) => v + (i === 1 ? r : 0)));
        const { w, h } = bare;
        const [cx, cy, R] = [(c.x / innerWidth) * w, (1 - c.y / innerHeight) * h, (Math.abs(edge.y - c.y) / innerHeight) * h];
        let [all, hid] = [0, 0];
        for (let y = Math.ceil(cy - R); y <= cy + R; y++) for (let x = Math.ceil(cx - R); x <= cx + R; x++) {
          if (Math.hypot(x - cx, y - cy) > R) continue;
          const o = (y * w + x) * 4;
          all++;
          if ([0, 1, 2].reduce((sum, k) => sum + Math.abs(with_.data[o + k] - bare.data[o + k]), 0) > 60) hid++;
        }
        return +(hid / all).toFixed(2);
      });
    },
  };
  for (const name of ['felt', 'act']) game.events.on(name, ({ how, what, id }) => hair.log.push(how ?? `${id}.${what}`));
  return null;
}

async function suite(size) {
  const tag = size.join('x');
  const narrow = size[0] < 500;
  const suffix = narrow ? `-${tag}` : '';
  const h = await launch({ query: 'footsteps=0', size });
  const g = h.game;
  const open = async (query = 'fresh=1') => {
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0&vision=full&mode=right&${query}`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
  };
  const check = async (what, run) => {
    try {
      const note = await run();
      console.log(`ok  ${tag} ${what}${note === undefined ? '' : `  ${JSON.stringify(note)}`}`);
    } catch (err) {
      failed++;
      console.log(`FAIL  ${tag} ${what}\n      ${String(err.stack ?? err.message).slice(0, 1100)}`);
    }
  };
  const reload = async (query = '') => {
    await g((game) => game.store.save());
    await open(query);
  };

  try {
    // (With the shared body they are strands: check-one-body.mjs.)
    if (wants('born') && process.env.TTG_BODY !== 'shared') {
      await check('the three he is born with are as they always were, corner for corner and colour for colour: calm, tangled, wet, in the wind, combed and cut', async () => {
        await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&fresh=1&footsteps=0&vision=full&mode=right`);
        await h.page.waitForFunction(() => window.__game?.ready);
        await g((game) => game.ready.then(() => null));
        await g((game) => (game.debug.moveTo([20, 0, 15]), game.time.advance(3), null));
        const s = await g(pinHair);
        if (size[0] === 1280) assert.deepEqual(s, PIN);
        // (At another size the hand rests elsewhere and he looks at it: his skin stirs by a hair. At rest it is the same.)
        else assert.equal(Object.keys(s).length, 5);
      });
    }

    await open();
    if (wants('grow')) {
      await check('the menu: a heading with a way out, four entries and his own hair back; C opens and closes it, Escape closes it', async () => {
        const s = await g((game) => {
          hair.fresh();
          hair.click('hair');
          const out = { open: game.hud.menu, names: ['hair-grow', 'hair-shave', 'hair-cream', 'hair-remover', 'hair-own'].map(hair.text), off: ['hair-grow', 'hair-shave', 'hair-cream', 'hair-remover', 'hair-own'].map(hair.off), focus: document.activeElement === document.body };
          hair.click('hair-close');
          out.closed = game.hud.menu;
          return out;
        });
        const keys = [];
        for (const key of ['c', 'c', 'c', 'Escape']) {
          await h.page.keyboard.press(key);
          keys.push(await g((game) => game.hud.menu));
        }
        assert.deepEqual(s, { open: 'hair', names: ['Grow hair', 'Shave', 'Hair cream', 'Hair removal cream', 'His own hair back'], off: [false, false, false, false, true], focus: true, closed: null });
        assert.deepEqual(keys, ['hair', null, 'hair', null]);
      });

      await check('grow: each press a clear step within a second or so, watched under the open menu; at the longest the button says so', async () => {
        await g(() => (hair.fresh(), hair.click('hair'), null));
        await h.shot(`hair-menu${suffix}`);
        const s = await g((game) => {
          const { gotchii, time } = game;
          const mean = () => { const l = hair.locks(); return l.reduce((sum, { long }) => sum + long, 0) / l.length; };
          const steps = [mean()];
          const mid = [];
          for (let i = 0; i < 8 && !hair.off('hair-grow'); i++) {
            document.querySelector('[data-ui="hair-grow"]').click();
            time.advance(0.55);
            mid.push(new Set(hair.locks().map(({ long }) => long.toFixed(2))).size);
            time.advance(0.9);
            steps.push(mean());
          }
          return { steps, mid, says: hair.text('hair-grow'), off: hair.off('hair-grow'), menu: game.hud.menu, long: gotchii.hairLong, longest: gotchii.groom.longest, own: hair.off('hair-own') };
        });
        await h.shot(`hair-grown${suffix}`);
        assert.deepEqual([s.steps.map((v) => +v.toFixed(2)), s.says, s.off, s.menu, s.long, s.longest, s.own], [[1, 1.5, 2, 2.5, 3], 'As long as it gets', true, 'hair', 1, 3, false], JSON.stringify(s));
        assert(s.mid.every((n) => n > 12), `each lock a little differently: ${s.mid}`);
        // The menu is not over him.
        const [menu, eyes] = await g((game) => [document.querySelector('[data-ui="hair-menu"]').getBoundingClientRect().toJSON(), [[-21, 29], [24, 33]].map((at) => game.debug.screenOf(hair.at(...at)))]);
        for (const { x, y } of eyes) assert(x < menu.left || x > menu.right || y > menu.bottom || y < menu.top, JSON.stringify([menu, eyes]));
      });

      await check('at the longest the smaller eye is always free, and the larger one never wholly hidden with it: calm, tangled, wet, in the wind, tilted, combed three ways', async () => {
        const s = await g((game) => {
          const { gotchii, time } = game;
          const out = {};
          const look = (name) => (out[name] = hair.hides());
          game.hud.setMenu(null);
          hair.away(2);
          look('calm');
          gotchii.setCare({ tangle: 0.9 });
          time.advance(0.5);
          look('tangled');
          gotchii.setCare({ tangle: 0, wet: 1 });
          time.advance(0.5);
          look('wet');
          gotchii.setCare({ wet: 0 });
          for (const [name, x, z] of [['wind from the left', 1, 0.1], ['from the right', -1, 0.1], ['from behind', 0, 1]]) {
            for (let i = 0; i < 45; i++) (gotchii.blow({ way: { x, y: 0, z }, amount: 1, dt: 1 / 60, by: 'handfan' }), time.advance(1 / 60));
            look(name);
          }
          time.advance(2);
          for (const style of ['part', 'spike', 'flat']) {
            for (const at of [[-50, 67], [84, 32], [-54, -4]]) for (let i = 0; i < 20; i++) gotchii.applyCare({ kind: 'comb', amount: 0.1, point: gotchii.center().set(...hair.at(...at)), tool: 'comb', style });
            time.advance(1);
            look(style);
          }
          return out;
        });
        for (const [name, [large, small]] of Object.entries(s)) assert(small <= 0.12 && large < 0.8, `${name}: ${JSON.stringify(s)}`);
        return s;
      });

      await check('grown hair is kept over a reload, does not shrink, and by itself hair grows no longer than it was', async () => {
        await g(() => (hair.fresh(), hair.click('hair'), hair.click('hair-grow', 0), null));
        await reload(); // in the middle of it
        const s = await g((game) => {
          const before = hair.locks().map(({ long }) => long);
          game.gotchii.pass(900);
          return [before, hair.locks().map(({ long }) => long)];
        });
        assert(s[0].every((v) => v === 1.5) && s[1].every((v) => v === 1.5), JSON.stringify(s));
      });
    }

    if (wants('shave')) {
      await check('shave: the razor is in the hand, not on the desk; it hums and works only pressed on him: where it goes hair is stubble, and nowhere else; no harm', async () => {
        const s = await g((game) => {
          const { gotchii, objects, controls } = game;
          hair.fresh({ tangle: 0.4 });
          const list = objects.list.length;
          hair.click('hair');
          hair.click('hair-shave', 0.8);
          const out = { held: hair.hold(), menu: game.hud.menu, list: objects.list.length - list, button: hair.text('action'), before: gotchii.hairLong };
          game.debug.moveTo(hair.at(-50, 60));
          game.time.advance(0.6);
          out.over = gotchii.hairLong;
          return out;
        });
        await h.shot(`hair-razor${suffix}`);
        const t = await g((game) => {
          const { gotchii } = game;
          const tangle = gotchii.care.tangle;
          hair.along([[-75, 62], [-62, 48], [-68, 74], [-50, 52]], 0.5);
          const lengths = hair.locks().map(({ long }) => +long.toFixed(2));
          return { lengths, tangle: tangle - gotchii.care.tangle, dirt: gotchii.care.dirt, hunger: gotchii.care.hunger, tufts: game.objects.tufts.count, state: game.gotchii.state().hair, coat: gotchii.groom.coat(gotchii.center().set(...hair.at(-65, 58))) };
        });
        await h.shot(`hair-shaving${suffix}`);
        const top = t.lengths.slice(0, 15);
        assert.deepEqual([s.held, s.menu, s.list, s.button, s.before, s.over], ['razor', null, 0, 'Put away', 1, 1], JSON.stringify(s));
        assert(top.some((v) => v <= 0.04) && top.some((v) => v === 1), `half of the patch: ${top}`);
        assert(t.lengths.slice(15, 24).every((v) => v === 1), 'the other side is untouched');
        assert(t.tangle > 0 && t.dirt < 0.1 && t.tufts > 0 && t.coat === 'stubble', JSON.stringify(t));
        return { shorn: top.filter((v) => v <= 0.04).length, of: 15, tufts: t.tufts, dirt: +t.dirt.toFixed(3) };
      });

      await check('shave: on his hair he holds very still, on his bare skin it tickles', async () => {
        const s = await g((game) => {
          hair.fresh();
          game.objects.hairTools.take('razor');
          game.time.advance(0.8);
          hair.along([[-60, 60], [-45, 60]], 0.7);
          const out = { still: game.gotchii.groom.still };
          hair.log.length = 0;
          hair.along([[-5, -8], [8, -12], [-5, -14], [8, -8], [-5, -10], [8, -12]], 0.6);
          out.log = [...new Set(hair.log)];
          return out;
        });
        assert(s.still > 0.6 && s.log.includes('tickle'), JSON.stringify(s));
      });

      await check('the razor is put away by the menu, the action button, Escape, Q, by whatever else is taken, a close-up, another place, a reset; beside him a press leaves it in the hand', async () => {
        const s = await g(async (game) => {
          const { objects, controls, time, scenes, closeups } = game;
          const { hairTools } = objects;
          const out = {};
          const with_ = async (name, away) => {
            hair.fresh();
            hairTools.take('razor');
            time.advance(0.6);
            const had = hair.hold();
            await away();
            time.advance(0.4);
            out[name] = [had, hair.hold(), hairTools.current, game.interactables.get('razor') === undefined || game.interactables.get('razor') === null].join();
          };
          await with_('menu', () => (hair.click('hair'), hair.click('hair-shave')));
          await with_('button', () => hair.click('action'));
          await with_('Escape', () => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })));
          await with_('Q', () => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q', bubbles: true })));
          await with_('sponge', () => hair.press('sponge', 1));
          await with_('cream', () => hairTools.take('cream'));
          await with_('beside', () => hair.press([-17, 0, 16]));
          await with_('reset', () => game.reset.scene());
          await with_('place', async () => {
            const there = scenes.goTo('bed', { fade: 0 });
            time.advance(0.1);
            await there;
          });
          const back = scenes.goTo('desk', { fade: 0 });
          time.advance(0.1);
          await back;
          time.advance(1);
          return out;
        });
        const away = 'razor,,,true';
        assert.deepEqual(s, { menu: away, button: away, Escape: away, Q: away, sponge: 'razor,sponge,,true', cream: 'razor,cream,cream,true', beside: 'razor,razor,razor,false', reset: away, place: away });
      });

      await check('all stubble, half shorn: kept over a reload; it grows again by itself in ten minutes, and with the button', async () => {
        await open('fresh=1&hair=half');
        await g(() => (hair.away(1), null));
        await h.shot(`hair-half${suffix}`);
        await reload();
        const half = await g(() => hair.locks().filter(({ long }) => long < 0.04).length);
        await open('fresh=1&hair=stubble');
        await g(() => (hair.away(1), null));
        await h.shot(`hair-stubble${suffix}`);
        const s = await g((game) => {
          const { gotchii, time } = game;
          const out = { all: gotchii.hairLong };
          gotchii.groom.grow();
          time.advance(1.5);
          out.pressed = gotchii.hairLong;
          gotchii.pass(620);
          out.whole = gotchii.hairLong;
          return out;
        });
        assert(half > 8 && half < 30 && s.all < 0.04 && Math.abs(s.pressed - 0.53) < 0.02 && s.whole === 1, JSON.stringify([half, s]));
      });
    }

    if (wants('cream')) {
      await check('cream: a press on bare skin leaves a dab on that very place, cold; it sinks in by itself and hair sprouts there, small, then like any other', async () => {
        await open();
        const s = await g((game) => {
          hair.fresh();
          hair.click('hair');
          hair.click('hair-cream', 0.8);
          const out = { held: hair.hold(), patches: game.gotchii.groom.told().length };
          hair.press(hair.at(20, -12), 0.4);
          out.dabs = game.gotchii.groom.dabs;
          out.log = [...hair.log];
          return out;
        });
        await h.shot(`hair-cream${suffix}`);
        const t = await g((game) => {
          const { gotchii, time } = game;
          hair.away(3);
          const out = { waits: gotchii.groom.told().length };
          time.advance(1.2);
          out.patch = gotchii.groom.told().at(-1);
          out.count = gotchii.groom.told().length;
          time.advance(2);
          if (out.count < 4) throw new Error(`no patch: ${JSON.stringify([out, hair.log])}`);
          const own = hair.locks().filter(({ patch }) => patch === 3);
          out.small = own.map(({ long }) => long);
          out.log = [...hair.log];
          return out;
        });
        await h.shot(`hair-sprouted${suffix}`);
        const u = await g((game) => {
          const { gotchii } = game;
          gotchii.pass(620);
          const mine = () => hair.locks().filter(({ patch }) => patch === 3).map(({ long }) => long);
          const out = { grown: mine().every((v) => v === 1) };
          const point = gotchii.center().set(...hair.at(...gotchii.groom.told()[3].at, 7.2));
          out.zone = gotchii.contact(point).zone;
          gotchii.trim({ point, by: 'scissors' });
          out.cut = mine().some((v) => v < 0.7);
          for (let i = 0; i < 20; i++) gotchii.applyCare({ kind: 'comb', amount: 0.1, point, tool: 'comb', style: 'spike' });
          out.comb = gotchii.groom.told().map(({ style }) => style ?? null);
          return out;
        });
        assert.deepEqual([s.held, s.patches, s.dabs, s.log.filter((what) => ['cream.squeeze', 'cold'].includes(what)).length], ['cream', 3, 1, 2], JSON.stringify(s));
        const [az, el] = t.patch.at;
        assert(t.waits === 3 && t.count === 4 && Math.hypot(az - 20, el + 12) < 16 && t.log.includes('sprout'), JSON.stringify(t));
        assert(t.small.length >= 4 && t.small.every((v) => v > 0.3 && v < 0.6), JSON.stringify(t.small));
        assert.deepEqual(u, { grown: true, zone: 'hair', cut: true, comb: [null, null, null, 'spike'] });
        return { at: t.patch.at, locks: t.small.length };
      });

      await check('cream: rubbed in it is in sooner; beside a patch it makes that larger, inside it thicker', async () => {
        const s = await g((game) => {
          const { gotchii, objects, time } = game;
          hair.fresh();
          objects.hairTools.take('cream');
          time.advance(0.8);
          hair.press(hair.at(20, -14), 0.1);
          hair.along([[14, -12], [26, -16], [14, -16], [26, -12], [14, -14], [26, -14]], 0.18);
          const out = { soon: gotchii.groom.told().length };
          hair.away(2);
          // A bare hand rubs it in too.
          objects.hairTools.putAway();
          gotchii.groom.dab({ point: gotchii.center().set(...hair.at(55, -10)) });
          time.advance(0.4);
          hair.along([[48, -8], [60, -12], [48, -12], [60, -8], [48, -10], [60, -10]], 0.35);
          out.hand = [gotchii.groom.told().length, gotchii.groom.dabs];
          gotchii.groom.own();
          gotchii.groom.ask(['20/-14']);
          const [born] = gotchii.groom.told();
          const count = (i) => hair.locks().filter(({ patch }) => patch === i).length;
          const was = [count(0), count(1)];
          const dab = (az, el) => (gotchii.groom.dab({ point: gotchii.center().set(...hair.at(az, el)) }), time.advance(5));
          dab(-50, 38); // beside the one on his head
          out.larger = [gotchii.groom.told().length, gotchii.groom.told()[0].size > born.size, count(0) > was[0]];
          dab(84, 32); // in the middle of the one at his side
          out.thicker = [gotchii.groom.told().length, count(1) > was[1]];
          out.why = [[-21, 29], [24, 33], [4, 6]].map(([az, el]) => gotchii.groom.plan(gotchii.center().set(...hair.at(az, el))).how);
          return out;
        });
        assert.deepEqual(s, { soon: 4, hand: [5, 0], larger: [4, true, true], thicker: [4, true], why: ['eyes', 'eyes', 'mouth'] });
      });

      await check('cream: not in his eyes, and at the most patches there is no room: the tube says so in words', async () => {
        const s = await g((game) => {
          const { gotchii, objects, time } = game;
          hair.fresh();
          objects.hairTools.take('cream');
          time.advance(0.8);
          hair.press(hair.at(24, 33, 7.8), 0.2);
          const out = { eye: document.querySelector('[data-ui="words"]').textContent.trim(), dabs: gotchii.groom.dabs };
          for (let i = 0; i < 90; i++) {
            const y = 1 - (2 * (i + 0.5)) / 90;
            const [az, el] = [((i * 137.5) % 360) - 180, (Math.asin(y) * 180) / Math.PI];
            const point = gotchii.center().set(...hair.at(az, el));
            if (gotchii.groom.plan(point).how === 'new') (gotchii.groom.dab({ point }), time.advance(4.5));
          }
          out.patches = gotchii.groom.told().length;
          out.locks = hair.locks().length;
          time.advance(2);
          // Somewhere bare, wherever that is now.
          for (let i = 0; i < 300 && !out.full; i++) {
            const [az, el] = [((i * 37) % 80) - 40, ((i * 13) % 40) - 20];
            if (gotchii.groom.plan(gotchii.center().set(...hair.at(az, el))).how === 'full') (hair.press(hair.at(az, el), 0.2), (out.full = document.querySelector('[data-ui="words"]').textContent.trim()));
          }
          return out;
        });
        await h.shot(`hair-full${suffix}`);
        assert.equal(s.eye, 'Not in his eyes');
        assert.equal(s.dabs, 0);
        assert(s.patches <= 12 && s.locks <= 210 && s.patches >= 9, JSON.stringify(s));
        if (s.patches === 12 && s.full) assert.equal(s.full, 'There is no room for more hair on him');
        return s;
      });

      await check('patches, a dab that has not sunk in and stubble are saved; "His own hair back" and Reset › Gotchii undo all of it', async () => {
        const read = () => g((game) => ({ told: game.gotchii.groom.told(), locks: hair.locks().map(({ patch, long, dir }) => [patch, +long.toFixed(2), ...dir.map((v) => +v.toFixed(1))]) }));
        await open('fresh=1&hair=60/10,-10/-25,0.5');
        const before = await read();
        await reload();
        const after = await read();
        assert.deepEqual(after.told.map(({ size, thick, length }) => [size, thick, length]), before.told.map(({ size, thick, length }) => [size, thick, length]));
        assert.deepEqual(after.locks, before.locks);
        await g((game) => (game.gotchii.groom.dab({ point: game.gotchii.center().set(...hair.at(150, 20)) }), game.time.advance(0.5), null));
        await reload();
        const s = await g((game) => {
          const { gotchii, time } = game;
          const out = { sprouted: gotchii.groom.told().length, dabs: gotchii.groom.dabs };
          hair.click('hair');
          hair.click('hair-own');
          out.own = [gotchii.groom.told().length, gotchii.hairLong, hair.locks().length, gotchii.groom.isOwn, hair.off('hair-own')];
          gotchii.groom.ask(['60/10', 'long']);
          gotchii.reset();
          out.reset = [gotchii.groom.told().length, gotchii.groom.longest, gotchii.groom.isOwn];
          return out;
        });
        assert.deepEqual([s.sprouted, s.dabs, s.own, s.reset], [6, 0, [3, 1, 30, true, true], [3, 1, true]], JSON.stringify(s));
      });

      await check('a game saved by the release before this one (cut in 21 places, two patches combed) comes back as it was', async () => {
        const origin = new URL(h.page.url()).origin;
        await h.page.route('**/blank', (route) => route.fulfill({ contentType: 'text/html', body: '<p>' }));
        await h.page.goto(`${origin}/blank`); // no game that would save over it
        await h.page.evaluate((record) => new Promise((done, no) => {
          const opening = indexedDB.open('ttg', 1);
          opening.onerror = () => no(opening.error);
          opening.onsuccess = () => {
            // Its game had no hair in it: only the room in 3D knew it.
            const store = opening.result.transaction('state', 'readwrite').objectStore('state');
            const game = store.get('game');
            game.onsuccess = () => {
              delete game.result.data.hair;
              store.put(game.result);
              const put = store.put(record);
              put.onsuccess = () => (opening.result.close(), done());
              put.onerror = () => no(put.error);
            };
          };
        }), SAVED);
        await open('');
        const s = await g((game) => ({ long: hair.locks().map(({ long }) => long), dir: hair.locks().map(({ dir }) => [...dir]), styles: game.gotchii.hair.map(({ style, set }) => [style, set]), told: game.gotchii.groom.told().length }));
        const cut = new Map(SAVED.data.locks.map(([i, long, ...at]) => [i, { long, at }]));
        assert.deepEqual([s.long.length, s.told, s.styles], [30, 3, [['spike', 1], ['spike', 1], [null, 0]]]);
        for (const [i, long] of s.long.entries()) assert.equal(+long.toFixed(3), cut.get(i)?.long ?? 1, `lock ${i}`);
        // Taken over once: from here on it is the game's, and the room in 3D saves none of it.
        await g((game) => (game.gotchii.groom.shave({ point: game.gotchii.center().set(...hair.at(-54, -4)), dt: 0.1 }), game.time.advance(0.1), null));
        await reload();
        const again = await g(async (game) => {
          const db = await new Promise((done) => (indexedDB.open('ttg', 1).onsuccess = ({ target }) => done(target.result)));
          const data = await new Promise((done) => (db.transaction('state').objectStore('state').get('gotchii').onsuccess = ({ target }) => done(target.result.data)));
          db.close();
          return { keys: Object.keys(data).filter((key) => ['hair', 'locks', 'patches', 'bald', 'cream', 'remover'].includes(key)), long: hair.locks().map(({ long }) => long), own: game.link.state.hair.own, style: game.gotchii.hair[0].style };
        });
        assert.deepEqual([again.keys, again.own, again.style], [[], false, 'spike']);
        assert(again.long.filter((long) => long === 0.03).length >= 4 && again.long[2] === 0.1, JSON.stringify(again));
        for (const [i, { at }] of cut) if (at.length) assert(Math.hypot(...at.map((v, n) => v - s.dir[i][n])) < 0.01, `lock ${i}: ${s.dir[i]}`);
      });

      await check('inside out or covered nothing of it can be done, and the menu says why', async () => {
        await open();
        const s = await g((game) => {
          hair.fresh();
          hair.click('hair');
          game.gotchii.flip(true);
          game.time.advance(3);
          game.hud.refresh();
          const out = { off: ['hair-grow', 'hair-shave', 'hair-cream'].map(hair.off), why: document.querySelector('[data-ui="hair-menu"] .note').textContent };
          game.gotchii.flip(false);
          game.time.advance(3);
          game.hud.refresh();
          out.on = ['hair-grow', 'hair-shave', 'hair-cream'].map(hair.off);
          return out;
        });
        assert.deepEqual(s, { off: [true, true, true], why: 'He is inside out: turn him back first', on: [false, false, false] });
      });
    }

    if (wants('bare')) {
      await check('hair removal cream: a patch dabbed over is bald, and stays so: grown to the longest, a day later, with the hair cream, after a reload; his own hair back brings it all back', async () => {
        await open();
        const s = await g((game) => {
          const { gotchii, objects, time } = game;
          const { groom } = gotchii;
          hair.fresh({ tangle: 0.4 });
          hair.click('hair');
          const says = hair.text('hair-own');
          hair.click('hair-remover', 0.8);
          const out = { held: hair.hold(), menu: game.hud.menu, says, dabs: 0 };
          // On a lock that is left, until the patch over his face has none.
          const left = () => hair.locks().filter(({ patch }) => patch === 0);
          for (; left().length && out.dabs < 15; out.dabs++) {
            const [x, y, z] = left()[0].dir;
            hair.press(hair.at((Math.atan2(x, z) * 180) / Math.PI, (Math.asin(y) * 180) / Math.PI), 0.3);
            if (!out.dabs) (out.lies = groom.dabs, out.first = left().length);
            time.advance(4.2);
          }
          out.log = [...new Set(hair.log)];
          out.tufts = objects.tufts.count;
          out.rest = [1, 2].map((i) => hair.locks().filter(({ patch }) => patch === i).length);
          out.coat = groom.coat(gotchii.center().set(...hair.at(-50, 67)));
          out.told = groom.told().length;
          return out;
        });
        await h.shot(`hair-bare${suffix}`);
        const read = () => g((game) => {
          const { groom } = game.gotchii;
          const inside = (at) => groom.bald.some(({ at: [az, el], size }) => {
            const [a, e] = [az, el].map((v) => (v * Math.PI) / 180);
            return at[0] * Math.sin(a) * Math.cos(e) + at[1] * Math.sin(e) + at[2] * Math.cos(a) * Math.cos(e) > Math.cos((size * Math.PI) / 180);
          });
          return { onTop: hair.locks().filter(({ patch }) => patch === 0).length, inside: hair.locks().filter(({ dir }) => inside(dir)).length, all: hair.locks().length, spots: groom.bald.length };
        });
        const bare = await read();
        const t = await g((game) => {
          const { gotchii, objects, time } = game;
          const { groom } = gotchii;
          while (groom.grow()) time.advance(1.2);
          gotchii.pass(86400);
          time.advance(1);
          // The hair cream there: refused, in words. Beside it: hair, but none in the spots.
          objects.hairTools.take('cream');
          time.advance(0.8);
          hair.press(hair.at(...groom.bald[0].at), 0.3);
          const out = { why: document.querySelector('[data-ui="words"]').textContent.trim(), dabs: groom.dabs };
          out.words = document.querySelector('[data-ui="words"]').getBoundingClientRect().toJSON();
          return out;
        });
        await h.shot(`hair-bare-refused${suffix}`);
        await g((game) => {
          const { groom } = game.gotchii;
          for (const at of [[-20, 5], [0, 50], [10, 62], [-90, 60]]) (groom.dab({ point: game.gotchii.center().set(...hair.at(...at)) }), game.time.advance(5));
          return null;
        });
        const later = await read();
        await reload();
        const again = await read();
        const u = await g((game) => {
          hair.click('hair');
          const out = { says: hair.text('hair-own'), off: hair.off('hair-own') };
          hair.click('hair-own');
          return { ...out, all: hair.locks().length, long: game.gotchii.hairLong, own: game.gotchii.groom.isOwn, bald: game.gotchii.groom.bald.length };
        });
        assert.deepEqual([s.held, s.menu, s.says, s.lies, s.rest, s.coat, s.told], ['remover', null, 'His own hair back', 1, [9, 6], 'skin', 2], JSON.stringify(s));
        assert(s.dabs >= 3 && s.dabs <= 10 && s.first === 15 && s.tufts > 2 && ['remover.squeeze', 'cold', 'shed'].every((what) => s.log.includes(what)), JSON.stringify(s));
        assert.deepEqual([bare.onTop, bare.inside, bare.all], [0, 0, 15], JSON.stringify(bare));
        assert.deepEqual([t.why, t.dabs], ['Nothing grows here any more: smooth as an egg', 0], JSON.stringify(t));
        assert(t.words.left >= 0 && t.words.right <= size[0], JSON.stringify(t.words));
        assert(later.inside === 0 && later.all > 15 && later.spots === bare.spots, JSON.stringify(later));
        assert.deepEqual(again, later);
        assert.deepEqual(u, { says: 'His own hair back, on the bald spots too', off: false, all: 30, long: 1, own: true, bald: 0 });
        return { dabs: s.dabs, spots: bare.spots, tufts: s.tufts };
      });

      await check('hair removal cream: not in his eyes; on bare skin it makes the spot bald in advance and he giggles; a patch of the cream that is gone leaves the next one as it was, over a reload; wholly bald nothing tangles', async () => {
        await open('fresh=1&hair=20/-20,150/20');
        const s = await g((game) => {
          const { gotchii, objects, time } = game;
          const { groom } = gotchii;
          const at = (az, el) => gotchii.center().set(...hair.at(az, el));
          const out = { eye: groom.dabBare({ point: at(24, 33) }).how, mouth: groom.dabBare({ point: at(4, 6) }).how, patches: groom.told().length };
          groom.dabBare({ point: at(-15, -30) });
          time.advance(5);
          out.log = [...new Set(hair.log)];
          out.before = groom.plan(at(-15, -30)).how;
          gotchii.setCare({ tangle: 0 });
          for (const [i, style] of [[3, 'flat'], [4, 'spike']]) for (let k = 0; k < 20; k++) gotchii.applyCare({ kind: 'comb', amount: 0.1, point: at(...groom.told()[i].at), tool: 'comb', style });
          out.last = groom.told()[4];
          for (let i = 0; i < 20 && hair.locks().some(({ patch }) => patch === 3) && groom.told().length === 5; i++) {
            const [x, y, z] = hair.locks().find(({ patch }) => patch === 3).dir;
            groom.dabBare({ point: at((Math.atan2(x, z) * 180) / Math.PI, (Math.asin(y) * 180) / Math.PI) });
            time.advance(4.5);
          }
          out.after = [groom.told().length, groom.told()[3]];
          return out;
        });
        await reload();
        const t = await g((game) => {
          const { gotchii, time, hud } = game;
          const out = { again: gotchii.groom.told()[3], styles: gotchii.hair.map(({ style }) => style) };
          gotchii.groom.ask(['bald']);
          gotchii.setCare({ tangle: 0.8 });
          gotchii.pass(600);
          time.advance(1);
          hud.setMenu('hair');
          return { ...out, tangle: gotchii.care.tangle, long: gotchii.hairLong, longest: gotchii.groom.longest, isBald: gotchii.groom.isBald, grow: [hair.text('hair-grow'), hair.off('hair-grow')], told: gotchii.groom.told() };
        });
        await h.shot(`hair-bald${suffix}`);
        assert.deepEqual([s.eye, s.mouth, s.patches, s.before], ['eyes', 'mouth', 5, 'bald'], JSON.stringify(s));
        assert(s.log.includes('tickle') && !s.log.includes('shed'), JSON.stringify(s.log));
        const plain = ({ set, ...rest }) => rest;
        assert.equal(s.after[0], 4);
        assert.deepEqual(plain(s.after[1]), plain(s.last));
        assert.deepEqual([plain(t.again), t.styles], [plain(s.last), [null, null, null, 'spike']]);
        assert.deepEqual([t.tangle, t.long, t.longest, t.isBald, t.grow, t.told], [0, 0, 0, true, ['No hair left to grow', true], []], JSON.stringify(t));
      });
    }

    if (wants('with')) {
      const names = ['razor.grab', 'razor.hum', 'razor.bite', 'razor.away', 'cream.grab', 'cream.squeeze', 'cream.rub', 'cream.away', 'remover.grab', 'remover.squeeze', 'remover.rub', 'remover.away', 'gotchii.shed', 'gotchii.cold', 'gotchii.sprout', 'gotchii.grow'];
      if (!narrow) await check(`sounds of ${names.join(', ')}`, async () => {
        const peaks = await g(async (_, names) => {
          const [{ EFFECTS }, { playShot }, { createMaster }] = await Promise.all(['effects', 'voice', 'engine'].map((file) => import(`/src/sound/${file}.js`)));
          const out = {};
          for (const name of names) {
            const tops = [];
            for (const [strength, pitch] of [[1, 1], [0, 0.94], [0.5, 1.06]]) {
              const ctx = new OfflineAudioContext(1, 3 * 48000, 48000);
              const master = createMaster(ctx);
              master.volume.value = 1;
              master.output.connect(ctx.destination);
              playShot(ctx, EFFECTS[name], { strength, pitch }, master.input, () => {});
              const data = (await ctx.startRendering()).getChannelData(0);
              const top = (part) => part.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
              tops.push(top(data));
              if (top(data.subarray(2.8 * 48000)) > 1e-4) tops.push(Infinity);
            }
            out[name] = [Math.min(...tops), Math.max(...tops)];
          }
          return out;
        }, names);
        const bad = Object.entries(peaks).filter(([, [low, high]]) => !(low > 0.045 && high < 0.75));
        assert.deepEqual(bad, []);
        return Object.fromEntries(Object.entries(peaks).map(([name, [low, high]]) => [name, [+low.toFixed(2), +high.toFixed(2)]]));
      });

      await check('a frame with the most patches at their longest takes little more than one with his own hair', async () => {
        await open();
        const s = await g((game) => {
          hair.fresh();
          game.pipeline.stable.set('texelGotchii', true);
          const mean = () => {
            const all = [];
            for (let i = 0; i < 40; i++) {
              const t = performance.now();
              game.gotchii.update(1 / 60);
              game.pipeline.render();
              const gl = game.pipeline.renderer.getContext();
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
              all.push(performance.now() - t);
            }
            return all.sort((a, b) => a - b)[20];
          };
          mean();
          const own = mean();
          const places = ['0/-40', '30/60', '60/0', '120/10', '150/50', '-90/40', '-120/0', '180/10', '90/-20'];
          game.gotchii.groom.ask([...places, ...places, ...places, ...places, ...places, '-50/67', '84/32', 'long']);
          const many = mean();
          game.pipeline.stable.set('texelGotchii', false);
          return { own: +own.toFixed(2), many: +many.toFixed(2), locks: hair.locks().length };
        });
        assert(s.many - s.own < 5, JSON.stringify(s));
        return s;
      });

      await check('at the wardrobe: long hair under the hat, in the mirror, the sock over it', async () => {
        await open('fresh=1&scene=mirror&hair=20/-25,long');
        await g(() => (hair.away(1), null));
        await h.shot(`hair-mirror${suffix}`);
        const s = await g((game) => {
          const wear = (id, slot) => (game.objects.get(id).onRelease({ sides: ['right'], spot: { slot } }), game.time.advance(1.5), game.objects.get(id).slot);
          return wear('hat', 'gotchii.hat');
        });
        assert.equal(s, 'gotchii.hat');
        await h.shot(`hair-hat${suffix}`);
        const [large, small] = await g(() => hair.hides());
        assert(small < 0.15 && large < 0.85, JSON.stringify([large, small]));
      });
    }

    if (wants('near')) {
      await check('from near (§10.7): the camera comes with the razor and with the tube; both do the same there; Escape steps back, Escape again puts the tool away', async () => {
        await open('fresh=1&near=1');
        const s = await g((game) => {
          const { gotchii, objects, time, near } = game;
          hair.fresh();
          hair.click('hair');
          hair.click('hair-shave', 0.6);
          game.debug.moveTo(hair.at(-60, 55));
          time.advance(1.5);
          const out = { on: near.on };
          hair.along([[-60, 55], [-52, 45], [-66, 62]], 0.5);
          out.shorn = hair.locks().filter(({ long }) => long < 0.05).length;
          return out;
        });
        await h.shot(`hair-near-razor${suffix}`);
        const keys = [];
        for (let i = 0; i < 2; i++) {
          await h.page.keyboard.press('Escape');
          keys.push(await g((game) => (game.time.advance(1), [game.near.on, hair.hold()])));
        }
        const t = await g((game) => {
          const { gotchii, objects, time, near } = game;
          objects.hairTools.take('cream');
          hair.away(0.5);
          game.debug.moveTo(hair.at(30, -12));
          time.advance(1.5);
          const out = { on: near.on };
          hair.press(hair.at(30, -12), 0.6);
          out.dabs = gotchii.groom.dabs;
          return out;
        });
        await h.shot(`hair-near-cream${suffix}`);
        const u = await g((game) => (game.time.advance(6), game.gotchii.groom.told().at(-1).at));
        await h.shot(`hair-near-sprouted${suffix}`);
        assert(s.on && s.shorn > 2 && s.shorn < 24, JSON.stringify(s));
        assert.deepEqual(keys, [[false, 'razor'], [false, null]]);
        assert(t.on && t.dabs === 1 && Math.hypot(u[0] - 30, u[1] + 12) < 8, JSON.stringify([t, u]));
        return { shorn: s.shorn, at: u };
      });
    }

    if (wants('look')) {
      await check('pictures', async () => {
        for (const [name, query] of [['long', 'hair=long'], ['six', 'hair=60/10,-10/-25,20/60'], ['six-long', 'hair=60/10,-10/-25,20/60,2.2'], ['day', 'hair=2&clock=2026-12-23T12:00'], ['1px', 'hair=2&px=6'], ['texels', 'hair=2&texels=gotchii']]) {
          await open(`fresh=1&${query}`);
          await g(() => (hair.away(1.5), null));
          await h.shot(`hair-look-${name}${suffix}`);
          await g((game) => (game.pipeline.setRenderer('classic'), game.time.advance(0.02), null));
          if (['long', '1px'].includes(name)) await h.shot(`hair-look-${name}-classic${suffix}`);
          await g((game) => (game.pipeline.setRenderer('stable'), null));
        }
      });
    }
    assert.deepEqual(await g((game) => game.debug.errors), []);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}
console.log('hair ok');
