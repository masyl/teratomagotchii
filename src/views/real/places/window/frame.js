import * as THREE from 'three';
import { WINDOW } from '../../../../room/plan.js';
import { SILL } from '../../../../room/sillPlan.js';
import { block, flat, merge, pipe, sheet } from '../../world/shapes.js';
import { PAINT } from './paint.js';
import { skin, strip, turned } from './round.js';

const linear = (hex) => new THREE.Color(hex);
/** The frame of the window's wall in that of the place (src/scene/defs/window.js). */
export const WALL = [-SILL.at[0], -WINDOW.y[0], -SILL.at[1]];

/** The window itself: the opening, two sashes with their old paint, the board, its brackets, the curtains. All measures are of src/room/plan.js. */
/**
 * Glass gathers the sun: what falls through the old pane lies on the board in slow bright waves; the globe throws a burning spot into its own shadow, the lens a disc.
 * uGlobe, uLens: world place of the middle, w: radius, 0: not there.
 */
const FOCUS = /* glsl */ `
  {
    vec3 to; float wide; vec3 key = keyLight(0, vPoint, to, wide);
    if (flat_.y > 0.3 && to.y > 0.02 && uKeyColour[0].w > 0.5) {
      // Where this ray went through the pane: there the waves of the glass are.
      vec2 on = vPoint.xy - vec2(0.0, uFloor) + to.xy * ((uPaneAt - vPoint.z) / min(to.z, -0.05));
      float a = sin(on.y * 0.31 + 1.7 * sin(on.x * 0.13)) + 0.5 * sin(on.y * 0.83 + on.x * 0.35), b = sin(on.x * 0.21 + 1.3 * sin(on.y * 0.17 + 2.0)) + 0.4 * sin(on.x * 0.71 - on.y * 0.2);
      // Nothing where no sun comes in: by the lower rail, the mullion, the sides.
      float comes_ = smoothstep(5.8, 7.0, on.y) * smoothstep(0.0, 0.5, abs(on.x - uPaneSpan.y) - 5.4) * smoothstep(uPaneSpan.x, uPaneSpan.x + 1.0, on.x) * smoothstep(uPaneSpan.z, uPaneSpan.z - 1.0, on.x);
      float wave = pow(max(0.0, 1.0 - abs(a * 0.55 + b * 0.35)), 5.0);
      vec3 got = key * max(0.0, dot(flat_, to)) * s.tint * 0.32;
      light += got * seen.y * 0.45 * wave;
      for (int i = 0; i < 2; i++) {
        vec4 g = i == 0 ? uGlobe : uLens;
        if (g.w <= 0.0) continue;
        vec3 off = g.xyz - vPoint; off -= to * dot(off, to);
        float d = length(off) / g.w;
        light += comes_ * got * (i == 0 ? 7.0 * exp(-d * d * 26.0) + 0.7 * smoothstep(0.62, 0.5, d) * smoothstep(0.30, 0.55, d) + 0.25 * smoothstep(1.0, 0.7, d) : 0.55 * smoothstep(1.0, 0.86, d) * (1.0 - 0.5 * d));
      }
    }
  }`;

/** What of the board is seen through the reading glass that lies on it: the board itself is drawn larger there, round the spot that lies behind the middle of the lens. */
const THROUGH = /* glsl */ `
  if (uLens.w > 0.0 && vNormal.y > 0.7 && cameraPosition.y > uLens.y + 1.0) {
    vec3 way_ = vPoint - cameraPosition, axis_ = uLens.xyz - cameraPosition;
    float r = length((way_ * (axis_.y / way_.y) - axis_).xz) / uLens.w;
    if (r < 1.05) {
      // Twice as large in the middle, a little less at the rim.
      vec2 off_ = (way_ - axis_ * (way_.y / axis_.y)).xz * (mix(0.42, 0.58, r * r) - 1.0);
      at.local.xz += off_; at.cm += off_;
    }
  }`;

export function* frame(kit) {
  const focus = { uPaneAt: { value: 0 }, uPaneSpan: { value: new THREE.Vector3() }, uFloor: { value: 0 }, uGlobe: { value: new THREE.Vector4() }, uLens: { value: new THREE.Vector4() } };
  const { x: [x0, x1], y: [y0, y1], deep } = WINDOW;
  const [w, h, x, y] = [x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2];
  const at = -deep + 3;
  const group = kit.group(kit.root, WALL);
  group.name = 'window';
  const box = (size, where) => new THREE.BoxGeometry(...size).translate(...where);

  // ─── The opening: plaster that was painted with the walls, its corner to the room round from use ───
  const lime = kit.make('plaster', {
    colour: '#a8a0b4', age: [0, 0.1, 0.5, 0.1], surface: `
      // Where the plaster was knocked off the corner.
      float knock = smoothstep(0.05, 0.09, at.cloud.a * 0.55 + at.fine.r * 0.45 - 0.62 - 0.22 * abs(at.cm.y - 3.6));
      s.tint = mix(s.tint, vec3(0.58, 0.55, 0.50) * (0.75 + 0.4 * at.fine.b), knock); s.rough = mix(s.rough, 0.95, knock);
      s.tint *= 1.0 - 0.22 * smoothstep(12.0, 0.0, abs(at.cm.x - 104.0) + 8.0 * (at.cloud.g - 0.5));` });
  const corner = strip([[0.06, -3.4], [0.06, 0, 1.0], [-deep, 0]], h + 3, { parts: 8 });
  kit.put(corner, lime, { parent: group, at: [x1, y + 1.5, 0], turn: [0, 0, 90], name: 'corner' });
  kit.put(merge([[flat([deep, h]), { at: [x0, y, -deep / 2], turn: [0, 90, 0] }], [flat([w, deep]), { at: [x, y1, -deep / 2], turn: [90, 0, 0] }]]), lime, { parent: group, still: true, name: 'reveal' });
  const side = kit.put(flat([deep, h]), lime, { parent: group, at: [x1 + 0.02, y, -deep / 2], turn: [0, -90, 0], still: true, casts: false, seen: false, name: 'reveal' });
  side.layers.disable(0);
  const mass = kit.put(merge([[[60, 230, 15], [x0 - 30, 48, -10]], [[60, 230, 15], [x1 + 30.4, 48, -10]], [[w + 4, 60, 15], [x, y0 - 31.6, -10]], [[w + 4, 50, 15], [x, y1 + 25, -10]]].map(([size, where]) => [new THREE.BoxGeometry(...size), { at: where }])), lime, { parent: group, seen: false, name: 'wall-mass' });
  mass.layers.disable(0);
  yield;

  // ─── The sashes: each a frame in a frame, with a bead to the glass and putty outside ───
  const wood = { value: linear('#8d6a48') };
  const white = kit.make('paint', {
    ...PAINT({
      gone: 'clamp(0.16 + 0.42 * at.edge * at.edge + 0.26 * (at.cloud.b - 0.45) + 0.30 * smoothstep(7.0, 0.0, vLocal.y - 10.0), 0.0, 0.92)',
      more: `
        // Rain stood on the lower rail; hands took hold of the middle.
        float low = smoothstep(9.0, 0.0, vLocal.y - 10.0);
        s.tint *= 1.0 - 0.30 * low * smoothstep(0.35, 0.75, at.cloud.a) * vec3(0.7, 0.85, 1.0);
        s.tint *= mix(vec3(1.0), vec3(0.80, 0.74, 0.66), smoothstep(0.55, 0.95, at.fine.r) * 0.35);`,
    }),
    colour: '#e4dfda', under: '#9fae9f', uniforms: { uWood: wood }, edges: true,
  });
  white.uniforms.uAge.value.set(0, 0.3, 0.45, 0.25);
  const many = kit.level.dense > 0.5 ? 2 : 1;
  const [frames, solid] = [[], []];
  const bar = (size, where, round = 0.3) => frames.push([block(size, round, { parts: many }), { at: where }]);
  const rail = y0 + h * 0.68;
  // What is fast in the wall.
  for (const a of [x0 + 0.65, x1 - 0.65]) bar([1.3, h - 0.2, 3.6], [a, y, at - 0.2], 0.2);
  for (const b of [y0 + 0.6, y1 - 0.6]) bar([w - 0.2, 1.2, 3.8], [x, b, at - 0.2], 0.2);
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [x0 + 1.42, x - 0.06] : [x + 0.06, x1 - 1.42];
    const [c, wide] = [(a + b) / 2, b - a];
    for (const v of [a + 1.75, b - 1.75]) bar([3.5, h - 2.7, 3], [v, y, at]);
    bar([wide - 7.02, 4.6, 2.92], [c, y0 + 3.65, at]);
    bar([wide - 7.02, 3.4, 2.92], [c, y1 - 3.1, at]);
    bar([wide - 7.02, 2, 2.2], [c, rail, at]);
    // A bead round each pane.
    for (const [lo, hi] of [[y0 + 5.95, rail - 1], [rail + 1, y1 - 4.8]]) {
      const [l, r] = [a + 3.5, b - 3.5];
      const bead = [[-0.9, 0], [0.85, 0, 0.12], [0.55, 0.42, 0.3], [0.1, 0.62, 0.05], [-0.9, 0.62]];
      frames.push([strip(bead, r - l, { parts: many }), { at: [c, lo, at] }], [strip(bead, r - l, { parts: many }), { at: [c, hi, at], turn: [0, 0, 180] }]);
      frames.push([strip(bead, hi - lo, { parts: many }), { at: [l, (lo + hi) / 2, at], turn: [0, 0, -90] }], [strip(bead, hi - lo, { parts: many }), { at: [r, (lo + hi) / 2, at], turn: [0, 0, 90] }]);
    }
  }
  // The strip that covers where the two meet.
  frames.push([block([3.4, h - 3, 1.1], 0.45, { parts: 4 }), { at: [x + 0.3, y, at + 1.95] }]);
  for (const a of [x0 + 2.4, x - 1.8, x + 1.8, x1 - 2.4]) solid.push([box([3.6, h - 0.4, 3], [a, y, at])]);
  for (const b of [y0 + 3, y1 - 2.4]) solid.push([box([w - 0.4, 5, 2.9], [x, b, at])]);
  solid.push([box([w - 6, 2, 2], [x, rail, at])]);
  kit.put(merge(frames), white, { parent: group, name: 'sashes', still: { shape: merge(solid), tint: linear('#e2dbe2').toArray().map((v) => v * 0.8) } });
  yield;

  // ─── What shuts them: a rod from top to bottom in its guides, with a handle ───
  const brass = kit.make('brass', { colour: '#8f7446', rough: [1, 0.24], age: [0, 0.5, 1, 0], surface: 's.tint *= mix(vec3(1.0), vec3(0.34, 0.27, 0.20), smoothstep(0.30, 0.95, at.cloud.a * 0.8 + at.fine.r * 0.25)); s.rough += 0.22 * smoothstep(0.30, 0.95, at.cloud.a * 0.8 + at.fine.r * 0.25);' });
  const z = at + 3.1;
  const metal = [[turned([[0, 0], [0.42, 0, 0.08], [0.42, h - 9, 0.08], [0, h - 9]], { sides: 6 + 3 * many }), { at: [x + 0.3, y0 + 3.4, z] }]];
  for (const b of [y0 + 7, y0 + 24, y0 + 62, y0 + 86]) {
    metal.push([block([2.5, 1.5, 0.22], 0.08, { parts: 1 }), { at: [x + 0.3, b, at + 2.58] }], [turned([[0.42, -0.45], [0.66, -0.45, 0.1], [0.66, 0.45, 0.1], [0.42, 0.45]], { sides: 6 + 3 * many, parts: 1 }), { at: [x + 0.3, b, z] }]);
    for (const s of [-1, 1]) metal.push([turned([[0, 0], [0.24, 0, 0.05], [0.18, 0.14, 0.08], [0, 0.17]], { sides: 4 + 2 * many, parts: 1 }), { at: [x + 0.3 + s * 0.98, b, at + 2.68], turn: [90, 0, 0] }]);
  }
  metal.push(
    [block([3, 9, 0.3], 0.12, { parts: 2 }), { at: [x + 0.3, y0 + 42, at + 2.6] }],
    [turned([[0, -1.1], [0.95, -1.1, 0.25], [1.0, 1.1, 0.25], [0, 1.1]], { sides: 6 + 4 * many, parts: many + 1 }), { at: [x + 0.3, y0 + 42, z + 0.1] }],
    [turned([[0, 0], [0.5, 0], [0.42, 1.4, 0.3], [0.36, 2.2, 0.2], [0, 2.3]], { sides: 6 + 3 * many, parts: 1 }), { at: [x + 0.3, y0 + 42, z + 0.7], turn: [90, 0, 0] }],
    [turned([[0, 0], [0.36, 0, 0.1], [0.3, 1.0, 0.2], [0.52, 1.5, 0.2], [0.34, 2.1, 0.3], [0.62, 5.6, 1.4], [0.42, 7.9, 0.5], [0.16, 8.3, 0.1], [0, 8.35]], { sides: 6 + 4 * many, parts: many + 1 }), { at: [x + 0.3, y0 + 42.3, z + 2.6], turn: [0, 0, 176] }],
  );
  kit.put(merge(metal), brass, { parent: group, name: 'window-handle' });
  yield;

  // ─── The board: thick, blue-grey, its front worn to the wood by elbows ───
  const [bx0, bx1] = [x0 - 5, x1 + 2];
  const size = [bx1 - bx0, 3, SILL.out + deep - 2];
  const blue = kit.make('paint', {
    ...PAINT({
      gone: `clamp(0.13 + 0.62 * at.edge * step(0.0, at.local.z) + 0.30 * smoothstep(9.0, 16.0, at.local.z + 5.0 * (at.cloud.b - 0.5)) * smoothstep(0.30, 0.62, at.cloud.r)
        + 0.36 * (at.cloud.a - 0.48) + 0.20 * smoothstep(5.0, 0.0, at.local.z + 13.0) * at.cloud.g, 0.0, 0.95)`,
      more: `
        if (flat_.y > 0.5) {
          vec2 on = at.local.xz;
          // Where pots stood and leaked: a brown ring, a white one, and the dull ground in it.
          vec2 r1 = on - vec2(13.0, 3.2), r2 = on - vec2(-1.5, 9.4), r3 = on - vec2(42.0, 8.6);
          float w1 = length(r1) + 0.10 * (at.fine.r - 0.5), w2 = length(r2) + 0.14 * (at.fine.g - 0.5), w3 = length(r3) + 0.10 * (at.fine.b - 0.5);
          float ring1 = smoothstep(0.34, 0.05, abs(w1 - 4.1)) * smoothstep(0.35, 0.6, at.fine.a + 0.2 * sin(atan(r1.x, r1.y) * 2.0));
          float ring2 = smoothstep(0.16, 0.03, abs(w2 - 3.3)) * smoothstep(0.42, 0.6, at.fine.r + 0.25 * sin(atan(r2.x, r2.y) + 1.0));
          float ring3 = smoothstep(0.22, 0.03, abs(w3 - 3.6)) * smoothstep(0.40, 0.6, at.fine.g + 0.25 * sin(atan(r3.x, r3.y) * 2.0 + 2.0));
          s.tint = mix(s.tint, vec3(0.16, 0.105, 0.07), 0.55 * ring1 * (1.0 - scar.y));
          s.tint = mix(s.tint, vec3(0.55, 0.54, 0.52), 0.40 * max(ring2, ring3));
          s.rough += 0.12 * smoothstep(4.0, 3.6, w1) + 0.2 * max(ring2, ring3);
          // The sun took the blue out of it where nothing stood.
          s.tint = mix(s.tint, s.tint * vec3(1.10, 1.06, 1.0), smoothstep(0.25, 0.8, at.cloud.g) * (1.0 - scar.x));
          // Two ladybirds, asleep for the winter: half a centimetre, too small to be made out without the glass, which lies over the one or, on an upright screen, over the other.
          vec2 b_ = mat2(0.80, -0.60, 0.60, 0.80) * (on - (on.x < 21.0 ? vec2(5.5, 1.75) : vec2(36.7, 9.25))) / 0.29;
          float fine_ = 0.02 + 0.7 * length(fwidth(b_));
          if (dot(b_, b_) < 6.0) {
            float e = length(b_ * vec2(1.0, 1.22)), side_ = abs(b_.y);
            float leg = 1.0;
            for (int i = 0; i < 3; i++) { float x = 0.52 - 0.5 * float(i), bend = x + (0.55 - 0.55 * float(i)) * (side_ - 0.7); leg = min(leg, abs(b_.x - bend) + step(1.0, side_)); }
            float on_ = smoothstep(1.0 + fine_, 1.0 - fine_, e);
            s.tint *= 1.0 - 0.6 * smoothstep(1.55, 0.9, length(b_ * vec2(1.0, 1.15) - vec2(-0.08, 0.12)));
            s.tint = mix(s.tint, vec3(0.012), smoothstep(0.06 + fine_, 0.03, leg));
            float dots = min(min(length(vec2(b_.x - 0.42, side_)) - 0.17, length(vec2(b_.x - 0.18, side_ - 0.46)) - 0.15), min(length(vec2(b_.x + 0.24, side_ - 0.30)) - 0.17, length(vec2(b_.x + 0.52, side_ - 0.46)) - 0.11));
            float dark_ = max(smoothstep(fine_, -fine_, dots), max(smoothstep(0.03 + fine_, 0.01, side_) * step(b_.x, 0.6), smoothstep(0.60 - fine_, 0.60 + fine_, b_.x + 0.12 * side_)));
            vec3 shell_ = mix(vec3(0.50, 0.035, 0.012), vec3(0.010), dark_);
            shell_ = mix(shell_, vec3(0.62, 0.58, 0.46), smoothstep(0.13 + fine_, 0.13 - fine_, length(vec2(b_.x - 0.76, side_ - 0.30))));
            s.tint = mix(s.tint, shell_, on_); s.rough = mix(s.rough, 0.22, on_); s.coat = max(s.coat, 0.8 * on_); s.coatRough = mix(s.coatRough, 0.12, on_);
            tilt = mix(tilt, transpose(mat2(0.80, -0.60, 0.60, 0.80)) * b_ * 0.85, on_);
          }
        }`,
    }),
    colour: '#646d90', under: '#b4b2c0', rough: [0.5, 0.52], shine: 0.03, edges: true, uniforms: { uWood: { value: linear('#80664f') }, ...focus }, point: THROUGH, last: FOCUS,
  });
  const lies = new THREE.Vector3();
  kit.every(() => {
    group.getWorldPosition(lies);
    focus.uPaneAt.value = lies.z - deep + 3;
    focus.uPaneSpan.value.set(x0 + 5 + lies.x, x + lies.x, x1 - 5 + lies.x);
    focus.uFloor.value = y0 + lies.y;
    for (const [id, one, r, y] of [['globe', focus.uGlobe, 3.9, 0], ['magnifier', focus.uLens, 3.2, 0]]) {
      const object = kit.things.get(id)?.object;
      if (object) object.localToWorld(lies.set(id === 'globe' ? 0 : -3.3, y, 0)), one.value.set(lies.x, lies.y, lies.z, object.visible ? r : 0);
    }
  });
  blue.uniforms.uAge.value.set(0, 0.22, 0.5, 0);
  const board = kit.put(block(size, 0.85, { parts: 5 }), blue, { parent: group, at: [(bx0 + bx1) / 2, y0 - 1.5, SILL.out - size[2] / 2], still: { shape: new THREE.BoxGeometry(...size), tint: linear('#7f88ab').toArray() }, name: 'sill' });
  // Iron brackets under what stands out; nobody sees them on a phone.
  const fineEnough = kit.level.dense >= 0.5;
  const iron = kit.make('iron', { colour: '#4a3f58' });
  if (fineEnough) kit.put(merge([x0 + 14, x, x1 - 12].flatMap((b) => [[pipe([[b, y0 - 14, 0.8], [b, y0 - 9.5, 4.2], [b, y0 - 5.6, 9], [b, y0 - 3.4, 13]], 0.75, { sides: 10, steps: 20 }), {}], [block([2.4, 0.5, 13], 0.12, { parts: 1 }), { at: [b, y0 - 3.3, 7] }], [block([2.4, 13, 0.5], 0.12, { parts: 1 }), { at: [b, y0 - 9.5, 0.4] }]])), iron, { parent: group, name: 'brackets' });
  yield;

  // ─── The curtains, drawn aside on their rail ───
  const cloth = kit.make('curtain', {
    side: THREE.DoubleSide, through: 0.2, surface: `
      // Woven of thick and thin threads; a hem sewn at its foot.
      vec4 thread = clouds(at.cm * vec2(9.0, 0.35), 5.0), across_ = clouds(at.cm * vec2(0.35, 9.0) + 3.0, 5.0);
      s.tint *= 0.80 + 0.22 * thread.r + 0.20 * across_.g; tilt += 0.22 * vec2(thread.b - 0.5, across_.b - 0.5);
      float hem = smoothstep(0.06, 0.0, abs(at.cm.y - 121.4)) * step(0.3, fract(at.cm.x * 2.2));
      s.tint *= 1.0 - 0.35 * hem; s.through *= at.cm.y > 121.4 ? 0.45 : 1.0;
      s.tint = mix(s.tint, vec3(dot(s.tint, vec3(0.33))) * 1.25, 0.22 * at.cloud.r);` });
  const fine = kit.level.dense;
  const [hangs, boxes] = [[], []];
  for (const [middle, width, count, seed, cells] of [[x0 - 36, 24, 5, 3, 44], [x1 + 11.5, 14.5, 3, 8, 56]]) {
    const curtain = sheet([width, 126], [Math.round(cells * (0.5 + 0.5 * fine)), Math.round(20 * (0.4 + 0.6 * fine))], 0.09, (u, v) => {
      const down = Math.max(0, (v + 63) / 126);
      const t = (u / width + 0.5) * count;
      const swing = 0.55 * Math.sin(t * 1.7 + seed) + (0.45 * Math.sin(down * 3.1 + t * 0.9 + seed) + 0.2 * Math.sin(down * 8 + t * 2 + seed)) * down;
      const phase = t * 2 * Math.PI + swing;
      const wide = (1 + 0.14 * down) * u;
      const depth = (1.15 + 1.75 * down ** 0.7) * (0.75 + 0.4 * Math.sin(t * 2.3 + seed * 1.3));
      const crease = 0.10 * Math.sin(u * 2.9 + v * 0.35 + 2 * Math.sin(v * 0.11 + seed)) * Math.sin(v * 0.21 + u * 0.7) + 0.05 * Math.sin(v * 0.9 + u * 1.7);
      // A fold leans over: rounder in front than behind.
      return [wide + 0.95 * Math.sin(2 * phase + 0.5) * down + 0.5 * Math.cos(phase) * (0.4 + down), -v - 0.7 * down * Math.sin(phase * 0.5 + seed), depth * (Math.sin(phase) + 0.22 * Math.sin(2 * phase + 1)) + crease];
    });
    const where = { at: [middle, y1 + 8 - 63, 8.5] };
    hangs.push([curtain, where]);
    boxes.push([new THREE.BoxGeometry(width, 126, 3), where]);
    yield;
  }
  kit.put(merge(hangs), cloth, { parent: group, still: { shape: merge(boxes) }, name: 'curtains' });
  const rod = kit.make('wood', { colour: '#6b452f' });
  const long = x1 + 18 - (x0 - 50);
  kit.put(merge([[turned([[0, 0], [0.8, 0], [0.8, long], [0, long]], { sides: 20 }), { at: [x0 - 50, y1 + 9.4, 8.5], turn: [0, 0, -90] }], ...[x0 - 50, x1 + 18].map((a) => [new THREE.SphereGeometry(1.5, 20, 14), { at: [a, y1 + 9.4, 8.5] }]), ...[x0 - 44, x1 + 3].map((a) => [block([1.4, 1.4, 9], 0.3), { at: [a, y1 + 9.4, 4.4] }])]), rod, { parent: group, name: 'rail' });
  yield;
  return { group, blue, board, white };
}
