import * as THREE from 'three';
import { facingToQuaternion } from '../rig/skeleton.js';

/** Marker name → words: 'index_tip' → 'index fingertip', 'thumb_tip' → 'thumb tip'. */
export function markerLabel(name) {
  if (!name) return '—';
  if (name === 'palm_center') return 'palm centre';
  if (name === 'back_center') return 'back of the hand';
  if (name === 'pinch') return 'pinch point';
  const [digit, ...rest] = name.split('_');
  const kind = rest.join('_');
  if (kind === 'tip') return digit === 'thumb' ? 'thumb tip' : `${digit} fingertip`;
  if (kind === 'pad') return digit === 'thumb' ? 'thumb pad' : `${digit} finger pad`;
  if (kind === 'knuckle') return `${digit} knuckle`;
  if (kind === 'pip_knuckle') return `${digit} second knuckle`;
  return name.replace(/_/g, ' ');
}

/** Camera presets (config VIEWS) → short labels, as on the panel and the small views. */
export const VIEW_LABELS = { front: 'Front', left: 'Left', right: 'Right', top: 'Top', 'three-quarter': '¾' };
/** Accessible names of the presets; each contains its visible label (WCAG 2.5.3). */
export const VIEW_NAMES = {
  front: 'Front view',
  left: 'Left view',
  right: 'Right view',
  top: 'Top view',
  'three-quarter': '¾ three-quarter view',
};

/** Display name of a pose; label and glyph are optional in pose files. */
export const poseLabel = (pose) => pose?.label ?? pose?.id ?? '—';
export const poseGlyph = (pose) => pose?.glyph ?? '✋';

/** Bone name → words, as on the bones' tooltip: 'index_pip' → 'Index · middle phalanx'. */
export function boneLabel(name) {
  if (name === 'hand') return 'Hand · wrist';
  const [digit, joint] = name.split('_');
  const part = { cmc: 'metacarpal', mcp: 'proximal phalanx', pip: 'middle phalanx', dip: 'distal phalanx', ip: 'distal phalanx' }[joint];
  return `${digit.charAt(0).toUpperCase()}${digit.slice(1)} · ${part ?? joint}`;
}

/** Group of a marker or bone name: 'thumb', 'index', … or 'palm'. */
export function digitOf(name) {
  const head = name.split('_')[0];
  return ['thumb', 'index', 'middle', 'ring', 'pinky'].includes(head) ? head : 'palm';
}

const _q = new THREE.Quaternion();
const _back = new THREE.Vector3();
const _view = new THREE.Vector3();

/** Which side of the hand faces `camera` right now: 'palm', 'back' or 'side'. */
export function facingOf(object, camera) {
  object.getWorldQuaternion(_q);
  _back.set(0, 0, 1).applyQuaternion(_q);
  camera.getWorldDirection(_view);
  return classify(-_back.dot(_view));
}

/** Facing of a pose `root` as seen from the front camera. */
export function facingOfRoot(root) {
  facingToQuaternion(root, _q);
  return classify(_back.set(0, 0, 1).applyQuaternion(_q).z);
}

function classify(towardCamera) {
  if (towardCamera > 0.5) return 'back';
  if (towardCamera < -0.5) return 'palm';
  return 'side';
}
