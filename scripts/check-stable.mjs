#!/usr/bin/env bun
/**
 * The stable renderer (ARCHITECTURE §15): it is the classic picture when no grid is its own, it leaves no
 * trace on the classic one, and how much the picture of a moving thing changes from frame to frame in
 * both, once its displacement is taken out. Sequences under shots/stable-*.png: the top row classic, the
 * bottom row stable.
 *
 *   bun scripts/check-stable.mjs            everything
 *   bun scripts/check-stable.mjs --shots    the sequences only
 *   bun scripts/check-stable.mjs --texels   everything, with every texel size on every thing at every density (minutes)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';
import { installLab } from './lib/stableLab.mjs';

const everyTexel = process.argv.includes('--texels');
const shotsOnly = process.argv.includes('--shots');
const h = await launch({ query: 'vision=full&renderer=classic' });
const check = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) h.errors.push(text);
};
const pct = (n) => `${(n * 100).toFixed(2)} %`;

await h.game(installLab);

const save = (name, url) => {
  mkdirSync('shots', { recursive: true });
  writeFileSync(`shots/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`     shots/${name}.png`);
};
const line = (name, c, s) =>
  console.log(
    `     ${name.padEnd(40)} classic ${pct(c.mean).padStart(8)} a frame, still ${pct(c.still).padStart(8)} | stable ${pct(s.mean).padStart(8)}, most ${pct(s.most).padStart(8)}, still ${pct(s.still).padStart(8)}` +
      (s.stray ? ` | strays ${c.stray.toFixed(1)} / ${s.stray.toFixed(1)} CSS px` : ''),
  );

try {
  await h.game((game) => game.time.advance(1));

  if (!shotsOnly) {
    // --- The same picture, by the other path ---
    for (const step of [0, 1, 2, 3, 4, 5]) {
      const same = await h.game((game, step) => {
        const { lab } = window;
        game.pipeline.setDensity(step);
        lab.use('classic');
        const a = lab.frame();
        lab.use('stable', { objects: false, hands: false, gotchii: false });
        const b = lab.frame();
        let bad = 0;
        const where = [];
        for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
          const k = Math.floor(((y + 0.5) * a.h) / b.h) * a.w + Math.floor(((x + 0.5) * a.w) / b.w);
          if (a.data[k] !== b.data[y * b.w + x] && bad++ % 97 === 0 && where.length < 12) where.push([x, y]);
        }
        lab.use('stable');
        lab.frame();
        lab.use('classic');
        const c = lab.frame();
        return { size: game.pipeline.pixel.size, bad, where, back: c.data.length === a.data.length && c.data.every((v, i) => v === a.data[i]), canvas: [b.w, b.h] };
      }, step);
      // (Tiles are larger than the classic target: a hand's edge through the very middle of a pixel can round the other way.)
      check(same.bad <= 3 * same.size ** 2, `${same.size} px: without grids of their own the stable picture is the classic one (${same.bad} pixels differ, canvas ${same.canvas}${same.bad ? `, at ${JSON.stringify(same.where)}` : ''})`);
      check(same.back, `${same.size} px: classic after stable is what it was`);
    }

    // --- The outline (ARCHITECTURE §5): one pixel of the thing's own grid around it, as in the classic renderer ---
    for (const id of ['sponge', 'basin', 'gotchii', 'radio', 'lamp']) {
      const o = await h.game((game, id) => {
        const { lab } = window;
        const { pipeline, hands } = game;
        const parts = Object.values(hands).flatMap((hand) => [hand.mirror, hand.forearm.object]);
        for (const part of parts) part.visible = false;
        const count = (renderer) => {
          lab.use(renderer);
          pipeline.marked = [];
          const plain = lab.frame();
          pipeline.marked = [game.interactables.get(id).object3D];
          const lined = lab.frame();
          pipeline.marked = [];
          return lined.data.reduce((n, v, i) => n + (v !== plain.data[i]), 0) / (renderer === 'stable' ? pipeline.pixel.size ** 2 : 1);
        };
        const out = { classic: count('classic'), stable: count('stable'), on: pipeline.stable.state().on[id] };
        for (const part of parts) part.visible = true;
        return out;
      }, id);
      const grid = { lamp: 'screen' }[id] ?? id;
      check(o.on === grid && o.classic > 20 && Math.abs(o.stable / o.classic - 1) < 0.15, `outline of ${id}, on the grid ${o.on}: ${o.classic} pixels in classic, ${o.stable.toFixed(0)} in stable`);
    }

    // --- Things nobody told this renderer about ---
    const strangers = await h.game((game) => {
      const { lab } = window;
      const { pipeline, world, interactables } = game;
      const like = interactables.get('sponge').object3D;
      const Group = like.constructor;
      let row = 0;
      const add = (id, change = () => {}, extra = {}) => {
        const object3D = new Group().copy(like, true);
        object3D.position.set(-22 + 4.4 * row++, 14, 6); // over the table, side by side
        object3D.traverse((o) => o.isMesh && (o.material = o.material.clone()));
        change(object3D);
        world.add(object3D);
        return interactables.add({ id, kind: 'object', nameKey: 'object.sponge', object3D, pickRadius: 1, grab: null, touch: null, ...extra });
      };
      const glass = (o) => o.traverse((m) => m.isMesh && Object.assign(m.material, { transparent: true, opacity: 0.5 }));
      const lit = (o) => o.add(world.getObjectByName('bulb-light').clone());
      add('x-plain');
      add('x-glass', glass);
      add('x-lit', lit);
      add('x-fixture', undefined, { kind: 'fixture' });
      add('x-kind', undefined, { kind: 'new' });
      add('x-hidden', (o) => (o.visible = false));
      for (let i = 0; i < 4; i++) add(`x-more-${i}`); // more than there was room for
      lab.use('stable');
      const shows = (id) => {
        const { object3D } = interactables.get(id);
        const there = lab.frame();
        object3D.visible = !object3D.visible;
        const gone = lab.frame();
        object3D.visible = !object3D.visible;
        return there.data.reduce((n, v, i) => n + (v !== gone.data[i]), 0) > 200;
      };
      const seen = ['x-plain', 'x-glass', 'x-lit', 'x-fixture', 'x-kind', 'x-more-3'].map(shows);
      lab.frame();
      const { on } = pipeline.stable.state();
      for (const it of interactables.list()) if (it.id.startsWith('x-')) (interactables.remove(it.id), it.object3D.removeFromParent());
      lab.frame();
      return { seen, on: Object.fromEntries(Object.entries(on).filter(([id]) => id.startsWith('x-'))), left: Object.keys(pipeline.stable.state().on).filter((id) => id.startsWith('x-')), id: pipeline.rendererId };
    });
    check(
      strangers.seen.every(Boolean) && !strangers.left.length && strangers.id === 'stable' &&
        JSON.stringify(strangers.on) === JSON.stringify({ ...strangers.on, 'x-plain': 'x-plain', 'x-glass': 'screen', 'x-lit': 'screen', 'x-fixture': 'screen', 'x-kind': 'x-kind', 'x-hidden': 'screen', 'x-more-3': 'x-more-3' }),
      `a thing added in play gets a grid, or shows with the room when it cannot have one ${JSON.stringify(strangers)}`,
    );

    // --- A failure leaves a picture ---
    const failed = await h.game((game) => {
      const { lab } = window;
      const { pipeline } = game;
      lab.use('classic');
      const good = lab.frame();
      lab.use('stable');
      const said = [];
      const { error } = console;
      console.error = (...args) => said.push(String(args[1]));
      const { list } = game.interactables;
      game.interactables.list = () => { throw new Error('on purpose'); };
      const after = lab.frame();
      game.interactables.list = list;
      console.error = error;
      const out = { id: pipeline.rendererId, kept: game.settings.get('renderer'), same: after.data.length === good.data.length && after.data.every((v, i) => v === good.data[i]), said };
      lab.use('stable');
      lab.frame();
      return { ...out, again: pipeline.rendererId };
    });
    check(failed.id === 'classic' && failed.kept === 'stable' && failed.same && failed.said.length === 1 && failed.again === 'stable', `a failure falls back to the classic picture, once, and says so ${JSON.stringify(failed)}`);

    // --- The switch ---
    const now = () => h.game((game) => [game.pipeline.rendererId, game.settings.get('renderer'), document.querySelector('[data-ui="render-stable"]').getAttribute('aria-pressed')]);
    await h.game(() => window.lab.use('classic'));
    await h.page.click('[data-ui="render"]');
    await h.page.click('[data-ui="render-stable"]');
    check(String(await now()) === 'stable,stable,true', 'the menu goes to the stable renderer, and the setting follows');
    await h.page.click('[data-ui="render-classic"]');
    check(String(await now()) === 'classic,classic,false', 'and back');
    await h.page.keyboard.press('Escape');

    const away = await h.game((game) => {
      // Turned away, with things beside and behind the camera: nothing of theirs may show up in the view.
      const { camera } = game;
      const { position } = game.interactables.get('bowl').object3D;
      const [p0, q0] = [position.clone(), camera.quaternion.clone()];
      position.set(0, 36, 60);
      const counts = ['classic', 'stable'].map((id) => {
        window.lab.use(id);
        const back = window.lab.alone([game.interactables.get('bowl').object3D]);
        const { data } = window.lab.frame();
        back();
        return data.filter((v) => v !== data[0]).length;
      });
      position.copy(p0);
      camera.quaternion.copy(q0);
      return counts;
    });
    check(away[0] === 0 && away[1] === 0, `a thing behind the camera shows in neither (${away})`);

    // --- Things on their own grids ---
    const both = async (name, fn, arg) => {
      const c = await h.game(fn, { ...arg, id: 'classic' });
      const s = await h.game(fn, { ...arg, id: 'stable' });
      line(name, c, s);
      return { c, s };
    };
    const object = (game, { id, thing, motion, options, step = 1 }) => {
      game.pipeline.setDensity(step);
      window.lab.use(id, options);
      return window.lab.object(thing, motion);
    };
    console.log('objects: part of the pixels that change per frame, an eighth of a pixel of travel each');
    for (const thing of ['sponge', 'spoon', 'bowl', 'brush', 'basin', 'towel']) {
      const { c, s } = await both(`${thing} sideways`, object, { thing, motion: 'sideways' });
      // (The towel gains least: its folds lie in one another and its weave is as fine as a pixel.)
      const gain = { basin: 3, towel: 1.5 }[thing] ?? 4;
      check(s.mean < c.mean / gain && s.still > 0.8, `${thing}: at least ${gain} times stiller, and eight frames in ten do not change`);
      check(s.stray < 3, `${thing}: its picture follows it within a pixel (${s.stray.toFixed(2)} CSS px)`);
    }
    for (const motion of ['upward', 'diagonal', 'approach', 'turning']) await both(`sponge ${motion}`, object, { thing: 'sponge', motion });
    for (const motion of ['sideways', 'approach', 'turning']) await both(`sponge ${motion}, view held`, object, { thing: 'sponge', motion, options: { hold: true } });
    for (const step of [0, 2, 3, 4]) {
      const { c, s } = await both(`sponge sideways, density ${step + 1}`, object, { thing: 'sponge', motion: 'sideways', step });
      check(s.mean < c.mean / 3, `density ${step + 1}: stiller too`);
    }

    // --- Texels against pixels (ARCHITECTURE §15.2): the same turn, painted in every way ---
    const both2 = (thing, motion, options, step = 1) =>
      h.game((game, { thing, motion, options, step }) => {
        const { lab } = window;
        game.pipeline.setDensity(step);
        lab.use(options ? 'stable' : 'classic', options ?? {});
        const run = (o) => (thing === 'hand' ? lab.hand(motion, o) : lab.object(thing, motion, o));
        const out = { ...run({ steps: 48 }), ...run({ steps: 48, track: true }) };
        game.pipeline.setDensity(1);
        return out;
      }, { thing, motion, options, step });
    const cell = (r) => `${(r.mean * 100).toFixed(1)}/${(r.surface * 100).toFixed(1)}/${(r.flicker * 100).toFixed(1)}`.padStart(14);
    const sizes = everyTexel ? [1, 1.5, 2, 3] : [1, 2];
    const ways = {
      classic: null,
      'pixels, dither, 8 bits': { fine: false },
      'pixels, dither': {},
      'pixels, bands': { dither: false },
      ...Object.fromEntries(sizes.map((size) => [`texel ${size}, dither`, { texels: true, size }])),
      ...Object.fromEntries(sizes.map((size) => [`texel ${size}, bands`, { texels: true, size, dither: false }])),
    };
    const wear = ({ texels, ...rest }) => ({ texelObjects: !!texels, texelHands: !!texels, texelGotchii: !!texels, ...rest });
    console.log('texels: pixels changed / paint changed on the surface / paint that flickers, % a frame (30° or 12 cm in 48 frames)');
    const turned = {};
    for (const thing of everyTexel ? ['sponge', 'brush', 'bowl', 'hand', 'gotchii'] : ['sponge', 'hand', 'gotchii']) {
      for (const motion of everyTexel ? ['turning', 'approach'] : ['turning']) {
        const row = [];
        for (const [name, options] of Object.entries(ways)) {
          const r = await both2(thing, motion, options && wear(options));
          if (motion === 'turning') turned[`${thing} ${name}`] = r;
          row.push(`       ${name.padEnd(20)}${cell(r)}`);
        }
        console.log(`     ${thing} ${motion}\n${row.join('\n')}`);
      }
      check(turned[`${thing} pixels, bands`].surface < 0.85 * turned[`${thing} pixels, dither`].surface, `${thing}: bands without a dither keep more of its paint in a turn`);
      check(turned[`${thing} texel 1, dither`].mean > turned[`${thing} pixels, dither`].mean, `${thing}: a dither on texels of a pixel shimmers (as documented)`);
    }
    if (everyTexel) console.log('     every density, turning: pixels with dither, pixels with bands, texels of 2 with dither, with bands');
    for (const thing of everyTexel ? ['sponge', 'hand', 'gotchii'] : [])
      for (const step of [0, 1, 2, 3, 4]) {
        const row = [];
        for (const name of ['pixels, dither', 'pixels, bands', 'texel 2, dither', 'texel 2, bands']) row.push(cell(await both2(thing, 'turning', wear(ways[name]), step)));
        console.log(`       ${thing}, density ${step + 1}:${row.join('')}`);
      }

    // --- Gotchii ---
    console.log('Gotchii');
    for (const motion of ['sideways', 'approach', 'turning']) {
      const { c, s } = await both(`Gotchii ${motion}`, object, { thing: 'gotchii', motion });
      if (motion === 'sideways') check(s.mean < c.mean / 4 && s.still > 0.8, 'Gotchii: at least four times stiller');
    }
    for (const what of ['breathing', 'poked', 'turned inside-out']) {
      await h.game((game, what) => void (window.lab.kept = window.lab.gotchii(what)), what);
      const live = (game, { id, options, anchor }) => {
        const { lab } = window;
        const { anchors } = game.pipeline.stable;
        const put = lab.kept;
        const root = game.interactables.get('gotchii').object3D;
        const own = anchors.gotchii;
        anchors.gotchii = (t) => (anchor === 'origin' ? root.getWorldPosition(t) : anchor === 'floor' ? root.getWorldPosition(t).setY(root.position.y - 6) : t.copy(put.centre));
        lab.use(id, options);
        put(0);
        const back = lab.alone([root]);
        const out = { ...lab.measure(90, put, null), ...lab.track(90, put, [root], { grid: 'gotchii' }) };
        back();
        anchors.gotchii = own;
        return out;
      };
      const rows = { classic: { id: 'classic' }, 'his middle': {}, 'his origin': { anchor: 'origin' }, 'his foot': { anchor: 'floor' }, 'his middle, bands': { options: { dither: false } }, 'his middle, texel 2, bands': { options: wear({ texels: true, dither: false }) }, 'his middle, texel 2, dither': { options: wear({ texels: true }) } };
      const out = {};
      for (const [name, arg] of Object.entries(rows)) out[name] = await h.game(live, { id: 'stable', ...arg });
      console.log(`     ${what}\n${Object.entries(out).map(([name, r]) => `       ${name.padEnd(30)}${cell(r)}   most ${pct(r.most)}`).join('\n')}`);
      if (what !== 'turned inside-out') check(out['his middle'].mean < 0.9 * out.classic.mean, `${what}: calmer on his own grid`);
      await h.game((game) => {
        game.time.advance(2); // a reset does not stop a turn
        game.gotchii.reset();
        game.time.advance(2);
        if (game.gotchii.flipped) throw new Error('he is still inside-out');
      });
    }

    console.log('hands');
    const hand = (game, { id, motion, options, ...rest }) => {
      game.pipeline.setDensity(1);
      window.lab.use(id, options);
      return window.lab.hand(motion, rest);
    };
    for (const motion of ['sideways', 'upward', 'diagonal', 'approach', 'turning']) {
      const { c, s } = await both(`hand ${motion}`, hand, { motion });
      if (motion === 'sideways' || motion === 'upward') check(s.mean < c.mean / 4 && s.still > 0.8, `hand ${motion}: at least four times stiller`);
    }
    for (const motion of ['sideways', 'approach', 'turning']) await both(`hand ${motion}, view held`, hand, { motion, options: { hold: true } });
    await both('hand and forearm sideways', hand, { motion: 'sideways', arm: true });
    await h.game((game) => {
      game.debug.click('sponge');
      game.time.advance(1);
    });
    const holding = await h.game((game) => game.hands.left.holding ?? game.hands.right.holding);
    check(holding === 'sponge', 'a click takes the sponge');
    const side = await h.game((game) => (game.hands.left.holding ? 'left' : 'right'));
    for (const motion of ['sideways', 'diagonal', 'approach', 'turning']) {
      const { c, s } = await both(`hand with the sponge ${motion}`, hand, { motion, side, held: true });
      if (motion === 'sideways') check(s.mean < c.mean / 4, 'hand with the sponge: at least four times stiller');
    }
    // As it is played: the pointer goes across the table in a second and the hand follows, sponge and arm with it.
    for (const [name, arm, hold] of [['', false, false], [', with the forearm', true, false], [', view held', false, true]]) {
      const { c, s } = await both(`carried by the pointer${name}`, (game, { id, arm, hold }) => {
      window.lab.use(id, { hold });
      const hand = game.hands[game.hands.left.holding ? 'left' : 'right'];
      let back = () => {};
      const put = (i) => {
        back(); // a step of the game shows again what it animates: hide the rest after each
        game.debug.pointer('move', 380 + i * 6, 430 - i * 0.8);
        game.time.advance(i ? 1 / 60 : 1);
        back = window.lab.alone([hand.mirror, ...(arm ? [hand.forearm.object] : []), game.interactables.get('sponge').object3D]);
      };
      const out = window.lab.measure(60, put, null, () => game.debug.screenOf(hand.markerWorld('palm_center').toArray()));
      back();
      return out;
    }, { arm, hold });
      check(s.mean < c.mean / 2, `carried by the pointer${name}: at least twice as still`);
    }
    const on = await h.game((game) => {
      window.lab.use('stable');
      game.pipeline.render();
      return game.pipeline.stable.state().on;
    });
    check(on.sponge === side && on.bowl === 'bowl', `the held sponge is on the hand's grid ${JSON.stringify(on)}`);
    await h.game((game) => {
      game.controls.drop(game.hands.left.holding ? 'left' : 'right');
      game.time.advance(1);
      game.objects.reset();
      game.debug.click('basin');
      game.time.advance(1);
    });
    const two = await h.game((game) => {
      window.lab.use('stable');
      game.pipeline.render();
      return { on: game.pipeline.stable.state().on, held: game.interactables.get('basin').heldBy };
    });
    check(two.held.length === 2 && ['basin', 'left', 'right'].every((k) => two.on[k] === 'pair'), `two hands and the basin share one grid ${JSON.stringify(two.on)}`);
    await h.game((game) => {
      game.controls.drop('left');
      game.time.advance(1);
      game.objects.reset();
      game.time.advance(1);
    });
  }

  // --- Sequences to look at ---
  await h.game((game) => {
    game.pipeline.setDensity(1);
    game.objects.reset();
    game.time.advance(1);
  });
  save('stable-sponge-slide', await h.game((game) => {
    const { lab } = window;
    const { position } = game.interactables.get('sponge').object3D;
    const p0 = position.clone();
    const { px, right } = lab.ruler(p0);
    return lab.strip(4, (i) => position.copy(p0).addScaledVector(right, (i / 3) * px), game.debug.screenOf('sponge'));
  }));
  save('stable-sponge-behind-gotchii', await h.game((game) => {
    const { lab } = window;
    const { position } = game.interactables.get('sponge').object3D;
    const p0 = position.clone();
    const spots = [[-9, 3, -9], [-6, 6, -9], [-9, 6, 4], [-4, 5, 8]];
    const url = lab.strip(4, (i) => position.set(...spots[i]), game.debug.screenOf('gotchii'), { size: [300, 260] });
    position.copy(p0);
    return url;
  }));
  save('stable-hand-slide', await h.game((game) => {
    const { lab } = window;
    const hand = game.hands.right;
    const a0 = hand._aim.clone();
    const { px, right } = lab.ruler(a0);
    const at = game.debug.screenOf(hand.markerWorld('palm_center').toArray());
    return lab.strip(4, (i) => (hand.aim(a0.clone().addScaledVector(right, (i / 3) * px)), hand.snap()), at, { size: [320, 240] });
  }));
  // A hand behind him, then before him; and hands that touch, then cross, on two grids.
  const put = (spots, at, size) => h.game((game, { spots, at, size }) => {
    const { V } = window.lab;
    const places = (i) => {
      for (const side of ['left', 'right']) {
        const hand = game.hands[side];
        hand.setPose('palm-down');
        hand.setFacing([-50, 0, 0]);
        hand.aim(new V(...spots[i][side]));
        hand.snap();
      }
    };
    const url = window.lab.strip(spots.length, places, at, { size, zoom: 1.5 });
    for (const side of ['left', 'right']) game.hands[side].setFacing(null);
    game.time.advance(1);
    return url;
  }, { spots, at, size });
  save('stable-hand-behind', await put([
    { left: [-25, 4, 9], right: [5, 9, -13] },
    { left: [-14, 5, -17], right: [25, 4, 9] },
    { left: [-25, 4, 9], right: [3, 9, 9] },
  ], { x: 560, y: 380 }, [560, 440]));
  save('stable-hands-touch', await put([
    { left: [-4.6, 9, 9], right: [4.6, 9, 9] },
    { left: [-2.2, 9, 9], right: [2.2, 11, 7] },
    { left: [5, 8, 7], right: [-3, 13, 11] },
  ], { x: 640, y: 480 }, [480, 440]));
  await h.game((game) => {
    game.debug.click('sponge');
    game.time.advance(0.5);
    game.debug.moveTo('gotchii');
    game.time.advance(1);
  });
  save('stable-held-on-gotchii', await h.game((game) => {
    const { lab } = window;
    const hand = game.hands[game.hands.left.holding ? 'left' : 'right'];
    const a0 = hand._aim.clone();
    const { px, right } = lab.ruler(a0);
    const put = (i) => (hand.aim(a0.clone().addScaledVector(right, (i / 3) * px)), hand.snap(), game.controls.lateUpdate(0));
    return lab.strip(3, put, game.debug.screenOf('gotchii'), { size: [420, 340] });
  }));
  await h.game(() => window.lab.use('stable', { tint: true }));
  await h.shot('stable-tint');
  await h.game((game) => {
    window.lab.use('stable');
    game.controls.drop(game.hands.left.holding ? 'left' : 'right');
    game.time.advance(1);
    game.objects.reset();
    game.debug.click('basin');
    game.time.advance(1);
  });
  save('stable-two-hands', await h.game((game) => window.lab.strip(2, (i) => {
    for (const side of ['left', 'right']) {
      const hand = game.hands[side];
      hand._a0 ??= hand._aim.clone();
      hand.aim(hand._a0.clone().add({ x: i * 0.3, y: 0, z: 0 }));
      hand.snap();
    }
    game.controls.lateUpdate(0);
  }, { x: 340, y: 420 }, { size: [640, 700], zoom: 1 })));
  await h.game((game) => {
    game.controls.drop('left');
    game.time.advance(1);
    game.objects.reset();
    game.controls.setMode('both');
    game.debug.click('gotchii');
    game.time.advance(1);
  });
  const pet = await h.game((game) => {
    window.lab.use('stable');
    game.pipeline.render();
    return { held: game.interactables.get('gotchii').heldBy.length, on: game.pipeline.stable.state().on };
  });
  check(pet.held === 2 && ['gotchii', 'left', 'right'].every((k) => pet.on[k] === 'pair'), `two hands take Gotchii, on one grid ${JSON.stringify(pet.on)}`);
  if (!shotsOnly) {
    const carried = (game, { id, roots }) => {
      window.lab.use(id);
      const it = game.interactables.get('gotchii');
      const put = (i) => {
        game.debug.pointer('move', 560 + i * 4, 380 - i * 0.6);
        game.time.advance(i ? 1 / 60 : 1);
      };
      const mine = roots === 'gotchii' ? [it.object3D] : [game.hands.left.mirror, game.hands.right.mirror];
      let back = () => {};
      const out = window.lab.measure(48, (i) => (back(), put(i), (back = window.lab.alone(mine))), null, () => game.debug.screenOf(game.gotchii.center().toArray()));
      back();
      return out;
    };
    for (const roots of ['gotchii', 'hands']) {
      const c = await h.game(carried, { id: 'classic', roots });
      const s = await h.game(carried, { id: 'stable', roots });
      line(`${roots} in two hands, carried`, c, s);
    }
  }
  save('stable-gotchii-held', await h.game((game) => window.lab.strip(1, () => {}, { x: 640, y: 420 }, { size: [700, 600], zoom: 1 })));
  await h.game((game) => {
    game.controls.drop('left');
    game.time.advance(1);
    game.controls.setMode('right');
    game.pipeline.setDensity(4);
    window.lab.use('stable');
    game.time.advance(1);
  });
  await h.shot('stable-density-5');
  await h.game((game) => {
    game.debug.pointer('move', 1200, 700); // the hand out of the way
    game.time.advance(1);
  });
  // Every way to paint, side by side: classic; stable; bands; texels with bands; texels with a dither.
  const paints = [['classic', {}], ['stable', {}], ['stable', { dither: false }], ...[false, true].map((dither) => ['stable', { texelObjects: true, texelHands: true, texelGotchii: true, dither }])];
  for (const [name, at, turn] of [['gotchii', 'gotchii', 0.35], ['objects', 'bowl', 0.35]]) save(`stable-texels-${name}`, await h.game((game, { paints, at, turn }) => {
    const { lab } = window;
    game.pipeline.setDensity(1);
    const size = [260, 220];
    const sheet = document.createElement('canvas');
    sheet.width = 3 * (size[0] * 2 + 6);
    sheet.height = paints.length * (size[1] * 2 + 6);
    const g = sheet.getContext('2d');
    g.imageSmoothingEnabled = false;
    const { quaternion } = game.interactables.get(at).object3D;
    const q0 = quaternion.clone();
    paints.forEach(([id, options], row) => {
      lab.use(id, options);
      for (let i = 0; i < 3; i++) {
        quaternion.setFromAxisAngle(new lab.V(0, 1, 0), (i * turn) / 2).multiply(q0);
        game.pipeline.render();
        const c = game.pipeline.canvas;
        const k = c.width / innerWidth;
        const p = game.debug.screenOf(at);
        g.drawImage(c, (p.x - size[0] / 2) * k, (p.y - size[1] / 2) * k, size[0] * k, size[1] * k, i * (size[0] * 2 + 6), row * (size[1] * 2 + 6), size[0] * 2, size[1] * 2);
      }
    });
    quaternion.copy(q0);
    return sheet.toDataURL('image/png');
  }, { paints, at, turn }));
  // What a frame costs, the GPU's work included.
  const all = { texelObjects: true, texelHands: true, texelGotchii: true };
  for (const [id, options, step] of [['classic', {}, 1], ['stable', {}, 1], ['stable', { gotchii: false }, 1], ['stable', { texelObjects: true, texelGotchii: true }, 1], ['stable', all, 1], ['classic', {}, 0], ['stable', {}, 0], ['stable', all, 0], ['classic', {}, 5], ['stable', {}, 5], ['stable', all, 5]]) {
    const ms = await h.game((game, { id, options, step }) => {
      game.pipeline.setDensity(step);
      window.lab.use(id, options);
      window.lab.frame();
      const times = [];
      for (let i = 0; i < 120; i++) {
        const start = performance.now();
        game.pipeline.render();
        const gl = game.pipeline.renderer.getContext();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // waits for the GPU
        times.push(performance.now() - start);
      }
      return times.sort((a, b) => a - b)[60];
    }, { id, options, step });
    console.log(`     ${id} ${JSON.stringify(options)}, density ${step + 1}: ${ms.toFixed(2)} ms to draw a frame at 1280×800 (median of 120)`);
  }
} catch (err) {
  h.errors.push(err.stack);
} finally {
  await h.close();
}
console.log('check-stable ok');
