import './thumbs.css';
import { thumbPath } from '../render/thumbSpec.js';
import { isRuntimePose } from '../poses/index.js';
import { h } from './dom.js';

/** The brand's pointing hand (the panel mark), drawn plain where a thumbnail file is missing. */
const FALLBACK_PATH =
  'M44,98 L44,22 A8,8 0 0 1 60,22 L60,58 A7.5,7.5 0 0 1 75,58 L75,64 A7,7 0 0 1 89,64 L89,72 A6,6 0 0 1 101,72 L101,100 C101,120 90,131 72,131 L58,131 C45,131 38,125 32,117 L15,95 A7.5,7.5 0 0 1 27,86 Z';

/**
 * Stand-in for a thumbnail that failed to load: a pale outline of the brand hand, at the
 * thumbnails' scale and stroke (THUMB_SPEC: 176 u across, 7 u ink) around the mark's centre.
 */
function fallback() {
  return h('span', {
    class: 'bb-thumb bb-thumb--missing',
    'aria-hidden': 'true',
    html: `<svg viewBox="-30 -16 176 176"><path d="${FALLBACK_PATH}" fill="#FFFFFF" stroke="#16141C" stroke-width="7" stroke-linejoin="round"/></svg>`,
  });
}

function image(src) {
  const img = h('img', {
    class: 'bb-thumb',
    src,
    alt: '',
    width: 64,
    height: 64,
    decoding: 'async',
    draggable: 'false',
  });
  img.addEventListener('error', () => img.replaceWith(fallback()), { once: true });
  return img;
}

/**
 * The thumbnail of a pose or an emote (`kind` 'poses' | 'emotes'): the rendered hand from
 * public/thumbs (npm run thumbs). Decorative, since its button carries the name. If the file is
 * missing (a pose added since the last run), a plain hand outline takes its place. A pose added at
 * runtime (`file: false`, or registered as one: Mine) has no file: its `thumbSrc` (e.g. a data URL)
 * if it has one, else one rendered here (see runtimeThumb), the outline until it is ready.
 */
export function thumbImage(kind, item, { file = true } = {}) {
  if (typeof item.thumbSrc === 'string') return image(item.thumbSrc);
  if (kind !== 'poses' || (file && !isRuntimePose(item.id))) return image(`${import.meta.env.BASE_URL}${thumbPath(kind, item.id)}`);
  const rendered = runtimeThumb(item);
  if (typeof rendered === 'string') return image(rendered);
  const stand = fallback();
  rendered?.then((src) => src && stand.replaceWith(image(src)));
  return stand;
}

// ── runtime poses: rendered in the page ─────────────────────────────────────────────────────────

/** Rendered thumbnails by what they show (facing and joints): a data URL, a Promise while drawing, null if it failed. */
const rendered = new Map();
/** Draws run one after the other, a frame apart, so a page of new tiles never blocks the panel. */
let queue = Promise.resolve();
let thumbnailer = null;
let idle = 0;
/** The renderer (a WebGL context of its own) is let go this long after its last thumbnail (ms). */
const KEEP_RENDERER = 2000;

const keyOf = (pose) =>
  JSON.stringify([pose.root ?? [0, 0, 0], Object.entries(pose.joints ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))]);

/**
 * The thumbnail of a pose added at runtime (Mine): drawn by the Thumbnailer that makes the files
 * (same scale, stroke and centring), once per facing and joints for the page's lifetime. Returns the
 * data URL, a Promise of it while it is drawn, or null when it cannot be drawn (no WebGL).
 */
export function runtimeThumb(pose) {
  const key = keyOf(pose);
  if (rendered.has(key)) return rendered.get(key);
  const pending = (queue = queue.then(() => draw(pose)).then(
    (src) => {
      rendered.set(key, src);
      return src;
    },
    (error) => {
      console.warn(`Thumbnail of "${pose.id}" could not be drawn`, error);
      rendered.set(key, null);
      return null;
    },
  ));
  rendered.set(key, pending);
  return pending;
}

async function draw(pose) {
  await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
  clearTimeout(idle);
  if (!thumbnailer) {
    const { Thumbnailer } = await import('../render/Thumbnailer.js');
    thumbnailer ??= new Thumbnailer();
  }
  try {
    return thumbnailer.pose(pose).dataURL;
  } finally {
    idle = setTimeout(release, KEEP_RENDERER);
  }
}

/** Free the renderer's WebGL context now (not at the next GC): a page holds few of them. */
function release() {
  const t = thumbnailer;
  thumbnailer = null;
  if (!t) return;
  const gl = t.renderer.getContext();
  t.dispose();
  gl.getExtension('WEBGL_lose_context')?.loseContext();
}
