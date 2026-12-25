import * as THREE from 'three';
import { openingOf } from '../closeups/stage.js';
import { RADIUS } from '../gotchii/shape.js';
import { shade } from '../room/shade.js';
import { easing } from '../util/easing.js';
import { damp, lerp } from '../util/math.js';
import { facingToQuaternion, quaternionToFacing } from '../rig/skeleton.js';
import { createNearButtons } from './buttons.js';
import { createTurn } from './turn.js';

/**
 * The near view (ARCHITECTURE §10.7): with a tool for close work in the hand (`def.closeWork`), or to look at him with empty hands, the room's own
 * camera comes closer to Gotchii, and goes back. He stays where he is and everything on him goes on; the rest of the room is darker, and out of reach.
 * This is the only place that moves the camera away from the view of the scene, and it does so once per frame, in update().
 */

const { degToRad, radToDeg } = THREE.MathUtils;
const ease = easing('cubicInOut');
/** The way in or out, s. */
const SECONDS = 0.5;
/** The tool is over him this long before it begins: one that is only carried past him changes nothing, s. */
const DWELL = 0.14;
/** From the eye to the middle of him, cm. Nearer, a hand before him would be too near to the eye (EYE in input/separation.js): the rest is done by the lens. */
const AWAY = 42;
/** From the eye to the middle of the table in the wide view, as src/stable has it, cm. */
const WIDE = 55;
/** What fits in the free part of the picture, cm: he with his hair, and some room for the tool. */
const SHOWS = { wide: 17, high: 18.8 };
/** Of the bottom of the picture the action button has this much, CSS px; on a phone held sideways it is at the side. */
const BELOW = { upright: 84, sideways: 14 };
/** The middle of what is shown is this much over the middle of him, cm: his hair. */
const OVER = 0.9;
/** From the middle of him to where his sides end, hair and all, cm. */
const WIDTH = 8.4;
/** The eye leans to the side of the work, and goes up or down with it, degrees; how fast, 1/s. */
const LEAN = { aside: 17, high: 47, level: 28, low: 15, rate: 5 };
/** The work is at his side from `out` on until it is within `back`, at the top of him from … until …, low on him likewise, degrees. */
const ZONES = { out: 34, back: 12, high: [50, 34], low: [-14, 2] };
/** Where the hand comes from in the picture, degrees: 0 its own side, −90 below, + above. */
const FROM = { best: -42, least: -132, most: 42 };
/** A mouse that moved less than this lies still, CSS px. */
const STILL = 24;
/** The tip of the tool is this far above a finger on the glass, CSS px. */
const ABOVE = 46;
/** Turned this far, degrees, he has a button to face the player again. */
const AWRY = 12;
/** So much of his radius counts as him. */
const EDGE = 1.1;
/** A drag beside him turns him this much more than his skin would go with the pointer; the wheel, rad per px. */
const GEAR = 1.4;
const WHEEL = 0.003;
/** From behind he has something to say now and then: turned this far, degrees, after … to … s. */
const BEHIND = { from: 115, every: [6, 15] };
/** As far aside from his face, degrees, he still sees the tool. */
const SEES = 100;
/** What wants his mouth, this near to him, cm: he turns round to it. */
const FED = 17;
/** The idle hand waits here, in the frame of the camera (x for the right one), cm: under the picture. */
const ASIDE = [34, -36, -24];

export function createNear(game) {
  const { camera, pipeline, events, controls, gotchii, scenes, settings } = game;
  let on = false;
  /** How far in the camera is, 0 … 1, before easing. */
  let k = 0;
  /** After Step back, and at another place: not again until the tool has been off him for a moment. */
  let armed = true;
  let off = 0; // s it is off him
  let since = 0; // s the tool is over him
  let stale = false; // the camera is not where the scene has it, though the near view is over
  const lean = { az: 0, el: LEAN.level };
  const zone = { side: 0, up: 0 };
  let drag = null; // { id, x }: the pointer that turns him
  let wonders = 8; // s until he makes himself heard
  let looks = false; // it was opened to look at him: it stays without a tool
  /** Where the pointer was when something was done to him, until it moves. */
  let lies = null;
  let comes = FROM.best;
  let wideFov = 0;
  let worked = false;
  const at = new THREE.Vector3(); // where the work was last, world
  const middle = new THREE.Vector3();
  const seen = { x: 0, y: 0, r: 0, low: 0 };
  const base = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 0 };
  const own = new THREE.PerspectiveCamera();
  /** The camera of the frame before; fov 0: there is none, or it was a cut. */
  const was = { inverse: new THREE.Matrix4(), fov: 0 };
  const _v = new THREE.Vector3();
  const _plane = new THREE.Plane();
  const [_ray, _ball] = [new THREE.Ray(), new THREE.Sphere()];
  const [_q, _r, _e] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Euler()];
  const [_n, _to, _x, _y, _z] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const turn = createTurn(game);
  const buttons = createNearButtons(game, { back: () => near.stepBack(), closer: () => near.closer(), look: () => near.look(), turn });

  const him = () => game.interactables.get('gotchii');
  /** The tool for close work in a hand that the player moves, or null; with something in the other hand too neither comes into contact (GrabSystem.decide). */
  function tool() {
    const held = ['left', 'right'].filter((side) => controls.holding(side));
    const [side] = held;
    const it = held.length === 1 && controls.sourceOf?.(side) === 'player' ? controls.holding(side) : null;
    return it?.def?.closeWork ? it : null;
  }
  /** Nothing in either hand. */
  const bare = () => !controls.holding('left') && !controls.holding('right');
  /** Whether he can be worked on here and now, or with empty hands looked at: in his sock too. */
  const possible = () => near.enabled && !game.closeups.current && scenes.looking === 'front' && scenes.heading === scenes.current.id
    && !!him() && !him().heldBy.length && !(bare() ? gotchii.hidden : gotchii.wrapped) && !gotchii.flipped;
  const isHis = (it) => it === him() || !!it?.slot?.startsWith('gotchii.');

  /** Which side of him the work is on, with some play, so that the picture stays still while one goes on beside it. */
  function lookToward(point) {
    _v.copy(point).sub(middle);
    const az = radToDeg(Math.atan2(_v.x, Math.max(_v.z, 0.1)));
    const el = radToDeg(Math.asin(THREE.MathUtils.clamp(_v.y / Math.max(_v.length(), 1e-3), -1, 1)));
    if (Math.abs(az) > ZONES.out && el < 70) zone.side = Math.sign(az);
    else if (Math.abs(az) < ZONES.back || Math.sign(az) !== zone.side) zone.side = 0;
    if (el > ZONES.high[0]) zone.up = 1;
    else if (el < ZONES.low[0]) zone.up = -1;
    else if ((zone.up > 0 && el < ZONES.high[1]) || (zone.up < 0 && el > ZONES.low[1])) zone.up = 0;
  }

  const level = () => {
    const { low, level, high } = { ...LEAN, ...scenes.current.def.near };
    return [low, level, high][zone.up + 1];
  };
  function begin(point) {
    on = true;
    since = 0;
    if (point) lookToward(point);
    if (!k) Object.assign(lean, { az: zone.side * LEAN.aside, el: level() });
    events.emit('near', { on });
  }
  function end() {
    if (!on) return;
    on = looks = false;
    drag = null;
    turn.letGo();
    turn.release();
    since = 0;
    events.emit('near', { on });
  }
  function disarm() {
    armed = false;
    off = 0;
  }
  /** At once: a cut, a close-up. He stays as he was turned. */
  function cut() {
    end();
    stale ||= k > 0;
    k = was.fov = 0;
    zone.side = zone.up = 0;
    disarm();
    gotchii.hush?.(0);
    shade.dim(null);
  }
  /** Another place, a reset: his face to the player too. */
  function leave() {
    cut();
    turn.reset();
  }
  /** Something for his mouth comes to him, whoever holds it. */
  const isFed = () => ['left', 'right'].some((side) => {
    const it = controls.holding(side);
    return ['feed', 'treat'].includes(it?.def?.use?.kind) && (controls.target?.(side) === him() || it.tipWorld?.(_v).distanceTo(him().object3D.position) < FED);
  });

  /** Where the eye is for `lean`, and its lens for this window. */
  function pose() {
    const [w, h] = pipeline.sizes.css;
    const { top } = openingOf([w, h]);
    const below = h <= 480 && w >= 640 ? BELOW.sideways : BELOW.upright;
    const free = Math.max(80, h - top - below);
    const cm = Math.max(SHOWS.wide / w, SHOWS.high / free); // per CSS px
    const [az, el] = [degToRad(lean.az), degToRad(lean.el)];
    own.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(AWAY).add(middle);
    own.lookAt(middle);
    // He is in the middle of what is free, not of the window.
    own.translateY((top + free / 2 - h / 2) * cm + OVER);
    own.fov = 2 * radToDeg(Math.atan((h * cm) / 2 / AWAY));
    own.updateMatrixWorld();
    // Where he is then in the picture, for the buttons beside him.
    Object.assign(seen, { x: w / 2, y: top + free / 2 + OVER / cm, r: WIDTH / cm, low: h - below });
  }

  function show({ position, quaternion, fov }) {
    camera.position.copy(position);
    camera.quaternion.copy(quaternion);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // The working hand goes along with the picture, and stays where it is in it: it would come after it otherwise.
    const it = tool();
    if (it && was.fov) {
      const wider = Math.tan(degToRad(fov) / 2) / Math.tan(degToRad(was.fov) / 2);
      const { at } = game.hands[it.heldBy[0]];
      camera.localToWorld(at.applyMatrix4(was.inverse).multiply(_v.set(wider, wider, 1)));
    }
    was.fov = fov;
    was.inverse.copy(camera.matrixWorld).invert();
  }

  /** On the way in: where on him the pointer will be once the camera is there, so that the hand turns once, to where it stays. */
  function ahead(target) {
    const [w, h] = pipeline.sizes.css;
    const { nx, ny } = game.pointer.primary;
    const half = Math.tan(degToRad(own.fov) / 2);
    _ray.origin.copy(own.position);
    _ray.direction.set((nx * half * w) / h, (ny + near.above) * half, -1).transformDirection(own.matrixWorld);
    return _ray.intersectSphere(_ball.set(middle, RADIUS), target) ?? _ray.closestPointToPoint(middle, target);
  }

  const near = {
    get enabled() {
      return settings.get('near') !== false;
    },
    set(to) {
      settings.set('near', !!to);
      if (!to) end();
    },
    /** It is near him, or on the way there. */
    get on() {
      return on;
    },
    /** 0 … 1: how much of the way. */
    get amount() {
      return ease(k);
    },
    /** What the size of the texels goes by (src/stable), so that it does not change all the way: the lens it is nearer to; null: the scene's. */
    get lens() {
      if (near.amount < 0.5) return k ? { fov: wideFov, away: WIDE } : null;
      return { fov: own.fov, away: AWAY };
    },
    /** The lens of the view it has left, or null when it is there: for what goes by what the player sees of the table (world/placement.js). */
    get wide() {
      return k || stale ? wideFov : null;
    },
    /** How far he is turned round, degrees, −179 … 180: 0 his face to the player, + his face to the right. */
    get turned() {
      return turn.degrees;
    },
    /** Back to the view of the room, with the tool still in the hand. */
    stepBack() {
      disarm();
      end();
    },
    closer() {
      if (on || !tool() || !possible()) return;
      armed = true;
      begin(him().pickCenter(_v));
    },
    /** To look at him from near with empty hands: it stays until Step back, whatever tool for close work comes and goes meanwhile. */
    look() {
      if (on || !bare() || !possible()) return;
      looks = true;
      zone.side = zone.up = 0;
      begin();
    },
    /** Near him already: it stays when what is in the hand goes. */
    stay() {
      if (!on) return;
      looks = true;
      const { x, y } = game.pointer.primary;
      lies = { x, y };
    },
    /** Since `stay` the pointer lies still: the bare hands rest beside him, so that one sees what was done. */
    get isStill() {
      const { x, y, down } = game.pointer.primary;
      if (lies && (!on || down || Math.hypot(x - lies.x, y - lies.y) > STILL)) lies = null;
      return !!lies;
    },
    /** One step round: + his face to the right. He is turned on his mat, so that no wall, mirror or lamp comes between. */
    around(way) {
      if (on) turn.step(way);
    },
    /** He is being dragged round. */
    get isDragged() {
      return turn.isDragged;
    },
    /** His face to the player, by his own little shuffle: the button, or when something needs it. */
    face: () => turn.face(),
    /** So much higher than a finger the tool is, in the pointer's own measure (the picture is 2 high): the finger hides less than it shows. */
    get above() {
      return on && !bare() ? (2 * ABOVE) / pipeline.sizes.css[1] : 0;
    },
    /** For the hands: whether `it` can be pointed at, and where a pointer beside him is, at his distance. */
    reaches: (it) => !on || isHis(it),
    /** Whether `ray` meets him: a little past his edge too, where he bulges and his hair stands. */
    meets: (ray) => on && Math.sqrt(ray.distanceSqToPoint(him().pickCenter(_v))) < RADIUS * EDGE,
    beside(ray, target = new THREE.Vector3()) {
      _plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(_v), middle);
      return ray.intersectPlane(_plane, target);
    },
    /**
     * How the hand holds a tool that works at `at`: from the side and from below, off his skin by `closeWork.lift` (0: along it, 1: 45°), so
     * that the tip leads and neither the hand nor the tool lies over what is done. `root`: how its pose stands otherwise. → a facing, or null
     */
    facing({ it, sides: [side] }, root, at) {
      if (!on || !at || !it.def?.closeWork) return null;
      const s = side === 'left' ? -1 : 1;
      // Everything as for the right hand: for the left one the world is seen in a mirror.
      const { x, y, z } = (k < 1 ? ahead(_v) : _v.copy(at)).sub(middle).normalize();
      _n.set(x * s, y, z);
      const { lift = 0.3 } = it.def.closeWork;
      own.matrixWorld.extractBasis(_x, _y, _z); // as it will be seen: one turn of the hand on the way in, not several
      _x.x *= s;
      _y.x *= s;
      _x.multiplyScalar(s); // toward the hand's own side
      // Across the picture, where his skin leaves room for it; where it leaves none, off the skin toward the eye.
      let best = -Infinity;
      let angle = FROM.best;
      for (let at = FROM.least; at <= FROM.most; at += 6) {
        const off = Math.cos(degToRad(at)) * _x.dot(_n) + Math.sin(degToRad(at)) * _y.dot(_n);
        const worth = Math.min(0, off - lift) * 1000 - Math.abs(at - FROM.best) - 0.6 * Math.abs(at - comes);
        if (worth > best) [best, angle] = [worth, at];
      }
      comes = angle;
      _to.copy(_x).multiplyScalar(Math.cos(degToRad(angle))).addScaledVector(_y, Math.sin(degToRad(angle)));
      const less = lift - _to.dot(_n);
      if (less > 0) _to.addScaledVector(_n, less / (1 - lift)).normalize();
      facingToQuaternion(root, _r);
      const { rotation = [0, 0, 0] } = it.grab.hold?.one ?? {};
      _x.set(1, 0, 0).applyEuler(_e.set(...rotation.map(degToRad))).applyQuaternion(_r); // its handle, as it stands otherwise
      _q.setFromUnitVectors(_x, _to).multiply(_r);
      return quaternionToFacing(_q);
    },
    /** Where a hand waits that has nothing to do. */
    restOf: (side, target = new THREE.Vector3()) => camera.localToWorld(target.set(side === 'left' ? -ASIDE[0] : ASIDE[0], ASIDE[1], ASIDE[2])),
    /** Part of the resets. */
    reset: leave,
    state: () => ({ on, amount: +near.amount.toFixed(3), enabled: near.enabled, armed, looks, turned: turn.degrees, lean: [Math.round(lean.az), Math.round(lean.el)] }),

    update(dt) {
      const held = tool();
      const working = controls.working?.('left') ?? controls.working?.('right'); // (the stub has none)
      const pressed = !!working || (!!held && !drag && game.pointer.primary.down);
      const over = !!held && isHis(controls.target?.('left') ?? controls.target?.('right'));
      const can = possible();
      off = can && !over ? off + dt : 0;
      if (!held || off > DWELL) armed = true;
      if (on && (!can || !(held || (looks && bare())))) end();
      else if (!on && held && can && armed && over && !pressed) {
        since += dt;
        if (since >= DWELL) begin(held.tipWorld(at));
      } else if (!on) since = 0;

      if (held && on) held.tipWorld(at);
      if (on && !pressed && worked) lookToward(at); // a stroke has ended
      worked = on && !!working;

      // The picture stands still while the tool is on him: its tip never slips over his skin.
      if (!pressed || (!on && !held)) {
        k = Math.min(1, Math.max(0, k + ((on ? 1 : -1) * dt) / (game.page.fast ? 1e-6 : SECONDS)));
        lean.az = damp(lean.az, zone.side * LEAN.aside, LEAN.rate, dt);
        lean.el = damp(lean.el, level(), LEAN.rate, dt);
      }
      const he = him();
      if (he?.heldBy.length) turn.reset(); // the hands have him as he sits in them
      else if (he && turn.degrees && (gotchii.hidden || isFed())) turn.face();
      turn.update(dt, pressed);
      if (on && !pressed && Math.abs(turn.degrees) > BEHIND.from) {
        if ((wonders -= dt) < 0) {
          wonders = THREE.MathUtils.lerp(...BEHIND.every, Math.random());
          gotchii.wonder?.(turn.degrees);
        }
      }
      gotchii.hush?.(near.amount);
      const place = he?.object3D.position;
      if (place && (on || k || stale)) {
        middle.copy(place);
        pose();
      }
      buttons.show({ near: on, closer: !on && !!held && can, look: !on && !k && can && bare() && !controls.isBusy, turned: Math.abs(turn.degrees) > AWRY && (on || (!k && !!he && !he.heldBy.length && !game.closeups.current && scenes.looking === 'front')), at: place, him: seen });
      if (!k && !stale) return void (was.fov = 0);
      const e = near.amount;
      scenes.view(base);
      wideFov = base.fov;
      if (e) {
        base.position.lerp(own.position, e);
        base.quaternion.slerp(own.quaternion, e);
        base.fov = 2 * radToDeg(Math.atan(lerp(Math.tan(degToRad(base.fov) / 2), Math.tan(degToRad(own.fov) / 2), e)));
      }
      show(base);
      stale = false;
      shade.dim(e ? { at: middle, eye: camera.position, amount: e } : null);
      if (on && held) {
        // He watches the tool, as far as he can see it.
        _v.copy(at).sub(middle).applyAxisAngle(camera.up, -turn.yaw);
        if (Math.abs(radToDeg(Math.atan2(_v.x, _v.z))) < SEES) gotchii.watch(at);
      }
    },
  };

  events.on('scene:leave', leave);
  events.on('scene', leave);
  events.on('closeup:open', cut);
  addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || !on || game.hud?.menu || game.hud?.shelf || e.target.closest?.('input, select, textarea')) return;
    near.stepBack();
  }, true);
  // A press beside him takes hold of the turning of him: he goes with the pointer, and swings on when it lets go. One on him stops him.
  events.on('pointerdown', ({ nx, ny, pointerId, pointerType, x }) => {
    if (!on || drag) return;
    const ray = game.pointer.ray(nx, ny + (pointerType === 'touch' ? near.above : 0));
    const hits = near.meets(ray) || game.interactables.pick(ray, near.reaches);
    turn.grab();
    if (hits) turn.release();
    else drag = { id: pointerId, x };
  });
  events.on('pointermove', ({ pointerId, x }) => {
    if (drag?.id !== pointerId) return;
    const cm = WIDTH / seen.r; // per px, at the middle of him; his front is nearer
    turn.pull(((x - drag.x) * cm * GEAR * (AWAY - RADIUS)) / AWAY / RADIUS);
    drag.x = x;
  });
  events.on('pointerup', ({ pointerId }) => {
    if (drag?.id !== pointerId) return;
    drag = null;
    turn.release();
  });
  events.on('wheel', ({ deltaX = 0, deltaY = 0 }) => on && turn.by(-(deltaX + deltaY) * WHEEL));
  // ← and → turn him while they are held.
  let key = null;
  addEventListener('keydown', (e) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.code];
    if (!way || !on || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea')) return;
    key = e.code;
    turn.press(way);
  });
  const letGo = () => ((key = null), turn.letGo());
  addEventListener('keyup', (e) => e.code === key && letGo());
  addEventListener('blur', letGo);
  return near;
}
