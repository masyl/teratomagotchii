import { controlAt } from './CursorControls.js';

/**
 * The hand cursor's 'select' context: over a select box the cursor points sideways at it, in the
 * 'point-left' or 'point-right' pose (index fingertip under the pointer), whichever leaves the
 * hand's body where it fits. One rule of the cursor's context API (HandCursor.setContext), mounted
 * by mountUI; it wins over 'control' (the plain pointer over any other control).
 */

/** Select boxes: a <select>, or an ARIA listbox or combobox (a label tied to one counts, as for controls). */
export const SELECT_SELECTOR = 'select, [role=listbox], [role=combobox]';

/**
 * How far the hand's body reaches behind its pointing fingertip, as a share of the cursor size
 * (the 140 u grid's height in CSS px): Point left/right are ~115 u from fingertip to wrist.
 */
const REACH = 0.85;

/**
 * The pose that points at select box `rect` (client px) from pointer x, the hand's body (REACH ×
 * `handPx` px behind the fingertip) where it fits:
 *   1. Room on screen: when only one side of the pointer has room for the body before the window's
 *      edge, the body goes there ('point-left': body on the right; 'point-right': body on the left).
 *   2. Otherwise the box's geometry: the hand points into the box from its nearer side, its body
 *      hanging off that edge: pointer in the right half → 'point-left' (over the arrow and past the
 *      box, not over the chosen option's text), in the left half → 'point-right'.
 *   3. Hysteresis: with `current` (the side shown over this box), the side changes only once the
 *      pointer is a third of the box past its middle, so moving across the middle does not flip it.
 */
export function pointSide(rect, x, handPx, current = null) {
  const reach = REACH * handPx;
  const roomLeft = x;
  const roomRight = window.innerWidth - x;
  if (roomRight < reach && roomLeft >= reach) return 'point-right';
  if (roomLeft < reach && roomRight >= reach) return 'point-left';
  const u = (x - rect.left) / Math.max(1, rect.width);
  if (current === 'point-left') return u < 1 / 3 ? 'point-right' : 'point-left';
  if (current === 'point-right') return u > 2 / 3 ? 'point-left' : 'point-right';
  return u >= 0.5 ? 'point-left' : 'point-right';
}

/**
 * Keep the 'select' context in step with the pointer: { pose: pointSide(…), hotspot: 'index_tip' }
 * over a select box outside `app.container` (or a label tied to one; disabled ones do not count),
 * re-chosen as the pointer moves over it, cleared at once off it (the 'control' context's grace
 * covers the gaps between controls). While a button is held the context stays as it was. Touch
 * input is ignored. Returns dispose().
 */
export function watchSelects(app) {
  const cursor = app.handCursor;
  const stage = app.container;
  /** What is shown: { select, pose }, or null. */
  let shown = null;
  const show = (target, x) => {
    const select = target instanceof Node && !stage.contains(target) ? (controlAt(target)?.closest(SELECT_SELECTOR) ?? null) : null;
    if (!select) {
      if (shown) cursor.setContext('select', null);
      shown = null;
      return;
    }
    const pose = pointSide(select.getBoundingClientRect(), x, cursor.handSizePx, shown?.select === select ? shown.pose : null);
    shown = { select, pose };
    cursor.setContext('select', { pose, hotspot: 'index_tip' });
  };
  const onPointer = (event) => {
    if (event.pointerType === 'touch' || event.buttons) return;
    show(event.target, event.clientX);
  };
  const onUp = (event) => {
    if (event.pointerType === 'touch') return;
    show(document.elementFromPoint(event.clientX, event.clientY) ?? event.target, event.clientX);
  };
  const listeners = [
    ['pointerover', onPointer],
    ['pointermove', onPointer],
    ['pointerup', onUp],
    ['pointercancel', onUp],
  ];
  for (const [type, fn] of listeners) window.addEventListener(type, fn, { capture: true, passive: true });
  return () => {
    for (const [type, fn] of listeners) window.removeEventListener(type, fn, { capture: true });
    cursor.setContext('select', null);
  };
}
