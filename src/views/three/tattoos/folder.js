/**
 * The folder of water tattoos in the pixel 3D (docs/TATTOOS.md part 8): the same four pages of six as in the view `real`, in the game's own pixels. It is one of the HUD's
 * menus (src/ui/Hud.js), so that one is open at a time, Escape and a press beside it shut it, and the room gets nothing of it.
 */
import { DESIGNS, MOST, PAGES } from '../../../game/tattoos.js';
import { COLOURS, DOES, GRID, pixelsOf } from '../../../tattoos/pixels.js';
import { icon } from '../../../ui/icons.js';
import { seen } from '../../shared/vision.js';
import { hintOf } from './hints.js';

const NAMES = Object.keys(PAGES);
const TABS = { beasts: '#2f9e4f', space: '#3b63d6', tough: '#d8362f', sweet: '#d9539b' };
const INKS = { cover: '#2f6f8f', page: '#f2e9d6', card: '#fffaf0', edge: '#cfc4ae', word: '#2b2533', pale: '#8d8478', ring: '#c2c6ce', fresh: '#ffd23f' };
/** Pockets across, whichever way they are largest; CSS px of one pixel of a picture. */
const ACROSS = [3, 2, 6];
const SCALES = [9, 6, 3];
/** What is round the pictures, CSS px: of a pocket, of the whole. */
const POCKET = [18, 60];
const ROUND = [66, 150];
/** A finger or the mouse that goes so far turns the page, px. */
const SWIPE = 40;

const make = (tag, given = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(given)) node.setAttribute(name, value);
  node.append(...children);
  return node;
};

/** say: the words; take(id, event): one is chosen → null, or the key of why not. */
export function createFolder(game, { say, take }) {
  const { hud, link, page, settings } = game;
  const look = () => link.state.tattoos;
  let at = 0;
  let news = new Set();
  /** What is said instead of the count: a key, until the page is turned. */
  let told = null;
  let isOpen = false;

  const button = (ui, press, ...inside) => {
    const node = make('button', { type: 'button', 'data-ui': ui }, ...inside);
    node.addEventListener('click', press);
    return node;
  };
  const tabs = NAMES.map((_, i) => button(`folder-page-${i + 1}`, () => turn(i), String(i + 1)));
  const close = button('folder-close', () => hud.setMenu(null), icon('close'));
  const title = make('h2');
  const pockets = make('ul', { class: 'pockets' });
  const back = button('folder-back', () => turn(at - 1), icon('before'));
  const next = button('folder-next', () => turn(at + 1), icon('after'));
  const words = make('p', { 'data-ui': 'folder-words', role: 'status' });
  const album = make('div', { class: 'album pop' }, make('header', {}, make('div', { class: 'tabs' }, ...tabs), close), make('div', { class: 'leaf' }, title, pockets), make('footer', {}, back, words, next));
  const box = make('div', { class: 'tattoo-folder', role: 'dialog', 'data-ui': 'folder', hidden: '' }, album);
  document.querySelector('#hud').append(box);
  hud.menuBoxes.tattoos = box;
  // Shown and drawn as everything of the HUD is: when it is new.
  hud.bindings.bar.push(
    { get: () => hud.menu === 'tattoos', put: toggle },
    { get: () => (isOpen ? [JSON.stringify(look().have), look().fresh.length, look().on.length, page.get('lang'), page.get('vision'), innerWidth, innerHeight, at, told].join() : ''), put: (key) => key && draw() },
  );

  function toggle(to) {
    box.hidden = !to;
    if (to === isOpen) return;
    isOpen = to;
    told = null;
    news = new Set(to ? look().fresh : []);
    if (!to) return;
    const first = DESIGNS.findIndex((id) => news.has(id));
    if (first >= 0) at = Math.floor(first / 6);
    if (look().on.length >= MOST) told = 'tattoos.full';
  }
  function turn(to) {
    if (!PAGES[NAMES[to]]) return;
    at = to;
    told = null;
    settings.set('folder', at + 1);
    hud.refresh();
  }
  function choose(id, event) {
    told = look().on.length >= MOST ? 'tattoos.full' : take(id, event);
    hud.refresh();
  }

  /** The picture of one as it is on the paper; one that is not there is only its outline. */
  function picture(id, scale, has) {
    const vision = page.get('vision');
    const canvas = make('canvas', { width: GRID, height: GRID, style: `width: ${GRID * scale}px; height: ${GRID * scale}px` });
    const g = canvas.getContext('2d');
    const all = pixelsOf(id);
    all.forEach((row, y) => [...row].forEach((ink, x) => {
      const isEdge = ink !== '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (all[y + dy]?.[x + dx] ?? '.') === '.');
      if (has ? ink === '.' : !isEdge) return;
      g.fillStyle = seen(has ? COLOURS[ink] : INKS.edge, vision);
      g.fillRect(x, y, 1, 1);
    }));
    return canvas;
  }

  function draw() {
    const { have } = look();
    look().fresh.forEach((id) => news.add(id));
    if (look().fresh.length) link.control('tattoos', 'seen');
    const vision = page.get('vision');
    for (const [name, hex] of Object.entries(INKS)) box.style.setProperty(`--${name}`, seen(hex, vision));
    const [w, h] = [innerWidth, innerHeight];
    const fits = (across, scale) => ROUND[0] + across * (GRID * scale + POCKET[0]) <= w && ROUND[1] + (6 / across) * (GRID * scale + POCKET[1]) <= h;
    const [across, scale] = SCALES.flatMap((s) => ACROSS.map((a) => [a, s])).find(([a, s]) => fits(a, s)) ?? [2, 3];
    pockets.style.gridTemplateColumns = `repeat(${across}, ${GRID * scale + POCKET[0]}px)`;
    const name = NAMES[at];
    box.setAttribute('aria-label', say('tattoos.folder'));
    title.textContent = say('tattoos.at', { page: at + 1, name: say(`tattoos.page.${name}`) });
    pockets.replaceChildren(...PAGES[name].map((id) => {
      const many = have[id] ?? 0;
      const called = say(`tattoos.${id}`);
      const inside = [picture(id, scale, many > 0), make('span', { class: 'name' }, called)];
      const does = many && Object.entries(DOES).find(([letter]) => pixelsOf(id).some((row) => row.includes(letter)))?.[1];
      if (does) inside[1].append(make('small', {}, say(`tattoos.${does}`)));
      if (many > 1) inside.push(make('b', { class: 'many' }, `×${many}`));
      if (news.has(id)) inside.push(make('b', { class: 'fresh' }, say('tattoos.fresh')));
      const hold = many ? make('button', { type: 'button', 'data-ui': `folder-take-${id}`, 'aria-label': say('tattoos.take', { name: called }) }, ...inside) : make('div', { 'aria-label': say('tattoos.pocket.none', { name: called }) }, ...inside);
      if (many) hold.addEventListener('click', (event) => !isSwiped && choose(id, event));
      return make('li', { 'data-design': id, 'data-have': many }, hold);
    }));
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-pressed', i === at);
      tab.style.setProperty('--tab', seen(TABS[NAMES[i]], vision));
      tab.setAttribute('aria-label', say('tattoos.at', { page: i + 1, name: say(`tattoos.page.${NAMES[i]}`) }));
    });
    [back.disabled, next.disabled] = [at === 0, at === NAMES.length - 1];
    for (const [key, node] of [['back', back], ['next', next], ['close', close]]) for (const what of ['title', 'aria-label']) node.setAttribute(what, say(`tattoos.${key}`));
    const count = say('tattoos.count', { have: DESIGNS.filter((id) => have[id]).length });
    words.textContent = told ? say(told) : news.size ? `${say('tattoos.pack', { names: DESIGNS.filter((id) => news.has(id)).map((id) => say(`tattoos.${id}`)).join(', ') })} · ${count}` : count;
    if (told === 'tattoos.full') words.prepend(hintOf('wet', { vision, fast: page.fast, scale: 2 }));
  }

  // A swipe turns the page.
  let from = null;
  let isSwiped = false;
  album.addEventListener('pointerdown', ({ clientX }) => ([from, isSwiped] = [clientX, false]));
  addEventListener('pointerup', ({ clientX }) => {
    if (from === null || !isOpen) return;
    const by = clientX - from;
    from = null;
    isSwiped = Math.abs(by) > SWIPE;
    if (isSwiped) turn(at - Math.sign(by));
  });
  const KEYS = { ArrowRight: () => turn(at + 1), ArrowLeft: () => turn(at - 1) };
  // Before the hands' keys, and those that look aside.
  addEventListener('keydown', (event) => {
    if (!isOpen || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const press = KEYS[event.code] ?? (/^(?:Digit|Numpad)[1-4]$/.test(event.code) ? () => turn(Number(event.code.at(-1)) - 1) : null);
    if (!press) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    press();
  }, true);

  return {
    /** page: 1 … 4, or where one left it. */
    open(to = settings.get('folder')) {
      if (PAGES[NAMES[to - 1]]) at = to - 1;
      hud.setMenu('tattoos');
    },
    tell(key) {
      told = key;
      hud.refresh();
    },
    get isOpen() {
      return isOpen;
    },
  };
}
