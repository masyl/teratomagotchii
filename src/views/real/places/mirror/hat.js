import * as THREE from 'three';
import { EYES } from '../../../../gotchii/face.js';
import { bell, direction } from '../../../../gotchii/shape.js';
import { turned } from '../../world/shapes.js';
import { coated, fibres } from '../../world/soft.js';
import { fine } from './fine.js';
import { atHim, goesWithHim, over, skinOf } from './worn.js';

/**
 * The toque (src/objects/hat.js): knitted by hand in rust and cream, two bands and a row of dots between, its cuff ribbed and turned up, a tuft of yarn. Flags:
 * holed: the scissors cut two holes for his eyes; on: 'gotchii.hat' (it sits back on his head) or 'gotchii.eyes' (one hand pulled it down over them).
 */
const [WOOL, CREAM] = ['#a8493a', '#e6d6b2'];
/** cm of one degree on him. */
const DEG = 0.122;

/** The pattern, stitch by stitch: cm.y from the cuff up. */
const PATTERN = `vec2 st = vec2(floor(at.cm.x * 5.0), floor(at.cm.y * 6.667)); float row = st.y - uFrom; vec2 dot_ = vec2(abs(mod(st.x, 10.0) - 4.0), abs(row - 9.0));
  float cream = max(step(abs(row - 2.0), 1.1), step(abs(row - 16.0), 1.1)); cream = max(cream, step(dot_.x + dot_.y, 3.1));
  s.tint = mix(s.tint, tint.rgb * hex(0xe6d6b2), cream); s.fuzz = mix(s.fuzz, hex(0xe6d6b2) * 0.4, cream * 0.7);`;
/** Two holes that were cut, their edges frayed. where: GLSL, how far a spot is from the middle of the nearer one, in halves of its width. */
const cutOut = (where) => `if (uHoled > 0.5) { float h_ = ${where} + 0.16 * (at.fine.r - 0.5) + 0.10 * sin(at.cm.x * 19.0); if (h_ < 1.0) discard; s.tint *= mix(0.45, 1.0, smoothstep(1.0, 1.16, h_)); }`;

export function* hat(kit, world, definition) {
  const one = new THREE.Group();
  const lies = kit.group(one, [0, -definition.rest, 0]);
  const n = fine(kit);
  const holes = { uHoled: { value: 0 } };
  const [r, h, falls] = [2.75, 3.9, 0.95];
  // It has sunk in on itself: folds run up to the tuft, one side lies lower.
  const slouch = (p, a) => {
    const t = Math.max(0, (p.y - 0.7) / h);
    const fold = 0.17 * Math.sin(a * 5 + 1.4 * Math.sin(t * 4)) + 0.09 * Math.sin(a * 9 + 2 + t * 5);
    const out = 1 + fold * Math.sin(Math.PI * Math.min(1, t)) * 0.75;
    p.x = p.x * out + falls * t * t + 0.14 * Math.sin(a * 2 + 1) * t;
    p.z = p.z * out + 0.35 * t * t;
    p.y -= (0.5 * t * t + 0.26 * Math.sin(p.x * 1.3 + 0.8) * t + 0.16 * Math.sin(a * 5 + 1.2) * t) * 0.9;
  };
  const crown = turned([[r * 0.98, 0.9], [r * 1.16, h * 0.42, 0.7], [r * 1.12, h * 0.74, 1.0], [r * 0.72, h * 1.0, 1.0], [0.4, h * 1.1], [0.001, h * 1.1]], { sides: n(72), parts: n(8), bend: slouch });
  const patterned = { colour: WOOL, scale: 0.6, side: THREE.DoubleSide, own: 'uniform float uFrom, uHoled;', tint: [0.36, 0.07, 0.045] };
  const front = 'min(length((vec2(atan(at.local.x, at.local.z), at.local.y) - vec2(-0.42, 2.45)) / vec2(0.26, 0.62)), length((vec2(atan(at.local.x, at.local.z), at.local.y) - vec2(0.42, 2.45)) / vec2(0.26, 0.62)))';
  coated(kit, crown, 'wool', { more: { ...patterned, uniforms: { uFrom: { value: 5 }, ...holes }, surface: PATTERN + cutOut(front) }, how: { per: 14 }, place: { parent: lies } });
  yield;
  const ribs = (n, deep) => (p, a, t) => {
    const k = 1 + (deep * Math.cos(a * n)) / r;
    p.x *= k;
    p.z *= k;
    p.y += 0.10 * Math.sin(a * 2 + 0.5) * (t > 1.5 ? 1 : 0) + 0.05 * Math.sin(a * 7);
  };
  const rib = 's.deep *= 0.6 + 0.4 * smoothstep(-0.9, 0.3, cos(at.cm.x * 1.0 * uRibs)); s.tint *= 0.78 + 0.22 * smoothstep(-1.0, 0.4, cos(at.cm.x * uRibs));';
  const cuffLine = [[r * 0.95, 0.4], [r * 0.98, 0.1, 0.1], [r * 1.12, 0.03, 0.3], [r * 1.27, 0.3, 0.35], [r * 1.32, 1.0, 0.4], [r * 1.24, 1.66, 0.3], [r * 1.08, 1.62, 0.2], [r * 1.04, 1.3]];
  const round = Math.round(2 * Math.PI * r * 1.33);
  coated(kit, turned(cuffLine, { sides: 34 * n(5), parts: n(3), bend: ribs(34, 0.075) }), 'wool', { more: { colour: CREAM, scale: 0.6, own: 'uniform float uRibs;', uniforms: { uRibs: { value: (34 * 2 * Math.PI) / round } }, surface: rib }, how: { per: 12 }, place: { parent: lies } });
  const yarn = { colour: CREAM, fibre: [0.98, 0.021, 0.16, 0.6], tile: 'wool', edges: false };
  const tuft = (parent, at) => {
    const group = kit.group(parent, at);
    kit.put(new THREE.IcosahedronGeometry(0.72, 2), kit.make('wool', { colour: '#a8946c' }), { parent: group });
    fibres(kit, new THREE.IcosahedronGeometry(0.62, 2), kit.make('wool', yarn), { per: 420, lean: 0.55, vary: 0.24, clump: 0.6, pieces: 2, parent: group });
    return group;
  };
  tuft(lies, [falls + 0.35, h * 0.92, 0.55]);
  yield;

  // On him: made when it is put on, to the shape he has.
  const head = atHim(kit, world);
  let [shown, kept, skin] = ['', null, null];
  const free = () => {
    kept?.traverse((node) => {
      node.geometry?.dispose();
      node.material?.dispose();
      node.dispose?.();
    });
    kept?.removeFromParent();
    kept = null;
  };
  const RIM = [[-1.5, 0.12], [0.8, 0.75], [-1, 1.05], [-5, 1.18], [-10, 1.1], [-12.5, 0.8], [-13, 0.4]];
  const TOPS = {
    'gotchii.hat': { axis: direction(180, 74), edge: 53, top: [[46, 0.75], [43, 1.15], [39, 1.6], [35, 2.0], [30, 2.4], [25, 2.75], [20, 3.05], [15, 3.25], [10, 3.4], [6, 3.5], [3, 3.5], [0.1, 3.5]] },
    'gotchii.eyes': { axis: direction(0, 76), edge: 63, top: [[56, 0.55], [52, 0.75], [48, 0.85], [44, 0.95], [40, 1.05], [36, 1.15], [32, 1.35], [28, 1.6], [24, 1.9], [20, 2.2], [15, 2.6], [10, 2.85], [6, 2.95], [3, 3.0], [0.1, 3.0]] },
  };
  const eyesUnder = (dir) => EYES.reduce((out, { dir: eye, radius }) => Math.max(out, radius * 0.75 * bell(dir, eye, 0.045)), 0);
  function dress(slot, holed) {
    free();
    const far = skinOf(world);
    if (!far || !TOPS[slot]) return;
    skin = far;
    kept = kit.group(head);
    const { axis, edge, top } = TOPS[slot];
    const him = goesWithHim(world.shared);
    const crease = (turn, dir) => 0.16 * Math.sin(turn * 7 + 3 * dir.y) + 0.10 * Math.sin(turn * 12 + 1);
    const lump = slot === 'gotchii.eyes' ? eyesUnder : null;
    const [a, b] = EYES.map(({ dir }) => dir.toArray().map((v) => v.toFixed(3)).join());
    const eyes = `min(acos(clamp(dot(normalize(at.local - vec3(0.0, 6.0, 0.0)), normalize(vec3(${a}))), -1.0, 1.0)) / 0.25, acos(clamp(dot(normalize(at.local - vec3(0.0, 6.0, 0.0)), normalize(vec3(${b}))), -1.0, 1.0)) / 0.19)`;
    const crown_ = over(far, { axis, lump, rings: top.map(([at, out]) => ({ at, out: (turn, dir) => out + crease(turn, dir) * Math.min(1, out * 0.7), v: (edge - at) * DEG })) });
    const put = (geometry, more) => kit.put(geometry, kit.make('wool', { ...more, ...him, uniforms: { ...him.uniforms, ...more.uniforms } }), { parent: kept, seen: false });
    put(crown_, { ...patterned, uniforms: { uFrom: { value: 5 }, uHoled: { value: holed ? 1 : 0 } }, surface: PATTERN + (slot === 'gotchii.eyes' ? cutOut(eyes) : '') });
    put(over(far, { axis, lump, sides: 40 * n(6), rings: RIM.map(([at, out], i) => ({ at: edge + at, out: (turn) => out + (i ? 0.10 * Math.cos(turn * 40) : 0), v: i * 0.4 })) }), { colour: CREAM, own: 'uniform float uRibs;', uniforms: { uRibs: { value: 2 * Math.PI } }, surface: rib });
    const tip = axis.clone().multiplyScalar(far(axis) + top.at(-1)[1] + 0.55);
    tuft(kept, [tip.x, tip.y + 6, tip.z]);
  }
  kit.thing(definition, {
    object: one,
    show({ on = '', holed = false }) {
      holes.uHoled.value = holed ? 1 : 0;
      const worn = !!TOPS[on];
      lies.visible = !worn;
      const key = worn ? `${on}${holed}` : '';
      if (key === shown && (!worn || skin === skinOf(world))) return;
      shown = key;
      if (worn) dress(on, holed);
      else free();
    },
  });
  yield;
}
