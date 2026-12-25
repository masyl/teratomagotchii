import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { CARE } from './careConfig.js';
import { createDabs } from './dabs.js';
import { HAIR } from './hairConfig.js';
import { direction } from './shape.js';

/**
 * What the menu "Hair" does to him (ARCHITECTURE §9.12): his hair grown, shaved with the razor, new patches from the cream, spots that the hair
 * removal cream makes bald for good, and his own hair back.
 * `gotchii.groom`. Where the hair is and how it looks: patches.js, hair.js. How he takes it is here: he holds very still under the razor on his hair, it
 * tickles on his skin, and the cream is cold. Nothing of it can hurt him.
 */

/** `him`: what of Gotchii's insides this needs (index.js): { object, dirAt, shape, comfort, blink(i, delay), gasp(amount), owe, why() }. */
export function createGroom(game, hair, him) {
  const { events } = game;
  const { patches } = hair;
  const { shape } = him;
  const rng = mulberry32(977);
  const dabs = createDabs(shape, sprouts);
  /** Those of the hair removal cream, cool blue. */
  const bares = createDabs(shape, clears, { color: '#a9d8f5', emissive: '#28414f' });
  him.object.add(dabs.group, bares.group);
  /** How still he holds, 0..1; the razor is on him in this frame. */
  let still = 0;
  let shorn = false;
  let tickleAt = 0;
  let time = 0;
  /** Hair that came off and has not fallen yet, 1: a whole patch. */
  let loose = 0;

  /** The cream is in: hair comes. */
  function sprouts(dir) {
    const what = patches.sprout(dir);
    if (!['new', 'larger', 'thicker'].includes(what.how)) return;
    // It itches: a little bump under it.
    shape.dent(dir, { dent: -0.6, width: 0.05, hold: 0.25 });
    him.blink(dir.x < 0 ? 0 : 1, 0.2);
    events.emit('felt', { how: 'sprout' });
  }

  /** The hair removal cream is in: what has its root there comes off, and never again. */
  function clears(dir) {
    const off = patches.bare(dir);
    shape.dent(dir, { dent: 0.35, width: 0.12, hold: 0.2 });
    him.blink(dir.x < 0 ? 0 : 1, 0.1);
    if (!off.length) {
      // Nothing there: it only tickles.
      shape.leanX.v -= Math.sign(dir.x || 1) * 1.2;
      shape.tall.v += 0.9;
      events.emit('felt', { how: 'tickle' });
      return;
    }
    shape.tall.v += 1;
    him.owe('tangle', (-CARE.scissors.tangle * off.length) / 6);
    const { tuft, tufts } = HAIR.remover;
    const count = Math.min(tufts, Math.ceil(off.length / tuft));
    for (let i = 0; i < count; i++) {
      const { anchor } = off[Math.floor(((i + 0.5) / count) * off.length)];
      game.objects?.tufts?.drop(him.object.localToWorld(anchor.position.clone()), { size: 1.1 });
    }
    events.emit('felt', { how: 'shed' });
  }

  const groom = {
    /** Why nothing of it can be done now: 'inside' (he is inside out), 'covered', or null. */
    get why() {
      return him.why();
    },
    get isLongest() {
      return patches.isLongest;
    },
    /** All his hair grows a step, before one's eyes → whether it can. */
    grow() {
      if (groom.why || patches.isLongest) return false;
      patches.growAll();
      shape.tall.v += 1.2;
      him.blink(0, 0.15);
      him.blink(1, 0.3);
      events.emit('act', { id: 'gotchii', what: 'grow' });
      return true;
    },
    /** The razor is on him at `point` (world) for `dt` → { cut: how much came off, tuft: how much of it falls now, or 0 }. */
    shave({ point, dt, by }) {
      if (groom.why || !(dt > 0)) return { cut: 0, tuft: 0 };
      const dir = him.dirAt(point);
      const level = patches.levelAt(dir);
      const cut = patches.shave(dir);
      shape.dent(dir, { dent: 0.45, width: 0.1, hold: 0.12 });
      if (level > 0 || cut) shorn = true;
      else if (time > tickleAt) {
        // On his bare skin it tickles.
        tickleAt = time + lerp(...HAIR.razor.tickles, rng());
        shape.leanX.v -= Math.sign(dir.x || 1) * 1.5;
        shape.tall.v += 1.1;
        him.blink(dir.x < 0 ? 0 : 1);
        events.emit('felt', { how: 'tickle' });
      }
      if (!cut) return { cut, tuft: 0 };
      him.owe('tangle', -CARE.scissors.tangle * cut);
      him.cut({ amount: HAIR.razor.dirt * cut, point, tool: by });
      loose += cut;
      if (loose < HAIR.razor.tuft) return { cut, tuft: 0 };
      const tuft = loose;
      loose = 0;
      return { cut, tuft };
    },
    /** Whether there is no hair on him at all. */
    get isBald() {
      return patches.none;
    },
    /** The spots that are bald for good: [{ at: [az, el], size (degrees) }]. */
    get bald() {
      return patches.bald;
    },
    /** What a dab of the hair removal cream at `point` would do: { how: 'bare', 'rub', or why nothing: 'inside' | 'covered' | 'eyes' | 'mouth' }. */
    planBare(point) {
      if (groom.why) return { how: groom.why };
      const dir = him.dirAt(point);
      return { how: bares.lies(dir) ? 'rub' : (patches.faceAt(dir) ?? 'bare') };
    },
    /** A dab of it on that very place → what `planBare` says of it. */
    dabBare({ point }) {
      const what = groom.planBare(point);
      if (what.how === 'bare') chill(bares, him.dirAt(point));
      return what;
    },
    /** What a dab at `point` would do: { how: 'new' | 'larger' | 'thicker', 'rub': there is one already, which is rubbed in, or why nothing: 'inside' | 'covered' | 'eyes' | 'mouth' | 'bald' | 'full' | 'thick' }. */
    plan(point) {
      if (groom.why) return { how: groom.why };
      const dir = him.dirAt(point);
      if (dabs.lies(dir)) return { how: 'rub' };
      const what = patches.plan(dir);
      // Those that are still sinking in take a place each.
      if (what.how === 'new' && patches.patches.length + dabs.count >= HAIR.patches) return { how: 'full' };
      return what;
    },
    /** A dab of cream on that very place → what `plan` says of it. */
    dab({ point }) {
      const what = groom.plan(point);
      if (!['new', 'larger', 'thicker'].includes(what.how)) return what;
      chill(dabs, him.dirAt(point));
      return what;
    },
    /** A hand, or the tube, moves `cm` over him at `point` → whether it rubs cream in. */
    rub: (point, cm) => [dabs, bares].filter((some) => some.count && some.rub(him.dirAt(point), cm)).length > 0,
    /** The three patches he was born with, as they were, also where he was bald; nothing else. */
    own() {
      dabs.clear();
      bares.clear();
      loose = 0;
      hair.hairdo.clear();
      hair.whole();
    },
    get isOwn() {
      return patches.isWhole && !groom.dabs && !hair.hairdo.state.some(({ style }) => style);
    },
    get still() {
      return still;
    },
    /** Whether that skin (world) is hair now, stubble, or bare: 'hair' | 'stubble' | 'skin'. */
    coat(point) {
      const level = patches.levelAt(him.dirAt(point));
      return level < 1 ? 'skin' : level < 3 ? 'stubble' : 'hair';
    },
    /**
     * Every patch that has hair, as docs/BODY.md tells a part of the kind `hair`: [{ at: [az, el], size, length, thick, when it is combed: comb, style, set, and where it has
     * bald spots: bald: [{ at, size }], sizes in cm }]; and how many dabs lie on him.
     */
    told: () => patches.told().flatMap((patch, i) => (patch ? [{ ...patch, ...hair.hairdo.told(i) }] : [])),
    get dabs() {
      return dabs.count + bares.count;
    },
    /** Every lock: { patch, long (1: as he was born with), dir: where its root is }. */
    locks: () => patches.locks.filter(({ gone }) => !gone).map(({ blotch, long, dir }) => ({ patch: blotch, long, dir: dir.toArray() })),
    /** How long the longest lock is, 1: as he was born with. */
    get longest() {
      return patches.longest;
    },
    /** For the checks and the address: see `ask`. */
    ask,
    save() {
      const made = patches.savePatches();
      const [lie, clear] = [dabs, bares].map((some) => some.list().map((dir) => dir.toArray().map((n) => +n.toFixed(3))));
      const { bald } = patches;
      return { ...(made && { patches: made }), ...(lie.length && { cream: lie }), ...(bald.length && { bald }), ...(clear.length && { remover: clear }) };
    },
    load(data) {
      dabs.clear();
      bares.clear();
      patches.load(data.locks, data.patches, data.bald);
      // What was still sinking in is in.
      for (const [list, sinks] of [[data.cream, patches.sprout], [data.remover, patches.bare]]) {
        if (Array.isArray(list)) for (const at of list) if (at?.length === 3 && at.every(Number.isFinite)) sinks(direction(0, 0).fromArray(at).normalize());
      }
    },
    update(dt) {
      time += dt;
      still += ((shorn ? 1 : 0) - still) * (1 - Math.exp(-(shorn ? 9 : 2.5) * dt));
      shorn = false;
      patches.update(dt);
      // Without a hair there is nothing to tangle.
      if (patches.none) him.owe('tangle', -1);
    },
    draw(dt, visible) {
      dabs.update(dt, visible);
      bares.update(dt, visible);
    },
  };

  /** A dab at `dir`: it is cold. */
  function chill(some, dir) {
    some.put(dir);
    him.gasp(0.7);
    him.blink(0, 0.03);
    him.blink(1, 0.1);
    shape.leanX.v -= dir.x * 1.6;
    shape.leanZ.v -= dir.z * 1.6;
    him.comfort.cool(HAIR.cream.cold);
    events.emit('felt', { how: 'cold' });
  }

  /**
   * Hair as a list of words says it, one after the other (`?hair=`): `stubble`, `half` (his left half shorn, as the player sees him), `long` (as long as it gets), a number
   * (every lock so many times as long as he was born with), `az/el` (a patch there, grown: `25/50`), `bald` (all of him, for good), `bald:az/el` (a spot there). `isAnew`: from his own hair, whatever he had.
   */
  function ask(words, isAnew = false) {
    if (isAnew && words.length) groom.own();
    for (const word of words) {
      const [az, el] = word.split('/').map(Number);
      if (word === 'bald') patches.bare(direction(0, 0), 180);
      else if (word.startsWith('bald:')) {
        const at = word.slice(5).split('/').map(Number);
        if (at.length === 2 && at.every(Number.isFinite)) patches.bare(direction(...at));
      } else if (word === 'stubble') patches.setAll(HAIR.stubble);
      else if (word === 'half') patches.setAll(HAIR.stubble, ({ dir }) => dir.x < -0.3);
      else if (word === 'long') patches.setAll(HAIR.grow.longest);
      else if (word.includes('/') && Number.isFinite(az) && Number.isFinite(el)) {
        const { index } = patches.sprout(direction(az, el));
        if (index !== undefined) patches.setAll(1, ({ blotch, seed }) => blotch === index && seed !== null);
      } else if (Number.isFinite(az)) patches.setAll(clamp(az, 0, HAIR.grow.longest));
      else console.warn(`[ttg] hair: "${word}" is not known`);
    }
  }
  return groom;
}
