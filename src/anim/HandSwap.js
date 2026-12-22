/*
 * Which hand you are. There are two roles: YOU, the hand under your pointer (the hand cursor: white,
 * its hotspot pinned on the pointer, the cursor contexts), and the AI, the helping hand (it follows
 * you, reacts, talks, wears its colour). settings.dominant says which hand you are ('right' by
 * default); the helping hand is the other one. Swapping (double-tap Ctrl, src/ui/HandSwapKeys.js, or
 * the Helping hand section) changes sides, not roles: colour and identity travel with the role, so
 * the hand under your pointer is always the white one and the AI keeps its colour. Each hand turns
 * into the other hand where it is (HandSprite.setHandedness: edge-on and back) and keeps doing what it
 * was doing; the helping hand then goes round to its own side by its normal follow.
 *
 * The main 3D model stays a right hand: a left-handed cursor mirroring it shows it reflected.
 */

/** localStorage key of the hand a viewer chose last (a per-viewer convenience, never required). */
export const HAND_STORAGE_KEY = 'bb-hands:hand';

/** 'left' or 'right' (anything else is 'right'). */
export const handOf = (value) => (value === 'left' ? 'left' : 'right');

/** The other hand. */
export const otherHand = (hand) => (handOf(hand) === 'left' ? 'right' : 'left');

/** The hand this viewer chose last, or null (none, or storage unavailable: private mode, blocked). */
export function storedHand() {
  try {
    const value = window.localStorage.getItem(HAND_STORAGE_KEY);
    return value === 'left' || value === 'right' ? value : null;
  } catch {
    return null;
  }
}

/** Remember `hand` for this viewer; silently not where storage is unavailable. */
export function storeHand(hand) {
  try {
    window.localStorage.setItem(HAND_STORAGE_KEY, handOf(hand));
  } catch {
    // Not remembered: the URL (hand=) or the default decides next time.
  }
}

/**
 * Keep the two hands in step with settings.dominant: the hand cursor is that hand, the helping hand
 * the other, each turned live (animated per settings; at once without animation or while hidden, as
 * on touch). A change while a duet holds both hands, or while both are yours (two-handed mode, where
 * it says which hand the AI comes back as), waits until that is over. Each change is remembered for
 * this viewer. Adds app.swapHands() (you become the other hand; in two-handed mode there is no AI
 * hand to trade with: app.twoHands says so instead). Returns dispose().
 */
export function bindHands(app) {
  const { settings } = app;
  let pending = false;
  const apply = () => {
    pending = false;
    const you = handOf(settings.dominant);
    app.handCursor?.setHandedness(you);
    app.helpingHand?.setHandedness(otherHand(you));
    app.requestRender?.();
  };
  const offSettings = app.on('settings', ({ key, value }) => {
    if (key !== 'dominant') return;
    storeHand(value);
    if (busy()) pending = true;
    else apply();
  });
  /**
   * Both hands are held: lent to a duet, or both yours (two-handed mode, until it has blended back
   * to one hand: a turn mid-blend would move your hand to the other side of the pointer at once).
   */
  const busy = () => !!app.duets?.active || !!app.twoHands?.active || (app.twoHands?.kt ?? 0) > 0;
  const removeUpdater = app.addUpdater(() => {
    if (pending && !busy()) apply();
    return false;
  });
  app.swapHands = () => {
    if (settings.twoHanded) app.twoHands?.refuseSwap();
    else app.setSetting('dominant', otherHand(settings.dominant));
  };
  return () => {
    offSettings();
    removeUpdater();
  };
}
