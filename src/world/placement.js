import * as THREE from 'three';

/**
 * Where a thing rests (ARCHITECTURE §8.1): an invisible grid on the surface of the scene, and the nearest free
 * squares for a whole footprint. Rules, no physics. Nothing is booked: which squares are taken is read from where
 * the things are, or are on their way to (`it.spot`), so it is never out of date.
 */

/** Side of a square when the scene does not say, cm. */
const CELL = 3.8;
/** A footprint may be this much larger than its squares, cm. */
const SLACK = 0.1;
/** Turning a long thing the other way counts as this much farther away, cm. */
const TURN_COST = 6;
const QUARTER = Math.PI / 2;

/** The grid of a scene: its own, or one over its bounds. */
export function surfaceOf({ surface, def, bounds }) {
  const own = surface ?? def?.surface;
  if (own) return own;
  const { minX, maxX, minZ, maxZ } = bounds;
  return { cell: CELL, x: minX, z: minZ, cols: Math.floor((maxX - minX) / CELL), rows: Math.floor((maxZ - minZ) / CELL), props: [] };
}

/** Squares a footprint takes, [along x, along z], lying in quarter turn `quarter`. */
function sizeOf({ half }, cell, quarter) {
  const n = half.map((h) => Math.max(1, Math.ceil((2 * h - 2 * SLACK) / cell)));
  return quarter % 2 ? [n[1], n[0]] : n;
}

/** The part of `turn` (away from its quarter turn) that keeps the footprint inside its squares. */
function lean({ half: [hx, hz] }, cell, turn) {
  const [w, d] = [hx, hz].map((h) => (Math.ceil((2 * h - 2 * SLACK) / cell) * cell) / 2);
  for (let a = Math.min(Math.abs(turn), 0.35); a > 0.01; a -= 0.02) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    if (c * hx + s * hz <= w && s * hx + c * hz <= d) return a * Math.sign(turn);
  }
  return 0;
}

export function createPlacement(game) {
  const { interactables, camera } = game;
  const eye = new THREE.Vector3();
  const front = new THREE.Vector3();
  const ray = new THREE.Ray();
  const ball = new THREE.Sphere();

  /** Where a thing stands or is about to: null while it is in a hand, in a slot of another thing (§8.2), or nowhere yet. */
  function standing(it) {
    if (!it.footprint || it.heldBy.length || it.slot) return null;
    if (it.spot !== undefined) return it.spot;
    const { x, z } = it.object3D.position;
    return { x, z, yaw: 0 };
  }

  /** The squares under a footprint: [first column, first row, columns, rows]. */
  function rectOf(footprint, { x, z, yaw }, grid) {
    const [w, d] = sizeOf(footprint, grid.cell, footprint.round ? 0 : Math.abs(Math.round(yaw / QUARTER)));
    return [Math.round((x - grid.x) / grid.cell - w / 2), Math.round((z - grid.z) / grid.cell - d / 2), w, d];
  }

  /** The squares any part of a fixed prop is over. */
  function propRect({ at, half }, grid) {
    const from = [Math.floor((at[0] - half[0] - grid.x) / grid.cell), Math.floor((at[1] - half[1] - grid.z) / grid.cell)];
    const to = [Math.ceil((at[0] + half[0] - grid.x) / grid.cell), Math.ceil((at[1] + half[1] - grid.z) / grid.cell)];
    return [...from, to[0] - from[0], to[1] - from[1]];
  }

  /** Who has each square: a list of ids by row and column, null where it is free. */
  function squares({ except = null, also = [], only = null } = {}) {
    const current = game.scenes.current;
    const grid = surfaceOf(current);
    const taken = new Array(grid.cols * grid.rows).fill(null);
    const mark = ([c, r, w, d], id) => {
      for (let j = Math.max(0, r); j < Math.min(grid.rows, r + d); j++) for (let i = Math.max(0, c); i < Math.min(grid.cols, c + w); i++) taken[j * grid.cols + i] = id;
    };
    for (const prop of grid.props ?? []) mark(propRect(prop, grid), prop.id);
    for (const it of interactables.list()) {
      if (it === except || (only && !only(it))) continue;
      const spot = standing(it);
      if (spot) mark(rectOf(it.footprint, spot, grid), it.id);
    }
    for (const { it, spot } of also) mark(rectOf(it.footprint, spot, grid), it.id);
    return { grid, taken };
  }

  /** Half the width the player sees at depth `z` of the table, looking to the front. */
  function seen(z) {
    const { position, target } = game.scenes.current.def?.camera ?? game.config.camera;
    eye.fromArray(position);
    front.fromArray(target).sub(eye).normalize();
    const depth = -eye.y * front.y + (z - eye.z) * front.z;
    return depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  }

  /**
   * Whether a hand could no longer point at the middle of one of two things standing there, because the other is before
   * it: `a` and `b` are { x, y, z, r }, middle and pick radius (a flat thing says how little it is in the way: `footprint.bulk`). Each must be found by the ray to its own middle.
   */
  function hides(a, b) {
    const blocked = (back, near) => {
      ray.direction.set(back.x, back.y, back.z).sub(ray.origin);
      const distance = ray.direction.length();
      ray.direction.divideScalar(distance);
      ball.center.set(near.x, near.y, near.z);
      ball.radius = near.r;
      return !!ray.intersectSphere(ball, front) && front.distanceTo(ray.origin) < distance - back.r;
    };
    return blocked(a, b) || blocked(b, a);
  }
  /** Whether a hand could still point at some part of `a`, with `others` standing there: its middle, or a point toward its rim. */
  function reachable(a, others) {
    for (let i = 0; i <= 8; i++) {
      const out = i && a.r * 0.75;
      const [side, up] = [Math.cos((i * Math.PI) / 4) * out, Math.sin((i * Math.PI) / 4) * out];
      ray.direction.set(a.x + side, a.y + up, a.z).sub(ray.origin).normalize();
      const enters = ({ x, y, z, r }) => {
        ball.center.set(x, y, z);
        ball.radius = r;
        return ray.intersectSphere(ball, front) ? front.distanceTo(ray.origin) : Infinity;
      };
      const mine = enters(a);
      if (mine < Infinity && others.every((other) => enters(other) > mine)) return true;
    }
    return false;
  }
  const ballOf = (it, { x, z }) => ({ x, y: it.footprint.middle ?? 0, z, r: it.footprint.bulk ?? it.pickRadius });

  const placement = {
    /**
     * The free place for `it` nearest to (x, z), with all of its footprint on free squares inside `bounds` and in the
     * player's view, neither behind another thing nor before one → { x, z, yaw }, or null when it fits nowhere. The
     * exact place that is asked for needs no clear view (the scene's own layout). Without a clear one it is one where some part
     * of it can still be pointed at, and without that any will do. Nothing changes.
     *   reach  not just any: null when it could not be taken from there again (a hand lays nothing down like that)
     *   also   [{ it, spot }] places that count as taken too
     *   only   (thing) => whether it counts; fixed props always do
     */
    find(it, { x, z, yaw = 0 }, { also, only, reach = false } = {}) {
      const { footprint } = it;
      const { grid, taken } = squares({ except: it, also, only });
      const { bounds } = game.scenes.current;
      const { cell, cols, rows } = grid;
      const asked = Math.round(yaw / QUARTER);
      ray.origin.fromArray((game.scenes.current.def?.camera ?? game.config.camera).position);
      const others = interactables.list().flatMap((other) => {
        const spot = other !== it && (!only || only(other)) ? standing(other) : null;
        if (spot) return [ballOf(other, spot)];
        // Gotchii on the pillow stands on no square, and is in the way of the eye all the same.
        if (other === it || other.kind !== 'gotchii' || !other.slot || (only && !only(other)) || game.slots.hosts(other).some((host) => host === it || host.heldBy.length)) return [];
        other.pickCenter(front);
        return [{ x: front.x, y: front.y, z: front.z, r: other.pickRadius }];
      });
      for (const place of also ?? []) others.push(ballOf(place.it, place.spot));
      let best = null;
      const hidden = []; // those that are not in clear view
      for (const turned of footprint.round || footprint.half[0] === footprint.half[1] ? [0] : [0, 1]) {
        const quarter = footprint.round ? 0 : asked + turned;
        const [w, d] = sizeOf(footprint, cell, Math.abs(quarter));
        const hx = footprint.half[quarter % 2 ? 1 : 0];
        for (let r = 0; r + d <= rows; r++) {
          const cz = grid.z + (r + d / 2) * cell;
          if (cz - (d * cell) / 2 < bounds.minZ - 0.01 || cz + (d * cell) / 2 > bounds.maxZ + 0.01) continue;
          const width = seen(cz);
          for (let c = 0; c + w <= cols; c++) {
            const cx = grid.x + (c + w / 2) * cell;
            const far = Math.hypot(cx - x, cz - z) + turned * TURN_COST;
            if ((best && far >= best.far - 1e-6) || Math.abs(cx) + hx > width) continue;
            if (cx - (w * cell) / 2 < bounds.minX - 0.01 || cx + (w * cell) / 2 > bounds.maxX + 0.01) continue;
            let free = true;
            for (let j = r; free && j < r + d; j++) for (let i = c; free && i < c + w; i++) free = !taken[j * cols + i];
            if (!free) continue;
            const place = { far, x: cx, z: cz, quarter, turned };
            if (far < 0.01 || !others.some((other) => hides(ballOf(it, place), other))) best = place;
            else hidden.push(place);
          }
        }
      }
      if (!best) {
        hidden.sort((a, b) => a.far - b.far);
        best = hidden.find((place) => reachable(ballOf(it, place), others)) ?? (reach ? null : hidden[0]);
      }
      if (!best) return null;
      const own = footprint.round ? yaw : best.quarter * QUARTER + (best.turned ? 0 : lean(footprint, cell, yaw - asked * QUARTER));
      return { x: best.x, z: best.z, yaw: own };
    },

    /** Whether two things would share a square with `it` at `spot` and `other` where it stands. */
    clash(it, spot, other) {
      const there = standing(other);
      if (!spot || !there) return false;
      const grid = surfaceOf(game.scenes.current);
      const [a, b] = [rectOf(it.footprint, spot, grid), rectOf(other.footprint, there, grid)];
      return a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
    },

    /** Whether the straight way from one place to another crosses something that stands on the surface. */
    crosses(it, from, to) {
      const { grid, taken } = squares({ except: it });
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z));
      for (let i = 0; i <= steps; i++) {
        const [x, z] = ['x', 'z'].map((k) => from[k] + ((to[k] - from[k]) * i) / Math.max(1, steps));
        const [c, r, w, d] = rectOf(it.footprint, { x, z, yaw: to.yaw }, grid);
        for (let j = Math.max(0, r); j < Math.min(grid.rows, r + d); j++) for (let k = Math.max(0, c); k < Math.min(grid.cols, c + w); k++) if (taken[j * grid.cols + k]) return true;
      }
      return false;
    },

    squares,
    standing,
    /** From the middle of a thing to the edge of its squares, cm: along its x, or its z (`axis` 1). */
    reach: ({ footprint }, axis = 0) => (sizeOf(footprint, surfaceOf(game.scenes.current).cell, 0)[axis] * surfaceOf(game.scenes.current).cell) / 2,
    /** Whether a point of the surface is where things may be put: inside `bounds` and in view. */
    open(x, z) {
      const { bounds } = game.scenes.current;
      return x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ && Math.abs(x) < seen(z);
    },
    /** For the checks and the debug panel: { cell, free, taken: { id: squares } }. */
    state() {
      const { grid, taken } = squares();
      const out = { cell: grid.cell, free: 0, taken: {} };
      for (const id of taken) if (id) out.taken[id] = (out.taken[id] ?? 0) + 1;
      else out.free++;
      return out;
    },
  };
  return placement;
}
