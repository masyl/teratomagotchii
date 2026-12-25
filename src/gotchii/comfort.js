import { damp } from '../util/math.js';
import { CARE } from './careConfig.js';

/**
 * What lies around Gotchii and does him good (ARCHITECTURE §9.7), read from the slots in every frame: how settled he is, and how much
 * faster he rests. The numbers are in careConfig.js.
 */
export function createComfort(game) {
  const { slots } = game;

  /** The bottle against him, under his blanket with him, or beside him; and how it leaves him again. */
  function warm(dt, soothe) {
    const { warmth } = CARE.comfort;
    const bottle = game.interactables.get('bottle');
    const him = game.interactables.get('gotchii');
    const beside = () => bottle?.spot && !bottle.heldBy.length && him?.spot && !him.heldBy.length && Math.hypot(bottle.spot.x - him.spot.x, bottle.spot.z - him.spot.z) < warmth.near;
    const from = comfort.held > 0.1 ? 'held' : slots.guest('gotchii.under') || slots.guest('gotchii.pocket') ? 'under' : beside() ? 'beside' : null;
    const { to, rate } = warmth[from] ?? { to: 0, rate: 0 };
    if (comfort.heat < to) {
      comfort.heat = Math.min(to, comfort.heat + rate * dt);
    } else comfort.heat = Math.max(to, comfort.heat - (comfort.hidden || slots.guest('gotchii.bag') || slots.guest('gotchii.sock') ? warmth.coolsCovered : warmth.cools) * dt);
    if (from) soothe({ state: 'warmth', amount: warmth.soothes * to * dt, by: 'bottle' });
    comfort.hot = comfort.heat > warmth.hot && from === 'held' ? comfort.hot + dt : 0;
    comfort.sweat = damp(comfort.sweat, comfort.hot > warmth.bearable ? 1 : 0, 0.8, dt);
    comfort.held = 0;
  }

  /** The rabbit: company beside him, wherever he sits; a rival on his head. */
  function rabbit(dt, soothe) {
    const { near, soothes, onTop } = CARE.comfort.rabbit;
    const it = game.interactables.get('rabbit');
    const him = game.interactables.get('gotchii');
    const rival = !!it && it.slot === 'gotchii.top';
    comfort.sulk = damp(comfort.sulk, rival && !it.falling ? 1 : 0, rival ? 1.6 : 3, dt);
    comfort.company = null;
    if (it && !it.slot && !it.falling && !it.heldBy.length && him && !him.heldBy.length) {
      const [dx, dz] = ['x', 'z'].map((k) => it.object3D.position[k] - him.object3D.position[k]);
      const far = Math.hypot(dx, dz);
      if (far < near) comfort.company = { x: dx / far, z: dz / far };
    }
    for (const [state, rate] of Object.entries(rival ? onTop : comfort.company ? soothes : {})) soothe({ state, amount: rate * dt, by: 'rabbit' });
  }

  /** The pillow, stood up right beside him or behind him: he leans on it. */
  function walled(dt, soothe) {
    const { near, aside, soothes } = CARE.comfort.wall;
    const it = game.interactables.get('pillow');
    const him = game.interactables.get('gotchii');
    const wall = him?.spot && !him.heldBy.length ? it?.wall?.() : null;
    comfort.wall = null;
    if (!wall) return;
    const [dx, dz] = [wall.x - him.spot.x, wall.z - him.spot.z];
    const lies = Math.abs(Math.sin(wall.yaw)) < 0.5; // along x: behind or before him
    const [far, off] = lies ? [dz, dx] : [dx, dz];
    if (Math.abs(far) > near || Math.abs(off) > aside) return;
    comfort.wall = { x: lies ? 0 : Math.sign(far), z: lies ? Math.sign(far) : 0, at: { x: dx, z: dz, lies }, side: lies ? (far < 0 ? 'behind' : 'before') : far < 0 ? 'left' : 'right' };
    for (const [state, rate] of Object.entries(soothes)) soothe({ state, amount: rate * dt, by: 'pillow' });
  }

  /** The lullaby. */
  function listen(dt, soothe) {
    const { droop: [first, last], soothes, muffled } = CARE.comfort.music;
    const music = (comfort.music = game.interactables.get('musicbox')?.playing?.() ?? null);
    comfort.lull = damp(comfort.lull, music ? 1 : 0, music ? 1.2 : 0.8, dt);
    // Heavier as it slows, and they stay so for a while after the last note.
    const heavy = music ? Math.min(0.85, (first + (last - first) * (1 - music.pace)) * (music.muffled ? 1.25 : 1)) : comfort.tucked ? CARE.comfort.tuck.lids : 0;
    comfort.drowsy = damp(comfort.drowsy, heavy, heavy > comfort.drowsy ? 0.9 : 0.25, dt);
    if (music) for (const [state, rate] of Object.entries(soothes)) soothe({ state, amount: rate * (music.muffled ? muffled : 1) * dt, by: 'musicbox' });
  }
  /** The snow in the globe: `snowing`, as much of it as he sees in this frame. */
  function gaze(dt) {
    comfort.snow = damp(comfort.snow, comfort.snowing, comfort.snowing > comfort.snow ? 1.2 : 0.8, dt);
    comfort.snowing = 0;
  }
  const comfort = {
    /** 0..1, slow: he breathes slowly, his lids are heavy, he does not twitch. */
    settled: 0,
    /** 0..1: how far what covers all of him is over him. */
    veil: 0,
    /** The same for what lies over his head. */
    top: 0,
    /** 0..1: how warm his skin is. He goes pink with it. */
    heat: 0,
    /** 0..1: how much he sweats. */
    sweat: 0,
    /** All of him is under something. */
    get hidden() {
      return !!slots.guest('gotchii.cover');
    },
    /** He sits on the pillow. */
    get seated() {
      return game.interactables.get('gotchii')?.slot === 'pillow.seat';
    },
    /** Under the blanket on the pillow. */
    get nested() {
      return comfort.hidden && comfort.seated;
    },
    /** Under the blanket, that is over the pillow against him too: where that stands from him, { x, z, lies }, or null. */
    get fort() {
      return comfort.hidden && comfort.wall ? comfort.wall.at : null;
    },
    /** Multiplies how fast fatigue falls while he is inside-out. */
    get rest() {
      const { covered, nest } = CARE.comfort.rest;
      return comfort.nested || comfort.fort ? nest : comfort.hidden ? covered : 1;
    },
    /** Seconds that he has been too warm. */
    hot: 0,
    /** The pillow stands against him: which way, { x, z } of length 1, and `side`; or null. */
    wall: null,
    /** Whether it is between him and `from` (world), a place no higher than its top. */
    shields(from) {
      const him = game.interactables.get('gotchii');
      if (!comfort.wall || !him?.spot) return false;
      const [dx, dz] = [from.x - him.spot.x, from.z - him.spot.z];
      const { above, cosine } = CARE.comfort.wall;
      return (dx * comfort.wall.x + dz * comfort.wall.z) / (Math.hypot(dx, dz) || 1) > cosine && from.y - him.object3D.position.y < above;
    },
    /** The rabbit sits beside him: which way, { x, z } of length 1, or null. */
    company: null,
    /** 0..1: how much he minds what sits on his head. */
    sulk: 0,
    /** What the music box plays now, or null; 0..1: how far he is in it; 0..1: how low his lids hang from it. */
    music: null,
    lull: 0,
    /** 0..1: how much snow comes down in the globe before him, now and as it is on his mind. */
    snowing: 0,
    snow: 0,
    drowsy: 0,
    /** The light in his face in this frame, and how much he squints from it, 0..1. */
    dazzle: 0,
    glare: 0,
    /** The blanket is around him, both ends tucked in. */
    get tucked() {
      return !!slots.guest('gotchii.top')?.tucks?.();
    },
    /** Fatigue that goes by itself, awake or not, per second. */
    get lulls() {
      const { rests, muffled } = CARE.comfort.music;
      return (comfort.music ? rests * (comfort.music.muffled ? muffled : 1) : 0) + CARE.comfort.snow.rests * comfort.snow;
    },
    /** The bottle is held against him in this frame, `amount` 0..1 of it. */
    held: 0,
    /** `soothe`: what would change his warmth and mood. */
    update(dt, soothe) {
      const head = slots.guest('gotchii.top');
      const cover = slots.guest('gotchii.cover');
      warm(dt, soothe);
      rabbit(dt, soothe);
      walled(dt, soothe);
      listen(dt, soothe);
      gaze(dt);
      comfort.glare = damp(comfort.glare, comfort.dazzle, comfort.dazzle > comfort.glare ? 9 : 2.5, dt);
      comfort.dazzle = 0;
      const around = [slots.guest('gotchii.under') ?? slots.guest('gotchii.pocket'), cover ?? head, comfort.seated && game.interactables.get('pillow')].filter((it) => it && CARE.comfort.by[it.id]);
      const goal = Math.max(comfort.tucked ? CARE.comfort.tuck.settles : 0, comfort.wall ? CARE.comfort.wall.settles : 0, comfort.company ? CARE.comfort.rabbit.settles : 0, comfort.music ? CARE.comfort.music.settles : 0, CARE.comfort.snow.settles * comfort.snow, ...around.map(({ id }) => CARE.comfort.by[id].settles));
      comfort.settled = damp(comfort.settled, goal, goal > comfort.settled ? CARE.comfort.settling : CARE.comfort.waking, dt);
      comfort.veil = damp(comfort.veil, cover && !cover.falling ? 1 : 0, 14, dt);
      comfort.top = damp(comfort.top, head ? 1 : 0, 12, dt);
      for (const { id } of around) for (const [state, rate] of Object.entries(CARE.comfort.by[id].soothes)) soothe({ state, amount: rate * dt, by: id });
    },
    /** For a reload, and a reset: 0. */
    setHeat(heat) {
      Object.assign(comfort, { heat, hot: 0, sweat: 0, held: 0 });
    },
    /** A reset: nothing of what he heard, saw or minded is still on his mind. */
    forget() {
      Object.assign(comfort, { sulk: 0, lull: 0, drowsy: 0, snow: 0, glare: 0, settled: 0 });
    },
    /** Something cool on his skin takes this much of his heat. */
    cool(amount) {
      comfort.heat = Math.max(0, comfort.heat - amount);
      comfort.hot = 0;
    },
    /** Something hot on his skin. */
    toast(amount) {
      comfort.heat = Math.min(1, comfort.heat + amount);
    },
    /** As if it had always been so (a reload). */
    wake() {
      comfort.settled = 0;
    },
  };
  return comfort;
}
