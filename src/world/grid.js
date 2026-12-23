import * as THREE from 'three';

/**
 * The placement grid made visible, for debugging only (ARCHITECTURE §8.1): each square by who has it, the footprint of
 * each thing as a line, the open slots as small diamonds, and where what is held would go. The colours differ in lightness too, for the colour-weak views.
 */

const COLORS = { free: '#5c8cff', taken: '#ff9a2e', fixed: '#54421f', closed: '#1d2030', next: '#ffffff' };
const HEIGHT = 0.1;
const GAP = 0.25;
/** The small diamond that marks a slot, at its height. */
const SLOT = { half: [1.2, 1.2] };

export function createGrid(game) {
  const group = new THREE.Group();
  group.name = 'debug-grid';
  group.visible = false;
  const tiles = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide }));
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#2a0f05' }));
  tiles.renderOrder = 1;
  group.add(tiles, lines);
  game.world.add(group);
  const colors = Object.fromEntries(Object.entries(COLORS).map(([name, hex]) => [name, new THREE.Color(hex)]));
  let on = game.settings.get('grid') === true;
  let drawn = '';

  function draw(geometry, points, tints) {
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    if (tints) geometry.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    geometry.computeBoundingSphere();
  }

  /** The four corners of a footprint. */
  function corners({ half: [hx, hz] }, { x, z, yaw }) {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
  }

  return {
    get on() {
      return on;
    },
    /** Persists. */
    set(value) {
      on = !!value;
      game.settings.set('grid', on);
    },
    update() {
      group.visible = on;
      if (!on) return;
      const { placement, controls } = game;
      const { grid, taken } = placement.squares();
      const next = ['left', 'right'].map((side) => controls.landing?.(side)).filter((spot) => spot && !spot.slot);
      const kinds = [];
      const fixed = new Set((grid.props ?? []).map(({ id }) => id));
      const inside = ({ it, x, z, yaw }, px, pz) => {
        const turned = Math.abs(Math.round(yaw / (Math.PI / 2))) % 2;
        const [hx, hz] = turned ? [...it.footprint.half].reverse() : it.footprint.half;
        return Math.abs(px - x) < Math.ceil((2 * hx - 0.2) / grid.cell) * grid.cell * 0.5 && Math.abs(pz - z) < Math.ceil((2 * hz - 0.2) / grid.cell) * grid.cell * 0.5;
      };
      for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) {
        const [x, z] = [grid.x + (c + 0.5) * grid.cell, grid.z + (r + 0.5) * grid.cell];
        const id = taken[r * grid.cols + c];
        kinds.push(next.some((spot) => inside(spot, x, z)) ? 'next' : id ? (fixed.has(id) ? 'fixed' : 'taken') : placement.open(x, z) ? 'free' : 'closed');
      }
      const prints = game.interactables.list().flatMap((it) => {
        const spot = placement.standing(it);
        const marks = (it.fits ?? []).filter((fit) => !fit.beside && game.slots.open(it, fit.slot)).map((fit) => {
          const [x, y, z] = game.slots.matrix(it, fit.slot).elements.slice(12);
          return { y, at: corners(SLOT, { x, z, yaw: Math.PI / 4 }) };
        });
        return spot ? [{ y: HEIGHT + 0.05, at: corners(it.footprint, spot) }, ...marks] : marks;
      });
      const now = JSON.stringify([kinds, prints]);
      if (now === drawn) return;
      drawn = now;
      const points = [];
      const tints = [];
      kinds.forEach((kind, i) => {
        const x = grid.x + (i % grid.cols) * grid.cell + GAP;
        const z = grid.z + Math.floor(i / grid.cols) * grid.cell + GAP;
        const side = grid.cell - 2 * GAP;
        for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) {
          points.push(x + a * side, HEIGHT, z + b * side);
          tints.push(...colors[kind].toArray());
        }
      });
      draw(tiles.geometry, points, tints);
      draw(lines.geometry, prints.flatMap(({ y, at }) => at.flatMap(([x, z], i) => [x, y, z, at[(i + 1) % 4][0], y, at[(i + 1) % 4][1]])));
    },
  };
}
