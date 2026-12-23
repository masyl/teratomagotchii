import * as THREE from 'three';
import { HANDS_LAYER, WORLD_LAYER } from '../render/layers.js';
import { COMPOSITE_VERTEX } from '../render/compositeShader.js';
import { Grid, tileSize } from './grids.js';
import { assembleStable } from './shader.js';
import { armDither, dressHand } from './handTexels.js';
import { createTexelMaterials, dressSoft, dressThing } from './texels.js';

/**
 * The stable renderer (ARCHITECTURE §15), a second way for the pipeline to draw the same scene: the care
 * objects and the hands each on a pixel grid of their own. `withStableRenderer(pipeline, game)` adds it to
 * a classic pipeline and returns the pipeline; while `pipeline.rendererId` is 'classic' nothing here runs.
 */

export const RENDERERS = ['classic', 'stable'];
const HANDS = ['left', 'right'];
/** cm a thing is drawn nearer against the room: its grid and the table's do not meet on the same pixels. */
const SEAT = 0.4;
/** Debug tints by grid. */
const TINTS = ['#ff5252', '#ffb13d', '#e8ff4a', '#4dff7c', '#3dd8ff', '#5c7bff', '#c86bff', '#ff6bd0', '#ffffff', '#ff8f6b', '#6bffd9'];

/** Sizes of a texel, in game pixels at the table. */
const TEXEL_SIZES = [1, 1.5, 2, 3];
/** cm from the camera to the middle of the table: a texel's size in cm is set there, once for all. */
const TABLE = 55;

const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace };

function readOptions(search = location.search) {
  const q = new URLSearchParams(search);
  const list = (name, otherwise) => (q.has(name) ? q.get(name).split(',') : otherwise);
  const grids = list('grids', ['objects', 'hands', 'gotchii']);
  const texels = list('texels', []);
  return {
    /** Each care object on its own grid. */
    objects: grids.includes('objects'),
    /** Each hand on its own grid, and what it holds on the hand's. */
    hands: grids.includes('hands'),
    /** Gotchii on his own grid; in two hands, on theirs. */
    gotchii: grids.includes('gotchii'),
    /** The objects shaded per texel of their surface (texels.js). */
    texelObjects: texels.includes('objects'),
    /** The hands lit per texel (handTexels.js). */
    texelHands: texels.includes('hands'),
    /** Gotchii shaded per texel of his skin. */
    texelGotchii: texels.includes('gotchii'),
    /** The look's dither and grain on what has a grid or texels of its own; off: hard bands (ARCHITECTURE §15.2). */
    dither: q.get('dither') !== '0',
    /** The light of what has a grid of its own is not rounded to 8 bits before it is cut into tones. */
    fine: q.get('fine') !== '0',
    /** Hold the view of a grid while its anchor stays in a cell (grids.js). */
    hold: q.get('hold') === '1',
    /** Debug: tint every grid. */
    tint: q.get('tint') === '1',
  };
}

export function withStableRenderer(pipeline, game) {
  const { renderer, camera, world } = pipeline;
  const classic = { render: pipeline.render.bind(pipeline), resize: pipeline.resize.bind(pipeline), compile: pipeline.compile.bind(pipeline) };
  const wanted = game.settings.get('renderer');
  const options = readOptions();
  const askedSize = Number(new URLSearchParams(location.search).get('texel'));
  let texelSize = askedSize >= 0.5 && askedSize <= 8 ? askedSize : 2;
  let chunks;
  let parts = null; // targets, scenes, uniforms: made when the renderer is first used

  /**
   * thing's id → (target) => its anchor, for what does not hang on its origin. Gotchii: the middle of his body
   * as it is squashed now, which moves least against his skin.
   */
  const anchors = { gotchii: (target) => game.gotchii.center(target) };

  pipeline.rendererId = RENDERERS.includes(wanted) ? wanted : 'classic';
  pipeline.renderers = RENDERERS;
  pipeline.stable = {
    options,
    anchors,
    /** Set one option; the next frame shows it. */
    set(name, on) {
      if (!(name in options)) return;
      options[name] = !!on;
      for (const grid of parts?.grids.values() ?? []) grid.reset();
      game.events.emit('renderer', { id: pipeline.rendererId });
    },
    texelSizes: TEXEL_SIZES,
    /** Game pixels per texel, at the table (about 0.5 to 8). */
    get texelSize() {
      return texelSize;
    },
    set texelSize(size) {
      texelSize = size;
      game.events.emit('renderer', { id: pipeline.rendererId });
    },
    /** The grid each thing is on now: { sponge: 'sponge', left: 'left', … }, and where they are. For checks. */
    state: () => ({
      on: { ...(parts?.on ?? {}) },
      grids: Object.fromEntries([...(parts?.grids ?? [])].map(([key, g]) => [key, { shift: g.shift.toArray(), shown: g.shown.toArray(), held: { ...g.held } }])),
    }),
  };

  const things = () => game.interactables.list().filter((it) => it.kind === 'object' || it.kind === 'gotchii');
  const groupOf = (it) => (it.kind === 'gotchii' ? 'gotchii' : 'objects');

  /** A scene that draws some nodes of the world without moving them out of it. */
  function view(...children) {
    const scene = new THREE.Scene();
    scene.children = children;
    scene.matrixWorldAutoUpdate = false; // the world's own pass has just done it
    return scene;
  }

  /** The forearm's fade at the edge of the screen, told where the screen is in a tile. */
  function armMaterial(material, uTexelDither) {
    const edge = '1.0 - abs(vClip.xy / vClip.w)';
    if (!material.fragmentShader?.includes(edge)) return { material, uScreen: null };
    const uScreen = { value: new THREE.Vector4(1, 1, 0, 0) };
    const own = new THREE.ShaderMaterial({
      name: 'forearm-stable',
      glslVersion: material.glslVersion,
      vertexShader: material.vertexShader,
      fragmentShader: armDither(material.fragmentShader)
        .replace('void main() {', 'uniform vec4 uScreen;\nvoid main() {')
        .replace(edge, '1.0 - abs(vClip.xy / vClip.w * uScreen.xy + uScreen.zw)'),
      defines: { ...material.defines },
      blending: material.blending,
    });
    own.uniforms = { ...material.uniforms, uScreen, uTexelDither }; // the same uniform objects as the classic one
    return { material: own, uScreen };
  }

  function make() {
    const list = things();
    const count = Math.max(1, list.length);
    const all = count + 2;
    const array = (of) => ({ value: Array.from({ length: all }, of) });
    const tiles = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) });
    const handTiles = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType });
    tiles.scissorTest = handTiles.scissorTest = true;
    const uniforms = {
      tTiles: { value: tiles.texture },
      tTilesDepth: { value: tiles.depthTexture },
      tHandTiles: { value: handTiles.texture },
      uCss: { value: new THREE.Vector2(1, 1) },
      uTileSize: { value: new THREE.Vector2(1, 1) },
      uHandTileSize: { value: new THREE.Vector2(1, 1) },
      uGridShift: array(() => new THREE.Vector2()),
      uGridPitch: array(() => new THREE.Vector2(1, 1)),
      uGridAnchor: array(() => new THREE.Vector2()),
      uGridTile: array(() => new THREE.Vector2()),
      uGridFarther: array(() => 0),
      uGridOn: array(() => 0),
      uGridTint: array(() => new THREE.Color()),
      uGridShow: { value: 0 },
      uSeat: { value: SEAT },
      uHandPixelDither: { value: 1 },
      uThingDither: { value: 1 },
    };
    const handDither = { value: 0 };
    const uFine = (uniforms.uFine = { value: 0 });
    const { fragmentShader, uniforms: own } = assembleStable(chunks, count);
    const texel = { uTexel: { value: 1 }, uFine, uSceneDither: { value: 0 }, uSceneGrain: { value: 0 }, uTime: pipeline._uniforms.uTime };
    const materials = createTexelMaterials(chunks, texel);
    const quad = new THREE.Mesh(
      pipeline._quad.geometry,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: COMPOSITE_VERTEX,
        fragmentShader,
        uniforms: { ...pipeline._uniforms, ...own, ...uniforms },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    quad.frustumCulled = false;
    const screen = new THREE.Scene();
    screen.add(quad);
    return {
      list,
      count,
      columns: Math.ceil(Math.sqrt(count)),
      tiles,
      handTiles,
      uniforms,
      quad,
      screen,
      grids: new Map(),
      on: {},
      texel,
      materials,
      handDither,
      handDresses: null, // made when first worn
      dresses: new Map(), // thing's id → its texel dress, made when first worn
      objectScenes: list.map((it) => view(it.object3D)),
      handScenes: HANDS.map((side) => view(game.hands[side].mirror, game.hands[side].forearm.object)),
      bothHands: view(...HANDS.flatMap((side) => [game.hands[side].mirror, game.hands[side].forearm.object])),
      arms: HANDS.map((side) => {
        const arm = game.hands[side].forearm.object;
        return { arm, classic: arm.material, ...armMaterial(arm.material, handDither) };
      }),
    };
  }

  function drop() {
    if (!parts) return;
    parts.tiles.depthTexture.dispose();
    parts.tiles.dispose();
    parts.handTiles.dispose();
    parts.quad.material.dispose();
    for (const dress of parts.dresses.values()) dress.dispose();
    for (const dress of parts.handDresses ?? []) dress.dispose();
    parts.materials.dispose();
    for (const { material, uScreen } of parts.arms) if (uScreen) material.dispose();
    parts = null;
  }

  function fit() {
    const { css, scene: res } = pipeline.sizes;
    renderer.setSize(...css, false);
    const tile = css.map((v) => tileSize(v / pipeline.pixel.size));
    parts.tile = tile;
    parts.tiles.setSize(tile[0] * parts.columns, tile[1] * Math.ceil(parts.count / parts.columns));
    parts.handTiles.setSize(tile[0] * 2, tile[1]);
    // At once: a depth texture that is read before its target is drawn would keep the old size.
    renderer.initRenderTarget(parts.tiles);
    renderer.initRenderTarget(parts.handTiles);
    parts.uniforms.uCss.value.set(...css);
    parts.view = { css, res, size: pipeline.pixel.size, tile };
    for (const grid of parts.grids.values()) grid.reset();
  }

  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();

  /** Both hands on the same thing: they, and it, are one body. */
  const pair = () => {
    const { left, right } = game.hands;
    return options.hands && !!left.holding && left.holding === right.holding;
  };

  /** Which grid the hand is on: its key and its anchor. */
  function handGrid(side) {
    if (!options.hands) return ['screen', null];
    if (!pair()) return [side, game.hands[side].markerWorld('palm_center', _a)];
    game.hands.left.markerWorld('palm_center', _a);
    return ['pair', _a.add(game.hands.right.markerWorld('palm_center', _b)).multiplyScalar(0.5)];
  }

  function objectGrid(it) {
    // What a hand holds is drawn on the hand's grid: the fingers and the thing meet pixel to pixel.
    if (options.hands && it.heldBy.length) return handGrid(it.heldBy[0]);
    return [it.id, (anchors[it.id] ?? ((target) => it.object3D.getWorldPosition(target)))(_a)];
  }

  /** The grid of this frame, placed once. */
  function gridOf([key, anchor], placed) {
    let grid = parts.grids.get(key);
    if (!grid) parts.grids.set(key, (grid = new Grid(key)));
    if (!placed.has(key)) {
      grid.place(camera, anchor, { ...parts.view, held: options.hold });
      placed.add(key);
    }
    return grid;
  }

  const _step = new THREE.Vector3();
  /**
   * The lights step aside with a held camera: the thing is lit where its held view stands, so the edge of
   * a pool of light does not creep over it within a cell either. Returns the way back.
   */
  function follow(lights, { camera: own }) {
    // (A hemisphere light has no place: its position is its direction.)
    const nodes = new Set(lights.filter((light) => !light.isHemisphereLight).flatMap((light) => (light.target ? [light, light.target] : [light])));
    _step.setFromMatrixPosition(own.matrixWorld).sub(_b.setFromMatrixPosition(camera.matrixWorld));
    const { x, y, z } = _step;
    const move = (sign) => {
      for (const { matrixWorld: { elements: e } } of nodes) {
        e[12] += sign * x;
        e[13] += sign * y;
        e[14] += sign * z;
      }
    };
    move(1);
    return () => move(-1);
  }

  /** Draw `scene` into tile `t` (column, row) of `target`, seen by `grid`, and tell the composite. */
  function drawTile(scene, target, index, [column, row], grid, layer, lights = []) {
    const [w, h] = parts.tile;
    const u = parts.uniforms;
    grid.camera.layers.set(layer);
    target.viewport.set(column * w, row * h, w, h);
    target.scissor.copy(target.viewport);
    renderer.setRenderTarget(target);
    const back = follow(lights, grid);
    renderer.render(scene, grid.camera);
    back();
    u.uGridShift.value[index].copy(grid.shift);
    u.uGridPitch.value[index].copy(grid.pitch);
    u.uGridAnchor.value[index].copy(grid.anchorPx);
    u.uGridTile.value[index].set(column * w, row * h);
    u.uGridFarther.value[index] = grid.farther;
    u.uGridOn.value[index] = 1;
    u.uGridTint.value[index].copy(tintOf(grid.key));
  }

  function dressOf(it) {
    if (!parts.dresses.has(it.id)) parts.dresses.set(it.id, (it.kind === 'gotchii' ? dressSoft : dressThing)(it.object3D, parts.materials));
    return parts.dresses.get(it.id);
  }

  const tints = new Map();
  function tintOf(key) {
    if (!tints.has(key)) tints.set(key, new THREE.Color(TINTS[tints.size % TINTS.length]).convertLinearToSRGB());
    return tints.get(key);
  }

  function renderStable() {
    if (!parts) {
      parts = make();
      fit();
    }
    const { uniforms: u, list } = parts;
    const layers = camera.layers.mask;
    const placed = new Set();
    const objects = list.filter((it) => options[groupOf(it)] && it.object3D.visible);
    const lights = [];
    world.traverseVisible((node) => node.isLight && lights.push(node));
    u.uGridOn.value.fill(0);
    u.uTileSize.value.set(...parts.tile);
    u.uHandTileSize.value.set(...parts.tile);
    u.uFine.value = options.fine ? 1 : 0;
    u.uThingDither.value = options.dither ? 1 : 0;
    u.uGridShow.value = options.tint ? 0.45 : 0;
    parts.on = {};
    const { css } = parts.view;
    parts.texel.uTexel.value = (texelSize * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * TABLE * pipeline.pixel.size) / css[1];
    for (const name of ['uSceneDither', 'uSceneGrain']) parts.texel[name].value = options.dither ? (chunks.scene.uniforms[name]?.value ?? 0) : 0;
    pipeline._uniforms.uTime.value = pipeline.time.now;

    // The room, Gotchii and what has no grid of its own: as in the classic renderer.
    for (const it of objects) it.object3D.visible = false;
    camera.layers.set(WORLD_LAYER);
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(pipeline.sceneTarget);
    renderer.render(world, camera);
    for (const it of objects) it.object3D.visible = true;
    camera.layers.mask = layers;

    for (const it of objects) {
      const i = list.indexOf(it);
      const grid = gridOf(objectGrid(it), placed);
      const scene = parts.objectScenes[i];
      scene.children = [...lights, it.object3D];
      const dress = options[it.kind === 'gotchii' ? 'texelGotchii' : 'texelObjects'] ? dressOf(it) : null;
      dress?.wear();
      drawTile(scene, parts.tiles, i, [i % parts.columns, Math.floor(i / parts.columns)], grid, WORLD_LAYER, lights);
      dress?.off();
      parts.on[it.id] = grid.key;
    }

    renderer.setClearColor(0x000000, 0);
    // On the screen's grid both hands share a tile, as they share the classic target.
    const lit = options.texelHands ? (parts.handDresses ??= HANDS.map((side) => dressHand(game.hands[side], parts.handDither))) : [];
    for (const dress of lit) {
      dress.fit(parts.texel.uTexel.value);
      dress.wear();
    }
    // With texels the bands of the hands are not dithered per pixel in the composite.
    u.uHandPixelDither.value = options.dither && !options.texelHands ? 1 : 0;
    parts.handDither.value = options.texelHands && options.dither ? (chunks.hand.uniforms.uHandTones?.value.z ?? 0) : 0;
    const shown = options.hands ? parts.handScenes : [parts.bothHands];
    shown.forEach((scene, i) => {
      const grid = gridOf(handGrid(HANDS[i]), placed);
      const swapped = options.hands ? [i] : [0, 1];
      for (const s of swapped) {
        const { arm, material, uScreen } = parts.arms[s];
        arm.material = material;
        uScreen?.value.copy(screenOf(grid));
      }
      drawTile(scene, parts.handTiles, parts.count + i, [i, 0], grid, HANDS_LAYER);
      for (const s of swapped) parts.arms[s].arm.material = parts.arms[s].classic;
      parts.on[options.hands ? HANDS[i] : 'hands'] = grid.key;
    });

    for (const dress of lit) dress.off();

    pipeline._uniforms.uNear.value = camera.near;
    pipeline._uniforms.uFar.value = camera.far;
    renderer.setRenderTarget(null);
    renderer.render(parts.screen, pipeline._screenCamera);
  }

  /** Clip coordinates of a tile → of the screen: (scale, offset). */
  const _screen = new THREE.Vector4();
  function screenOf({ shift, pitch, anchorPx }) {
    const { css, tile } = parts.view;
    const [sx, sy] = [(tile[0] * pitch.x) / css[0], (tile[1] * pitch.y) / css[1]];
    return _screen.set(
      sx,
      sy,
      (2 * (shift.x + (tile[0] / 2 - anchorPx.x) * pitch.x)) / css[0] - 1,
      (2 * (shift.y + (tile[1] / 2 - anchorPx.y) * pitch.y)) / css[1] - 1,
    );
  }

  Object.assign(pipeline, {
    compile(next) {
      chunks = next;
      drop();
      classic.compile(next);
    },
    resize() {
      classic.resize();
      if (pipeline.rendererId !== 'stable') return;
      if (parts) fit();
      else renderer.setSize(...pipeline.sizes.css, false);
    },
    render() {
      if (pipeline.rendererId === 'stable') renderStable();
      else classic.render();
    },
    /** 'classic' or 'stable', at once. Persists and emits 'renderer'. */
    setRenderer(id) {
      if (!RENDERERS.includes(id) || id === pipeline.rendererId) return;
      pipeline.rendererId = id;
      game.settings.set('renderer', id);
      pipeline.resize();
      game.events.emit('renderer', { id });
    },
    cycleRenderer() {
      pipeline.setRenderer(RENDERERS[(RENDERERS.indexOf(pipeline.rendererId) + 1) % RENDERERS.length]);
    },
  });
  return pipeline;
}
