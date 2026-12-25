/**
 * What Toma can say and do now, as real buttons, with the story and what is so (docs/VIEWS.md part 9). A node stays the same one as long as what it stands
 * for is there: neither a finger on its way down, nor the keys, nor a screen reader loses its place when something else changes.
 */
import { is, nameOf, surfaceOf, visible } from '../../game/read.js';
import { monthIn } from '../../story/today.js';
import { wearing } from '../../tattoos/told.js';
import { SHARED } from '../shared/strings.js';
import { createStatus } from '../shared/status.js';
import { groupsOf } from './groups.js';
import { STRINGS, unbroken } from './strings.js';

/** Makes the children of an element these nodes, in this order, and moves none that is in its place already. */
function fill(parent, nodes) {
  const wanted = new Set(nodes);
  for (const child of [...parent.childNodes]) if (!wanted.has(child)) child.remove();
  nodes.forEach((node, i) => parent.childNodes[i] !== node && parent.insertBefore(node, parent.childNodes[i] ?? null));
}

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** ask(sentence): has Toma do it. → { element, draw(state), plan(sentence), key(event), shown() } */
export function createList(page, { ask }) {
  const say = page.t(STRINGS);
  const shared = page.t(SHARED);
  const element = document.createElement('div');
  element.className = 'side';
  const status = createStatus(page);
  /** Every node that is shown, by what it stands for. */
  let nodes = new Map();
  let used = new Map();
  /** Whether the things to look at are laid out. */
  let isOpen = false;
  /** The page of the calendar: whether it is laid out, and a day of the month that it shows, null for that of the date. */
  let isPageOpen = false;
  let month = null;
  let state = null;
  /** What the buttons, and what is so now, were drawn from. */
  let drawn = '';
  let drawnStatus = '';

  /** The node under this name, made at first. attributes: undefined takes one away. */
  function node(id, tag, { text, ...attributes } = {}, children) {
    const found = nodes.get(id) ?? document.createElement(tag);
    used.set(id, found);
    for (const [name, value] of Object.entries(attributes)) {
      if (value === undefined) found.removeAttribute(name);
      else if (found.getAttribute(name) !== String(value)) found.setAttribute(name, value);
    }
    if (text !== undefined && found.textContent !== text) found.textContent = text;
    if (children) fill(found, children);
    return found;
  }
  /** A button that has Toma do this. */
  function deed(sentence, text, thing, attributes = {}) {
    const button = node(`do ${sentence}`, 'button', { type: 'button', 'data-do': sentence, 'data-thing': thing ?? undefined, text, ...attributes });
    button.onclick = () => {
      // Safari gives the keys to no button that is pressed with a pointer.
      button.focus({ preventScroll: true });
      ask(sentence);
    };
    return button;
  }
  const entry = ({ sentence, text, day, thing }) => (day ? pageOpener(day) : deed(sentence, text, thing));
  /** A button that changes what is laid out here, and nothing of the game. */
  function own(id, attributes, change) {
    const button = node(id, 'button', { type: 'button', ...attributes });
    button.onclick = () => {
      button.focus({ preventScroll: true });
      change();
      draw(state, true);
    };
    return button;
  }
  const pageOpener = (text) => own('page opener', { 'data-page': 'open', 'aria-expanded': isPageOpen, 'aria-controls': isPageOpen ? 'told-page' : undefined, text }, () => ([isPageOpen, month] = [!isPageOpen, null]));
  /** The page of a month: a button for each day, those over with a line through them; what is circled; the month before and the one after. */
  function calendarPage() {
    const { title, weekdays, before, after, cells } = monthIn(state.lang, state.time.date, month ?? undefined);
    const days = cells.filter((cell) => cell.own);
    const words = days.filter(({ word }) => word);
    const turn = (way, { id, title: whole, month: text }) => own(`page ${way}`, { 'data-page': way, 'aria-label': whole, text }, () => (month = id));
    const day = ({ day: number, past, today, word, text, sentence }) =>
      deed(sentence, String(number), 'Calendar', { 'aria-label': word ? say('page.day', { day: text, word }) : text, 'aria-current': today ? 'date' : undefined, 'data-past': past ? '' : undefined, 'data-circled': word ? '' : undefined });
    const heads = weekdays.map((letter, i) => node(`page head ${i}`, 'span', { 'aria-hidden': 'true', text: letter }));
    const buttons = days.map(day);
    buttons.forEach((button, i) => (button.style.gridColumnStart = i ? '' : cells.indexOf(days[0]) + 1));
    return node('page', 'div', { id: 'told-page', class: 'page', role: 'group', 'aria-labelledby': 'told-page-title' }, [
      node('page turns', 'div', { class: 'turns' }, [turn('before', before), node('page title', 'span', { id: 'told-page-title', text: title }), turn('after', after)]),
      node('page days', 'div', { class: 'days' }, [...heads, ...buttons]),
      node('page words', 'p', { text: say('page.circled', { days: words.map(({ day: number, word }) => `${number}\u00a0${word}`).join(', ') }) }),
    ]);
  }
  /** A heading and what is under it, which has its name for whoever comes in with the keys. */
  function part(id, level, title, children, attributes = {}) {
    const heading = node(`${id} title`, level, { id: `told-${id}`, text: title });
    return [heading, node(id, 'div', { role: 'group', 'aria-labelledby': heading.id, 'data-group': id, ...attributes }, children)];
  }

  function story({ act }, end) {
    if (act.phase === 'open') return [];
    const done = act.beats.filter((beat) => beat.done).length;
    const beats = act.beats.map((beat) =>
      node(`beat ${beat.name}`, 'li', { 'data-beat': beat.name, 'data-done': beat.done ? '' : undefined }, [
        node(`beat ${beat.name} name`, 'span', { text: beat.text || beat.name }),
        node(`beat ${beat.name} state`, 'span', { class: 'heard', text: ` (${shared(beat.done ? 'beat.done' : 'beat.todo')})` }),
      ]),
    );
    return [
      node('story title', 'h2', { id: 'told-story', text: say('story', { name: act.text || act.story, done, of: act.beats.length }) }),
      node('beats', 'ul', { role: 'list', class: 'beats', 'aria-labelledby': 'told-story' }, beats),
      ...(act.phase === 'epilogue' && act.ending ? [node('ending', 'p', { text: act.ending })] : []),
      ...(end.length ? [node('end', 'div', { class: 'row first' }, end.map(entry))] : []),
    ];
  }

  function group({ id, hand, thing, entries, more }) {
    const name = thing && nameOf(state, thing);
    if (hand) return part(id, 'h3', say(`held.${hand}`, { thing: name }), entries.map(entry), { class: 'row held' });
    if (id === 'here') {
      const things = [...new Set(entries.map((each) => each.thing))];
      const items = things.map((each) => node(`thing ${each}`, 'li', {}, [...entries.filter((one) => one.thing === each).map(entry), ...(isPageOpen && entries.some((one) => one.thing === each && one.day) ? [calendarPage()] : [])]));
      return part(id, 'h3', shared('status.at', { place: surfaceOf(state, state.here) }), [node('things', 'ul', { role: 'list', class: 'things' }, items)]);
    }
    if (id !== 'look') return part(id, 'h3', name ?? say(id), entries.map(entry), { class: 'row' });
    const opener = node('more', 'button', { type: 'button', 'data-more': '', 'aria-expanded': isOpen, 'aria-controls': 'told-more', text: say('more') });
    opener.onclick = () => {
      opener.focus({ preventScroll: true });
      isOpen = !isOpen;
      draw(state, true);
    };
    const others = node('others', 'div', { id: 'told-more', class: 'row others', hidden: isOpen ? undefined : '' }, more.map(entry));
    return part(id, 'h3', say('look'), [node('looks', 'div', { class: 'row' }, [...entries.map(entry), ...(more.length ? [opener] : [])]), others]);
  }

  const buttons = () => [...element.querySelectorAll('button')].filter((button) => button.getClientRects().length);

  /**
   * Where the keys go when the button that had them is gone: to what can be done with the same thing now, else to the one that has taken its place in the
   * same group, else to the one at its height in the whole list.
   */
  function follow({ button, thing, group: id, inGroup, inList }) {
    const all = buttons();
    const near = (list, at) => list[Math.min(at, list.length - 1)];
    const target = all.includes(button) ? button : (thing && all.find((each) => each.dataset.thing === thing)) || near(all.filter((each) => each.closest('[data-group]')?.dataset.group === id), inGroup) || near(all, inList);
    if (!target) return;
    if (document.activeElement !== target) target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest' });
  }

  function draw(next, isForced = false) {
    // Another day is on its own page.
    if (state && state.time.date !== next.time.date) month = null;
    state = next;
    const lang = page.get('lang');
    const now = JSON.stringify([lang, state.lang, visible(state), state.time, state.act]);
    if (now !== drawnStatus) status.draw(state);
    drawnStatus = now;
    const tattoos = wearing(state.tattoos?.on, state.lang, is(state, 'Gotchii is Inside Out'));
    const from = JSON.stringify([lang, state.lang, state.lines, state.actions, state.act, state.here, state.asked, state.hands, state.time.date, page.touch, tattoos]);
    if (from === drawn && !isForced) return;
    drawn = from;

    const button = element.contains(document.activeElement) ? document.activeElement : null;
    const id = button?.closest('[data-group]')?.dataset.group;
    const before = button && { button, thing: button.dataset.thing, group: id, inGroup: buttons().filter((each) => each.closest('[data-group]')?.dataset.group === id).indexOf(button), inList: buttons().indexOf(button) };

    used = new Map();
    const { asked, end, groups } = groupsOf(state);
    const quoted = (text) => unbroken(say('quoted', { text }));
    const all = [
      ...(asked.length ? part('asked', 'h2', say('asked', { place: nameOf(state, state.asked) }), asked.map(entry), { class: 'row first' }) : []),
      ...(state.lines.length ? part('lines', 'h2', say('lines'), state.lines.map(({ name, text }) => deed(`Toma says ${name}.`, quoted(text || name))), { class: 'row first' }) : []),
      ...story(state, end),
      node('do title', 'h2', { text: say('do') }),
      ...groups.flatMap(group),
      node('now title', 'h2', { text: say('now') }),
      status.element,
      ...(tattoos ? [node('tattoos', 'p', { 'data-ui': 'told-tattoos', text: unbroken(tattoos) })] : []),
      ...(page.touch ? [] : [node('keys', 'p', { class: 'keys', text: say('keys') })]),
    ];
    fill(element, all);
    nodes = used;
    // Where another pane has the keys, nothing here takes them.
    if (before && document.hasFocus()) follow(before);
  }

  return {
    element,
    draw,
    /** The button that says this sentence, laid out first when it is not in sight. */
    plan(sentence) {
      const press = [{ click: `.side [data-do=${JSON.stringify(sentence)}]` }, { wait: 'settled' }];
      const button = [...element.querySelectorAll('[data-do]')].find((each) => each.dataset.do === sentence);
      if (button) return [...(button.closest('[hidden]') ? [{ click: '.side [data-more]' }] : []), ...press];
      // A day of the calendar: its page, then its month.
      const day = /^Toma turns Calendar "(.+)"\.$/.exec(sentence)?.[1];
      if (!day || !state.actions.some((action) => action.day)) return null;
      const count = (id) => id.split('-').slice(0, 2).reduce((years, months) => years * 12 + Number(months), 0);
      const way = count(day) - count((isPageOpen && month) || state.time.date);
      return [...(isPageOpen ? [] : [{ click: '.side [data-page="open"]' }]), ...Array(Math.abs(way)).fill({ click: `.side [data-page="${way < 0 ? 'before' : 'after'}"]` }), ...press];
    },
    /** The arrows go from button to button, Home and End to the first and the last → whether it was one of them. From nowhere, any of them goes to the first. */
    key(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
      const all = buttons();
      const at = document.activeElement;
      const isIn = element.contains(at);
      if (!all.length || (!isIn && at !== document.body)) return false;
      const go = (target) => {
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'nearest' });
        return true;
      };
      if (event.key === 'Home') return go(all[0]);
      if (event.key === 'End') return go(all.at(-1));
      const way = ARROWS[event.key];
      if (!way) return false;
      if (!isIn) return go(all[0]);
      const i = all.indexOf(at);
      if (way[0]) return go(all[i + way[0]]);
      // Up and down: the nearest button of the next row that way.
      const box = at.getBoundingClientRect();
      const rows = all.map((button) => ({ button, box: button.getBoundingClientRect() })).filter((each) => (way[1] > 0 ? each.box.top >= box.bottom : each.box.bottom <= box.top));
      const edge = way[1] > 0 ? Math.min(...rows.map((each) => each.box.top)) : Math.max(...rows.map((each) => each.box.top));
      const row = rows.filter((each) => Math.abs(each.box.top - edge) < box.height / 2);
      return go(row.sort((a, b) => Math.abs(a.box.left - box.left) - Math.abs(b.box.left - box.left))[0]?.button);
    },
    shown: status.shown,
  };
}
