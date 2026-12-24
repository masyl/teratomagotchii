/**
 * View 4: a small plastic device with a screen of liquid crystal (docs/VIEWS.md part 12). The dial chooses a thing, Select what to do with it, Do does it;
 * what is said comes out of its speaker as bubbles beside it. It keeps nothing of the game: where the dial stands, what Select chose, what was taken last.
 */
import { can, is, nameOf } from '../../game/read.js';
import { createStatus } from '../shared/status.js';
import { bubblesOf, createBubbles, opening } from './bubbles.js';
import { createDots } from './dots.js';
import { fit } from './fit.js';
import { UNDER } from './icons.js';
import { make } from './make.js';
import { deedOf, deedsOf, iconOf, lookAt, planOf, putDown, targetsOf, TOMA } from './model.js';
import { drawScene, isLong, lasts } from './scene.js';
import { createShell, inkOf, paint } from './shell.js';
import { createSounds } from './sounds.js';
import { STRINGS } from './strings.js';
import { STYLE } from './style.js';

/** Two pictures a second; a name that is too long goes on a dot this often; what a deed looks like, so many pictures a second. */
const BEAT = 500;
const SCROLL = 110;
const STEP = 1000 / 14;
export async function mount({ root, link, page }) {
  const say = page.t(STRINGS);
  const sounds = createSounds(page);
  const menu = page.menu();
  const bubbles = createBubbles({ say, onLine: (name) => press('line', () => ask(`Toma says ${name}.`)) });
  const shell = createShell({ page, say, menu, on: { select, do: act, back, look, next: () => turn(1), previous: () => turn(-1), turn } });
  /** What is so now in words, for who cannot see the dots. */
  const status = createStatus(page);
  status.element.classList.add('unseen');
  const box = make('main', { class: 'lcd-view', ...(page.fast && { 'data-fast': '' }) }, [bubbles.note, make('div', { class: 'stand' }, [shell.element]), bubbles.element, status.element]);
  root.append(make('style', { text: STYLE }), box);
  // A press with a pointer leaves the keys where they were: the device's own keys go on working.
  box.addEventListener('mousedown', (event) => !event.target.closest('[data-ui="page-menu-list"]') && event.preventDefault());
  const dots = createDots(shell.canvas, { now: page.fast });

  await link.ready;
  let state = link.state;
  /** Where the dial stands, what Select chose (null: the first deed), what was taken, the last one last. */
  const ui = { target: targetsOf(state).includes('Gotchii') ? 'Gotchii' : TOMA, chosen: null, held: [state.hands.left, state.hands.right].filter(Boolean) };
  /** The deed that is being shown: { name, start, hand, before, thing }, or null. */
  let deed = null;
  let painter = null;
  const sent = new Set();

  // ─── What is shown ───

  let clock = performance.now();
  function drawDots() {
    const t = deed ? (clock - deed.start) / lasts(deed.name) : 0;
    painter = drawScene({ state, target: ui.target, beat: page.fast ? 0 : Math.floor(clock / BEAT) % 2, scroll: page.fast ? 0 : Math.floor(clock / SCROLL), deed: deed && { ...deed, t: Math.min(1, Math.max(0, t)) } });
    dots.show(painter.bits);
  }
  let named = '';
  function draw() {
    const targets = targetsOf(state);
    if (!targets.includes(ui.target)) Object.assign(ui, { target: targets.includes('Gotchii') ? 'Gotchii' : TOMA, chosen: null });
    const deeds = deedsOf(state, ui.target);
    const now = deedOf(state, ui);
    if (ui.chosen !== null && now?.sentence !== ui.chosen) ui.chosen = null;
    const [icon, able] = [iconOf(now), new Set(state.actions.map(iconOf))];
    const isSo = { light: is(state, 'Lamp is On'), radio: is(state, 'Radio is On'), turn: is(state, 'Gotchii is Inside Out'), talk: state.lines.length > 0 };
    for (const id of ['feed', 'wash', 'dry', 'brush', 'light', 'radio', 'turn', 'talk']) shell.over.set(id, { lit: isSo[id] ?? able.has(id), chosen: id === icon });
    const under = { [state.time.period]: true, story: state.act.phase !== 'open', over: state.act.phase === 'epilogue', left: Boolean(state.hands.left), right: Boolean(state.hands.right) };
    for (const id of UNDER) shell.under.set(id, { lit: Boolean(under[id]) });
    const from = JSON.stringify([targets.map((id) => nameOf(state, id)), ui.target, say('dial')]);
    if (from !== named) {
      named = from;
      shell.name({ targets: targets.map((id) => [id, nameOf(state, id)]), target: ui.target, screen: nameOf(state, ui.target) });
    }
    bubbles.choose(now && { text: now.text, at: deeds.indexOf(now) + 1, of: deeds.length });
    bubbles.draw(state);
    status.draw(state);
    drawDots();
  }

  // ─── What is asked of it ───

  /** The player goes on: whatever is still being said or shown is over. */
  function press(sound, fn) {
    sounds.hush();
    sounds.control(sound);
    fn();
  }
  function ask(sentence) {
    const asking = link.do(sentence).finally(() => sent.delete(asking));
    sent.add(asking);
  }
  function turn(steps) {
    const targets = targetsOf(state);
    const at = targets.indexOf(ui.target);
    ui.target = targets[(((at + steps) % targets.length) + targets.length) % targets.length];
    ui.chosen = null;
    shell.roll(steps);
    sounds.control('dial');
    draw();
  }
  function select() {
    press('select', () => {
      const deeds = deedsOf(state, ui.target);
      if (!deeds.length) return;
      ui.chosen = deeds[(deeds.indexOf(deedOf(state, ui)) + 1) % deeds.length].sentence;
      draw();
    });
  }
  function act() {
    press('do', () => {
      const now = deedOf(state, ui);
      if (now) ask(now.sentence);
    });
  }
  function look() {
    press('look', () => ask(can(state, lookAt(ui.target))?.sentence ?? lookAt(ui.target)));
  }
  function back() {
    press('back', () => {
      if (ui.chosen !== null) {
        ui.chosen = null;
        return draw();
      }
      const last = ui.held.at(-1);
      if (last) return ask(putDown(state, last));
      bubbles.begin();
      return tell([{ kind: 'refused', lines: [say('empty')] }]);
    });
  }

  // ─── What comes back ───

  function tell(all) {
    const said = all.map((bubble) => ({ kind: bubble.kind, text: bubble.lines.join(' '), show: () => bubbles.add(bubble) }));
    // Nothing is held back when nothing is to move: the voices still come one after the other.
    if (page.fast) for (const one of said) {
      one.show();
      delete one.show;
    }
    sounds.say(said);
  }
  function begin() {
    deed = null;
    sounds.hush();
    bubbles.clear();
    bubbles.begin();
    draw();
    tell(opening(state));
  }
  function onTurn(answer) {
    const before = state;
    state = answer.state;
    const held = Object.values(state.hands).filter(Boolean);
    ui.held = [...ui.held.filter((thing) => held.includes(thing)), ...held.filter((thing) => !ui.held.includes(thing))];
    // Another game, or another language: told from where it stands.
    if (answer.ok && answer.kind === 'control' && ['open', 'close', 'reset', 'back', 'lang'].includes(answer.sentence)) return begin();
    // What another view asked for and did not get is that one's to say.
    const isMine = answer.by === null || answer.by === 'lcd';
    if (answer.kind === 'do' && (answer.ok || isMine)) {
      const name = answer.ok ? answer.action : 'refused';
      if (!page.fast && lasts(name)) deed = { name, start: performance.now(), hand: answer.hand ?? 'right', before, thing: /^Toma (?:takes|puts) (.+?)(?: on .+)?\.$/.exec(answer.sentence)?.[1] ?? null };
      sounds.deed(name, !answer.ok);
      const said = bubblesOf(answer, page, say('over'));
      if (said.length) {
        sounds.hush();
        bubbles.begin();
        tell(said);
      }
    }
    clock = performance.now();
    return draw();
  }

  // ─── The keys ───

  const KEYS = { ArrowDown: ['dial', () => turn(1)], ArrowUp: ['dial', () => turn(-1)], Space: ['dial', look], ArrowLeft: ['select', select], Enter: ['do', act], Backspace: ['back', back] };
  const TURNS = new Set(['ArrowDown', 'ArrowUp', 'ArrowLeft']);
  function onKeyDown(event) {
    if (event.defaultPrevented) return;
    if (page.key(event)) return event.preventDefault();
    const key = KEYS[event.code];
    if (!key || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return undefined;
    // A button that has the keys is pressed by them itself.
    if (['Enter', 'Space'].includes(event.code) && event.target.closest?.('button')) return undefined;
    event.preventDefault();
    if (event.repeat && !TURNS.has(event.code)) return undefined;
    shell.push(key[0], true);
    return key[1]();
  }
  const onKeyUp = ({ code }) => KEYS[code] && shell.push(KEYS[code][0], false);
  const letGo = () => ['dial', 'select', 'do', 'back'].forEach((name) => shell.push(name, false));
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', letGo);

  // ─── Its size, and the frames ───

  function resize() {
    const dense = devicePixelRatio || 1;
    const { layout, unit, columns } = fit(root.clientWidth, root.clientHeight, dense);
    box.dataset.layout = layout;
    box.dataset.columns = columns;
    box.toggleAttribute('data-fold', columns === 1 || root.clientWidth < 700);
    shell.place(layout, unit);
    dots.resize(Math.round(unit * dense));
  }
  const watch = new ResizeObserver(resize);

  let frame = 0;
  let drawnAt = '';
  let last = performance.now();
  function onFrame(at) {
    frame = requestAnimationFrame(onFrame);
    clock = performance.now();
    dots.frame(at - last);
    last = at;
    if (deed && clock - deed.start >= lasts(deed.name)) deed = null;
    const moment = [Math.floor(clock / BEAT) % 2, deed ? Math.floor((clock - deed.start) / STEP) : '', isLong(state, ui.target) ? Math.floor(clock / SCROLL) : ''].join();
    if (moment === drawnAt) return;
    drawnAt = moment;
    drawDots();
  }

  function colour() {
    paint(box, page);
    dots.ink(inkOf(page));
  }
  colour();
  resize();
  watch.observe(root);
  begin();
  if (!page.fast) frame = requestAnimationFrame(onFrame);

  const offs = [
    link.on(onTurn),
    page.on(({ key }) => {
      if (key === 'vision') colour();
      // A pane hears of the language before the game's turn says it.
      if (key === 'lang') draw();
    }),
    () => ['keydown', 'keyup', 'blur'].forEach((type, i) => removeEventListener(type, [onKeyDown, onKeyUp, letGo][i])),
    () => watch.disconnect(),
    () => cancelAnimationFrame(frame),
    () => shell.unmount(),
    () => sounds.close(),
    () => menu.remove(),
  ];

  /** The key or the finger for each press of a plan. */
  const PRESSES = { next: ['ArrowDown', 'next'], previous: ['ArrowUp', 'previous'], look: ['Space', 'look'], select: ['ArrowLeft', 'select'], do: ['Enter', 'do'], back: ['Backspace', 'back'] };
  return {
    unmount() {
      offs.forEach((off) => off());
      root.replaceChildren();
    },
    plan(sentence) {
      const steps = planOf(state, ui, sentence);
      // A finger has no keys, nor has a pane that is not the one in use: there the controls themselves are pressed.
      const isPressed = page.touch || !document.hasFocus();
      return steps && [...steps.map((one) => (one.line ? { click: `[data-do="Toma says ${one.line}."]` } : isPressed ? { click: `[data-ui="lcd-${PRESSES[one][1]}"]` } : { press: PRESSES[one][0] })), { wait: 'settled' }];
    },
    async settled() {
      while (sent.size) await Promise.all(sent);
      while (deed || (!page.fast && sounds.isSaying)) await new Promise(requestAnimationFrame);
    },
    /** Read back from the dots that can still be made out, the shapes over and under them, and the note. */
    shown() {
      const phase = shell.under.isLit('over') ? 'epilogue' : shell.under.isLit('story') ? 'stage' : 'open';
      const facts = [...painter.seen(), ...(shell.over.isLit('light') ? ['Lamp is On.'] : []), ...(shell.over.isLit('radio') ? ['Radio is On.'] : []), `Act has Phase "${phase}".`, ...bubbles.beatsShown()];
      return [...new Set(facts)].sort();
    },
  };
}
