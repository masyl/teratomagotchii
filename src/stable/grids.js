import * as THREE from 'three';

/**
 * Pixel grids that travel with what is drawn on them (ARCHITECTURE §15). A grid hangs on a world point, its
 * anchor. The anchor always falls on a corner of the grid, and the picture of the grid is put on the
 * screen where the anchor really is, to the CSS pixel.
 *
 * In perspective a thing that slides sideways also shows another side of itself, so its picture would
 * still change a little on the way. The grid is therefore drawn from a held view: the camera steps aside
 * until the anchor is seen in the middle of a cell of HOLD pixels and at a stepped distance, and stays
 * there until the anchor has left the cell. Within a cell the picture does not change at all.
 */

/** A cell of the held view: pixels across, and the ratio between two held distances. */
export const HOLD = { cell: 8, depth: 1.04 };
/** A held value changes once the true one is this many cells away: over half, so nothing flickers on a border. */
const LEAVE = 0.75;
/** Tile pixels around the screen: the picture is put up to LEAVE cells away from where it was drawn. */
export const MARGIN = Math.ceil(HOLD.cell * LEAVE) + 2;
/** Tiles start on a pixel that keeps the ordered dithers (4×4) in step with the anchor. */
const PHASE = 4;

/** Width of a tile for `pixels` across the screen: tiles lie side by side, so it keeps PHASE too. */
export const tileSize = (pixels) => Math.ceil((Math.ceil(pixels) + 2 * MARGIN + PHASE) / PHASE) * PHASE;

/** `held` until `value` is more than LEAVE from it, then the nearest whole number. */
const hold = (held, value) => (held !== undefined && Math.abs(value - held) <= LEAVE ? held : Math.round(value));

const _view = new THREE.Vector3();
const _true = new THREE.Vector3();

export class Grid {
  constructor(key) {
    this.key = key;
    this.camera = new THREE.PerspectiveCamera();
    /** CSS px from the bottom left: where the anchor shows. */
    this.shift = new THREE.Vector2();
    /** The same before it is rounded to the CSS px. */
    this.shown = new THREE.Vector2();
    /** CSS px per pixel. */
    this.pitch = new THREE.Vector2();
    /** The anchor's pixel in a tile: a multiple of PHASE. */
    this.anchorPx = new THREE.Vector2();
    /** cm to add to the depths drawn from the held view. */
    this.farther = 0;
    this.held = {};
  }

  /** Forget the held view: the next one is the nearest. */
  reset() {
    this.held = {};
  }

  /**
   * @param {THREE.PerspectiveCamera} camera the player's
   * @param {THREE.Vector3 | null} anchor world; null: the screen's own grid
   * @param {{ css: number[], res: number[], size: number, tile: number[], held: boolean }} view
   */
  place(camera, anchor, { css: [w, h], res, size, tile, held }) {
    const own = this.camera;
    own.fov = camera.fov;
    own.near = camera.near;
    own.far = camera.far;
    camera.matrixWorld.decompose(own.position, own.quaternion, own.scale);
    // A point behind the camera shows nowhere: then the screen's grid serves.
    if (!anchor || _true.copy(anchor).applyMatrix4(camera.matrixWorldInverse).z > -camera.near) {
      this.reset();
      this.shift.set(0, 0);
      this.shown.set(0, 0);
      this.pitch.set(w / res[0], h / res[1]);
      this.anchorPx.set(0, 0);
      this.farther = 0;
      own.setViewOffset(res[0], res[1], 0, res[1] - tile[1], tile[0], tile[1]);
      own.aspect = camera.aspect; // setViewOffset takes the target's, which is rounded to whole pixels
      own.updateProjectionMatrix();
      own.updateMatrixWorld();
      return this;
    }
    const top = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const right = top * camera.aspect;
    const depth = -_true.z;
    // Where it shows, in CSS px, then in pixels.
    const x = ((_true.x / depth / right + 1) / 2) * w;
    const y = ((_true.y / depth / top + 1) / 2) * h;
    const cell = held ? HOLD.cell : 1;
    const ratio = Math.log(HOLD.depth);
    this.held.x = hold(this.held.x, x / size / cell);
    this.held.y = hold(this.held.y, y / size / cell);
    this.held.z = hold(this.held.z, Math.log(depth) / ratio);
    const px = this.held.x * cell;
    const py = this.held.y * cell;
    const heldDepth = held ? Math.max(Math.exp(this.held.z * ratio), camera.near) : depth;
    // The camera steps aside until it sees the anchor there.
    _view.set(((px * size * 2) / w - 1) * right * heldDepth, ((py * size * 2) / h - 1) * top * heldDepth, -heldDepth);
    own.position.add(_true.sub(_view).applyQuaternion(own.quaternion));
    this.farther = depth - heldDepth;
    this.shown.set(x, y);
    this.shift.set(Math.round(x), Math.round(y));
    this.pitch.set(size, size);
    // The first pixel of the tile, on the held screen: at least MARGIN outside, PHASE in step with the anchor.
    const first = (p) => -MARGIN - ((((-p - MARGIN) % PHASE) + PHASE) % PHASE);
    const sx = first(px);
    const sy = first(py);
    this.anchorPx.set(px - sx, py - sy);
    own.setViewOffset(w / size, h / size, sx, h / size - sy - tile[1], tile[0], tile[1]);
    own.updateMatrixWorld();
    return this;
  }
}
