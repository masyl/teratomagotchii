import * as THREE from 'three';
import { INKS } from '../util/inks.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/** Paper for the markers: a few loose sheets, the top one to draw on (ARCHITECTURE §9.6). */

/** Half its size, cm, and how many texels are on the top sheet: two for each cm. */
const HALF = [5.6, 5.4];
const TEXELS = [22, 21];
const THICK = 0.5;
const PLAIN = '#efe7d2';
const EMPTY = '.'.repeat(TEXELS[0] * TEXELS[1]);
const DRAWN = new RegExp(`^[.0-${INKS.length - 1}]{${EMPTY.length}}$`);

/** The top sheet's texture; `show(marks)` puts a drawing on it. */
function sheet() {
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
  const top = sheet();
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
  const plane = new THREE.Plane();
  const up = new THREE.Vector3();
  const at = new THREE.Vector3();
  const top = (target) => (it.object3D.updateMatrixWorld(true), it.body.localToWorld(target.set(0, THICK / 2, 0)));

  /** Where the ray meets the plane of the top sheet, in its own frame, or null. */
  function meets(ray) {
    top(at);
    up.set(0, 1, 0).transformDirection(it.body.matrixWorld);
    if (!ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(up, at), at)) return null;
    return it.body.worldToLocal(at);
  }
  const inside = ({ x, z }, more = 0) => Math.abs(x) <= HALF[0] + more && Math.abs(z) <= HALF[1] + more;

  function texel(p) {
    const x = Math.floor(((p.x + HALF[0]) / (2 * HALF[0])) * TEXELS[0]);
    const y = Math.floor(((p.z + HALF[1]) / (2 * HALF[1])) * TEXELS[1]);
    return x >= 0 && y >= 0 && x < TEXELS[0] && y < TEXELS[1] ? y * TEXELS[0] + x : -1;
  }

  return {
    /** For the interactable: it is flat, so the ray has to meet the sheet itself. */
    thing: {
      drawable: true,
      meets: (ray) => {
        const p = meets(ray);
        return !!p && inside(p, 0.4);
      },
      surfacePoint(ray, target) {
        const p = meets(ray);
        if (!p) return top(target);
        target.set(THREE.MathUtils.clamp(p.x, -HALF[0], HALF[0]), THICK / 2, THREE.MathUtils.clamp(p.z, -HALF[1], HALF[1]));
        return it.body.localToWorld(target);
      },
    },
    /** A line on it between two world points, or a dot → whether the pen was on it. */
    draw(from, to, colour, near) {
      it.object3D.updateMatrixWorld(true);
      const b = it.body.worldToLocal(to.clone());
      if (Math.abs(b.y - THICK / 2) > near || !inside(b)) return false;
      const a = from ? it.body.worldToLocal(from.clone()) : b;
      const steps = Math.max(1, Math.ceil(a.distanceTo(b) / 0.25));
      const next = [...marks];
      for (let s = 0; s <= steps; s++) {
        const i = texel(at.lerpVectors(a, b, s / steps));
        if (i >= 0) next[i] = colour;
      }
      marks = next.join('');
      return true;
    },
    actionKey: 'action.sheet',
    action() {
      marks = EMPTY;
      game.events.emit('act', { id: it.id, what: 'sheet' });
    },
    lay(own) {
      marks = DRAWN.test(own?.marks) ? own.marks : EMPTY;
    },
    save: () => ({ marks }),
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
  behave,
};
