import { make } from '../editor/panel.js';
import { LIGHTS } from '../museum/stage.js';

/** The bar and the two boxes of the zoo. It holds nothing but which box is open: what is so is asked (`now`), and what is pressed is told. */

/**
 * now(): { stage: a row of stages.js, light, weather: one of `weathers` or null where nothing of it is seen, wet, inside, tries: [{ id, en, fr }], done: a Set of their ids, things: [{ id, name }], others: [{ id, name }], tools: [{ id, name, isHeld }], isFull, body: one of `bodies`, real: 3D realism is on, wait: what is said while it is not there yet, or null }.
 * → { element, draw() }
 */
export function createPanel({ say, lang, menu, stages, now, go, step, again, light, wet, inside, add, away, tool, blow, weathers, isRoomy, moved, bodies, become, real }) {
  const button = (ui, press, more = {}) => make('button', { type: 'button', 'data-ui': ui, on: { click: () => (press(), document.activeElement?.blur()) }, ...more });
  const before = button('zoo-before', () => step(-1), { class: 'step', text: '‹' });
  const next = button('zoo-next', () => step(1), { class: 'step', text: '›' });
  const select = make('select', { 'data-ui': 'zoo-stages', on: { change: () => (go(select.value), select.blur()) } });
  const restart = button('zoo-again', again, { class: 'wide' });
  /** 'tries', 'more' or null. */
  let open = isRoomy ? 'tries' : null;
  const unfold = (which) => () => ((open = open === which ? null : which), draw());
  const tries = button('zoo-tries', unfold('tries'), { class: 'wide' });
  const more = button('zoo-more', unfold('more'), { class: 'wide' });
  const realism = button('zoo-real', () => real(!now().real), { class: 'wide' });
  const top = make('div', { class: 'top' }, [menu, before, select, next, restart, tries, more, realism]);
  const wait = make('p', { class: 'wait', role: 'status', 'data-ui': 'zoo-wait' });

  const list = make('ul');
  const less = make('p', { class: 'note' });
  const triesBox = make('section', { class: 'box', 'data-ui': 'zoo-tries-box' }, [list, less]);
  const [toolsTitle, lightTitle, himTitle, hereTitle] = Array.from({ length: 4 }, () => make('h3'));
  const toolsRow = make('div', { class: 'row' });
  const lights = LIGHTS.map((id) => button(`zoo-light-${id}`, () => light(id)));
  const skyTitle = make('h3');
  const skies = weathers.map((id) => button(`zoo-sky-${id}`, () => blow(id)));
  const skyRow = make('div', { class: 'row' }, skies);
  const isWet = button('zoo-wet', () => wet(!now().wet));
  const isInside = button('zoo-inside', () => inside(!now().inside));
  const shape = make('select', { 'data-ui': 'zoo-body', on: { change: () => (shape.blur(), become(shape.value)) } });
  const here = make('div', { class: 'row' });
  const others = make('select', { 'data-ui': 'zoo-add', on: { change: () => (add(others.value), others.blur()) } });
  const note = make('p', { class: 'note', role: 'status' });
  const moreBox = make('section', { class: 'box', 'data-ui': 'zoo-more-box' }, [toolsTitle, toolsRow, himTitle, make('div', { class: 'row' }, [isWet, isInside, shape]), lightTitle, make('div', { class: 'row' }, lights), skyTitle, skyRow, hereTitle, here, make('div', { class: 'row', style: 'margin-top: 6px' }, [others]), note]);
  const element = make('main', { class: 'zoo' }, [top, triesBox, moreBox, wait]);
  new ResizeObserver(() => moved(Math.round(top.getBoundingClientRect().bottom))).observe(top);

  let [listed, stood] = ['', ''];
  function draw() {
    const { stage, light: lit, weather, wet: w, inside: i, tries: rows, done, things, others: free, tools, isFull, body, real: isReal, wait: words } = now();
    const its = lang();
    element.dataset.stage = stage.id;
    const key = [its, stage.id, ...rows.map(({ id }) => id)].join();
    if (key !== listed) {
      listed = key;
      select.replaceChildren(...stages.map(({ id, name }, n) => make('option', { value: id, text: `${n + 1}. ${name[its]}` })));
      list.replaceChildren(...rows.map((row) => make('li', { 'data-try': row.id, text: row[its] })));
      for (const [node, word] of [[before, 'before'], [next, 'next'], [select, 'stages']]) node.setAttribute('aria-label', say(`zoo.${word}`));
      restart.textContent = say('zoo.again');
      realism.textContent = say('zoo.real');
      less.textContent = say('zoo.real.less');
      shape.replaceChildren(...bodies.map((id) => make('option', { value: id, text: say(`zoo.body.${id}`) })));
      shape.setAttribute('aria-label', say('zoo.body'));
      more.textContent = say('zoo.more');
      isWet.textContent = say('zoo.wet');
      isInside.textContent = say('zoo.inside');
      lights.forEach((node, n) => (node.textContent = say(`zoo.light.${LIGHTS[n]}`)));
      skies.forEach((node, n) => (node.textContent = say(`zoo.sky.${weathers[n]}`)));
      for (const [node, word] of [[toolsTitle, 'tools'], [lightTitle, 'light'], [himTitle, 'him'], [hereTitle, 'here'], [skyTitle, 'sky']]) node.textContent = say(`zoo.${word}`);
    }
    select.value = stage.id;
    shape.value = body;
    realism.setAttribute('aria-pressed', isReal);
    wait.textContent = words ?? '';
    wait.hidden = !words;
    less.hidden = !isReal;
    for (const node of list.children) node.toggleAttribute('data-done', done.has(node.dataset.try));
    tries.textContent = `${say('zoo.tries')} ${rows.filter(({ id }) => done.has(id)).length}/${rows.length}`;
    const what = [its, ...things.map(({ id }) => id), '|', ...tools.map(({ id, isHeld }) => id + isHeld)].join();
    if (what !== stood) {
      stood = what;
      here.replaceChildren(...things.map(({ id, name }) => button(`zoo-away-${id}`, () => away(id), { text: `${name} ×`, 'aria-label': say('zoo.away', { name }) })));
      others.replaceChildren(make('option', { value: '', text: say('zoo.add') }), ...free.map(({ id, name }) => make('option', { value: id, text: name })));
      toolsRow.replaceChildren(...tools.map(({ id, name, isHeld }) => button(`zoo-tool-${id}`, () => tool(id), { text: name, 'aria-pressed': String(isHeld) })));
    }
    others.value = '';
    toolsRow.hidden = toolsTitle.hidden = !tools.length;
    note.textContent = isFull ? say('zoo.full') : '';
    note.hidden = !isFull;
    isWet.setAttribute('aria-pressed', w);
    isInside.setAttribute('aria-pressed', i);
    skyRow.hidden = skyTitle.hidden = !weather;
    skies.forEach((node, n) => node.setAttribute('aria-pressed', weathers[n] === weather));
    lights.forEach((node, n) => node.setAttribute('aria-pressed', LIGHTS[n] === lit));
    for (const [node, box, id] of [[tries, triesBox, 'tries'], [more, moreBox, 'more']]) {
      node.setAttribute('aria-expanded', open === id);
      box.hidden = open !== id;
    }
  }
  return { element, draw };
}
