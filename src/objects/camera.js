import * as THREE from 'three';
import { damp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { takePicture } from '../render/snapshot.js';
import { PICTURE } from './photo.js';

/**
 * The instant camera (docs/SCENES.md, no. 21; ARCHITECTURE §9.8): in both hands it is held before what the player points at, and a
 * press takes the picture that its lens sees. The photo comes out of its top.
 */

/** cm: half its width, height and depth without the lens. */
const [W, H, D] = [5, 3.9, 2.1];
const LENS = [0, -0.5, -D - 1.4];
const FLASH_AT = [-3.4, 2.5, -D - 0.2];
/** Angle of the picture, degrees. */
const FOV = 56;

/** How it is held before him: this far toward the player, over his middle (it looks there) and above that, cm; and it goes this much of the way with the pointer. */
const BEFORE = { near: 24, over: 1, above: 5, highest: 12, farthest: 24, follows: [0.7, 0.35] };
/** It looks this far down when it is before nothing, rad. */
const DOWN = 0.12;
/** The shutter waits until the camera is this near to its place, cm, but not longer than this, s. */
const STEADY = { near: 1.6, wait: 0.7 };
/** The flash: its light at the start, and how fast it goes, 1/s. */
const FLASH = { light: 58, fades: 9, color: '#fff4e2' };
/** After a picture the camera is busy with the photo for so long, s. */
const BUSY = 1.5;
/** The photo starts to come out so long after the shutter, s. */
const MOTOR = 0.28;
/** He is dazzled when he is this near to the lens, cm, and this near to the middle of what it sees, rad. */
const DAZZLES = { reach: 70, aside: 0.5 };

function buildCamera() {
  const body = new THREE.Group();
  const shell = '#e4d6b4';
  const lower = '#3f7f86';
  const dark = '#2b2831';
  const map = pixelTexture({
    size: [20, 16],
    seed: 91,
    draw(put, rng) {
      put(0, 0, shell, 20, 16);
      put(0, 9, '#d98a3c', 20, 1);
      put(0, 10, '#c2503f', 20, 1);
      put(0, 11, lower, 20, 5);
      for (let i = 0; i < 10; i++) put(rng() * 20, rng() * 9, '#d3c39d', 1 + rng() * 2, 1);
      for (let i = 0; i < 4; i++) put(rng() * 20, 12 + rng() * 4, '#36717a', 2, 1);
    },
  });
  const add = (geometry, material, [x, y, z], turn = null) => {
    const mesh = new THREE.Mesh(geometry, typeof material === 'string' ? worldMaterial({ color: material }) : material);
    mesh.position.set(x, y, z);
    if (turn) mesh.rotation.set(...turn);
    body.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(W * 2, H * 2, D * 2), worldMaterial({ map }), [0, 0, 0]);
  // The front, away from the player: the lens, the flash, the viewfinder's window.
  const quarter = [Math.PI / 2, 0, 0];
  add(new THREE.CylinderGeometry(2.7, 2.9, 0.8, 9), dark, [0, LENS[1], -D - 0.3], quarter);
  add(new THREE.CylinderGeometry(1.9, 2.1, 0.8, 9), '#4b4753', [0, LENS[1], -D - 0.9], quarter);
  add(new THREE.CylinderGeometry(1.2, 1.2, 0.2, 7), '#6d8fc0', [0, LENS[1], -D - 1.3], quarter);
  add(new THREE.BoxGeometry(2.4, 1.5, 0.4), '#f2efe6', FLASH_AT);
  add(new THREE.BoxGeometry(1.4, 1.2, 0.3), dark, [3.4, 2.5, -D - 0.1]);
  // The top: the slot of the photos, the red button.
  add(new THREE.BoxGeometry(7.5, 0.16, 1), dark, [0, H + 0.02, 0.3]);
  add(new THREE.CylinderGeometry(0.55, 0.6, 0.6, 7), '#c8372f', [4.35, H + 0.25, 0.2]);
  // The back, toward the player: the door of the film, the eyepiece, and a star that Toma stuck on.
  add(new THREE.BoxGeometry(6.4, 3.4, 0.2), '#35707a', [-0.6, -1.3, D + 0.08]);
  add(new THREE.BoxGeometry(5.6, 0.3, 0.12), '#2a5961', [-0.6, 0, D + 0.2]);
  add(new THREE.BoxGeometry(1.8, 1.4, 0.5), dark, [3.4, 2.4, D + 0.2]);
  add(new THREE.BoxGeometry(0.9, 0.6, 0.1), '#8fb0c9', [3.4, 2.4, D + 0.46]);
  const star = pixelTexture({
    size: [7, 7],
    draw(put) {
      put(0, 0, '#35707a', 7, 7);
      for (const [x, y, w] of [[3, 0, 1], [3, 1, 1], [0, 2, 7], [1, 3, 5], [2, 4, 3], [1, 5, 2], [4, 5, 2], [1, 6, 1], [5, 6, 1]]) put(x, y, '#f0c53e', w, 1);
    },
  });
  add(new THREE.PlaneGeometry(1.9, 1.9), worldMaterial({ map: star }), [-2.6, -1.6, D + 0.2]);
  return body;
}

function behave(game, it) {
  /** One light in the world for good, dark but for a moment: a light that comes and goes would make every material anew. */
  const light = new THREE.PointLight(FLASH.color, 0, 0, 1);
  light.name = 'camera-flash';
  game.world.add(light);
  let glow = 0;
  let busy = 0;
  let motor = 0;
  /** Seconds since the button went down, until the picture is taken; −1: nobody asked. */
  let asked = -1;
  let pressed = false;
  let pitch = DOWN;
  /** Where the hands hold it before a thing in this frame, or null. */
  let before = null;
  const goal = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const lens = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const v = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const SIDEWAYS = new THREE.Vector3(1, 0, 0);

  const film = () => game.objects.stock('photo').length;

  function dazzle() {
    const him = game.gotchii;
    if (!him?.dazzle) return;
    him.center(v).sub(at);
    if (v.length() < DAZZLES.reach && v.angleTo(middle.set(0, 0, -1).transformDirection(lens)) < DAZZLES.aside) him.dazzle();
  }

  function shoot() {
    const say = (what) => game.events.emit('act', { id: it.id, what });
    const last = game.slots.guest('camera.out');
    // The photo before it is still in there: it goes to the others, or beside them.
    if (!film() || (last && !game.objects.setAside(last, { x: it.object3D.position.x + 15, z: 13 }))) {
      busy = 0.5;
      return say('empty');
    }
    it.object3D.updateMatrixWorld(true);
    lens.copy(it.body.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(...LENS));
    at.setFromMatrixPosition(lens);
    light.position.copy(it.body.localToWorld(v.fromArray(FLASH_AT)));
    light.intensity = FLASH.light;
    glow = 1;
    const picture = takePicture(game, { matrix: lens, fov: FOV, size: PICTURE, hide: [it.object3D, last?.object3D].filter(Boolean) });
    game.objects.produce('photo', { slot: 'camera.out', own: { picture, seen: 0 } }).own.eject(MOTOR);
    busy = BUSY;
    motor = MOTOR;
    say('shutter');
    dazzle();
  }

  function go(dt) {
    glow *= Math.exp(-FLASH.fades * dt);
    light.intensity = glow > 0.02 ? FLASH.light * glow : 0;
    busy = Math.max(0, busy - dt);
    if (motor <= 0) return;
    motor -= dt;
    if (motor <= 0) game.events.emit('act', { id: it.id, what: 'eject' });
  }

  return {
    actionKey: 'action.shoot',
    action: () => void (asked = busy ? -1 : 0),
    /** For the controls: where the middle of it goes while the player points at `point` of the thing `on`. */
    frame(on, point) {
      on.pickCenter(middle).y += BEFORE.over;
      const z = Math.min(BEFORE.farthest, middle.z + BEFORE.near);
      // Too near to the edge of the desk to step back: it goes up instead.
      const above = Math.min(BEFORE.highest, Math.max(BEFORE.above, Math.sqrt(Math.max(0, BEFORE.near ** 2 - (z - middle.z) ** 2))));
      const [x, y] = BEFORE.follows;
      goal.set(middle.x + (point.x - middle.x) * x, middle.y + above + (point.y - middle.y) * y, z);
      before = { on: middle.clone() };
      return goal;
    },
    held(dt) {
      go(dt);
      it.actionKey = film() ? 'action.shoot' : 'action.film';
      const now = !!game.controls.working?.(it.heldBy[0]);
      if (now && !pressed && !busy) asked = 0;
      pressed = now;
      // It looks at him.
      const { position } = it.object3D;
      const down = before ? Math.atan2(position.y - before.on.y, Math.max(6, position.z - before.on.z)) : DOWN;
      pitch = damp(pitch, down, 12, dt);
      it.body.quaternion.multiply(turn.setFromAxisAngle(SIDEWAYS, -pitch));
      if (asked >= 0) {
        asked += dt;
        if (!before || asked > STEADY.wait || (position.distanceTo(goal) < STEADY.near && Math.abs(pitch - down) < 0.05)) {
          asked = -1;
          shoot();
        }
      }
      before = null;
    },
    idle(dt) {
      go(dt);
      asked = -1;
      pressed = false;
    },
    lay() {
      asked = -1;
      glow = light.intensity = busy = motor = 0;
    },
    /** Put away, or left at another place: its flash goes with it. */
    gone: () => void (glow = light.intensity = 0),
  };
}

export const CAMERA = {
  id: 'camera',
  nameKey: 'object.camera',
  category: 'play',
  home: 'mirror',
  desk: { x: -21, z: 3 },
  grab: { hands: 'two', pose: { two: 'cup' }, width: 13.4, forceMode: 'both', depthBias: 0.6 },
  pickRadius: 5.2,
  rest: H,
  footprint: { half: [W + 0.2, 3.6] },
  slots: { out: {} },
  build: buildCamera,
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  /** Pressed on him it is not brought to him: the hands hold it where `own.frame` says. */
  use: { kind: 'photo', own: true, frames: true },
  behave,
};

/** Where a photo sits that has come out, in the camera's frame: upright, its picture to the player, the wide border in the slot. */
export const OUT = { at: [0, H + 2.45, 0.3], turn: [84, 0, 0], pick: { at: [0, 0, -0.8], radius: 3.4 } };
