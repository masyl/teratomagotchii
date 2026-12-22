/**
 * The hand cursor's 'tap' context: a click anywhere on the page (the stage included) plays the
 * Quick tap emote on the cursor's own hand: whatever it showed, the pointer handshape taps the click
 * point with short motion lines, then the cursor goes back to what it showed before (the context
 * clears itself when the emote ends). One rule of the cursor's context API (HandCursor.setContext),
 * mounted by mountUI.
 */

/** A press that moves this far (CSS px) before it is released is a drag, not a click. */
export const DRAG_SLOP = 5;

/**
 * Play the tap on every click: a primary-button press and release (mouse or pen) that stayed within
 * DRAG_SLOP of where it was pressed, however long it was held. Each click replays the emote, so a
 * double-click taps twice. Touch input is ignored (the hand cursor does not show for it). Returns
 * dispose().
 */
export function watchTaps(app) {
  const cursor = app.handCursor;
  /** The press being watched: { id, x, y, drag }, or null. */
  let press = null;
  let taps = 0;
  const onDown = (event) => {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, drag: false };
  };
  const onMove = (event) => {
    if (!press || press.drag || event.pointerId !== press.id) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= DRAG_SLOP) press.drag = true;
  };
  const onUp = (event) => {
    if (!press || event.pointerId !== press.id || event.button !== 0) return;
    const click = !press.drag;
    press = null;
    if (click) cursor.setContext('tap', { emote: 'quick-tap', once: true, replay: ++taps });
  };
  const onCancel = () => {
    press = null;
  };
  const listeners = [
    ['pointerdown', onDown],
    ['pointermove', onMove],
    ['pointerup', onUp],
    ['pointercancel', onCancel],
  ];
  for (const [type, fn] of listeners) window.addEventListener(type, fn, { capture: true, passive: true });
  window.addEventListener('blur', onCancel);
  return () => {
    for (const [type, fn] of listeners) window.removeEventListener(type, fn, { capture: true });
    window.removeEventListener('blur', onCancel);
    cursor.setContext('tap', null);
  };
}
