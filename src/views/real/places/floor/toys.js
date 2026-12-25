import * as THREE from 'three';
import { FLOOR_DEFS } from '../../../../objects/floor.js';
import { INKS } from '../../../../util/inks.js';
import { ball as sphere, block, merge, pipe, sheet, turned } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';
import { cuts, slab, through } from './forms.js';
import { written } from './writing.js';

/**
 * What lies on the rug (src/objects/ball.js, markers.js, paper.js, controller.js, note.js): each an object of its own, with the 3D's origin, footprint and grip. The flags
 * are what the 3D's things give their body: ball { turn: [x, y, z, w] }, markers { colour }, paper { marks }, controller { down: [five] }, note { text }.
 */
const definition = (id) => FLOOR_DEFS.find((one) => one.id === id);

/** A rubber ball from a petrol station: red, a cream band with a blue line round it, its seam, its plug, and every wall it ever met. */
function ball(kit) {
  const object = kit.group();
  const skin = kit.group(object);
  const start = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0.2, 0.6));
  skin.quaternion.copy(start);
  const red = kit.make('rubber', {
    colour: '#a63f37', rough: [0.9, 0], coat: 0.22, coatRough: 0.46, age: [0, 0.3, 0.6, 0.15],
    surface: `
      vec3 d = normalize(at.local); float h = asin(d.y) * 3.0, wob = 0.03 * (at.fine.r - 0.5);
      vec3 plain = s.tint / uColour;
      float band = smoothstep(0.02, -0.02, abs(h + wob) - 0.88), line_ = smoothstep(0.02, -0.02, abs(h + wob) - 0.27);
      // Paint on rubber: it cracks where the ball gives, and comes off in flakes.
      float worn_ = smoothstep(0.53, 0.60, at.cloud.r * 0.45 + at.fine.a * 0.62), crack = smoothstep(0.035, 0.0, cells(at.cm * 1.6 + 30.0, ivec2(128), 5, 1.0).w) * band;
      s.tint = mix(s.tint, vec3(0.70, 0.62, 0.43) * plain, band * (1.0 - 0.75 * worn_)); s.tint = mix(s.tint, vec3(0.075, 0.13, 0.30) * plain, line_ * (1.0 - 0.9 * smoothstep(0.44, 0.58, at.fine.g * 0.6 + at.cloud.b * 0.4)));
      s.tint *= 1.0 - 0.10 * crack; float ridge = smoothstep(0.05, 0.0, abs(abs(h) - 0.90)); s.tint *= 1.0 - 0.25 * ridge;
      float seam = smoothstep(0.035, 0.0, abs(d.x) * 3.0); s.tint *= 1.0 + 0.16 * seam; s.rough += 0.1 * seam; tilt.x += 0.35 * smoothstep(0.07, 0.0, abs(d.x * 3.0)) * sign(d.x);
      float plug = length(d.xz * 3.0) + step(d.y, 0.0) * 9.0; s.tint *= 1.0 - 0.6 * smoothstep(0.04, 0.0, abs(plug - 0.42)) - 0.5 * smoothstep(0.1, 0.05, plug);
      float scuff = smoothstep(0.55, 0.75, at.fine.b * 0.6 + at.cloud.a * 0.5) * smoothstep(0.90, 0.62, abs(d.y)); s.tint = mix(s.tint, vec3(0.30, 0.20, 0.17), 0.35 * scuff); s.coat *= 1.0 - scuff; s.rough += 0.16 * scuff;`,
  });
  kit.put(sphere(3, { sides: cuts(kit, 50) }), red, { parent: skin, name: 'ball' });
  kit.thing(definition('ball'), { object, show: ({ turn }) => skin.quaternion.copy(turn ? new THREE.Quaternion(...turn) : start) });
}

/** Four felt pens in a rubber band, tips to −X; the one out of its cap is pushed forward and lies below. */
function markers(kit) {
  const [LENGTH, THICK, OUT, BACK] = [6.4, 0.72, 1.1, 0.8]; // of src/objects/markers.js
  const object = kit.group();
  const bundle = kit.group(object);
  const barrel = [[0, 3.32], [0.40, 3.32, 0.05], [0.44, 3.05, 0.04], [0.60, 3.0, 0.08], [THICK, 2.9, 0.06], [THICK, -2.95, 0.05], [0.62, -3.0, 0.04], [0.60, -3.35, 0.05], [0.42, -3.6, 0.1], [0.38, -4.02, 0.05], [0.24, -4.06]].reverse();
  const cap = [[0, -4.75], [0.52, -4.72, 0.12], [0.70, -3.9, 0.2], [0.80, -2.6, 0.03], [0.76, -2.5, 0.03], [THICK, -2.5]];
  const sides = cuts(kit, 20);
  const pens = INKS.map((colour, i) => {
    const pen = kit.group(bundle, [0, Math.cos((i * Math.PI) / 2) * -THICK * 0.985, Math.sin((i * Math.PI) / 2) * -THICK * 0.985]);
    pen.rotation.set(0, 0, -Math.PI / 2);
    const spun = kit.group(pen);
    spun.rotation.y = i * 2.1 + 0.7;
    const ink = new THREE.Color(colour);
    // Pen, nib and cap in one: the cap is the end of the list, and is left out for the pen that is open.
    const body = merge([[turned(barrel, { sides, parts: 2 }), {}], [turned([[0, -4.74], [0.10, -4.68, 0.06], [0.25, -4.4, 0.08], [0.26, -4.0]], { sides: 12, parts: 2 }), {}]]);
    const open = body.index.count;
    const shape = merge([[body, {}], [turned(cap, { sides, parts: 2 }), {}]]);
    const capped = { value: 1 };
    kit.put(shape, kit.make('plastic', {
      colour: '#d9d3c2', scale: 0.3, bump: 0.25, rough: [0.75, 0], age: [0, 0.05, 0.7, 0.35], own: 'uniform vec3 uInk; uniform float uCapped;', uniforms: { uInk: { value: ink }, uCapped: capped },
      surface: `
        float y = at.local.y, turn_ = atan(at.local.x, at.local.z);
        vec3 own_ = uInk * (s.tint / uColour);
        s.tint = mix(s.tint, own_, smoothstep(2.88, 2.92, y));
        float stripe = smoothstep(1.02, 1.06, y) * smoothstep(1.5, 1.46, y), print = step(abs(turn_), 0.42) * step(-2.0, y) * step(y, 0.6) * step(0.35, fract(y * 1.7 + 0.3 * sin(y * 9.0))) * step(0.12, abs(turn_ + 0.1 * sin(y * 21.0)));
        float worn_ = smoothstep(0.42, 0.62, at.fine.r); s.tint = mix(s.tint, uInk, 0.95 * stripe * (1.0 - 0.6 * worn_)); s.tint = mix(s.tint, vec3(0.06), 0.8 * print * (1.0 - worn_));
        if (uCapped > 0.5 && y < -2.49) {
          float r_ = 0.5 + 0.5 * cos(turn_ * 14.0), g_ = smoothstep(-2.75, -2.95, y) * smoothstep(-4.1, -3.8, y);
          s.tint = own_ * (1.0 - 0.4 * r_ * g_); tilt.x += 0.3 * g_ * sin(turn_ * 14.0);
        } else {
          // The ink got out where the nib goes in; the nib is felt.
          float nib = smoothstep(-4.03, -4.07, y);
          s.tint = mix(s.tint, uInk * 0.6, 0.8 * smoothstep(-3.05, -3.6, y + 0.4 * (at.fine.g - 0.5))); s.tint = mix(s.tint, uInk * (0.7 + 0.4 * at.fine.r), nib); s.rough = mix(s.rough, 0.95, nib);
        }`,
    }), { parent: spun, name: `pen-${i}` });
    return { pen, shape, capped, open, all: shape.index.count };
  });
  // The band goes round twice, and crosses itself.
  const round = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2, r = 0.10 + THICK * (1 + 0.985 * Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
    return [BACK + 1.15 + 0.34 * Math.cos(a / 2) + 0.05 * Math.sin(a * 3), r * Math.cos(a), r * Math.sin(a)];
  });
  kit.put(pipe(round, 0.13, { sides: 5, steps: cuts(kit, 110), closed: true, flat: 1 }), kit.make('rubber', { colour: '#b98a5a', through: 0.12, age: [0, 0.1, 0.5, 0.4] }), { parent: object, name: 'band' });
  kit.thing(definition('markers'), {
    object, show: ({ colour = 0 }) => {
      bundle.rotation.x = (-colour * Math.PI) / 2;
      pens.forEach(({ pen, shape, capped, open, all }, i) => {
        pen.position.x = BACK - (i === colour ? OUT : 0);
        capped.value = i === colour ? 0 : 1;
        shape.setDrawRange(0, i === colour ? open : all);
      });
    },
  });
}

/** A few sheets from a school pad, the top one to draw on: ruled in pale blue, its corner thumbed. Its drawing is the game's own 22 × 21 squares, drawn as lines of a pen. */
const [ACROSS, DOWN] = [22, 21];
function paper(kit) {
  const object = kit.group();
  const [w, d] = [11.2, 10.8];
  const bytes = new Uint8Array(ACROSS * DOWN * 4);
  const map = new THREE.DataTexture(bytes, ACROSS, DOWN);
  const free = new THREE.Group();
  free.dispose = () => map.dispose();
  object.add(free);
  const curl = (k, lift) => (u, v) => { const c = Math.max(0, (u + v) / 11 - 0.62), e = Math.max(0, (-u - v) / 11 - 0.80); return [u, 0.05 * k + lift * c * c * 3 + 0.5 * e * e + 0.02 * Math.sin(u * 0.7 + k) * Math.sin(v * 0.6), v]; };
  const under = [[-0.20, 3.4, 0.05], [-0.13, -2.2, 0.1], [-0.05, 1.3, 0.16]].map(([y, turn, lift], i) => [sheet([w - 0.1, d - 0.1], [5, 5], 0.05, curl(0.2, lift * 3)), { at: [0.1 * i - 0.1, y, 0.06 * i], turn: [0, turn, 0] }]);
  kit.put(merge(under), kit.make('paper', { colour: '#e2d9c2', through: 0, age: [0, 0.05, 0.35, 0.35] }), { parent: object, name: 'pad' });
  kit.put(sheet([w, d], [cuts(kit, 18), cuts(kit, 18)], 0.022, curl(1, 1.7)), kit.make('paper', {
    colour: '#ebe4d1', through: 0, age: [0, 0.03, 0.25, 0.2], uniforms: { uMarks: { value: map }, uInks: { value: INKS.map((c) => new THREE.Color(c)) } },
    own: `uniform sampler2D uMarks; uniform vec3 uInks[${INKS.length}];
      int inkAt(ivec2 c) { return any(lessThan(c, ivec2(0))) || any(greaterThanEqual(c, ivec2(${ACROSS}, ${DOWN}))) ? 0 : int(texelFetch(uMarks, c, 0).r * 255.0 + 0.5); }
      float toLine(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; return length(q - d * clamp(dot(q, d) / max(dot(d, d), 1e-6), 0.0, 1.0)); }`,
    surface: `
      float ruled = smoothstep(0.022, 0.006, abs(fract(at.cm.y / 0.85 + 0.35) - 0.5) * 0.85), margin = smoothstep(0.022, 0.006, abs(at.cm.x - 1.7));
      s.tint = mix(s.tint, vec3(0.30, 0.42, 0.62), 0.42 * ruled * step(1.2, at.cm.y)); s.tint = mix(s.tint, vec3(0.72, 0.28, 0.26), 0.45 * margin);
      // From square to square of one colour goes a line, not quite straight.
      vec2 g = at.cm / vec2(${w}, ${d}) * vec2(${ACROSS}.0, ${DOWN}.0) + 0.16 * (at.fine.rg - 0.5) + 0.10 * vec2(sin(at.cm.y * 2.3), sin(at.cm.x * 2.7));
      ivec2 c0 = ivec2(floor(g)); float near = 9.0; int which = 0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        ivec2 c = c0 + ivec2(i, j); int ink_ = inkAt(c); if (ink_ == 0) continue; vec2 m = vec2(c) + 0.5;
        float l = length(g - m);
        for (int k = 0; k < 4; k++) { ivec2 o = k == 0 ? ivec2(1, 0) : k == 1 ? ivec2(0, 1) : k == 2 ? ivec2(1, 1) : ivec2(-1, 1); if (inkAt(c + o) == ink_) l = min(l, toLine(g, m, m + vec2(o))); if (inkAt(c - o) == ink_) l = min(l, toLine(g, m, m - vec2(o))); }
        if (l < near) { near = l; which = ink_; }
      }
      if (which > 0) { float felt = smoothstep(0.46, 0.36, near + 0.10 * (at.fine.b - 0.5)); s.tint = mix(s.tint, uInks[which - 1] * (0.55 + 0.5 * at.fine.r), felt * (0.88 - 0.25 * smoothstep(0.1, 0.4, near))); }`,
  }), { parent: object, at: [0, 0.19, 0], turn: [0, 0.4, 0], name: 'sheet' });
  let shown = null;
  kit.thing(definition('paper'), {
    object, show: ({ marks = '' }) => {
      if (marks === shown) return;
      shown = marks;
      for (let i = 0; i < ACROSS * DOWN; i++) bytes[i * 4] = marks[i] >= '0' && marks[i] <= '9' ? Number(marks[i]) + 1 : 0;
      map.needsUpdate = true;
    },
  });
}

/** Two controllers of an old console: two halves of plastic with a seam, a cross, two small buttons, two round ones, and the stump of a lead. The second was chewed. */
const BUTTONS = [{ at: [-3.1, -0.4] }, { at: [-0.6, 0.9] }, { at: [0.7, 0.9] }, { at: [2.4, 0.3], round: 0.72 }, { at: [3.9, -0.7], round: 0.72 }]; // of src/objects/controller.js
function controller(kit, id, { shell, dark, buttons, bitten }) {
  const object = kit.group();
  // Seen from above, y away from the player.
  const half = [[0, 3.0], [1.6, 3.02], [3.4, 2.98], [4.7, 2.7], [5.4, 1.9], [5.58, 0.4], [5.55, -1.3], [5.1, -2.7], [4.0, -3.4], [2.9, -3.0], [2.2, -1.95], [1.1, -1.62], [0, -1.6]];
  const points = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].reverse();
  let line = through(points, bitten ? cuts(kit, 84) : cuts(kit, 60));
  if (bitten) {
    // Three teeth went in here, more than once.
    line = line.map(([x, y]) => [x, y > 2.2 ? y - [-4.1, -3.45, -2.8].reduce((sum, a) => sum + 0.42 * Math.exp(-(((x - a) / 0.2) ** 2)), 0) : y]);
  }
  const profile = [[1.0, -0.9], [0.22, -0.72, 0.4], [0, -0.1, 0.2], [0.02, -0.05, 0.02], [0.09, -0.02, 0.02], [0.09, 0.02, 0.02], [0.02, 0.05, 0.02], [0, 0.2, 0.2], [0.24, 0.76, 0.42], [1.0, 0.9]];
  const skin = kit.make('plastic', {
    colour: shell, edges: true, under: bitten ? '#93aca4' : '#cbc5b6', bump: 1.5, age: [0.2, 0.22, 0.85, bitten ? 0.05 : 0.5], own: 'uniform float uBitten;', uniforms: { uBitten: { value: bitten ? 1 : 0 } },
    surface: `
      vec2 l = at.local.xz; float top_ = smoothstep(0.80, 0.88, at.local.y);
      // Round the buttons a dish, darker for the dirt in it.
      float ring_ = min(abs(length(l - vec2(2.4, 0.3)) - 0.86), abs(length(l - vec2(3.9, -0.7)) - 0.86)); ring_ = min(ring_, max(abs(l.x + 3.1) - 0.44, abs(l.y + 0.4) - 1.24) < 0.0 || max(abs(l.x + 3.1) - 1.24, abs(l.y + 0.4) - 0.44) < 0.0 ? 0.0 : 1.0);
      s.tint *= 1.0 - 0.55 * top_ * smoothstep(0.12, 0.0, ring_);
      float seam_ = smoothstep(0.06, 0.02, abs(at.local.y)); s.tint *= 1.0 - 0.7 * seam_;
      // Thumbs polished it where they lie.
      s.rough -= 0.14 * top_ * smoothstep(3.0, 1.0, min(length(l - vec2(-3.1, 0.8)), length(l - vec2(3.3, 0.7))));
      float bite = uBitten * smoothstep(-1.9, -2.5, at.local.z) * smoothstep(1.35, 0.9, abs(at.local.x + 3.45)); float mark_ = smoothstep(0.24, 0.10, abs(fract((at.local.x + 4.42) / 0.65) - 0.5) * 0.65);
      s.tint = mix(s.tint, uUnder * (0.7 + 0.5 * at.fine.r), 0.7 * bite * smoothstep(0.3, 0.6, at.fine.g + 0.3 * mark_)); s.tint *= 1.0 - 0.5 * bite * mark_; s.rough += 0.25 * bite; tilt += bite * 0.5 * (at.fine.rb - 0.5);`,
  });
  const body = slab(line, profile, { parts: 2 }).rotateX(-Math.PI / 2);
  kit.put(body, skin, { parent: object, name: id });
  const plain = [[0, -0.7], [0, 0.2, 0.12], [0.16, 0.24]];
  const cross = [[0.38, 0.38], [0.38, 1.15], [-0.38, 1.15], [-0.38, 0.38], [-1.15, 0.38], [-1.15, -0.38], [-0.38, -0.38], [-0.38, -1.15], [0.38, -1.15], [0.38, -0.38], [1.15, -0.38], [1.15, 0.38]];
  const caps = BUTTONS.map(({ at: [x, z], round }, i) => {
    const shape = round ? turned([[round, -0.7], [round, 0.22, 0.14], [round - 0.2, 0.30, 0.1], [0, 0.24]], { sides: cuts(kit, 24), parts: 2 })
      : i ? slab([[0.42, -0.24], [0.42, 0.24], [-0.42, 0.24], [-0.42, -0.24]], plain, { parts: 2 }).rotateX(-Math.PI / 2)
        : merge([[slab(cross, plain, { parts: 2 }).rotateX(-Math.PI / 2), {}], [turned([[0.30, 0.25], [0.24, 0.29], [0, 0.22]], { sides: 12, parts: 1 }), {}]]);
    return [shape, { at: [x, 0.9, z] }];
  });
  // The dark field between them, a sleeve for the lead, and the lead: cut with scissors, or bitten through.
  const lead = bitten ? [[1.6, 0.1, -2.8], [1.6, 0.1, -3.5], [1.7, 0.02, -4.0]] : [[0, 0.1, -2.8], [0, 0.1, -3.5], [-0.05, 0.05, -4.0]];
  const [end, strands, random] = [lead.at(-1), [], chance(bitten ? 5 : 3)];
  for (let i = 0; i < 7; i++) { const a = i * 0.9, r = i ? 0.08 : 0; strands.push([pipe([[r * Math.cos(a), r * Math.sin(a), 0], [r * 1.5 * Math.cos(a), r * 1.5 * Math.sin(a), -0.2], [r * (2 + 2 * random()) * Math.cos(a), r * 2.6 * Math.sin(a), -0.3 - 0.25 * random()]], 0.022, { sides: 3, steps: 3 }), { at: end }]); }
  // Everything on the shell is one: a button that is pressed is a few points that go down.
  const points_ = caps.map(([shape]) => shape.attributes.position.count);
  const top = merge([
    ...caps,
    [block([4.5, 0.14, 1.0], 0.06, { parts: 1 }), { at: [0, 0.91, -1.6] }],
    [turned([[0.42, 0], [0.42, 0.18], [0.34, 0.2], [0.34, 0.34], [0.4, 0.36], [0.4, 0.5], [0.3, 0.52], [0.3, 0.7], [0.2, 0.72]], { sides: 10, parts: 1 }), { at: [lead[0][0], 0.1, -2.9], turn: [-90, 0, 0] }],
    [pipe(lead, 0.17, { sides: 7, steps: 8 }), {}], ...strands,
  ]);
  kit.put(top, kit.make('newPlastic', { colour: dark, rough: [1, 0.12], age: [0, 0.3, 0.7, 0], uniforms: { uOnes: { value: [buttons[0], buttons[3], buttons[4]].map((c) => new THREE.Color(c)) } }, own: 'uniform vec3 uOnes[3];',
    surface: `if (at.local.z > -1.05 || abs(at.local.x) > 2.3) { s.tint *= uOnes[at.local.x < 1.5 ? 0 : at.local.x < 3.15 ? 1 : 2] / uColour; s.rough = mix(s.rough, 0.42, 0.5); }
    float print = step(0.975, at.local.y) * step(abs(at.local.z + 1.6), 0.17) * step(abs(at.local.x), 1.5) * step(0.3, fract(at.local.x * 1.9 + 0.3)) * step(0.2, abs(fract(at.local.x * 3.8) - 0.5) + 0.3 * step(0.07, abs(at.local.z + 1.6))); s.tint = mix(s.tint, vec3(0.55, 0.52, 0.45), 0.6 * print);
    // The lead's copper.
    float copper = step(at.local.z, -4.01); s.tint = mix(s.tint, vec3(0.72, 0.32, 0.15), copper); s.metal = copper; s.rough = mix(s.rough, 0.35, copper);` }), { parent: object, name: `${id}-top` });
  const { position } = top.attributes;
  const low = points_.map(() => 0);
  kit.thing(definition(id), {
    object, show: ({ down = [] }) => {
      let from = 0;
      points_.forEach((many, i) => {
        const now = down[i] > 0 ? 0.24 : 0;
        if (now !== low[i]) {
          for (let k = from; k < from + many; k++) position.setY(k, position.getY(k) + low[i] - now);
          low[i] = now;
          position.needsUpdate = true;
        }
        from += many;
      });
    },
  });
}

/** A note that came under the door: half a page, folded once. It is there from when it comes until it is thrown away, so without a mark it is nowhere. */
function note(kit, n) {
  const id = `note-${n}`;
  const object = kit.group();
  const [w, d] = [11, 7.5];
  const shape = sheet([w, d], [cuts(kit, 12), cuts(kit, 6)], 0.02, (u, v) => { const fold = Math.abs(u + 0.2 * Math.sin(n)); return [u, 0.015 + 0.42 * Math.max(0, fold / 5.5) ** 1.5 * (0.6 + 0.4 * Math.sin(n * 2 + Math.sign(u))) - 0.08 + 0.10 * Math.exp(-fold * 3) + 0.03 * Math.sin(v * 0.9 + u * 0.4), v]; });
  const colour = ['#efe6cf', '#ece3cd', '#e9e2d2', '#f0e6c8', '#e8dfcc', '#ede4d0'][n - 1];
  const material = kit.make('paper', { colour, through: 0, uniforms: {}, surface: `float fold_ = smoothstep(0.10, 0.0, abs(at.cm.x - ${(w / 2 - 0.2 * Math.sin(n)).toFixed(2)})); s.tint *= 1.0 - 0.16 * fold_;` });
  const { uTint, uForm, uTile } = material.uniforms;
  const plain = [uTint.value, uForm.value, uTile.value];
  kit.put(shape, material, { parent: object, name: id });
  let [says, tile] = [null, null];
  kit.thing(definition(id), {
    object, show: ({ text = '' }, { marks }) => {
      object.visible = Boolean(marks?.[id]?.at) && !marks[id].away;
      if (!object.visible || text === says) return;
      says = text;
      if (tile) kit.tiles.free(tile);
      tile = text ? `${id}: ${text}` : null;
      const own = tile && kit.tiles.get(tile, written(text, [w, d], tile, { flip: true }));
      [uTint.value, uForm.value, uTile.value] = own ? [own.tint, own.form, own.cm] : plain;
    },
  });
}

export function* toys(kit) {
  ball(kit);
  yield;
  markers(kit);
  yield;
  paper(kit);
  yield;
  controller(kit, 'controller', { shell: '#b9b3a6', dark: '#4a4650', buttons: ['#35323b', '', '', '#b9433b', '#b9433b'] });
  yield;
  controller(kit, 'controller-2', { shell: '#6f8f86', dark: '#3f554f', buttons: ['#3b3540', '', '', '#cda636', '#825490'], bitten: true });
  yield;
  for (let n = 1; n <= 6; n++) note(kit, n);
  yield;
}
