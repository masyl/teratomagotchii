/**
 * Whether the window is COMPACT: a phone, upright or sideways, or a small pane (ARCHITECTURE §11). The bar is one row then, what does not fit in it
 * is in a drawer, and the story folds more. The same words stand in the style sheets: `(max-width: 720px), (max-height: 480px)`.
 */
const WIDTH = 720;
const HEIGHT = 480;

/** For a window of these CSS px. */
export const isCompact = (width, height) => width <= WIDTH || height <= HEIGHT;

const query = matchMedia(`(max-width: ${WIDTH}px), (max-height: ${HEIGHT}px)`);
const heard = [];
let is = query.matches;

export const compact = {
  get on() {
    return is;
  },
  /** fn(on): called now, and each time it changes (a phone that is turned, a pane that is opened beside it). */
  watch(fn) {
    heard.push(fn);
    fn(is);
  },
  /** Once a frame, so that nothing is drawn in between. */
  check() {
    if (query.matches === is) return;
    is = query.matches;
    for (const fn of heard) fn(is);
  },
};
query.addEventListener('change', compact.check);

/** A node that is in the page and that lives in `small` while the window is compact: it moves, there is only one of it. Without `small` it stays. */
export function twoHomes(node, small) {
  if (!small) return;
  const here = document.createComment('');
  node.before(here);
  compact.watch((on) => (on ? small.append(node) : here.after(node)));
}
