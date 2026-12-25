/**
 * View 4: a small plastic device with a screen of liquid crystal (docs/VIEWS.md part 12). The dial chooses a thing, Select what to do with it, Do does it;
 * what is said comes out of its speaker as bubbles beside it; the controls on its shell are short ways (controls.js). It keeps nothing of the game: where the dial
 * stands, what Select chose, which line Talk shows, whether the page of the bars is up, what was taken last.
 */
import { can, is, nameOf } from '../../game/read.js';
import { createStatus } from '../shared/status.js';
import { drawBars } from './bars.js';
import { bubblesOf, createBubbles, opening } from './bubbles.js';
import { createDots } from './dots.js';
import { fit, heightOf } from './fit.js';
import { UNDER } from './icons.js';
import { make } from './make.js';
import { STATIONS } from '../../sound/radio/stations.js';
import { crankOf, deedOf, deedsOf, gripOf, iconOf, isLampOn, isOpen, lampOf, latchOf, lookAt, nextLine, placeOf, PLACES, planOf, putDown, radioOf, stationFrom, stationOf, targetsOf, TOMA, tuneOf } from './model.js';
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
  const shell = createShell({ page, say, menu, on: { select, do: act, back, look, next: () => turn(1), previous: () => turn(-1), turn, talk, bars, grille, left: () => grip('left'), right: () => grip('right'), lamp, latch, crank, place: go, over: head, radio, tune, tick: () => sounds.control('ratchet'), pin: () => sounds.control('pinhole') } });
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
  /** Where the dial stands, what Select chose (null: the first deed), the line that Talk shows, by name, the page over the picture ('bars'), what was taken, the last one last. */
  const ui = { target: targetsOf(state).includes('Gotchii') ? 'Gotchii' : TOMA, chosen: null, line: null, page: null, held: [state.hands.left, state.hands.right].filter(Boolean) };
  /** The place whose notch is under a hand that has not let go of the slider, or null: its name is on the dots. */
  let heading = null;
  /** The deed that is being shown: { name, start, hand, before, thing }, or null. */
  let deed = null;
  /** The control of the shell that asked last, until its answer comes: it has made its sound. */
  let own = null;
  let painter = null;
  const sent = new Set();

  // ─── What is shown ───

  let clock = performance.now();
  function drawDots() {
    const t = deed ? (clock - deed.start) / lasts(deed.name) : 0;
    painter = ui.page === 'bars' && !deed ? drawBars({ state, say, beat: page.fast ? 0 : Math.floor(clock / BEAT) % 2 }) : drawScene({ state, target: ui.target, heading, beat: page.fast ? 0 : Math.floor(clock / BEAT) % 2, scroll: page.fast ? 0 : Math.floor(clock / SCROLL), deed: deed && { ...deed, t: Math.min(1, Math.max(0, t)) } });
    dots.show(painter.bits);
  }
  /** A station as the world calls it: the thing whose name it is. */
  const stationName = (id) => nameOf(state, Object.keys(state.texts).find((name) => name.toLowerCase() === id) ?? id);
  let named = '';
  function draw() {
    const targets = targetsOf(state);
    if (!targets.includes(ui.target)) Object.assign(ui, { target: targets.includes('Gotchii') ? 'Gotchii' : TOMA, chosen: null });
    const line = state.lines.find(({ name }) => name === ui.line) ?? null;
    if (!line) ui.line = null;
    const deeds = deedsOf(state, ui.target);
    const now = deedOf(state, ui);
    if (ui.chosen !== null && now?.sentence !== ui.chosen) ui.chosen = null;
    const [icon, able] = [iconOf(now), new Set(state.actions.map(iconOf))];
    const isSo = { light: is(state, 'Lamp is On'), radio: is(state, 'Radio is On'), turn: is(state, 'Gotchii is Inside Out'), talk: state.lines.length > 0 };
    for (const id of ['feed', 'wash', 'dry', 'brush', 'light', 'radio', 'turn', 'talk']) shell.over.set(id, { lit: isSo[id] ?? able.has(id), chosen: id === (line ? 'talk' : icon) });
    const under = { [state.time.period]: true, story: state.act.phase !== 'open', over: state.act.phase === 'epilogue', left: Boolean(state.hands.left), right: Boolean(state.hands.right) };
    for (const id of UNDER) shell.under.set(id, { lit: Boolean(under[id]) });
    shell.show({
      'pad-left': under.left, 'pad-right': under.right, lamp: isLampOn(state), radio: isSo.radio, latch: isSo.turn, talk: isSo.talk, crank: can(state, crankOf(state).sentence) !== null,
      bars: ui.page === 'bars', grille: !page.get('mute'),
    });
    box.toggleAttribute('data-lit', isLampOn(state));
    shell.placeAt(state.here, nameOf(state, state.here), state.asked);
    shell.stationAt(STATIONS.indexOf(stationOf(state)), (i) => say(`station.${STATIONS[((i % STATIONS.length) + STATIONS.length) % STATIONS.length]}`));
    const does = ({ sentence }) => (sentence && can(state, sentence)?.text) || null;
    const words = {
      targets: targets.map((id) => [id, nameOf(state, id)]), target: ui.target, screen: nameOf(state, ui.target), lamp: state.here === 'Bed' ? 'lamp.bed' : 'lamp',
      what: {
        place: state.asked ? can(state, placeOf(state, state.asked).sentence)?.text : say('place.what'), radio: say('radio.what'), station: stationName(stationOf(state)),
        dial: say('dial.what'), select: say('select.what'), do: line ? say('quote', { text: line.text }) : (now?.text ?? say('nothing')),
        back: isOpen(ui) ? say('back.what') : ui.held.length ? does({ sentence: putDown(state, ui.held.at(-1)) }) : null,
        'pad-left': does(gripOf(state, 'left', ui.target)), 'pad-right': does(gripOf(state, 'right', ui.target)), lamp: does(lampOf(state)), latch: does(latchOf(state)),
        crank: does(crankOf(state)) ?? say('crank.what'), talk: say('talk.what'), bars: say(ui.page ? 'bars.close' : 'bars.what'),
        grille: say(page.get('mute') ? 'grille.open' : 'grille.what'), pinhole: say('menu.what'),
      },
    };
    const from = JSON.stringify([words, say('dial')]);
    if (from !== named) {
      named = from;
      shell.name(words);
    }
    if (line) bubbles.choose({ text: say('quote', { text: line.text }), at: state.lines.indexOf(line) + 1, of: state.lines.length });
    else bubbles.choose(now && { text: now.text, at: deeds.indexOf(now) + 1, of: deeds.length });
    bubbles.draw(state, ui.line);
    status.draw(state);
    drawDots();
  }

  // ─── What is asked of it ───

  /** The player goes on: whatever is still being said or shown is over, and the picture is back. */
  function press(sound, fn) {
    sounds.hush();
    sounds.control(sound);
    fn();
    if (!ui.page) return;
    ui.page = null;
    draw();
  }
  /** What the device says itself, in the place of an answer. */
  function refuse(key) {
    bubbles.begin();
    tell([{ kind: 'refused', lines: [say(key)] }]);
  }
  function ask(sentence, hand) {
    const asking = link.do(sentence, hand ? { hand } : {}).finally(() => sent.delete(asking));
    sent.add(asking);
  }
  function turn(steps) {
    const targets = targetsOf(state);
    const at = targets.indexOf(ui.target);
    ui.target = targets[(((at + steps) % targets.length) + targets.length) % targets.length];
    Object.assign(ui, { chosen: null, line: null, page: null });
    shell.roll(steps);
    sounds.control('dial');
    draw();
  }
  function select() {
    press('select', () => {
      const deeds = deedsOf(state, ui.target);
      ui.line = null;
      if (!deeds.length) return draw();
      ui.chosen = deeds[(deeds.indexOf(deedOf(state, ui)) + 1) % deeds.length].sentence;
      return draw();
    });
  }
  function act() {
    press('do', () => {
      const now = ui.line ? { sentence: `Toma says ${ui.line}.` } : deedOf(state, ui);
      if (now) ask(now.sentence);
    });
  }
  function look() {
    press('look', () => ask(can(state, lookAt(ui.target))?.sentence ?? lookAt(ui.target)));
  }
  function back() {
    press('back', () => {
      if (isOpen(ui)) {
        Object.assign(ui, { chosen: null, line: null, page: null });
        return draw();
      }
      const last = ui.held.at(-1);
      return last ? ask(putDown(state, last)) : refuse('empty');
    });
  }

  // The controls of the shell. Each asks, and goes where the answer says it is; one that may not go there is pushed a little and springs back.
  function work(name, { sentence, hand, why }, { sound = name, isMoved = false } = {}) {
    const isAble = !why && can(state, sentence) !== null;
    press(isAble ? sound : 'jam', () => {
      if (!isMoved && !isAble) shell.jam(name);
      if (!isMoved && isAble && name === 'crank') shell.wind();
      if (why) return refuse(why);
      own = name;
      return ask(sentence, hand);
    });
  }
  function grip(hand) {
    work(`pad-${hand}`, gripOf(state, hand, ui.target));
  }
  function lamp() {
    work('lamp', lampOf(state));
  }
  function latch() {
    work('latch', latchOf(state));
  }
  /** isTurned: by a hand that went round with it, and heard its ticks. */
  function crank(isTurned) {
    work('crank', crankOf(state), isTurned ? { sound: 'crank-end', isMoved: true } : {});
  }
  function go(place) {
    work('place', placeOf(state, place));
  }
  /** While the slider is under a hand the dots say where it would go. */
  function head(place) {
    heading = place;
    drawDots();
  }
  function radio() {
    work('radio', radioOf(state));
  }
  function tune(steps) {
    work('radio', tuneOf(state, steps), { sound: 'tune' });
  }
  function talk() {
    press('talk', () => {
      if (!state.lines.length) {
        shell.jam('talk');
        return refuse('silent');
      }
      Object.assign(ui, { chosen: null, line: nextLine(state, ui.line) });
      return draw();
    });
  }
  function bars(isShown) {
    ui.page = isShown ? 'bars' : null;
    deed = null;
    sounds.control('bars');
    draw();
  }
  /** Its click is heard while it is open: before it closes, after it opens. */
  function grille() {
    const isOff = page.get('mute');
    if (!isOff) sounds.control('grille');
    page.set('mute', !isOff);
    if (isOff) sounds.control('grille');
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
    Object.assign(ui, { chosen: null, line: null, page: null });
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
    // A control that is moved by something else, a story or the dial, makes its sound all the same.
    if (answer.ok) {
      const moves = { place: (one) => one.here, lamp: isLampOn, latch: (one) => is(one, 'Gotchii is Inside Out'), radio: (one) => is(one, 'Radio is On'), tune: stationOf, 'pad-left': (one) => Boolean(one.hands.left), 'pad-right': (one) => Boolean(one.hands.right) };
      for (const [name, at] of Object.entries(moves)) if (at(before) !== at(state) && !(isMine && own === (name === 'tune' ? 'radio' : name))) sounds.control(name);
    }
    if (isMine) own = null;
    if (answer.kind === 'do' && (answer.ok || isMine)) {
      // What is done is seen: the picture is back. A line that was shown gives way to the next deed.
      ui.page = null;
      if (answer.ok) ui.line = null;
      const name = answer.ok ? answer.action : 'refused';
      if (!page.fast && lasts(name)) deed = { name, start: performance.now(), hand: answer.hand ?? 'right', before, thing: /^Toma (?:takes|puts) (.+?)(?: (?:on|at) .+)?\.$/.exec(answer.sentence)?.[1] ?? null };
      sounds.deed(name, !answer.ok, is(state, 'Musicbox is On') && state.here === 'Bed');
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

  /** The part that goes down with each key, and what it does. */
  const KEYS = { ArrowDown: ['dial', () => turn(1)], ArrowUp: ['dial', () => turn(-1)], Space: ['dial', look], ArrowLeft: ['select', select], Enter: ['do', act], Backspace: ['back', back], KeyA: ['pad-left', () => grip('left')], KeyD: ['pad-right', () => grip('right')], KeyT: ['talk', talk], KeyK: ['lamp', lamp], KeyF: ['latch', latch], KeyW: ['crank', () => crank(false)], KeyB: ['bars', () => shell.hold.down()], KeyM: ['grille', grille], KeyR: ['radio', radio], ...Object.fromEntries(PLACES.map((place, i) => [`Digit${i + 1}`, ['place', () => go(place)]])) };
  const TURNS = new Set(['ArrowDown', 'ArrowUp', 'ArrowLeft']);
  function onKeyDown(event) {
    if (event.defaultPrevented) return;
    if (page.key(event)) {
      if (event.code === 'KeyO') sounds.control('pinhole');
      return event.preventDefault();
    }
    const key = KEYS[event.code];
    if (!key || event.ctrlKey || event.metaKey || event.altKey || (event.shiftKey && event.code !== 'KeyR')) return undefined;
    // A button that has the keys is pressed by them itself.
    if (['Enter', 'Space'].includes(event.code) && event.target.closest?.('button')) return undefined;
    event.preventDefault();
    if (event.repeat && !TURNS.has(event.code)) return undefined;
    shell.push(key[0], true);
    return event.shiftKey ? tune(1) : key[1]();
  }
  function onKeyUp({ code }) {
    if (!KEYS[code]) return;
    shell.push(KEYS[code][0], false);
    if (code === 'KeyB') shell.hold.up();
  }
  const letGo = () => Object.keys(KEYS).forEach((code) => onKeyUp({ code }));
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', letGo);

  // ─── Its size, and the frames ───

  function resize() {
    const dense = devicePixelRatio || 1;
    // What a phone keeps for its camera and its bar is no room.
    const kept = getComputedStyle(insets);
    const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(kept[`padding${side}`]) || 0);
    const isUpright = root.clientHeight > root.clientWidth;
    const { layout, unit, columns } = fit(root.clientWidth - left - right, root.clientHeight - (isUpright ? top + bottom : 0), dense);
    box.dataset.layout = layout;
    box.dataset.columns = columns;
    box.toggleAttribute('data-fold', columns === 1 || root.clientWidth < 700 || layout === 'low');
    // In one column it stands at the bottom, else in the middle of its height.
    shell.place(layout, unit, columns === 1 ? 0 : (root.clientHeight - heightOf(layout) * unit) / 2);
    dots.resize(Math.round(unit * dense));
  }
  const insets = make('div', { class: 'insets', 'aria-hidden': 'true' });
  box.append(insets);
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
      if (key === 'lang' || key === 'mute') draw();
      if (key === 'mute' && page.get('mute')) sounds.silence();
    }),
    () => ['keydown', 'keyup', 'blur'].forEach((type, i) => removeEventListener(type, [onKeyDown, onKeyUp, letGo][i])),
    () => watch.disconnect(),
    () => cancelAnimationFrame(frame),
    () => shell.unmount(),
    () => sounds.close(),
    () => menu.remove(),
  ];

  /** The key or the finger for each press of a plan. */
  const PRESSES = { next: ['ArrowDown', 'next'], previous: ['ArrowUp', 'previous'], look: ['Space', 'look'], select: ['ArrowLeft', 'select'], do: ['Enter', 'do'], back: ['Backspace', 'back'], talk: ['KeyT', 'talk'], left: ['KeyA', 'pad-left'], right: ['KeyD', 'pad-right'], lamp: ['KeyK', 'lamp'], latch: ['KeyF', 'latch'], crank: ['KeyW', 'crank'], radio: ['KeyR', 'radio'] };
  /** What a plan presses, as steps of the driver (docs/VIEWS.md part 13.2). isPressed: on the control itself, by the mouse or a finger. */
  function stepOf(one, isPressed) {
    const [what, more] = one.split(' ');
    if (what === 'place') return isPressed ? { click: `[data-notch="${more}"]` } : { press: `Digit${PLACES.indexOf(more) + 1}` };
    if (what === 'tune') {
      if (more === '1' && !isPressed) return { press: 'Shift+KeyR' };
      return { drag: shell.turnOf(Number(more)) };
    }
    return isPressed ? { click: `[data-ui="lcd-${PRESSES[one][1]}"]` } : { press: PRESSES[one][0] };
  }
  return {
    unmount() {
      offs.forEach((off) => off());
      root.replaceChildren();
    },
    plan(sentence) {
      const steps = planOf(state, ui, sentence);
      // A finger has no keys, nor has a pane that is not the one in use: there the controls themselves are pressed.
      const isPressed = page.touch || !document.hasFocus();
      return steps && [...steps.map((one) => stepOf(one, isPressed)), { wait: 'settled' }];
    },
    async settled() {
      while (sent.size) await Promise.all(sent);
      while (deed || (!page.fast && sounds.isSaying)) await new Promise(requestAnimationFrame);
    },
    /** Read back from the dots that can still be made out, the shapes over and under them, and the note. While the page of the bars is up, no more of the place than it shows. */
    shown() {
      const phase = shell.under.isLit('over') ? 'epilogue' : shell.under.isLit('story') ? 'stage' : 'open';
      const facts = [...painter.seen(), ...(shell.over.isLit('light') ? ['Lamp is On.'] : []), ...(shell.over.isLit('radio') ? ['Radio is On.'] : []), `Act has Phase "${phase}".`, ...bubbles.beatsShown()];
      return [...new Set(facts)].sort();
    },
  };
}
