import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DEFAULT_SETTINGS, GRID_HEIGHT, INK_LAYER, OUTLINE_LAYER, VIEWS, ZOOM_MAX, ZOOM_MIN, settingsFromURL, viewName } from './config.js';
import { HandRig } from './rig/HandRig.js';
import { CapsuleRig } from './rig/CapsuleRig.js';
import { POSES, getPose, isRuntimePose } from './poses/index.js';
import { PoseLibrary } from './poses/sets.js';
import { Stage } from './render/Stage.js';
import { createHandMaterial, updateHandMaterial } from './render/materials.js';
import { furSettling, setHandTexture, textureName } from './render/gloveTexture.js';
import { ToonOutlineRenderer } from './render/ToonOutlineRenderer.js';
import { HandCursor } from './render/HandCursor.js';
import { stepSprites } from './render/HandSprite.js';
import { ViewTiles } from './render/ViewTiles.js';
import { BoneDisplay } from './render/BoneDisplay.js';
import { PoseController } from './anim/PoseController.js';
import { MotionLayers } from './anim/MotionLayers.js';
import { HelpingHand } from './anim/HelpingHand.js';
import { DuetPlayer } from './anim/DuetPlayer.js';
import { bindHands, handOf, storedHand } from './anim/HandSwap.js';
import { TwoHands, storedTwoHanded } from './anim/TwoHands.js';
import { storedGooglyEyes } from './anim/GooglyEyes.js';
import { mountUI } from './ui/mountUI.js';
import { RESET_KEYS, SettingsStore } from './settingsStore.js';

const CAMERA_DISTANCE = 1000;
const D2R = Math.PI / 180;
/**
 * The automatic zoom (settings.zoom 'auto'): the framing from before there was a zoom control,
 * AUTO_VIEW_HEIGHT u of the stage's height, or more on a narrow stage so AUTO_VIEW_WIDTH u fit across.
 */
const AUTO_VIEW_HEIGHT = 180;
const AUTO_VIEW_WIDTH = 150;
/** Wheel and pinch zoom ease toward their goal with this time constant (s). */
const ZOOM_EASE = 0.07;
/** Zoom per wheel delta pixel: a mouse notch (~100 px) is ~18 %; trackpad pinches (ctrl + wheel) are finer. */
const WHEEL_GAIN = 0.0017;
const PINCH_GAIN = 0.01;
/** Seconds the main camera takes to swing to another preset (it snaps without animation). */
const VIEW_MOVE = 0.3;

const urlSettings = settingsFromURL(location.search);
/** The settings and selections this viewer left (src/settingsStore.js): under the URL's, over the defaults. */
const store = new SettingsStore();
const settings = { ...DEFAULT_SETTINGS, ...store.values, ...urlSettings };
/** Your hand: the URL's (hand=), else the one this viewer chose last, else the right. */
if (!('dominant' in urlSettings)) settings.dominant = storedHand() ?? DEFAULT_SETTINGS.dominant;
/** Two-handed mode: the URL's (hands=2 | hands=1), else as this viewer left it, else off. */
if (!('twoHanded' in urlSettings)) settings.twoHanded = storedTwoHanded() ?? DEFAULT_SETTINGS.twoHanded;
/** Googly eyes while the helper talks: the URL's (eyes=0 | eyes=1), else as this viewer left them, else on. */
if (!('googlyEyes' in urlSettings)) settings.googlyEyes = storedGooglyEyes() ?? DEFAULT_SETTINGS.googlyEyes;
const container = document.getElementById('stage');

/**
 * OS "reduce motion": pose changes and zoom easing snap. `animate` follows the preference,
 * live, until the URL (anim=) or the panel sets it.
 */
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let animateFollowsOS = !('animate' in urlSettings) && !('animate' in store.values);
if (animateFollowsOS) settings.animate = !reducedMotion.matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, CAMERA_DISTANCE * 4);
camera.layers.enable(OUTLINE_LAYER);
camera.layers.enable(INK_LAYER);

const stage = new Stage(scene, settings);
const material = createHandMaterial(settings);
const rig = settings.rig === 'capsule' ? new CapsuleRig({ material }) : new HandRig({ material });
scene.add(rig.object);

const outline = new ToonOutlineRenderer(renderer, scene, camera, settings);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
// Zoom is settings.zoom (wheel and pinch handled below), so it has a unit and survives a resize.
controls.enableZoom = false;

const poseController = new PoseController(rig, { settings });
/** Emotes and the ragdoll, drawn over the pose; see src/anim/MotionLayers.js. */
const motion = new MotionLayers(rig, poseController, { settings, camera, getPose, element: container });
motion.emotes.onEvent = (detail) => emit('emote', detail);
/**
 * The hand cursor over the whole page — your hand (settings.dominant) — mirrors the main model, or
 * shows its own rig in a pose of its own.
 */
const handCursor = new HandCursor({ scene, rig, poseController, camera, settings, material, getPose, motion, handedness: handOf(settings.dominant) });
/** The four small views of the other presets, drawn into the main canvas after the main view. */
const tiles = new ViewTiles(renderer, scene, settings, { rig, camera });
tiles.reset(settings.view);
/** The main view as app.views lists it (its rect: the whole canvas). */
const mainView = {
  get name() {
    return settings.view;
  },
  camera,
  rect: { x: 0, y: 0, width: 1, height: 1 },
  outline,
};
/** Drawn last over the main view only, with the main camera, depth cleared (bones, gizmos). */
const overlayScene = new THREE.Scene();
/** The bones over the main view (settings.showBones), in overlayScene while shown. */
const boneDisplay = new BoneDisplay(rig, renderer);
/** fn(dt) → true when it changed something; run each frame after the pose, before drawing. */
const updaters = new Set();
// A muppet glove's strands settle after the hand moves (src/render/gloveTexture.js): redraw meanwhile.
updaters.add(() => furSettling(rig));
/** The poses as sets, with runtime additions; each change is the 'poses' event. */
const library = new PoseLibrary({ onChange: (detail) => emit('poses', detail) });

let dirty = true;
let frameCount = 0;
/** True once the first frame is scheduled (resize() then draws synchronously). */
let running = false;
/** devicePixelRatio the canvas was last sized for: browser zoom or another screen changes it. */
let sizedForDpr = window.devicePixelRatio;
const listeners = new Map();
const settleWaiters = [];
const reportedErrors = new Set();
const _target = new THREE.Vector3();
const _offset = new THREE.Vector3();
/** The main camera's swing between presets: { from: [az, el], to: [az, el], t } (degrees), or null. */
let viewMove = null;
/** Stage size in CSS px, as of the last resize. */
let stageWidth = 1;
let stageHeight = 1;
/**
 * True while the zoom is automatic ('auto', the default): settings.zoom then follows the stage's
 * shape. A % from the URL, the wheel, a pinch or the panel makes it explicit; resetView() undoes that.
 */
let zoomAuto = !Number.isFinite(settings.zoom);
const clampZoom = (zoom) => (Number.isFinite(zoom) ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)) : autoZoom());
if (zoomAuto) settings.zoom = autoZoom();
/** Where the wheel and pinch are taking the zoom; settings.zoom eases toward it. */
let zoomGoal = clampZoom(settings.zoom);

/**
 * Report an error caught in the frame loop or a listener, once per distinct error: a throw on
 * every frame must not flood the console, nor stop the loop.
 */
function reportOnce(error) {
  const key = String(error?.stack ?? error);
  if (reportedErrors.has(key)) return;
  reportedErrors.add(key);
  if (typeof window.reportError === 'function') window.reportError(error);
  else console.error(error);
}

function emit(event, detail) {
  // A copy, so listeners can come and go meanwhile; one failing listener does not stop the rest.
  for (const fn of [...(listeners.get(event) ?? [])]) {
    try {
      fn(detail);
    } catch (error) {
      reportOnce(error);
    }
  }
}

function requestRender() {
  dirty = true;
}

/**
 * Draw the frame now. While the WebGL context is lost nothing is drawn or counted, and the frame
 * stays dirty, so the first frame after the restore redraws (and whenSettled waits for it).
 */
function renderNow() {
  if (renderer.getContext().isContextLost()) return;
  dirty = false;
  outline.render();
  renderOverlay();
  if (settings.tiles !== false) tiles.render();
  try {
    handCursor.render(); // a failing cursor must not stop the main frame from counting
  } catch (error) {
    reportOnce(error);
  }
  frameCount++;
  emit('frame', { frameCount });
}

/** Drop the orbit coast left from a drag, so a preset view lands exactly and stays there. */
function stopOrbitMomentum() {
  _target.copy(controls.target);
  const damping = controls.enableDamping;
  controls.enableDamping = false;
  controls.update(); // applies what is left of the coast in one step and clears it
  controls.enableDamping = damping;
  controls.target.copy(_target);
}

/** app.overlayScene over the main view: after its ink, depth cleared, with the main camera. */
function renderOverlay() {
  if (!overlayScene.children.length) return;
  const autoClear = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(null);
  renderer.clearDepth();
  renderer.render(overlayScene, camera);
  renderer.autoClear = autoClear;
}

/** Each updater, one failing alone. True if any changed something. */
function runUpdaters(dt) {
  let changed = false;
  for (const fn of [...updaters]) {
    try {
      if (fn(dt)) changed = true;
    } catch (error) {
      reportOnce(error);
    }
  }
  return changed;
}

/** Main camera at azimuth/elevation (degrees) around the orbit target. */
function placeCamera(azimuth, elevation) {
  const az = azimuth * D2R;
  const el = elevation * D2R;
  camera.position.set(
    controls.target.x + CAMERA_DISTANCE * Math.cos(el) * Math.sin(az),
    controls.target.y + CAMERA_DISTANCE * Math.sin(el),
    controls.target.z + CAMERA_DISTANCE * Math.cos(el) * Math.cos(az),
  );
  camera.up.set(0, 1, 0);
  camera.lookAt(controls.target);
  controls.update();
}

/**
 * Show preset `name` in the main view; the small view that showed it takes the main view's previous
 * preset. With `animate` (and settings.animate) the camera swings there, else it snaps. With
 * `resetTiles` the small views go back to their default order instead (repeatable screenshots).
 */
function setView(name = 'front', { animate = false, resetTiles = false } = {}) {
  name = viewName(name);
  if (resetTiles) tiles.reset(name);
  else tiles.swapIn(name, settings.view);
  stopOrbitMomentum();
  settings.view = name;
  const { azimuth, elevation } = VIEWS[name];
  if (animate && settings.animate !== false) {
    const d = _offset.subVectors(camera.position, controls.target);
    const from = [Math.atan2(d.x, d.z) / D2R, Math.asin(Math.min(1, Math.max(-1, d.y / (d.length() || 1)))) / D2R];
    // The short way round; straight across (left ↔ right) swings through the front.
    let turn = ((((azimuth - from[0]) % 360) + 540) % 360) - 180;
    if (Math.abs(turn) > 179.9) turn = azimuth - from[0];
    viewMove = { from, to: [from[0] + turn, elevation], t: 0 };
  } else {
    viewMove = null;
    placeCamera(azimuth, elevation);
  }
  emit('view', { name });
  requestRender();
}

/** Advance the camera swing (ease-out: it answers the click at once). True while it moves. */
function stepView(dt) {
  if (!viewMove) return false;
  const { from, to } = viewMove;
  const t = (viewMove.t = Math.min(1, viewMove.t + dt / VIEW_MOVE));
  const e = 1 - (1 - t) ** 3;
  placeCamera(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e);
  if (t >= 1) viewMove = null;
  return true;
}

/**
 * Keep the small views clear of the main hand (ViewTiles.update, measuring it when the frame is
 * dirty); when their rects change, 'tiles' tells their frames. True if they changed.
 */
function stepTiles(dt) {
  if (settings.tiles === false || !tiles.update(dt, dirty)) return false;
  emit('tiles', { views: app.views.slice(1) });
  return true;
}

/**
 * False until the first pose is shown: what the URL and the defaults set at startup is not the
 * viewer's choice, so it is not remembered; true from then on (false again during a Reset).
 */
let remembering = false;

/** Remember the viewer's value of `key` for their next visit (src/settingsStore.js). */
function remember(key) {
  if (!remembering) return;
  if (key === 'zoom') store.set('zoom', zoomAuto ? 'auto' : zoomGoal); // where the wheel is taking it
  else if (key === 'animate' && animateFollowsOS) store.delete('animate');
  else store.set(key, settings[key]);
}

function changeSetting(key, value) {
  settings[key] = value;
  applySetting(key);
  emit('settings', { key, value: settings[key] });
  requestRender();
}

/**
 * Main camera frustum from settings.zoom: the 140 u grid spans zoom % of the stage's smaller side,
 * centred on the orbit target. The stroke (in u) scales with it like an SVG stroke.
 */
function frameCamera() {
  const perPixel = GRID_HEIGHT / ((clampZoom(settings.zoom) / 100) * Math.min(stageWidth, stageHeight));
  camera.top = (stageHeight * perPixel) / 2;
  camera.bottom = -camera.top;
  camera.right = (stageWidth * perPixel) / 2;
  camera.left = -camera.right;
  camera.updateProjectionMatrix();
}

/**
 * The automatic zoom's %: AUTO_VIEW_HEIGHT u of the stage's height, or AUTO_VIEW_WIDTH u across a
 * narrow stage (exactly 140 / 180 on a landscape one).
 */
function autoZoom() {
  const viewHeight = Math.max(AUTO_VIEW_HEIGHT, (AUTO_VIEW_WIDTH * stageHeight) / stageWidth);
  return ((GRID_HEIGHT * stageHeight) / (viewHeight * Math.min(stageWidth, stageHeight))) * 100;
}

/** Zoom toward zoomGoal (exponential ease in log space; snaps without animation). True if it moved. */
function stepZoom(dt) {
  if (settings.zoom === zoomGoal) return false;
  const left = Math.log(settings.zoom / zoomGoal) * (settings.animate === false ? 0 : Math.exp(-dt / ZOOM_EASE));
  changeSetting('zoom', Math.abs(left) < 1.5e-3 ? zoomGoal : zoomGoal * Math.exp(left));
  return true;
}

function zoomBy(factor) {
  zoomAuto = false;
  zoomGoal = clampZoom(zoomGoal * factor);
  remember('zoom');
  requestRender();
}

/** Wheel anywhere on the stage zooms the main view about its centre; two-finger touch pinches it. */
function wireZoomInput() {
  container.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stageHeight : 1;
      zoomBy(Math.exp(-event.deltaY * unit * (event.ctrlKey ? PINCH_GAIN : WHEEL_GAIN)));
    },
    { passive: false },
  );
  // Touch: OrbitControls pans with two fingers (its own dolly is off); the spread zooms here.
  const touches = new Map();
  let spread = 0;
  const measure = () => {
    const [a, b] = touches.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 2) spread = measure();
  });
  canvas.addEventListener('pointermove', (event) => {
    const touch = touches.get(event.pointerId);
    if (!touch) return;
    touch.x = event.clientX;
    touch.y = event.clientY;
    if (touches.size !== 2) return;
    const next = measure();
    if (spread > 0 && next > 0) {
      zoomAuto = false;
      zoomGoal = clampZoom(zoomGoal * (next / spread));
      changeSetting('zoom', zoomGoal); // follows the fingers, no easing
      remember('zoom');
    }
    spread = next;
  });
  const lift = (event) => {
    touches.delete(event.pointerId);
    spread = touches.size === 2 ? measure() : 0;
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
}

function applySetting(key) {
  if (key === 'zoom') {
    settings.zoom = clampZoom(settings.zoom);
    frameCamera();
  }
  if (key === 'dominant') settings.dominant = handOf(settings.dominant);
  if (key === 'twoHanded') settings.twoHanded = settings.twoHanded === true;
  if (key === 'shadow' || key === 'castShadow') updateHandMaterial(material, settings);
  // 'icon' | 'felt' | 'hairy' (older 'none' and 'fur', from a URL or a remembered value, mapped).
  if (key === 'texture' || key === 'helperTexture') settings[key] = textureName(settings[key]);
  if (key === 'texture') setHandTexture(material, settings.texture); // the main model and the cursor
  if (key === 'background' || key === 'castShadow') stage.update(settings);
  if (key === 'showBones') {
    if (settings.showBones) overlayScene.add(boneDisplay.object);
    else boneDisplay.object.removeFromParent();
  }
}

function resize() {
  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  stageWidth = width;
  stageHeight = height;
  // The automatic zoom follows the stage's shape (the panel shows the % in effect).
  if (zoomAuto && settings.zoom !== autoZoom()) changeSetting('zoom', (zoomGoal = autoZoom()));
  frameCamera();
  sizedForDpr = window.devicePixelRatio;
  const pixelRatio = Math.min(sizedForDpr, 2);
  if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  outline.setSize(width, height, renderer.getPixelRatio());
  Object.assign(mainView.rect, { width, height });
  tiles.layout(width, height);
  emit('resize', { width, height });
  requestRender();
  // Resizing cleared the canvas, and ResizeObserver callbacks run after this frame's rAF: draw
  // now, or the frame is painted empty and the hand blinks out while the window is dragged.
  if (running) {
    try {
      renderNow();
    } catch (error) {
      reportOnce(error);
    }
  }
}

/**
 * The app object is the one surface the UI (and the screenshot script, via window.__app) uses.
 * Events: 'pose' (pose def), 'settings' ({ key, value }), 'frame' (after each render), 'resize',
 * 'view' ({ name }: the main view's preset changed, and the small views with it),
 * 'emote' ({ id, phase: 'start' | 'event' | 'end', type, result }),
 * 'poses' ({ sets, added, removed }: a pose was added or removed at runtime),
 * 'reset' (resetSettings() put every setting back to its default).
 */
const app = {
  THREE,
  renderer,
  scene,
  camera,
  controls,
  container,
  stage,
  rig,
  material,
  outline,
  handCursor,
  poseController,
  motion,
  emoteController: motion.emotes,
  emotes: motion.emotes.list,
  poses: POSES,
  settings,
  getPose,
  /** True while the zoom is automatic (the default); setSetting('zoom', 'auto') returns to it. */
  get zoomAuto() {
    return zoomAuto;
  },
  get frameCount() {
    return frameCount;
  },
  /** [main, ...small views]: { name, camera, rect } (rect in CSS px from the canvas's top-left). */
  get views() {
    return settings.tiles === false || !tiles.shown ? [mainView] : [mainView, ...tiles.views];
  },
  overlayScene,
  boneDisplay,
  /** Run fn(dt) every frame after the pose update; return true from it to redraw. Returns a remover. */
  addUpdater(fn) {
    updaters.add(fn);
    return () => updaters.delete(fn);
  },

  /** The pose sets ([{ id, label, description, poses }], src/poses/sets.js): the panel's tabs. */
  get poseSets() {
    return library.sets;
  },

  /** Add a pose at runtime to set `set` (default: its pack, else 'mine'); returns it as added. */
  addPose(pose, options) {
    const added = library.add(pose, options);
    if (settings.pose === added.id) app.setPose(added.id); // replaced while shown
    return added;
  },

  /** Remove a runtime pose (shown: its neighbour in its set, else the default, takes its place). */
  removePose(id) {
    if (!isRuntimePose(id)) return false;
    if (settings.pose === id) app.setPose(library.neighbour(id)?.id ?? DEFAULT_SETTINGS.pose);
    return library.remove(id);
  },

  setPose(id, options = {}) {
    const pose = typeof id === 'string' ? getPose(id) : id;
    settings.pose = pose.id;
    remember('pose');
    poseController.setPose(pose, { animate: settings.animate, ...options });
    emit('pose', pose);
    requestRender();
    return app.whenSettled();
  },

  /** Play an emote over the current pose; resolves 'completed' or 'interrupted'. */
  playEmote(id, options) {
    if (settings.ragdoll) changeSetting('ragdoll', false); // an emote needs a firm hand: limp blends out
    requestRender();
    return motion.emotes.play(id, options);
  },

  stopEmote() {
    motion.emotes.stop();
    requestRender();
  },

  setSetting(key, value) {
    if (key === 'animate') animateFollowsOS = false; // an explicit choice wins over the OS
    if (key === 'zoom') {
      // 'auto' (or anything else that is not a %) is the automatic zoom; a % is explicit.
      zoomAuto = !Number.isFinite(Number(value));
      zoomGoal = value = zoomAuto ? autoZoom() : clampZoom(Number(value));
    }
    changeSetting(key, value);
    remember(key);
  },

  setView(name, options) {
    setView(name, options);
    remember('view');
  },

  /**
   * Every setting back to its default, as on a first visit without a URL: the pose, the view and
   * zoom, the look, both hands, the helping hand, the talk; `animate` follows the OS again. What
   * was remembered is forgotten (the hand, two-handed mode and the googly eyes remember their
   * defaults). Custom poses (Mine) are kept.
   */
  resetSettings() {
    remembering = false;
    store.clear();
    for (const key of RESET_KEYS) {
      if (key === 'pose' || key === 'view' || key === 'zoom' || key === 'animate') continue;
      if (settings[key] !== DEFAULT_SETTINGS[key]) app.setSetting(key, DEFAULT_SETTINGS[key]);
    }
    animateFollowsOS = true;
    if (settings.animate !== !reducedMotion.matches) changeSetting('animate', !reducedMotion.matches);
    app.resetView();
    const settled = app.setPose(DEFAULT_SETTINGS.pose);
    remembering = true;
    emit('reset', {});
    return settled;
  },

  resetView() {
    controls.target.set(0, 0, 0);
    camera.zoom = 1;
    app.setSetting('zoom', DEFAULT_SETTINGS.zoom);
    tiles.reset('front');
    setView('front');
    remember('view');
  },

  requestRender,

  on(event, fn) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(fn);
    return () => listeners.get(event).delete(fn);
  },

  /**
   * Resolves once the pose has finished transitioning and a frame showing it has been drawn (or
   * once a frame throws, so callers never hang; the error is reported).
   */
  whenSettled() {
    requestRender();
    return new Promise((resolve) => settleWaiters.push({ resolve, after: frameCount }));
  },
};
window.__app = app;

/** After a frame that threw, every waiter is released: a broken frame must not hang callers. */
function flushSettleWaiters(failed = false) {
  const tilesGrowing = settings.tiles !== false && !tiles.settled;
  if (!failed && (!poseController.isSettled || viewMove || settings.zoom !== zoomGoal || tilesGrowing)) return;
  for (let i = settleWaiters.length - 1; i >= 0; i--) {
    if (failed || frameCount > settleWaiters[i].after) settleWaiters.splice(i, 1)[0].resolve();
  }
}

let last = performance.now();
function frame(now) {
  // Scheduled first: whatever throws below, the loop keeps running.
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  let failed = false;
  try {
    // A DPR change with an unchanged CSS size never reaches the ResizeObserver (and headless
    // emulation fires no matchMedia 'change' either): compare every frame, it is one read.
    if (window.devicePixelRatio !== sizedForDpr) resize();
    if (controls.update()) dirty = true;
    if (stepView(dt)) dirty = true;
    if (stepZoom(dt)) dirty = true;
    if (poseController.update(dt)) dirty = true;
    if (motion.update(dt)) dirty = true;
    if (runUpdaters(dt)) dirty = true;
    if (stepTiles(dt)) dirty = true;
    if (dirty) renderNow();
    stepSprites(dt, reportOnce); // hand sprites (the cursor's own rig…): advance, draw if changed
  } catch (error) {
    failed = true;
    reportOnce(error);
  }
  flushSettleWaiters(failed);
}

// Context loss (GPU reset, sleep/wake, too many WebGL pages): three.js rebuilds its own state on
// restore, but nothing else would mark the frame dirty. Rebuild the outline targets and redraw.
renderer.domElement.addEventListener('webglcontextrestored', () => {
  outline.restoreContext();
  tiles.restoreContext();
  stage.restoreContext();
  renderer.shadowMap.needsUpdate = true;
  resize();
});

reducedMotion.addEventListener('change', () => {
  if (animateFollowsOS) changeSetting('animate', !reducedMotion.matches);
});

// Grabbing the view to orbit stops a preset swing where it is.
controls.addEventListener('start', () => {
  viewMove = null;
});

new ResizeObserver(resize).observe(container);
resize();
wireZoomInput();
for (const key of Object.keys(settings)) applySetting(key);
setView(settings.view);
app.helpingHand = HelpingHand.create(app, reportOnce); // the AI avatar beside the hand cursor: your other hand
/** Its glove wears the costume's texture, or yours while it is your other hand (two-handed mode). */
if (app.helpingHand) app.helpingHand.textureOf = (s) => (app.helpingHand.role === 'ai' ? s.helperTexture : s.texture);
/** Two-hand emotes with the helping hand (src/anim/DuetPlayer.js, src/duets): playDuet(id), event 'duet'. */
app.duets = DuetPlayer.create(app, reportOnce);
if (app.duets) app.duets.onEvent = (detail) => emit('duet', detail);
app.playDuet = (id, options) => app.duets?.play(id, options) ?? Promise.reject(new Error('Duets are unavailable'));
app.stopDuet = () => app.duets?.stop();
/** settings.dominant drives both hands (src/anim/HandSwap.js); app.swapHands(): you become the other hand. */
bindHands(app);
/** Two-handed mode (src/anim/TwoHands.js): both hands yours, the crosshair between them. */
app.twoHands = TwoHands.create(app, reportOnce);
mountUI(app);
app.setPose(settings.pose, { animate: false }).then(() => {
  remembering = true;
  window.__ready = true;
});
tiles.layout(stageWidth, stageHeight); // fitted to the first pose at once (it is not animated)
running = true;
requestAnimationFrame(frame);
