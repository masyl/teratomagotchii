import * as THREE from 'three';
import { mesh } from './builders.js';
import { clamp, damp } from '../util/math.js';

/**
 * The blanket around Gotchii's head tucked in (ARCHITECTURE §9.7): a bare hand low on one of his sides draws that end across the front of him, up to
 * the chin. Both ends in, he is tucked in, until he is lifted or it is taken off.
 */

/** From the place on the top of his head to the line through his middle, and down to the floor, cm. */
const BACK = 1.5;
const FLOOR = -12.8;
/** How far an end goes around, degrees from the front: from past the middle to well under the rest of the blanket. */
const REACH = [-16, 125];
/** The height of its upper edge: at his side, under his mouth, below the top of him. */
const EDGE = { side: -4.6, chin: -8.4 };
/** How far back it waits, under the rest, before it comes out, degrees. */
const AWAY = 118;
const COLUMNS = 16;
/** Down from the edge: how much of the way, how far out from the round, and the edge itself is rolled in. */
const ROWS = [[0.05, -0.45], [0, 0], [0.12, 0.12], [0.35, 0], [0.6, 0], [0.8, -0.1], [1, 0.05]];
/** A hand is low on his side: so far from his middle, cm, and no higher over it. */
const SIDE = { from: 2.6, up: 1 };

function flap(side, wool) {
  const position = [];
  const uv = [];
  const index = [];
  for (let c = 0; c <= COLUMNS; c++) {
    const degrees = REACH[0] + ((REACH[1] - REACH[0]) * c) / COLUMNS;
    const a = (side * degrees * Math.PI) / 180;
    const along = clamp(degrees / 90);
    const edge = EDGE.chin + (EDGE.side - EDGE.chin) * along * along * (3 - 2 * along) + 0.25 * Math.sin(degrees * 0.11);
    ROWS.forEach(([down, out], r) => {
      const y = edge + (FLOOR - edge) * down;
      // Around him, and from his widest part it hangs; the one on top lies over the other.
      const round = Math.sqrt(Math.max(0, 55 - Math.max(0, y + 7) ** 2)) - 0.35 * Math.max(0, down - 0.4) * (1 + Math.sin(degrees * 0.16));
      const far = round + out + (side > 0 ? 0.14 : -0.06) + (degrees < 0 ? 0 : 0.05);
      position.push(Math.sin(a) * far, y, Math.cos(a) * far);
      uv.push((a * 7.4) / 11, y / 11);
      if (c < COLUMNS && r < ROWS.length - 1) {
        const i = c * ROWS.length + r;
        const next = i + ROWS.length;
        if (side > 0) index.push(i, i + 1, next, i + 1, next + 1, next);
        else index.push(i, next, i + 1, i + 1, next, next + 1);
      }
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return mesh(geometry, wool, [0, 0, BACK]);
}

/** Its two ends, at the player's left and right: → { parts, show(how far each is in, 0..1) } */
export function buildTuck(wool) {
  const parts = [-1, 1].map((side) => flap(side, wool));
  return {
    parts,
    show(tuck) {
      parts.forEach((part, i) => {
        const t = tuck?.[i] ?? 0;
        part.visible = t > 0.02;
        part.rotation.y = ((i ? 1 : -1) * (1 - t) * AWAY * Math.PI) / 180;
      });
    },
  };
}

/** What the blanket `it` has to do with it. */
export function createTuck(game, it) {
  /** The end at the player's left, at the right: whether it is in, and how far it has come. */
  let tucked = [false, false];
  let at = [0, 0];
  // For the checks and to show someone: ?tucked=1, until he is lifted out of it, or a reset.
  let asked = new URLSearchParams(location.search).get('tucked') === '1';
  let started = false;
  const on = () => it.slot === 'gotchii.top' && !it.falling;
  const both = () => tucked.every(Boolean);
  const loose = () => void ((tucked = [false, false]), (asked = false));
  return {
    /** A bare hand on him at `point` (world). */
    patted(point) {
      if (!on() || both()) return;
      const him = game.gotchii.center();
      const aside = point.x - him.x;
      if (Math.abs(aside) < SIDE.from || point.y - him.y > SIDE.up) return;
      const i = aside < 0 ? 0 : 1;
      if (tucked[i]) return;
      tucked[i] = true;
      game.events.emit('act', { id: it.id, what: 'tuck', side: i ? 'right' : 'left' });
      if (both()) game.gotchii.snuggle();
    },
    /** Both ends are in. */
    tucks: () => on() && both(),
    update(dt) {
      started = true;
      if (!on()) {
        if (it.slot !== 'gotchii.top' && !asked) loose();
      } else if (asked) tucked = [true, true];
      if (tucked.some(Boolean) && game.interactables.get('gotchii').heldBy.length) {
        loose();
        game.events.emit('act', { id: it.id, what: 'loose' });
      }
      at = at.map((t, i) => damp(t, tucked[i] ? 1 : 0, tucked[i] ? 7 : 12, dt));
    },
    lay(own) {
      if (started && !own) asked = false;
      tucked = [0, 1].map((i) => !!own?.tucked?.[i]);
      at = tucked.map(Number);
    },
    gone: () => void ((tucked = [false, false]), (at = [0, 0])),
    save: () => (tucked.some(Boolean) ? { tucked: [...tucked] } : {}),
    view: () => at,
  };
}
