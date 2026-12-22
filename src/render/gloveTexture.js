import * as THREE from 'three';
import { BONES, PALM } from '../rig/spec.js';

/**
 * Glove materials (settings.texture: your hand; settings.helperTexture: the helping hand):
 *
 *   'icon'   Outline Icon: the brand glove, flat fill, faint shading, one thick ink outline (the default)
 *   'felt'   Felt Muppet: a short, dense fleece pile (Kermit)
 *   'hairy'  Hairy Muppet: long shaggy fur in locks (Grover, Elmo)
 *
 * The two muppet looks are a different rendering, not the icon with fur on top: they draw NO ink.
 * Their colour pass draws the surface and N shells of strands (one instanced draw of the rig's own
 * geometry); the outline passes see the glove only as an inkless occluder (part id MUPPET_ID in the
 * G-buffer, nothing in the coverage), so outlined things around it (the helper's googly eyes, an
 * icon hand in a duet) keep their ink, hidden where the fur is in front of them, and the glove's own
 * edge is the fuzz of its strands. Strands are rooted on the rest surface (`rest`: the bind pose's
 * positions in the hand frame), so the pile stays on the skin through every pose and mirror.
 *
 * The approach is the classic shell technique as in Jérémie Piellard's fur-threejs
 * (https://github.com/piellardj/fur-threejs: concentric shells, per-strand length from a noise,
 * darker toward the roots, soft tips) and Babylon.js's FurMaterial (gravity bending the shells, a
 * density per shell); no code is taken from either (fur-threejs states no licence). Here the strands
 * come from a procedural cell grid on the rest surface (no UVs on the SDF mesh), grouped into locks
 * that taper toward their tips, bent by gravity, a tousle field and the hand's own motion.
 */

export const TEXTURES = ['icon', 'felt', 'hairy'];
/** Older values still accepted (URLs, remembered settings): the first version's names. */
const ALIASES = { none: 'icon', fur: 'hairy' };
/** Shader codes (the uTexture uniform): 0 draws the icon glove. */
const CODE = { icon: 0, felt: 1, hairy: 2 };

/** A TEXTURES name: old names mapped, anything else the icon (a stray URL value keeps the brand glove). */
export function textureName(value) {
  const name = ALIASES[value] ?? value;
  return TEXTURES.includes(name) ? name : 'icon';
}

/** G-buffer part id of an inkless muppet glove (no edges from it, it only hides ink behind it). */
export const MUPPET_ID = 8;

/**
 * The two piles. length: strand length (u) at full size; cell: strand spacing (u, at least
 * STRAND_PX device px); lock: lock spacing (u, 0 none); taper: how far a lock narrows to its tip;
 * lean: the least bend of a strand (none stands straight up); comb: the pile's lean toward the
 * wrist along each bone (a puppet's fur is brushed one way); droop: gravity's bend; tousle: a smooth random lean; root/tip: strand radius (cell units);
 * occlusion: how deep the roots go toward the deep shade; minPx: the pile is never shorter than this
 * many device px (a fuzz at cursor size); shells: [min, max].
 */
export const STYLES = {
  felt: { length: 1.1, cell: 0.36, lock: 0, taper: 0, lean: 0.25, comb: 0.25, droop: 0.15, tousle: 0.6, root: 0.8, tip: 0.38, occlusion: 0.42, minPx: 1.4, shells: [2, 10] },
  hairy: { length: 6, cell: 0.55, lock: 3.4, taper: 0.25, lean: 0.65, comb: 0.65, droop: 0.3, tousle: 0.45, root: 0.58, tip: 0.16, occlusion: 0.9, minPx: 3, shells: [3, 22] },
};
/** Strands finer than this (device px) would only shimmer: the cells grow instead. */
const STRAND_PX = 1.3;
/** Device px between shells (finer: the strands at the silhouette read as continuous lines). */
const SHELL_PX = 1.4;
/** The hand's motion bends the strands fully at this lag (u) of a strand's tip behind its root. */
const SWAY_LAG = 10;
/** Strand tips chasing their roots: natural frequency (rad/s) and damping ratio. */
const SWAY_OMEGA = 2 * Math.PI * 2.4;
const SWAY_ZETA = 0.32;
/** Under this lag (u) and speed (u/s) the strands are at rest (no more redraws). */
const SWAY_REST = 0.02;

const _viewport = new THREE.Vector4();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _down = new THREE.Vector3();

// ── Tousle: a smooth random lean per rest point, on the CPU once per rest surface ──────────────

const fract = (x) => x - Math.floor(x);
function hash(x, y, z) {
  x = fract(x * 0.1031);
  y = fract(y * 0.1031);
  z = fract(z * 0.1031);
  const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32);
  return fract((x + d + y + d) * (z + d));
}
/** Value noise, −1..1, smooth (quintic) between the lattice points. */
function noise(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const u = s(x - ix);
  const v = s(y - iy);
  const w = s(z - iz);
  const l = (a, b, t) => a + (b - a) * t;
  const h = (dx, dy, dz) => hash(ix + dx, iy + dy, iz + dz);
  const a = l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v);
  const b = l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v);
  return l(a, b, w) * 2 - 1;
}
/** Tousle wavelength (u): neighbouring locks lean alike, a finger's width away another way. */
const TOUSLE_WAVE = 11;
/** rest positions → their tousle (a vec3 per point, −1..1 each): shared by every rig at that resolution. */
const TOUSLES = new Map();
function tousleAttribute(rest) {
  let array = TOUSLES.get(rest);
  if (!array) {
    array = new Float32Array(rest.length);
    for (let i = 0; i < rest.length; i += 3) {
      const x = rest[i] / TOUSLE_WAVE;
      const y = rest[i + 1] / TOUSLE_WAVE;
      const z = rest[i + 2] / TOUSLE_WAVE;
      array[i] = noise(x, y, z);
      array[i + 1] = noise(x + 17.3, y + 5.9, z + 2.1);
      array[i + 2] = noise(x + 41.9, y + 29.3, z + 13.7);
    }
    TOUSLES.set(rest, array);
  }
  return new THREE.BufferAttribute(array, 3);
}

/** u per device pixel for `camera` as drawn now (orthographic; the outline renderer says it exactly). */
function unitsPerPixel(renderer, camera) {
  const ppu = camera.userData.pixelsPerUnit;
  if (ppu > 0) return 1 / ppu;
  renderer.getCurrentViewport(_viewport);
  const height = camera.isOrthographicCamera ? (camera.top - camera.bottom) / camera.zoom : 140;
  return height / Math.max(1, _viewport.w);
}

const styleOf = (material) => {
  const code = material?.uniforms?.uTexture?.value ?? 0;
  return code === CODE.felt ? STYLES.felt : code === CODE.hairy ? STYLES.hairy : null;
};

/** Strand length (u) of a pile at `unitsPerPx` u per device px. */
const pileLength = (style, unitsPerPx) => Math.max(style.length, style.minPx * unitsPerPx);

/** How far the drawn glove reaches past its surface (u): a muppet's strands, bent; 0 for the icon. */
export function textureReach(material, unitsPerPx = 0) {
  const style = styleOf(material);
  return style ? 1.35 * pileLength(style, unitsPerPx) : 0;
}

/**
 * True when `object` draws no ink: a muppet glove, or a stand-in marked `userData.inkless` (the duet
 * stage's depth-only glove); the outline passes only see it as an occluder.
 */
export function inkless(object) {
  return (object.material?.uniforms?.uTexture?.value ?? 0) > 0 || object.material?.userData?.inkless === true;
}

/** The texture a glove material wears: setHandTexture(material, 'hairy'). Returns the material. */
export function setHandTexture(material, texture) {
  const name = textureName(texture);
  const u = material.uniforms;
  if (u?.uTexture) {
    u.uTexture.value = CODE[name];
    const style = STYLES[name];
    if (style) {
      u.uFurShape.value.set(style.length, style.cell, style.lock, style.taper);
      u.uFurLook.value.set(style.root, style.tip, style.occlusion, style.tousle);
      u.uFurLean.value = style.lean;
      combAlong(style.comb, u.uComb.value);
    }
  }
  // The strands' soft edges blend over what is behind them (painted inside out: the shells are
  // drawn in order, innermost first). The icon glove stays opaque (it sorts with the stage).
  const muppet = name !== 'icon';
  if (material.transparent !== muppet) {
    material.transparent = muppet;
    material.needsUpdate = true;
  }
  material.userData.texture = name;
  return material;
}

/** The texture of a glove material ('icon' if it has none). */
export function handTexture(material) {
  return material?.userData?.texture ?? 'icon';
}

/** Uniforms a glove material needs for the muppet looks (merged into its own). */
export function textureUniforms() {
  return {
    uTexture: { value: 0 },
    uPixel: { value: 1 },
    uShells: { value: 1 },
    /** length (u), strand cell (u), lock cell (u), lock taper */
    uFurShape: { value: new THREE.Vector4(1, 1, 0, 0) },
    /** strand radius at the root and tip (cells), root occlusion, tousle */
    uFurLook: { value: new THREE.Vector4(0.6, 0.2, 0.5, 0) },
    /** gravity in the mesh's space times the droop */
    uGravity: { value: new THREE.Vector3(0, -0.3, 0) },
    uFurLean: { value: 0 },
    /** per bone: the motion's bend (fractions of the strand length), in the mesh's space */
    uSway: { value: new Float32Array(BONES.length * 3) },
    /** per bone: the comb's lean (toward the wrist along the bone), on the rest surface */
    uComb: { value: new Float32Array(BONES.length * 3) },
    /** per bone: its skin rotation (bind → posed, a quaternion), to bend strands on the rest surface */
    uSkinQ: { value: Float32Array.from({ length: BONES.length * 4 }, (_, i) => (i % 4 === 3 ? 1 : 0)) },
  };
}

// ── Motion: strand tips chasing their roots, one spring per bone ────────────────────────────────

/** Each bone's anchor (the middle of its segment; the palm's centre) in the bind pose's hand frame. */
const ANCHORS = BONES.map((bone) => {
  const point = bone.segment ? bone.segment.from.map((v, i) => (v + bone.segment.to[i]) / 2) : PALM.center;
  return new THREE.Vector3(...point);
});

/**
 * Spring state of one rig mesh: per bone, its anchor's last position (rig parent space), the tip's
 * lag behind it and the lag's velocity. Advanced once per frame by the first colour pass that draws
 * the mesh (several renderers may draw it in one frame: the main view, the small views, the cursor).
 */
class Sway {
  constructor(skeleton, object) {
    this.skeleton = skeleton;
    this.object = object;
    const n = BONES.length;
    this.anchor = new Float64Array(n * 3);
    this.lag = new Float64Array(n * 3);
    this.speed = new Float64Array(n * 3);
    this.time = -1;
    this.moving = false;
  }

  /** Advance to now; write the mesh-space bends into `out` (Float32Array, 3 per bone). */
  step(out) {
    const now = performance.now() / 1000;
    const dt = now - this.time;
    if (dt < 0.002 && this.time >= 0) return this._write(out);
    const reset = this.time < 0 || dt > 0.25;
    this.time = now;
    const local = this.object.matrix; // the rig's facing and place in its parent (world or a mirror's holder)
    let moving = false;
    const steps = reset ? 0 : Math.ceil(dt / (1 / 120));
    const h = steps ? dt / steps : 0;
    for (let b = 0; b < BONES.length; b++) {
      const name = BONES[b].name;
      this.skeleton.getSkinMatrix(name, _m); // bind hand frame → posed hand frame
      _v.copy(ANCHORS[b]).applyMatrix4(_m).applyMatrix4(local);
      const o = b * 3;
      for (let i = 0; i < 3; i++) {
        const p = _v.getComponent(i);
        if (reset) {
          this.lag[o + i] = 0;
          this.speed[o + i] = 0;
        } else {
          // The anchor moved at a constant speed over dt: the tip, a damped spring behind it.
          const anchorSpeed = (p - this.anchor[o + i]) / dt;
          let l = this.lag[o + i];
          let s = this.speed[o + i];
          for (let k = 0; k < steps; k++) {
            s += h * (-SWAY_OMEGA * SWAY_OMEGA * l - 2 * SWAY_ZETA * SWAY_OMEGA * s);
            l += h * (s - anchorSpeed);
          }
          // Never more than a full bend: the tip cannot trail further than the strand is long.
          l = Math.max(-SWAY_LAG, Math.min(SWAY_LAG, l));
          this.lag[o + i] = l;
          this.speed[o + i] = s;
          if (Math.abs(l) > SWAY_REST || Math.abs(s) > SWAY_REST * 10 || Math.abs(anchorSpeed) > SWAY_REST * 10) moving = true;
        }
        this.anchor[o + i] = p;
      }
    }
    this.moving = moving;
    return this._write(out);
  }

  _write(out) {
    // Parent space → the mesh's (the rig's facing undone; a mirror's holder is outside both).
    _q.copy(this.object.quaternion).invert();
    for (let b = 0; b < BONES.length; b++) {
      const o = b * 3;
      _v.set(this.lag[o], this.lag[o + 1], this.lag[o + 2]).multiplyScalar(1 / SWAY_LAG).applyQuaternion(_q);
      out[o] = _v.x;
      out[o + 1] = _v.y;
      out[o + 2] = _v.z;
    }
    return out;
  }
}
const _m = new THREE.Matrix4();

/** Per bone, `comb` times its bind axis turned toward the wrist, into `out` (rest surface). */
function combAlong(comb, out) {
  BONES.forEach((bone, b) => {
    const [x, y, z] = bone.dir;
    const k = -comb / (Math.hypot(x, y, z) || 1);
    out[b * 3] = x * k;
    out[b * 3 + 1] = y * k;
    out[b * 3 + 2] = z * k;
  });
  return out;
}

/** Per bone, its skin rotation now (bind hand frame → posed hand frame) as x, y, z, w into `out`. */
function skinRotations(skeleton, out) {
  for (let b = 0; b < BONES.length; b++) {
    _q.setFromRotationMatrix(skeleton.getSkinMatrix(BONES[b].name, _m));
    out[b * 4] = _q.x;
    out[b * 4 + 1] = _q.y;
    out[b * 4 + 2] = _q.z;
    out[b * 4 + 3] = _q.w;
  }
  return out;
}

/**
 * True while a muppet glove of `rig` is still swaying (its strands settling after a move): the view
 * drawing it should draw again next frame.
 */
export function furSettling(rig) {
  for (const mesh of rig?.meshes ?? []) if (mesh.userData.sway?.moving && styleOf(mesh.material)) return true;
  return false;
}

/**
 * Make a rig mesh able to wear the muppet looks: its rest surface as the `rest` attribute
 * (`restPositions`, shared and read-only), a smooth random lean there (`tousle`, computed once per
 * rest surface, ~5 ms for the main rig), a per-instance shell index (`shell`: 0 is the surface
 * itself) on its geometry (an InstancedBufferGeometry drawn once by default), and render hooks:
 * in the colour pass (the mesh's own material) a muppet glove draws its shells too, as many as the
 * strands' length in pixels wants, bent by gravity and the hand's motion (`skeleton`: the rig's,
 * for the motion's springs); in the outline passes (an override material with uMuppet) it says it
 * is inkless, and is lifted by half its pile so it hides the ink behind its fuzz.
 */
export function prepareGlove(mesh, restPositions, skeleton, rigObject) {
  const geometry = mesh.geometry;
  const max = Math.max(...Object.values(STYLES).map((s) => s.shells[1]));
  geometry.setAttribute('rest', new THREE.BufferAttribute(restPositions, 3));
  geometry.setAttribute('tousle', tousleAttribute(restPositions));
  geometry.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: max + 1 }, (_, i) => i), 1));
  geometry.instanceCount = 1;
  const sway = skeleton && rigObject ? new Sway(skeleton, rigObject) : null;
  mesh.userData.sway = sway;
  mesh.onBeforeRender = (renderer, scene, camera, geo, material) => {
    const style = styleOf(mesh.material);
    if (material === mesh.material) {
      if (!style) return;
      const u = material.uniforms;
      const px = unitsPerPixel(renderer, camera);
      const length = pileLength(style, px);
      const [lo, hi] = style.shells;
      const shells = THREE.MathUtils.clamp(Math.round(length / (SHELL_PX * px)), lo, hi);
      u.uPixel.value = px;
      u.uShells.value = shells;
      u.uFurShape.value.x = length;
      // Gravity: the world's down (the parent's: a mirror's holder flips x only) in the mesh's space.
      _down.set(0, -1, 0).applyQuaternion(_q.copy(rigObject?.quaternion ?? mesh.quaternion).invert());
      u.uGravity.value.copy(_down).multiplyScalar(style.droop);
      if (sway) sway.step(u.uSway.value);
      if (skeleton) skinRotations(skeleton, u.uSkinQ.value);
      material.uniformsNeedUpdate = true;
      geo.instanceCount = 1 + shells;
    } else if (material.uniforms?.uMuppet) {
      // An outline pass: inkless, lifted into its pile (0: an icon glove, drawn as ever; a stand-in
      // is inkless, not lifted).
      material.uniforms.uMuppet.value = style || mesh.material?.userData?.inkless ? 1 : 0;
      material.uniforms.uLift.value = style ? 0.5 * pileLength(style, unitsPerPixel(renderer, camera)) : 0;
      material.uniformsNeedUpdate = true;
    }
  };
  mesh.onAfterRender = (renderer, scene, camera, geo, material) => {
    geo.instanceCount = 1; // shadow passes and anything else draw the surface alone
    if (material.uniforms?.uMuppet && material.uniforms.uMuppet.value !== 0) {
      // The next object drawn with this override material (an eye, another hand) is not a muppet.
      material.uniforms.uMuppet.value = 0;
      material.uniforms.uLift.value = 0;
      material.uniformsNeedUpdate = true;
    }
  };
  return mesh;
}

// ── GLSL ────────────────────────────────────────────────────────────────────────────────────────

/** Hashes and noise for the glove's shaders (felt mottle, the strands, the tousle). */
export const NOISE_GLSL = /* glsl */ `
float gtHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 gtHash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
// Value noise, -1..1, on a rotated lattice (no grid-aligned blocks), quintic between its points.
float gtNoise(vec3 p) {
  p = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64) * p;
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = mix(mix(gtHash(i), gtHash(i + vec3(1, 0, 0)), u.x), mix(gtHash(i + vec3(0, 1, 0)), gtHash(i + vec3(1, 1, 0)), u.x), u.y);
  float b = mix(mix(gtHash(i + vec3(0, 0, 1)), gtHash(i + vec3(1, 0, 1)), u.x), mix(gtHash(i + vec3(0, 1, 1)), gtHash(i + vec3(1, 1, 1)), u.x), u.y);
  return mix(a, b, u.z) * 2.0 - 1.0;
}
// Nearest feature point of a jittered 3D grid (cell 1): xyz = from p to it, w = its id (0..1).
// Only the 2x2x2 cells nearest p are searched (jitter kept inside 0.15..0.85, so a nearer point is
// rarely missed): a third of a full search, drawn once per shell.
vec4 gtCells8(vec3 p) {
  vec3 i = floor(p - 0.5);
  vec3 f = p - i;
  float best = 8.0;
  vec3 r = vec3(0.0);
  vec3 cell = vec3(0.0);
  for (int z = 0; z <= 1; z++)
  for (int y = 0; y <= 1; y++)
  for (int x = 0; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = g + 0.15 + 0.7 * gtHash3(i + g) - f;
    float d = dot(o, o);
    if (d < best) {
      best = d;
      r = o;
      cell = g;
    }
  }
  return vec4(r, gtHash(i + cell + 17.17));
}
`;

/** Felt and fur shading for the glove's fragment shader (after NOISE_GLSL). */
export const SHADE_GLSL = /* glsl */ `
// How much of a noise of wavelength lambda (u) survives at px u per pixel (fades out below ~3 px).
float gtKeep(float lambda, float px) {
  return clamp((lambda / max(px, 1e-4) - 2.0) / 2.5, 0.0, 1.0);
}

// Felt's surface: a cloudy mottle toward the shade, the finer octave fading out at small sizes.
vec3 feltMottle(vec3 c, vec3 shade, vec3 rest, float px) {
  float fine = gtKeep(3.1, px);
  float mottle = gtNoise(rest / 7.0) * 0.6 + gtNoise(rest / 3.1 + 11.3) * 0.4 * fine;
  return mix(c, shade, clamp(0.22 * (0.5 + 0.5 * mottle), 0.0, 1.0));
}

// One fragment of a muppet pile at shell height f (0: the surface under the strands, 1: the longest
// tips). lit: the fill under the key light (the lit/shade ramp done), shade/deep: the fill's darker
// shades; slant: how far (rest u) a strand slants from the shell under this one to this one.
// Returns the colour and its coverage (0: no strand here).
vec4 furColor(vec3 lit, vec3 fill, vec3 shade, vec3 deep, vec3 rest, vec3 slant, float f, float facing, float px) {
  float cell = max(uFurShape.y, ${STRAND_PX.toFixed(2)} * px);
  float occlusion = uFurLook.z;
  vec3 p = rest;
  float narrow = 1.0;
  float lockLength = 1.0;
  float lockTone = 0.0;
  if (uFurShape.z > 0.0) {
    // Locks: strands grouped around a lock's root, converging toward its tip (the pile reads as
    // tufts of shag); each lock a little longer or shorter, lighter or darker.
    float lockCell = max(uFurShape.z, 3.0 * cell);
    vec4 lock = gtCells8(rest / lockCell);
    vec3 centre = rest + lock.xyz * lockCell;
    narrow = max(0.25, 1.0 - uFurShape.w * f);
    float reach = length(rest - centre) / (lockCell * narrow);
    if (f > 0.0 && reach > 0.78) return vec4(0.0);
    p = centre + (rest - centre) / narrow;
    lockLength = 0.62 + 0.38 * fract(lock.w * 5.31);
    lockTone = fract(lock.w * 9.73) - 0.5;
  }
  vec4 s = gtCells8(p / cell);
  // The strand is a slanted segment between this shell and the one under it, not a dot on each
  // (a strongly bent pile would break into beads): the distance to the nearest root along it.
  vec3 d = slant / (cell * narrow);
  float k = clamp(dot(s.xyz, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  float strand = length(s.xyz - k * d);
  float len = lockLength * (0.55 + 0.45 * fract(s.w * 7.13));
  float h = f / len;
  float a = 1.0;
  if (f > 0.0) {
    if (h >= 1.0) return vec4(0.0);
    float radius = mix(uFurLook.x, uFurLook.y, pow(h, 0.8));
    float soft = 0.6 * px / cell + 0.04;
    a = smoothstep(radius + soft, radius - soft, strand);
    a *= 1.0 - 0.55 * smoothstep(0.7, 1.0, h); // the very tips fade
    if (a < 0.02) return vec4(0.0);
  } else {
    h = 0.0;
  }
  // Deep toward the roots (the strands around shade them), the lit fill at the tips; strands and
  // locks each a touch lighter or darker. Strands a few pixels long keep less contrast.
  float contrast = mix(0.35, 1.0, clamp((cell / max(px, 1e-4) - 1.5) / 3.0, 0.0, 1.0));
  float depth = occlusion * pow(1.0 - h, 1.4) * contrast;
  vec3 c = mix(lit, deep, depth);
  float tone = ((fract(s.w * 13.7) - 0.5) * 0.22 + lockTone * 0.3) * contrast;
  c = tone > 0.0 ? mix(c, mix(fill, vec3(1.0), 0.25), tone) : mix(c, deep, -tone);
  // Tips toward the rims catch the light: a soft sheen of the fill, never gloss.
  float rim = pow(1.0 - facing, 2.0) * smoothstep(0.35, 1.0, h);
  c = mix(c, mix(fill, vec3(1.0), 0.3), 0.35 * rim);
  return vec4(c, a);
}
`;
