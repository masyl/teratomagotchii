import './ui.css';
import { BACKGROUNDS, VIEWS, ZOOM_MAX, ZOOM_MIN } from '../config.js';
import { h, logRangeField, rangeField, section, toggleField } from './dom.js';
import { VIEW_LABELS, VIEW_NAMES, facingOf, markerLabel, poseLabel } from './labels.js';
import { HotspotOverlay } from './HotspotOverlay.js';
import { TileFrames } from './TileFrames.js';
import { DetailsOverlay } from './DetailsOverlay.js';
import { PoseEditor } from './PoseEditor.js';
import { BoneTool } from './BoneTool.js';
import { emotesSection } from './EmotesPanel.js';
import { watchControls } from './CursorControls.js';
import { watchTaps } from './CursorTap.js';
import { watchDrags } from './CursorDrag.js';
import { transitionField } from './TransitionField.js';
import { watchSelects } from './CursorSelect.js';
import { watchMainRagdoll, watchShake } from './CursorShake.js';
import { watchHandSwap } from './HandSwapKeys.js';
import { helpingHandSection } from './HelpingHandPanel.js';
import { talkSection } from './TalkPanel.js';
import { captureSection } from './CapturePanel.js';
import { mountControlPanel } from './ControlPanel.js';
import { poseSetsSection } from './PoseSetsPanel.js';
import { duetsSection } from './DuetsPanel.js';
import { textureField } from './TextureField.js';
import { forgetPanel } from './panelState.js';

/** The brand's canonical pointing hand (120 × 140 u grid), used as the panel mark. */
const MARK_PATH =
  'M44,98 L44,22 A8,8 0 0 1 60,22 L60,58 A7.5,7.5 0 0 1 75,58 L75,64 A7,7 0 0 1 89,64 L89,72 A6,6 0 0 1 101,72 L101,100 C101,120 90,131 72,131 L58,131 C45,131 38,125 32,117 L15,95 A7.5,7.5 0 0 1 27,86 Z';

/**
 * Mounts the control panel (#panel), the hotspot overlay and the small views' frames on the stage.
 * Everything goes through app.setPose / setSetting / setView / resetView. Keys: the pose sets'
 * (PoseSetsPanel), the emotes' (EmotesPanel), double-tap Ctrl (HandSwapKeys).
 */
export function mountUI(app) {
  const root = document.documentElement;
  const panel = document.getElementById('panel');

  const overlay = new HotspotOverlay(app);
  const tileFrames = new TileFrames(app);
  const details = new DetailsOverlay(app);

  const ui = buildPanel(app, overlay);
  panel.replaceChildren(ui.el);
  ui.editor.el.before(captureSection(app, ui.editor)); // camera capture: your own hand → a pose draft
  new BoneTool(app, ui.editor); // hover names and rotation rings on the bones
  watchControls(app); // the hand cursor points at web controls outside the stage
  watchTaps(app); // a click plays the Quick tap on the hand cursor
  watchDrags(app); // a drag pinches: the hand cursor in the pinch & drag pose
  watchSelects(app); // over a select box the hand cursor points left or right at it
  watchShake(app); // a quick shake of the mouse makes the hand cursor go limp for a moment
  watchHandSwap(app); // double-tap Ctrl: you become the other hand, the helping hand this one
  watchMainRagdoll(app); // a left-handed cursor hangs limp on its own rig while the main model does
  mountControlPanel(app, ui.editor); // Edit pose › Control: joints, shape (curl & spread), tips (fingertip IK), blend

  const showPanel = (on) => {
    panel.hidden = !on;
    root.classList.toggle('bb-ui-off', !on);
  };
  showPanel(app.settings.ui !== false);
  app.on('settings', ({ key, value }) => {
    if (key === 'ui') showPanel(value !== false);
  });
  return { overlay, tileFrames, details, ...ui };
}

/** Seconds the Reset button waits for its confirming second click. */
const RESET_ARMED = 4;

/**
 * The header's Reset: every setting and selection back to its default (app.resetSettings) and the
 * panel's sections and set tab with them (forgetPanel). Custom poses (Mine) are kept. The first
 * click arms it ("Reset all?", inked); a second within RESET_ARMED s resets.
 */
function resetButton(app) {
  let timer = 0;
  const label = h('span', {}, 'Reset');
  const disarm = () => {
    clearTimeout(timer);
    timer = 0;
    button.classList.remove('bb-btn--ink');
    label.textContent = 'Reset';
  };
  const button = h(
    'button',
    {
      type: 'button',
      class: 'bb-btn bb-reset',
      title: 'Reset every setting to its default (your saved poses are kept)',
      onclick: () => {
        if (!timer) {
          button.classList.add('bb-btn--ink');
          label.textContent = 'Reset all?';
          timer = setTimeout(disarm, RESET_ARMED * 1000);
          return;
        }
        disarm();
        forgetPanel();
        app.resetSettings();
      },
      onblur: () => timer && disarm(),
    },
    label,
  );
  return button;
}

const R2D = 180 / Math.PI;
let _offset = null;

/** Name of the VIEWS preset matching the camera direction (within half a degree), or null. */
function currentView(app) {
  const { camera, controls } = app;
  _offset ??= camera.position.clone();
  const d = _offset.subVectors(camera.position, controls.target);
  const length = d.length();
  if (!length) return null;
  const elevation = Math.asin(Math.min(1, Math.max(-1, d.y / length))) * R2D;
  const azimuth = Math.atan2(d.x, d.z) * R2D;
  for (const [name, view] of Object.entries(VIEWS)) {
    const dAz = Math.abs(((azimuth - view.azimuth + 540) % 360) - 180);
    if (Math.abs(elevation - view.elevation) < 0.5 && (dAz < 0.5 || Math.abs(view.elevation) > 88)) return name;
  }
  return null;
}

function buildPanel(app, overlay) {
  const { settings } = app;

  // ── header ──
  const header = h(
    'header',
    { class: 'bb-head' },
    h('span', {
      class: 'bb-mark',
      'aria-hidden': 'true',
      html: `<svg viewBox="8 12 100 124" width="34" height="42"><path d="${MARK_PATH}" fill="#FFFFFF" stroke="#16141C" stroke-width="7" stroke-linejoin="round"/><circle cx="52" cy="22" r="4" fill="#FF4F9A" stroke="#16141C" stroke-width="3"/></svg>`,
    }),
    h('div', {}, h('p', { class: 'bb-eyebrow' }, 'Hand rig · orthographic'), h('h1', { class: 'bb-title' }, 'bye bye hands')),
    resetButton(app),
  );

  // ── poses ──
  const poseSets = poseSetsSection(app); // set tabs, a paged grid, keys 1–9 ← → [ ]

  // ── readout ──
  const nameEl = h('p', { class: 'bb-pose-name', 'aria-live': 'polite' });
  const facingEl = h('dd', {});
  const hotspotEl = h('span', {});
  const pixelEl = h('dd', { class: 'bb-mono' });
  const readout = section(
    'Now showing',
    { className: 'bb-now' },
    nameEl,
    h(
      'dl',
      { class: 'bb-readout' },
      h('dt', {}, 'Facing'),
      facingEl,
      h('dt', {}, 'Hotspot'),
      h('dd', {}, h('span', { class: 'bb-dot', 'aria-hidden': 'true' }), hotspotEl),
      h('dt', {}, 'At'),
      pixelEl,
    ),
  );

  // ── view ──
  const viewButtons = Object.keys(VIEWS).map((name) =>
    h(
      'button',
      {
        type: 'button',
        class: 'bb-seg-btn',
        dataset: { view: name },
        'aria-pressed': 'false',
        'aria-label': VIEW_NAMES[name] ?? name,
        onclick: () => app.setView(name, { animate: true }),
      },
      VIEW_LABELS[name] ?? name,
    ),
  );
  const reset = h(
    'button',
    {
      type: 'button',
      class: 'bb-btn',
      onclick: () => app.resetView(),
    },
    'Reset',
  );
  const zoom = logRangeField({
    label: 'Zoom',
    min: ZOOM_MIN,
    max: ZOOM_MAX,
    value: settings.zoom,
    unit: '%',
    unitName: 'percent of the stage',
    oninput: (v) => app.setSetting('zoom', v),
  });
  const viewHint = h('p', { class: 'bb-hint bb-hint--below' }, 'drag to orbit · scroll to zoom');
  const view = section(
    'View',
    {},
    h('div', { class: 'bb-view-row' }, h('div', { class: 'bb-seg', role: 'group', 'aria-label': 'Camera view' }, viewButtons), reset),
    zoom.el,
    viewHint,
  );
  /** Press the preset the camera is actually looking from (none after a free orbit; zoom keeps it). */
  let viewShown;
  const syncView = () => {
    const name = currentView(app);
    if (name === viewShown) return;
    viewShown = name;
    for (const b of viewButtons) b.setAttribute('aria-pressed', String(b.dataset.view === name));
  };
  syncView();

  // ── look ──
  const stroke = rangeField({
    label: 'Stroke',
    min: 2,
    max: 10,
    step: 0.5,
    value: settings.strokeWidth,
    format: (v) => `${v} u`,
    oninput: (v) => app.setSetting('strokeWidth', v),
  });
  const cursorSize = rangeField({
    label: 'Cursor',
    min: 16,
    max: 128,
    step: 1,
    value: settings.cursorSize,
    format: (v) => `${v} px`,
    oninput: (v) => app.setSetting('cursorSize', v),
  });
  cursorSize.input.disabled = settings.handCursor === false;
  const shading = rangeField({
    label: 'Shading',
    min: 0,
    max: 1,
    step: 0.05,
    value: settings.shadow,
    format: (v) => v.toFixed(2),
    oninput: (v) => app.setSetting('shadow', v),
  });
  const swatches = Object.entries(BACKGROUNDS).map(([name, color]) =>
    h(
      'button',
      {
        type: 'button',
        class: 'bb-swatch',
        dataset: { bg: name },
        'aria-pressed': 'false',
        onclick: () => app.setSetting('background', name),
      },
      h('span', { class: 'bb-swatch-chip', style: `background:${color}`, 'aria-hidden': 'true' }),
      h('span', { class: 'bb-swatch-name' }, name),
    ),
  );
  const setSwatch = (name) => {
    for (const s of swatches) s.setAttribute('aria-pressed', String(s.dataset.bg === name));
  };
  setSwatch(settings.background);

  const toggleDefs = [
    ['outline', 'Outline'],
    ['castShadow', 'Drop shadow'],
    ['showBones', 'Bones'],
    ['showHotspot', 'Hotspot'],
    ['handCursor', 'Hand cursor'],
    ['tiles', 'Small views'],
    ['details', 'Details'],
    ['animate', 'Animated transitions', true],
  ];
  const toggles = Object.fromEntries(
    toggleDefs.map(([key, label, wide]) => [
      key,
      toggleField({ label, wide, checked: settings[key], onchange: (v) => app.setSetting(key, v) }),
    ]),
  );
  const look = section(
    'Look',
    {},
    stroke.el,
    shading.el,
    textureField(app, 'texture'), // your glove: Outline Icon, Felt Muppet or Hairy Muppet
    h(
      'div',
      { class: 'bb-field bb-field--stack' },
      h('span', { class: 'bb-field-label', id: 'bb-bg-label' }, 'Background'),
      h('div', { class: 'bb-swatches', role: 'group', 'aria-labelledby': 'bb-bg-label' }, swatches),
    ),
    h('div', { class: 'bb-toggles' }, Object.values(toggles).map((t) => t.el)),
    transitionField(app),
    cursorSize.el,
  );

  // ── editor ──
  const editor = new PoseEditor(app);

  const el = h('div', { class: 'bb-panel' }, header, poseSets.el, emotesSection(app), duetsSection(app), helpingHandSection(app), talkSection(app), readout, view, look, editor.el);

  // ── live state ──
  const showPose = (pose) => {
    nameEl.textContent = poseLabel(pose);
    hotspotEl.textContent = markerLabel(app.poseController.hotspot ?? pose.hotspot);
  };
  app.on('pose', showPose);
  showPose(app.getPose(settings.pose));

  let lastFacing = '';
  let lastPixel = '';
  overlay.onMove(({ x, y }) => {
    const facing = facingOf(app.rig.object, app.camera);
    if (facing !== lastFacing) facingEl.textContent = lastFacing = facing;
    const pixel = `${Math.round(x)}, ${Math.round(y)} px`;
    if (pixel !== lastPixel) pixelEl.textContent = lastPixel = pixel;
    syncView();
  });

  app.on('settings', ({ key, value }) => {
    if (key === 'zoom') zoom.set(value);
    else if (key === 'strokeWidth') stroke.set(value);
    else if (key === 'shadow') shading.set(value);
    else if (key === 'cursorSize') cursorSize.set(value);
    else if (key === 'background') setSwatch(value);
    else if (toggles[key]) toggles[key].set(value);
    if (key === 'handCursor') cursorSize.input.disabled = value === false;
  });

  return { el, editor, poseSets };
}
