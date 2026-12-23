import * as THREE from 'three';

/**
 * Stub controls: both hands follow the pointer, one on each side of it, whatever the mode; a press
 * pokes a `touch` interactable, or picks a one-hand one up with the nearer free hand; a press
 * elsewhere puts everything down; F is the primary action. No two-hand hold, squeeze or stroke.
 */

const SIDES = ['left', 'right'];
const MODES = ['left', 'right', 'both'];

/** Relaxed first-person hand: back up, fingers into the scene and a little inward. */
const IDLE = {
  id: 'stub-idle',
  root: [-52, 14, 0],
  hotspot: 'palm_center',
  joints: {
    thumb_cmc: [12, 0, 0],
    index_mcp: [12, 0, 0], index_pip: [22, 0, 0], index_dip: [10, 0, 0],
    middle_mcp: [16, 0, 0], middle_pip: [26, 0, 0], middle_dip: [12, 0, 0],
    ring_mcp: [20, 0, 0], ring_pip: [30, 0, 0], ring_dip: [14, 0, 0],
    pinky_mcp: [22, 0, 0], pinky_pip: [32, 0, 0], pinky_dip: [16, 0, 0],
  },
};
/** Fingers closed around something against the palm, thumb side up so the thing shows. */
const GRIP = {
  id: 'stub-grip',
  root: [-68, 12, -62],
  hotspot: 'palm_center',
  joints: {
    thumb_cmc: [35, 10, -30], thumb_mcp: [15, 0, 0], thumb_ip: [20, 0, 0],
    index_mcp: [35, 0, 0], index_pip: [50, 0, 0], index_dip: [25, 0, 0],
    middle_mcp: [38, 0, 0], middle_pip: [52, 0, 0], middle_dip: [26, 0, 0],
    ring_mcp: [42, 0, 0], ring_pip: [54, 0, 0], ring_dip: [28, 0, 0],
    pinky_mcp: [46, 0, 0], pinky_pip: [56, 0, 0], pinky_dip: [30, 0, 0],
  },
};
/** A held thing is carried this far above the surface pointed at, cm. */
const CARRY = 5;

export function createControls(game) {
  const { events, settings, pointer, interactables, hands, config } = game;
  const D2R = Math.PI / 180;
  const isFree = (it) => it.heldBy.length === 0;

  const sources = {
    player: () => ({
      kind: 'player',
      sample: () => ({ active: true, ray: pointer.ray(pointer.primary.nx, pointer.primary.ny), point: null, press: false, action: false, spread: 1 }),
    }),
    idle: () => ({ kind: 'idle', sample: () => ({ active: false }) }),
    script: (fn) => ({ kind: 'script', sample: fn }),
  };
  const defaults = { left: sources.player('left'), right: sources.player('right') };
  const active = { ...defaults };
  const held = { left: null, right: null };
  const wasPressed = { left: false, right: false };
  const goal = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const hold = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const offset = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const mirrorX = new THREE.Matrix4().makeScale(-1, 1, 1);
  const mirrorZ = new THREE.Matrix4().makeScale(1, 1, -1);
  const scale = new THREE.Vector3();
  let playerPresses = 0;

  const emitMode = () => events.emit('mode', { mode: controls.effectiveMode, forced: !!controls.forced, reason: controls.forced?.reason ?? null });

  /** A press of the hands of `sides` along `ray`: poke, take with the nearer free one, or put down. */
  function press(sides, ray) {
    const hit = interactables.pick(ray, isFree);
    const nearer = (list) => [...list].sort((a, b) => hands[a].wrist.distanceTo(hit.point) - hands[b].wrist.distanceTo(hit.point))[0];
    const free = sides.filter((side) => !held[side]);
    if (!hit) {
      for (const side of sides) controls.drop(side);
    } else if (hit.it.touch) {
      const side = nearer(free.length ? free : sides);
      hit.it.onPoke?.({ side, point: hit.point });
      events.emit('touch', { id: hit.it.id, verb: 'poke', side });
    } else if (hit.it.grab) {
      const side = nearer(free.length ? free : sides);
      if (hit.it.grab.hands === 'two') events.emit('refuse', { id: hit.it.id, side, why: 'two-hands' });
      else if (!free.length) events.emit('refuse', { id: hit.it.id, side, why: 'busy' });
      else grab(side, hit.it);
    }
  }

  function grab(side, it) {
    held[side] = it;
    it.heldBy.push(side);
    hands[side].holding = it.id;
    hands[side].material.uniforms.uDepthBias.value = it.grab.depthBias ?? 0;
    it.onGrab?.({ sides: [side] });
    events.emit('grab', { id: it.id, sides: [side] });
  }

  const controls = {
    mode: MODES.includes(settings.get('mode')) ? settings.get('mode') : 'right',
    forced: null,
    get effectiveMode() {
      return controls.forced?.mode ?? controls.mode;
    },
    setMode(mode) {
      if (controls.forced || !MODES.includes(mode) || mode === controls.mode) return;
      controls.mode = mode;
      settings.set('mode', mode);
      emitMode();
    },
    cycleMode() {
      controls.setMode(MODES[(MODES.indexOf(controls.mode) + 1) % MODES.length]);
    },
    forceMode(mode, reason = null) {
      controls.forced = mode ? { mode, reason } : null;
      emitMode();
    },
    sources,
    setSource(side, source) {
      active[side] = source ?? defaults[side];
    },
    sourceOf: (side) => active[side].kind,
    holding: (side) => held[side],
    target: () => null,
    drop(which) {
      for (const side of which === 'all' ? SIDES : [which]) {
        const it = held[side];
        if (!it) continue;
        held[side] = null;
        it.heldBy.length = 0;
        hands[side].holding = null;
        hands[side].material.uniforms.uDepthBias.value = 0;
        it.onRelease?.({ sides: [side], velocity: hands[side].velocity.clone() });
        events.emit('release', { id: it.id, sides: [side] });
      }
    },
    action() {
      for (const side of SIDES) held[side]?.onAction?.('primary', { sides: [side] });
    },
    state: () => ({
      mode: controls.mode,
      effectiveMode: controls.effectiveMode,
      forced: controls.forced,
      sources: { left: active.left.kind, right: active.right.kind },
      holding: { left: held.left?.id ?? null, right: held.right?.id ?? null },
      targets: { left: null, right: null },
      spread: 1,
    }),
    update(dt) {
      for (; playerPresses > 0; playerPresses--) {
        const sides = SIDES.filter((side) => active[side].kind === 'player');
        if (sides.length) press(sides, pointer.ray(pointer.primary.nx, pointer.primary.ny));
      }
      for (const side of SIDES) {
        const sign = side === 'left' ? -1 : 1;
        const intent = active[side].sample(dt, { side, game });
        if (active[side].kind === 'script') {
          if (intent.press && !wasPressed[side] && intent.ray) press([side], intent.ray);
          wasPressed[side] = !!intent.press;
          if (intent.action) held[side]?.onAction?.('primary', { sides: [side] });
        }
        const hand = hands[side];
        hand.setPose(held[side] ? GRIP : IDLE);
        if (!intent.active) {
          const [x, y, z] = config.hand.rest;
          hand.aim(goal.set(x * sign, y, z));
        } else if (intent.point) hand.aim(intent.point);
        else if (intent.ray) {
          const point = interactables.pick(intent.ray, isFree)?.point ?? game.scenes.current.raycastSupport(intent.ray, goal);
          if (!point) continue;
          goal.copy(point).addScaledVector(intent.ray.direction, -config.hand.hover);
          if (active[side].kind === 'player') {
            // On each side of the pointer; a hand that holds something alone goes right to it.
            const alone = !!held.left !== !!held.right;
            goal.x += sign * config.hand.gap * (alone ? (held[side] ? 0 : 1) : 0.5);
          }
          if (held[side]) goal.y += CARRY;
          hand.aim(goal);
        }
      }
    },
    lateUpdate(dt) {
      for (const side of SIDES) {
        const it = held[side];
        if (!it) continue;
        // Holds are authored for the right hand; the left takes the mirror image.
        const m = side === 'left' ? -1 : 1;
        const { offset: at = [0, 0, 0], rotation: turn = [0, 0, 0] } = it.grab.hold?.one ?? {};
        rotation.setFromEuler(euler.set(turn[0] * D2R, turn[1] * D2R, turn[2] * D2R));
        hold.compose(offset.set(at[0], at[1], at[2]), rotation, one);
        if (m < 0) hold.premultiply(mirrorX).multiply(mirrorZ); // see ARCHITECTURE §7.4
        hands[side].gripMatrix(matrix).multiply(hold).decompose(it.object3D.position, it.object3D.quaternion, scale);
        it.object3D.updateMatrixWorld(true);
        it.onHeld?.({ dt, sides: [side], squeeze: 0, spread: 1 });
      }
    },
  };

  events.on('pointerdown', () => playerPresses++);
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat) controls.action();
  });
  return controls;
}
