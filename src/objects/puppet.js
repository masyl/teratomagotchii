import * as THREE from 'three';
import { byCm, group, mesh } from './builders.js';
import { holdBy } from './defs.js';
import { quaternionToFacing } from '../rig/skeleton.js';
import { clamp, damp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { worldMaterial } from '../util/pixelTexture.js';

/**
 * The sock on one of Toma's hands (docs/SCENES.md part 5.2, release 4.3; ARCHITECTURE §9.11): a puppet with a mind of its own. The player drives the
 * other hand; this one turns to Gotchii, talks, listens, teases him, and looks at what the other hand does.
 */

/** In the hand as a puppet: its x along the fingers, its y out of the back of the hand. The hand is behind the cloth: the depth it is drawn nearer by, cm. */
export const ON_HAND = { hold: { one: holdBy({ at: [0, 0, 0], x: [0, 1, 0], up: [0, 0, 1] }) }, depthBias: -3.5 };

/** The fingers are the upper jaw, the thumb the lower one. */
const flex = (mcp, pip, dip) => ({ mcp: [mcp, 0, 0], pip: [pip, 0, 0], dip: [dip, 0, 0] });
const fingers = (how) => Object.fromEntries(['index', 'middle', 'ring', 'pinky'].flatMap((name) => Object.entries(how).map(([joint, angles]) => [`${name}_${joint}`, angles])));
const POSE = { id: 'puppet', root: [-90, 0, 0], hotspot: 'palm_center', joints: { ...fingers(flex(2, 4, 4)), thumb_cmc: [23, -41, 0] } };
const THUMB = { shut: [23, -41, 0], open: [38, -41, 0] };

/** Where the wrist is, and where the lower jaw turns, in its frame, cm; how far that opens, rad. */
const WRIST = new THREE.Vector3(-4.8, 1.7, 0);
const HINGE = [-0.6, -1.7, 0];
const GAPE = 0.5;

/** A round thing along x: `rows` of [x, middle y, half width, up, down], closed at both ends; `along` cm of cloth from v = 0 to 1. */
function loft(rows, material, sides = 14) {
  const position = [];
  const uv = [];
  const index = [];
  const [first, last] = [rows[0][0], rows.at(-1)[0]];
  rows.forEach(([x, y, wide, up, down], r) => {
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      position.push(x, y + Math.sin(a) * (Math.sin(a) > 0 ? up : down), Math.cos(a) * wide);
      uv.push((s / sides) * 4, (x - first) / (last - first));
      if (r < rows.length - 1 && s < sides) {
        const i = r * (sides + 1) + s;
        index.push(i, i + 1, i + sides + 1, i + 1, i + sides + 2, i + sides + 1);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(geometry, material);
}

/** `cloth`: { head, jaw, sleeve, heel }, materials with the knitting along v. → { all, show({ open, from (its frame): where the hand comes from }) } */
export function buildPuppet(cloth) {
  const dark = worldMaterial({ color: '#2a2320' });
  const red = worldMaterial({ color: '#a23a4a' });
  const white = worldMaterial({ color: '#efe6d2' });
  const blue = worldMaterial({ color: '#4a6fa8' });

  const head = loft([[-6, 1.4, 4.2, 3, 3], [-3.5, 1.7, 5.2, 3.7, 3.2], [0, 1.9, 5.9, 4.3, 3.2], [4, 1.8, 6.1, 4.4, 3], [8, 1.3, 5.9, 3.9, 2.7], [11, 0.6, 5, 3, 2.2], [13, 0.1, 3.4, 2, 1.6], [13.9, -0.1, 1.4, 0.9, 0.8], [14, -0.1, 0.02, 0.02, 0.02]], cloth.head);
  // The roof of the mouth, a little below the cloth.
  const roof = mesh(byCm(new THREE.CircleGeometry(1, 12).rotateX(Math.PI / 2).scale(6, 1, 4.6), 4), red, [6.4, -1.75, 0]);
  const jaw = group(
    loft([[-3, -0.4, 3.6, 1, 2], [0, -0.7, 5, 1.1, 2.6], [4, -0.9, 5.2, 0.9, 2.8], [8, -0.8, 4.6, 0.7, 2.4], [10.6, -0.6, 3.2, 0.5, 1.6], [11.8, -0.5, 1.2, 0.3, 0.7], [11.9, -0.5, 0.02, 0.02, 0.02]], cloth.jaw),
    mesh(byCm(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2).scale(5, 1, 3.7), 4), red, [5.6, 0.32, 0]),
  );
  jaw.position.set(...HINGE);
  const heel = mesh(byCm(new THREE.IcosahedronGeometry(4.7, 2).scale(1, 0.95, 1.02), 4), cloth.heel, WRIST.toArray());
  // The corners of its mouth: cloth from one jaw to the other.
  const cheeks = mesh(byCm(new THREE.IcosahedronGeometry(1, 2).scale(4.4, 3.4, 5.3), 4), cloth.heel.clone(), [-1.6, -1.6, 0]);
  cheeks.material.map = cloth.head.map;
  // From the wrist down the arm, along its own −x.
  const sleeve = group(
    loft([[-13, 0, 5.1, 5.1, 5.1], [-12.6, 0, 5.3, 5.3, 5.3], [-10.4, 0, 5.1, 5.1, 5.1], [-10, 0, 4.7, 4.7, 4.7], [-5, 0, 4.5, 4.5, 4.5], [0.6, 0, 4.4, 4.4, 4.4]], cloth.sleeve),
  );
  sleeve.position.copy(WRIST);

  // Two buttons that do not match, and the hole in the toe for a nose.
  const button = (radius, material, at) => {
    const disc = mesh(new THREE.CylinderGeometry(radius, radius, 0.7, 9), material);
    const holes = [-1, 1].map((s) => mesh(new THREE.BoxGeometry(radius * 0.36, 0.2, radius * 0.36), dark, [0, 0.36, s * radius * 0.36]));
    const eye = group(disc, ...holes);
    eye.position.set(...at);
    return eye;
  };
  const eyes = [button(1.85, white, [6.6, 4.9, -2.9]), button(1.45, blue, [6.9, 4.8, 2.9])];
  eyes.forEach((eye, i) => eye.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.62, 0.72, i ? 0.32 : -0.32).normalize()));
  const nose = mesh(new THREE.IcosahedronGeometry(1.05, 1).scale(0.7, 0.9, 1.1), dark, [13.5, 0.7, 0]);

  const all = group(head, roof, jaw, cheeks, heel, sleeve, ...eyes, nose);
  const down = new THREE.Vector3(-1, 0, 0);
  const way = new THREE.Vector3();
  return {
    all,
    show({ open = 0, from = null }) {
      jaw.rotation.z = -GAPE * open;
      if (from) sleeve.quaternion.setFromUnitVectors(down, way.copy(from).sub(WRIST).normalize());
    },
  };
}

/** Where it stands: its palm this far from his middle, cm, and this much higher; to its own side as far as the picture has room. */
const STAND = { far: 26, aside: 21, room: 0.56, up: 3.5 };
/** Over what lies there: from its palm down to its open jaw, cm; how steeply a hand is led up beside a thing (as in separation.js); where along it this is looked at, from the palm. */
const CLEAR = { below: 7.5, slope: 2, along: [-6, -1, 4, 9, 13], wide: 5 };
/** It has not looked at the player for this long: it does now, s. What it does with itself: how long each lasts, s. `talk` is as long as its phrase. */
const SHOWS = 14;
const TIMES = { look: [0.8, 1.8], listen: [1.6, 2.6], player: [1.1, 1.8], work: [1, 1.8], tease: [1.3, 1.3] };
/** A phrase: how many syllables, and s from one to the next. */
const PHRASE = { of: [3, 7], every: [0.13, 0.24] };
/** Teasing it goes this far to him, cm. */
const TEASE = 8;
/** How fast it turns and goes, 1/s. */
const TURNS = 6;
const GOES = 5;

const UP = new THREE.Vector3(0, 1, 0);

/** Its mind. `say(what)` emits an `act`. */
export function createPuppet(game, it, say) {
  const rng = mulberry32(431);
  const between = ([a, b]) => a + (b - a) * rng();
  let side = null;
  let does = 'look';
  let left = 0;
  /** Seconds to its next syllable, how many are left, and how far its mouth is open. */
  let next = 0;
  let words = 0;
  let open = 0;
  let mouth = 0;
  let time = 0;
  let touched = false;
  /** When it last looked at the player. */
  let seen = 0;
  const at = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const look = new THREE.Vector3();
  const looks = new THREE.Vector3();
  const him = new THREE.Vector3();
  const face = new THREE.Vector3();
  const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const basis = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const from = new THREE.Vector3();
  const facing = [0, 0, 0];
  let fresh = true;

  const other = () => (side === 'left' ? 'right' : 'left');
  const gotchii = () => game.interactables.get('gotchii');
  /** He sees and hears it. */
  const awake = () => !!gotchii() && !game.gotchii.hidden && !game.gotchii.flipped && !game.gotchii.blind && !game.gotchii.asleep;
  /** What the player's hand works on now. */
  const busy = () => !!(game.controls.working(other()) || game.controls.touching(other()));

  function begin(what) {
    does = what;
    touched = false;
    if (what === 'player') seen = time;
    if (what === 'talk') {
      words = Math.round(between(PHRASE.of));
      next = 0.1;
      left = Infinity;
    } else left = between(TIMES[what]);
  }

  /** One thing after the other: it says something, he gets to answer, now and then it does something else. */
  function choose() {
    if (!awake()) return begin(rng() < 0.6 ? 'look' : 'player');
    if (does === 'talk') {
      game.gotchii.answer();
      return begin('listen');
    }
    if (busy() && does !== 'work' && rng() < 0.7) return begin('work');
    if (time - seen > SHOWS) return begin('player');
    const r = rng();
    begin(r < 0.55 || does === 'work' ? 'talk' : r < 0.75 ? 'tease' : r < 0.88 ? 'player' : 'look');
  }

  function stands() {
    const { camera } = game;
    const s = side === 'left' ? -1 : 1;
    if (gotchii()) him.copy(game.gotchii.center());
    else him.set(0, 7, 0);
    const half = him.distanceTo(camera.position) * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    const aside = Math.min(STAND.aside, half * STAND.room);
    goal.set(him.x + s * aside, him.y + STAND.up, him.z + Math.sqrt(STAND.far ** 2 - aside ** 2));
    // It is never quite still.
    goal.x += 0.5 * Math.sin(time * 1.3);
    goal.y += 0.5 * Math.sin(time * 1.9 + 1) + (does === 'talk' ? 0.9 * mouth : does === 'listen' ? 0.6 * Math.max(0, Math.sin(time * 6)) : 0);
  }

  /** As high as it must be at `from`, turned to him, to pass over what lies on the table; else the hand would be held back from there, toward the player. */
  function over(from) {
    const [dx, dz] = [him.x - from.x, him.z - from.z];
    const far = Math.hypot(dx, dz) || 1;
    let high = -Infinity;
    for (const thing of game.objects.list) {
      if (thing.heldBy.length || thing.slot || !thing.spot) continue;
      const { half: [hx, hz], middle = 0 } = thing.footprint;
      const { x: tx, z: tz } = thing.object3D.position;
      for (const along of CLEAR.along) {
        const gap = Math.hypot(from.x + (dx / far) * along - tx, from.z + (dz / far) * along - tz) - Math.max(hx, hz) - CLEAR.wide;
        high = Math.max(high, 2 * middle + CLEAR.below - CLEAR.slope * Math.max(0, gap));
      }
    }
    return high;
  }

  /** What the hand does in this frame: its intent (src/input/sources.js). */
  function sample(dt) {
    time += dt;
    left -= dt;
    if (left <= 0) choose();
    stands();
    look.copy(him);
    const back = game.hands[other()].at;
    if (does === 'player') look.copy(game.camera.position).setY(him.y + 14);
    else if (does === 'work') look.copy(back);
    else if (does === 'tease') {
      const near = Math.sin(clamp(1 - left / TIMES.tease[0]) * Math.PI * 3) ** 2;
      goal.lerp(him, (TEASE * near) / STAND.far);
      if (near > 0.8 && !touched && awake()) {
        touched = true;
        game.gotchii.play({ point: at.clone(), strength: 0.7, tires: 0, dt, by: it.id });
        say('nibble');
      }
      if (near < 0.2) touched = false;
      mouth = damp(mouth, near > 0.5 ? 0 : 0.8, 18, dt);
    }
    if (does === 'talk') {
      next -= dt;
      if (next <= 0 && words > 0) {
        words -= 1;
        mouth = 0.55 + 0.45 * rng();
        next = between(PHRASE.every);
        say('say');
      } else if (next <= 0) left = 0;
      mouth = Math.max(0, mouth - dt * 5.5);
    } else if (does !== 'tease') mouth = damp(mouth, 0, 12, dt);
    open = damp(open, mouth, 26, dt);

    // Over what lies there; over the player's hand the separation lifts it (src/input/separation.js).
    goal.y = Math.max(goal.y, over(goal));
    if (fresh) {
      at.copy(game.hands[side].at);
      looks.copy(look);
      fresh = false;
    }
    at.lerp(goal, 1 - Math.exp(-GOES * dt));
    looks.lerp(look, 1 - Math.exp(-TURNS * dt));

    // The hand turned so that its fingers point there and its back is up: in the frame of the right one, that the left one mirrors.
    const s = side === 'left' ? -1 : 1;
    y.subVectors(looks, at);
    y.y = clamp(y.y - 1.5, -9, 5);
    y.normalize();
    y.x *= s;
    z.copy(UP).addScaledVector(y, -y.y).normalize();
    z.x += 0.12 * Math.sin(time * 1.1);
    x.crossVectors(y, z).normalize();
    z.crossVectors(x, y);
    quaternionToFacing(turn.setFromRotationMatrix(basis.makeBasis(x, y, z)), facing);
    const { shut, open: wide } = THUMB;
    return { active: true, point: at.clone(), part: { pose: POSE, facing, joints: { thumb_cmc: shut.map((v, i) => lerp(v, wide[i], open)) } } };
  }

  return {
    /** The hand it is on, or null. */
    get side() {
      return side;
    },
    get does() {
      return side && does;
    },
    on(hand) {
      side = hand;
      fresh = true;
      seen = time;
      open = mouth = 0;
      begin('look');
      game.controls.setSource(side, game.controls.sources.script(sample));
      game.controls.forceMode(other(), `grab:${it.id}`);
    },
    off() {
      if (!side) return;
      game.controls.setSource(side, null);
      game.controls.forceMode(null, `grab:${it.id}`);
      side = null;
    },
    /** While it is on a hand, each frame: he looks at it when it looks at him. */
    update() {
      if (awake() && ['talk', 'tease', 'listen'].includes(does) && !busy()) game.gotchii.watch(it.object3D.localToWorld(face.set(8, 3, 0)));
    },
    view() {
      const { camera } = game;
      const [x, y, z] = game.config.hand.from;
      it.object3D.updateMatrixWorld(true);
      return { open, from: it.object3D.worldToLocal(camera.localToWorld(from.set(x * (side === 'left' ? -1 : 1), y, z))) };
    },
  };
}
