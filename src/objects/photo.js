import * as THREE from 'three';
import { INKS } from '../util/inks.js';
import { clamp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { isStuck, ON_GLASS } from './onGlass.js';
import { BARE as EMPTY, CARD, isPicture, pixelsOf } from '../game/photos.js';
import { flatSheet } from './sheet.js';

/** The photos of the instant camera (ARCHITECTURE §9.8): a fixed number of them, each is on the desk once it was taken. */

/** How many can be kept. */
export const PHOTOS = 12;
/** The picture, texels each way. (The whole card, `CARD`: with its borders, as wide as the picture's place says.) */
export const PICTURE = 32;
const CORNER = [4, 4];
/** One texel, cm: about one pixel of the game on the table. */
const TEXEL = 0.175;
const HALF = CARD.map((n) => (n * TEXEL) / 2);
const THICK = 0.3;

/** Seconds until the picture is all there; a shake brings it on by this much of it; seconds that a shake is seen. */
const DEVELOPS = 14;
const SHAKE = { gains: 0.14, time: 0.4 };
/** The picture comes in so many steps. */
const STAGES = 24;
/** cm that it still has to come out at the start, and how long that takes, s. */
const SLIDE = { from: 6.1, time: 1.1 };
/** "Throw it away" has to be pressed twice, the second time within so long, s. */
const SURE = 3;
/** In the hand it is tilted to the player's eye, degrees. */
const TILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(52));

const PAPER = [240, 234, 220];
const UNSEEN = [92, 104, 98];
const ink = INKS.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));

/** The face of a photo; `show` paints it when something changed. */
function cardFace() {
  const map = pixelTexture({ size: CARD, draw: (put) => put(0, 0, '#f0eadc', ...CARD) });
  const g = map.image.getContext('2d');
  const image = g.createImageData(...CARD);
  let shown = '';
  let known = null;
  let pixels = null;
  return {
    map,
    show(picture, seen, marks) {
      const stage = Math.floor(seen * STAGES);
      const key = [stage, marks].join();
      if (key === shown && picture === known) return;
      if (picture !== known) pixels = picture ? pixelsOf(picture) : null;
      [shown, known] = [key, picture];
      const t = stage / STAGES;
      for (let y = 0; y < CARD[1]; y++) {
        for (let x = 0; x < CARD[0]; x++) {
          const i = y * CARD[0] + x;
          const [px, py] = [x - CORNER[0], y - CORNER[1]];
          let c = PAPER;
          if (px >= 0 && py >= 0 && px < PICTURE && py < PICTURE) {
            c = UNSEEN;
            if (pixels) {
              const p = pixels[py * PICTURE + px];
              // First what is dark, as grey, then the rest, then the colours.
              const light = (p[0] * 0.3 + p[1] * 0.6 + p[2] * 0.1) / 255;
              const there = clamp((t * 1.7 - light * 0.5) / 0.9);
              const colour = clamp((t - 0.45) / 0.5);
              c = p.map((v, k) => UNSEEN[k] + (light * 255 + (v - light * 255) * colour - UNSEEN[k]) * there);
            }
          }
          if (marks[i] !== '.') c = ink[marks[i]];
          image.data.set([c[0], c[1], c[2], 255], i * 4);
        }
      }
      g.putImageData(image, 0, 0);
      map.needsUpdate = true;
    },
  };
}

function buildPhoto() {
  const face = cardFace();
  const card = new THREE.Group();
  const [w, d] = [HALF[0] * 2, HALF[1] * 2];
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, THICK - 0.02, d), worldMaterial({ color: '#d9d2c2' }));
  slab.position.y = -0.01;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, d), worldMaterial({ map: face.map }));
  front.rotation.x = -Math.PI / 2;
  front.position.y = THICK / 2;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, d - 1), worldMaterial({ color: '#2f2c35' }));
  back.rotation.x = Math.PI / 2;
  back.position.y = -THICK / 2 - 0.01;
  card.add(slab, front, back);
  const body = new THREE.Group().add(card);
  body.userData.show = ({ picture = null, seen = 1, marks = EMPTY, inside = 0, shaken = 0 }) => {
    face.show(picture, seen, marks);
    // Down in the camera: its foot is toward the player's side of it.
    card.position.z = inside;
    card.rotation.set(0.3 * shaken, 0, 0.22 * shaken);
  };
  return body;
}

function behave(game, it) {
  let picture = null;
  /** Laid down just now: the game says what is on it (src/views/three/tools.js). */
  let isNew = true;
  /** 0..1: how much of the picture has come. */
  let seen = 1;
  let marks = EMPTY;
  /** Coming out of the camera: seconds until it starts, and how much of the way is left, 1..0. */
  let waits = 0;
  let left = 0;
  let shaking = 0;
  /** Seconds left to say it again. */
  let sure = 0;
  const sheet = flatSheet(it, { half: HALF, texels: CARD, top: THICK / 2, pen: 2 });

  function go(dt) {
    seen = Math.min(1, seen + dt / DEVELOPS);
    it.drawable = seen === 1;
    shaking = Math.max(0, shaking - dt);
    sure = Math.max(0, sure - dt);
    if (waits > 0) waits -= dt;
    else left = Math.max(0, left - dt / SLIDE.time);
    it.actionKey = seen < 1 ? 'action.shake' : sure ? 'action.discard.sure' : 'action.discard';
  }

  return {
    thing: {
      drawable: false,
      meets: sheet.meets,
      surfacePoint: sheet.surfacePoint,
      /** Another photo may lie on it: a pile. Not while it is in the camera, in a hand, or on the mirror. */
      slots: { over: { open: () => !it.heldBy.length && it.slot !== 'camera.out' && !isStuck(it.slot) } },
      casts: () => !it.slot,
      setting: () => (isNew ? null : { picture, marks, isDeveloped: seen === 1 }),
      set(to) {
        picture = isPicture(to.picture, PICTURE) ? to.picture : null;
        marks = to.marks;
        if (to.isDeveloped) seen = 1;
        else if (seen === 1) seen = 0;
        isNew = false;
        go(0);
      },
    },
    draw(from, to, colour, near) {
      const next = it.drawable ? sheet.line(marks, from, to, colour, near) : null;
      marks = next ?? marks;
      return next !== null;
    },
    /** It comes out of the camera, after `wait` s. */
    eject(wait) {
      [waits, left] = [wait, 1];
    },
    actionKey: 'action.shake',
    action() {
      const say = (what) => game.events.emit('act', { id: it.id, what });
      if (seen < 1) {
        seen = Math.min(1, seen + SHAKE.gains);
        shaking = SHAKE.time;
        return say('shake');
      }
      if (!sure) return void (sure = SURE);
      say('tear');
      game.objects.discard(it.id);
    },
    held(dt) {
      go(dt);
      it.body.quaternion.multiply(TILT);
      left = 0;
    },
    idle: go,
    /** own: { picture }, just out of the camera, or { seen }, how far it was when it was saved. */
    lay(own) {
      isNew = !own?.picture;
      if (own?.picture) [picture, marks, seen] = [own.picture, EMPTY, 0];
      if (Number.isFinite(own?.seen)) seen = clamp(own.seen);
      waits = left = shaking = sure = 0;
      go(0);
    },
    save: () => (seen < 1 ? { seen: Math.floor(seen * 50) / 50 } : undefined),
    view: () => ({ picture, seen, marks, inside: SLIDE.from * left * left * (3 - 2 * left), shaken: shaking ? Math.sin(shaking * 38) * (shaking / SHAKE.time) : 0 }),
  };
}

const idOf = (n) => `photo-${n}`;
/** Lying on another one, each is a little askew. */
const askew = (n) => [-3, 2, -1, 3, -2, 1][n % 6];

/** `out`: how it sits in the camera. */
export const photos = (out) =>
  Array.from({ length: PHOTOS }, (_, i) => i + 1).map((n, _, all) => ({
    id: idOf(n),
    nameKey: 'object.photo',
    category: 'play',
    home: 'mirror',
    /** Not one of the objects of a place: the camera makes it (§9.8). */
    made: 'photo',
    sounds: 'photo',
    grab: {
      hands: 'one',
      pose: { one: 'pinch' },
      hold: { one: { offset: [-5.2, -1.2, -7.6], rotation: [0, 0, 0] } },
      depthBias: 0.6,
    },
    pickRadius: 5.2,
    rest: THICK / 2,
    footprint: { half: HALF, bulk: 1.5 },
    level: true,
    fits: [
      { slot: 'camera.out', where: [], ...out },
      ...ON_GLASS,
      ...all.filter((m) => m !== n).map((m) => ({ slot: `${idOf(m)}.over`, where: ['side'], at: [0, THICK, 0], turn: [0, askew(n), 0], pick: { at: [0, 0, 0], radius: 5.2 } })),
    ],
    build: buildPhoto,
    tip: [0, 0, 0],
    tipRadius: 0,
    needs: null,
    takes: null,
    gives: null,
    use: null,
    light: true,
    behave,
  }));
