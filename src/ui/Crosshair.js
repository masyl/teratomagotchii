import './crosshair.css';
import { h } from './dom.js';

/** The crosshair's arms: from just outside the dot's ring to 12 px out. */
const ARMS = 'M0,-12 V-7.5 M0,7.5 V12 M-12,0 H-7.5 M7.5,0 H12';
/** The hotspot marker's look at cursor size: a white-haloed fine ink crosshair, a polish dot ringed in ink. */
const MARK = `
<svg class="bb-crosshair-mark" viewBox="-13 -13 26 26" width="26" height="26" focusable="false">
  <path d="${ARMS}" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" opacity="0.9" />
  <path d="${ARMS}" stroke="#16141C" stroke-width="1.5" stroke-linecap="round" />
  <circle class="bb-crosshair-dot" r="3.6" fill="#FF4F9A" stroke="#16141C" stroke-width="2" />
</svg>`;
/** A click's motion lines: four short ink ticks between the arms, haloed like the arms. */
const TICKS = 'M6.7,-6.7 L11,-11 M-6.7,-6.7 L-11,-11 M6.7,6.7 L11,11 M-6.7,6.7 L-11,11';
const BURST = `
<svg class="bb-crosshair-burst" viewBox="-20 -20 40 40" width="40" height="40" focusable="false">
  <path d="${TICKS}" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" />
  <path d="${TICKS}" stroke="#16141C" stroke-width="2" stroke-linecap="round" />
</svg>`;
/** The burst flicks out and fades in this long (ms); without animation it shows still this long. */
const BURST_MS = 220;
const STILL_MS = 300;
/** A hint shows this long (ms), this far over the crosshair (CSS px: the hands reach up to its level, not past it), kept this far inside the window. */
const HINT_MS = 1700;
const HINT_LIFT = 20;
const EDGE = 8;

/**
 * The real cursor point in two-handed mode (src/anim/TwoHands.js): fixed over the page and over
 * both hands (pointer-events none), its dot's centre exactly on the pointer. `burst()` flicks a
 * click's motion lines out of it; `hint(text)` shows a short note over it, said to screen readers.
 *
 *   const crosshair = new Crosshair();
 *   crosshair.place(640, 400, 1);   // client px, opacity; place(null) hides it
 *   crosshair.burst({ animate });
 *   crosshair.hint('Both hands are yours', { say: 'Both hands are yours: …' });
 */
export class Crosshair {
  constructor() {
    this.el = h('div', { class: 'bb-crosshair', 'aria-hidden': 'true', html: MARK + BURST });
    this.el.hidden = true;
    this.dot = this.el.querySelector('.bb-crosshair-dot');
    this.burstEl = this.el.querySelector('.bb-crosshair-burst');
    this.hintEl = h('div', { class: 'bb-crosshair-hint', 'aria-hidden': 'true' });
    this.hintEl.hidden = true;
    /** The hint for screen readers: a polite live region that stays rendered. */
    this.live = h('p', { class: 'bb-crosshair-live', role: 'status', 'aria-live': 'polite' });
    document.body.append(this.el, this.hintEl, this.live);
    /** Where it is (client px), or null while hidden. */
    this.at = null;
    /** Click bursts shown (tests). */
    this.bursts = 0;
    this._opacity = 1;
    this._still = 0;
    this._hintTimer = 0;
    this._liveTimer = 0;
  }

  /** At client (x, y), the pointer, faded to `opacity` (0–1); place(null) hides it. */
  place(x, y, opacity = 1) {
    if (x == null || opacity <= 0) {
      this.at = null;
      this.el.hidden = true;
      return;
    }
    this.at = { x, y };
    this.el.hidden = false;
    this.el.style.transform = `translate(${x}px, ${y}px)`;
    if (opacity !== this._opacity) {
      this._opacity = opacity;
      this.el.style.opacity = opacity >= 1 ? '' : String(opacity);
    }
  }

  /** Client px of the dot's centre as laid out (a layout read): the crosshair's pin error is its distance to the pointer. */
  center() {
    const r = this.dot.getBoundingClientRect();
    return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
  }

  /** Both hands tapped in: its motion lines flick out (without animation, they show still a moment). */
  burst({ animate = true } = {}) {
    this.bursts++;
    clearTimeout(this._still);
    this.el.classList.remove('is-tap-still');
    if (animate && typeof this.burstEl.animate === 'function') {
      this.burstEl.animate(
        [
          { opacity: 1, transform: 'scale(0.55)' },
          { opacity: 1, transform: 'scale(1)', offset: 0.55 },
          { opacity: 0, transform: 'scale(1.12)' },
        ],
        { duration: BURST_MS, easing: 'ease-out' },
      );
      return;
    }
    this.el.classList.add('is-tap-still');
    this._still = setTimeout(() => this.el.classList.remove('is-tap-still'), STILL_MS);
  }

  /**
   * A short note over the crosshair (under it near the window's top; with no crosshair, near the
   * window's bottom), kept inside the window, gone after HINT_MS; `say` (default the note) is said
   * to screen readers.
   */
  hint(text, { animate = true, say = text } = {}) {
    const el = this.hintEl;
    clearTimeout(this._hintTimer);
    el.textContent = text;
    el.hidden = false;
    el.style.transition = animate ? '' : 'none';
    const w = el.offsetWidth;
    const hgt = el.offsetHeight;
    const at = this.at ?? { x: window.innerWidth / 2, y: window.innerHeight - 48 };
    const x = Math.min(Math.max(EDGE, at.x - w / 2), Math.max(EDGE, window.innerWidth - EDGE - w));
    let y = at.y - HINT_LIFT - hgt;
    if (y < EDGE) y = at.y + HINT_LIFT;
    y = Math.min(Math.max(EDGE, y), Math.max(EDGE, window.innerHeight - EDGE - hgt));
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    el.classList.add('is-shown');
    this._hintTimer = setTimeout(() => {
      el.classList.remove('is-shown');
      this._hintTimer = setTimeout(() => (el.hidden = true), animate ? 200 : 0);
    }, HINT_MS);
    // Emptied first: the same note again is announced again.
    clearTimeout(this._liveTimer);
    this.live.textContent = '';
    this._liveTimer = setTimeout(() => (this.live.textContent = say), 50);
  }

  dispose() {
    clearTimeout(this._still);
    clearTimeout(this._hintTimer);
    clearTimeout(this._liveTimer);
    this.el.remove();
    this.hintEl.remove();
    this.live.remove();
  }
}
