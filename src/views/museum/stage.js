import * as THREE from 'three';
import { box, group } from '../../scene/parts.js';
import { lightAt } from '../../room/lightAt.js';
import { print, textWidth } from '../../util/pixelFont.js';
import { pixelTexture, worldMaterial } from '../../util/pixelTexture.js';

/** The table of the museum: a scene for `game.stage` (ARCHITECTURE §10.8), with a table top and even light and nothing else. Its squares go along with the row. */

export const CELL = 3.8;
/** The first of the squares, before the row has moved, and how many. */
const GRID = { x: -38, z: -20.4, cols: 21, rows: 12 };
/** The middle of what is on show, from the back, cm. */
export const ROW_Z = GRID.z + 5 * CELL;
/** How far the table top reaches to each side and to the back and front, cm. */
export const TABLE = { half: 140, back: -27, front: 46 };
/** cm of the table that one tile of its pattern covers. */
const TILE = 8 * CELL;
const LIT = {
  day: { sky: ['#ffffff', '#b8a898', 2.1], lamp: ['#fff6e6', 1.5] },
  lamp: { sky: ['#ffe2bd', '#7d5c4c', 0.75], lamp: ['#ffcf94', 2.6] },
  dark: { sky: ['#8f9ce0', '#4a4468', 0.32], lamp: ['#8f9ce0', 0.12] },
};
export const LIGHTS = Object.keys(LIT);

const WOOD = ['#9c8a78', '#978573', '#a08e7c'];
function wood() {
  const map = pixelTexture({
    size: [64, 64],
    seed: 71,
    draw(put, rng) {
      put(0, 0, WOOD[0], 64, 64);
      for (let i = 0; i < 70; i++) put(rng() * 64, rng() * 64, WOOD[1 + Math.floor(rng() * 2)], 3 + rng() * 14, 1);
      for (let y = 0; y < 64; y += 16) put(0, y, '#8b7a69', 64, 1);
      for (let row = 0; row < 4; row++) put((row * 25 + 8) % 64, row * 16, '#8b7a69', 1, 16);
    },
  });
  map.repeat.set((2 * TABLE.half) / TILE, (TABLE.front - TABLE.back) / TILE);
  return map;
}

/** How large a texel of a card is, cm: a small one before a thing, a large one for a theme. */
const LETTER = { small: 0.27, large: 0.4 };
const letterOf = (isTheme) => (isTheme ? LETTER.large : LETTER.small);
/** How wide the card with these words is, cm. */
export const signWidth = (text, isTheme = false) => (textWidth(text) + 6) * letterOf(isTheme);
/** A small card with words: on the table before a thing, or on a foot, for a theme. */
export function sign(text, { isTheme = false } = {}) {
  const [w, h] = [textWidth(text) + 6, 12];
  const map = pixelTexture({
    size: [w, h],
    draw(put) {
      put(0, 0, isTheme ? '#5b3f63' : '#f2ead8', w, h);
      print(put, text, 3, 5, isTheme ? '#f7efdc' : '#3a2f38');
    },
  });
  const cm = letterOf(isTheme);
  const card = new THREE.Mesh(new THREE.BoxGeometry(w * cm, h * cm, 0.3), worldMaterial({ map }));
  card.rotation.x = isTheme ? -0.35 : -0.75;
  card.position.y = isTheme ? 8 : (h * cm * Math.cos(0.75)) / 2 + 0.15;
  const all = group('sign', card, ...(isTheme ? [box([1, 7, 1], '#4b3a34', { at: [0, 3.5, -0.9] }), box([7, 0.8, 4], '#4b3a34', { at: [0, 0.4, -0.6] })] : []));
  all.userData.free = () => (map.dispose(), all.traverse((node) => node.geometry?.dispose()), card.material.dispose());
  return all;
}

/** → { def, light, set light, shift(at) }; def: the scene. */
export function createTable() {
  const sky = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
  sky.position.set(0, 1, 0);
  const over = new THREE.PointLight('#ffffff', 1, 0, 0);
  over.position.set(-22, 60, 34);
  const map = wood();
  const top = new THREE.Mesh(new THREE.PlaneGeometry(2 * TABLE.half, TABLE.front - TABLE.back).rotateX(-Math.PI / 2), worldMaterial({ map }));
  top.position.set(0, -0.02, (TABLE.front + TABLE.back) / 2);
  const edge = box([2 * TABLE.half, 3, 0.5], '#6b5a4c', { at: [0, -1.5, TABLE.back] });
  const root = group('museum', top, edge, sky, over);
  let now = 'day';
  function shine() {
    const { sky: [above, below, much], lamp: [color, more] } = LIT[now];
    sky.color.set(above);
    sky.groundColor.set(below);
    sky.intensity = much;
    over.color.set(color);
    over.intensity = more;
  }
  shine();
  const surface = { cell: CELL, ...GRID, props: [] };
  let game = null;
  const def = {
    /** The game in memory calls it the desk: a hand puts things there. */
    id: 'desk',
    part: 'bed',
    at: { position: [0, 0, 0], yaw: 0 },
    camera: { position: [0, 34, 47], target: [0, 1.5, 2], fov: 50, minHalfWidth: 0.24 },
    background: '#2b2732',
    fixtures(all) {
      game = all.game;
      all.room.group.visible = false;
      all.room.shade.on = false;
      game.world.add(root);
      return [];
    },
    lightAt: (point, eye) => lightAt([sky, over], point, eye),
    bounds: { minX: -41, maxX: 41, minZ: GRID.z, maxZ: GRID.z + GRID.rows * CELL },
    surface,
    // (The stand-in for him is made there and taken away: nobody.js.)
    spawns: { gotchii: [0, -1000, 0] },
    rest: [24, 3, 30],
    looks: { front: { yaw: 0, pitch: 0 } },
  };
  return {
    def,
    root,
    get light() {
      return now;
    },
    set light(id) {
      if (!LIT[id]) return;
      now = id;
      shine();
      game?.events.emit('daylight', game.room.daylight); // the hands take it
    },
    /** The row is so far along, cm: the top and its squares go with it. */
    shift(at) {
      const part = ((at % CELL) + CELL) % CELL;
      surface.x = GRID.x - part;
      map.offset.x = (at / TILE) % 1;
    },
  };
}
