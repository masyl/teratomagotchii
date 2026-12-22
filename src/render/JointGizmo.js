import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { JOINT_RADIUS, SyncedGroup } from './BoneDisplay.js';

/**
 * Ring radius, half the band's width, hovered band and ink border, all in CSS px (any zoom). Zoomed
 * in, the rings grow to stay clear of the joint sphere (RING_MIN_U); their bands do not.
 */
const RING_PX = 56;
const RING_MIN_U = 2 * JOINT_RADIUS;
const BAND_PX = 2.5;
const BAND_HOT_PX = 3.75;
const INK_PX = 1.5;
/** A ring is under the pointer within this many CSS px of its centre line (+ BACK_PX on its far half). */
const PICK_PX = 9;
const BACK_PX = 4;
/** The far half of a ring: its colour this far toward white, no ink. */
const BACK_TINT = 0.55;
/** Samples per ring for picking and grabbing. */
const SAMPLES = 96;
/** Below this |axis · view|, a ring is too edge-on to turn like a dial: drag along it instead. */
const DIAL_MIN = 0.3;

/**
 * The three attributes of a joint, in the order of its [flex, spread, twist] angles: the axis each
 * turns about (at the joint's displayed angles) and the sign that maps a right-handed turn about
 * it to the angle (flex + is a negative turn about X; see anglesToQuaternion).
 */
export const GIZMO_RINGS = [
  { key: 'flex', label: 'Flex', axis: 'X', color: PALETTE.tangerine, sign: -1 },
  { key: 'spread', label: 'Spread', axis: 'Z', color: PALETTE.cobalt, sign: 1 },
  { key: 'twist', label: 'Twist', axis: 'Y', color: PALETTE.polish, sign: 1 },
];

/** A unit torus whose tube is rescaled by `band` about its centre line (bands stay in px). */
const VERTEX = /* glsl */ `
uniform float band;
varying float vZ;
varying float vCentreZ;
varying float vScale;
void main() {
  vec3 line = vec3(normalize(position.xy), 0.0);
  vec4 mv = modelViewMatrix * vec4(line + (position - line) * band, 1.0);
  vZ = mv.z;
  vCentreZ = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z;
  vScale = length(modelViewMatrix[0].xyz);
  gl_Position = projectionMatrix * mv;
}`;

/**
 * Flat colour, on one side of the plane through the joint facing the camera (pushed back by `cut`
 * view units × band): side 1 draws the near half of the ring, side −1 the far half.
 */
const FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform float cut;
uniform float band;
uniform float side;
varying float vZ;
varying float vCentreZ;
varying float vScale;
void main() {
  if (side * (vCentreZ - cut * band * vScale - vZ) > 0.0) discard;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

const Z = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _s = new THREE.Vector3();
const _angles = [0, 0, 0];
const _euler = new THREE.Euler();
const D2R = Math.PI / 180;

/** Unit vectors u, v with v = axis × u, both perpendicular to axis. */
function basis(axis, u, v) {
  u.set(1, 0, 0);
  if (Math.abs(axis.x) > 0.9) u.set(0, 1, 0);
  u.addScaledVector(axis, -u.dot(axis)).normalize();
  v.crossVectors(axis, u);
}

/**
 * Three rotation rings at one joint of the rig, for its flex (about its local X), spread (about
 * its bind Z) and twist (about its own length, Y): each ring turns exactly one of the joint's
 * [flex, spread, twist] angles. A constant size on screen (RING_PX, larger when zoomed in far
 * enough to clear the joint sphere), drawn over the bones in app.overlayScene (no depth test), the
 * far half of each ring pale and under every near half.
 *
 *   const gizmo = new JointGizmo(app, { hint: (name) => anglesNearWhichToDecode });
 *   gizmo.setJoint('index_pip'); app.overlayScene.add(gizmo.object);
 *   gizmo.pick(x, y)                      // ring index under the canvas point (CSS px) or -1
 *   const drag = gizmo.startDrag(i, x, y);  gizmo.dragDegrees(drag, x, y)   // turn so far
 */
export class JointGizmo {
  constructor(app, { hint } = {}) {
    this.app = app;
    this.skeleton = app.rig.skeleton;
    this.hint = hint ?? (() => undefined);
    this.joint = null;
    this.hot = -1;
    /** World centre, axes ([flex, spread, twist]), radius (u and CSS px), as of the last sync. */
    this.frame = { centre: new THREE.Vector3(), axes: GIZMO_RINGS.map(() => new THREE.Vector3()), radius: 1, radiusPx: RING_PX };
    /** Band scale of every ring (RING_PX / radiusPx), shared by their materials. */
    this._band = { value: 1 };
    this.object = new SyncedGroup(() => this.sync());
    this.object.name = 'jointGizmo';

    const torus = (px) => new THREE.TorusGeometry(1, px / RING_PX, 10, 128);
    this._geometries = {
      band: torus(BAND_PX),
      ink: torus(BAND_PX + INK_PX),
      bandHot: torus(BAND_HOT_PX),
      inkHot: torus(BAND_HOT_PX + INK_PX),
    };
    const cut = { value: (BAND_HOT_PX + INK_PX) / RING_PX }; // × band: the hot ink's outer edge
    const material = (color, side = 1) =>
      new THREE.ShaderMaterial({
        uniforms: { color: { value: color }, cut, band: this._band, side: { value: side } },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        depthTest: false,
        depthWrite: false,
      });
    this._materials = [];
    const white = new THREE.Color(PALETTE.glove);
    this.rings = GIZMO_RINGS.map((ring, i) => {
      const color = new THREE.Color(ring.color);
      const back = new THREE.Mesh(this._geometries.band, material(color.clone().lerp(white, BACK_TINT), -1));
      const ink = new THREE.Mesh(this._geometries.ink, material(new THREE.Color(PALETTE.ink)));
      const band = new THREE.Mesh(this._geometries.band, material(color));
      back.renderOrder = 1 + i; // every far half under every near half
      this._materials.push(back.material, ink.material, band.material);
      for (const mesh of [back, ink, band]) {
        mesh.frustumCulled = false;
        mesh.raycast = () => {}; // picked in screen space (pick), never by a Raycaster
        this.object.add(mesh);
      }
      return { ...ring, back, ink, band };
    });
    this._order();
  }

  /** Show the rings at joint `name` (a bone with limits), or none. */
  setJoint(name) {
    this.joint = name && this.skeleton.bones.has(name) ? name : null;
  }

  /** Thicken ring `index` (hover, drag) and draw it on top; -1 for none. True if it changed. */
  setHot(index) {
    if (index === this.hot) return false;
    this.hot = index;
    this.rings.forEach((ring, i) => {
      const on = i === index;
      ring.band.geometry = on ? this._geometries.bandHot : this._geometries.band;
      ring.ink.geometry = on ? this._geometries.inkHot : this._geometries.ink;
    });
    this._order();
    return true;
  }

  /** Place the rings on the joint as the rig shows it now (also run by the overlay draw). */
  sync() {
    if (!this.joint) return;
    const { camera } = this.app;
    const frame = this.frame;
    const bone = this.skeleton.bones.get(this.joint);
    bone.matrixWorld.decompose(frame.centre, _q, _s);
    // Bind frame of the joint in the world: the parent's world rotation × the bone's bind rotation.
    bone.parent.matrixWorld.decompose(_v, _q, _s);
    _q.multiply(this.skeleton.bindLocal.get(this.joint));
    const [flex, spread] = this.skeleton.getJointAngles(this.joint, _angles, this.hint(this.joint));
    const [flexAxis, spreadAxis, twistAxis] = frame.axes;
    spreadAxis.set(0, 0, 1).applyQuaternion(_q);
    _qa.setFromEuler(_euler.set(0, 0, spread * D2R));
    _q.multiply(_qa);
    flexAxis.set(1, 0, 0).applyQuaternion(_q);
    _qa.setFromEuler(_euler.set(-flex * D2R, 0, 0));
    _q.multiply(_qa);
    twistAxis.set(0, 1, 0).applyQuaternion(_q);

    const rect = this.app.views[0].rect;
    const unitsPerPx = (camera.top - camera.bottom) / camera.zoom / Math.max(1, rect.height);
    frame.radiusPx = Math.max(RING_PX, RING_MIN_U / unitsPerPx);
    frame.radius = frame.radiusPx * unitsPerPx;
    this._band.value = RING_PX / frame.radiusPx;
    this.object.position.copy(frame.centre);
    this.object.scale.setScalar(frame.radius);
    this.rings.forEach((ring, i) => {
      _q.setFromUnitVectors(Z, frame.axes[i]);
      ring.back.quaternion.copy(_q);
      ring.ink.quaternion.copy(_q);
      ring.band.quaternion.copy(_q);
    });
  }

  /**
   * Index of the ring nearest to canvas point (x, y) (CSS px) within PICK_PX (near halves first),
   * or -1. Rings out of the scene (hidden) are never picked.
   */
  pick(x, y) {
    if (!this.joint || !this.object.parent) return -1;
    this.sync();
    let best = -1;
    let bestDistance = PICK_PX;
    this.rings.forEach((ring, i) => {
      const hit = this._nearest(i, x, y, true);
      if (hit && hit.distance < bestDistance) {
        bestDistance = hit.distance;
        best = i;
      }
    });
    return best;
  }

  /**
   * Begin turning ring `index` from canvas point (x, y). A ring that faces the view turns like a
   * dial (the angle swept about the joint, measured on the ring's plane); an edge-on one by the
   * pointer's travel along the ring where it was grabbed (one ring radius = one radian). The
   * mapping is frozen here, so the hand re-centring under a drag does not feed back into it.
   */
  startDrag(index, x, y) {
    this.sync();
    const { centre, radius } = this.frame;
    const axis = this.frame.axes[index].clone();
    const view = this.app.camera.getWorldDirection(new THREE.Vector3());
    if (Math.abs(axis.dot(view)) > DIAL_MIN) {
      const u = new THREE.Vector3();
      const v = new THREE.Vector3();
      basis(axis, u, v);
      const drag = { mode: 'dial', plane: new THREE.Plane().setFromNormalAndCoplanarPoint(axis, centre), centre: centre.clone(), u, v, total: 0 };
      drag.angle = this._dialAngle(drag, x, y) ?? 0;
      return drag;
    }
    // Edge-on: the screen direction a grabbed point moves in for a positive turn.
    const grab = this._nearest(index, x, y)?.point ?? centre.clone().addScaledVector(view, -radius);
    const tangent = _w.subVectors(grab, centre).cross(axis).negate().normalize();
    let direction = this._screenStep(grab, tangent, radius);
    if (direction.length() < 0.2 * this.frame.radiusPx) direction = this._screenStep(centre, _w.crossVectors(axis, view).negate().normalize(), radius);
    return { mode: 'slide', x, y, direction: direction.normalize(), radiusPx: this.frame.radiusPx };
  }

  /** Degrees turned (right-handed about the ring's axis) since startDrag, for canvas point (x, y). */
  dragDegrees(drag, x, y) {
    if (drag.mode === 'slide') return ((x - drag.x) * drag.direction.x + (y - drag.y) * drag.direction.y) / drag.radiusPx / D2R;
    const angle = this._dialAngle(drag, x, y);
    if (angle != null) {
      let step = angle - drag.angle;
      step -= 2 * Math.PI * Math.round(step / (2 * Math.PI));
      drag.total += step;
      drag.angle = angle;
    }
    return drag.total / D2R;
  }

  dispose() {
    this.object.removeFromParent();
    for (const g of Object.values(this._geometries)) g.dispose();
    for (const m of this._materials) m.dispose();
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  /** Near halves after the far ones: ink under band, ring by ring, the hot one last (on top). */
  _order() {
    const order = [0, 1, 2].filter((i) => i !== this.hot);
    if (this.hot >= 0) order.push(this.hot);
    order.forEach((i, k) => {
      this.rings[i].ink.renderOrder = 10 + 2 * k;
      this.rings[i].band.renderOrder = 11 + 2 * k;
    });
  }

  /** Canvas CSS px of a world point. */
  _toScreen(point, target = new THREE.Vector2()) {
    const rect = this.app.views[0].rect;
    _v.copy(point).project(this.app.camera);
    return target.set(((_v.x + 1) / 2) * rect.width, ((1 - _v.y) / 2) * rect.height);
  }

  /** Screen motion (CSS px) of `point` moved by `radius` along `direction`. */
  _screenStep(point, direction, radius) {
    const a = this._toScreen(point);
    const b = this._toScreen(_v.copy(point).addScaledVector(direction, radius));
    return b.sub(a);
  }

  /**
   * Ring `index`'s point nearest to canvas (x, y): { point, distance (px) }, on its near half, or
   * with `far` anywhere (a far-half point counts BACK_PX farther); null if none.
   */
  _nearest(index, x, y, far = false) {
    const { centre, radius } = this.frame;
    const axis = this.frame.axes[index];
    const toCamera = this.app.camera.getWorldDirection(new THREE.Vector3()).negate();
    const u = new THREE.Vector3();
    const v = new THREE.Vector3();
    basis(axis, u, v);
    const cut = -((BAND_HOT_PX + INK_PX) / this.frame.radiusPx) * radius;
    const point = new THREE.Vector3();
    const p = new THREE.Vector2();
    const previous = new THREE.Vector2();
    let joined = false;
    let previousBack = false;
    let best = null;
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (k / SAMPLES) * Math.PI * 2;
      point.copy(centre).addScaledVector(u, Math.cos(t) * radius).addScaledVector(v, Math.sin(t) * radius);
      const back = _w.subVectors(point, centre).dot(toCamera) < cut;
      if (back && !far) {
        joined = false;
        continue;
      }
      this._toScreen(point, p);
      if (joined) {
        // Distance from the pointer to the segment previous → p.
        const dx = p.x - previous.x;
        const dy = p.y - previous.y;
        const length2 = dx * dx + dy * dy;
        const s = length2 ? Math.min(1, Math.max(0, ((x - previous.x) * dx + (y - previous.y) * dy) / length2)) : 0;
        const distance = Math.hypot(x - previous.x - dx * s, y - previous.y - dy * s) + (back || previousBack ? BACK_PX : 0);
        if (!best || distance < best.distance) best = { point: point.clone(), distance };
      }
      previous.copy(p);
      previousBack = back;
      joined = true;
    }
    return best;
  }

  /** Angle (rad) of canvas point (x, y) about the dial's centre, on its plane; null if off it. */
  _dialAngle(drag, x, y) {
    const rect = this.app.views[0].rect;
    const raycaster = (this._raycaster ??= new THREE.Raycaster());
    raycaster.setFromCamera(new THREE.Vector2((x / rect.width) * 2 - 1, 1 - (y / rect.height) * 2), this.app.camera);
    const hit = raycaster.ray.intersectPlane(drag.plane, new THREE.Vector3());
    if (!hit) return null;
    hit.sub(drag.centre);
    return Math.atan2(hit.dot(drag.v), hit.dot(drag.u));
  }
}
