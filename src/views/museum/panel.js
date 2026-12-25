import { make } from '../editor/panel.js';
import { LIGHTS } from './stage.js';

/** The bar and the card of the museum. It holds nothing: what is so is asked, and what is pressed is told. */

/** So many finds at the most. */
const MOST = 8;
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * say; menu: the page's; exhibits; themes: [{ id, name(), first }]; now(): { exhibit, index, state, light, near, isTurned, isHands, facts: [line, …], real: 3D realism is on, wait: what is said over the picture }.
 * → { element, glass, draw(), free() }
 */
export function createPanel({ say, lang, menu, exhibits, themes, now, go, step, light, near, upright, be, hands, real }) {
  const button = (ui, press, more = {}) => make('button', { type: 'button', 'data-ui': ui, on: { click: () => (press(), document.activeElement?.blur()) }, ...more });
  const glass = make('div', { class: 'glass', 'data-ui': 'museum-table' });

  const select = make('select', { class: 'themes', 'data-ui': 'museum-themes', on: { change: () => (go(select.value), select.blur()) } });
  const input = make('input', { type: 'search', 'data-ui': 'museum-search', autocomplete: 'off', spellcheck: 'false', on: { input: () => find(), focus: () => find() } });
  const finds = make('div', { hidden: true });
  const search = make('div', { class: 'find' }, [input, finds]);
  const lights = LIGHTS.map((id) => button(`museum-light-${id}`, () => light(id)));
  const realism = button('museum-real', () => real(!now().real), { class: 'realism' });
  const top = make('div', { class: 'top' }, [menu, select, search, make('div', { class: 'lights', role: 'group' }, lights), realism]);

  const name = make('h2');
  const lines = make('div');
  const states = make('div', { class: 'states', role: 'group' });
  const before = button('museum-before', () => step(-1), { class: 'step', text: '‹' });
  const next = button('museum-next', () => step(1), { class: 'step', text: '›' });
  const take = button('museum-take', () => hands(!now().isHands), { class: 'take' });
  const nearer = button('museum-near', () => near(!now().near));
  const back = button('museum-upright', upright);
  const card = make('section', { class: 'card' }, [before, make('div', { class: 'what' }, [name, lines]), next, states, make('div', { class: 'does' }, [take, nearer, back])]);
  const told = make('p', { class: 'unseen', role: 'status' });
  const labels = make('div', { class: 'labels', 'aria-hidden': 'true' });
  const note = make('p', { class: 'note', role: 'status', hidden: true });
  const element = make('main', { class: 'museum' }, [glass, labels, note, top, card, told]);

  // Its keys are its own while something is written.
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') finds.querySelector('button')?.click();
    if (event.key === 'Escape') shut();
    event.stopPropagation();
  });
  search.addEventListener('focusout', ({ relatedTarget }) => search.contains(relatedTarget) || (finds.hidden = true));
  finds.addEventListener('pointerdown', (event) => event.preventDefault());
  function shut() {
    input.value = '';
    finds.hidden = true;
    input.blur();
  }
  /** By its name in either language, or its id; first those that begin so. */
  function find() {
    const word = plain(input.value.trim());
    finds.hidden = !word;
    if (!word) return;
    const rank = ({ id, name: { en, fr } }) => {
      const all = [en, fr, id].map(plain);
      if (all.some((text) => text.startsWith(word))) return 0;
      if (all.some((text) => text.includes(` ${word}`) || text.includes(`-${word}`))) return 1;
      return all.some((text) => text.includes(word)) ? 2 : 3;
    };
    const found = exhibits.map((each) => [rank(each), each]).filter(([r]) => r < 3).sort(([a], [b]) => a - b).slice(0, MOST);
    finds.replaceChildren(...(found.length ? found.map(([, { id, name: names }]) => button(`museum-find-${id}`, () => (shut(), go(id)), { text: names[lang()] })) : [make('p', { text: say('museum.search.none') })]));
  }

  let shown = '';
  function draw() {
    const { exhibit, index, state, light: lit, near: isNear, isTurned, isHands, facts, real: isReal, wait } = now();
    const other = lang() === 'en' ? 'fr' : 'en';
    element.toggleAttribute('data-hands', isHands);
    name.replaceChildren(exhibit.name[lang()], make('small', { text: exhibit.name[other], lang: other }));
    lines.replaceChildren(...facts.map((text) => make('p', { text })));
    const key = [exhibit.id, lang()].join();
    if (key !== shown) {
      shown = key;
      states.replaceChildren(...exhibit.states.map((each) => button(`museum-state-${each.id}`, () => be(each), { text: say(each.label ?? `state.${each.id}`) })));
      told.textContent = `${exhibit.name[lang()]}, ${say('museum.count', { n: index + 1, all: exhibits.length })}`;
    }
    [...states.children].forEach((node, i) => node.setAttribute('aria-pressed', exhibit.states[i] === state));
    take.textContent = say(isHands ? 'museum.back' : 'museum.take');
    take.hidden = !isHands && (!exhibit.canTake || Boolean(isReal));
    realism.textContent = say('museum.real');
    realism.setAttribute('aria-pressed', Boolean(isReal));
    note.textContent = wait ?? '';
    note.hidden = !wait;
    nearer.textContent = say(isNear ? 'museum.far' : 'museum.near');
    nearer.setAttribute('aria-pressed', isNear);
    nearer.hidden = isHands;
    back.textContent = say('museum.upright');
    back.hidden = !isTurned || isHands;
    lights.forEach((node, i) => ((node.textContent = say(`museum.light.${LIGHTS[i]}`)), node.setAttribute('aria-pressed', LIGHTS[i] === lit)));
    lights[0].parentNode.setAttribute('aria-label', say('museum.light'));
    states.setAttribute('aria-label', say('museum.states'));
    input.placeholder = say('museum.search');
    input.setAttribute('aria-label', say('museum.search'));
    glass.setAttribute('aria-label', say('museum.table'));
    before.setAttribute('aria-label', say('museum.before'));
    next.setAttribute('aria-label', say('museum.next'));
    select.setAttribute('aria-label', say('museum.themes'));
    if (select.dataset.lang !== lang()) {
      select.dataset.lang = lang();
      select.replaceChildren(...themes.map(({ id, title, first }) => make('option', { value: first, 'data-theme': id, text: title() })));
    }
    select.value = themes.find(({ id }) => id === exhibit.theme).first;
  }

  /** px of the window that are covered from the top and from the bottom. Measured once for a size and a card: it is asked in every frame. */
  let [room, asked] = [{ top: 0, bottom: 0 }, true];
  new ResizeObserver(() => (asked = true)).observe(card);
  new ResizeObserver(() => (asked = true)).observe(element);
  new ResizeObserver(() => (asked = true)).observe(top);
  function free() {
    if (asked) room = { top: top.getBoundingClientRect().bottom + 4, bottom: innerHeight - card.getBoundingClientRect().top };
    asked = false;
    return room;
  }
  /** Words on the table where the picture has no cards of its own: [{ id, text, x, y (px), isMissing }]. */
  const cards = new Map();
  function label(list) {
    for (const [id, node] of cards) if (!list.some((one) => one.id === id)) (node.remove(), cards.delete(id));
    for (const { id, text, x, y, isMissing } of list) {
      if (!cards.has(id)) cards.set(id, labels.appendChild(make('span')));
      const node = cards.get(id);
      if (node.textContent !== text) node.textContent = text;
      node.toggleAttribute('data-missing', Boolean(isMissing));
      node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
    }
  }
  return { element, glass, draw, free, label };
}
