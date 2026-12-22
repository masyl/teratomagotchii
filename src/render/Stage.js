import * as THREE from 'three';
import { BACKGROUNDS, PALETTE } from '../config.js';
import { KEY_DIRECTION, SHADOW_DIRECTION, srgb } from './lighting.js';
import { OCCLUDER_LAYER } from './ToonOutlineRenderer.js';

/** Infinity cove: floor below the hand, curving up into a backdrop behind it (u). */
const FLOOR_Y = -80;
const WALL_Z = -80;
const COVE_RADIUS = 50;
const HALF_WIDTH = 1600;
const FRONT_Z = 1600;
const TOP_Y = 1600;
const COVE_SEGMENTS = 32;

/** Floor tone relative to the backdrop (multiplied), so the cove reads when orbiting. */
const FLOOR_TONE = 0.955;
/** Drop shadow: colour multiplier at full strength, and its strength. */
const SHADOW_TINT = [0.74, 0.78, 0.9];
const SHADOW_STRENGTH = 0.34;
/**
 * Shadow frustum (u): it follows the casters' box, SHADOW_DISTANCE up the light from its centre. It
 * is SHADOW_HALF_SIZE each way (the size the blur radius is tuned for, enough for any pose), and
 * grows only if the casters plus a blur margin would not fit.
 */
const SHADOW_DISTANCE = 400;
const SHADOW_HALF_SIZE = 130;
const SHADOW_MARGIN = 30;

const _box = new THREE.Box3();
const _centre = new THREE.Vector3();
const _size = new THREE.Vector3();

/** Dotted ground line under the hand, like the icons' stroke-dasharray "1 7" ground. */
const DOT_SPACING = 8;
const DOT_RADIUS = 1.7;
const DOT_SPAN = 64;
const DOT_OPACITY = 0.55;

function coveGeometry() {
  // Profile in (z, y) with its inward normal, from the front of the floor back and up the wall.
  const profile = [[FRONT_Z, FLOOR_Y, 0, 1]];
  const cz = WALL_Z + COVE_RADIUS;
  const cy = FLOOR_Y + COVE_RADIUS;
  for (let i = 0; i <= COVE_SEGMENTS; i++) {
    const a = (i / COVE_SEGMENTS) * (Math.PI / 2);
    profile.push([cz - COVE_RADIUS * Math.sin(a), cy - COVE_RADIUS * Math.cos(a), Math.sin(a), Math.cos(a)]);
  }
  profile.push([WALL_Z, TOP_Y, 1, 0]);

  const positions = [];
  const normals = [];
  for (const [z, y, nz, ny] of profile) {
    positions.push(-HALF_WIDTH, y, z, HALF_WIDTH, y, z);
    normals.push(0, ny, nz, 0, ny, nz);
  }
  const index = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

const coveVertex = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vWorldNormal;

void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
}
`;

const coveFragment = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform vec3 uBackground;
uniform float uFloorTone;
uniform vec3 uShadowTint;
uniform float uShadowStrength;
uniform vec3 uShadowDirection;
varying vec3 vWorldNormal;

void main() {
  vec3 n = normalize(vWorldNormal);

  // The backdrop is exactly the background colour; the floor a touch deeper, the cove blending
  // between. The floor tone fades in as the camera looks down on it, so the front view (floor
  // edge-on, only the cove visible) stays perfectly flat.
  float lookDown = viewMatrix[1][2];
  // It also fades out as the camera swings round to the side: from behind, the backdrop's front is
  // culled and the floor would end in a hard line against the background; this way the whole stage
  // is the background colour by the time the backdrop turns edge-on (camera's back axis, in world).
  // Looking almost straight down (its horizontal length, cos elevation, near 0) the azimuth means
  // nothing and there is no seam to hide: the fade lets go, so orbiting onto the pole (OrbitControls
  // stops 1e-6 rad short of it) does not pop the floor tone and shadow off.
  vec2 back = vec2(viewMatrix[0][2], viewMatrix[2][2]);
  float level = length(back);
  float front = mix(1.0, smoothstep(0.0, 0.3, back.y / max(level, 1e-4)), smoothstep(0.02, 0.1, level));
  float floorAmount = smoothstep(0.0, 1.0, clamp(n.y, 0.0, 1.0)) * smoothstep(0.04, 0.3, lookDown) * front;
  vec3 color = uBackground * mix(1.0, uFloorTone, floorAmount);

  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow ls = directionalLightShadows[ 0 ];
    float lit = getShadow( directionalShadowMap[ 0 ], ls.shadowMapSize, ls.shadowIntensity, ls.shadowBias,
      ls.shadowRadius, vDirectionalShadowCoord[ 0 ] );
    // Only where the light is not grazing (VSM bands there, and the shadow would smear anyway), and
    // like the floor tone, not from behind (it would be cut where the backdrop turns away).
    float facing = smoothstep(0.4, 0.75, dot(n, uShadowDirection)) * front;
    color *= mix(vec3(1.0), uShadowTint, (1.0 - lit) * uShadowStrength * facing);
  #endif

  gl_FragColor = vec4(color, 1.0);
}
`;

const dotsVertex = /* glsl */ `
attribute vec2 corner;
uniform float uRadius;
varying vec2 vCorner;
varying float vFade;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  // Billboard: always a round dot facing the camera, sized in world units (scales with zoom).
  mv.xy += corner * uRadius;
  vCorner = corner;
  // Fade the row out as it turns end-on to the camera (side view), where the dots would pile up.
  vec3 axis = normalize(mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0));
  vFade = smoothstep(0.35, 0.7, length(axis.xy));
  gl_Position = projectionMatrix * mv;
}
`;

const dotsFragment = /* glsl */ `
uniform vec3 uInk;
uniform float uOpacity;
varying vec2 vCorner;
varying float vFade;

void main() {
  float r = length(vCorner);
  float aa = fwidth(r);
  float a = (1.0 - smoothstep(1.0 - aa, 1.0, r)) * uOpacity * vFade;
  if (a <= 0.0) discard;
  gl_FragColor = vec4(uInk, a);
}
`;

function dotsGeometry() {
  const positions = [];
  const corners = [];
  const index = [];
  const count = Math.floor((DOT_SPAN * 2) / DOT_SPACING) + 1;
  for (let i = 0; i < count; i++) {
    const x = -DOT_SPAN + i * DOT_SPACING;
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(x, FLOOR_Y + DOT_RADIUS, 0);
      corners.push(cx, cy);
    }
    const a = i * 4;
    index.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute(corners, 2));
  geometry.setIndex(index);
  return geometry;
}

/**
 * The studio: lights, background colour, an infinity cove in the background colour (flat from the
 * front, readable when orbiting), a faint soft drop shadow of the hand on it and a dotted ink ground
 * line. Nothing here is on the outline layer; the cove is on OCCLUDER_LAYER, so it hides the ink of
 * whatever part of the hand goes behind it.
 */
export class Stage {
  constructor(scene, settings) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'stage';

    // Fill for any stock material; the glove and the cove shade themselves (see materials.js).
    this.hemisphere = new THREE.HemisphereLight(0xffffff, 0xdde1ea, 2.2);
    this.key = new THREE.DirectionalLight(0xffffff, 1.2);
    this.key.position.copy(KEY_DIRECTION).multiplyScalar(400);

    // The only shadow-casting light: soft (VSM, blurred; PCF where VSM cannot render) and nearly
    // frontal. Its frustum follows the shadow casters (the hand) wherever they go.
    this.shadowLight = new THREE.DirectionalLight(0xffffff, 0);
    const shadow = this.shadowLight.shadow;
    // The renderer calls updateMatrices just before drawing the map, after the scene's matrices are
    // up to date: refit the frustum to the casters there.
    const updateMatrices = shadow.updateMatrices.bind(shadow);
    shadow.updateMatrices = (light) => {
      this.fitShadow(this._casterBox(_box));
      updateMatrices(light);
    };
    shadow.mapSize.set(512, 512);
    Object.assign(shadow.camera, { near: 150, far: 700 });
    this.fitShadow(_box.makeEmpty());
    shadow.radius = 14;
    shadow.blurSamples = 24;
    // Clears the cove's own (half-float) depth in the map.
    shadow.bias = -0.002;

    this.coveMaterial = new THREE.ShaderMaterial({
      name: 'StageCove',
      lights: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.lights,
        {
          uBackground: { value: new THREE.Vector3(1, 1, 1) },
          uFloorTone: { value: FLOOR_TONE },
          uShadowTint: { value: new THREE.Vector3(...SHADOW_TINT) },
          uShadowStrength: { value: SHADOW_STRENGTH },
          uShadowDirection: { value: SHADOW_DIRECTION.clone() },
        },
      ]),
      vertexShader: coveVertex,
      fragmentShader: coveFragment,
    });
    this.cove = new THREE.Mesh(coveGeometry(), this.coveMaterial);
    this.cove.name = 'cove';
    // The cove is drawn into the shadow map too, so VSM blurs the hand against the cove's depth rather
    // than the far plane: the shadow's softness is then the same everywhere on the backdrop.
    this.cove.castShadow = true;
    this.cove.frustumCulled = false;
    this.cove.layers.enable(OCCLUDER_LAYER);

    this.dotsMaterial = new THREE.ShaderMaterial({
      name: 'StageGroundDots',
      uniforms: {
        uInk: { value: srgb(PALETTE.ink) },
        uOpacity: { value: DOT_OPACITY },
        uRadius: { value: DOT_RADIUS },
      },
      vertexShader: dotsVertex,
      fragmentShader: dotsFragment,
      transparent: true,
      depthWrite: false,
    });
    this.dots = new THREE.Mesh(dotsGeometry(), this.dotsMaterial);
    this.dots.name = 'groundDots';
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 1;

    // The lights reach every layer, so every pass of every view (the outline passes draw single
    // layers) sees the same light set: three then has no lit program to re-check between passes.
    for (const light of [this.hemisphere, this.key, this.shadowLight]) light.layers.enableAll();
    this.group.add(this.shadowLight, this.shadowLight.target, this.key, this.hemisphere, this.cove, this.dots);
    scene.add(this.group);
    this.update(settings);
  }

  update(settings) {
    const hex = BACKGROUNDS[settings.background] ?? BACKGROUNDS.desk;
    if (!this.scene.background?.isColor) this.scene.background = new THREE.Color();
    this.scene.background.set(hex);
    srgb(hex, this.coveMaterial.uniforms.uBackground.value);
    this.shadowLight.castShadow = settings.castShadow !== false;
  }

  /**
   * Centre the drop shadow's frustum on `box` (world space; empty: the origin) and size it to fit.
   * Called automatically each time the shadow map is drawn, with the box of every shadow caster.
   */
  fitShadow(box) {
    const light = this.shadowLight;
    const camera = light.shadow.camera;
    let half = SHADOW_HALF_SIZE;
    if (box.isEmpty()) _centre.set(0, 0, 0);
    else {
      box.getCenter(_centre);
      half = Math.max(SHADOW_HALF_SIZE, box.getSize(_size).length() / 2 + SHADOW_MARGIN);
    }
    light.target.position.copy(_centre);
    light.position.copy(_centre).addScaledVector(SHADOW_DIRECTION, SHADOW_DISTANCE);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    if (camera.right !== half) {
      Object.assign(camera, { left: -half, right: half, top: half, bottom: -half });
      camera.updateProjectionMatrix();
    }
  }

  /**
   * After a WebGL context restore: drop the drop shadow's map targets (not disposed: their GL
   * objects belong to the lost context), so three draws into new ones instead of deleting them.
   */
  restoreContext() {
    const shadow = this.shadowLight.shadow;
    shadow.map = null;
    shadow.mapPass = null;
  }

  /** World box of everything that casts a shadow, apart from the stage itself. */
  _casterBox(target) {
    target.makeEmpty();
    this.scene.traverseVisible((object) => {
      if (object.isMesh && object.castShadow && object !== this.cove) target.expandByObject(object);
    });
    return target;
  }

  dispose() {
    this.group.removeFromParent();
    this.cove.geometry.dispose();
    this.coveMaterial.dispose();
    this.dots.geometry.dispose();
    this.dotsMaterial.dispose();
    this.shadowLight.dispose();
    this.key.dispose();
    this.hemisphere.dispose();
  }
}
