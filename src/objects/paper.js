import * as THREE from 'three';
import { INKS } from '../util/inks.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { BLANK as EMPTY, SHEET as TEXELS } from '../game/sheet.js';
import { flatSheet } from './sheet.js';

/** Paper for the markers: a few loose sheets, the top one to draw on (ARCHITECTURE §9.6). */

/** Half its size, cm. Its texels are the squares of src/game/sheet.js: two for each cm. */
const HALF = [5.6, 5.4];
const THICK = 0.5;
const PLAIN = '#efe7d2';

/** The top sheet's texture; `show(marks)` puts a drawing on it. */
function topSheet() {
  const map = pixelTexture({ size: TEXELS, draw: (put) => put(0, 0, PLAIN, ...TEXELS) });
  const g = map.image.getContext('2d');
  let shown = '';
  return {
    map,
    show(marks) {
      if (marks === shown) return;
      shown = marks;
      for (let i = 0; i < marks.length; i++) {
        const [x, y] = [i % TEXELS[0], Math.floor(i / TEXELS[0])];
        // Faint lines, as in a school notebook.
        g.fillStyle = marks[i] === '.' ? (y % 4 === 3 ? '#dcd8cc' : PLAIN) : INKS[marks[i]];
        g.fillRect(x, y, 1, 1);
      }
      map.needsUpdate = true;
    },
  };
}

function buildPaper() {
  const top = topSheet();
  const [w, d] = [HALF[0] * 2, HALF[1] * 2];
  const edge = worldMaterial({ color: '#d8cfb8' });
  const under = new THREE.Mesh(new THREE.BoxGeometry(w - 0.7, THICK * 0.5, d - 0.7), edge);
  under.position.y = -THICK * 0.25;
  under.rotation.y = 0.06;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w, THICK * 0.5 - 0.02, d), edge);
  upper.position.y = THICK * 0.25 - 0.01;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, d), worldMaterial({ map: top.map }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = THICK / 2;
  const body = new THREE.Group().add(under, upper, face);
  body.userData.show = ({ marks = EMPTY }) => top.show(marks);
  return body;
}

function behave(game, it) {
  let marks = EMPTY;
  /** Laid down just now: the game says what is drawn on it (src/views/three/tools.js). */
  let isNew = true;
  const sheet = flatSheet(it, { half: HALF, texels: TEXELS, top: THICK / 2 });
  return {
    thing: {
      drawable: true,
      meets: sheet.meets,
      surfacePoint: sheet.surfacePoint,
      setting: () => (isNew ? null : marks),
      set(to) {
        isNew = false;
        marks = to;
      },
    },
    /** A line on it between two world points, or a dot → whether the pen was on it. */
    draw(from, to, colour, near) {
      const next = sheet.line(marks, from, to, colour, near);
      marks = next ?? marks;
      return next !== null;
    },
    inkAt: (point) => sheet.inkAt(marks, point),
    actionKey: 'action.sheet',
    action() {
      marks = EMPTY;
      game.events.emit('act', { id: it.id, what: 'sheet' });
    },
    lay() {
      isNew = true;
      marks = EMPTY;
    },
    view: () => ({ marks }),
  };
}

export const PAPER = {
  id: 'paper',
  nameKey: 'object.paper',
  category: 'play',
  home: 'floor',
  desk: { x: 0, z: 13 },
  grab: {
    hands: 'one',
    pose: { one: 'pinch' },
    hold: { one: { offset: [-4.5, 0, -6], rotation: [0, 0, 0] } },
    depthBias: 0.6,
  },
  pickRadius: 7.8,
  rest: THICK / 2,
  footprint: { half: HALF, bulk: 2 },
  /** It stays flat in the hand. */
  level: true,
  build: buildPaper,
  tip: [0, 0, 0],
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  /** A wind takes it along (§9.9). */
  light: true,
  behave,
};
