import * as THREE from 'three';
import { HANDS_LAYER } from '../render/layers.js';
import { darkness } from './flashlight.js';
import { clamp, damp, lerp } from '../util/math.js';

/**
 * Shadow puppets (ARCHITECTURE §9.7): the shapes a free hand makes in the beam of the flashlight, and the picture of its shadow.
 * The picture is the hand itself, seen from before him, so it moves as the hand moves. The blanket's material puts it where the
 * beam throws it: nothing casts shadows in this game.
 *
 *   pose   as in src/input/gamePoses.js: the hand as the player sees it, a right hand
 *   talk   the joints when it talks: ears that fold, a jaw that opens (setJoints)
 *   back   its shadow is put this far to the hand's own side, cm: it has a snout
 *   eye    a hole for the light: cm from the middle of the palm toward the snout, and up
 */
const CURLED = { ring_cmc: [13, 0, 0], ring_mcp: [85, -4, 5], ring_pip: [100, 0, 0], ring_dip: [55, 0, 0], pinky_cmc: [14, 3, 0], pinky_mcp: [85, 6, 0], pinky_pip: [100, 0, 0], pinky_dip: [55, 0, 0] };

export const FIGURES = [
  {
    id: 'rabbit',
    pose: {
      id: 'figure-rabbit', root: [0, 4, 4], hotspot: 'palm_center',
      joints: { ...CURLED, index_mcp: [0, 12, 0], middle_mcp: [0, -10, 0], thumb_cmc: [30, -54, -60], thumb_mcp: [60, -6, 0], thumb_ip: [15, 0, 0] },
    },
    talk: { index_mcp: [10, 16, 0], index_pip: [70, 0, 0], middle_pip: [14, 0, 0] },
  },
  {
    id: 'dog',
    eye: [1.6, 2.6],
    back: 1.5,
    pose: {
      id: 'figure-dog', root: [4, 172, 84], hotspot: 'palm_center',
      joints: { thumb_cmc: [5, 22, 0], thumb_mcp: [-5, 0, 0], thumb_ip: [-5, 0, 0], index_mcp: [24, -8, 0], index_pip: [40, 0, 0], index_dip: [20, 0, 0], middle_mcp: [6, -2, 0], ring_mcp: [6, 11, 0], pinky_mcp: [6, 4, 0] },
    },
    talk: { pinky_mcp: [6, -26, 0], pinky_cmc: [0, -6, 0] },
  },
  {
    id: 'cat',
    pose: {
      id: 'figure-cat', root: [0, 4, 2], hotspot: 'palm_center',
      joints: {
        ...CURLED, middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [25, 0, 0],
        index_mcp: [6, 10, 0], index_pip: [78, 0, 0], index_dip: [40, 0, 0], pinky_cmc: [0, 0, 0], pinky_mcp: [0, -8, 0], pinky_pip: [52, 0, 0], pinky_dip: [30, 0, 0],
        thumb_cmc: [45, -56, -65], thumb_mcp: [20, 0, -30], thumb_ip: [50, 0, 0],
      },
    },
    talk: { index_mcp: [40, 10, 0], pinky_mcp: [36, -8, 0] },
  },
];

/** The picture: texels a side, and how much of the world it shows, cm. */
const TEXELS = 96;
const SHOWN = 26;
/** On the blanket the shadow is this share of what the beam would make of it, and at least and at most so many times the hand. It falls there as if the light stood this far on the way to the player's eyes: from the side a figure is a smear. */
const THROWN = { share: 0.45, least: 0.52, most: 0.62, eyes: 0.7 };
/** It stays this near the middle of the blanket, cm aside and up, a little to the side that is lit, so that all of the figure is on it. */
const ON = { aside: 1.4, lit: 1.8, up: 0.8, high: -1.4, middle: 0.4 };
/** The part of the table where a free hand makes figures: at least this far before his middle, at most this far from it, cm; and the angle to the beam's middle, rad. */
const STAGE = { before: 5, near: 26, angle: 0.95 };
/** The palm goes this far from what is pointed at, cm: to its own side, down, and toward the player, or it would hide the blanket. */
const AWAY = [4, 1.5, 7];
/** A shorter press, s, that moved less, cm, is a click: the next figure. */
const CLICK = { time: 0.3, moved: 2 };
/** It talks when the hand moves this fast, cm/s, and as long as the button is down; so many times a second. */
const TALK = { from: 6, full: 26, often: 2.6 };
/** He laughs at it this often at most, s. */
const LAUGHS = 1.6;
const UP = new THREE.Vector3(0, 1, 0);

/** The shadow in the material of the blanket that covers him: `uniforms` go in, a hand's picture comes out dark. */
export function takesShadow(material) {
  const value = (value) => ({ value });
  const uniforms = {
    tFigure: value(null), uFigureShade: value(0), uFigureFrom: value(new THREE.Vector3()), uFigureMiddle: value(new THREE.Vector3()),
    uFigureRight: value(new THREE.Vector3(1, 0, 0)), uFigureUp: value(new THREE.Vector3(0, 1, 0)), uFigureAt: value(new THREE.Vector2()), uFigureSize: value(1), uFigureEye: value(new THREE.Vector3()),
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vFigureWorld;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vFigureWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `varying vec3 vFigureWorld;
uniform sampler2D tFigure;
uniform float uFigureShade, uFigureSize;
uniform vec3 uFigureFrom, uFigureMiddle, uFigureRight, uFigureUp, uFigureEye;
uniform vec2 uFigureAt;
/** 1 where the hand keeps the light away. */
float figureShadow() {
  vec3 way = vFigureWorld - uFigureFrom;
  if (dot(vFigureWorld - uFigureMiddle, way) > 0.0) return 0.0; // the side the light does not reach
  vec3 ahead = normalize(uFigureMiddle - uFigureFrom);
  vec3 there = uFigureFrom + way * (length(uFigureMiddle - uFigureFrom) / dot(way, ahead)) - uFigureMiddle;
  vec2 at = (vec2(dot(there, uFigureRight), dot(there, uFigureUp)) - uFigureAt) / uFigureSize;
  if (uFigureEye.z > 0.0 && length(at - uFigureEye.xy) < uFigureEye.z) return 0.0;
  vec2 uv = at / ${SHOWN.toFixed(1)} + 0.5;
  if (min(uv.x, uv.y) < 0.0 || max(uv.x, uv.y) > 1.0) return 0.0;
  return step(0.5, texture2D(tFigure, uv).r);
}
void main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n  if (uFigureShade > 0.0) diffuseColor.rgb *= 1.0 - uFigureShade * figureShadow();');
  };
  return uniforms;
}

/** The hand in ink, seen from before him. */
function createPicture(game) {
  const target = new THREE.WebGLRenderTarget(TEXELS, TEXELS, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace });
  const camera = new THREE.OrthographicCamera(-SHOWN / 2, SHOWN / 2, SHOWN / 2, -SHOWN / 2, 0.1, 120);
  camera.layers.set(HANDS_LAYER);
  const ink = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const middle = new THREE.Vector3();
  const color = new THREE.Color();
  return {
    target,
    draw(hand) {
      const { renderer } = game.pipeline;
      const { mesh } = hand.rig;
      hand.markerWorld('palm_center', middle);
      camera.position.copy(middle).setZ(middle.z + 60);
      const [before, own, alpha] = [renderer.getRenderTarget(), mesh.material, renderer.getClearAlpha()];
      renderer.getClearColor(color);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      mesh.material = ink;
      renderer.render(hand.mirror, camera);
      mesh.material = own;
      renderer.setClearColor(color, alpha);
      renderer.setRenderTarget(before);
    },
  };
}

/** What the blanket `it` has to do with it. */
export function createFigures(game, it) {
  const uniforms = it.body.userData.shadow;
  const picture = createPicture(game);
  uniforms.tFigure.value = picture.target.texture;
  let now = 0;
  // For the checks and to show someone: ?figure=dog, until the player makes another, or a reset.
  let asked = FIGURES.findIndex(({ id }) => id === new URLSearchParams(location.search).get('figure'));
  let started = false;
  /** How far it opens its mouth, 0..1, and whose hand makes the figure (null: nobody's). */
  let talk = 0;
  let by = null;
  let seen = 0;
  /** How fast the hand moves, cm/s. */
  let pace = 0;
  let press = null;
  let laughed = -LAUGHS;
  /** The hand whose shadow is on the blanket now, a figure or not. */
  let shows = null;
  const last = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const palm = new THREE.Vector3();
  const _v = new THREE.Vector3();

  const figure = () => FIGURES[asked >= 0 ? asked : now];
  const covers = () => it.slot === 'gotchii.cover' && !it.falling;
  function beam() {
    const light = covers() && game.interactables.get('flashlight')?.beam?.();
    if (!light) return null;
    game.interactables.get('gotchii').object3D.getWorldPosition(middle).y += ON.middle;
    return light;
  }
  /** Whether `point` is before him, in the light and not behind the glass. */
  function inBeam({ from }, point, angle) {
    ahead.subVectors(middle, from);
    _v.subVectors(point, from);
    return _v.dot(ahead) > 0 && _v.length() < ahead.length() && _v.angleTo(ahead) < angle;
  }

  game.pipeline.mirrors.push({ draw: () => shows && picture.draw(shows) });

  return {
    /** A free hand over the bare table in the beam: what it does there instead of anything else (ARCHITECTURE §7.4). */
    plays({ side, spot, pressed, down, dt }) {
      const light = !spot.it && beam();
      const { point } = spot;
      if (!light || !point || light.from.z < middle.z || point.z < middle.z + STAGE.before || Math.hypot(point.x - middle.x, point.z - middle.z) > STAGE.near) return null;
      if (!inBeam(light, palm.copy(point).setY(6), STAGE.angle)) return null;
      pace = by === side && dt ? damp(pace, last.distanceTo(point) / dt, 8, dt) : 0;
      last.copy(point);
      by = side;
      seen = game.time.now;
      if (pressed) press = { t: 0, moved: 0, from: point.clone() };
      if (press) {
        press.t += dt;
        press.moved = Math.max(press.moved, press.from.distanceTo(point));
        if (!down) {
          if (press.t < CLICK.time && press.moved < CLICK.moved) {
            now = (FIGURES.indexOf(figure()) + 1) % FIGURES.length;
            asked = -1;
            game.events.emit('act', { id: it.id, what: 'figure', figure: figure().id });
          }
          press = null;
        }
      }
      const moves = clamp((pace - TALK.from) / (TALK.full - TALK.from)) * (0.5 + 0.5 * Math.sin(game.time.now * TALK.often * Math.PI * 2));
      const before = talk;
      talk = damp(talk, press && press.t > CLICK.time ? 1 : moves, 16, dt);
      if (before < 0.5 && talk >= 0.5) game.events.emit('act', { id: it.id, what: figure().id });
      if (before < 0.5 && talk >= 0.5 && game.time.now - laughed > LAUGHS) {
        laughed = game.time.now;
        game.events.emit('felt', { how: 'play', strength: 0.5 }); // he sees it from the inside
      }
      const { pose, talk: open } = figure();
      const joints = talk < 0.01 ? null : Object.fromEntries(Object.entries(open).map(([name, to]) => [name, to.map((v, i) => lerp(pose.joints[name]?.[i] ?? 0, v, talk))]));
      const [aside, y, toward] = AWAY;
      return { point: _v.set(point.x + (side === 'left' ? -aside : aside), y, point.z + toward).clone(), pose, joints };
    },
    /** Each frame: whose shadow is on it, and where. */
    update() {
      started = true;
      if (by && game.time.now - seen > 0.05) {
        by = press = null;
        talk = 0;
      }
      shows = null;
      uniforms.uFigureShade.value = 0;
      const light = game.gotchii?.hidden ? beam() : null;
      if (!light) return;
      const torch = game.interactables.get('flashlight');
      const side = by ?? ['left', 'right'].find((side) => !torch.heldBy.includes(side) && !game.controls?.holding(side) && inBeam(light, game.hands[side].markerWorld('palm_center', palm), light.angle + Math.atan2(7, palm.distanceTo(light.from))));
      if (!side) return;
      shows = game.hands[side];
      shows.markerWorld('palm_center', palm);
      const { uFigureFrom: from, uFigureMiddle: at, uFigureRight: right, uFigureUp: up, uFigureAt: off, uFigureSize: size, uFigureEye: eye, uFigureShade: shade } = uniforms;
      from.value.copy(light.from).lerp(game.camera.position, THROWN.eyes);
      at.value.copy(middle);
      ahead.subVectors(middle, light.from);
      const far = ahead.length();
      ahead.normalize();
      const t = _v.subVectors(palm, light.from).dot(ahead);
      const grows = far / Math.max(t, 0.5);
      _v.multiplyScalar(grows).addScaledVector(ahead, -far);
      const [x, y] = [_v.x, _v.y];
      ahead.subVectors(middle, from.value).normalize();
      right.value.crossVectors(ahead, UP).normalize();
      up.value.crossVectors(right.value, ahead);
      off.value.set(clamp(x * 0.4, -ON.aside, ON.aside) + clamp((light.from.x - middle.x) * 0.2, -ON.lit, ON.lit) + (side === 'left' ? -1 : 1) * ((by && figure().back) || 0), ON.high + clamp(y * 0.4, -ON.up, ON.up));
      size.value = clamp(grows * THROWN.share, THROWN.least, THROWN.most);
      const [ex, ey] = (by && figure().eye) || [];
      eye.value.set((side === 'left' ? 1 : -1) * (ex ?? 0), ey ?? 0, ex === undefined ? 0 : 0.75);
      shade.value = lerp(0.25, 0.9, darkness(game));
    },
    lay(own) {
      if (started && !own) asked = -1;
      now = Math.max(0, FIGURES.findIndex(({ id }) => id === own?.figure));
      by = press = shows = null;
      talk = 0;
    },
    gone() {
      by = press = shows = null;
      uniforms.uFigureShade.value = 0;
    },
    save: () => ({ figure: figure().id }),
    /** For the checks: { figure, side } while a hand makes one, and the hand whose shadow is on the blanket. */
    state: () => ({ figure: by && figure().id, side: by, talk, shadow: shows?.side ?? null }),
    picture: () => picture.target,
  };
}
