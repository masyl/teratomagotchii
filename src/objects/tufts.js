import * as THREE from 'three';
import { MOST_TUFTS } from '../game/takeover.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';
import { MOTION } from './defs.js';

/**
 * Cut hair on the table (ARCHITECTURE §9.11): it falls around Gotchii, lies there, and is gone when it is wiped away,
 * with a bare hand pressed on the table or with a cloth, the sponge or the brush over it. The hand fan blows it about. Every place has its own;
 * it takes no squares.
 */

const MOST = MOST_TUFTS;
const WIPES = new Set(['wash', 'dry', 'brush']);
/** cm: how near a hand or a cloth has to pass. */
const NEAR = { hand: 3, tool: 3.6 };
/** How far from his middle it falls, cm. */
const FALLS = [8.2, 13];
/** The wind that moves it, cm/s, and the share of that speed it takes. */
const BLOWN = { from: 6, share: 0.35 };
/** The stream of the fan is as high as his middle: what lies feels its lower side as something this high does, cm. */
const LIFT = 6;
const WOOL = '#a8493a';

/** A few bent hairs, lying. */
function tuftGeometry() {
  const position = [];
  const rng = mulberry32(229);
  for (let i = 0; i < 6; i++) {
    const turn = i * 1.1 + rng() * 0.6;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const long = 0.9 + rng() * 0.6;
    const at = (along, aside, y) => [c * along - s * aside, y, s * along + c * aside];
    const bend = (rng() - 0.5) * 0.7;
    const [a, b, m, n, tip] = [at(-long * 0.7, -0.22, 0.05), at(-long * 0.7, 0.22, 0.05), at(0.1, bend - 0.28, 0.42), at(0.1, bend + 0.28, 0.42), at(long, 0, 0.05)];
    for (const three of [[a, m, b], [b, m, n], [m, tip, n]]) position.push(...three.flat());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createTufts(game) {
  const rng = mulberry32(233);
  const geometry = tuftGeometry();
  const hair = worldMaterial();
  const wool = worldMaterial({ color: WOOL });
  hair.side = wool.side = THREE.DoubleSide;
  /** What lies here: { x, z, yaw, size, wool, y, v, mesh }. */
  let here = [];
  /** Of the other places: id → plain lists. */
  let elsewhere = {};
  const air = new THREE.Vector3();
  const point = new THREE.Vector3();

  const inside = (x, z) => game.scenes.current.supportAt(x, z) !== null;
  function add({ x, z, yaw = 0, size = 1, wool: red = false }, y = 0) {
    if (here.length >= MOST) take(here[0]);
    const mesh = new THREE.Mesh(geometry, red ? wool : hair);
    mesh.name = 'tuft';
    game.world.add(mesh);
    const tuft = { x, z, yaw, size, wool: red, y, v: 0, mesh };
    here.push(tuft);
    place(tuft);
  }
  function place({ x, y, z, yaw, size, mesh }) {
    mesh.position.set(x, y + 0.03, z);
    mesh.rotation.y = yaw;
    mesh.scale.setScalar(size);
  }
  function take(tuft) {
    game.world.remove(tuft.mesh);
    here.splice(here.indexOf(tuft), 1);
  }
  const clear = () => [...here].forEach(take);
  const plain = () => here.map(({ x, z, yaw, size, wool: red }) => [...[x, z, yaw, size].map((v) => +v.toFixed(2)), red ? 1 : 0]);
  const lay = (list) => (list ?? []).forEach(([x, z, yaw, size, red]) => add({ x, z, yaw, size, wool: !!red }));

  /** Where something wipes now, world. */
  function* wiping() {
    for (const side of ['left', 'right']) {
      const it = game.controls.holding(side);
      if (!it) {
        const at = game.controls.touching?.(side);
        if (at) yield [at, NEAR.hand];
      } else if (WIPES.has(it.def?.use?.kind)) {
        const at = game.controls.over?.(side);
        if (at) yield [at, NEAR.tool];
      }
    }
  }

  game.events.on('scene:leave', ({ id }) => {
    elsewhere[id] = plain();
    clear();
  });
  game.events.on('scene', () => {
    lay(elsewhere[game.scenes.current.id]);
    delete elsewhere[game.scenes.current.id];
  });
  game.store.register('tufts', {
    version: 1,
    save: () => ({ at: game.scenes.current.id, here: plain(), elsewhere: Object.fromEntries(Object.entries(elsewhere).filter(([, list]) => list.length)) }),
    load({ at, here: list, elsewhere: others = {} }) {
      const all = { ...others, [at]: list };
      for (const some of Object.values(all)) if (!Array.isArray(some) || !some.flat().every(Number.isFinite)) throw new Error('not tufts');
      clear();
      elsewhere = all;
      lay(all[game.scenes.current.id]);
      delete elsewhere[game.scenes.current.id];
    },
  });

  return {
    /** Falls from `from` (world), around him. `size`: about 1; `wool`: a round of the hat. */
    drop(from, { size = 1, wool: red = false } = {}) {
      const middle = game.gotchii.center(point).clone();
      let [x, z] = [from.x, from.z];
      const out = Math.atan2(from.x - middle.x, from.z - middle.z);
      for (let i = 0; i < 12; i++) {
        // Not behind him, where nobody sees it, nor under what stands there.
        const turn = out * 0.7 + (rng() - 0.5) * (1.6 + i * 0.3);
        const far = FALLS[0] + rng() * (FALLS[1] - FALLS[0]);
        [x, z] = [middle.x + Math.sin(turn) * far, middle.z + Math.cos(turn) * far];
        if (inside(x, z) && !game.objects.list.some((it) => it.spot && Math.hypot(it.spot.x - x, it.spot.z - z) < Math.min(...it.footprint.half) + 1)) break;
      }
      if (!inside(x, z)) return;
      add({ x, z, yaw: rng() * Math.PI * 2, size: size * (0.8 + 0.4 * rng()), wool: red }, from.y);
    },
    /** The middle of the one that lies nearest to `at`, within `reach` cm across the table, or null. */
    near(at, reach) {
      let nearest = null;
      for (const { x, z, mesh } of here) {
        const far = Math.hypot(x - at.x, z - at.z);
        if (far < reach) [nearest, reach] = [mesh.position, far];
      }
      return nearest;
    },
    /** One by itself, that lies nowhere (the museum). */
    sample: (red = false) => new THREE.Mesh(geometry, red ? wool : hair),
    /** This place is clean again (Reset › Scene). */
    reset: clear,
    /** How many lie here. */
    get count() {
      return here.length;
    },
    state: plain,
    /** How many lie at each place: { desk: 3 }. */
    counts() {
      const all = Object.fromEntries(Object.entries(elsewhere).map(([id, { length }]) => [id, length]));
      const { id } = game.scenes.current;
      // (Between two places they are put by already.)
      all[id] = (all[id] ?? 0) + here.length;
      return all;
    },
    /** So many lie at that place, as the game has it: some more fall around him, or the first are gone. */
    make(id, count) {
      if (id !== game.scenes.current.id) {
        // They come down when somebody is there to see it.
        const list = (elsewhere[id] ??= []);
        if (list.length > count) list.splice(0, list.length - count);
        return list.length === count;
      }
      while (here.length > count) take(here[0]);
      for (let tries = 0; here.length < count && tries < 3 * MOST; tries++) this.drop(game.gotchii.center(point).clone().add(air.set((rng() - 0.5) * 6, 0, 2 + rng() * 3)));
      return here.length === count;
    },
    update(dt) {
      if (!here.length) return;
      hair.color.copy(game.gotchii.hairColour ?? hair.color);
      const fan = game.interactables.get('handfan');
      for (const tuft of [...here]) {
        if (tuft.y > 0) {
          // Hair floats down.
          tuft.v = Math.min(tuft.v + MOTION.gravity * 0.25 * dt, 28);
          tuft.y = Math.max(0, tuft.y - tuft.v * dt);
          tuft.yaw += dt * 3;
        }
        fan?.windAt?.(point.copy(tuft.mesh.position).setY(tuft.y + LIFT), air);
        if (fan && air.length() > BLOWN.from) {
          tuft.x += air.x * BLOWN.share * dt;
          tuft.z += air.z * BLOWN.share * dt;
          tuft.yaw += dt * 5;
          if (!inside(tuft.x, tuft.z)) {
            take(tuft); // over the edge
            continue;
          }
        }
        place(tuft);
      }
      for (const [at, near] of wiping()) {
        const swept = here.filter((tuft) => !tuft.y && Math.hypot(tuft.x - at.x, tuft.z - at.z) < near);
        swept.forEach(take);
        if (swept.length) game.events.emit('act', { id: 'tufts', what: 'sweep', by: 'player' });
      }
    },
  };
}
