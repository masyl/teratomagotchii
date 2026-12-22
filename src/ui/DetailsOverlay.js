import './details.css';
import * as THREE from 'three';
import { TILE_BORDER } from '../render/ViewTiles.js';
import { FLAG_TAGS } from '../poses/index.js';
import { h } from './dom.js';
import { poseLabel } from './labels.js';

/** CSS px kept between the hand's ink and the text. */
const GAP = 8;
/** CSS px from the stage's top and right edges (smaller on a small stage). */
const INSET = 16;
const INSET_SMALL = 10;
const SMALL_STAGE = 480;
/** Name size: at most this share of the stage's smaller side, within [NAME_MIN, NAME_MAX] CSS px. */
const NAME_SHARE = 0.115;
const NAME_MIN = 18;
const NAME_MAX = 120;
/** The name shrinks to keep a first tag only down to this size; below it the tags give way. */
const NAME_READABLE = 32;
/** The name's line height, and how far down its descenders reach, in em (as .bb-details-name). */
const NAME_LEADING = 0.9;
const NAME_INK = 1;
/** CSS px between the name and the rest (.bb-details-meta's top margin). */
const NAME_GAP = 6;
/** The rest stacks in a column at most this wide under the name (short description lines). */
const COLUMN_MAX = 280;
/** Line boxes as in ui.css: the stroke line (11 px mono, 1.35) and its space; a row of chips. */
const STROKE_LINE = 11 * 1.35;
const STROKE_SPACE = 11 * 0.6;
const TAGS_MARGIN = 3;
const CHIP_MARGIN = 5;
const CHIP_ROW = CHIP_MARGIN + 22;
/** With no room clear of the hand, the plate's padding and border (CSS px per side). */
const PLATE_EDGE = 11;
/** The description shows whole, in at most this many lines, and only after every tag. */
const DESC_LINES = 5;
/** The review line (a sign entry's) shows whole, in at most this many lines, after every tag. */
const REVIEW_LINES = 3;
/** A line that lands further than this below the one before it was pushed down past the hand. */
const MAX_STEP = 12;
/** The hand's right edge is measured in rows of this many CSS px. */
const BAND = 4;
/** Font size the name is first measured at (then again at the sizes it is tried at). */
const MEASURE_SIZE = 100;
/** ms the ragdoll's hand hangs still (no frame moved it) before its swept reach is let go. */
const REST = 400;

/** What _moved() reports. */
const RIG = 1;
const CAMERA = 2;

const _view = new THREE.Matrix4();
const fmt = (v) => String(Math.round(v * 10) / 10);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const snap = (v) => Math.floor(v * 2) / 2;

/**
 * A sign entry's review status (`pose.review`, docs/research/collections/sign-language.md §7–8) as
 * [key, text], or null without one: until a Deaf signer has reviewed it, an entry is a draft.
 */
const reviewLine = (review) => {
  const status = review?.status;
  if (!status) return null;
  if (status === 'consultant-ok') return ['Reviewed', `by ${review.by || 'a Deaf signer'}`];
  if (status === 'changes-requested') return ['Draft', 'changes requested by a Deaf reviewer'];
  return ['Draft', 'not reviewed by a Deaf signer'];
};

/**
 * Details of the current pose over the main view's top-right corner: the name, very large; the
 * stroke in u and in px at the current zoom and pixel ratio; the pose's `tags` as chips; a sign
 * entry's review status ("DRAFT not reviewed by a Deaf signer", from `review`); its
 * `description`. Purely visual (pointer-events: none), shown with settings.details.
 *
 * It keeps clear of the hand actually shown and of the small views. Every vertex of the posed
 * surface is projected through the main camera to find the hand's right edge in each 4 px row of
 * the stage, widened by half the stroke and a gap. The name takes the largest size whose line
 * clears that edge and leaves room under it for the stroke line and a first tag, down to a
 * readable size; with less room the tags give way first, then the stroke line, and the name never
 * grows back as the room shrinks. The rest flows in a column under the name, around a float shaped
 * like that edge, so the tags wrap into whatever the hand leaves free. What the flow pushes down
 * past the hand or the stage's bottom is dropped, with all that follows it (the review line and the
 * description show only whole, after every tag). With no room at all (zoomed far in), the name and
 * stroke line sit small on a plate. Re-fitted when the layout (zoom, resize, pixel ratio, stroke, tiles), the
 * camera or the hand (pose transitions) changed. While an emote plays the details keep their
 * place; under the ragdoll they keep clear of everywhere the limp hand has swung since it last
 * hung still, and are measured afresh once it rests or lets go.
 *
 * Accessibility: not aria-hidden, because the tags and description are shown nowhere else, so the
 * text stays readable in the stage. Not a live region while the panel is shown either: its "Now
 * showing" name already announces each pose politely, a second region would say it twice, and the
 * px figure would chatter through a zoom. With the panel hidden (ui=0) the name becomes the polite
 * live region instead.
 */
export class DetailsOverlay {
  constructor(app) {
    this.app = app;
    /** Name widths (CSS px) by font size and label (cleared when web fonts load). */
    this.widths = new Map();
    this._key = '';
    this._fonts = 0;
    this._hasDesc = false;
    this._hasReview = false;
    /** Right edge (stage CSS px) of the hand's silhouette in each BAND-px row, as measured. */
    this._edge = new Float32Array(0);
    /** That edge widened by half the stroke and GAP: the text stays right of it (−Infinity: free). */
    this._reach = new Float64Array(0);
    /** The camera and the rig's meshes as last seen (see _moved). */
    this._seen = [];
    /** True while the ragdoll hangs from a settled pose: the reach then only grows. */
    this._held = false;
    /** Set when the limp hand has hung still for REST ms: the next update measures afresh. */
    this._rested = false;
    this._restTimer = 0;
    /** The column's bounds in stage CSS px, for _free(). */
    this._bounds = { left: 0, right: 0, bottom: 0 };
    this._range = document.createRange();

    this.name = h('p', { class: 'bb-details-name', dataset: { part: 'name' } });
    this.stroke = h('p', { class: 'bb-details-stroke', dataset: { part: 'stroke' } });
    this.tags = h('ul', { class: 'bb-details-tags', 'aria-label': 'Tags', dataset: { part: 'tags' } });
    this.review = h('p', { class: 'bb-details-review', dataset: { part: 'review' }, hidden: true });
    this.description = h('p', { class: 'bb-details-desc', dataset: { part: 'description' } });
    this.shape = h('span', { class: 'bb-details-shape', 'aria-hidden': 'true', hidden: true });
    this.meta = h('div', { class: 'bb-details-meta' }, this.shape, this.stroke, this.tags, this.review, this.description);
    this.measure = h('span', { class: 'bb-details-name bb-details-measure', 'aria-hidden': 'true' });
    this.el = h('div', { class: 'bb-details', role: 'group', 'aria-label': 'Pose details' }, this.name, this.meta, this.measure);
    app.container.append(this.el);

    app.on('pose', (pose) => this.show(pose));
    app.on('frame', () => this.update());
    app.on('resize', () => this.update());
    app.on('settings', ({ key }) => {
      if (key === 'background' || key === 'ui') this._decorate();
      this.update(); // details, stroke, outline, zoom, tiles; a no-op when nothing changed
    });
    document.fonts?.addEventListener?.('loadingdone', () => {
      this.widths.clear();
      this._fonts++;
      this.update();
    });
    this._decorate();
    this.show(app.getPose(app.settings.pose));
  }

  /** Show `pose` (a pose object): name, tags, review status, description. */
  show(pose) {
    this.name.textContent = poseLabel(pose);
    const tags = Array.isArray(pose?.tags) ? pose.tags : [];
    // Flags ('rude', 'sensitive') first and inked, so even one row of chips shows them.
    const flags = tags.filter((tag) => FLAG_TAGS.includes(tag));
    const chip = (tag, flag) => h('li', { class: flag ? 'bb-chip bb-chip--flag' : 'bb-chip', dataset: { tag } }, tag);
    this.tags.replaceChildren(
      ...flags.map((tag) => chip(tag, true)),
      ...tags.filter((tag) => !flags.includes(tag)).map((tag) => chip(tag, false)),
    );
    this.tags.hidden = !tags.length;
    const review = reviewLine(pose?.review);
    this.review.replaceChildren(...(review ? [h('span', { class: 'bb-details-key' }, review[0]), ' ', review[1]] : []));
    this._hasReview = !!review;
    const text = typeof pose?.description === 'string' ? pose.description.trim() : '';
    this.description.textContent = text;
    this._hasDesc = !!text;
    this._key = '';
    this.update();
  }

  /** Re-fit to the stage, the zoom and the hand (skipped when none of them changed). */
  update() {
    const { settings, container, camera, renderer, poseController } = this.app;
    this.el.hidden = settings.details === false;
    if (this.el.hidden) return;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const perUnit = (height * camera.zoom) / (camera.top - camera.bottom); // CSS px per u
    const ratio = renderer.getPixelRatio();
    let tilesRight = 0;
    for (const view of this.app.views.slice(1)) tilesRight = Math.max(tilesRight, view.rect.x + view.rect.width + TILE_BORDER);
    const key = [width, height, perUnit.toFixed(4), ratio, tilesRight]
      .concat(settings.strokeWidth, settings.outline, this.name.textContent, this.tags.childElementCount, this._fonts)
      .join('|');
    const relaid = key !== this._key;
    const moved = this._moved();
    const layered = poseController.overlaid;
    const holding = layered && poseController.isSettled;
    // An emote is brief and dims the details: they keep their place rather than dance with it.
    const emote = layered && !!this.app.emoteController?.isActive;
    // A hold ends (ragdoll off, new pose) or the limp hand rests: measure afresh, even when the
    // mesh did not move (the ragdoll's last frame can already be the pose it lets go to).
    const fresh = (this._rested && !emote) || (this._held && !holding);
    this._rested = false;
    if (!moved && !relaid && !fresh) return;
    const viewed = relaid || fresh || moved === CAMERA; // measure afresh (the projection changed)
    if (!viewed && emote) return;
    // The ragdoll swings the hand about its pose: keep clear of everywhere it has hung since it
    // last rested.
    const hold = !viewed && this._held && holding;
    this._held = holding;
    if (holding && moved && !emote) this._restLater();
    if (!this._measure(width, height, hold) && !relaid) return;
    if (relaid) {
      this._key = key;
      this._showStroke(perUnit, ratio);
    }
    this._fit(width, height, tilesRight);
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  /** Colours follow the background; the name is the live region only while the panel is hidden. */
  _decorate() {
    const { settings } = this.app;
    this.el.dataset.bg = settings.background;
    if (settings.ui === false) this.name.setAttribute('aria-live', 'polite');
    else this.name.removeAttribute('aria-live');
  }

  /** Measure afresh once the held hand has not moved for REST ms (no frame is drawn at rest). */
  _restLater() {
    clearTimeout(this._restTimer);
    this._restTimer = setTimeout(() => {
      this._rested = true;
      this.update();
    }, REST);
  }

  /** "STROKE 6 u · 28.9 px", and on a second line the device px when the pixel ratio is not 1. */
  _showStroke(perUnit, ratio) {
    const { settings } = this.app;
    const key = h('span', { class: 'bb-details-key' }, 'Stroke');
    if (settings.outline === false || !(settings.strokeWidth > 0)) {
      this.stroke.replaceChildren(key, ' ', h('span', {}, 'off'));
      return;
    }
    const css = settings.strokeWidth * perUnit;
    const parts = [key, ' ', h('span', {}, `${fmt(settings.strokeWidth)} u`), ' ', h('span', {}, `· ${fmt(css)} px`)];
    if (ratio !== 1) parts.push(h('br'), h('span', { class: 'bb-details-device' }, `${fmt(css * ratio)} px @${fmt(ratio)}x`));
    this.stroke.replaceChildren(...parts);
  }

  /**
   * What changed since the last call: 0 nothing, RIG (the meshes: pose, facing, layout) or CAMERA
   * (orbit, pan, frustum; the rig maybe too). The frustum counts: a frame drawn between a window
   * resize and the stage's resize callback sees the new size with the old frustum.
   */
  _moved() {
    const { camera, rig } = this.app;
    camera.updateMatrixWorld();
    const seen = this._seen;
    let i = 0;
    let moved = 0;
    const see = (value, what) => {
      if (seen[i] !== value) {
        seen[i] = value;
        moved = Math.max(moved, what);
      }
      i++;
    };
    for (const value of camera.matrixWorld.elements) see(value, CAMERA);
    for (const value of camera.projectionMatrix.elements) see(value, CAMERA);
    for (const mesh of rig.meshes) {
      see(mesh.visible ? mesh.geometry.attributes.position.version : -1, RIG);
      for (const value of mesh.matrixWorld.elements) see(value, RIG);
    }
    if (seen.length !== i) {
      seen.length = i;
      moved = CAMERA;
    }
    return moved;
  }

  /**
   * The hand's right edge in each BAND-px row of the stage, through the main camera (every vertex
   * of the posed surface), widened by half the stroke and GAP into this._reach. With `hold` the
   * edge only grows. True when the reach changed.
   */
  _measure(width, height, hold) {
    const { camera, rig, settings } = this.app;
    const rows = Math.ceil(height / BAND);
    if (this._edge.length !== rows) {
      this._edge = new Float32Array(rows);
      this._reach = new Float64Array(rows);
      hold = false;
    }
    const edge = this._edge;
    if (!hold) edge.fill(-Infinity);
    // View space → stage CSS px, through the projection the frame is drawn with (orthographic).
    const pm = camera.projectionMatrix.elements;
    const sx = (width / 2) * pm[0];
    const sy = (height / 2) * pm[5];
    const ox = (width / 2) * (1 + pm[12]);
    const oy = (height / 2) * (1 - pm[13]);
    for (const mesh of rig.meshes) {
      if (!mesh.visible) continue;
      const e = _view.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld).elements;
      const p = mesh.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const y = oy - sy * (e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13]);
        const k = y <= 0 ? 0 : y >= height ? rows - 1 : Math.floor(y / BAND);
        const x = ox + sx * (e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12]);
        if (x > edge[k]) edge[k] = x;
      }
    }
    // Widen by the ink's half width and GAP, across rows too (a square around every point).
    const ink = settings.outline === false ? 0 : Math.max(0, Number(settings.strokeWidth) || 0) / 2;
    const pad = ink * sy + GAP;
    const r = Math.ceil(pad / BAND);
    const reach = this._reach;
    let changed = false;
    for (let k = 0; k < rows; k++) {
      let x = -Infinity;
      for (let j = Math.max(0, k - r), end = Math.min(rows - 1, k + r); j <= end; j++) if (edge[j] > x) x = edge[j];
      x = Math.ceil(x + pad);
      if (reach[k] !== x) {
        reach[k] = x;
        changed = true;
      }
    }
    return changed;
  }

  /** Free width (CSS px) right of the hand and of the small views, over stage rows y0–y1. */
  _free(y0, y1) {
    const { left, right, bottom } = this._bounds;
    if (y1 > bottom) return -Infinity;
    const reach = this._reach;
    let edge = left;
    const last = Math.min(reach.length - 1, Math.floor(y1 / BAND));
    for (let k = Math.max(0, Math.floor(y0 / BAND)); k <= last; k++) if (reach[k] > edge) edge = reach[k];
    return right - edge;
  }

  /**
   * Bottom (stage px) of `items` ({ width, space, br }) set in lines of `lineH` from `y` as the
   * browser will: each line as wide as the hand leaves it, within `column`. NaN when an item
   * fits no line before the hand (the browser would push it down past it).
   */
  _flow(items, y, lineH, column) {
    let room = Math.min(column, this._free(y, y + lineH));
    let used = -1; // -1: nothing on this line yet
    for (const { width, space, br } of items) {
      if (used >= 0 && !br && used + space + width <= room) {
        used += space + width;
        continue;
      }
      if (used >= 0) {
        y += lineH;
        room = Math.min(column, this._free(y, y + lineH));
      }
      if (width > room) return NaN;
      used = width;
    }
    return y + lineH;
  }

  /**
   * The stroke line's parts as flow items, from the widths of its spans. A whole number is
   * counted as if it had a decimal (the mono face: "22 px" as wide as "22.0 px"), so the figures
   * changing through a zoom do not make the fit flicker.
   */
  _strokeItems() {
    const items = [];
    let space = 0;
    let br = false;
    for (const node of this.stroke.childNodes) {
      if (node.nodeName === 'BR') br = true;
      else if (node.nodeType === Node.TEXT_NODE) space = STROKE_SPACE;
      else {
        const text = node.textContent;
        const whole = /\d/.test(text) && !/\.\d/.test(text) ? 2 : 0;
        const width = (node.getBoundingClientRect().width * (text.length + whole)) / Math.max(1, text.length);
        items.push({ width, space, br });
        space = 0;
        br = false;
      }
    }
    return items;
  }

  _fit(width, height, tilesRight) {
    const { el, name } = this;
    const inset = Math.min(width, height) < SMALL_STAGE ? INSET_SMALL : INSET;
    const left = Math.max(inset, tilesRight + GAP);
    const across = Math.max(0, Math.floor(width - inset - left)); // free width right of the tiles
    const column = Math.min(across, COLUMN_MAX);
    Object.assign(this._bounds, { left, right: width - inset, bottom: height - inset });
    el.style.setProperty('--bb-details-inset', `${inset}px`);
    el.style.setProperty('--bb-details-across', `${across}px`);
    el.style.setProperty('--bb-details-column', `${column}px`);

    // Everything back in (no plate), then measured as the browser sets it.
    el.dataset.fit = 'clear';
    this.stroke.hidden = false;
    for (const chip of this.tags.children) chip.hidden = false;
    this.review.hidden = !this._hasReview;
    this.description.hidden = !this._hasDesc;
    const stroke = this._strokeItems();
    const first = this.tags.hidden ? null : this.tags.firstElementChild;
    const chip = first ? [{ width: first.getBoundingClientRect().width + CHIP_MARGIN, space: 0, br: false }] : null;

    // Does a name of `size`, drawn `wide`, clear the hand with room under it for the stroke line
    // (need ≥ 1) and a first tag (need 2)?
    const fits = (size, need, wide) => {
      if (wide > this._free(inset, inset + size * NAME_INK) - 1) return false;
      if (need < 1) return true;
      const below = this._flow(stroke, inset + size * NAME_LEADING + NAME_GAP, STROKE_LINE, column);
      if (need < 2 || !(below > 0)) return below > 0;
      return this._flow(chip, below + TAGS_MARGIN, CHIP_ROW, column) > 0;
    };
    // The largest such size: scanned with the width per px of the sizes measured so far, then
    // checked at its real width (the display face is relatively wider at smaller sizes).
    const largest = snap(clamp(NAME_SHARE * Math.min(width, height), NAME_MIN, NAME_MAX));
    const search = (need) => {
      let perPx = this._nameWidth(MEASURE_SIZE) / MEASURE_SIZE;
      let size = largest;
      for (let tries = 0; tries < 8; tries++) {
        while (size >= NAME_MIN && !fits(size, need, size * perPx)) size -= 0.5;
        if (size < NAME_MIN) return 0;
        const wide = this._nameWidth(size);
        if (fits(size, need, wide)) return size;
        perPx = wide / size;
      }
      return 0;
    };
    // As the room shrinks the name does too, keeping the stroke line and a first tag clear of the
    // hand, down to a readable size; then the tags give way while it stays there, then it shrinks
    // again for the stroke line, and at its minimum the stroke line goes. Never a jump back up.
    const readable = Math.min(largest, NAME_READABLE);
    let size = chip ? search(2) : 0;
    if (size < readable) size = Math.min(search(1), chip ? readable : largest);
    if (!size) size = Math.min(search(0), NAME_MIN);

    if (!size) {
      // No room clear of the hand: small, on a plate; wrapped only on a stage too narrow for it.
      el.dataset.fit = 'over';
      size = NAME_MIN;
      name.style.whiteSpace = this._nameWidth(size) > across - 2 * PLATE_EDGE ? 'normal' : '';
      el.style.setProperty('--bb-details-name', `${size}px`);
      this.shape.hidden = true;
      return;
    }
    name.style.whiteSpace = '';
    el.style.setProperty('--bb-details-name', `${size}px`);
    const top = inset + size * NAME_LEADING + NAME_GAP; // the column's top, in stage px
    this._shapeFloat(top, width - inset - column, column);
    this._drop(top);
  }

  /** Shape the float at the column's top-left like the hand's reach, from stage row `top` down. */
  _shapeFloat(top, left, column) {
    const { shape } = this;
    const reach = this._reach;
    const points = ['0 0'];
    let last = 0;
    let widest = 0;
    let end = 0;
    const from = Math.max(0, Math.floor(top / BAND));
    const to = Math.min(reach.length - 1, Math.floor(this._bounds.bottom / BAND));
    for (let k = from; k <= to; k++) {
      const x = clamp(reach[k] - left, 0, column);
      if (x > 0) end = (k + 1) * BAND - top;
      if (x === last) continue;
      const y = Math.max(0, k * BAND - top);
      points.push(`${last}px ${y}px`, `${x}px ${y}px`);
      last = x;
      widest = Math.max(widest, x);
    }
    shape.hidden = !widest;
    if (!widest) return;
    points.push(`${last}px ${end}px`, `0 ${end}px`);
    shape.style.width = `${widest}px`;
    shape.style.height = `${end}px`;
    shape.style.shapeOutside = `polygon(${points.join(', ')})`;
  }

  /**
   * Hide what the flow pushed down past the hand or the stage's bottom inset, and all that follows
   * it: the stroke line, tags from the first that did not fit, the review line and the description
   * unless each showed whole after every tag (the description after the review line too). `top`: the
   * column's top in stage px.
   */
  _drop(top) {
    const origin = this.app.container.getBoundingClientRect().top;
    const limit = this._bounds.bottom;
    let bottom = top;
    const lands = (rect) => {
      const t = rect.top - origin;
      const b = rect.bottom - origin;
      if (t > bottom + MAX_STEP || b > limit) return false;
      bottom = Math.max(bottom, b);
      return true;
    };
    const strokeIn = [...this.stroke.children].every((part) => part.nodeName === 'BR' || lands(part.getBoundingClientRect()));
    const chips = [...this.tags.children];
    let kept = 0;
    if (strokeIn && !this.tags.hidden) while (kept < chips.length && lands(chips[kept].getBoundingClientRect())) kept++;
    // A paragraph lands whole, in at most `most` lines (a span's box and its text share a line).
    const whole = (el, most) => {
      this._range.selectNodeContents(el);
      const lines = [];
      for (const { top, bottom } of this._range.getClientRects()) {
        const line = lines.find((l) => top < l.bottom && bottom > l.top);
        if (!line) lines.push({ top, bottom });
        else Object.assign(line, { top: Math.min(line.top, top), bottom: Math.max(line.bottom, bottom) });
      }
      return lines.length <= most && lines.every(lands);
    };
    const tagsIn = strokeIn && kept === chips.length;
    const reviewIn = tagsIn && this._hasReview && whole(this.review, REVIEW_LINES);
    const descIn = tagsIn && (reviewIn || !this._hasReview) && this._hasDesc && whole(this.description, DESC_LINES);
    this.stroke.hidden = !strokeIn;
    chips.forEach((chip, i) => {
      chip.hidden = i >= kept;
    });
    this.review.hidden = !reviewIn;
    this.description.hidden = !descIn;
  }

  /** Width (CSS px) of the current name at font `size`, measured once per label and size. */
  _nameWidth(size) {
    const label = this.name.textContent;
    const key = `${size}|${label}`;
    let width = this.widths.get(key);
    if (width === undefined) {
      if (this.widths.size > 400) this.widths.clear();
      this.measure.textContent = label;
      this.measure.style.fontSize = `${size}px`;
      width = this.measure.getBoundingClientRect().width || 0.55 * size * label.length;
      this.widths.set(key, width);
    }
    return width;
  }
}
