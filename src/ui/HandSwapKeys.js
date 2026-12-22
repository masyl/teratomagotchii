/**
 * Double-tap Ctrl: you become the other hand (app.swapHands, src/anim/HandSwap.js).
 *
 * A double tap is two presses of Control (either one, in any order), the second within DOUBLE_TAP
 * ms of the first, each released within DOUBLE_TAP ms, with nothing else in between: any other key
 * (pressed or released), a mouse button, the wheel, the window losing focus or another modifier held
 * starts over. So Ctrl used as a modifier never counts (Ctrl+C, Ctrl+click, Ctrl+wheel, a trackpad
 * pinch), nor does a held Ctrl (its auto-repeat is ignored, its release comes too late); a mouse
 * button already held (a drag) does not matter. A triple tap swaps once: the third press starts a
 * new double tap. It fires on the second release.
 */

/** Most ms between the two presses, and the longest a press may be held to count as a tap. */
export const DOUBLE_TAP = 350;

const isControl = (event) => event.key === 'Control' || event.code === 'ControlLeft' || event.code === 'ControlRight';
/** Another modifier held with Control makes a chord, not a tap. */
const chorded = (event) => event.shiftKey || event.altKey || event.metaKey;

/** The double-tap detector, fed key events (testable without a page). */
export class DoubleTap {
  /**
   * @param {object} options
   * @param {() => void} options.onDoubleTap
   * @param {number} [options.within]  DOUBLE_TAP
   * @param {() => number} [options.now]  ms clock (performance.now)
   */
  constructor({ onDoubleTap, within = DOUBLE_TAP, now = () => performance.now() } = {}) {
    this.onDoubleTap = onDoubleTap;
    this.within = within;
    this.now = now;
    /** 'idle' | 'first' (held) | 'between' (released once) | 'second' (held again). */
    this.state = 'idle';
    this._first = 0;
    this._second = 0;
  }

  keydown(event) {
    if (event.repeat && isControl(event)) return; // auto-repeat of a held Ctrl: its release decides
    if (!isControl(event) || chorded(event) || event.isComposing) {
      this.reset();
      return;
    }
    const t = this.now();
    if (this.state === 'between' && t - this._first <= this.within) {
      this.state = 'second';
      this._second = t;
    } else {
      this.state = 'first';
      this._first = t;
    }
  }

  keyup(event) {
    if (!isControl(event) || chorded(event)) {
      this.reset();
      return;
    }
    const t = this.now();
    if (this.state === 'first' && t - this._first <= this.within) this.state = 'between';
    else if (this.state === 'second' && t - this._second <= this.within) {
      this.reset();
      this.onDoubleTap?.();
    } else this.reset();
  }

  /** Something else happened (a mouse button, the wheel, focus lost): start over. */
  reset() {
    this.state = 'idle';
  }
}

/**
 * Listen for the double tap anywhere (captured on the window: whatever has focus, a text field
 * included; Ctrl alone types nothing) and swap hands on it. Returns dispose().
 */
export function watchHandSwap(app) {
  const tap = new DoubleTap({ onDoubleTap: () => app.swapHands?.() });
  const reset = () => tap.reset();
  const listeners = [
    ['keydown', (event) => tap.keydown(event)],
    ['keyup', (event) => tap.keyup(event)],
    // pointerdown misses a second button pressed while one is held (it is a pointermove): mousedown too.
    ['pointerdown', reset],
    ['mousedown', reset],
    ['wheel', reset],
  ];
  for (const [type, fn] of listeners) window.addEventListener(type, fn, { capture: true, passive: true });
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
  return () => {
    for (const [type, fn] of listeners) window.removeEventListener(type, fn, { capture: true });
    window.removeEventListener('blur', reset);
    document.removeEventListener('visibilitychange', reset);
  };
}
