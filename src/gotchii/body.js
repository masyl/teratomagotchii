import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { clamp, lerp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { BUMPS, PUCKER, RADIUS, bell, direction, makeAnchor } from './shape.js';

/** Gotchii's two bags, the outer skin and the smooth lining: low-poly balls that follow the shape. */

/** Colours of neglect, sRGB (only Gotchii uses them). */
const TONE = { sallow: '#b9a24e', grime: '#544b2c', grimeEdge: '#8a7440', bump: '#a8323f', head: '#eadf9a', bag: '#70405f' };
/** cm covered by one repeat of the 16-texel skin texture: a texel is about one scene pixel. */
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
  const material = worldMaterial({ map });
  material.vertexColors = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return {
    mesh,
    anchors,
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
        colour(middle, c.setRGB(1, 1, 1));
        for (let k = 0; k < 3; k++) c.toArray(paintAt, (f * 3 + k) * 3);
      });
    },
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

export function createBody(shape, { blotches, eyes }) {
  const skin = createBag({
    shape, lining: false,
    map: speckled(PALETTE.skin, between(PALETTE.skin, PALETTE.skinLight, 0.6), between(PALETTE.skin, PALETTE.skinDark, 0.35), 11, 16, 9),
  });
  const lining = createBag({
    shape, lining: true,
    map: speckled(PALETTE.lining, between(PALETTE.lining, '#ffffff', 0.12), between(PALETTE.lining, PALETTE.liningDark, 0.4), 5, 8, 5),
  });
  const group = new THREE.Group();
  group.add(skin.mesh, lining.mesh);

  // Pale heads on the bumps.
  const headMaterial = worldMaterial({ color: TONE.head });
  const heads = BUMPS.map(([dir, height], i) => {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + height * 0.32, 0), headMaterial);
    mesh.rotation.set(i, i * 2, 0);
    group.add(mesh);
    return { mesh, anchor: makeAnchor(dir) };
  });

  // Beads of water that creep down while he is wet.
  const beadMaterial = worldMaterial({ color: '#cfeef6', emissive: '#2c5561' });
  const beads = Array.from({ length: 11 }, (_, i) => {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), beadMaterial);
    mesh.scale.set(1, 1.5, 1);
    group.add(mesh);
    return { mesh, azimuth: ((i * 67) % 230) - 115, phase: (i * 0.37) % 1, speed: 0.05 + (i % 4) * 0.02, threshold: i / 14, skin: makeAnchor(PUCKER), lining: makeAnchor(PUCKER, true) };
  });

  const tone = {
    sallow: ratio(TONE.sallow, PALETTE.skin), grime: ratio(TONE.grime, PALETTE.skin), grimeEdge: ratio(TONE.grimeEdge, PALETTE.skin),
    bump: ratio(TONE.bump, PALETTE.skin), bag: ratio(TONE.bag, PALETTE.skin), scalp: ratio(PALETTE.hair, PALETTE.skin),
    liningGrime: ratio('#4f4330', PALETTE.lining), pucker: ratio('#3d2338', PALETTE.lining), pleat: ratio(PALETTE.liningDark, PALETTE.lining),
  };
  const bags = eyes.map(({ dir, radius }) => ({ dir: dir.clone().addScaledVector(new THREE.Vector3(0, -1, 0), (radius * 1.05) / RADIUS).normalize(), width: (radius / RADIUS) ** 2 * 0.55 }));
  let painted = '';

  // The knot his skin went in through shows once he is in, not while the lining still comes out.
  const acrossA = new THREE.Vector3(1, 0, 0);
  const acrossB = new THREE.Vector3().crossVectors(PUCKER, acrossA).normalize();

  function paint({ dirt, fatigue }, wet, grossness) {
    const knot = !shape.turning || !shape.toLining || shape.turn > 0.8 ? 1 : 0;
    const key = [knot, dirt, fatigue, wet, grossness].map((v) => Math.round(v * 40)).join();
    if (key === painted) return;
    painted = key;
    const damp = 1 - 0.16 * wet;
    // Grime covers the field from its highest spots down.
    const line = lerp(1.02, 0.44, dirt);
    skin.paint((dir, c) => {
      c.lerp(tone.sallow, 0.6 * dirt + 0.15 * grossness);
      for (const bag of bags) c.lerp(tone.bag, clamp(fatigue * 1.1 * bell(dir, bag.dir, bag.width)));
      if (grossness > BUMP_FROM) for (const [centre, , width] of BUMPS) c.lerp(tone.bump, 0.75 * grossness * bell(dir, centre, width * 1.6));
      const field = grimeField(dir);
      if (dirt > 0.04 && field > line) c.lerp(field > line + 0.09 ? tone.grime : tone.grimeEdge, 0.85);
      for (const { dir: centre, angle } of blotches) if (dir.dot(centre) > Math.cos(angle)) c.lerp(tone.scalp, 0.72);
      c.multiplyScalar(damp);
    });
    lining.paint((dir, c) => {
      const near = dir.angleTo(PUCKER);
      if (knot && near < 0.17) c.copy(tone.pucker);
      else if (knot && near < 0.75) {
        const around = Math.atan2(dir.dot(acrossB), dir.dot(acrossA));
        if (Math.cos(around * 7) > lerp(0.1, 0.97, (near - 0.17) / 0.58)) c.copy(tone.pleat);
      }
      if (dirt > 0.04 && grimeField(dir) > line + 0.06) c.lerp(tone.liningGrime, 0.6);
      c.multiplyScalar(damp);
    });
  }

  const skinTint = new THREE.Color();
  return {
    group,
    anchors: { skin: skin.anchors, lining: lining.anchors },
    /** The skin's plain colour now, for the lids. */
    skinTint,
    update({ care, wet, grossness, time, showSkin, showLining }) {
      paint(care, wet, grossness);
      skinTint.setRGB(1, 1, 1).lerp(tone.sallow, 0.6 * care.dirt + 0.15 * grossness).multiply(new THREE.Color(PALETTE.skin));
      skin.mesh.visible = showSkin;
      lining.mesh.visible = showLining;
      if (showSkin) skin.update();
      if (showLining) lining.update();
      const swell = clamp((grossness - BUMP_FROM) / (1 - BUMP_FROM));
      for (const { mesh, anchor } of heads) {
        shape.surface(anchor);
        const size = swell * anchor.size;
        mesh.visible = showSkin && size > 0.05;
        mesh.scale.setScalar(size);
        mesh.position.copy(anchor.position).addScaledVector(anchor.normal, -0.1 * size);
      }
      for (const bead of beads) {
        const size = clamp((wet - bead.threshold) * 4);
        bead.mesh.visible = size > 0.05;
        if (!bead.mesh.visible) continue;
        const run = (bead.phase + time * bead.speed) % 1;
        const anchor = showLining && !shape.turning ? bead.lining : bead.skin;
        direction(bead.azimuth, 78 - run * 95, anchor.dir);
        // The bead sits on the plain ball: lumps are read off the nearest known spot by surface().
        anchor.radius = RADIUS * 1.02;
        shape.surface(anchor);
        const k = size * anchor.size * Math.min(1, run * 6, (1 - run) * 6);
        bead.mesh.scale.set(k, k * 1.5, k);
        bead.mesh.position.copy(anchor.position).addScaledVector(anchor.normal, 0.15);
      }
    },
  };
}
