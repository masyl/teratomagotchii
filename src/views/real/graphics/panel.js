/**
 * The Graphics screen of the view `real` (docs/BODY.md part 7.5): how fine the picture is, and what of it costs. Made like the menu "Other shapes" (../shapes.js), but it stands
 * aside, so that what is changed can be seen beside it.
 */
import { DEFAULT_ENGINE, ENGINE_NAMES, engineFor } from '../../../render/engine.js';
import { SHARED } from '../../shared/strings.js';
import { STRINGS } from '../strings.js';
import { PPI, PRESETS, SWITCHES, THREE_STEPS, nameOf } from './settings.js';

/** px between the menu and what is under the picture. */
const APART = 8;
/** ms between two looks at how many pictures there were. */
const COUNTS = 1000;

const ME = ".real [data-ui='real-graphics']";
export const GRAPHICS_STYLE = `
${ME} { position: fixed; inset: auto max(10px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) auto; margin: 0; box-sizing: border-box; width: min(370px, calc(100vw - 16px)); max-height: calc(100vh - 20px); max-height: calc(100dvh - 20px); overflow: auto; overscroll-behavior: contain; padding: 0 12px 12px; pointer-events: auto; color: var(--ink); background: var(--ground); border: 2px solid var(--line); font: 13px/1.4 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; }
${ME} header { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; margin: 0 -12px 10px; padding: 6px 6px 6px 12px; background: var(--ground); border-bottom: 2px solid var(--line); }
${ME} h2, ${ME} h3 { font: inherit; margin: 0; }
${ME} h3 { display: flex; justify-content: space-between; gap: 10px; margin: 14px 0 6px; color: var(--soft); }
${ME} h3 span { color: var(--ink); }
${ME} .row.two { grid-template-columns: 1fr 1fr; }
${ME} .row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
${ME} button { font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); min-height: 44px; padding: 6px 8px; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
${ME} header button { min-width: 44px; padding: 0; font-size: 16px; line-height: 1; }
${ME} button:hover { border-color: var(--accent); }
${ME} button[aria-pressed='true'] { background: var(--pressed); border-color: var(--accent); }
${ME} .switch { display: grid; grid-template-columns: 1fr auto; align-items: center; column-gap: 12px; width: 100%; margin-top: 6px; padding: 7px 10px; text-align: left; }
${ME} .switch small { grid-row: 2; font-size: 12px; line-height: 1.3; color: var(--soft); }
${ME} .switch i { grid-area: 1 / 2 / 3 / 3; box-sizing: border-box; width: 42px; height: 24px; padding: 2px; border: 1px solid var(--line); border-radius: 12px; }
${ME} .switch i::before { content: ''; display: block; width: 18px; height: 18px; border-radius: 9px; background: var(--soft); }
${ME} .switch[aria-checked='true'] i { background: var(--pressed); border-color: var(--accent); }
${ME} .switch[aria-checked='true'] i::before { margin-left: 18px; background: var(--accent); }
${ME} .switch:disabled { opacity: 0.45; cursor: default; }
${ME} p { margin: 12px 0; min-height: 1.4em; }
${ME} .why { color: var(--soft); font-size: 12px; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
${ME} .why:empty { display: none; }
${ME} .what { margin: 6px 0 0; font-size: 12px; line-height: 1.3; color: var(--soft); }
${ME} [data-ui='graphics-low-again'] { width: 100%; }
@media (max-width: 480px) { ${ME} { inset: auto 0 0; width: 100%; max-height: 47vh; max-height: 47dvh; padding-bottom: max(12px, env(safe-area-inset-bottom)); border-width: 2px 0 0; } }
`;

function make(tag, { text, ...rest } = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, given] of Object.entries(rest)) node.setAttribute(name, given);
  if (text !== undefined) node.textContent = text;
  node.append(...children);
  return node;
}

/**
 * now(): { choice, adjusts, trouble, size: ppi → [w, h] of the picture, shown: { size, level, engine } | null, drawn: pictures so far, isBusy }; choose(change of the choice), adjust(whether it may by itself).
 * → { opener, list, draw(), close(), stop() }
 */
export function createGraphics({ page, now, choose, adjust }) {
  const [say, shared] = [page.t(STRINGS), page.t(SHARED)];
  const button = (ui, press, rest = {}, children = []) => {
    const node = make('button', { type: 'button', 'data-ui': ui, ...rest }, children);
    if (press) node.addEventListener('click', press);
    return node;
  };
  const list = make('div', { popover: 'auto', role: 'group', 'data-ui': 'real-graphics' });
  const close = () => list.matches(':popover-open') && list.hidePopover();
  const opener = button('real-graphics-open');
  opener.popoverTargetElement = list;

  const title = make('h2');
  const done = button('real-graphics-close', close, {}, ['✕']);
  const choices = (heading, names, prefix, press) => {
    const [head, told] = [make('h3'), make('span')];
    const each = names.map((name) => button(`${prefix}-${name}`, () => press(name)));
    return { heading, head, told, names, each, nodes: [head, make('div', { class: 'row' }, each)] };
  };
  const presets = choices('real.graphics.all', Object.keys(PRESETS), 'graphics', (name) => choose(PRESETS[name]));
  const ppi = choices('real.graphics.ppi', PPI, 'graphics-ppi', (name) => choose({ ppi: name }));
  const models = choices('real.graphics.models', THREE_STEPS, 'graphics-models', (name) => choose({ models: name }));
  const textures = choices('real.graphics.textures', THREE_STEPS, 'graphics-textures', (name) => choose({ textures: name }));
  const lever = (name, press) => {
    const [what, how] = [make('span'), make('small')];
    return { name, what, how, node: button(`graphics-${name}`, press, { class: 'switch', role: 'switch' }, [what, how, make('i')]) };
  };
  const levers = SWITCHES.map((name) => lever(name, () => choose({ [name]: !now().choice[name] })));
  const costs = make('h3');
  const self = lever('adjusts', () => adjust(!now().adjusts));
  const told = make('p', { 'data-ui': 'graphics-now' });
  const why = make('p', { class: 'why', 'data-ui': 'graphics-why' });
  const engines = choices('engine.label', ENGINE_NAMES, 'graphics-engine', (name) => (page.shared.draw(name), draw()));
  engines.nodes[1].classList.add('two');
  const what = make('p', { class: 'what' });
  const drawer = make('p', { class: 'why', 'data-ui': 'graphics-drawer' });
  const low = button('graphics-low-again', () => choose(PRESETS.low));
  list.append(make('header', {}, [title, done]), ...[presets, ppi, models, textures].flatMap(({ nodes }) => nodes), costs, ...levers.map(({ node }) => node), self.node, ...engines.nodes, what, told, drawer, why, low);

  let [before, since, rate, counting] = [0, 0, null, 0];
  function count() {
    const { drawn } = now();
    const at = performance.now();
    rate = drawn < before ? null : Math.round(((drawn - before) / (at - since)) * 1000);
    [before, since] = [drawn, at];
    tell();
  }
  function tell() {
    const { shown, isBusy, trouble } = now();
    const [w, h] = shown?.size ?? [0, 0];
    told.textContent = isBusy ? say('real.graphics.busy') : !shown ? '' : say(rate === null ? 'real.graphics.size' : 'real.graphics.now', { rate, w, h });
    // The view went lower than what was chosen: then it says to where.
    if (shown && !isBusy && shown.isLower) told.textContent += ` · ${say('real.graphics.lower')}`;
    drawer.textContent = shown?.engine ? shared('engine.draws', { name: shown.engine }) : '';
    why.textContent = trouble ? say('real.graphics.trouble', { why: trouble }) : '';
  }
  list.addEventListener('beforetoggle', ({ newState }) => {
    if (newState !== 'open') return clearInterval(counting);
    [before, since, rate] = [now().drawn, performance.now(), null];
    draw();
    return void (counting = setInterval(count, COUNTS));
  });
  list.addEventListener('toggle', ({ newState }) => {
    if (newState === 'open' && document.activeElement === opener) list.querySelector('[aria-pressed="true"]')?.focus();
    if (newState === 'closed' && list.contains(document.activeElement)) document.activeElement.blur();
  });

  function draw() {
    const { choice, adjusts, size } = now();
    const name = nameOf(choice);
    const called = say(`real.graphics.${name}`);
    opener.textContent = say('real.graphics');
    opener.setAttribute('aria-label', say('real.graphics.open', { name: called }));
    title.textContent = say('real.graphics');
    list.setAttribute('aria-label', say('real.graphics'));
    done.title = shared('menu.done');
    done.setAttribute('aria-label', shared('menu.done'));
    const px = size(choice.ppi);
    for (const [part, chosen, word, value] of [
      [presets, name, (one) => say(`real.graphics.${one}`), called],
      [ppi, choice.ppi, (one) => (one === 'screen' ? say('real.graphics.screen') : `${one.toLocaleString(document.documentElement.lang || undefined)}×`), `${px[0]} × ${px[1]}`],
      [models, choice.models, (one) => say(`real.graphics.${one}`), ''],
      [textures, choice.textures, (one) => say(`real.graphics.${one}`), ''],
      [engines, engineFor(page.get('engine')), (one) => shared(`engine.${one}`), ''],
    ]) {
      part.head.replaceChildren((part === engines ? shared : say)(part.heading), part.told);
      part.told.textContent = value;
      part.names.forEach((one, i) => {
        part.each[i].textContent = word(one);
        part.each[i].setAttribute('aria-pressed', one === chosen);
      });
    }
    const chosen = page.get('engine');
    what.textContent = shared(chosen !== DEFAULT_ENGINE && engineFor(chosen) !== chosen ? 'engine.fell' : 'engine.what');
    costs.textContent = say('real.graphics.costs');
    for (const { name: one, what, how, node } of levers) {
      what.textContent = say(`real.graphics.${one}`);
      how.textContent = say(`real.graphics.${one}.what`);
      node.setAttribute('aria-checked', choice[one]);
    }
    // Soft ones are a kind of shadows.
    levers.find((one) => one.name === 'soft').node.disabled = !choice.shadows;
    self.what.textContent = say('real.graphics.adjusts');
    self.how.textContent = say('real.graphics.adjusts.what');
    self.node.setAttribute('aria-checked', adjusts);
    low.textContent = say('real.graphics.again');
    tell();
  }
  return { opener, list, draw, close, stop: () => clearInterval(counting) };
}
