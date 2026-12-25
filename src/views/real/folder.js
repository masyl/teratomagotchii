/**
 * The folder of water tattoos over the picture of the view `real` (docs/TATTOOS.md part 4): four pages of six pockets, turned by its buttons, the arrow keys and a
 * swipe. What is in it is the game's (`state.tattoos`); it only shows it, and says that it was looked at.
 */
import { DESIGNS, MOST, PAGES } from '../../game/tattoos.js';
import { SHINES, tattoo } from '../../tattoos/index.js';
import { TATTOOS } from '../../tattoos/strings.js';
import { VISION_MODES } from '../../vision/modes.js';
import { HINTS } from './tattoos/hints.js';

const NAMES = Object.keys(PAGES);
const COLOURS = { beasts: '#2f9e4f', space: '#3b63d6', tough: '#d8362f', sweet: '#d9539b' };
/** A swipe turns the page from this share of its width on, or when it is this fast, px each ms. */
const FAR = 0.22;
const FAST = 0.45;

function make(tag, { text, ...rest } = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, given] of Object.entries(rest)) if (given !== false && given !== undefined) node.setAttribute(name, given === true ? '' : given);
  if (text !== undefined) node.textContent = text;
  node.append(...children);
  return node;
}

/** Some grain, the same each time. */
function grain(g, w, h, count, ink, most) {
  let a = 7;
  const next = () => (a = (a * 16807) % 2147483647) / 2147483647;
  g.fillStyle = ink;
  for (let i = 0; i < count; i++) {
    g.globalAlpha = next() * most;
    g.fillRect(next() * w, next() * h, 1 + next() * 2, 1 + next() * 2);
  }
  g.globalAlpha = 1;
  return next;
}
const picture = (w, h, draw) => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  draw(canvas.getContext('2d'));
  return `url(${canvas.toDataURL('image/jpeg', 0.9)})`;
};
/** Blue vinyl: pressed like leather, a welded edge, pale where it was knocked. */
const cover = () =>
  picture(900, 900, (g) => {
    const light = g.createLinearGradient(0, 0, 900, 900);
    [['#2f6f8f', 0], ['#25597a', 0.45], ['#1b4260', 1]].forEach(([ink, at]) => light.addColorStop(at, ink));
    g.fillStyle = light;
    g.fillRect(0, 0, 900, 900);
    const next = grain(g, 900, 900, 26000, '#0c2436', 0.3);
    grain(g, 900, 900, 16000, '#a9d8ea', 0.16);
    g.strokeStyle = 'rgb(255 255 255 / 0.2)';
    g.lineWidth = 3;
    g.strokeRect(11, 11, 878, 878);
    g.strokeStyle = 'rgb(0 0 0 / 0.34)';
    g.strokeRect(15, 15, 870, 870);
    for (let i = 0; i < 70; i++) {
      const [x, y] = [[next() * 900, next() < 0.5 ? next() * 10 : 890 + next() * 10], [next() < 0.5 ? next() * 9 : 891 + next() * 9, next() * 900]][i % 2];
      g.fillStyle = `rgb(200 220 226 / ${0.1 + next() * 0.25})`;
      g.beginPath();
      const long = 2 + next() * 13;
      // Along the edge that it is on.
      g.ellipse(x, y, i % 2 ? 1 + next() * 2.5 : long, i % 2 ? long : 1 + next() * 2.5, 0, 0, 7);
      g.fill();
    }
  });
/** Thick cream paper, a little yellow at its edge, with the crease of a corner. */
const paperOf = (w, h) =>
  picture(w, h, (g) => {
    g.fillStyle = '#f2e9d6';
    g.fillRect(0, 0, w, h);
    const edge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56);
    edge.addColorStop(0, 'rgb(170 120 60 / 0)');
    edge.addColorStop(1, 'rgb(150 96 44 / 0.3)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    grain(g, w, h, 9000, '#7a5a34', 0.13);
    grain(g, w, h, 6000, '#ffffff', 0.4);
    const k = Math.min(w, h) * 0.07;
    g.strokeStyle = 'rgb(110 80 50 / 0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w - k, h);
    g.lineTo(w, h - k * 1.2);
    g.stroke();
    g.fillStyle = 'rgb(255 250 238 / 0.45)';
    g.beginPath();
    g.moveTo(w - k, h);
    g.lineTo(w, h - k * 1.2);
    g.lineTo(w, h);
    g.fill();
  });

/** A way of seeing as a filter of the browser: the matrix of src/vision/modes.js, for `toma` two fifths of it, as the picture of this view has it. */
function filterOf(mode) {
  const { matrix, saturation } = VISION_MODES[mode];
  const part = mode === 'toma' ? 0.4 : 1;
  const luma = [0, 1, 2].map((c) => [0.2126, 0.7152, 0.0722].reduce((sum, share, r) => sum + share * matrix[r][c], 0));
  return matrix.map((row, r) => [...row.map((v, c) => (1 - part) * (r === c ? 1 : 0) + part * (luma[c] + (v - luma[c]) * saturation)), 0, 0].join(' ')).join(' ') + ' 0 0 0 1 0';
}

/** page: of the view; look(): state.tattoos; seen(): the game is told that nothing is new any more; turned(page): kept; take(id): one is chosen to be put on him, and the folder shut → whether that can be now → { opener, element, … } */
export function createFolder({ page, look, seen, turned, toggled, take }) {
  const say = page.t(TATTOOS);
  const opener = make('button', { type: 'button', class: 'tattoos-open', 'data-ui': 'real-tattoos' });
  opener.addEventListener('click', () => open());
  let box = null;
  let parts = null;
  let at = 0;
  /** What came new since the folder was last closed. */
  let news = new Set();

  function drawOpener() {
    const count = look().fresh.length;
    opener.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.500 2h8.500a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3.500zM2 4.500h2.500M2 8h2.500M2 11.500h2.500"/><path d="M8.800 5.500l.9 1.700 1.900.3-1.400 1.300.4 1.900-1.800-.9-1.700.9.300-1.900-1.300-1.300 1.900-.3z"/></svg>';
    opener.append(say('tattoos'));
    if (count) opener.append(make('b', { text: count }));
    opener.setAttribute('aria-label', count ? say('tattoos.new', { count }) : say('tattoos'));
  }

  // ─── The album ───
  function build() {
    const button = (ui, press, rest) => {
      const node = make('button', { type: 'button', 'data-ui': ui, ...rest });
      node.addEventListener('click', press);
      return node;
    };
    const sheets = NAMES.map((name) => {
      const list = make('ul', { class: 'pockets' });
      const front = make('div', { class: 'front' }, [make('h2'), make('p', { class: 'have' }), list]);
      return make('section', { class: 'sheet', 'data-page': name, style: `--tab: ${COLOURS[name]}` }, [front, make('div', { class: 'behind' })]);
    });
    const stack = make('div', { class: 'stack' }, [...sheets].reverse());
    const tabs = make('div', { class: 'tabs' }, NAMES.map((name, i) => button(`folder-page-${i + 1}`, () => turn(i), { style: `--tab: ${COLOURS[name]}` })));
    const album = make('div', { class: 'album' }, [tabs, stack, ...[0.17, 0.5, 0.83].map((y) => make('i', { class: 'ring', style: `top: ${y * 100}%` }))]);
    album.style.backgroundImage = cover();
    const back = button('folder-back', () => turn(at - 1), {});
    const next = button('folder-next', () => turn(at + 1), {});
    const close = button('folder-close', shut, {});
    [back.textContent, next.textContent, close.textContent] = ['‹', '›', '✕'];
    const words = make('p', { 'data-ui': 'folder-words', 'aria-live': 'polite' });
    const filter = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    filter.setAttribute('width', 0);
    filter.setAttribute('height', 0);
    filter.setAttribute('style', 'position: absolute');
    filter.innerHTML = '<filter id="folder-seen" color-interpolation-filters="sRGB"><feColorMatrix type="matrix"/></filter>';
    box = make('div', { class: 'folder', role: 'dialog', 'aria-modal': 'true', 'data-ui': 'folder', 'data-fast': page.fast }, [filter, album, make('div', { class: 'bar' }, [back, words, next, close])]);
    parts = { sheets, tabs: [...tabs.children], album, stack, back, next, close, words, matrix: filter.querySelector('feColorMatrix'), cell: 0 };
    parts.off = swipe(stack);
    box.addEventListener('pointerdown', (event) => event.target === box && shut());
    box.addEventListener('pointermove', ({ clientX }) => box.style.setProperty('--gleam', (clientX / innerWidth).toFixed(2)));
  }

  /** As large as it can be; on an upright window the pockets stand two by two. */
  function size() {
    if (!box) return;
    const [w, h] = [box.clientWidth, box.clientHeight];
    if (!w || !h) return;
    const across = w > h ? 3 : 2;
    const down = 6 / across;
    const isNarrow = w <= 700;
    // The tabs stand beside it, or over it on a narrow window; under it is the bar.
    const [free, high] = [w - (isNarrow ? 12 : 120), h - (isNarrow ? 118 : 92)];
    const cell = Math.floor(Math.min(290, free / (across * 1.06 + 0.42), high / (down * 1.26 + 0.52)));
    const put = (name, px) => box.style.setProperty(`--${name}`, `${Math.round(px)}px`);
    const [gap, head] = [Math.round(cell * 0.055), Math.round(cell * 0.27)];
    put('cell', cell);
    put('gap', gap);
    put('head', head);
    put('spine', cell * 0.22);
    put('wide', across * cell + (across + 1) * gap);
    put('tall', head + down * Math.round(cell * 1.2) + down * gap + 2);
    box.style.setProperty('--across', across);
    if (cell === parts.cell) return;
    parts.cell = cell;
    const paper = paperOf(across * 260, down * 300);
    parts.sheets.forEach((sheet) => (sheet.firstChild.style.backgroundImage = paper));
    draw();
  }

  function draw() {
    if (!box || !parts.cell) return;
    const { have } = look();
    look().fresh.forEach((id) => news.add(id));
    box.setAttribute('aria-label', say('tattoos.folder'));
    parts.matrix.setAttribute('values', filterOf(page.get('vision')));
    parts.album.style.filter = page.get('vision') === 'full' ? '' : 'url(#folder-seen)';
    const px = Math.round(parts.cell * 0.82 * Math.min(2, devicePixelRatio || 1));
    parts.sheets.forEach((sheet, i) => {
      const [title, count, list] = sheet.firstChild.children;
      const ids = PAGES[NAMES[i]];
      title.textContent = say(`tattoos.page.${NAMES[i]}`);
      count.textContent = `${ids.filter((id) => have[id]).length} / ${ids.length}`;
      list.replaceChildren(...ids.map((id) => {
        const many = have[id] ?? 0;
        const name = say(`tattoos.${id}`);
        const canvas = make('canvas', { width: px, height: px, 'aria-hidden': 'true' });
        const { print, line } = tattoo(id, px);
        canvas.getContext('2d').drawImage(many ? print : line, 0, 0);
        const words = make('p', { text: name, 'aria-hidden': 'true' });
        if (many && SHINES[id]) words.append(make('small', { text: say(`tattoos.${SHINES[id]}`) }));
        const hold = many ? make('button', { type: 'button', class: 'take', 'data-ui': `folder-take-${id}`, 'aria-label': say('tattoos.take', { name }) }) : '';
        // With the keys; a pointer is the page's, which may be on its way to turn (swipe).
        if (many) hold.addEventListener('click', ({ detail }) => detail || choose(id));
        const pocket = make('li', { class: 'pocket', 'data-design': id, 'data-have': many, 'data-more': many > 1, 'aria-label': many ? say('tattoos.pocket', { name, count: many }) : say('tattoos.pocket.none', { name }) }, [
          ...(many ? [make('div', { class: 'card' })] : []), canvas, words, make('div', { class: 'film' }), hold,
          ...(many > 1 ? [make('span', { class: 'many', text: `×${many}`, 'aria-hidden': 'true' })] : []),
          ...(news.has(id) ? [make('span', { class: 'fresh', text: say('tattoos.fresh') })] : []),
        ]);
        return pocket;
      }));
    });
    parts.tabs.forEach((tab, i) => {
      tab.textContent = i + 1;
      tab.setAttribute('aria-label', say('tattoos.at', { page: i + 1, name: say(`tattoos.page.${NAMES[i]}`) }));
    });
    for (const [name, node] of [['back', parts.back], ['next', parts.next], ['close', parts.close]]) {
      node.title = say(`tattoos.${name}`);
      node.setAttribute('aria-label', say(`tattoos.${name}`));
    }
    lie();
  }
  /** How the pages lie, and what is said of the one that is up. */
  function lie() {
    const { have } = look();
    parts.sheets.forEach((sheet, i) => {
      sheet.style.removeProperty('--turn');
      sheet.dataset.at = i < at ? 'turned' : i === at ? 'open' : 'under';
      sheet.toggleAttribute('inert', i !== at);
    });
    parts.tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', i === at));
    [parts.back.disabled, parts.next.disabled] = [at === 0, at === NAMES.length - 1];
    const count = say('tattoos.count', { have: DESIGNS.filter((id) => have[id]).length });
    parts.words.textContent = news.size ? `${say('tattoos.pack', { names: DESIGNS.filter((id) => news.has(id)).map((id) => say(`tattoos.${id}`)).join(', ') })} · ${count}` : count;
    if (isFull()) tellFull();
  }
  /** There is no room left on him: none can be put on before some are washed off. */
  const isFull = () => look().on.length >= MOST;
  function tellFull() {
    parts.words.replaceChildren(make('span', { class: 'hint', style: 'display: inline-block; width: 56px; height: 56px; vertical-align: middle; margin-right: 10px' }), say('tattoos.full'));
    parts.words.firstChild.innerHTML = HINTS.wet;
  }
  /** Out of its pocket and onto him. */
  function choose(id) {
    if (!look().have[id]) return;
    if (isFull()) {
      tellFull();
      if (!page.fast) parts.words.animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], 350);
      return;
    }
    if (!take(id)) parts.words.textContent = say('tattoos.inside');
  }
  function turn(to) {
    const next = Math.min(NAMES.length - 1, Math.max(0, to));
    if (next === at) return lie();
    at = next;
    turned(at + 1);
    return lie();
  }

  /** A finger or the mouse takes the page along; let go, it falls to the nearer side. */
  function swipe(element) {
    let held = null;
    const width = () => element.clientWidth;
    const end = (event) => {
      if (!held || event.pointerId !== held.id) return;
      const { from, sheet, last } = held;
      held = null;
      delete box.dataset.held;
      const by = event.type === 'pointercancel' ? 0 : event.clientX - from;
      const isFast = Math.abs(last.speed) > FAST && Math.sign(last.speed) === Math.sign(by);
      if (sheet) void sheet.offsetWidth;
      if (!sheet && event.type === 'pointerup' && Math.abs(by) < 6) {
        const pocket = document.elementFromPoint(event.clientX, event.clientY)?.closest('.pocket');
        if (pocket) return choose(pocket.dataset.design);
      }
      turn(Math.abs(by) > width() * FAR || (isFast && Math.abs(by) > 24) ? at - Math.sign(by) : at);
    };
    element.addEventListener('pointerdown', (event) => {
      if (held || event.button) return;
      element.setPointerCapture(event.pointerId);
      held = { id: event.pointerId, from: event.clientX, sheet: null, last: { x: event.clientX, time: event.timeStamp, speed: 0 } };
    });
    element.addEventListener('pointermove', (event) => {
      if (!held || event.pointerId !== held.id) return;
      const by = event.clientX - held.from;
      const { x, time } = held.last;
      if (event.timeStamp > time) held.last = { x: event.clientX, time: event.timeStamp, speed: (event.clientX - x) / (event.timeStamp - time) };
      if (Math.abs(by) < 6 && !held.sheet) return;
      box.dataset.held = '';
      const moving = parts.sheets[by < 0 ? at : at - 1];
      if (held.sheet && held.sheet !== moving) lie();
      held.sheet = moving ?? null;
      if (!moving) return;
      const share = Math.min(1, Math.abs(by) / width());
      // The first and the last page only lift a little.
      const most = by < 0 && at === NAMES.length - 1 ? 14 : 168;
      moving.dataset.at = 'open';
      moving.style.setProperty('--turn', `${by < 0 ? -share * most : -168 * (1 - share)}deg`);
    });
    element.addEventListener('pointerup', end);
    element.addEventListener('pointercancel', end);
  }

  // ─── Open and shut ───
  function open(asked) {
    if (box) return;
    const hadKeys = document.activeElement === opener;
    news = new Set(look().fresh);
    const first = DESIGNS.findIndex((id) => news.has(id));
    if (asked) at = asked - 1;
    else if (first >= 0) at = Math.floor(first / 6);
    build();
    toggled(box);
    size();
    if (news.size) seen();
    if (hadKeys) parts.close.focus();
  }
  function shut() {
    if (!box) return;
    const hadKeys = box.contains(document.activeElement);
    const old = box;
    box = parts = null;
    news = new Set();
    old.remove();
    toggled(null);
    if (hadKeys) opener.focus();
  }

  const KEYS = { ArrowRight: () => turn(at + 1), ArrowLeft: () => turn(at - 1), PageDown: () => turn(at + 1), PageUp: () => turn(at - 1), Home: () => turn(0), End: () => turn(NAMES.length - 1), Escape: shut, KeyT: shut };
  return {
    opener,
    open,
    shut,
    size,
    /** Where one left it: 1 … 4. */
    set page(to) {
      if (to >= 1 && to <= NAMES.length) at = to - 1;
    },
    get isOpen() {
      return box !== null;
    },
    draw() {
      drawOpener();
      const isNew = box && look().fresh.length > 0;
      draw();
      // A pack that came while it is open is seen at once.
      if (isNew) seen();
    },
    /** While it is open the keys are its own; the page's (L, V, O) are not asked here. */
    key(event) {
      const press = KEYS[event.code] ?? (/^[1-4]$/.test(event.key) ? () => turn(Number(event.key) - 1) : null);
      if (press && !event.repeat) press();
      return Boolean(press);
    },
    /** For the checks: what it shows. */
    get now() {
      return box && { page: at + 1, name: NAMES[at], have: Object.fromEntries([...parts.sheets[at].querySelectorAll('.pocket')].map((one) => [one.dataset.design, Number(one.dataset.have)])), fresh: [...news] };
    },
  };
}
