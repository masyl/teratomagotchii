import * as THREE from 'three';
import { pixelTexture, repaint, worldMaterial } from '../util/pixelTexture.js';
import { print, textWidth } from '../util/pixelFont.js';
import { flatSheet } from './sheet.js';

/** The notes that come under the door (ARCHITECTURE §10.5): a fixed number of them, each is there from when it came until it is thrown away. */

/** How many can be kept, and how many different ones there are (`note.1` … in the strings). */
const NOTES = 6;
export const TEXTS = 8;
const SHEET = [44, 30];
const TEXEL = 0.25;
const HALF = SHEET.map((n) => (n * TEXEL) / 2);
const THICK = 0.24;
/** Letters are so many times as large as those of the pixel font. */
const SCALE = 2;
/** They start so many texels from the left: the thumb is on the right. */
const LEFT = 2;
/** It comes in for so long, s. */
const SLIDE = 0.9;
/** "Throw it away" has to be pressed twice, the second time within so long, s. */
const SURE = 3;
/** In the hand it is tilted to the player's eye. */
const TILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(52));

/** `text` in lines that fit on the sheet. */
function linesOf(text) {
  const lines = [];
  for (const word of text.split(' ')) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && textWidth(longer, SCALE) <= SHEET[0] - LEFT) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

function buildNote() {
  const map = pixelTexture({ size: SHEET, draw: (put) => put(0, 0, '#efe6cf', ...SHEET) });
  const [w, d] = [HALF[0] * 2, HALF[1] * 2];
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, THICK - 0.02, d), worldMaterial({ color: '#d8cdb2' }));
  slab.position.y = -0.01;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, d), worldMaterial({ map }));
  front.rotation.x = -Math.PI / 2;
  front.position.y = THICK / 2;
  const body = new THREE.Group().add(slab, front);
  let shown = null;
  body.userData.show = ({ text }) => {
    if (text === undefined || text === shown) return;
    shown = text;
    repaint(map, {
      seed: 5,
      draw(put, rng) {
        put(0, 0, '#efe6cf', ...SHEET);
        put(0, 0, '#dccfae', 1, SHEET[1]);
        for (let i = 0; i < 12; i++) put(rng() * SHEET[0], rng() * SHEET[1], '#e4d9bd', 1 + rng() * 3, 1);
        const lines = linesOf(text);
        lines.forEach((line, i) => print(put, line, LEFT, lines.length > 1 ? 6 + i * 13 : 10, '#26315f', SCALE));
      },
    });
  };
  return body;
}

function behave(game, it) {
  let says = 1;
  let slides = null; // { from, time }
  let sure = 0;
  const sheet = flatSheet(it, { half: HALF, texels: SHEET, top: THICK / 2, pen: 2 });
  const key = () => `note.${says}`;

  function idle(dt) {
    sure = Math.max(0, sure - dt);
    it.actionKey = sure ? 'action.discard.sure' : 'action.discard';
  }

  return {
    thing: {
      meets: sheet.meets,
      surfacePoint: sheet.surfacePoint,
      slots: { over: { open: () => !it.heldBy.length } },
    },
    /** The string key of what it says: the HUD shows it too while a hand has it (ui/words.js). */
    get words() {
      return key();
    },
    /** What it says: which of the texts, 1 … TEXTS. */
    get says() {
      return says;
    },
    /** In from under the door, over the floor, to `spot`. */
    slide(spot) {
      Object.assign(it, { slot: null, spot, yaw: spot.yaw, lying: false, falling: false, moved: true, hops: false });
      slides = { from: it.object3D.position.clone(), time: 0 };
      game.events.emit('act', { id: it.id, what: 'slide' });
    },
    move(dt) {
      if (!slides || !it.spot) return false;
      slides.time += dt;
      const t = Math.min(1, slides.time / SLIDE);
      const u = 1 - (1 - t) ** 3;
      const { position, quaternion } = it.object3D;
      const [x, z] = [it.spot.x, it.spot.z];
      position.set(slides.from.x + (x - slides.from.x) * u, it.def.rest, slides.from.z + (z - slides.from.z) * u);
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.spot.yaw + 0.5 * (1 - u));
      if (t < 1) return true;
      slides = null;
      it.lying = true;
      return true;
    },
    release: () => void (slides = null),
    actionKey: 'action.discard',
    action() {
      if (!sure) return void (sure = SURE);
      game.events.emit('act', { id: it.id, what: 'tear' });
      game.objects.discard(it.id);
    },
    held(dt) {
      slides = null;
      idle(dt);
      it.body.quaternion.multiply(TILT);
    },
    idle,
    lay(own) {
      says = Number.isInteger(own?.says) && own.says >= 1 && own.says <= TEXTS ? own.says : 1;
      slides = null;
      sure = 0;
    },
    save: () => ({ says }),
    view: () => ({ text: game.i18n.t(key()) }),
  };
}

const idOf = (n) => `note-${n}`;
/** Lying on another one, each is a little askew. */
const askew = (n) => [4, -3, 2, -2, 3, -4][n % 6];

export const NOTE_DEFS = Array.from({ length: NOTES }, (_, i) => i + 1).map((n, _, all) => ({
  id: idOf(n),
  nameKey: 'object.note',
  category: 'play',
  home: 'floor',
  /** Not one of the objects of a place: it comes under the door. */
  made: 'note',
  swept: true,
  sounds: 'note',
  grab: {
    hands: 'one',
    pose: { one: 'pinch' },
    hold: { one: { offset: [-8.6, -0.6, -5.6], rotation: [0, 0, 0] } },
    depthBias: 0.6,
  },
  pickRadius: 6,
  rest: THICK / 2,
  footprint: { half: HALF, bulk: 1.5 },
  level: true,
  fits: [
    { slot: 'gap.note', where: [], at: [0, THICK / 2, 0], pick: { at: [0, 0, 0], radius: 0 } },
    ...all.filter((m) => m !== n).map((m) => ({ slot: `${idOf(m)}.over`, where: ['side'], at: [0, THICK, 0], turn: [0, askew(n), 0], pick: { at: [0, 0, 0], radius: 6 } })),
  ],
  build: buildNote,
  tip: [0, 0, 0],
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  light: true,
  behave,
}));
