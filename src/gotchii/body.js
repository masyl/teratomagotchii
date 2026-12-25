import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { clamp, lerp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { createGlow } from './glow.js';
import { CELL_CORNERS, createInk } from './ink.js';
import { createInkCells } from './inkCells.js';
import { createTattoos } from './tattoos.js';
import { BUMPS, PUCKER, RADIUS, bell, direction, makeAnchor } from './shape.js';

/** Gotchii's two bags, the outer skin and the smooth lining: low-poly balls that follow the shape. */

/**
 * The skin's texture is neutral: a grey plain and speckles that lighten or darken it. The colour is in
 * the vertices (`paint`), so any skin colour, even one with an empty channel, can turn sallow or grimy.
 */
const PLAIN = 0.62;
const SPECKLE = { light: [1.12, 1.25, 1.22], dark: [0.86, 0.76, 0.78] };
/** cm covered by one repeat of the 16-texel skin texture. */
const TILE = 9;
const BUMP_FROM = 0.12;

const speckled = (base, light, dark, seed, lights, darks) =>
  pixelTexture({
    size: [16, 16],
    seed,
    draw(put, rng) {
      put(0, 0, base, 16, 16);
      for (let i = 0; i < lights; i++) put(rng() * 16, rng() * 16, light, 1 + rng() * 3, 1 + rng() * 2);
      for (let i = 0; i < darks; i++) put(rng() * 16, rng() * 16, dark, 1 + rng() * 1.5, 1);
    },
  });

/** Mix of two display colours for the speckles: near the base, so that he stays smooth and cute. */
const between = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** The texel that multiplies the plain by `factors`, linear. */
const texel = (factors) => `#${new THREE.Color(...factors.map((k) => k * PLAIN)).getHexString()}`;

/** A ball whose triangles have their own colour. `colour(face, target)` gives a multiplier of the texture. */
function createBag({ shape, lining, map }) {
  const source = new THREE.IcosahedronGeometry(1, 8);
  const rest = source.attributes.position;
  const anchors = [];
  const cornerOf = [];
  const known = new Map();
  const v = new THREE.Vector3();
  for (let i = 0; i < rest.count; i++) {
    v.fromBufferAttribute(rest, i).normalize();
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!known.has(key)) {
      known.set(key, anchors.length);
      anchors.push(makeAnchor(v, lining));
    }
    cornerOf.push(known.get(key));
  }
  source.dispose();

  const position = new THREE.BufferAttribute(new Float32Array(cornerOf.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.BufferAttribute(new Float32Array(cornerOf.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const paintAt = new Float32Array(cornerOf.length * 3).fill(1);
  const uv = new Float32Array(cornerOf.length * 2);
  const faces = [];
  for (let i = 0; i < cornerOf.length; i += 3) {
    const dirs = [0, 1, 2].map((k) => anchors[cornerOf[i + k]].dir);
    const middle = new THREE.Vector3().add(dirs[0]).add(dirs[1]).add(dirs[2]).normalize();
    faces.push(middle);
    // The texture is projected along the axis the face looks at.
    const [ax, ay, az] = [Math.abs(middle.x), Math.abs(middle.y), Math.abs(middle.z)];
    dirs.forEach((dir, k) => {
      const [s, t] = ay > ax && ay > az ? [dir.x, dir.z] : ax > az ? [dir.z, dir.y] : [dir.x, dir.y];
      uv[(i + k) * 2] = (s * RADIUS) / TILE;
      uv[(i + k) * 2 + 1] = (t * RADIUS) / TILE;
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', color);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.userData.cmPerRepeat = TILE; // for src/stable
  const material = worldMaterial({ map });
  material.vertexColors = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return {
    mesh,
    anchors,
    cornerOf,
    faces,
    /** The corners of each triangle, directions. */
    corners: faces.map((_, f) => [0, 1, 2].map((k) => anchors[cornerOf[f * 3 + k]].dir)),
    update() {
      for (const anchor of anchors) shape.surface(anchor);
      cornerOf.forEach((index, i) => {
        const { position: p, shade } = anchors[index];
        position.setXYZ(i, p.x, p.y, p.z);
        color.setXYZ(i, paintAt[i * 3] * shade, paintAt[i * 3 + 1] * shade, paintAt[i * 3 + 2] * shade);
      });
      position.needsUpdate = true;
      color.needsUpdate = true;
    },
    paint(colour) {
      const c = new THREE.Color();
      faces.forEach((middle, f) => {
        colour(middle, c.setRGB(1, 1, 1), f);
        for (let k = 0; k < 3; k++) c.toArray(paintAt, (f * 3 + k) * 3);
      });
    },
  };
}

/** The triangles that the marker's cells are counted by (ink.js), whatever he is drawn with: a saved game means these. */
function inkCorners() {
  const ball = new THREE.IcosahedronGeometry(1, 8);
  const at = ball.attributes.position;
  const corners = Array.from({ length: at.count / 3 }, (_, f) => [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, f * 3 + k).normalize()));
  ball.dispose();
  return corners;
}

/** One more change of the shader of a material that is `dress`ed already, also on its clones (src/stable/texels.js). */
function redress(material, dress) {
  const [compile, before] = [material.onBeforeCompile, material.dress];
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    dress(shader);
  };
  material.dress = (shader) => {
    before(shader);
    dress(shader);
  };
}

/** What to multiply the texture of `base` by to get `hex`. */
function ratio(hex, base) {
  const a = new THREE.Color(hex);
  const b = new THREE.Color(base);
  return new THREE.Color(a.r / b.r, a.g / b.g, a.b / b.b);
}

/** Fixed blotchy field in 0..1 over the ball: where grime settles first (low on him, in folds). */
function grimeField(dir) {
  const n = Math.sin(dir.x * 5.1 + 1.3) * Math.sin(dir.y * 4.3 + 0.4) + Math.sin(dir.z * 6.2 + dir.x * 3.7) * 0.7 + Math.sin(dir.y * 9.1 - dir.x * 7.3) * 0.35;
  return clamp(0.47 + n * 0.24 - dir.y * 0.16);
}

/** `tones`: skinTones(), live: `repaint()` after they change. `own`: another skin than the bag, from the light of the texture (shared/skin.js); `inside`: another lining, promised. */
export function createBody(shape, { hair, eyes, tones, own = null, inside = null }) {
  const bag = own ? null : createBag({
    shape, lining: false,
    map: speckled(texel([1, 1, 1]), texel(SPECKLE.light), texel(SPECKLE.dark), 11, 16, 9),
  });
  let lining = createBag({
    shape, lining: true,
    map: speckled(PALETTE.lining, between(PALETTE.lining, '#ffffff', 0.12), between(PALETTE.lining, PALETTE.liningDark, 0.4), 5, 8, 5),
  });
  const skin = bag ?? own({ plain: PLAIN });
  const corners = bag?.corners ?? inkCorners();
  const ink = createInk(corners);
  const inkCells = bag ? createInkCells(skin) : null;
  const glow = createGlow();
  const tattoos = createTattoos({ material: skin.mesh.material, geometry: skin.mesh.geometry, dirs: skin.dirs ?? skin.cornerOf.map((index) => skin.anchors[index].dir), hair, light: skin.light });
  if (skin.dress) redress(skin.mesh.material, skin.dress);
  const front = direction(0, 25);
  const group = new THREE.Group();
  group.add(skin.mesh, ...(inkCells ? [inkCells.mesh] : []), lining.mesh);

  inside?.().then((better) => {
    group.remove(lining.mesh);
    better.mesh.visible = lining.mesh.visible;
    lining = better;
    group.add(lining.mesh);
    painted = '';
  }, (err) => console.error('[ttg] the inside of the shared model failed, it stays a ball:', err));

  // Pale heads on the bumps.
  const headMaterial = worldMaterial();
  const heads = BUMPS.map(([dir, height], i) => {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + height * 0.32, 0), headMaterial);
    mesh.rotation.set(i, i * 2, 0);
    group.add(mesh);
    return { mesh, anchor: makeAnchor(dir) };
  });

  // Beads of water that creep down while he is wet.
  const beadMaterial = worldMaterial({ color: '#cfeef6', emissive: '#2c5561' });
  const beads = Array.from({ length: 16 }, (_, i) => {
    const n = i % 11;
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), beadMaterial);
    mesh.scale.set(1, 1.5, 1);
    group.add(mesh);
    return { mesh, azimuth: i < 11 ? ((i * 67) % 230) - 115 : 130 + n * 25, phase: (i * 0.37) % 1, speed: 0.05 + (i % 4) * 0.02, threshold: (n + (i < 11 ? 0 : 1.5)) / 14, skin: makeAnchor(PUCKER), lining: makeAnchor(PUCKER, true) };
  });

  // The lining keeps its own colour, whatever the skin.
  const liningTone = {
    grime: ratio('#4f4330', PALETTE.lining), pucker: ratio('#3d2338', PALETTE.lining), pleat: ratio(PALETTE.liningDark, PALETTE.lining),
  };
  const bags = eyes.map(({ dir, radius }) => ({ dir: dir.clone().addScaledVector(new THREE.Vector3(0, -1, 0), (radius * 1.05) / RADIUS).normalize(), width: (radius / RADIUS) ** 2 * 0.55 }));
  let painted = '';

  // The knot his skin went in through shows once he is in, not while the lining still comes out.
  const acrossA = new THREE.Vector3(1, 0, 0);
  const acrossB = new THREE.Vector3().crossVectors(PUCKER, acrossA).normalize();

  const skinTint = new THREE.Color();
  /** The skin between its stains. */
  const plainSkin = (dirt, grossness, heat) => skinTint.copy(tones.base).lerp(tones.sallow, 0.6 * dirt + 0.15 * grossness).lerp(tones.flush, 0.55 * heat);
  /** Where warmth shows most: patches of another lightness, so that Toma's eyes see them too. They grow with it. */
  const cheeks = [direction(-36, 10), direction(42, 14)];

  function paint({ dirt, fatigue }, wet, grossness, heat) {
    const knot = !shape.turning || !shape.toLining || shape.turn > 0.8 ? 1 : 0;
    const key = [knot, dirt, fatigue, wet, grossness, heat].map((v) => Math.round(v * 40)).concat(bag ? ink.version : 0, glow.version, hair.version, tattoos.version).join();
    if (key === painted) return;
    painted = key;
    headMaterial.color.copy(tones.head);
    const damp = 1 - 0.16 * wet;
    // Grime covers the field from its highest spots down.
    const line = lerp(1.02, 0.44, dirt);
    const inked = new THREE.Color();
    inkCells?.clear();
    skin.paint((dir, c, face) => {
      c.copy(plainSkin(dirt, grossness, heat));
      if (heat > 0.15) for (const cheek of cheeks) if (bell(dir, cheek, 0.045) > lerp(0.95, 0.4, heat)) c.lerp(tones.blush, 0.92);
      for (const bag of bags) c.lerp(tones.bag, clamp(fatigue * 1.1 * bell(dir, bag.dir, bag.width)));
      if (grossness > BUMP_FROM) for (const [centre, , width] of BUMPS) c.lerp(tones.bump, 0.75 * grossness * bell(dir, centre, width * 1.6));
      const field = grimeField(dir);
      if (dirt > 0.04 && field > line) c.lerp(field > line + 0.09 ? tones.grime : tones.grimeEdge, 0.85);
      hair.over(dir, face, c);
      // (Over a tattoo in cells too: these lie on it.)
      if (!bag) {
        // Its ink is a picture of its own.
      } else if (ink.parted(face) || (tattoos.count && tattoos.covers(dir))) {
        for (let cell = 0; cell < CELL_CORNERS.length; cell++) {
          if (!ink.overCell(face, cell, inked.copy(c))) continue;
          glow.over(dir, inked);
          inkCells.add(face, cell, inked.multiplyScalar(damp));
        }
      } else ink.over(face, c);
      glow.over(dir, c);
      c.multiplyScalar(damp / PLAIN);
    });
    lining.paint((dir, c) => {
      const near = dir.angleTo(PUCKER);
      if (knot && near < 0.17) c.copy(liningTone.pucker);
      else if (knot && near < 0.75) {
        const around = Math.atan2(dir.dot(acrossB), dir.dot(acrossA));
        if (Math.cos(around * 7) > lerp(0.1, 0.97, (near - 0.17) / 0.58)) c.copy(liningTone.pleat);
      }
      if (dirt > 0.04 && grimeField(dir) > line + 0.06) c.lerp(liningTone.grime, 0.6);
      glow.over(dir, c);
      c.multiplyScalar(damp);
    });
  }

  return {
    group,
    /** What the markers left on his skin (ink.js). */
    ink,
    /** The water tattoos in his skin (tattoos.js). */
    tattoos,
    /** The light that goes through him (glow.js). */
    glow,
    repaint: () => void (painted = ''),
    /** The spots of each side of him that is a bag; null: ask `shape.surface()`. */
    anchors: { skin: skin.anchors ?? null, get lining() { return lining.anchors ?? null; } },
    /** The skin's plain colour now, for the lids. */
    skinTint,
    update({ care, wet, grossness, heat = 0, sweat = 0, time, showSkin, showLining, object, camera }) {
      tattoos.update({ light: (0.2126 * tones.base.r + 0.7152 * tones.base.g + 0.0722 * tones.base.b) / PLAIN, through: glow.amount, object, camera, time });
      paint(care, wet, grossness, heat);
      glow.over(front, plainSkin(care.dirt, grossness, heat));
      skin.mesh.visible = showSkin;
      lining.mesh.visible = showLining;
      skin.mark?.(ink, corners);
      if (showSkin) skin.update(tones);
      inkCells?.update(showSkin);
      if (showLining) lining.update(tones);
      const swell = clamp((grossness - BUMP_FROM) / (1 - BUMP_FROM));
      for (const { mesh, anchor } of heads) {
        shape.surface(anchor);
        const size = swell * anchor.size;
        mesh.visible = showSkin && size > 0.05;
        mesh.scale.setScalar(size);
        mesh.position.copy(anchor.position).addScaledVector(anchor.normal, -0.1 * size);
      }
      for (const bead of beads) {
        const size = clamp((Math.max(wet, 0.7 * sweat) - bead.threshold) * 4);
        bead.mesh.visible = size > 0.05;
        if (!bead.mesh.visible) continue;
        const run = (bead.phase + time * bead.speed) % 1;
        const anchor = showLining && !shape.turning ? bead.lining : bead.skin;
        direction(bead.azimuth, 78 - run * 95, anchor.dir);
        // The bead sits on the plain ball: lumps are read off the nearest known spot by surface().
        anchor.radius = shape.over?.(anchor.dir, 0.14) ?? RADIUS * 1.02;
        shape.surface(anchor);
        const k = size * anchor.size * Math.min(1, run * 6, (1 - run) * 6);
        bead.mesh.scale.set(k, k * 1.5, k);
        bead.mesh.position.copy(anchor.position).addScaledVector(anchor.normal, 0.15);
      }
    },
  };
}
