import './speech.css';
import { h } from './dom.js';

/** The tail: how far its tip reaches past the bubble's edge, and where the tip sits in its box (CSS px). */
const TAIL = { width: 30, height: 15, tipX: 27, baseX: [3, 19] };
/** Kept between the tail's tip and what it points at, and between the bubble and the window's edges. */
const TIP_GAP = 3;
const EDGE = 8;
/** The tail's base keeps this far from the bubble's ends (its rounded corners). */
const CORNER = 14;
/** The body's border (CSS px): the tail is placed inside it. */
const BORDER = 2;
/** A bubble cut to fit its room keeps at least this many lines (its text scrolls). */
const MIN_LINES = 2;
/**
 * Placement costs, per CSS px² of what the bubble covers: the rects to avoid count by their own
 * weight, and every px² of text cut off to fit counts this much.
 */
const CUT_COST = 0.5;
/** What each placement costs more than the first (px²): above, spread away; above, toward; below… */
const PREFER = [0, 400, 1500, 1900];
/** The placement shown keeps winning unless another costs less than this share of it, less STICKY_SLACK px². */
const STICKY = 0.7;
const STICKY_SLACK = 1000;
/**
 * A placement that covers something may move on away from the hand (up above it, down under it)
 * past it, on a tail stretched up to MAX_STRETCH px, CLEAR px off it; each px of stretch costs
 * STRETCH_COST px², so it only moves to uncover something.
 */
const MAX_STRETCH = 48;
const CLEAR = 4;
const STRETCH_COST = 24;
/**
 * A change of placement while the bubble shows (another side of the hand, above or below it) glides
 * it there over this long (ms) from where it is drawn, so it never jumps; at once without animation.
 */
const MOVE_MS = 260;

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Area (CSS px²) of the box x0..x1 × y0..y1 that rect r covers. */
const overlapArea = (x0, y0, x1, y1, r) => Math.max(0, Math.min(x1, r.x1) - Math.max(x0, r.x0)) * Math.max(0, Math.min(y1, r.y1) - Math.max(y0, r.y0));

/** The tail's path (white wedge, ink sides), its tip `length` px past the body's edge. */
const tailPath = (length) => {
  const [b0, b1] = TAIL.baseX;
  const k = length / TAIL.height;
  return `M${b0} 1 Q${b0 + 9} ${7 * k} ${TAIL.tipX} ${length + 1} Q${b1 - 1} ${8 * k} ${b1} 1`;
};

/**
 * The helping hand's speech bubble: white, a 2 px ink border, rounded, with a tail pointing at the
 * hand. Fixed above the page (under the hand cursor), pointer-events none. Its line is announced by a
 * polite live region that is always rendered, visually hidden (a region shown and filled at once is
 * not announced reliably); the bubble itself is aria-hidden.
 *
 *   const bubble = new SpeechBubble();
 *   bubble.show('Hello!', { animate, words });   // pops in; words [{ text, index }]: one span per word
 *   bubble.highlight(1);                          // the word being read (−1: none)
 *   bubble.setTint('#7FD3F7');                    // the highlight's colour (a light mix of it)
 *   bubble.place({ x, top, bottom }, side, avoid); // each frame: the tail points at (x, top), or up at
 *                                                // (x, bottom); side −1 spreads the bubble to the left of
 *                                                // x, +1 to the right; it covers least of `avoid` (rects)
 *   bubble.hide({ animate });                    // pops out → Promise
 */
export class SpeechBubble {
  constructor({ zIndex = 2147482950 } = {}) {
    this.text = h('p', { class: 'bb-speech-text' });
    this.tail = document.createElementNS(SVG_NS, 'svg');
    this.tail.setAttribute('class', 'bb-speech-tail');
    this.tail.setAttribute('width', String(TAIL.width));
    this.tail.setAttribute('height', String(TAIL.height + 2));
    this.tail.setAttribute('viewBox', `0 0 ${TAIL.width} ${TAIL.height + 2}`);
    this.tail.setAttribute('aria-hidden', 'true');
    const [b0, b1] = TAIL.baseX;
    // White wedge with ink sides; the strip at the top covers the bubble's border between them.
    this.tail.innerHTML =
      `<path d="${tailPath(TAIL.height)}" fill="#FFFFFF" stroke="#16141C" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` +
      `<rect x="${b0 + 1}" y="-1" width="${b1 - b0 - 2}" height="3.2" fill="#FFFFFF"/>`;
    this._tailPath = this.tail.firstChild;
    /** How much longer than TAIL.height the tail is drawn (CSS px). */
    this._stretch = 0;
    this.body = h('div', { class: 'bb-speech-body' }, this.text, this.tail);
    this.el = h('div', { class: 'bb-speech', 'aria-hidden': 'true' }, this.body);
    this.el.style.zIndex = String(zIndex);
    this.el.hidden = true;
    /** The line for screen readers: a live region that stays rendered (see the class comment). */
    this.live = h('p', { class: 'bb-speech-live', role: 'status', 'aria-live': 'polite' });
    document.body.append(this.el, this.live);
    /** Body size (CSS px), measured when the text changes. */
    this.size = { width: 0, height: 0 };
    this._placed = '';
    this._exit = null;
    this._announce = 0;
    /** Line height and the body's padding and border (CSS px), measured with the text. */
    this._fit = { line: 0, chrome: 0 };
    /** Height the text is cut to (CSS px), null when it shows whole; the placement shown. */
    this.cut = null;
    this._choice = '';
    /** Where the bubble was last put (CSS px, its glide aside) while this line shows, or null. */
    this._at = null;
    /** The glide to a new placement (a Web Animation of the `translate` property), or null. */
    this._move = null;
    /** Shown without animation: placement changes cut instead of gliding. */
    this._still = false;
    // The body's size also changes when the page's fonts arrive and with the window's width.
    this._remeasure = () => {
      if (this.shown) this.measure();
    };
    document.fonts?.addEventListener?.('loadingdone', this._remeasure);
    window.addEventListener('resize', this._remeasure);
    /** One span per word when shown with words; the highlighted one's index. */
    this.words = [];
    this.highlighted = -1;
  }

  get shown() {
    return !this.el.hidden;
  }

  /**
   * Show the line `text` and pop in. With `words` (a reading's words, { text, index }: where each
   * sits in the line) each is a span, the text between them kept as it is (spaces, or none between
   * Chinese words); highlight() marks the one being read.
   */
  show(text, { animate = true, words = null } = {}) {
    this._exit?.cancel();
    this._exit = null;
    this.highlighted = -1;
    const line = String(text);
    const nodes = [];
    let at = 0;
    this.words = (words ?? []).map((word) => {
      if (word.index > at) nodes.push(line.slice(at, word.index));
      const span = h('span', { class: 'bb-word' }, word.text);
      nodes.push(span);
      at = word.index + word.text.length;
      return span;
    });
    if (at < line.length) nodes.push(line.slice(at));
    this.text.replaceChildren(...nodes);
    this.el.classList.toggle('bb-speech--still', !animate);
    this.el.hidden = false;
    this._say(this.text.textContent);
    this.measure();
    this._placed = '';
    this._still = !animate;
    this._move?.cancel();
    this._move = null;
    this._at = null; // the first placement of a line is where it pops in: no glide
    if (animate && typeof this.body.animate === 'function') {
      this.body.animate(
        [
          { opacity: 0, transform: 'scale(0.55)' },
          { opacity: 1, transform: 'scale(1.04)', offset: 0.7 },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' },
      );
    }
  }

  /** Pop out and hide; resolves when hidden. */
  hide({ animate = true } = {}) {
    if (!this.shown) return Promise.resolve();
    this._say('');
    if (!animate || typeof this.body.animate !== 'function') {
      this.el.hidden = true;
      return Promise.resolve();
    }
    const exit = (this._exit = this.body.animate(
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(0.8)' },
      ],
      { duration: 180, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' },
    ));
    return exit.finished.then(
      () => {
        if (this._exit !== exit) return;
        this._exit = null;
        this.el.hidden = true;
        exit.cancel();
      },
      () => {},
    );
  }

  /** Mark word `index` as the one being read (−1: none); a soft tint, no reflow. A cut text scrolls to it. */
  highlight(index) {
    if (index === this.highlighted) return;
    this.words[this.highlighted]?.classList.remove('is-reading');
    this.highlighted = index;
    this.words[index]?.classList.add('is-reading');
    this._keepInView();
  }

  /**
   * A cut text scrolls by whole lines so the word being read shows: all of its lines (a long word,
   * a URL, wraps), the line before it too when there is room; its first lines when it is taller.
   */
  _keepInView() {
    const word = this.words[this.highlighted];
    if (this.cut == null || !word) return;
    const t = this.text;
    const line = this._fit.line;
    // Layout offsets (the text is the word's offset parent while cut), not client rects: the pop scales.
    const first = Math.floor((word.offsetTop + line / 2) / line);
    const last = Math.max(first, Math.floor((word.offsetTop + word.offsetHeight - line / 2) / line));
    const shown = Math.round(t.scrollTop / line);
    const rows = Math.max(1, Math.round(t.clientHeight / line)); // the cut is whole lines
    if (first >= shown && last < shown + rows) return;
    const lead = last - first + 1 < rows ? 1 : 0;
    t.scrollTop = Math.max(0, Math.min(t.scrollHeight - t.clientHeight, (first - lead) * line));
    this._fadeEdges();
  }

  /** The highlight's colour: `color` ('#RRGGBB') mixed into white. */
  setTint(color, amount = 0.38) {
    const n = parseInt(String(color).replace('#', ''), 16);
    if (!Number.isFinite(n)) return;
    const mix = (shift) => Math.round(255 + (((n >> shift) & 255) - 255) * amount);
    this.el.style.setProperty('--bb-word-tint', `rgb(${mix(16)}, ${mix(8)}, ${mix(0)})`);
  }

  /** Measure the body (after its text changed, or the page's fonts arrived). */
  measure() {
    this._cutTo(null);
    this.size.width = this.body.offsetWidth;
    this.size.height = this.body.offsetHeight;
    const line = parseFloat(getComputedStyle(this.text).lineHeight);
    this._fit.line = Number.isFinite(line) ? line : 20;
    this._fit.chrome = this.size.height - this.text.offsetHeight;
    this._placed = '';
  }

  /**
   * Put the bubble by the hand: its tail's tip just over (x, top), or under (x, bottom) pointing up,
   * the bubble spread away from the cursor (`side` −1: to the left of x, +1: to the right) or toward
   * it. Of these four, the one that covers least of `avoid` (client rects { x0, y0, x1, y1, weight }:
   * the cursor's hand, what it points at) and cuts least of the text wins, the one shown keeping a
   * lead (no flicker). One that covers something moves on away from the hand past it, on a longer
   * tail, when that costs less. A bubble taller than its room keeps MIN_LINES at least and its text
   * scrolls; with no such room anywhere it goes over the hand, tail hidden, or (if that costs less)
   * cut to the room above or under what it should not cover. Always inside the window; the tail
   * slides along the bubble when it cannot spread from the tail. A change of placement glides there
   * (MOVE_MS, from where it is drawn; at once when shown without animation): it never jumps.
   */
  place({ x, top, bottom }, side = -1, avoid = []) {
    if (!this.shown) return;
    const { width, height: natural } = this.size;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const reach = TAIL.height + TIP_GAP;
    const options = [];
    const add = (above, flip, y, height, tail, band = '') => {
      // The tail's tip at x: its base sits CORNER + base-width from the bubble's end on the hand's side.
      const tipInBox = flip ? TAIL.width - TAIL.tipX : TAIL.tipX;
      let left = flip ? x - tipInBox - CORNER + 4 : x - tipInBox - (width - CORNER - TAIL.width);
      left = Math.round(Math.max(EDGE, Math.min(vw - EDGE - width, left)));
      y = Math.round(Math.max(EDGE, Math.min(vh - EDGE - height, y)));
      const covers = (at) => avoid.reduce((sum, r) => sum + r.weight * overlapArea(left, at, left + width, at + height, r), 0);
      let cover = covers(y);
      let stretch = 0;
      if (tail && cover > 0) {
        // On away from the hand (up above it, down under it), past what it covers, on a longer tail.
        let to = y;
        for (let k = 0; k < 3; k++) {
          const hit = avoid.filter((r) => overlapArea(left, to, left + width, to + height, r) > 0);
          if (!hit.length) break;
          to = Math.round(above ? Math.min(...hit.map((r) => r.y0)) - CLEAR - height : Math.max(...hit.map((r) => r.y1)) + CLEAR);
        }
        const s = above ? y - to : to - y;
        if (s > 0 && s <= MAX_STRETCH && to >= EDGE && to + height <= vh - EDGE) {
          const moved = covers(to) + s * STRETCH_COST;
          if (moved < cover) [y, stretch, cover] = [to, s, moved];
        }
      }
      let cost = PREFER[Math.min(options.length, PREFER.length - 1)] + (natural - height) * width * CUT_COST + cover;
      const key = `${above}|${flip}|${tail}${band}`;
      if (key === this._choice) cost = Math.min(cost, cost * STICKY - STICKY_SLACK);
      options.push({ above, flip, left, y, height, tail, stretch, tipInBox, cost, key });
    };
    const away = side > 0; // spread right: the tail is mirrored (it leans left, from the bubble's left part)
    for (const above of [true, false]) {
      const height = this._fitIn(above ? top - reach - EDGE : vh - EDGE - bottom - reach);
      if (height == null) continue;
      for (const flip of [away, !away]) add(above, flip, above ? top - reach - height : bottom + reach, height, true);
    }
    if (!options.length) {
      // No room above or below: over the hand, tail hidden. As much of the text as the window holds,
      // or cut (to a line at least) to the room above or under what it should not cover.
      const height = this._fitIn(vh - 2 * EDGE, 1) ?? natural;
      const above = top - EDGE > vh - EDGE - bottom;
      for (const flip of [away, !away]) add(above, flip, above ? top - reach - height : bottom + reach, height, false);
      if (avoid.length) {
        const y0 = Math.min(...avoid.map((r) => r.y0)) - CLEAR;
        const y1 = Math.max(...avoid.map((r) => r.y1)) + CLEAR;
        const up = this._fitIn(y0 - EDGE, 1);
        if (up != null) add(true, away, y0 - up, up, false, '|band');
        const down = this._fitIn(vh - EDGE - y1, 1);
        if (down != null) add(false, away, y1, down, false, '|band');
      }
    }
    const best = options.reduce((a, b) => (b.cost < a.cost ? b : a));
    const moved = best.key !== this._choice;
    this._choice = best.key;
    const { above, flip, left, y, height, tail, stretch, tipInBox } = best;
    let tailLeft = x - tipInBox - left;
    tailLeft = Math.min(width - CORNER - TAIL.width + 6, Math.max(CORNER - 6, tailLeft));
    const key = `${left}|${y}|${Math.round(tailLeft)}|${above}|${flip}|${tail}|${height}|${stretch}`;
    if (key === this._placed) return;
    this._placed = key;
    if (moved && this._at && !this._still) this._glide(this._at.left - left, this._at.y - y);
    this._at = { left, y };
    this._cutTo(height < natural ? height : null);
    this._stretchTail(stretch);
    this.el.style.transform = `translate(${left}px, ${y}px)`;
    this.tail.style.left = `${Math.round(tailLeft) - BORDER}px`;
    this.tail.style.transform = `scale(${flip ? -1 : 1}, ${above ? 1 : -1})`;
    this.tail.style.visibility = tail ? '' : 'hidden';
    this.el.classList.toggle('bb-speech--below', !above);
    // Pops grow from the tail's tip.
    const length = TAIL.height + stretch;
    this.body.style.transformOrigin = `${Math.round(tailLeft + tipInBox)}px ${above ? height + length : -length}px`;
  }

  /**
   * A new placement: glide there from where the bubble is drawn now, (dx, dy) CSS px off it (plus
   * whatever a glide under way still has), on the `translate` property, which adds to the per-frame
   * `transform`: the bubble keeps following the hand meanwhile. Scripts wait for it with the pops
   * (getAnimations).
   */
  _glide(dx, dy) {
    if (typeof this.el.animate !== 'function') return;
    if (this._move && this._move.playState !== 'finished') {
      const [ox = 0, oy = 0] = String(getComputedStyle(this.el).translate)
        .split(' ')
        .map((v) => parseFloat(v) || 0);
      dx += ox;
      dy += oy;
      this._move.cancel();
    }
    this._move = null;
    if (Math.hypot(dx, dy) < 1) return;
    this._move = this.el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], {
      duration: MOVE_MS,
      easing: 'cubic-bezier(.4,0,.2,1)',
    });
  }

  /** Draw the tail `stretch` px longer than TAIL.height (its tip reaches the hand from further off). */
  _stretchTail(stretch) {
    if (stretch === this._stretch) return;
    this._stretch = stretch;
    const length = TAIL.height + stretch;
    this.tail.setAttribute('height', String(length + 2));
    this.tail.setAttribute('viewBox', `0 0 ${TAIL.width} ${length + 2}`);
    this._tailPath.setAttribute('d', tailPath(length));
  }

  dispose() {
    this._exit?.cancel();
    clearTimeout(this._announce);
    document.fonts?.removeEventListener?.('loadingdone', this._remeasure);
    window.removeEventListener('resize', this._remeasure);
    this.el.remove();
    this.live.remove();
  }

  /**
   * The body's height in `room` px: whole, or cut to whole lines (at least `min`) with the text
   * scrolling; null when not even that fits.
   */
  _fitIn(room, min = MIN_LINES) {
    const { width, height } = this.size;
    if (!width) return null;
    if (height <= room) return height;
    const { line, chrome } = this._fit;
    const lines = Math.floor((room - chrome) / line);
    return lines >= min ? Math.round(chrome + lines * line) : null;
  }

  /** Cut the text to fit a body `height` px high (null: whole); it scrolls to the top. */
  _cutTo(height) {
    const cut = height == null ? null : Math.max(0, height - this._fit.chrome);
    if (cut === this.cut) return;
    this.cut = cut;
    this.text.style.maxHeight = cut == null ? '' : `${cut}px`;
    this.text.style.overflow = cut == null ? '' : 'hidden';
    this.text.style.position = cut == null ? '' : 'relative';
    this.text.scrollTop = 0;
    this._fadeEdges();
    this._keepInView();
  }

  /** A cut text fades out at an edge with more text past it. */
  _fadeEdges() {
    let mask = '';
    if (this.cut != null) {
      const t = this.text;
      const above = t.scrollTop > 0.5;
      const below = t.scrollTop + t.clientHeight < t.scrollHeight - 0.5;
      const fade = Math.round(Math.min(this._fit.line * 0.6, this.cut / 4)); // a one-line cut stays readable
      if (above || below) mask = `linear-gradient(to bottom, ${above ? 'transparent' : '#000'}, #000 ${fade}px, #000 calc(100% - ${fade}px), ${below ? 'transparent' : '#000'})`;
    }
    this.text.style.maskImage = mask;
    this.text.style.webkitMaskImage = mask;
  }

  /** Announce `line` through the live region: cleared first, so a line said again is announced again. */
  _say(line) {
    clearTimeout(this._announce);
    this.live.textContent = '';
    if (line) this._announce = setTimeout(() => (this.live.textContent = line), 50);
  }
}
