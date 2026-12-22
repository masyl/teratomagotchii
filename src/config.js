/** Brand palette from the "Bye Bye Hands" identity canvas. */
export const PALETTE = {
  glove: '#FFFFFF',
  ink: '#16141C',
  cobalt: '#3D5AFE',
  tangerine: '#FF7A1A',
  polish: '#FF4F9A',
  desk: '#E9ECF2',
};

export const BACKGROUNDS = {
  desk: PALETTE.desk,
  white: '#FFFFFF',
  cobalt: PALETTE.cobalt,
};

/** Objects drawn into the outline G-buffer are enabled on this layer (and on layer 0). */
export const OUTLINE_LAYER = 1;

/**
 * Ink overlays (emote arcs, marks): drawn in the colour pass of every view and of the hand cursor,
 * never outlined. Their materials must not be ShaderMaterials with `lights: true` (the hand cursor
 * draws them with a second WebGL renderer).
 */
export const INK_LAYER = 3;

/** Height of the icon grid in u (the hands are drawn on 120 × 140 u). */
export const GRID_HEIGHT = 140;

/** Main view zoom range: the grid's height as a % of the stage's smaller side. */
export const ZOOM_MIN = 10;
export const ZOOM_MAX = 400;

/**
 * Camera presets: azimuth around +Y from +Z toward +X, elevation above the horizon, in degrees.
 * In this order on the panel; the main view shows one, the four small views the others.
 */
export const VIEWS = {
  front: { azimuth: 0, elevation: 0 },
  left: { azimuth: -90, elevation: 0 },
  right: { azimuth: 90, elevation: 0 },
  top: { azimuth: 0, elevation: 89 },
  'three-quarter': { azimuth: 35, elevation: 18 },
};

/** Older view names still accepted (URLs, scripts): 'side' is the right view. */
export const VIEW_ALIASES = { side: 'right' };

/** The VIEWS key for `name` (an alias resolved); unknown names give 'front'. */
export function viewName(name) {
  const key = VIEW_ALIASES[name] ?? name;
  return Object.hasOwn(VIEWS, key) ? key : 'front';
}

export const DEFAULT_SETTINGS = {
  pose: 'pointer',
  view: 'front',
  /** The four small views of the other presets, top-left of the stage. */
  tiles: true,
  /**
   * Main view zoom: the 140 u grid's height as a % of the stage's smaller side, or 'auto': the
   * framing from before there was a zoom control (180 u of the stage's height, more on a narrow
   * stage so that 150 u fit across), on any stage shape. The live setting always holds the % in
   * effect: 77.8 on a landscape stage while automatic.
   */
  zoom: 'auto',
  /** Stroke width in u, like the SVG grid (6 u on a 120 × 140 u hand). */
  strokeWidth: 6,
  outline: true,
  /** 0–1: strength of the faint shading on the white glove. */
  shadow: 0.35,
  /** Faint drop shadow on the stage. */
  castShadow: true,
  showHotspot: true,
  showBones: false,
  /** Pose name, stroke, tags and description over the main view's top-right corner. */
  details: true,
  background: 'desk',
  animate: true,
  /** The hand goes limp and flaps with the mouse (Esc toggles). */
  ragdoll: false,
  /** Pose transition length in seconds. */
  transition: 0.5,
  /** Over the stage, a small copy of the hand replaces the system cursor, its hotspot on the pointer. */
  handCursor: true,
  /** Hand cursor size: the 140 u grid's height in CSS px (≈ twice a typical 24 px pointer). */
  cursorSize: 48,
  ui: true,
  /** 'skinned' (the real rig) or 'capsule' (rigid fallback, handy for debugging). */
  rig: 'skinned',

  /**
   * Your hand: the hand cursor is this hand ('right' | 'left') and the helping hand the other one.
   * Double-tap Ctrl (or the Helping hand section) swaps them; remembered per viewer (src/anim/HandSwap.js).
   */
  dominant: 'right',
  /**
   * Two-handed mode: both hands are yours (the helping hand steps aside), one on each side of the
   * real cursor point, a crosshair between them. URL hands=2; H or the Helping hand section switch
   * it; remembered per viewer (src/anim/TwoHands.js).
   */
  twoHanded: false,
  /** Two-handed mode: the gap between your two hands, the crosshair in its middle (CSS px). */
  handSpacing: 28,

  // ── Helping hand (src/anim/HelpingHand.js): an AI avatar, your other hand, that follows the hand cursor ──
  helper: true,
  /** Gap between the hand cursor and the helping hand (CSS px). */
  helperDistance: 24,
  /** Follow speed: 1 settles in about 0.8 s; higher follows tighter. */
  helperSpeed: 1,
  /** Costume colour: a HELPER_COLORS id (the outline stays ink). */
  helperColor: 'meeseek-blue',
  /** Talk mode: reading speed in words per minute (80–320; src/anim/wordTimeline.js). */
  talkWpm: 160,
  /** Googly eyes on the helping hand's beak while it talks (src/anim/GooglyEyes.js); remembered per viewer. */
  googlyEyes: true,
  /** Where they sit: an EYE_PLACES id ('knuckles' | 'perched' | 'bill' | 'back'). */
  googlyPlace: 'knuckles',
  /** Fine-tuning, in u of the hand at rest: along it (+ toward the fingertips) and across it (+ toward the pinky). */
  googlyAlong: 0,
  googlyAcross: 0,
  /** Their size (× the 10 u eye) and the distance between their centres (u). */
  googlySize: 1,
  googlySpacing: 19,
  /** The pupils: 'wobbly' (loose, they roll and jiggle), 'fixed' (still, looking at you) or 'follow' (they look at the cursor). */
  googlyPupils: 'wobbly',

  /** Edit pose's control method (src/ui/ControlPanel.js): 'joints' | 'shape' | 'tips' | 'blend'. */
  controlMethod: 'joints',

  // ── Glove material (src/render/gloveTexture.js): 'icon' (Outline Icon) | 'felt' (Felt Muppet) | 'hairy' (Hairy Muppet) ──
  /** Your hand's glove: the main model and the hand cursor (both hands in two-handed mode). */
  texture: 'icon',
  /** The helping hand's costume. */
  helperTexture: 'icon',
};

const BOOL = (v) => v !== '0' && v !== 'false' && v !== 'off';
/** 'left' | 'right', or null (ignored) for anything else. */
const HAND = (v) => (v === 'left' || v === 'right' ? v : null);
/** hands=2: two-handed mode; hands=1: one hand (the helping hand beside it); null otherwise. */
const HANDS = (v) => (v === '2' ? true : v === '1' ? false : null);

/** URL query → settings overrides, e.g. ?pose=peace&ui=0&anim=0&view=side&stroke=5. */
export function settingsFromURL(search) {
  const q = new URLSearchParams(search);
  const out = {};
  const map = {
    pose: ['pose', String],
    view: ['view', String],
    tiles: ['tiles', BOOL],
    zoom: ['zoom', Number],
    ui: ['ui', BOOL],
    anim: ['animate', BOOL],
    hotspot: ['showHotspot', BOOL],
    bones: ['showBones', BOOL],
    details: ['details', BOOL],
    bg: ['background', String],
    stroke: ['strokeWidth', Number],
    outline: ['outline', BOOL],
    shadow: ['shadow', Number],
    castShadow: ['castShadow', BOOL],
    rig: ['rig', String],
    handCursor: ['handCursor', BOOL],
    cursorSize: ['cursorSize', Number],
    transition: ['transition', Number],
    ragdoll: ['ragdoll', BOOL],
    hand: ['dominant', HAND],
    hands: ['twoHanded', HANDS],
    spacing: ['handSpacing', Number],
    // Helping hand
    helper: ['helper', BOOL],
    helperDistance: ['helperDistance', Number],
    helperSpeed: ['helperSpeed', Number],
    helperColor: ['helperColor', String],
    wpm: ['talkWpm', Number],
    eyes: ['googlyEyes', BOOL],
    eyesAt: ['googlyPlace', String],
    eyesAlong: ['googlyAlong', Number],
    eyesAcross: ['googlyAcross', Number],
    eyesSize: ['googlySize', Number],
    eyesSpacing: ['googlySpacing', Number],
    pupils: ['googlyPupils', String],
    // Control methods
    control: ['controlMethod', String],
    // Glove material: icon, felt, hairy (none and fur: the older names)
    texture: ['texture', String],
    helperTexture: ['helperTexture', String],
  };
  for (const [param, [key, parse]] of Object.entries(map)) {
    if (!q.has(param)) continue;
    const value = parse(q.get(param));
    if (value == null || (parse === Number && !Number.isFinite(value))) continue;
    out[key] = value;
  }
  return out;
}
