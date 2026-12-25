import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { HANDS_LAYER, MARK_LAYER, WORLD_LAYER } from '../render/layers.js';
import { COMPOSITE_VERTEX } from '../render/compositeShader.js';
import { Grid, tileSize } from './grids.js';
import { ownThings } from './things.js';
import { assembleStable } from './shader.js';
import { armDither, dressHand } from './handTexels.js';
import { createTexelMaterials, dressSoft, dressThing } from './texels.js';

/**
 * The stable renderer (ARCHITECTURE §15), a second way for the pipeline to draw the same scene: each thing
 * and each hand on a pixel grid of its own. `withStableRenderer(pipeline, game)` adds it to
 * a classic pipeline and returns the pipeline; while `pipeline.rendererId` is 'classic' nothing here runs.
 */

export const RENDERERS = ['classic', 'stable'];
const HANDS = ['left', 'right'];
/** The groups texel shading can be on for, and their options. */
const TEXELS = { objects: 'texelObjects', hands: 'texelHands', gotchii: 'texelGotchii' };
/** How many things the shader and the atlas are made for: the next one up when there are more. */
const ROOM = [9, 12, 16, 20, 25];
/** The most pixels the atlas of the things may have (12 bytes each). Small pixels on a large screen would need more: then the things are on the screen's grid. */
const ATLAS = 40e6;
/** cm a thing is drawn nearer against the room: its grid and the table's do not meet on the same pixels. */
const SEAT = 0.4;
/** Debug tints by grid. */
const TINTS = ['#ff5252', '#ffb13d', '#e8ff4a', '#4dff7c', '#3dd8ff', '#5c7bff', '#c86bff', '#ff6bd0', '#ffffff', '#ff8f6b', '#6bffd9'];

/** Sizes of a texel, in game pixels at the table. */
const TEXEL_SIZES = [1, 1.5, 2, 3];
/** cm from the camera to the middle of the table: a texel's size in cm is set there, once for all. */
const TABLE = 55;

const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace };

function readOptions(settings, search = location.search) {
  const q = new URLSearchParams(search);
  const grids = q.has('grids') ? q.get('grids').split(',') : ['objects', 'hands', 'gotchii'];
  const kept = settings.get('texels');
  const texels = Array.isArray(kept) ? kept : [];
  return {
    // Kept with the player's preferences.
    /** The look's dither and grain on what has a grid or texels of its own; off: hard bands (ARCHITECTURE §15.2). */
    dither: settings.get('dither') !== false,
    /** The light of what has a grid of its own is not rounded to 8 bits before it is cut into tones. */
    fine: settings.get('fine') !== false,
    /** The objects shaded per texel of their surface (texels.js). */
    texelObjects: texels.includes('objects'),
    /** The hands lit per texel (handTexels.js). */
    texelHands: texels.includes('hands'),
    /** Gotchii shaded per texel of his skin. */
    texelGotchii: texels.includes('gotchii'),
    // For this session only.
    /** Each object on its own grid. */
    objects: grids.includes('objects'),
    /** Each hand on its own grid, and what it holds on the hand's. */
    hands: grids.includes('hands'),
    /** Gotchii on his own grid; in two hands, on theirs. */
    gotchii: grids.includes('gotchii'),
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
  const options = readOptions(game.settings);
  const askedSize = Number(new URLSearchParams(location.search).get('texel'));
  let texelSize = askedSize >= 0.5 && askedSize <= 8 ? askedSize : 2;
  let chunks;
  let parts = null; // targets, scenes, uniforms: made when the renderer is first used

  const texelsOn = () => Object.keys(TEXELS).filter((group) => options[TEXELS[group]]);

  /**
   * thing's id → (target) => its anchor, for what does not hang on its origin. Gotchii: the middle of his body
   * as it is squashed now, which moves least against his skin.
   */
  const anchors = { gotchii: (target) => game.gotchii.center(target) };

  pipeline.rendererId = RENDERERS.includes(wanted) ? wanted : game.settings.defaultOf('renderer');
  pipeline.renderers = RENDERERS;
  pipeline.stable = {
    options,
    anchors,
    /** Set one option; the next frame shows it. The dither, the fine light and the texels persist. */
    set(name, on) {
      if (!(name in options)) return;
      options[name] = !!on;
      if (name === 'dither' || name === 'fine') game.settings.set(name, options[name]);
      if (Object.values(TEXELS).includes(name)) game.settings.set('texels', texelsOn());
      for (const grid of parts?.grids.values() ?? []) grid.reset();
      game.events.emit('renderer', { id: pipeline.rendererId });
    },
    /** Texel shading on anything; and on everything, or nothing. */
    get texels() {
      return texelsOn().length > 0;
    },
    setTexels(on) {
      for (const name of Object.values(TEXELS)) pipeline.stable.set(name, on);
    },
    /** What the player chose, for game.state(). */
    settings: () => ({ id: pipeline.rendererId, dither: options.dither, fine: options.fine, texels: texelsOn() }),
    texelSizes: TEXEL_SIZES,
    /** Game pixels per texel, at the table (about 0.5 to 8). */
    get texelSize() {
      return texelSize;
    },
    set texelSize(size) {
      texelSize = size;
      game.events.emit('renderer', { id: pipeline.rendererId });
    },
    /** The grid each thing is on now: { sponge: 'sponge', left: 'left', lamp: 'screen', … }, and where they are. For checks. */
    state: () => ({
      on: { ...(parts?.on ?? {}) },
      grids: Object.fromEntries([...(parts?.grids ?? [])].map(([key, g]) => [key, { shift: g.shift.toArray(), shown: g.shown.toArray(), held: { ...g.held } }])),
    }),
  };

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

  /** `count`: how many things there is room for. */
  function make(count) {
    const all = count + 4; // the hands, and the silhouettes of the outline
    const array = (of) => ({ value: Array.from({ length: all }, of) });
    const tiles = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) });
    const handTiles = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType });
    const markTiles = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType });
    tiles.scissorTest = handTiles.scissorTest = markTiles.scissorTest = true;
    const uniforms = {
      tTiles: { value: tiles.texture },
      tTilesDepth: { value: tiles.depthTexture },
      tHandTiles: { value: handTiles.texture },
      tMarkTiles: { value: markTiles.texture },
      uObjects: { value: 0 },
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
      count,
      columns: Math.ceil(Math.sqrt(count)),
      tiles,
      handTiles,
      markTiles,
      uniforms,
      quad,
      screen,
      grids: new Map(),
      on: {},
      texel,
      materials,
      handDither,
      handDresses: null, // made when first worn
      dresses: new Map(), // a thing's object3D → its texel dress, made when first worn
      objectScenes: Array.from({ length: count }, () => view()),
      markScenes: HANDS.map(() => view()),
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
    // (After a failure in the middle of a frame some of it is still worn.)
    for (const dress of [...parts.dresses.values(), ...(parts.handDresses ?? [])]) dress.off();
    for (const { arm, classic } of parts.arms) arm.material = classic;
    parts.tiles.depthTexture.dispose();
    parts.tiles.dispose();
    parts.handTiles.dispose();
    parts.markTiles.dispose();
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
    const atlas = [tile[0] * parts.columns, tile[1] * Math.ceil(parts.count / parts.columns)];
    parts.tooLarge = Math.max(...atlas) > renderer.capabilities.maxTextureSize || atlas[0] * atlas[1] > ATLAS;
    parts.tiles.setSize(...(parts.tooLarge ? [1, 1] : atlas));
    parts.handTiles.setSize(tile[0] * 2, tile[1]);
    parts.markTiles.setSize(tile[0] * 2, tile[1]);
    // At once: a depth texture that is read before its target is drawn would keep the old size.
    renderer.initRenderTarget(parts.tiles);
    renderer.initRenderTarget(parts.handTiles);
    renderer.initRenderTarget(parts.markTiles);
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
    // What sits in another thing goes along with it, on its grid (ARCHITECTURE §8.2).
    const host = game.slots.hostOf(it);
    if (host && options[groupOf(host)]) return objectGrid(host);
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
    // (The hands know the lamp by a uniform, which both share.)
    const lamp = game.hands.left.material.uniforms.uLampAt?.value;
    const move = (sign) => {
      lamp?.addScaledVector(_step, sign);
      for (const { matrixWorld: { elements: e } } of nodes) {
        e[12] += sign * x;
        e[13] += sign * y;
        e[14] += sign * z;
      }
    };
    const at = lamp?.clone();
    move(1);
    return () => {
      move(-1);
      lamp?.copy(at);
    };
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

  function dressOf({ kind, object3D }) {
    if (!parts.dresses.has(object3D)) parts.dresses.set(object3D, (kind === 'gotchii' ? dressSoft : dressThing)(object3D, parts.materials));
    return parts.dresses.get(object3D);
  }

  /** The dresses of things that are gone: their scene was left, or they were taken out. */
  function undress() {
    if (!parts.dresses.size) return;
    const there = new Set(game.interactables.list().map((it) => it.object3D));
    for (const [object3D, dress] of parts.dresses) {
      if (there.has(object3D)) continue;
      dress.dispose();
      parts.dresses.delete(object3D);
    }
  }

  const tints = new Map();
  function tintOf(key) {
    if (!tints.has(key)) tints.set(key, new THREE.Color(TINTS[tints.size % TINTS.length]).convertLinearToSRGB());
    return tints.get(key);
  }

  const within = (node, root) => {
    while (node && node !== root) node = node.parent;
    return !!node;
  };

  function renderStable() {
    // The things are looked up in every frame: a scene or a package adds and removes them when it likes.
    const { own, others } = ownThings(game.interactables.list(), world, ROOM.at(-1));
    // With a close-up open the room is only its backdrop, and what stands in the close-up does not move over the screen.
    let objects = pipeline.backdrop ? [] : own.filter((it) => options[groupOf(it)]);
    if (!parts || objects.length > parts.count) {
      drop();
      parts = make(ROOM.find((n) => n >= objects.length));
      fit();
    }
    if (parts.tooLarge) objects = [];
    undress();
    const { uniforms: u } = parts;
    const placed = new Set();
    const lights = [];
    world.traverseVisible((node) => node.isLight && lights.push(node));
    u.uGridOn.value.fill(0);
    u.uObjects.value = objects.length;
    u.uTileSize.value.set(...parts.tile);
    u.uHandTileSize.value.set(...parts.tile);
    u.uFine.value = options.fine ? 1 : 0;
    u.uThingDither.value = options.dither ? 1 : 0;
    u.uGridShow.value = options.tint ? 0.45 : 0;
    parts.on = {};
    const { css } = parts.view;
    // (On the way to Gotchii they change once, half way.)
    const lens = game.near?.lens ?? { fov: camera.fov, away: TABLE };
    parts.texel.uTexel.value = (texelSize * 2 * Math.tan(THREE.MathUtils.degToRad(lens.fov) / 2) * lens.away * pipeline.pixel.size) / css[1];
    for (const name of ['uSceneDither', 'uSceneGrain']) parts.texel[name].value = options.dither ? (chunks.scene.uniforms[name]?.value ?? 0) : 0;
    pipeline._uniforms.uTime.value = pipeline.time.now;

    pipeline._drawMirrors(); // while everything is still in the world

    // The room and what has no grid of its own: as in the classic renderer.
    for (const it of objects) it.object3D.visible = false;
    try {
      pipeline._drawWorld();
    } finally {
      for (const it of objects) it.object3D.visible = true;
    }

    objects.forEach((it, i) => {
      const grid = gridOf(objectGrid(it), placed);
      const scene = parts.objectScenes[i];
      scene.children = [...lights, it.object3D];
      const dress = options[it.kind === 'gotchii' ? 'texelGotchii' : 'texelObjects'] ? dressOf(it) : null;
      dress?.wear();
      drawTile(scene, parts.tiles, i, [i % parts.columns, Math.floor(i / parts.columns)], grid, WORLD_LAYER, lights);
      dress?.off();
      parts.on[it.id] = grid.key;
    });

    // The rest is on the grid of the thing it is a part of (the dial of the radio), or on the screen's.
    for (const it of [...others, ...own]) parts.on[it.id] ??= parts.on[objects.find((thing) => within(it.object3D, thing.object3D))?.id] ?? 'screen';

    // The outline: the silhouette of each marked thing, on the grid the thing is on.
    const marked = pipeline.marked.slice(0, HANDS.length);
    pipeline._uniforms.uMarkStrength.value = marked.length ? CONFIG.outline.strength : 0;
    if (marked.length) {
      renderer.setClearColor(0x000000, 0);
      const back = pipeline.marks.dress(marked);
      try {
        marked.forEach((object, i) => {
          const it = objects.find((it) => within(object, it.object3D));
          const grid = gridOf(it ? objectGrid(it) : ['screen', null], placed);
          parts.markScenes[i].children = [object];
          drawTile(parts.markScenes[i], parts.markTiles, parts.count + 2 + i, [i, 0], grid, MARK_LAYER);
        });
      } finally {
        back();
      }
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
    /**
     * The stable renderer reads the look chunks, the hands' materials and the things as it finds them. When it cannot, the
     * game goes on in the classic one (the choice stays saved), and the console says why.
     */
    render() {
      if (pipeline.rendererId !== 'stable') return classic.render();
      const { mask } = camera.layers;
      const { onShaderError } = renderer.debug;
      let failed = null;
      renderer.debug.onShaderError = (gl, program, vertex, fragment) =>
        (failed ??= new Error(`a shader does not compile: ${[gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].join('\n').trim()}`));
      try {
        renderStable();
      } catch (err) {
        failed = err;
      } finally {
        renderer.debug.onShaderError = onShaderError;
        camera.layers.mask = mask;
      }
      if (!failed) return;
      console.error('[ttg] the stable renderer failed, back to the classic one', failed);
      drop();
      pipeline.rendererId = 'classic';
      pipeline.resize();
      classic.render();
      game.events.emit('renderer', { id: 'classic' });
    },
    /** 'classic' or 'stable', at once. Persists and emits 'renderer'. */
    setRenderer(id) {
      if (!RENDERERS.includes(id) || id === pipeline.rendererId) return;
      pipeline.rendererId = id;
      game.settings.set('renderer', id);
      pipeline.resize();
      game.events.emit('renderer', { id });
    },
  });
  return pipeline;
}
