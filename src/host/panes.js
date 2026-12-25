/** Several views of one page, each in a frame of its own, over one game (docs/VIEWS.md part 8). */
const STYLE = `
  .panes { position: absolute; inset: 0; display: grid; gap: 2px; grid-template: 1fr / 1fr 1fr; background: #120f16; }
  .panes[data-count='3'], .panes[data-count='4'] { grid-template: 1fr 1fr / 1fr 1fr; }
  .panes[data-count='3'] > :first-child { grid-row: span 2; }
  @media (orientation: portrait) { .panes[data-count='2'] { grid-template: 1fr 1fr / 1fr; } }
  .panes iframe { display: block; box-sizing: border-box; width: 100%; height: 100%; min-width: 0; min-height: 0; border: 2px solid transparent; }
  .panes iframe[data-active] { border-color: var(--accent); }`;

/** name(id): what a pane is called; marked(): another one has the keys. → { windows, active, select(n), next(), ready } */
export function createPanes({ root, views, name, marked = () => {} }) {
  const style = document.createElement('style');
  style.textContent = STYLE;
  const box = document.createElement('div');
  box.className = 'panes';
  box.dataset.count = views.length;
  const frames = views.map((id, n) => {
    const frame = document.createElement('iframe');
    frame.src = `?view=${encodeURIComponent(id)}&pane=${n}`;
    frame.title = name(id);
    frame.dataset.view = id;
    return frame;
  });
  const loaded = frames.map((frame) => new Promise((resolve) => frame.addEventListener('load', resolve, { once: true })));
  box.append(...frames);
  root.append(style, box);

  let active = 0;
  function mark(n) {
    active = n;
    frames.forEach((frame, i) => frame.toggleAttribute('data-active', i === n));
    marked();
  }
  mark(0);

  return {
    element: box,
    get windows() {
      return frames.map(({ contentWindow }) => contentWindow);
    },
    get active() {
      return active;
    },
    /** The pane that has the keys now. */
    mark,
    /** Gives them to one. */
    select(n) {
      mark(n);
      frames[n].focus();
      frames[n].contentWindow.focus();
    },
    /** Its views are mounted. */
    ready: Promise.all(loaded).then(() => Promise.all(frames.map(({ contentWindow }) => contentWindow.__ttg?.ready))),
  };
}
