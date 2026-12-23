#!/usr/bin/env bun
/**
 * Gotchii and the birds at the window (ARCHITECTURE §10.6, docs/SCENES.md stage 3), every package real, at both sizes and in both renderers:
 * his pupils go to the side of the bird he watches, now and then to other things, and not at night, in a storm, elsewhere, or when he cannot
 * see; what is near him goes first; the birds leave when a hand moves fast, and not for an ordinary one. → shots/birds-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const flock = [];
  game.room.group.getObjectByName('weather').traverse((o) => o.name === 'bird' && flock.push(o));
  const pupils = [];
  game.interactables.get('gotchii').object3D.traverse((o) => o.name === 'pupil' && pupils.push(o));
  window.birds = {
    flock,
    fresh() {
      game.controls.drop('all', { force: true });
      game.controls.setMode('right');
      game.reset.scene();
      game.gotchii.reset();
      game.clock.setTime(11);
      game.sound.set('birds', true);
      game.debug.moveTo([4, 0, 16]);
      game.time.advance(1.5);
    },
    /** Where his pupils point, world, the mean of the two: x to the right, y up. */
    eyes() {
      const v = pupils.map((o) => o.position.clone().set(0, 0, 1).applyQuaternion(o.getWorldQuaternion(o.quaternion.clone())));
      return { x: (v[0].x + v[1].x) / 2, y: (v[0].y + v[1].y) / 2 };
    },
    there: () => flock.filter((o) => o.visible).length,
    /** `seconds` of it: [whether he watches one now, the side it is on, for how long that side already, his pupils]. */
    watch(seconds) {
      const out = [];
      let [side, since] = [0, 0];
      for (let i = 0; i < seconds * 10; i++) {
        game.time.advance(0.1);
        const at = game.room.watched;
        const now = at ? Math.sign(at[0] - game.gotchii.center().x) : 0;
        since = now === side ? since + 0.1 : 0;
        side = now;
        out.push({ side, since, ...birds.eyes() });
      }
      return out;
    },
  };
  return null;
};
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const say = (what) => `${size.join('x')} ${what}`;
  const h = await launch({ size, query: 'footsteps=0&effects=0&mode=right&scene=window&vision=full&fresh=1' });
  const g = h.game;
  try {
    await g(install);

    // --- He watches them, with his eyes, on the side where they are; and not all the time ---
    const seen = await g(() => (birds.fresh(), birds.watch(150)));
    const settled = (side) => seen.filter((s) => s.side === side && s.since > 2);
    const [left, right, idle] = [settled(-1), settled(1), settled(0)];
    const eyes = { left: mean(left.map(({ x }) => x)), right: mean(right.map(({ x }) => x)), up: mean([...left, ...right].map(({ y }) => y)), idle: mean(idle.map(({ y }) => y)) };
    const share = seen.filter(({ side }) => side).length / seen.length;
    const note = Object.fromEntries(Object.entries({ ...eyes, share }).map(([k, v]) => [k, +v.toFixed(2)]));
    assert(left.length > 40 && right.length > 40 && idle.length > 40, JSON.stringify([left.length, right.length, idle.length]));
    assert(eyes.right - eyes.left > 0.5 && eyes.up > eyes.idle + 0.2 && share > 0.3 && share < 0.85, JSON.stringify(note));
    passed(say('he looks at the birds, now and then'), note);

    // --- What it looks like ---
    for (const side of [-1, 1]) {
      await g((game, side) => {
        for (let i = 0, since = 0; i < 1500 && since < 2.5; i++) {
          game.time.advance(0.1);
          const at = game.room.watched;
          since = at && Math.sign(at[0] - game.gotchii.center().x) === side && Math.abs(at[0]) < 40 ? since + 0.1 : 0;
        }
      }, side);
      for (const renderer of ['stable', 'classic']) {
        await g((game, renderer) => (game.pipeline.setRenderer(renderer), game.time.advance(0.02), null), renderer);
        await h.shot(`birds-${side < 0 ? 'left' : 'right'}-${renderer}${tag}`);
      }
    }

    // --- What is near him goes first ---
    const near = await g((game) => {
      const { update } = game.objects;
      const { center } = game.gotchii;
      game.objects.update = function (dt) {
        update.call(this, dt);
        game.gotchii.watch(center().add({ x: 0, y: -8, z: 12 }));
      };
      const most = Math.max(...birds.watch(40).slice(30).map(({ y }) => y));
      game.objects.update = update;
      return most;
    });
    assert(near < eyes.up - 0.2, `${near}`);
    passed(say('what is near him goes first'), { near: +near.toFixed(2) });

    // --- Not when there is nothing to see, or he cannot ---
    const never = await g(async (game) => {
      const out = {};
      const watched = () => birds.watch(25).filter(({ side }) => side).length;
      birds.fresh();
      game.clock.setTime(23);
      out.night = watched();
      birds.fresh();
      game.sound.set('storm', true);
      out.storm = watched();
      game.sound.set('storm', false);
      game.sound.set('birds', false);
      out.quiet = watched();
      birds.fresh();
      game.gotchii.flip(true);
      out.insideOut = watched();
      birds.fresh();
      await game.scenes.goTo('desk', { fade: 0 });
      out.desk = watched();
      await game.scenes.goTo('window', { fade: 0 });
      return out;
    });
    assert.deepEqual(never, { night: 0, storm: 0, quiet: 0, insideOut: 0, desk: 0 });
    passed(say('not at night, in a storm, without them, inside-out, or at the desk'));

    // --- A hand that moves fast, by the pointer, and one that does not ---
    const fright = await g((game) => {
      /** From here to there on the screen in so many seconds; the fastest the hand got. */
      const sweep = (a, b, seconds) => {
        const [p, q] = [a, b].map((at) => game.debug.screenOf(at));
        let fastest = 0;
        const n = Math.round(seconds * 60);
        for (let i = 1; i <= n; i++) {
          game.debug.pointer('move', p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n);
          game.time.advance(1 / 60);
          fastest = Math.max(fastest, game.hands.right.velocity.length());
        }
        return Math.round(fastest);
      };
      const wide = innerWidth > 500 ? 24 : 10;
      const all = () => {
        birds.fresh();
        for (let i = 0; i < 600 && birds.there() < 3; i++) game.time.advance(0.1);
        game.debug.moveTo([-wide, 0, 14]);
        game.time.advance(1);
        for (const o of birds.flock) if (!o.visible) return false;
        return true;
      };
      const out = {};
      for (let i = 0; i < 20 && !all(); i++);
      out.slow = sweep([-wide, 0, 14], [wide, 0, 14], 0.8);
      game.time.advance(0.8);
      out.stay = birds.there();
      // A tap: the hand jumps to the finger, across the board.
      for (let i = 0; i < 20 && !all(); i++);
      const far = game.debug.screenOf([wide > 20 ? 6 : wide, 0, 14]);
      game.debug.pointer('move', far.x, far.y);
      game.time.advance(0.7);
      out.tapped = birds.there();
      const taken = game.objects.get('globe');
      game.debug.click('globe');
      game.time.advance(0.7);
      out.held = taken.heldBy.length;
      // They come and go by themselves too: what counts is that some are still there.
      out.still = birds.there();
      for (let i = 0; i < 20 && !all(); i++);
      out.before = birds.there();
      out.fast = [sweep([-wide, 0, 14], [wide, 0, 14], 0.12), sweep([wide, 0, 14], [-wide, 0, 14], 0.12), sweep([-wide, 0, 14], [wide, 0, 14], 0.12)];
      game.time.advance(0.7);
      out.watches = !!game.room.watched;
      return out;
    });
    await h.shot(`birds-fright${tag}`);
    Object.assign(fright, await g((game) => {
      game.time.advance(2.6);
      const gone = birds.there();
      let back = 0;
      while (birds.there() < 2 && back < 60) (game.time.advance(0.5), (back += 0.5));
      return { gone, back };
    }));
    assert(fright.slow < 90 && fright.stay >= 2 && fright.tapped >= 2 && fright.held === 1 && fright.still >= 1 && fright.before === 3 && Math.max(...fright.fast) > 100 && fright.watches, JSON.stringify(fright));
    assert(fright.gone === 0 && fright.back > 6 && fright.back < 30, JSON.stringify(fright));
    passed(say('a fast hand and they are gone, an ordinary one and they stay'), fright);
    assert.deepEqual(await g((game) => game.debug.errors), []);
  } finally {
    await h.close();
  }
}
console.log('check-birds ok');
