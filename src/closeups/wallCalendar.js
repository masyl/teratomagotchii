import * as THREE from 'three';
import { WORLD_LAYER } from '../render/layers.js';
import { box, group, panel } from '../scene/parts.js';
import { pixelTexture, repaint, worldMaterial } from '../util/pixelTexture.js';
import { COLUMNS, idOf, monthPage } from './month.js';

/**
 * The calendar on the wall of the bedroom, at `room.spot('calendar')` (ARCHITECTURE §10.1): too small to read, but its page is the
 * one of the game's date. A touch opens its close-up (defs/calendar.js).
 */

const CM = 0.5;
const SIZE = [24, 30]; // texels
const [W, H] = SIZE.map((n) => n * CM);
/** A pointer this far beside it still means it, cm. */
const SLACK = 0.8;
/** The molar of the picture, a blot from here. */
const MOLAR = ['.##..##.', '########', '#o####o#', '########', '##mmmm##', '.######.', '.##..##.', '.##..##.'];

function paint(put, { cells }) {
  put(0, 0, '#efe6cf', ...SIZE);
  put(0, 0, '#3f8f86', SIZE[0], 11);
  MOLAR.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && put(8 + x, 2 + y, { '#': '#f4ecd8', o: '#2c2022', m: '#8c3f4b' }[c])));
  cells.forEach(({ own, past, today, circled }, i) => {
    const [x, y] = [2 + (i % COLUMNS) * 3, 12 + Math.floor(i / COLUMNS) * 3];
    if (today) put(x, y, '#d99a2b', 2, 2);
    else if (past) (put(x, y, '#b0483c'), put(x + 1, y + 1, '#b0483c'));
    else if (circled) put(x, y, '#3b62a0', 2, 2);
    else if (own) put(x, y + 1, '#8d8474', 2, 1);
  });
}

export function createWallCalendar(game) {
  const { room, clock, events, interactables, scenes } = game;
  const texture = pixelTexture({ size: SIZE, draw: (put) => paint(put, monthPage(clock.now())) });
  const sheet = box([W, H, 0.4], '#d9cdb0', { at: [0, 0, 0.3] });
  const front = panel([W, H], worldMaterial({ map: texture }), { at: [0, 0, 0.55] });
  const root = group('calendar', sheet, front, box([0.8, 0.8, 0.8], '#cbd3da', { at: [0, H / 2 - 0.2, 0.7] }));
  root.rotation.z = THREE.MathUtils.degToRad(1.2);
  root.traverse((node) => node.layers.set(WORLD_LAYER));
  room.spot('calendar').group.add(root);
  root.updateWorldMatrix(true, true);

  let shown = idOf(clock.now());
  events.on('clock', ({ now }) => {
    if (idOf(now) === shown) return;
    shown = idOf(now);
    repaint(texture, { draw: (put) => paint(put, monthPage(now)) });
  });

  const plane = new THREE.Plane();
  const normal = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const hit = new THREE.Vector3();
  /** Where the ray meets the sheet's plane, when that is on the sheet or just beside it. */
  function meets(ray) {
    front.getWorldDirection(normal);
    if (ray.direction.dot(normal) >= 0) return null; // from behind the wall
    if (!ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(normal, front.getWorldPosition(middle)), hit)) return null;
    const { x, y } = front.worldToLocal(middle.copy(hit));
    return Math.abs(x) <= W / 2 + SLACK && Math.abs(y) <= H / 2 + SLACK ? hit : null;
  }

  const thing = {
    id: 'calendar',
    kind: 'fixture',
    nameKey: 'object.calendar',
    object3D: root,
    pickRadius: Math.hypot(W, H) / 2 + SLACK,
    pickCenter: (target) => root.getWorldPosition(target),
    meets,
    surfacePoint: (ray, target) => (meets(ray) ? target.copy(hit) : null),
    grab: null,
    touch: { poke: true, stroke: false, press: false },
  };
  /** Within reach only from the desk it hangs over. */
  function reach() {
    interactables.remove(thing.id);
    if (scenes.current.def.part === 'desk') interactables.add(thing);
  }
  events.on('scene', reach);
  reach();
}
