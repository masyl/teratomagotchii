import * as THREE from 'three';
import { MIRROR } from '../../../../room/plan.js';
import { pass, picture } from '../../world/gpu.js';
import { flat } from '../../world/shapes.js';
import { SEEN } from '../../world/shadows.js';

/**
 * The glass of the wardrobe (docs/REALROOM.md part 8, mirror). It is a true mirror: before each picture the room and Gotchii are drawn as they are seen from behind the
 * silver, through it, with the light and the shadows of the room. Nobody is ever drawn in it, since nobody is in the scene; and over the height where a head would be lies
 * the bank of fog of the 3D (src/room/glass.js): its height goes by the height of his eyes alone, never by the side, so there is no shape in it.
 */

/** From the front of the glass to its silver, cm. */
export const SILVER = 0.26;
const [LOW, HIGH] = MIRROR.y;
export const GLASS = { width: MIRROR.width, low: LOW, high: HIGH };
/** The bank of src/room/glass.js: how thick; how far under the eye it is whole and where it ends, cm at the distance of who looks; how far behind the glass it begins and is whole. */
const BANK = { thick: 0.92, whole: 16, ends: 32, from: 50, full: 74 };

/** One step of the fog's blur, cm of the glass. */
const STEP = 2.5;
/** What a lamp counts for in the fog at the most, 1 being about white to the eye: a bare bulb would burn the whole glass out, and what passes before it would show. */
const GLOW = 1.1;

/** scale: of the screen's own size; most: spots at the most; samples of an edge; every: of so many pictures one is drawn when nobody moves the eye. */
const LOOKS = {
  full: { scale: 0.75, most: 1.1e6, samples: 4, every: 1 },
  middle: { scale: 0.7, most: 5e5, samples: 4, every: 2 },
  light: { scale: 0.5, most: 2e5, samples: 0, every: 2 },
  // Without reflections: a dull one, and seldom.
  dull: { scale: 0.35, most: 1e5, samples: 0, every: 4 },
};

/** What years did to it, 32 × 32 cm. tint: r where the silver went first, g specks, b wiped smears; form: the slope of the drops, other: how early a drop is there. */
const TILE = {
  name: 'mirror-glass', cm: [32, 32], px: [1024, 1024],
  glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 32.0;
  float gone = 0.5 + 0.9 * rough(q * 14.0, ivec2(14), 6, 3);
  vec4 c = cells(q * 40.0, ivec2(40), 9, 1.0);
  float speck = (1.0 - smoothstep(0.03, 0.05 + 0.5 * fract(c.z * 51.0) * fract(c.z * 17.0), c.x)) * step(0.62, c.z);
  float smear = 0.5 + 0.5 * rough(q * vec2(7.0, 26.0) + 1.2 * bumps(q * 3.0, ivec2(3), 5), ivec2(7, 26), 4, 7);
  // Drops, of three sizes.
  float high = 0.0, soon = 0.0;
  vec4 a = cells(q * 58.0, ivec2(58), 21, 1.0), b = cells(q * 130.0, ivec2(130), 22, 1.0), d = cells(q * 27.0, ivec2(27), 23, 1.0);
  float ra = 0.16 + 0.26 * fract(a.z * 7.0), rb = 0.18 + 0.24 * fract(b.z * 7.0), rd = (0.10 + 0.20 * fract(d.z * 7.0)) * step(0.55, d.z);
  float ha = max(0.0, 1.0 - a.x * a.x / (ra * ra)), hb = max(0.0, 1.0 - b.x * b.x / (rb * rb)), hd = rd > 0.0 ? max(0.0, 1.0 - d.x * d.x / (rd * rd)) : 0.0;
  high = max(max(0.055 * sqrt(ha), 0.026 * sqrt(hb)), 0.10 * sqrt(hd));
  soon = hd > 0.0 ? 0.55 + 0.45 * fract(d.z * 31.0) : ha > 0.0 ? 0.35 + 0.65 * fract(a.z * 31.0) : hb > 0.0 ? 0.2 + 0.8 * fract(b.z * 31.0) : 0.0;
  s.tint = clamp(vec3(gone, speck, smear), 0.0, 1.0);
  s.rough = 1.0; s.high = high; s.deep = 1.0; s.other = soon;
}`,
};

const OWN = /* glsl */ `
uniform sampler2D uMirror, uFogged;
uniform vec4 uSeen;        // the part of the glass that is in the picture: x, y, 1 / width, 1 / height
uniform vec3 uViewer;      // who looks, in the frame of the glass (y as the trunk has it)
uniform vec2 uToma;        // how high the eyes are at this place over the trunk, how far before the glass
uniform vec2 uGlassSize;   // half its width, half its height
uniform float uSpot;       // cm of the glass that a spot of the picture is wide
vec2 rimOf(vec2 p, vec2 h) { return h - abs(p); }
vec4 mirrorAt(vec2 at, float blur) { return textureLod(uMirror, vec2(1.0 - (at.x - uSeen.x) * uSeen.z, (at.y - uSeen.y) * uSeen.w), blur); }
/** How far down the bank hangs at a place across the glass, cm more or less: src/room/glass.js. */
float hangs(float x) { return 2.8 * sin(x * 0.17 + 0.3) + 1.6 * sin(x * 0.61 - 0.5) + 0.9 * sin(x * 1.37 + 3.0); }`;

const SURFACE = /* glsl */ `
vec2 g = at.local.xy + vec2(0.0, ${((LOW + HIGH) / 2).toFixed(1)});   // from the middle of the glass at the height of the trunk
vec2 rim2 = rimOf(at.local.xy, uGlassSize); float rim = min(rim2.x, rim2.y);
vec3 eyeWay = vec3(g, 0.0) - uViewer; vec2 through_ = eyeWay.xy / max(-eyeWay.z, 1.0) * ${SILVER.toFixed(2)};
vec2 spot = g + through_;
vec4 plain = mirrorAt(spot, 0.0);
// How far behind, a little spread: the picture of the distance has no soft edges of its own.
float behind = mirrorAt(spot, 1.6).a;
// Old glass swims a little: the further away a thing, the more.
float far_ = behind / (behind + max(uViewer.z, 1.0));
vec2 swim = (clouds(g, 47.0).rg - 0.5) * 0.9 + (clouds(g, 19.0).ba - 0.5) * 0.16;
spot += swim * far_;
// Its ground edge, a finger wide, shows the room a hand further.
float bevel = 1.0 - smoothstep(1.62, 1.70, rim);
vec2 out_ = rim2.x < rim2.y ? vec2(-sign(at.local.x), 0.0) : vec2(0.0, -sign(at.local.y));
spot += out_ * bevel * (0.9 + 3.0 * far_);
vec3 seen_ = mirrorAt(spot, 0.0).rgb;
// Hands, cloths, dust.
float smear = tint.b;
float grease = smoothstep(0.52, 0.80, smear) * (0.35 + 0.65 * smoothstep(30.0, 4.0, g.y));
seen_ = mix(seen_, mirrorAt(spot, 3.5).rgb, 0.45 * grease);
float veil_ = 0.009 + 0.022 * grease + 0.10 * smoothstep(3.0, 0.0, g.y + 1.0) * at.fine.b;
// The bank: by height alone, at the distance of Toma's own eyes, wherever one looks from.
float high = uViewer.y + (g.y - uViewer.y) * (uViewer.z + uToma.y) / uViewer.z - uToma.x;
high += hangs(g.x);
float deep_ = smoothstep(${BANK.from.toFixed(1)}, ${BANK.full.toFixed(1)}, behind);
float bank = smoothstep(-${BANK.ends.toFixed(1)}, -${BANK.whole.toFixed(1)}, high) * deep_;
float mist = ${BANK.thick.toFixed(2)} * bank;
// At its edge it is not a haze but drops, each with the room in it.
float drop = at.form.a, there = smoothstep(0.0, 0.06, bank * 1.5 - (1.0 - drop) * 0.9) * step(0.02, drop);
vec2 lens = (at.form.rg * 2.0 - 1.0);
vec3 fogged = texture(uFogged, vec2(1.0 - (spot.x - uSeen.x) * uSeen.z, (spot.y - uSeen.y) * uSeen.w)).rgb;
float bead = there * (0.10 + 0.55 * smoothstep(0.02, 0.2, bank) * (1.0 - smoothstep(0.30, 0.75, bank))) * smoothstep(0.03, 0.10, 0.16 - uSpot);
mist *= 0.96 + 0.08 * at.fine.g;
vec3 beads = bead > 0.0 ? min(mirrorAt(spot - lens * vec2(5.0, 5.0), 3.0).rgb, 2.0 * fogged) * (0.75 + 0.5 * length(lens)) : vec3(0.0);
// Where the silver has gone one sees the brown paint behind it.
float eaten = tint.r - 0.30 - 0.23 * rim + 0.30 * smoothstep(9.0, 0.0, g.y + 2.0) * smoothstep(5.0, 0.0, rim);
float blind_ = smoothstep(0.02, 0.10, eaten), halo = smoothstep(-0.12, 0.03, eaten);
float specks = tint.g * smoothstep(0.35, 0.75, tint.r + 0.35 * smoothstep(8.0, 0.0, rim));
blind_ = max(blind_, specks);
vec3 clear_ = seen_ * mix(vec3(0.97, 0.93, 0.86), vec3(0.62, 0.50, 0.33), 0.65 * halo);
clear_ = mix(clear_, clear_ * 0.06, blind_);
float line_ = smoothstep(0.05, 0.0, abs(rim - 1.66));
clear_ *= 1.0 + 0.35 * line_;
// Where the bank is whole nothing comes through but scattered light: no edge, no glint, no shape.
float whole = smoothstep(0.3, 0.85, mist);
clear_ = mix(clear_, 0.6 * fogged, whole);
beads = mix(beads, fogged * (0.55 + 0.6 * length(lens)), whole);
vec3 all_ = mix(clear_, 0.42 * fogged, mist);
all_ = mix(all_, beads * 0.85, bead);
s.tint = mix(vec3(0.66, 0.64, 0.60), vec3(0.60, 0.64, 0.68), mist) * mix(veil_, 0.40 * (0.88 + 0.24 * at.cloud.r), mist * (1.0 - 0.5 * bead)) + vec3(0.030, 0.022, 0.016) * blind_ * (1.0 - mist);
s.tint = mix(s.tint, vec3(0.30), uProbing);
s.rough = 1.0; s.shine = 0.02; s.deep = 1.0; s.coat = 0.0; s.metal = 0.0; tilt = vec2(0.0);
s.glow = all_;`;

/** The glass and what makes its picture. `leaf`: a shape of the leaf that the veil sees: with it the picture in the glass is made, before the stage draws its own. `eyes`: where Toma's are at this place, [over the trunk, before the glass], cm. */
export function mirror(kit, world, parent, trigger, eyes) {
  const own = kit.level.mirror === false ? LOOKS.dull : LOOKS[Object.keys(LOOKS).find((name) => ({ 1: 'full', 0.6: 'middle', 0.3: 'light' })[kit.level.dense] === name) ?? 'full'];
  const { gpu, light, shadows, renderer, scene, lens } = world;
  const uniforms = {
    uMirror: { value: null }, uFogged: { value: null }, uSeen: { value: new THREE.Vector4(0, 0, 1, 1) }, uViewer: { value: new THREE.Vector3(0, 34, 78) }, uToma: { value: eyes },
    uGlassSize: { value: [GLASS.width / 2, (HIGH - LOW) / 2] }, uSpot: { value: 0.05 },
  };
  const material = kit.make('enamel', { tile: TILE, tint: [0.35, 0.35, 0.36], own: OWN, surface: SURFACE, uniforms, shine: 0.02, age: [0, 0, 0, 0], unseen: true });
  const glass = kit.put(flat([GLASS.width, HIGH - LOW]), material, { parent, at: [0, (LOW + HIGH) / 2, 0], casts: false, seen: false, name: 'glass' });

  const eye = new THREE.PerspectiveCamera();
  eye.userData.aside = true; // it looks at him from the other side in the midst of a picture: his hair does not take it for the camera
  eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
  let made = null; // the pictures, of one size
  let count = 0;
  const last = { eye: new THREE.Matrix4(), kinds: null };
  const him = { shapes: new THREE.Scene(), materials: [] };
  const join = pass({ uA: { value: null }, uB: { value: null }, uDepth: { value: null }, uClip: { value: [1, 2] } }, `uniform sampler2D uA, uB; uniform highp sampler2D uDepth; uniform vec2 uClip; out vec4 o;
    void main() { float d = texture(uDepth, vUv).r; float far = 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - (d * 2.0 - 1.0) * (uClip.y - uClip.x));
      vec4 over = texture(uB, vUv); // a: how much of the flesh is left under what lies over it, as in finish.js
      o = vec4(clamp(texture(uA, vUv).rgb * over.a + over.rgb, 0.0, 300.0), far - uClip.x); }`);
  // What the fog lets through: the same picture, small and blurred, STEP * 3.3 cm each way: so wide that not even something before the lamp has a shape.
  const blur = pass({ uFrom: { value: null }, uStep: { value: [0, 0] }, uLod: { value: 0 }, uMost: { value: 1 } }, `uniform sampler2D uFrom; uniform vec2 uStep; uniform float uLod, uMost; out vec4 o;
    void main() { vec4 sum = vec4(0.0); float all_ = 0.0; for (int i = -8; i <= 8; i++) { float w = exp(-0.045 * float(i * i)); vec4 c = textureLod(uFrom, vUv + uStep * float(i), uLod); c.rgb *= min(1.0, uMost / max(max(c.r, max(c.g, c.b)), 1e-5)); sum += w * c; all_ += w; } o = sum / all_; }`);
  const free = () => {
    for (const one of made ? [made.depth, made.scene, made.view, made.out, made.half, made.fog] : []) one?.dispose();
    made = null;
  };
  const drop = () => {
    him.shapes.clear();
    for (const one of him.materials.splice(0)) one.dispose();
  };
  glass.dispose = () => {
    free();
    drop();
    join.dispose();
    blur.dispose();
  };
  /** Him, for the veil of this view: the shapes that throw his shadow, in the material that tells which way they look. */
  function gather() {
    if (last.kinds === world.kinds) return;
    last.kinds = world.kinds;
    drop();
    for (const { object } of world.kinds) object.traverse((one) => {
      const { shade } = one.userData;
      if (!shade || !one.isMesh || one.isInstancedMesh || one.renderOrder > 1) return;
      const flat_ = shade.clone();
      flat_.uniforms = shade.uniforms;
      flat_.fragmentShader = shadows.looks.fragmentShader;
      const copy = new THREE.Mesh(one.geometry, flat_);
      copy.frustumCulled = false;
      him.shapes.add(copy);
      him.materials.push(flat_);
    });
  }

  const [v, w, at, corner] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const back = new THREE.Matrix4();
  /** The part of the glass that is in the picture, in its own cm, or null. */
  function seen() {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    let open = false;
    back.multiplyMatrices(lens.matrixWorld, lens.projectionMatrixInverse);
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      w.set(x, y, 0.5).applyMatrix4(back).sub(lens.position);
      if (w.z > -1e-4) { open = true; continue; }
      corner.copy(w).multiplyScalar(-(lens.position.z - at.z) / w.z).add(lens.position).sub(at);
      [x0, y0, x1, y1] = [Math.min(x0, corner.x), Math.min(y0, corner.y), Math.max(x1, corner.x), Math.max(y1, corner.y)];
    }
    const [hx, hy] = [GLASS.width / 2, 0];
    if (open) [x0, y0, x1, y1] = [-hx, -3, hx, HIGH];
    // Under the lid of the trunk nobody sees it.
    [x0, x1, y0, y1] = [Math.max(x0 - 1, -hx - 1), Math.min(x1 + 1, hx + 1), Math.max(y0 - 1, -3), Math.min(y1 + 1, HIGH)];
    return x1 - x0 > 0.5 && y1 - y0 > 0.5 + hy ? [x0, y0, x1, y1] : null;
  }
  function draw() {
    glass.getWorldPosition(at);
    at.y -= (LOW + HIGH) / 2;
    const away = lens.position.z - at.z;
    if (away < 1) return;
    const part = seen();
    if (!part) return;
    // When only he breathes, every other picture is enough on a small device.
    const still = made && last.eye.equals(lens.matrixWorld);
    if (still && own.every > 1 && ++count % own.every) return;
    last.eye.copy(lens.matrixWorld);
    const [x0, y0, x1, y1] = part;
    const screen = renderer.domElement.height;
    const perCm = (own.scale * screen) / (2 * Math.tan(THREE.MathUtils.degToRad(lens.fov / 2)) * away);
    const shrink = Math.min(1, Math.sqrt(own.most / ((x1 - x0) * (y1 - y0) * perCm * perCm)));
    const [pw, ph] = [x1 - x0, y1 - y0].map((n) => Math.max(64, Math.ceil((n * perCm * shrink) / 32) * 32));
    if (!made || Math.abs(made.w - pw) > 32 || Math.abs(made.h - ph) > 32) {
      free();
      const small = [x1 - x0, y1 - y0].map((n) => Math.max(8, Math.ceil((n / STEP) * 1.2)));
      // Where the picture itself has no soft shadows the one in the glass has none either, and the room is drawn once for it, not twice.
      const isSoft = world.house.own.soft !== false || own.samples > 0;
      const depth = isSoft ? null : new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType);
      made = {
        w: pw, h: ph, depth, view: isSoft ? shadows.view(pw, ph) : null,
        scene: picture(pw, ph, { count: 2, samples: own.samples, depthBuffer: true, ...(depth && { depthTexture: depth }) }),
        out: picture(pw, ph, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }),
        // Its spots are nearly as wide as a step of the blur, from however near one looks: finer ones would leave gaps.
        half: picture(...small), fog: picture(...small),
      };
    }
    const { view } = made;
    if (view) gather();

    // From behind the silver, straight at it: the silver is the near end of what is seen.
    const plane = at.z - SILVER, near = lens.position.z - plane;
    eye.position.set(lens.position.x, lens.position.y, plane - near);
    eye.rotation.set(0, Math.PI, 0);
    eye.updateMatrix();
    eye.matrixWorld.copy(eye.matrix);
    eye.matrixWorldInverse.copy(eye.matrix).invert();
    const [ex, ey] = [lens.position.x - at.x, lens.position.y - at.y];
    Object.assign(eye, { near, far: 9000, fov: THREE.MathUtils.radToDeg(2 * Math.atan((y1 - y0) / 2 / near)) });
    eye.projectionMatrix.makePerspective(ex - x1, ex - x0, y1 - ey, y0 - ey, near, eye.far);
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

    const people = world.kinds[0]?.object.parent;
    const kept = {
      target: renderer.getRenderTarget(), override: scene.overrideMaterial, people: people?.visible, himIn: shadows.uniforms.uHim.value, pixel: world.materials.pixel.value,
      ...Object.fromEntries(['uVeil', 'uVeilDepth', 'uVeilSize', 'uClip', 'uVeiled', 'uSightHow'].map((name) => [name, light[name].value])),
    };
    light.uSightHow.value = 0;
    glass.visible = false;
    if (people) people.visible = false;
    renderer.setClearColor(0x000000, 0);
    if (view) {
      eye.layers.set(SEEN);
      renderer.setRenderTarget(view.looks);
      renderer.clear(true, true, false);
      scene.overrideMaterial = shadows.looks;
      renderer.render(scene, eye);
    }
    scene.overrideMaterial = null;
    if (people) people.visible = true; // (hidden just now, by the stage: it draws its veil without him first)
    if (view && people) {
      eye.layers.set(0);
      renderer.render(him.shapes, eye);
    }
    shadows.uniforms.uHim.value = people ? 1 : 0;
    if (view) {
      shadows.veil(eye, view);
      light.uVeil.value = view.veil.texture;
      light.uVeilDepth.value = view.looks.depthTexture;
    } else shadows.from(eye);
    // Without a veil too: his shaders know by it where they are.
    light.uVeilSize.value = [view?.looks.width ?? pw, view?.looks.height ?? ph, 1 / pw, 1 / ph];
    light.uClip.value = [near, eye.far];
    light.uVeiled.value = view ? 1 : 0;
    world.materials.pixel.value = (y1 - y0) / ph / near;
    eye.layers.set(0);
    renderer.setRenderTarget(made.scene);
    renderer.clear(true, true, false);
    renderer.render(scene, eye);
    join.uniforms.uA.value = made.scene.textures[0];
    join.uniforms.uB.value = made.scene.textures[1];
    join.uniforms.uDepth.value = made.depth ?? view.looks.depthTexture;
    join.uniforms.uClip.value = [near, eye.far];
    gpu.draw(join, made.out);
    const [bx, by] = [STEP / (x1 - x0), STEP / (y1 - y0)];
    Object.assign(blur.uniforms.uFrom, { value: made.out.texture }), (blur.uniforms.uStep.value = [bx, 0]), (blur.uniforms.uLod.value = Math.max(0, Math.log2((STEP * made.w) / (x1 - x0)))), (blur.uniforms.uMost.value = GLOW / world.eye.exposure);
    gpu.draw(blur, made.half);
    Object.assign(blur.uniforms.uFrom, { value: made.half.texture }), (blur.uniforms.uStep.value = [0, by]), (blur.uniforms.uLod.value = 0);
    gpu.draw(blur, made.fog);

    glass.visible = true;
    if (people) people.visible = kept.people;
    scene.overrideMaterial = kept.override;
    shadows.uniforms.uHim.value = kept.himIn;
    world.materials.pixel.value = kept.pixel;
    for (const name of ['uVeil', 'uVeilDepth', 'uVeilSize', 'uClip', 'uVeiled', 'uSightHow']) light[name].value = kept[name];
    renderer.setRenderTarget(kept.target);

    uniforms.uMirror.value = made.out.texture;
    uniforms.uFogged.value = made.fog.texture;
    uniforms.uSeen.value.set(x0, y0, 1 / (x1 - x0), 1 / (y1 - y0));
    uniforms.uViewer.value.set(ex, ey, away);
    uniforms.uSpot.value = away * 2 * Math.tan(THREE.MathUtils.degToRad(lens.fov / 2)) / screen;
  }
  // The stage first draws which way everything looks, for its veil: the picture in the glass is made there, before anything of the stage's own is under way that it could disturb.
  trigger.onBeforeRender = (_, __, camera) => {
    if (camera === lens && scene.overrideMaterial === shadows.looks) draw();
  };
  return { glass, material, get bytes() { return made ? made.w * made.h * (16 * (1 + own.samples) + 11) + (made.view?.bytes ?? 0) : 0; } };
}
