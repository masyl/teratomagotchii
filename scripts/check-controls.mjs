/**
 * Checks of package controls against the stubs (ARCHITECTURE §7): modes, sources, the grab rules,
 * the touch verbs, held transforms, keys and touch. Shots: shots/controls-*.png.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const h = await launch({ only: ['controls'], query: 'mode=right' });
let count = 0;
async function check(name, fn) {
  await fn();
  count++;
  console.log(`ok  ${name}`);
}
const EMPTY = { left: null, right: null };
const controls = () => h.game((g) => g.state().controls);
/** Everything down and at its place, the pointer on the empty table, one mode, no events yet. */
const fresh = (mode) =>
  h.game((g, mode) => {
    g.controls.drop('all');
    g.controls.setSource('left', null);
    g.controls.setSource('right', null);
    g.controls.setMode(mode);
    g.objects.reset();
    g.gotchii.setCare({});
    g.interactables.get('gotchii').object3D.position.set(0, 7, -2);
    g.debug.moveTo([4, 0, 12]);
    g.time.advance(0.6);
    window.log = [];
    if (!window.listening) for (const name of ['mode', 'grab', 'release', 'refuse', 'touch']) g.events.on(name, (p) => window.log.push({ name, ...p }));
    window.listening = true;
  }, mode);
const log = (name) => h.game((g, name) => window.log.filter((e) => e.name === name).map(({ name: _, ...e }) => e), name);
/** How far a held thing is from where §7.4 puts it, cm, computed here from the grip frames. */
const holdError = (id) =>
  h.game((g, id) => {
    const it = g.interactables.get(id);
    const V = it.object3D.position.constructor;
    const Q = it.object3D.quaternion.constructor;
    const M = it.object3D.matrix.constructor;
    if (it.heldBy.length === 2) {
      const [a, b] = ['left', 'right'].map((s) => g.hands[s].markerWorld('palm_center'));
      return { off: a.clone().add(b).multiplyScalar(0.5).distanceTo(it.object3D.position), width: a.distanceTo(b),
        // How squarely each palm (−Z of its grip frame) faces the other.
        facing: ['left', 'right'].map((s) => new V().setFromMatrixColumn(g.hands[s].gripMatrix(), 2).negate().dot((s === 'left' ? b.clone().sub(a) : a.clone().sub(b)).normalize())) };
    }
    const [side] = it.heldBy;
    const m = side === 'left' ? -1 : 1;
    const { offset, rotation } = it.grab.hold.one;
    const turn = rotation.map((r) => (r * Math.PI) / 180);
    const E = it.object3D.rotation.constructor;
    const hold = new M().compose(new V(...offset), new Q().setFromEuler(new E(...turn)), new V(1, 1, 1));
    if (m < 0) hold.premultiply(new M().makeScale(-1, 1, 1)).multiply(new M().makeScale(1, 1, -1));
    const [p, q] = [new V(), new Q()];
    g.hands[side].gripMatrix().multiply(hold).decompose(p, q, new V());
    return { off: p.distanceTo(it.object3D.position), turn: q.angleTo(it.object3D.quaternion), lift: it.object3D.position.y };
  }, id);

try {
  await check('modes: set, Tab, 1 2 3, persistence', async () => {
    await fresh('right');
    assert.deepEqual((await controls()).sources, { left: 'idle', right: 'player' });
    const seen = [];
    for (const key of ['Tab', 'Tab', 'Tab', '3', '1', '2']) {
      await h.page.keyboard.press(key);
      seen.push((await controls()).mode);
    }
    assert.deepEqual(seen, ['both', 'left', 'right', 'both', 'left', 'right']);
    assert.deepEqual((await log('mode'))[0], { mode: 'both', forced: false, reason: null });
    await h.page.keyboard.press('1');
    assert.equal(await h.game(() => JSON.parse(localStorage.getItem('ttg:settings')).mode), 'left');
  });

  await check('right click: next mode, no press, also while the left button is down; no menu', async () => {
    await fresh('right');
    const { mouse } = h.page;
    const seen = async () => h.game((g) => (g.time.advance(0.3), [g.controls.mode, g.pointer.primary.down, g.pointer.touches.length]));
    const go = async (target) => {
      const { x, y } = await h.game((g, t) => g.debug.screenOf(t), target);
      await mouse.move(x, y);
      await h.game((g) => (g.time.advance(0.6), null));
    };
    await h.game(() => {
      window.menus = [];
      addEventListener('contextmenu', (e) => window.menus.push(e.defaultPrevented));
    });
    await go('sponge');
    for (const mode of ['both', 'left', 'right']) {
      await mouse.down({ button: 'right' });
      assert.deepEqual(await seen(), [mode, false, 0]);
      await mouse.up({ button: 'right' });
      assert.deepEqual(await seen(), [mode, false, 0]);
    }
    const menus = await h.game(() => window.menus);
    assert(menus.length === 3 && menus.every(Boolean), `context menus: ${menus}`);
    // Left down, right down, then up in each order: one mode further, the press lasts as long as the left button.
    await go([4, 0, 12]);
    for (const [first, second, then, mode] of [['right', 'left', true, 'both'], ['left', 'right', false, 'left']]) {
      await mouse.down();
      assert.equal((await seen())[1], true);
      await mouse.down({ button: 'right' });
      assert.deepEqual(await seen(), [mode, true, 1]);
      await mouse.up({ button: first });
      assert.deepEqual(await seen(), [mode, then, +then], `${first} up first`);
      await mouse.up({ button: second });
      assert.deepEqual(await seen(), [mode, false, 0]);
    }
    // Right down first: the left button still presses.
    await mouse.down({ button: 'right' });
    await mouse.down();
    assert.deepEqual(await seen(), ['right', true, 1]);
    await mouse.up();
    assert.deepEqual(await seen(), ['right', false, 0]);
    await mouse.up({ button: 'right' });
    if (process.platform === 'darwin') {
      await h.page.keyboard.down('Control');
      await mouse.down();
      assert.deepEqual(await seen(), ['both', false, 0]);
      await mouse.up();
      await h.page.keyboard.up('Control');
      assert.deepEqual(await seen(), ['both', false, 0]);
    }
    assert.deepEqual([await log('grab'), await log('touch')], [[], []]);
  });

  await check('each mode moves its hand, the other rests', async () => {
    for (const mode of ['left', 'right', 'both']) {
      await fresh(mode);
      const { hands, rest } = await h.game((g, mode) => {
        g.debug.moveTo(mode === 'both' ? [0, 0, 8] : [mode === 'left' ? -9 : 9, 0, 3]);
        g.time.advance(1);
        return { hands: g.state().hands, rest: g.config.hand.rest };
      }, mode);
      for (const side of ['left', 'right']) {
        const driven = mode === 'both' || mode === side;
        assert.equal(hands[side].pose, driven ? 'idle' : 'rest', `${mode}: ${side}`);
        if (!driven) assert.equal(Math.abs(hands[side].aim[0]), rest[0]);
        assert(hands[side].wrist[1] > 1, `${mode}: the ${side} wrist is in the table`);
      }
      if (mode === 'both') assert(hands.right.aim[0] - hands.left.aim[0] > 14);
      await h.shot(`controls-mode-${mode}`);
    }
  });

  await check('the wheel spreads the hands apart in both mode', async () => {
    await fresh('both');
    const gaps = await h.game((g) => {
      const gap = () => g.hands.right.state().aim[0] - g.hands.left.state().aim[0];
      return [0, 2000, -4000].map((deltaY) => {
        g.debug.pointer('wheel', 0, 0, { deltaY });
        g.time.advance(0.5);
        return gap();
      });
    });
    // Wide apart, the left hand is over the towel and lands on it a little sooner.
    assert(Math.abs(gaps[0] - 15) < 0.1 && Math.abs(gaps[1] - 7.5) < 0.1 && gaps[2] > 27, String(gaps));
    await h.game((g) => {
      g.debug.pointer('wheel', 0, 0, { deltaY: Math.log(2) / 0.0015 });
      g.time.advance(0.1);
    });
  });

  for (const mode of ['left', 'right', 'both']) {
    await check(`sponge (one hand) up and down in ${mode} mode`, async () => {
      await fresh(mode);
      const reach = await h.game((g) => {
        g.debug.moveTo('sponge');
        g.time.advance(0.5);
        return { calls: g.objects.calls.sponge.onHover, poses: [g.hands.left.state().pose, g.hands.right.state().pose] };
      });
      assert(reach.poses.includes('reach'));
      if (mode === 'left') await h.shot('controls-reach');
      await h.game((g) => {
        g.debug.click('sponge');
        g.debug.moveTo([g.controls.mode === 'left' ? -8 : 10, 0, 4]);
        g.time.advance(0.8);
      });
      const { holding } = await controls();
      const side = mode === 'both' ? 'left' : mode; // the sponge lies on the left
      assert.deepEqual(holding, { ...EMPTY, [side]: 'sponge' });
      const held = await holdError('sponge');
      assert(held.off < 0.05 && held.turn < 0.02 && held.lift > 2, JSON.stringify(held));
      assert.equal(await h.game((g, side) => g.hands[side].holding, side), 'sponge');
      await h.shot(`controls-hold-one-${mode}`);
      const down = await h.game((g) => {
        g.debug.click([-6, 0, 10]);
        const holding = g.state().controls.holding;
        g.time.advance(0.6);
        return { holding, at: g.objects.get('sponge').object3D.position.toArray(), calls: g.objects.calls.sponge };
      });
      assert.deepEqual(down.holding, EMPTY);
      assert(Math.hypot(down.at[0] + 6, down.at[2] - 10) < 4, `put down at ${down.at}`);
      assert.deepEqual(await log('grab'), [{ id: 'sponge', sides: [side] }]);
      assert.deepEqual(await log('release'), [{ id: 'sponge', sides: [side] }]);
    });
  }

  await check('basin (two hands) from left mode forces both, then gives it back', async () => {
    await fresh('left');
    await h.game((g) => {
      g.debug.click('basin');
      g.debug.moveTo([-6, 0, 2]);
      g.time.advance(0.8);
    });
    let state = await controls();
    assert.deepEqual(state.holding, { left: 'basin', right: 'basin' });
    assert.deepEqual([state.mode, state.effectiveMode, state.forced], ['left', 'both', { mode: 'both', reason: 'grab:basin' }]);
    await h.game((g) => g.controls.setMode('right')); // ignored
    const held = await holdError('basin');
    assert(held.off < 0.05 && Math.abs(held.width - 15) < 0.3 && held.facing.every((d) => d > 0.9), JSON.stringify(held));
    await h.shot('controls-hold-two');
    await h.game((g) => {
      g.debug.click([-20, 0, -8]);
      g.time.advance(0.6);
    });
    state = await controls();
    assert.deepEqual([state.holding, state.effectiveMode, state.forced], [EMPTY, 'left', null]);
    assert.deepEqual(await log('release'), [{ id: 'basin', sides: ['left', 'right'] }]);
    assert.deepEqual(await log('mode'), [
      { mode: 'both', forced: true, reason: 'grab:basin' },
      { mode: 'left', forced: false, reason: null },
    ]);
  });

  await check('towel (either): one hand, two hands, then one hand when the mode changes', async () => {
    await fresh('right');
    await h.game((g) => g.debug.click('towel'));
    assert.deepEqual((await controls()).holding, { left: null, right: 'towel' });
    await fresh('both');
    await h.game((g) => {
      g.debug.click('towel');
      g.debug.moveTo([0, 0, 8]);
      g.time.advance(0.6);
    });
    assert.deepEqual((await controls()).holding, { left: 'towel', right: 'towel' });
    await h.shot('controls-hold-either-two');
    const after = await h.game((g) => {
      g.controls.setMode('right');
      g.time.advance(0.6);
      return { holding: g.state().controls.holding, heldBy: g.objects.get('towel').heldBy, left: g.hands.left.state().pose };
    });
    assert.deepEqual(after, { holding: { left: null, right: 'towel' }, heldBy: ['right'], left: 'rest' });
  });

  await check('refuse when the other hand is busy; an object stays across a mode change', async () => {
    await fresh('left');
    const { before, after } = await h.game((g) => {
      g.debug.click('sponge');
      g.debug.moveTo([-10, 0, 5]);
      g.time.advance(0.6);
      const before = g.objects.get('sponge').object3D.position.toArray();
      g.controls.setMode('right');
      g.debug.moveTo([12, 0, 5]);
      g.time.advance(0.6);
      return { before, after: g.objects.get('sponge').object3D.position.toArray() };
    });
    assert(Math.hypot(...before.map((v, i) => v - after[i])) < 0.2, 'the undriven hand moved');
    await h.game((g) => g.debug.click('basin'));
    assert.deepEqual((await controls()).holding, { left: 'sponge', right: null });
    assert.deepEqual(await log('refuse'), [{ id: 'basin', side: 'right', why: 'busy' }]);
    assert.equal((await controls()).forced, null);
    await h.game((g) => {
      g.debug.click('towel');
      g.debug.moveTo([12, 0, 5]);
      g.time.advance(0.6);
    });
    assert.deepEqual((await controls()).holding, { left: 'sponge', right: 'towel' });
    await h.shot('controls-hold-one-each');
    // A press on Gotchii with a tool in the hand is contact, not a put-down.
    await h.game((g) => (g.objects.get('towel').def.use = {}, g.debug.click('gotchii'), delete g.objects.get('towel').def.use, null));
    assert.deepEqual((await controls()).holding, { left: 'sponge', right: 'towel' });
    await h.page.keyboard.press('q'); // the driven hand's
    assert.deepEqual((await controls()).holding, { left: 'sponge', right: null });
  });

  await check("a press brings a held tool's tip onto Gotchii, dragging off him drops nothing", async () => {
    await fresh('right');
    const out = await h.game((g) => {
      const it = g.objects.get('sponge');
      it.def.tip = [3, -2, 0];
      it.def.use = {};
      const depth = () => {
        it.object3D.updateMatrixWorld(true);
        return it.object3D.localToWorld(it.object3D.position.clone().fromArray(it.def.tip)).distanceTo(g.gotchii.center()) - g.gotchii.radius;
      };
      g.debug.click('sponge');
      g.debug.moveTo('gotchii');
      g.time.advance(0.8);
      const hover = depth();
      const { x, y } = g.debug.screenOf('gotchii');
      g.debug.pointer('down', x, y);
      g.time.advance(0.6);
      const contact = depth();
      g.debug.pointer('move', x + 300, y);
      g.time.advance(0.3);
      g.debug.pointer('up');
      g.time.advance(0.1);
      delete it.def.tip;
      delete it.def.use;
      return { hover, contact, holding: g.state().controls.holding.right };
    });
    assert(out.hover > 2 && Math.abs(out.contact + 0.6) < 0.15 && out.holding === 'sponge', JSON.stringify(out));
  });

  await check('poke, stroke, press with one hand', async () => {
    await fresh('right');
    const calls = await h.game(async (g) => {
      const { calls } = g.gotchii;
      const count = () => [calls.onPoke, calls.onStroke, calls.onPress, calls.onGrab];
      const since = (before) => count().map((n, i) => n - before[i]);
      const at = g.debug.screenOf('gotchii');
      const out = {};
      let before = count();
      g.debug.click('gotchii');
      out.poke = since(before);
      g.time.advance(0.5);
      before = count();
      g.debug.pointer('move', at.x - 40, at.y - 30);
      g.debug.pointer('down', at.x - 40, at.y - 30);
      for (let i = 0; i <= 20; i++) {
        g.debug.pointer('move', at.x - 40 + i * 4, at.y - 30);
        g.time.advance(1 / 60);
      }
      out.stroke = since(before);
      return out;
    });
    assert.deepEqual(calls.poke, [1, 0, 0, 0]);
    assert.equal(calls.stroke[0] + calls.stroke[2] + calls.stroke[3], 0);
    assert(calls.stroke[1] > 5);
    await h.shot('controls-stroke');
    const press = await h.game((g) => {
      g.debug.pointer('up');
      g.debug.moveTo('gotchii');
      g.time.advance(0.5);
      const { onPress, onStroke, onPoke } = g.gotchii.calls;
      const { x, y } = g.debug.screenOf('gotchii');
      g.debug.pointer('down', x, y);
      g.time.advance(0.7);
      return [g.gotchii.calls.onPress - onPress, g.gotchii.calls.onStroke - onStroke, g.gotchii.calls.onPoke - onPoke];
    });
    assert(press[0] > 15 && press[1] === 0 && press[2] === 0, String(press));
    await h.shot('controls-press');
    await h.game((g) => {
      g.debug.pointer('up');
      g.time.advance(0.3);
    });
    assert.deepEqual((await log('touch')).map((e) => `${e.id} ${e.verb} ${e.side}`), ['gotchii poke right', 'gotchii stroke right', 'gotchii press right']);
    assert.deepEqual((await controls()).holding, EMPTY);
  });

  await check('Gotchii: a tap in both mode lifts, a drag strokes with both; squeeze; the action', async () => {
    await fresh('both');
    const strokes = await h.game((g) => {
      const before = g.gotchii.calls.onStroke;
      const { x, y } = g.debug.screenOf('gotchii');
      g.debug.pointer('move', x, y);
      g.time.advance(0.4);
      g.debug.pointer('down', x, y);
      for (let i = 0; i < 20; i++) {
        g.debug.pointer('move', x, y - i * 3);
        g.time.advance(1 / 60);
      }
      return g.gotchii.calls.onStroke - before;
    });
    assert(strokes > 5);
    await h.shot('controls-stroke-both');
    await h.game((g) => {
      g.debug.pointer('up');
      g.time.advance(0.2);
    });
    assert.deepEqual((await controls()).holding, EMPTY);
    await h.game((g) => g.debug.click('gotchii'));
    await h.game((g) => g.time.advance(0.5));
    assert.deepEqual((await controls()).holding, { left: 'gotchii', right: 'gotchii' });
    assert.equal((await controls()).forced.reason, 'grab:gotchii');
    const loose = await holdError('gotchii');
    assert(Math.abs(loose.width - 13) < 0.3 && loose.off < 0.05, JSON.stringify(loose));
    await h.shot('controls-hold-gotchii');
    const squeezed = await h.game((g) => {
      const it = g.interactables.get('gotchii');
      const { onHeld } = it;
      let last;
      it.onHeld = (e) => (last = e);
      g.debug.pointer('wheel', 0, 0, { deltaY: 2000 });
      g.time.advance(0.6);
      it.onHeld = onHeld;
      return last;
    });
    assert(squeezed.squeeze > 0.99 && Math.abs(squeezed.spread - 0.5) < 0.01, JSON.stringify(squeezed));
    assert(Math.abs((await holdError('gotchii')).width - 6.5) < 0.3);
    // The key asks, the game says so (`flip:ask`, §9.1): he turns in the next frame, and is so in the text too.
    for (const [key, inside] of [['f', true], ['Space', false]]) {
      await h.page.keyboard.press(key);
      await h.game((g) => g.time.advance(1 / 60));
      assert.deepEqual(await h.game((g) => [g.gotchii.flipped, g.link.state.facts.includes('Gotchii is Inside Out.')]), [inside, inside], key);
    }
    await h.game((g) => g.controls.drop('left'));
    assert.deepEqual((await controls()).holding, EMPTY);
    assert.equal((await log('release')).length, 1);
  });

  await check('a script takes the left hand while the pointer drives the right', async () => {
    await fresh('right');
    const run = await h.game((g) => {
      const V = g.hands.left.wrist.constructor;
      window.script = { active: true, point: new V(-20, 12, 0), press: false };
      g.controls.setSource('left', g.controls.sources.script(() => window.script));
      g.debug.moveTo([10, 0, 3]);
      g.time.advance(0.8);
      const free = g.state();
      return { sources: free.controls.sources, left: free.hands.left, right: free.hands.right };
    });
    assert.deepEqual(run.sources, { left: 'script', right: 'player' });
    assert.deepEqual(run.left.aim, [-20, 12, 0]);
    assert(run.right.aim[0] > 5);
    await h.shot('controls-script-left');
    const held = await h.game((g) => {
      window.script = { ...window.script, point: g.objects.get('sponge').object3D.position.clone(), press: true };
      g.time.advance(0.4);
      window.script = { active: true, point: window.script.point.clone().setY(14) };
      g.time.advance(0.4);
      g.debug.click('basin'); // the script's hand is not the player's to take
      const { holding } = g.state().controls;
      g.debug.click('towel');
      return [holding, g.state().controls.holding];
    });
    assert.deepEqual(held, [{ left: 'sponge', right: null }, { left: 'sponge', right: 'towel' }]);
    await h.game((g) => {
      g.controls.setSource('left', null);
      g.time.advance(0.2);
    });
    assert.deepEqual((await controls()).sources, { left: 'idle', right: 'player' });
  });

  await check("the game's own forced mode, under a grab's", async () => {
    await fresh('right');
    const seen = await h.game((g) => {
      const mode = () => [g.controls.effectiveMode, g.controls.forced?.reason ?? null];
      g.controls.forceMode('left', 'story');
      const out = [mode()];
      g.debug.click('basin');
      out.push(mode());
      g.controls.drop('all');
      out.push(mode());
      g.controls.forceMode(null, 'story');
      return [...out, mode()];
    });
    assert.deepEqual(seen, [['left', 'story'], ['both', 'grab:basin'], ['left', 'story'], ['right', null]]);
  });

  await check('fingers: each drives its hand; pinch squeezes; a drag carries, a tap puts down', async () => {
    await fresh('both');
    const out = await h.game((g) => {
      const finger = (type, id, target, dx = 0) => {
        const { x, y } = g.debug.screenOf(target);
        g.debug.pointer(type, x + dx, y, { pointerId: id, pointerType: 'touch' });
      };
      const out = {};
      finger('down', 11, [-14, 0, 2]);
      finger('down', 12, [14, 0, -10]);
      g.time.advance(0.6);
      out.aims = [g.hands.left.state().aim, g.hands.right.state().aim];
      finger('up', 11, [-14, 0, 2]);
      finger('up', 12, [14, 0, -10]);
      g.time.advance(0.2);
      finger('down', 13, 'gotchii');
      g.time.advance(0.1);
      finger('up', 13, 'gotchii');
      g.time.advance(0.3);
      out.lifted = g.state().controls.holding;
      finger('down', 14, [0, 0, 4], -150);
      finger('down', 15, [0, 0, 4], 150);
      g.time.advance(0.2);
      finger('move', 14, [0, 0, 4], -90);
      finger('move', 15, [0, 0, 4], 90);
      g.time.advance(0.4);
      out.pinched = g.state().controls;
      finger('up', 14, [0, 0, 4], -90);
      g.time.advance(0.1);
      finger('up', 15, [0, 0, 4], 90);
      g.time.advance(0.2);
      out.after = g.state().controls.holding;
      finger('down', 16, [2, 0, 5]);
      g.time.advance(0.1);
      finger('up', 16, [2, 0, 5]);
      g.time.advance(0.3);
      out.tapped = g.state().controls.holding;
      // The mouse takes over again for whatever comes next.
      g.pointer.primary.pointerId = 1;
      g.pointer.primary.pointerType = 'mouse';
      return out;
    });
    assert(out.aims[0][0] < -10 && out.aims[1][0] > 10 && out.aims[0][2] - out.aims[1][2] > 6, JSON.stringify(out.aims));
    const both = { left: 'gotchii', right: 'gotchii' };
    assert.deepEqual([out.lifted, out.pinched.holding, out.after, out.tapped], [both, both, both, EMPTY]);
    assert(Math.abs(out.pinched.spread - 0.6) < 0.02, String(out.pinched.spread));
  });

  console.log(`${count} checks passed`);
} finally {
  await h.close();
}
