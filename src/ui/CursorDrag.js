import { DRAG_SLOP } from './CursorTap.js';

/**
 * The hand cursor's 'drag' context: while a press is dragged (moved DRAG_SLOP px or more with a
 * button held: a slider, orbiting the stage, a joint ring, a text selection…) the cursor pinches
 * what it drags, in the 'pinch-drag' pose with its pinch point under the pointer. On release it
 * goes back to the context underneath (the pointer over a control) or to the main model. Anywhere
 * on the page, the stage included. One rule of the cursor's context API (HandCursor.setContext),
 * mounted by mountUI.
 */

/**
 * Keep the 'drag' context in step with the pointer's presses: set once a press (mouse or pen, any
 * button) has moved DRAG_SLOP px, cleared on release, on cancel, when the window loses focus, or
 * when a move arrives with no button held (released outside the window, where no pointerup came).
 * Touch input is ignored (the hand cursor does not show for it). Returns dispose().
 */
export function watchDrags(app) {
  const cursor = app.handCursor;
  /** The press being watched: { id, x, y }, or null. */
  let press = null;
  const end = () => {
    press = null;
    cursor.setContext('drag', null);
  };
  const onDown = (event) => {
    if (event.pointerType === 'touch') return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onMove = (event) => {
    if (!press || event.pointerId !== press.id) return;
    if (!event.buttons) end();
    else if (!cursor.getContext('drag') && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= DRAG_SLOP) {
      cursor.setContext('drag', { pose: 'pinch-drag' });
    }
  };
  const onUp = (event) => {
    if (press && event.pointerId === press.id) end();
  };
  const listeners = [
    ['pointerdown', onDown],
    ['pointermove', onMove],
    ['pointerup', onUp],
    ['pointercancel', onUp],
  ];
  for (const [type, fn] of listeners) window.addEventListener(type, fn, { capture: true, passive: true });
  window.addEventListener('blur', end);
  return () => {
    for (const [type, fn] of listeners) window.removeEventListener(type, fn, { capture: true });
    window.removeEventListener('blur', end);
    end();
  };
}
