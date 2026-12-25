/**
 * View 3, from above (docs/VIEWS.md part 11): one place at a time, close by, and Toma's two hands, which are the cursor. It keeps nothing of the game: where
 * the hands are, what is open in the panel and what is moving can all be made again from a State. Only where on a place things lie is its own (grid.js).
 */
import { isDay, turnTo as dayTurn } from '../../core/month.js';
import { can, is, nameOf, plain, value } from '../../game/read.js';
import { monthIn } from '../../story/today.js';
import { createStatus } from '../shared/status.js';
import { lines, placeLines, storyLines } from '../shared/told.js';
import { aimOf, cameraAt, createSpots, kindOf, layoutOf, MODES, sceneAt, SQUARE, squaresOf } from './grid.js';
import { handAt, mixPose, POSES } from './hands.js';
import { isDark } from './light.js';
import { CLEAR, mixed, packed, palettes } from './palette.js';
import { endOf, firstFor, lettersOf, listOf, pagesOf, paintPanel } from './panel.js';
import { widthOf } from './font.js';
import { cornerOf, crankSays, doing, endsOf, handFor, nextTarget, other, pointOn, puttingDown, restOf, targetAt, targetsOf, TOOLS, treatAt, workingHand, workOf } from './reach.js';
import { createScene, wallOf } from './scene.js';
import { createScreen } from './screen.js';
import { dayAfter, monthAfter, monthsBetween, paintSheet, sheetOf } from './sheet.js';
import { createSounds } from './sounds.js';
import { STRINGS } from './strings.js';
import { STYLE } from './style.js';

/** This view, as whoever asked for a turn. */
const ME = 'top';
const PLACES = ['Desk', 'Bed', 'Window', 'Mirror', 'Floor'];
/** Held still for so long a touch is a press, ms; moved by so much it is a stroke, px of the view. */
const HOLD = 350;
const MOVED = 5;
/** With `page.fast` a way of so many px over him is one full second of rubbing. */
const RUB = 48;
/** Rubbing goes on for so long after the last movement, ms. */
const STILL = 160;
/** A finger's drag has the hand so far above it, px. */
const ABOVE = 25;
/** How long the pictures of a deed are, ms. */
const LASTS = { poke: 260, press: 450, stroke: 1000, rub: 1000, feed: 700, use: 700, dip: 460, wring: 620, tuck: 620, wind: 1100, crank: 320, carry: 300, treat: 1500 };
const SLIDE = 180;
const SHAKE = 300;
/** The colours of the next period come in so many steps, one every so many ms; from place to place it is dark in so many, and light again. */
const FADE = { steps: 6, ms: 90 };
const CUT = { steps: 4, ms: 300 };
/** The calendar comes off the wall in so many ms, and goes back. A finger that has pressed a day leaves the hand there for so long, then the month can be read. */
const LIFT = 240;
const POINTS = 700;
/** Twice a second he breathes. */
const BEAT = 500;
/** So many turns stay in the log. */
const KEPT = 200;
const ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/** The address with which the page was opened, or the page around this pane: `fresh` is gone from `location` once it is done. */
function openedWith() {
  const of = (win) => new URL(win.performance.getEntriesByType('navigation')[0]?.name ?? win.location.href).searchParams;
  try {
    return of(window.parent);
  } catch {
    return of(window);
  }
}

/** What is seen of a deed, by the name of its action. */
const MOVES = { Soaking: 'dip', Loading: 'dip', Washing: 'rub', Drying: 'rub', Brushing: 'rub', Feeding: 'feed', Stroking: 'stroke', Poking: 'poke', Pressing: 'press', 'Tucking The Left End': 'tuck', 'Tucking The Right End': 'tuck', 'Giving A Candy': 'treat', Winding: 'wind', 'Stopping The Tune': 'crank', 'Letting It Play': 'crank', 'Putting Him On The Pillow': 'carry', 'Taking Him Off The Pillow': 'carry',
  Combing: 'rub', 'Drawing On Him': 'rub', 'Drawing On Paper': 'dip', Misting: 'use', Fanning: 'use', Studying: 'use', Trimming: 'use', 'Cutting The Hat': 'use', 'Rolling The Ball': 'use', 'Taking A Picture': 'use', Watering: 'use', Fogging: 'use' };
/** What a tool goes into, where that is not his mush. */
const INTO = { Watering: 'Geranium', Fogging: 'Pane', Soaking: 'Basin', 'Drawing On Paper': 'Paper' };
const clamp = (number, least, most) => Math.min(most, Math.max(least, number));
const upper = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function make(tag, { text, ...rest } = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, given] of Object.entries(rest)) node.setAttribute(name, given);
  if (text !== undefined) node.textContent = text;
  node.append(...children);
  return node;
}

export async function mount({ root, link, page }) {
  const say = page.t(STRINGS);
  const sounds = createSounds(page);
  const scene = createScene();
  const canvas = make('canvas', { 'aria-hidden': 'true' });
  const context = canvas.getContext('2d');
  /** Takes the presses on the picture of the place. */
  const field = make('div', { class: 'place', 'data-ui': 'field' });
  const views = make('div', { class: 'views' }, [page.menu()]);
  const buttons = make('div', { class: 'buttons' });
  const choices = make('div', { class: 'buttons', role: 'group' });
  /** The days of the calendar while it is in the hand. */
  const days = make('div', { class: 'buttons sheet', role: 'group', hidden: '' });
  const reach = make('nav', { class: 'reach' });
  const log = make('div', { role: 'log', 'aria-live': 'polite' });
  const status = createStatus(page);
  const main = make('main', { class: 'top' }, [canvas, field, days, buttons, views, choices, reach, make('div', { class: 'read' }, [log, status.element])]);
  root.append(make('style', { text: STYLE }), main);

  await link.ready;
  let state = link.state;
  let storage = null;
  try {
    storage = localStorage;
  } catch {
    // Not allowed: things lie where they belong each time.
  }
  const record = createSpots(storage);
  const address = openedWith();
  if (address.get('fresh') === '1') record.clear();
  if (MODES.includes(address.get('mode'))) record.use(address.get('mode'));
  const hasGrid = address.get('grid') === '1';
  const now = () => performance.now();

  // ─── The colours ───

  let pageColours;
  let colours;
  /** The two sets of the place, as '#rrggbb', and the period they are of; fade: from which ones, while they change. */
  let sets;
  let painted = null;
  let fade = null;
  function paint() {
    const { page: own, day, dark } = palettes({ skin: page.get('skin'), vision: page.get('vision'), period: state.time.period });
    pageColours = packed(own);
    own.forEach((hex, i) => main.style.setProperty(`--p${i}`, hex));
    const { period } = state.time;
    const from = () => (isDark(painted) && isDark(period) ? sets : isDark(painted) && !is(state, 'Bulb is On') ? [sets[1], sets[1]] : [sets[0], sets[0]]);
    fade = painted !== null && painted !== period && !page.fast ? { from: from(), since: now(), step: 0 } : null;
    painted = period;
    sets = [day, dark];
    colours = (fade?.from ?? sets).map(packed);
  }
  function blend() {
    if (!fade) return false;
    const step = Math.min(FADE.steps, Math.floor((now() - fade.since) / FADE.ms));
    if (step === fade.step) return false;
    fade.step = step;
    colours = sets.map((set, i) => packed(set.map((hex, n) => mixed(fade.from[i][n], hex, step / FADE.steps))));
    if (step === FADE.steps) fade = null;
    return true;
  }

  // ─── What there is, and where ───

  let layout;
  let isTouch = null;
  let ctx;
  let targets;
  function look() {
    ctx = { state, scene: layout.scene, spots: record.of(state, layout.form), wall: wallOf(state, layout.scene) };
    targets = targetsOf(ctx);
    layReach();
    const isHeard = is(state, 'Musicbox is On') && (ctx.spots.Musicbox || Object.values(state.hands).some((thing) => kindOf(thing ?? '') === 'Musicbox'));
    if (!page.fast) sounds.lullaby(Boolean(isHeard), (value(state, 'Musicbox', 'Tunes') ?? 9) < 2);
  }

  /** The hand of the mode, the point of the scene that it is at, what an arrow took it to, and what a press would do there. */
  let { mode } = record;
  let aim = [0, 0];
  let on = null;
  let side = 'right';
  let does = { kind: 'none', side: 'right', target: null };
  /** Whether the pointer or the keys brought the hand here; before that it only lies there. */
  let isAiming = false;
  /** What was used last: plan() answers in it. */
  let used = 'mouse';
  function aimAt(point, id = null) {
    aim = [clamp(point[0], 0, layout.scene.width - 1), clamp(point[1], 0, layout.scene.height - 1)];
    on = id;
    side = workingHand(state, mode, targetAt(targets, aim));
    does = doing(ctx, targets, side, aim);
  }
  const heldBy = (hand) => state.hands[hand];
  const goTo = (target) => {
    isAiming = true;
    aimAt(pointOn(ctx, target, heldBy(workingHand(state, mode, target))), target.id);
  };

  // ─── What is asked of the game ───

  /** What was asked for here and has not come back. */
  const sent = new Set();
  function ask(sentence, hand) {
    const asking = link.do(sentence, hand ? { hand } : {}).finally(() => sent.delete(asking));
    sent.add(asking);
    return asking;
  }
  /** Where the thing goes that is being put down: { thing, spot }. */
  let putting = null;
  /** The wet sponge was squeezed: then the action puts it down. */
  let isWrung = false;

  /** Does what a press does here, but for what is done to him by moving. */
  function act(what) {
    const { kind, sentence, target } = what;
    if (kind === 'put' || kind === 'give') {
      if (sent.size) return;
      putting = { thing: what.thing, spot: what.spot };
      ask(sentence, what.side);
    } else if (kind === 'full') {
      shake(what.side);
      sounds.refuse();
      tell([{ text: say('full', { thing: nameOf(state, what.thing) }), voice: 'no' }]);
    } else if (kind === 'own') tell([{ text: say(`own.${target.id}.line`), voice: 'told' }]);
    else if (kind === 'story') tellStory();
    else if (kind === 'page') takeSheet();
    else if (sentence && !sent.size) ask(sentence, what.side);
  }

  // ─── What is done to him by moving: rubbing, stroking, pressing ───

  /**
   * What is seen of a hand at work: { kind, side, since, lasts, by: [x, y], isAuto: it moves by itself, isMine: rubbing that counts }.
   * With isMine: { sentence, moved: since when it moved last, way: px so far, isSent }.
   */
  let gesture = null;
  /** The seconds that he was rubbed with this, and with what. */
  let meter = { of: '', seconds: 0 };
  let ticked = 0;
  function rubbing(sentence, kind, isAuto) {
    if (meter.of !== sentence) meter = { of: sentence, seconds: 0 };
    gesture = { kind, side: does.side, since: now(), lasts: Infinity, by: [0, 0], isAuto, isMine: true, sentence, moved: isAuto ? now() : -Infinity, way: 0, isSent: false };
    ticked = now();
  }
  const canDo = () => can(state, gesture.sentence);
  function rubbed() {
    gesture.isSent = true;
    meter.seconds = 0;
    ask(gesture.sentence, gesture.side);
  }
  /** One frame of it. */
  function rub() {
    const time = now();
    const passed = Math.min(0.1, (time - ticked) / 1000);
    ticked = time;
    if (!gesture?.isMine) return;
    if (gesture.isAuto) {
      const part = (time - gesture.since) / 1000;
      gesture.by = gesture.kind === 'stroke' ? [Math.sin(part * 5) * 9, Math.cos(part * 5) * 2] : [Math.sin(part * 9) * 7, Math.sin(part * 4.5) * 6];
    }
    if (!gesture.isAuto && time - gesture.moved > STILL) return;
    if (gesture.kind === 'rub' && !canDo()) {
      // Asked once for each touch, for the refusal.
      if (!gesture.isSent) rubbed();
      if (gesture.isAuto) gesture = null;
      return;
    }
    const before = meter.seconds;
    meter.seconds += passed;
    if (Math.floor(before * 3) !== Math.floor(meter.seconds * 3)) sounds.rubbed(gesture.kind === 'rub' ? kindOf(heldBy(gesture.side) ?? '') : null);
    if (meter.seconds < 1) return;
    const isOver = gesture.isAuto && !gesture.isHeld;
    rubbed();
    if (isOver) gesture = null;
  }
  /** The pointer moved by so much while it is down on him. */
  function moveRub(dx, dy) {
    gesture.by = [gesture.by[0] + dx, gesture.by[1] + dy];
    gesture.moved = now();
    gesture.way += Math.hypot(dx, dy);
    if (gesture.kind === 'stroke') return;
    if (page.fast && gesture.way >= RUB && !gesture.isSent) rubbed();
  }

  /** What is down on the picture: { at: [x, y] of the window, since, isFinger, hasMoved, isTaken: something came of it already, hold: a timer }. */
  let down = null;
  let holding = 0;
  /** Begins what a press on him begins; it ends in lift(). isKey: Enter, which cannot move. */
  function touch(isKey) {
    if (does.kind === 'rub') return rubbing(does.sentence, 'rub', isKey);
    const { side: hand } = does;
    holding = setTimeout(() => {
      holding = 0;
      if (!down || down.hasMoved) return;
      down.isTaken = true;
      if (isKey) {
        stroke(true);
        if (gesture) gesture.isHeld = true;
      } else {
        gesture = { kind: 'press', side: hand, since: now(), lasts: Infinity, by: [0, 0] };
        ask('Toma presses Gotchii.', hand);
      }
      draw();
    }, HOLD);
    return undefined;
  }
  function stroke(isAuto) {
    ask('Toma strokes Gotchii.', does.side);
    if (page.fast && isAuto) return;
    rubbing('Toma strokes Gotchii.', 'stroke', isAuto);
  }
  /** The pointer, or the key, is up again. → whether something is still to be done for a short press */
  function lift() {
    clearTimeout(holding);
    holding = 0;
    const was = down;
    down = null;
    if (!was) return false;
    if (gesture?.isMine && gesture.kind === 'rub') {
      // A press without a movement is one full second by itself.
      if (page.fast) {
        if (!was.hasMoved && !gesture.isSent) rubbed();
        gesture = null;
      } else if (!was.hasMoved && !gesture.isSent) Object.assign(gesture, { isAuto: true, isHeld: false, moved: now(), since: now() });
      else gesture = null;
      return false;
    }
    if (gesture && (gesture.isMine || gesture.kind === 'press')) gesture = null;
    return !was.isTaken && !was.hasMoved;
  }

  // ─── The panel: what is told, and lists ───

  /** kind: null, 'tell' or 'list'. */
  const CLOSED = { kind: null };
  let open = CLOSED;
  /** chunks: [{ text, voice }]; the newest is what is shown, whichever view asked for it, and the log has the rest. asks: after it comes the question whether he goes where the story wants him. */
  function tell(chunks, { asks = false } = {}) {
    if (!chunks.length) return;
    open = { kind: 'tell', chunks, asks, pages: pagesOf(chunks, wordsNow()) };
    turnTo(0);
  }
  function turnTo(n) {
    const texts = open.pages[n];
    const length = lettersOf(texts);
    Object.assign(open, { page: n, length, letters: page.fast ? length : 0, since: now(), lasts: sounds.speak(texts.map(({ text }) => text).join(' '), texts[0].voice) });
  }
  /** Where the words go: beside the calendar on a phone on its side, else where the panel has them. */
  const wordsNow = () => (sheet && sheetAt.words) || layout.words;
  const isTyping = () => open.kind === 'tell' && open.letters < open.length;
  /** Whether something comes after what is told now. */
  const hasMore = () => open.kind === 'tell' && (open.page < open.pages.length - 1 || (open.asks && Boolean(state.asked)));
  /** All the letters, the next page, the question, or done. */
  function readOn() {
    if (isTyping()) open.letters = open.length;
    else if (open.page < open.pages.length - 1) turnTo(open.page + 1);
    else if (open.asks && state.asked) list(answers(), say('place'));
    else close();
  }
  function close() {
    const hadKeys = choices.contains(document.activeElement);
    open = CLOSED;
    if (hadKeys) buttons.querySelector('[data-ui="menu"]')?.focus({ preventScroll: true });
  }
  /** entries: [{ text, sentence } or { text, id, run }]; of: what opened it. */
  function list(entries, title, of = null) {
    if (!entries.length) return;
    sounds.open();
    open = { kind: 'list', entries, title, of, index: 0, first: 0 };
    measure();
  }
  function measure() {
    if (open.kind === 'tell') {
      const at = open.page / open.pages.length;
      open.pages = pagesOf(open.chunks, wordsNow());
      open.page = Math.min(open.pages.length - 1, Math.floor(at * open.pages.length));
      open.length = lettersOf(open.pages[open.page]);
      open.letters = open.length;
    }
    if (open.kind !== 'list') return;
    open.list = listOf(open.entries, layout, isTouch);
    open.first = firstFor(open.list, open.first, open.index);
  }
  function choose(index) {
    const { sentence, run } = open.entries[index];
    close();
    if (run) run();
    else ask(sentence);
    draw();
  }
  function select(index) {
    open.index = (index + open.entries.length) % open.entries.length;
    open.first = firstFor(open.list, open.first, open.index);
    sounds.move();
  }
  /** The next part of a long list, or the one before. */
  function turnList(by) {
    open.first = by > 0 ? endOf(open.list, open.first) : firstFor(open.list, 0, Math.max(0, open.first - 1));
    open.index = open.first;
    sounds.move();
    draw();
  }
  function shut() {
    sounds.close();
    close();
    draw();
  }

  const quoted = (text) => (page.get('lang') === 'fr' ? `« ${text} »` : `“${text}”`);
  const entryOf = ({ sentence, text }) => ({ sentence, text });
  const actionsLike = (pattern) => state.actions.filter(({ sentence }) => pattern.test(sentence));
  const goSentence = (place) => `Toma goes to ${place}.`;
  /** Where a story wants him, and to stay: both in words. */
  const answers = () => (state.asked ? [can(state, goSentence(state.asked)), can(state, 'Toma stays.')].filter(Boolean).map(entryOf) : []);
  /** The other places. Where the way is shut it is there as well: asked, the game says why. */
  function placeEntries() {
    const asked = answers();
    const others = PLACES.filter((place) => place !== state.here).map((place) => ({ sentence: goSentence(place), text: can(state, goSentence(place))?.text ?? upper(nameOf(state, place)) }));
    return [...asked, ...others.filter(({ sentence }) => !asked.some((one) => one.sentence === sentence))];
  }
  const lineEntries = () => state.lines.map(({ name, text }) => ({ sentence: `Toma says ${name}.`, text: quoted(text || name) }));
  const storyEntry = () => (state.act.phase === 'open' ? [] : [{ id: 'story', text: say('story'), run: tellStory }]);
  const openPage = () => page.key(new KeyboardEvent('keydown', { code: 'KeyO' }));
  /** What he can say, the story, time, what is done to Gotchii; and in a list of its own, all there is to look at. */
  function menuEntries() {
    const looks = actionsLike(/^Toma looks at /);
    // A press on the jar and on the pillow is for something else.
    const own = actionsLike(/^Toma (takes (Jar|Pillow)\.|(?!looks at |takes |puts (?!Gotchii)|goes to |stays|ends |turns ))/).filter(({ sentence }) => !Object.values(state.hands).some((thing) => sentence === `Toma takes ${thing}.`));
    return [
      ...lineEntries(),
      ...actionsLike(/^Toma ends /).map(entryOf),
      ...storyEntry(),
      ...own.map(entryOf),
      ...(ctx.wall.some(({ id }) => id === 'calendar') ? [{ id: 'calendar', text: say('page.menu'), run: takeSheet }] : []),
      ...(looks.length ? [{ id: 'looks', text: say('looks'), run: () => list(looks.map(entryOf), say('looks'), 'menu') }] : []),
      { id: 'help', text: say('help'), run: () => tell(hint()) },
      { id: 'page', text: say('page'), run: openPage },
    ];
  }
  const hint = () => (page.touch ? ['hint.touch'] : ['hint.mouse', 'hint.keys']).map((key) => ({ text: say(key), voice: 'asks' }));
  function tellStory() {
    tell(storyLines(state).map((text) => ({ text, voice: 'told' })));
  }
  const openPlaces = () => (open.kind === 'list' && open.of === 'place' ? shut() : (list(placeEntries(), say('place'), 'place'), draw()));
  const openMenu = () => (open.kind === 'list' && open.of === 'menu' ? shut() : (list(menuEntries(), say('menu'), 'menu'), draw()));
  function openLines() {
    if (open.kind === 'list' && open.of === 'lines') return shut();
    list([...lineEntries(), ...actionsLike(/^Toma ends /).map(entryOf), ...storyEntry()], say('menu'), 'lines');
    return draw();
  }

  // ─── The calendar in the hand ───

  /**
   * null while it hangs on the wall; else { month: a day of the month that is shown, on: the day that the hand is on ('before' or 'after': an arrow), tip: where
   * the finger is in the window, or null: on the day itself, pressed: when a finger pressed last, since, isLeaving }. The date is the game's; only what is looked at is here.
   */
  let sheet = null;
  /** Where it is on this page, and what is on the month that is shown. */
  let sheetAt = null;
  let month = null;
  function readMonth() {
    month = monthIn(state.lang, state.time.date, sheet.month);
  }
  function takeSheet() {
    if (sheet && !sheet.isLeaving) return;
    const { date } = state.time;
    // A press with the pointer gives no button the focus: who has it came with the keys, or has the page read to him.
    const isByKeys = document.activeElement instanceof HTMLButtonElement && main.contains(document.activeElement);
    sheet = { month: date, on: date, tip: null, pressed: -Infinity, since: now(), isLeaving: false };
    if (open.kind === 'tell') close();
    sounds.page();
    readMonth();
    layDays();
    if (isByKeys) dayNode()?.focus({ preventScroll: true });
  }
  /** Back on its nail. isAtOnce: the place is another one. */
  function hangSheet(isAtOnce = false) {
    if (!sheet) return;
    const hadKeys = days.contains(document.activeElement);
    if (isAtOnce || page.fast) sheet = null;
    else if (!sheet.isLeaving) Object.assign(sheet, { isLeaving: true, since: now() });
    if (!isAtOnce) sounds.page();
    days.hidden = true;
    measure();
    if (hadKeys) reach.querySelector('[data-thing="calendar"]')?.focus({ preventScroll: true });
  }
  const isReading = () => Boolean(sheet) && !sheet.isLeaving;
  /** The hand that points at it: the one that works when it is empty, else the other one, else none. */
  const pointing = () => [side, other(side)].find((hand) => !heldBy(hand)) ?? null;
  /** The finger is on another day, or on an arrow; what was told and read gives way to it. */
  function pointAt(on, tip = null) {
    const isOther = on !== sheet.on;
    Object.assign(sheet, { on, tip });
    if (!isOther) return;
    if (open.kind === 'tell' && !hasMore() && !isTyping()) close();
    markDay();
  }
  /** Another month is shown: nothing is said to the game. day: the one that the hand is on then; without one it stays on the arrow. */
  function turnMonth(id, day = null) {
    sheet.month = id;
    if (day) Object.assign(sheet, { on: day, tip: null });
    sounds.page();
    readMonth();
    layDays();
  }
  function moveDay(days_, months = 0) {
    const from = isDay(sheet.on) ? sheet.on : dayHere();
    const to = months ? monthAfter(from, months) : dayAfter(from, days_);
    const hadKeys = days.contains(document.activeElement);
    if (monthsBetween(sheet.month, to)) turnMonth(to, to);
    else {
      pointAt(to);
      sounds.move();
    }
    if (hadKeys) dayNode()?.focus({ preventScroll: true });
  }
  /** The date of the game becomes this day, or the game says why not. */
  function chooseDay(id) {
    if (!sent.size) ask(dayTurn(id), pointing() ?? undefined);
  }
  function pressSheet() {
    if (isDay(sheet.on)) chooseDay(sheet.on);
    else turnMonth(month[sheet.on].id);
  }

  /** The day of this month that the hand is on, or else today, or the first one. */
  const dayHere = () => (month.cells.find(({ id }) => id === sheet.on) ?? month.cells.find(({ today }) => today) ?? month.cells.find(({ own }) => own)).id;
  const dayNode = () => days.querySelector('[data-day][tabindex="0"]');
  /** Which day the hand is on, for the keys and for who reads the page aloud: one of them is in the round of Tab. */
  function markDay() {
    const at = dayHere();
    for (const node of days.querySelectorAll('[data-day]')) node.tabIndex = node.dataset.day === at ? 0 : -1;
  }
  /** The real buttons of the sheet, over its picture: the two arrows and a day for each cell, the same nodes for every month. */
  function layDays() {
    days.hidden = !isReading();
    if (!isReading()) return;
    if (!days.childElementCount) {
      const listen = (node, id, press) => {
        node.addEventListener('mousedown', (event) => event.preventDefault());
        node.addEventListener('pointermove', (event) => {
          if (event.pointerType === 'touch' || !isReading()) return;
          used = 'mouse';
          pointAt(id(), windowPoint(event));
          if (page.fast) draw();
        });
        node.addEventListener('pointerdown', ({ pointerType }) => {
          used = pointerType === 'touch' ? 'finger' : 'mouse';
          if (used === 'finger' && isReading()) (pointAt(id()), (sheet.pressed = now()), draw());
        });
        node.addEventListener('focus', () => {
          if (isReading()) (pointAt(id()), draw());
        });
        node.addEventListener('click', () => {
          if (!isReading()) return;
          if (open.kind === 'list') close();
          press();
          draw();
        });
        days.append(node);
      };
      for (const way of ['before', 'after']) listen(make('button', { type: 'button', 'data-page': way }), () => way, () => turnMonth(month[way].id));
      for (let i = 0; i < month.cells.length; i++) {
        const node = make('button', { type: 'button', 'data-day': '' });
        listen(node, () => node.dataset.day, () => chooseDay(node.dataset.day));
      }
    }
    days.setAttribute('aria-label', month.title);
    for (const way of ['before', 'after']) {
      const node = days.querySelector(`[data-page="${way}"]`);
      node.textContent = month[way].title;
      put(node, onSheet(sheetAt[way]));
    }
    days.querySelectorAll('[data-day]').forEach((node, i) => {
      const cell = month.cells[i];
      Object.assign(node.dataset, { day: cell.id, do: cell.sentence });
      node.textContent = nameOfDay(cell);
      node.toggleAttribute('data-past', cell.past);
      node.toggleAttribute('data-circled', Boolean(cell.word));
      if (cell.today) node.setAttribute('aria-current', 'date');
      else node.removeAttribute('aria-current');
      put(node, onSheet(sheetAt.cells[i]));
    });
    markDay();
  }
  const onSheet = ([x, y, w, h]) => [sheetAt.box[0] + x, sheetAt.box[1] + y, w, h];
  const nameOfDay = ({ text, word }) => upper(word ? say('page.day', { day: text, word }) : text);
  /** What the panel says of where the hand is on the sheet. */
  function daySaid() {
    if (!isDay(sheet.on)) return { name: upper(month[sheet.on].title), does: say('do.month') };
    const cell = month.cells.find(({ id }) => id === sheet.on) ?? monthIn(state.lang, state.time.date, sheet.on).cells.find(({ id }) => id === sheet.on);
    return cell.today ? { name: say('page.today', { day: nameOfDay(cell) }), does: '' } : { name: nameOfDay(cell), does: say('do.day') };
  }
  /** How far it still is above its place, px: it comes down from the wall, and goes up there. */
  function sheetRise() {
    const part = page.fast ? 1 : clamp((now() - sheet.since) / LIFT, 0, 1);
    return Math.round((sheetAt.box[1] + sheetAt.box[3]) * (sheet.isLeaving ? part ** 2 : (1 - part) ** 2));
  }
  let sheetPicture = null;
  let sheetOfKey = '';
  function sheetNow() {
    if (!sheet) return null;
    const key = JSON.stringify([sheetAt, state.lang, state.time.date, sheet.month, sheet.on]);
    if (key !== sheetOfKey) {
      sheetOfKey = key;
      readMonth();
      sheetPicture = paintSheet(sheetAt, month, sheet.on);
    }
    return { picture: sheetPicture, at: [sheetAt.box[0] + camera[0], sheetAt.box[1] + camera[1] - sheetRise()], over: isOnSheet() ? pointing() : null };
  }
  /** Whether the hand points at it now: a finger's goes away again, so that the month can be read. */
  const isOnSheet = () => isReading() && (used !== 'finger' || (!page.fast && now() - sheet.pressed < POINTS));
  /** A hand while the calendar is there: one points, the other one holds it from behind. */
  function atSheet(hand) {
    if (heldBy(hand)) return restOf(ctx, hand);
    const [x, y, wide, high] = sheetAt.box;
    const [cx, cy] = camera;
    if (hand === pointing() && isOnSheet()) {
      const box = isDay(sheet.on) ? sheetAt.cells[month.cells.findIndex(({ id }) => id === sheet.on)] : sheetAt[sheet.on];
      const [bx, by, bw, bh] = onSheet(box ?? sheetAt.cells[0]);
      // On its lower part, so that its number is read.
      const tip = sheet.tip ?? [bx + bw * 0.62, by + bh * 0.8];
      return { at: handAt(POSES.point, hand, [tip[0] + cx, tip[1] + cy], 'point'), pose: 'point', tool: null };
    }
    const at = [x + cx + wide * (hand === 'left' ? 0.16 : 0.84), y + cy + high - 5 - sheetRise()];
    return { at: handAt(POSES.grip, hand, at), pose: 'grip', tool: null };
  }

  // ─── What the player does ───

  function useHand(next) {
    mode = next;
    record.use(mode);
    sounds.move();
    aimAt(aim, on);
    refresh();
  }
  const nextHand = () => useHand(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);

  /** What the action button does now: { id, text, short, run } or null. */
  function actionNow() {
    if (isReading()) return { id: 'hang', text: say('do.hang'), short: say('do.hang.short'), run: () => hangSheet() };
    const held = heldBy(side);
    const target = isAiming ? does.target : null;
    // The blanket: around him, then one end after the other. The hat and the sock.
    if (does.kind === 'cover' && target && can(state, does.sentence)) return { id: 'cover', text: can(state, does.sentence).text, short: say(does.slot === 'gotchii.cover' ? 'do.cover.short' : 'do.wear.short'), run: () => ask(does.sentence, does.side) };
    if (does.kind === 'give' && can(state, does.sentence)) return { id: 'give', text: can(state, does.sentence).text, short: say('do.give.short'), run: () => act(does) };
    // What a held thing does by itself: the flashlight's switch under the thumb, the music box's crank by the other hand.
    const own = held && workOf(state, held);
    if (own && can(state, own[0])) return { id: 'work', text: can(state, own[0]).text, short: say(own[1]), run: () => ask(own[0], side) };
    const works = held && kindOf(held) === 'Musicbox' && [crankSays(state), other(side)];
    if (works && !heldBy(works[1]) && can(state, works[0])) return { id: 'work', text: can(state, works[0]).text, short: say(works[0].includes('winds') ? 'do.wind.short' : is(state, 'Musicbox is On') ? 'do.stop.short' : 'do.play.short'), run: () => ask(works[0], works[1]) };
    const tuck = target && !held && (target.end || target.thing === 'Gotchii') ? tuckNow(target) : null;
    if (tuck) return { id: 'tuck', text: tuck.text, short: say('do.tuck.short'), run: () => ask(tuck.sentence, tuck.hand) };
    if (mode === 'both' && target?.thing === 'Gotchii' && !heldBy('left') && !heldBy('right')) {
      const flip = can(state, 'Toma flips Gotchii.');
      if (flip) return { id: 'flip', text: flip.text, short: say('do.flip.short'), run: () => ask(flip.sentence) };
    }
    if (held) {
      const thing = nameOf(state, held);
      if (kindOf(held) === 'Sponge' && is(state, 'Sponge is Wet') && !isWrung) return { id: 'squeeze', text: say('do.squeeze', { thing }), short: say('do.squeeze.short'), run: squeeze };
      return { id: 'put', text: say('do.put', { thing }), short: say('do.put.short'), run: putDown };
    }
    // What a press on it is for something else: a candy out of the jar, him onto the pillow.
    const takes = ['treat', 'seat'].includes(does.kind) && !(does.kind === 'seat' && is(state, 'Gotchii is on Pillow')) && target?.thing && can(state, `Toma takes ${target.thing}.`);
    if (takes) return { id: 'take', text: takes.text, short: say('do.take.short'), run: () => ask(takes.sentence, side) };
    const looks = (target?.thing && can(state, `Toma looks at ${target.thing}.`)) || can(state, 'Toma looks around.');
    return looks && { id: 'look', text: looks.text, short: say('do.look.short'), run: () => ask(looks.sentence) };
  }
  /** The end of the blanket that is tucked in next: the one under the hand, else the first that is out; and the hand for it. */
  function tuckNow(target) {
    const end = target?.end ?? endsOf(ctx)[0];
    const found = end && can(state, `Toma tucks Blanket at ${end}.`);
    return found && { ...found, hand: [end.toLowerCase(), side, other(side)].find((hand) => !heldBy(hand) && (mode === 'both' || hand === side)) };
  }
  function pressAction() {
    if (open.kind === 'list') return shut();
    if (!sent.size) actionNow()?.run();
    return draw();
  }
  /** Puts down what is held, whatever else could be done here. */
  function putDown() {
    const hand = heldBy(side) ? side : ['right', 'left'].find(heldBy);
    if (hand) act(puttingDown(ctx, hand, aim));
  }
  function squeeze() {
    isWrung = true;
    sounds.squeeze();
    show('wring', side);
  }

  /** The point of the window under an event, in pixels of the view. */
  const windowPoint = ({ clientX, clientY }) => (({ left, top }) => [(clientX - left) / layout.scale, (clientY - top) / layout.scale])(field.getBoundingClientRect());
  /** What is under a finger is what is seen there now. */
  const seenAt = ([x, y]) => [x + camera[0], y + camera[1]];

  /** The hand stays above a finger that moves; near the lower edge it comes down to it, for what lies there. And back: where the finger is for a hand. */
  const overFinger = ([x, y]) => [x, y - Math.min(ABOVE, Math.max(0, layout.window.height - y))];
  const underHand = ([x, y]) => [x, y <= layout.window.height - 2 * ABOVE ? y + ABOVE : (y + layout.window.height) / 2];

  function onDown(event) {
    if (event.button > 0) return;
    const isFinger = event.pointerType === 'touch';
    used = isFinger ? 'finger' : 'mouse';
    isAiming = true;
    if (!event.isPrimary) return;
    const at = windowPoint(event);
    if (open.kind === 'list') {
      // A press beside a list closes it, and is no more than that.
      down = { at, isTaken: true, isFinger };
      return shut();
    }
    if (isReading()) {
      // Beside it: back on the wall with it, and no more than that. On its edge: nothing.
      down = { at, isTaken: true, isFinger };
      const [x, y, wide, high] = sheetAt.box;
      if (at[0] < x || at[1] < y || at[0] >= x + wide || at[1] >= y + high) hangSheet();
      return draw();
    }
    // Over the picture the words are gone once they were read.
    if (layout.panel.kind === 'side' && open.kind === 'tell' && !hasMore() && !isTyping()) close();
    field.setPointerCapture?.(event.pointerId);
    aimAt(isFinger ? seenAt(at) : sceneAt(layout, at));
    down = { at, last: at, since: now(), isFinger, hasMoved: false, isTaken: false };
    if (['touch', 'rub'].includes(does.kind) && !sent.size) touch(false);
    else if (!isFinger) {
      down.isTaken = true;
      act(does);
    }
    return draw();
  }
  function onMove(event) {
    if (event.isPrimary === false) return;
    const isFinger = event.pointerType === 'touch';
    if (isFinger && !down) return;
    used = isFinger ? 'finger' : 'mouse';
    const at = windowPoint(event);
    if (isReading()) {
      if (!isFinger) sheet.tip = at;
      return page.fast ? draw() : undefined;
    }
    if (!down) {
      isAiming = true;
      aimAt(sceneAt(layout, at));
      return page.fast ? draw() : undefined;
    }
    if (!down.last) return;
    const [dx, dy] = [at[0] - down.last[0], at[1] - down.last[1]];
    if (!down.hasMoved && Math.hypot(at[0] - down.at[0], at[1] - down.at[1]) < MOVED) return;
    down.last = at;
    if (!down.hasMoved) {
      down.hasMoved = true;
      // The bare hand on him, moving: it strokes him.
      if (holding) {
        clearTimeout(holding);
        holding = 0;
        down.isTaken = true;
        stroke(false);
      }
    }
    if (gesture?.isMine) moveRub(dx, dy);
    else if (!gesture) {
      aimAt(sceneAt(layout, isFinger ? overFinger(at) : at));
      // A tool carried over him rubs, a full spoon feeds, each time it comes.
      const isWork = does.kind === 'rub' || (does.kind === 'feed' && can(state, does.sentence));
      if (isWork && down.isFinger && !down.isOnHim && !sent.size) {
        if (does.kind === 'rub') rubbing(does.sentence, 'rub', false);
        else act(does);
      }
      down.isOnHim = isWork;
    }
    // Away from him the rubbing is over.
    if (gesture?.isMine && !isOnHim(isFinger ? seenAt(at) : sceneAt(layout, at))) {
      if (page.fast && !gesture.isSent && gesture.kind === 'rub') rubbed();
      gesture = null;
    }
    if (page.fast) draw();
  }
  const isOnHim = ([x, y]) => (([hx, hy]) => x > hx - 34 && x < hx + 98 && y > hy - 34 && y < hy + 90)(cornerOf(ctx, 'Gotchii') ?? [-999, -999]);
  /** A finger's tap is done with its last event: a list that opens under it must not be pressed by it. */
  let tapped = false;
  function onUp(event) {
    if (event.isPrimary === false || !down) return;
    const { isFinger } = down;
    const isShort = lift();
    if (isShort && does.kind === 'touch') ask('Toma pokes Gotchii.', does.side);
    else tapped = isShort && isFinger;
    if (!isFinger && !sheet) aimAt(sceneAt(layout, windowPoint(event)));
    draw();
  }
  function onClick() {
    if (!tapped) return;
    tapped = false;
    act(does);
    draw();
  }

  /** Enter, or a button of `reach`: what a press does where the hand is. */
  function pressHere() {
    if (isReading()) return pressSheet();
    if (['touch', 'rub'].includes(does.kind)) {
      if (sent.size) return;
      down = { since: now(), hasMoved: false, isTaken: false };
      touch(true);
    } else act(does);
    return undefined;
  }
  function onEnter() {
    if (open.kind === 'list') choose(open.index);
    else if (open.kind === 'tell' && (hasMore() || (!isAiming && !page.fast))) readOn();
    else {
      isAiming = true;
      pressHere();
    }
    draw();
  }
  function onEnterUp() {
    const isShort = lift();
    if (isShort && does.kind === 'touch') ask('Toma pokes Gotchii.', does.side);
    draw();
  }
  function onArrow(way, isStep) {
    if (open.kind === 'list') {
      if (way === 'up') select(open.index - 1);
      if (way === 'down') select(open.index + 1);
      return draw();
    }
    if (isReading()) {
      moveDay(WAYS[way][0] + WAYS[way][1] * 7);
      return draw();
    }
    isAiming = true;
    if (isStep) aimAt([aim[0] + WAYS[way][0] * SQUARE, aim[1] + WAYS[way][1] * SQUARE]);
    else {
      const from = targets.find(({ id }) => id === on)?.point ?? aim;
      const target = nextTarget(targets, from, way, on);
      if (target) goTo(target);
      else sounds.bump();
    }
    return draw();
  }
  const goNext = (by) => ask(goSentence(PLACES[(PLACES.indexOf(state.here) + by + PLACES.length) % PLACES.length]));

  const KEYS = {
    Enter: onEnter, NumpadEnter: onEnter, KeyF: pressAction, Space: pressAction, KeyQ: () => (putDown(), draw()), KeyT: openLines, KeyM: openMenu, KeyG: () => goNext(1), KeyB: () => openPlaces(),
    Digit1: () => useHand('left'), Digit2: () => useHand('right'), Digit3: () => useHand('both'), Escape: () => (open.kind === 'list' ? shut() : isReading() && (hangSheet(), draw())),
    PageUp: () => isReading() && (moveDay(0, -1), draw()), PageDown: () => isReading() && (moveDay(0, 1), draw()),
  };
  /** After a press with the pointer the keys are the hand's again, not the button's that was pressed. */
  let isPressed = false;
  function onKey(event) {
    const { target, code } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (views.contains(target)) {
      if (!isPressed || views.querySelector(':popover-open')) return;
      target.blur();
    }
    // A button that has the keys takes these itself.
    const isButton = target instanceof HTMLButtonElement && main.contains(target);
    if (isButton && ['Enter', 'Space', 'NumpadEnter'].includes(code)) return;
    if (ARROWS[code]) {
      used = 'keys';
      event.preventDefault();
      onArrow(ARROWS[code], event.shiftKey);
    } else if (code === 'KeyG' && event.shiftKey) {
      event.preventDefault();
      if (!event.repeat) goNext(-1);
    } else if (KEYS[code] && !event.shiftKey) {
      used = 'keys';
      event.preventDefault();
      if (!event.repeat) KEYS[code]();
    } else if (page.key(event)) event.preventDefault();
  }
  const onKeyUp = ({ code }) => ['Enter', 'NumpadEnter'].includes(code) && down && !down.at && onEnterUp();
  const onBlur = () => {
    if (down) lift();
    draw();
  };

  // ─── The buttons: real ones, over their pictures ───

  const put = (node, [x, y, wide, high]) => {
    const { scale, left, top } = layout;
    Object.assign(node.style, { left: `${left + x * scale}px`, top: `${top + y * scale}px`, width: `${wide * scale}px`, height: `${high * scale}px` });
  };
  function addButton(id, listen) {
    const node = make('button', { type: 'button', 'data-ui': id });
    node.addEventListener('mousedown', (event) => event.preventDefault());
    node.addEventListener('click', listen);
    buttons.append(node);
    return node;
  }
  const nodes = {
    left: addButton('hand-left', () => useHand('left')),
    right: addButton('hand-right', () => useHand('right')),
    both: addButton('hand-both', () => useHand('both')),
    hands: addButton('hands', nextHand),
    action: addButton('action', pressAction),
    place: addButton('place', openPlaces),
    menu: addButton('menu', openMenu),
    next: addButton('box-next', () => {
      if (open.kind === 'tell') readOn();
      draw();
    }),
  };
  function layButtons() {
    for (const [id, node] of Object.entries(nodes)) {
      const at = layout.buttons[id];
      node.hidden = !at;
      if (at) put(node, at);
    }
    // Without a button of its own it is in the menu, and stays there for who reads the page aloud.
    views.classList.toggle('away', !layout.buttons.views);
    put(views, layout.buttons.views ?? [0, 0, 1, 1]);
    put(field, [0, 0, layout.window.width, layout.window.height]);
    sheetAt = sheetOf(layout);
    if (sheet) layDays();
  }

  /** The buttons of a list, over its rows. */
  let choicesOf = null;
  function layChoices({ rows, less, more }) {
    if (choicesOf !== open) {
      const hadKeys = choices.contains(document.activeElement) || buttons.contains(document.activeElement);
      choicesOf = open;
      choices.replaceChildren();
      if (open.kind === 'list') {
        const mine = open;
        choices.setAttribute('aria-label', open.title);
        open.entries.forEach(({ text, sentence, id }, i) => {
          const node = make('button', { type: 'button', ...(sentence ? { 'data-do': sentence } : { 'data-entry': id }), 'data-index': i, text });
          node.addEventListener('mousedown', (event) => event.preventDefault());
          node.addEventListener('focus', () => {
            if (open !== mine || open.index === i) return;
            select(i);
            draw();
          });
          node.addEventListener('pointermove', ({ pointerType }) => {
            if (pointerType === 'touch' || open !== mine || open.index === i) return;
            open.index = i;
            draw();
          });
          node.addEventListener('click', () => open === mine && choose(i));
          choices.append(node);
        });
        for (const [ui, by] of [['more', 1], ['less', -1]]) {
          const node = make('button', { type: 'button', 'data-ui': `list-${ui}`, tabindex: '-1', text: say(ui) });
          node.addEventListener('mousedown', (event) => event.preventDefault());
          node.addEventListener('click', () => open === mine && turnList(by));
          choices.append(node);
        }
        // Whoever plays with Tab and Enter stays in what has opened.
        if (hadKeys) choices.querySelector('button')?.focus({ preventScroll: true });
      }
    }
    if (open.kind !== 'list') return;
    const seen = new Map(rows.map(({ index, box }) => [index, box]));
    for (const node of choices.querySelectorAll('[data-index]')) {
      const box = seen.get(Number(node.dataset.index));
      node.classList.toggle('away', !box);
      // The arrows at the right have their own place.
      if (box) put(node, [box[0], box[1], box[2] - (less || more ? 24 : 0), box[3]]);
      else node.removeAttribute('style');
    }
    for (const [ui, at] of [['list-less', less], ['list-more', more]]) {
      const node = choices.querySelector(`[data-ui="${ui}"]`);
      node.hidden = !at;
      if (at) put(node, at);
    }
  }

  /** What there is within reach as buttons in the order of reading, for who has no pointer and sees no picture: each says what a press on it does. */
  let reachOf = '';
  function layReach() {
    const entries = [];
    const sorted = [...targets].sort((a, b) => Math.round((a.point[1] - b.point[1]) / 40) || a.point[0] - b.point[0]);
    for (const target of sorted) {
      const point = pointOn(ctx, target, heldBy(workingHand(state, mode, target)));
      const what = doing(ctx, targets, workingHand(state, mode, targetAt(targets, point)), point);
      // Two pictures on one wall are one thing to look at.
      const add = (sentence, text) => entries.some((one) => one.text === text) || entries.push({ id: target.id, sentence, text });
      if (what.kind === 'touch') for (const each of ['strokes', 'pokes', 'presses']) add(`Toma ${each} Gotchii.`, can(state, `Toma ${each} Gotchii.`)?.text ?? nameOf(state, 'Gotchii'));
      else add(null, [nameHere(target), textOf(what)].filter(Boolean).join('. '));
    }
    for (const { sentence, text } of [...lineEntries(), ...placeEntries()]) entries.push({ id: null, sentence, text });
    const key = JSON.stringify([entries, state.lang]);
    if (key === reachOf) return;
    reachOf = key;
    const was = [...reach.children].indexOf(document.activeElement);
    reach.setAttribute('aria-label', say('things'));
    reach.replaceChildren(
      ...entries.map(({ id, sentence, text }) => {
        const node = make('button', { type: 'button', text: upper(text), ...(id ? { 'data-thing': id } : {}), ...(sentence ? { 'data-say': sentence } : {}) });
        const target = () => targets.find((one) => one.id === id);
        node.addEventListener('focus', () => {
          if (id && target()) goTo(target());
          draw();
        });
        node.addEventListener('click', () => {
          if (open.kind === 'list') close();
          if (isReading()) hangSheet();
          if (id && target()) goTo(target());
          if (sentence) ask(sentence, id ? does.side : undefined);
          else {
            pressHere();
            lift();
          }
          draw();
        });
        return node;
      }),
    );
    if (was >= 0) reach.children[Math.min(was, reach.childElementCount - 1)]?.focus({ preventScroll: true });
  }
  function nameHere(target) {
    if (!target) return '';
    return upper(target.thing && state.texts[target.thing] ? nameOf(state, target.thing) : say(`own.${target.id}`));
  }
  /** What a press does, in words. */
  function textOf({ kind, sentence, thing }) {
    if (kind === 'touch') return say('do.touch');
    if (kind === 'story') return say('do.story');
    if (kind === 'own') return say('do.own');
    if (kind === 'page') return say('do.page');
    if (kind === 'put') return say('do.put', { thing: nameOf(state, thing) });
    if (kind === 'rub') return `${can(state, sentence)?.text ?? ''}${can(state, sentence) ? '. ' : ''}${say('do.rub')}`;
    return can(state, sentence)?.text ?? '';
  }

  // ─── What moves ───

  /** Where each hand is now: { at, pose, tool, lift }, on its way to where it has to be. */
  const hands = { left: null, right: null };
  /** Where things are still on their way to: { thing: { from: [dx, dy], since } }. */
  const moving = new Map();
  let shaking = { left: 0, right: 0 };
  let camera = [0, 0];
  let drops = [];
  let chewing = 0;
  let cut = null;
  function shake(hand) {
    if (!page.fast) shaking[hand] = now() + SHAKE;
  }
  /** What is seen of a deed that takes its time by itself. */
  function show(kind, hand, more = {}) {
    if (!page.fast) gesture = { kind, side: hand, since: now(), lasts: LASTS[kind], by: [0, 0], isAuto: ['rub', 'stroke'].includes(kind), ...more };
  }
  const partOf = (one) => clamp((now() - one.since) / one.lasts, 0, 1);

  /** Where a hand belongs now. */
  function wanted(hand) {
    if (isReading()) return atSheet(hand);
    const works = hand === side;
    const deed = gesture && gesture.side === hand ? { kind: gesture.kind, end: gesture.end, by: gesture.by, part: Number.isFinite(gesture.lasts) ? partOf(gesture) : 0.5 } : null;
    const busy = handFor(ctx, side, aim, does, null).at;
    if (!isAiming && !deed) return restOf(ctx, hand);
    if (mode === 'both' && !heldBy('left') && !heldBy('right')) {
      const sign = hand === 'left' ? -1 : 1;
      if (does.target?.thing === 'Gotchii' || does.target?.end) return handFor(ctx, hand, aim, does.target.end ? { target: null } : does, deed ?? { kind: endsOf(ctx).includes(upper(hand)) ? 'hem' : 'cup' });
      return works ? handFor(ctx, hand, aim, does, deed) : handFor(ctx, hand, [aim[0] + sign * 48, aim[1] + 4], null, null);
    }
    if (!works && !deed) return restOf(ctx, hand, busy);
    return handFor(ctx, hand, aim, does.side === hand ? does : { target: null }, deed);
  }
  let moved = 0;
  function moveHands() {
    const time = now();
    const passed = Math.min(100, time - moved);
    moved = time;
    const [near, turn] = page.fast ? [1, 1] : [1 - Math.exp(-passed / 28), 1 - Math.exp(-passed / 45)];
    let isMoving = false;
    for (const hand of ['left', 'right']) {
      const to = wanted(hand);
      const pose = POSES[to.pose];
      const was = hands[hand];
      if (!was) {
        hands[hand] = { at: to.at, pose, tool: to.tool, lift: 0 };
        continue;
      }
      const ease = (from, end) => from.map((number, i) => (Math.abs(end[i] - number) < 0.4 ? end[i] : number + (end[i] - number) * near));
      const at = ease(was.at, to.at);
      const tool = to.tool && (was.tool ? ease(was.tool, to.tool) : to.tool);
      const isFar = Math.hypot(at[0] - to.at[0], at[1] - to.at[1]) > 0.5;
      if (isFar || was.to !== to.pose) isMoving = true;
      const left = was.to === to.pose ? (was.left ?? 0) * (1 - turn) : 1;
      hands[hand] = { at, tool, to: to.pose, left: left < 0.03 ? 0 : left, pose: left < 0.03 ? pose : mixPose(was.pose, pose, turn), lift: heldBy(hand) && !(does.target?.thing === 'Gotchii') ? 4 : isFar ? 3 : 0 };
      if (left >= 0.03) isMoving = true;
    }
    const wantedCamera = cameraAt(layout, aim);
    const isEased = !page.fast && used !== 'mouse';
    camera = isEased ? camera.map((number, i) => (Math.abs(wantedCamera[i] - number) < 1 ? wantedCamera[i] : Math.round(number + (wantedCamera[i] - number) * Math.max(near * 0.5, 1 / Math.abs(wantedCamera[i] - number))))) : wantedCamera;
    return isMoving || camera.some((number, i) => number !== wantedCamera[i]);
  }

  /** Drops that fall from the sponge, a note of suds. */
  function dropsNow() {
    if (gesture?.kind === 'treat' && partOf(gesture) < 0.6) return (([x, y]) => [{ kind: 'candy', x: x - 4, y: y - 4 }])(treatAt(ctx, gesture.side, partOf(gesture)));
    if (gesture?.kind !== 'wring' && !(gesture?.kind === 'rub' && kindOf(heldBy(gesture.side) ?? '') === 'Sponge')) return [];
    const tool = hands[gesture.side]?.tool;
    if (!tool) return [];
    const time = (now() - gesture.since) / 1000;
    const isWring = gesture.kind === 'wring';
    return Array.from({ length: isWring ? 6 : 3 }, (_, i) => {
      const at = (time * (isWring ? 2.4 : 1.6) + i * 0.37) % 1;
      return { kind: isWring || i % 2 ? 'drop' : 'bubble', x: tool[0] + 8 + ((i * 17) % 34), y: tool[1] + 26 + at * at * 22 };
    });
  }

  // ─── What is drawn ───

  let image = null;
  let panelScreen = null;
  let panelOf = '';
  let panelAt = { rows: [], words: null };
  let shownFacts = [];
  let shownFace = null;
  let last = null;

  const textsNow = (action) => {
    const [, , wide, high] = layout.buttons.action;
    // Whole words, or the short ones: never the first half of a sentence.
    const isLong = high >= 40 || (wide >= 90 && widthOf(action?.text ?? '') <= wide - 6);
    return { action: action ? (isLong ? action.text : action.short) : '', place: upper(nameOf(state, state.here).replace(/^(the|le|la|l’|l')\s*/i, '')), menu: say('menu'), views: say('views') };
  };
  function drawPanel(beat) {
    const action = actionNow();
    const target = isAiming ? does.target : null;
    const texts = textsNow(action);
    const told = open.kind === 'tell' ? { page: open.pages[open.page], letters: open.letters, isLast: !hasMore() } : null;
    const idle = isReading() ? daySaid() : target ? { name: nameHere(target), does: textOf(does) } : null;
    const shownList = open.kind === 'list' ? { list: open.list, first: open.first, index: open.index } : null;
    const wordsLow = layout.panel.kind === 'side' && aim[1] - camera[1] < layout.window.height / 3 && isAiming && !isReading();
    const isSaid = open.kind === 'list' && layout.panel.kind === 'side' ? null : idle;
    const seen = sheet && sheetAt.words ? { ...layout, words: sheetAt.words, isBeside: true } : layout;
    const key = JSON.stringify([seen, mode, texts, state.asked, told && [told, beat % 2], isSaid, shownList && [open.first, open.index, open.entries.length, open.title], wordsLow]);
    nodes.next.hidden = open.kind !== 'tell';
    if (key === panelOf && choicesOf === open) return;
    panelOf = key;
    panelScreen.clear(CLEAR);
    panelAt = paintPanel(panelScreen, seen, { mode, texts, asks: Boolean(state.asked), isActing: Boolean(action), told, idle: isSaid, list: shownList, beat, wordsLow });
    if (open.kind === 'tell' && panelAt.words) put(nodes.next, panelAt.words);
    for (const [id, text] of Object.entries({ left: say('left'), right: say('right'), both: say('both'), hands: say(mode), action: action?.text ?? '', place: `${say('place')}. ${say('place.now', { place: nameOf(state, state.here) })}`, menu: say('menu'), next: say('next') })) {
      if (nodes[id].textContent !== text) nodes[id].textContent = text;
    }
    for (const id of MODES) nodes[id].setAttribute('aria-pressed', String(mode === id));
    nodes.place.toggleAttribute('data-asks', Boolean(state.asked));
    layChoices(panelAt);
  }

  function draw() {
    if (!layout) return false;
    if (painted !== state.time.period) paint();
    const time = now();
    const beat = page.fast ? 0 : Math.floor(time / BEAT);
    days.classList.toggle('pointed', isReading() && pointing() !== null);
    const isMoving = moveHands();
    // Who turns the crank of what the other hand holds is over it.
    const order = ['wind', 'crank'].includes(gesture?.kind) && gesture.side !== side ? [side, other(side)] : [other(side), side];
    const shift = (hand) => (shaking[hand] > time ? Math.sin(((shaking[hand] - time) / SHAKE) * Math.PI * 6) * 3 : 0);
    const drawnHands = order.map((hand) => {
      const { at, pose, tool, lift: up } = hands[hand];
      const by = shift(hand);
      return { side: hand, at: [Math.round(at[0] + by), Math.round(at[1])], pose, tool: tool && [Math.round(tool[0] + by), Math.round(tool[1])], lift: up };
    });
    const his = cornerOf(ctx, 'Gotchii') ?? [0, 0];
    const busy = hands[side].at;
    const far = [busy[0] - his[0] - 32, busy[1] - his[1] - 32];
    const isNear = isAiming && Math.hypot(...far) < 130;
    const isRub = gesture?.kind === 'rub';
    const tool = isRub ? kindOf(heldBy(gesture.side) ?? '') : null;
    const him = {
      look: isNear ? [clamp(far[0] / 50, -1, 1), clamp(far[1] / 50, -1, 1)] : [0, 0],
      squash: gesture?.kind === 'press' ? 1 : gesture?.kind === 'poke' ? Math.sin(partOf(gesture) * Math.PI) * 0.4 : 0,
      chew: chewing > time && !(gesture?.kind === 'treat' && partOf(gesture) < 0.6),
      isBlinking: !page.fast && time % 4300 < 130,
      suds: tool === 'Sponge' && is(state, 'Sponge is Wet') ? 1 : 0,
      side: isRub ? gesture.side : 'right',
      less: isRub && gesture.isMine && canDo() ? { [tool === 'Brush' ? 'Tangle' : 'Dirt']: tool === 'Towel' ? 0 : meter.seconds * (steps[gesture.sentence] ?? 0.25) } : {},
    };
    const shifts = Object.fromEntries([...moving].map(([thing, { from, since }]) => (([part]) => [thing, from.map((number) => number * (1 - part))])([1 - (1 - clamp((time - since) / SLIDE, 0, 1)) ** 2])));
    const { screen, light, facts, face } = scene.draw({ ctx, hands: drawnHands, does: isAiming && !gesture ? does : null, him, moved: shifts, drops: dropsNow(), beat, grid: hasGrid, sheet: sheetNow() });
    shownFacts = facts;
    shownFace = face;
    drawPanel(beat);
    lay(screen, light);
    return isMoving;
  }
  /** Numbers → colours, once for the whole page: the place in the colours of its light, the panel over it in its own. */
  function lay(screen, light) {
    const { width, height, window: seen } = layout;
    const to = new Uint32Array(image.data.buffer);
    let [day, dark] = colours;
    let [from, lit, [cx, cy]] = [screen.data, light, camera];
    if (cut) {
      const part = clamp((now() - cut.since) / CUT.ms, 0, 2);
      const share = Math.round((part < 1 ? part : 2 - part) * CUT.steps) / CUT.steps;
      if (part < 1) [from, lit, [cx, cy]] = [cut.data, cut.light, cut.camera];
      if (share > 0) [day, dark] = sets.map((set) => packed(set.map((hex) => mixed(hex, sets[1][12], share))));
    }
    const { width: across } = layout.scene;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const over = panelScreen.data[y * width + x];
        if (over !== CLEAR) to[y * width + x] = pageColours[over];
        else if (x < seen.width && y < seen.height) {
          const at = (y + cy) * across + x + cx;
          to[y * width + x] = (lit[at] ? day : dark)[from[at]];
        }
      }
    }
    last = { data: screen.data, light, camera: [...camera] };
    context.putImageData(image, 0, 0);
  }

  function arrange() {
    const { width, height } = main.getBoundingClientRect();
    isTouch = page.touch;
    const form = layout?.form;
    const was = layout && [aim[0] / layout.scene.width, aim[1] / layout.scene.height];
    layout = layoutOf({ width: Math.max(1, width), height: Math.max(1, height), isTouch });
    if (form !== layout.form || canvas.width !== layout.width || canvas.height !== layout.height) {
      [canvas.width, canvas.height] = [layout.width, layout.height];
      image = context.createImageData(layout.width, layout.height);
      panelScreen = createScreen(layout.width, layout.height);
      [hands.left, hands.right, cut] = [null, null, null];
    }
    Object.assign(canvas.style, { left: `${layout.left}px`, top: `${layout.top}px`, width: `${layout.width * layout.scale}px`, height: `${layout.height * layout.scale}px` });
    look();
    aimAt(was ? [was[0] * layout.scene.width, was[1] * layout.scene.height] : [layout.scene.width * 0.7, layout.scene.height * 0.8]);
    camera = cameraAt(layout, aim);
    layButtons();
  }
  function refresh() {
    panelOf = '';
    choicesOf = null;
    measure();
    draw();
  }

  /** One frame: what moves goes on; nothing is drawn while nothing changes. */
  let frame = 0;
  let soFar = '';
  let wasMoving = false;
  function run() {
    frame = requestAnimationFrame(run);
    const time = now();
    if (gesture?.isMine) rub();
    else if (gesture && partOf(gesture) >= 1) gesture = null;
    if (gesture?.isAuto && !gesture.isMine) gesture.by = [Math.sin((time - gesture.since) / 110) * 7, Math.sin((time - gesture.since) / 220) * 5];
    for (const [thing, { since }] of moving) if (time - since >= SLIDE) moving.delete(thing);
    if (cut && time - cut.since >= CUT.ms * 2) cut = null;
    if (sheet?.isLeaving && time - sheet.since >= LIFT) sheet = null;
    const isLifting = sheet && time - sheet.since < LIFT + 40;
    if (isTyping()) open.letters = Math.min(open.length, Math.floor(((time - open.since) / Math.max(1, open.lasts)) * open.length) + 1);
    const isBusy = wasMoving || gesture || moving.size || cut || isLifting || Math.max(shaking.left, shaking.right) > time || chewing > time;
    const so = [isBusy && Math.floor(time / 30), Math.floor(time / BEAT), time % 4300 < 130, open.letters, open.page, aim, mode, sheet && [sheet.month, sheet.on, sheet.tip, isOnSheet()]].join();
    if (!blend() && so === soFar) return;
    soFar = so;
    wasMoving = draw();
  }

  // ─── What comes from the game ───

  /** What the last such turn changed of him, for what the rubbing takes in advance. */
  const steps = {};
  function noteTurn(turn) {
    const texts = lines(turn, page);
    if (!texts.length) return;
    log.append(make('div', {}, texts.map((text) => make('p', { text }))));
    while (log.childElementCount > KEPT) log.firstElementChild.remove();
  }
  /** The places whose description he was given already, since this view is here: coming back, he is only told that he goes. */
  const known = new Set();
  const isGoing = ({ action }) => /^Going To The /.test(action ?? '');
  /** What is told of a turn, each with the voice that says it. */
  function chunksOf(turn) {
    if (!turn.ok) return lines(turn, page).map((text) => ({ text, voice: 'no' }));
    // The first time he is told what the place is, not that he went: that he has seen.
    const isNew = isGoing(turn) && !known.has(state.here);
    const went = isNew ? turn.telling.find(({ kind, by }) => kind === 'told' && !by) : null;
    return turn.telling.filter((entry) => entry !== went).flatMap((entry) => {
      // Of a place that he goes to only what it is, and once: the rest is in the picture.
      if (entry.kind === 'place' && isGoing(turn)) return isNew ? (known.add(state.here), [{ text: entry.text, voice: 'told' }]) : [];
      return lines({ ...turn, telling: [entry] }, page).map((text) => ({ text, voice: entry.kind === 'said' ? 'said' : entry.kind === 'asked' ? 'asks' : 'told' }));
    });
  }
  function begin() {
    const told = [...placeLines(state), ...storyLines(state)];
    log.replaceChildren(make('div', {}, told.map((text) => make('p', { text }))));
    status.draw(state);
    known.clear();
    known.add(state.here);
    const asks = state.asked ? lines({ ok: true, telling: [{ kind: 'asked', name: state.asked, text: nameOf(state, state.asked) }], state }, page) : [];
    // Of the place only what it is: the rest is in the picture.
    tell([{ text: placeLines(state)[0], voice: 'told' }, ...storyLines(state).map((text) => ({ text, voice: 'told' })), ...hint(), ...asks.map((text) => ({ text, voice: 'asks' }))], { asks: asks.length > 0 });
  }

  const holds = (one) => ['left', 'right'].map((hand) => one.hands[hand]);
  function onTurn(turn) {
    const [before, wereSpots, wereAt] = [state, ctx.spots, (thing) => cornerOf(ctx, thing)];
    const toolWas = (thing) => ['left', 'right'].map((hand) => (before.hands[hand] === thing ? hands[hand]?.tool : null)).find(Boolean);
    const from = Object.fromEntries([...Object.keys(wereSpots).map((thing) => [thing, wereAt(thing)]), ...holds(before).filter(Boolean).map((thing) => [thing, toolWas(thing)])]);
    state = turn.state;
    const isMine = turn.by === ME;
    if (turn.ok && turn.kind === 'control' && turn.sentence === 'reset' && turn.arg === 'scene') record.clear();
    // What a hand has taken has no place of its own any more, in no form.
    for (const thing of holds(state)) if (thing && !holds(before).includes(thing)) record.take(state, thing);
    if (putting && isMine) {
      if (turn.ok && holds(before).includes(putting.thing) && !holds(state).includes(putting.thing)) record.put(state, layout.form, putting.thing, putting.spot);
      putting = null;
    }
    if (!is(state, 'Sponge is Wet') || turn.action === 'Soaking') isWrung = false;
    if (before.here !== state.here && !page.fast && last) cut = { since: now(), data: Uint8Array.from(last.data), light: last.light, camera: last.camera };
    if (sheet && state.here !== before.here) hangSheet(true);
    look();
    if (sheet) {
      // The month of the date is shown again when it has become another one.
      if (before.time.date !== state.time.date) Object.assign(sheet, { month: state.time.date, on: turn.sentence === 'pulse' ? sheet.on : state.time.date, tip: turn.by === ME ? sheet.tip : null });
      readMonth();
      layDays();
    }
    if (turn.sentence === 'pulse') {
      aimAt(aim, on);
      status.draw(state);
      return draw();
    }
    // Under the hand, once the thing is gone, is the place where it lay.
    if (!down && on && !targets.some(({ id }) => id === on)) on = null;
    aimAt(aim, on);
    if (turn.ok && turn.kind === 'control') {
      if (['open', 'close', 'reset', 'back', 'lang'].includes(turn.sentence)) {
        if (turn.sentence !== 'lang') [gesture, putting] = [null, null];
        begin();
        return draw();
      }
    }
    status.draw(state);
    noteTurn(turn);
    // Nobody is told of what another view was refused.
    if (!turn.ok && !isMine) return draw();
    if (open.kind === 'list') close();
    const sounded = turn.telling.some(({ kind }) => kind === 'resolved') ? sounds.resolved : turn.telling.some(({ kind }) => kind === 'beat') ? sounds.beat : null;
    if (!turn.ok) {
      sounds.refuse();
      shake(sheet ? (pointing() ?? side) : (turn.hand ?? side));
    } else {
      if (sounded) sounded();
      else if (turn.action) sounds.deed(turn.action);
      picture(turn, before, from, isMine);
    }
    tell(chunksOf(turn), { asks: turn.telling.some(({ kind }) => kind === 'asked') });
    return draw();
  }
  /** What is seen of a deed: things on their way, the hand at work, also when it was asked for elsewhere. */
  function picture(turn, before, from, isMine) {
    for (const what of ['Dirt', 'Tangle']) {
      const by = (value(before, 'Gotchii', what) ?? 0) - (value(state, 'Gotchii', what) ?? 0);
      if (by > 0 && turn.kind === 'do') steps[turn.sentence] = by;
    }
    if (page.fast) return;
    if (before.here === state.here) {
      for (const hand of ['left', 'right']) {
        const thing = state.hands[hand];
        // It goes up into the hand from where it lay.
        if (thing && !holds(before).includes(thing) && from[thing] && hands[hand]) hands[hand].tool = from[thing];
      }
      for (const thing of holds(before)) {
        if (!thing || holds(state).includes(thing) || !ctx.spots[thing]) continue;
        const to = cornerOf(ctx, thing);
        const start = from[thing] ?? [to[0], layout.scene.height];
        moving.set(thing, { from: [start[0] - to[0], start[1] - to[1]], since: now() });
      }
      // He goes to the pillow, and what lies beside or over him goes with him.
      for (const thing of Object.keys(ctx.spots)) if (from[thing] && !moving.has(thing) && !holds(before).includes(thing)) {
        const [to, start] = [cornerOf(ctx, thing), from[thing]];
        if (Math.hypot(start[0] - to[0], start[1] - to[1]) > 2) moving.set(thing, { from: [start[0] - to[0], start[1] - to[1]], since: now() });
      }
    }
    const kind = MOVES[turn.action];
    if (!kind || (kind === 'crank' && state.here !== before.here)) return;
    if (kind === 'feed') chewing = now() + 1300;
    if (kind === 'treat') chewing = now() + 2000;
    if (gesture?.isMine) return;
    if (gesture?.kind === 'press' && isMine) return;
    if (!isMine) {
      // Somebody else had it done: the hand goes there.
      const thing = INTO[turn.action] || kind === 'dip' ? (INTO[turn.action] ?? 'Bowl') : 'Gotchii';
      const target = targets.find((one) => (['wind', 'crank'].includes(kind) ? one.id === 'crank' : one.thing === thing));
      if (target) {
        const hand = turn.hand ?? ['right', 'left'].find((one) => TOOLS[kindOf(state.hands[one] ?? '')]);
        isAiming = true;
        aimAt(pointOn(ctx, target, Boolean(hand)), target.id);
      }
    }
    // The text does not say which hand drew it.
    const end = kind === 'tuck' ? /(Left|Right)/.exec(turn.action)[1] : undefined;
    if (['wind', 'crank'].includes(kind)) {
      // At a box that is held it is the other hand's.
      const holder = ['left', 'right'].find((hand) => kindOf(heldBy(hand) ?? '') === 'Musicbox');
      return show(kind, holder ? other(holder) : heldBy(side) ? other(side) : side);
    }
    if (kind === 'treat') return show(kind, turn.hand && !heldBy(turn.hand) ? turn.hand : heldBy(side) ? other(side) : side);
    show(kind, turn.hand ?? (kind === 'tuck' && mode === 'both' && !heldBy(end.toLowerCase()) ? end.toLowerCase() : side), { end });
  }

  // ─── To the page, and away again ───

  const onPointer = () => {
    if (page.touch === isTouch) return;
    arrange();
    refresh();
  };
  const onAnyDown = () => (isPressed = true);
  const onTab = ({ code }) => code === 'Tab' && (isPressed = false);
  views.addEventListener('toggle', () => isPressed && setTimeout(() => views.contains(document.activeElement) && document.activeElement.blur()), true);
  function name() {
    log.setAttribute('aria-label', say('log'));
    main.setAttribute('aria-label', say('title'));
  }
  const observer = new ResizeObserver(() => {
    arrange();
    refresh();
  });

  paint();
  arrange();
  name();
  begin();
  draw();
  observer.observe(main);
  for (const [type, fn] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onBlur], ['click', onClick]]) field.addEventListener(type, fn);
  // The right button goes on to the next hand.
  field.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (event.pointerType !== 'touch') nextHand();
  });
  const listens = [['keydown', onKey], ['keyup', onKeyUp], ['blur', onBlur], ['pointerdown', onAnyDown, true], ['keydown', onTab, true], ['pointerup', onPointer]];
  for (const [type, fn, capture = false] of listens) addEventListener(type, fn, capture);
  const offs = [
    link.on(onTurn),
    page.on(({ key }) => {
      if (key === 'vision' || key === 'skin') paint();
      if (key === 'lang') {
        name();
        arrange();
        if (sheet) readMonth();
        if (open.kind === 'list') close();
      }
      if (['vision', 'skin', 'lang'].includes(key)) refresh();
    }),
  ];
  if (!page.fast) frame = requestAnimationFrame(run);

  // ─── For the checks: what makes this view say a sentence ───

  function plan(asked) {
    const line = state.lines.find(({ name: each }) => plain(`Toma says ${each}.`) === plain(asked));
    const day = /^Toma turns (?:the )?Calendar "([^"]+)"\.$/.exec(asked)?.[1];
    const goal = line ? `Toma says ${line.name}.` : day ? dayTurn(day) : (can(state, asked)?.sentence ?? plain(asked));
    const by = page.touch ? 'finger' : used;
    const all = [];
    const add = (...more) => more.forEach((one) => all.push(one));
    const done = () => [...all, { wait: 'settled' }];
    if (open.kind === 'list') add(by === 'keys' ? { press: 'Escape' } : { click: `[data-ui="${open.of === 'place' ? 'place' : 'menu'}"]` });
    if (open.kind === 'list' && by !== 'keys' && open.of !== 'place' && open.of !== 'menu') add({ click: '[data-ui="menu"]' });
    // By keys what is told is read to its end first.
    if (by === 'keys' && open.kind === 'tell') for (let i = open.page; i < open.pages.length - 1; i++) add(...(page.fast ? [] : [{ wait: 'settled' }]), { press: 'Enter' });
    const asks = open.kind === 'tell' && open.asks && answers().length;
    if (by === 'keys' && asks) add({ press: 'Enter' }, { press: 'Escape' });

    if (day) return planDay(day, by, add) ? done() : null;
    if (isReading()) add(by === 'keys' ? { press: 'Escape' } : { click: '[data-ui="action"]' }, { wait: 'settled' });
    /** Chooses one of these entries, their list open. */
    const pick = (entries) => {
      const index = entries.findIndex(({ sentence }) => sentence === goal);
      if (by === 'keys') {
        for (let i = 0; i < index; i++) add({ press: 'ArrowDown' });
        add({ press: 'Enter' });
        return;
      }
      const rows = listOf(entries, layout, isTouch);
      for (let first = 0; endOf(rows, first) <= index; first = endOf(rows, first)) add({ click: '[data-ui="list-more"]' });
      add({ click: `[data-do=${JSON.stringify(goal)}]` });
    };
    if (/^Toma (goes to|stays)/.test(goal)) {
      const entries = placeEntries();
      if (!entries.some(({ sentence }) => sentence === goal)) return null;
      add(by === 'keys' ? { press: 'KeyB' } : { click: '[data-ui="place"]' });
      pick(entries);
      return done();
    }
    if (!line) {
      const how = planHand(goal, by);
      if (how) {
        add(...how);
        return done();
      }
    }
    const entries = menuEntries();
    const isIn = entries.some(({ sentence }) => sentence === goal);
    const looks = isIn ? null : actionsLike(/^Toma looks at /).map(entryOf);
    if (!isIn && !looks.some(({ sentence }) => sentence === goal)) return null;
    add(by === 'keys' ? { press: 'KeyM' } : { click: '[data-ui="menu"]' });
    if (isIn) pick(entries);
    else {
      const index = entries.findIndex(({ id }) => id === 'looks');
      if (by === 'keys') {
        for (let i = 0; i < index; i++) add({ press: 'ArrowDown' });
        add({ press: 'Enter' });
      } else {
        const rows = listOf(entries, layout, isTouch);
        for (let first = 0; endOf(rows, first) <= index; first = endOf(rows, first)) add({ click: '[data-ui="list-more"]' });
        add({ click: '[data-entry="looks"]' });
      }
      pick(looks);
    }
    return done();
  }

  /** A day of the calendar: it is taken off the wall, turned to the month of the day, and the day is pressed. */
  function planDay(day, by, add) {
    if (!isReading()) {
      const target = targets.find(({ id }) => id === 'calendar');
      if (!target) return false;
      const at = pointOn(ctx, target, null);
      const way = wayTo('calendar');
      if (doing(ctx, targets, workingHand(state, mode, target), at).kind === 'page' && (by !== 'keys' || way)) {
        if (by === 'keys') add(...way.map((each) => ({ press: `Arrow${upper(each)}` })), { press: 'Enter' });
        else add(...pointTo(at, by), ...pressAt(at, 'tap'));
      } else {
        // Both hands are full: from the menu.
        const entries = menuEntries();
        const index = entries.findIndex(({ id }) => id === 'calendar');
        if (by === 'keys') add({ press: 'KeyM' }, ...Array.from({ length: index }, () => ({ press: 'ArrowDown' })), { press: 'Enter' });
        else {
          add({ click: '[data-ui="menu"]' });
          const rows = listOf(entries, layout, isTouch);
          for (let first = 0; endOf(rows, first) <= index; first = endOf(rows, first)) add({ click: '[data-ui="list-more"]' });
          add({ click: '[data-entry="calendar"]' });
        }
      }
      add({ wait: 'settled' });
    }
    const months = monthsBetween(isReading() ? sheet.month : state.time.date, day);
    if (by !== 'keys') {
      for (let i = 0; i < Math.abs(months); i++) add({ click: `[data-page="${months > 0 ? 'after' : 'before'}"]` });
      add({ click: `[data-day="${day}"]` });
      return true;
    }
    let on = isReading() && isDay(sheet.on) ? sheet.on : state.time.date;
    for (let i = 0; i < Math.abs(months); i++) {
      add({ press: months > 0 ? 'PageDown' : 'PageUp' });
      on = monthAfter(on, Math.sign(months));
    }
    const far = Math.round((Date.parse(day) - Date.parse(on)) / 864e5);
    add(...Array.from({ length: Math.abs(Math.trunc(far / 7)) }, () => ({ press: far > 0 ? 'ArrowDown' : 'ArrowUp' })), ...Array.from({ length: Math.abs(far % 7) }, () => ({ press: far > 0 ? 'ArrowRight' : 'ArrowLeft' })), { press: 'Enter' });
    return true;
  }

  /** With the hand on the picture: which hand, where, and how it moves there. */
  function planHand(goal, by) {
    const isPut = new RegExp(`^Toma puts (.+) on ${state.here}\\.$`).exec(goal);
    // What takes goes to the right hand, or to the left one when that is full; what is done with a thing, to the hand that has it.
    const free = ['right', 'left'].find((hand) => !heldBy(hand));
    const hand = isPut ? ['right', 'left'].find((one) => heldBy(one) === isPut[1]) : /^Toma (takes|pokes|strokes|presses|looks|tucks|winds|lifts|puts Gotchii|feeds Gotchii at)/.test(goal) ? free : ['right', 'left'].find((one) => does_(goal, one));
    if (!hand) return null;
    const steps_ = [];
    if (mode !== hand) steps_.push(by === 'keys' ? { press: hand === 'left' ? 'Digit1' : 'Digit2' } : layout.buttons[hand] ? { click: `[data-ui="hand-${hand}"]` } : null);
    if (steps_[0] === null) steps_.splice(0, 1, ...Array.from({ length: (MODES.indexOf(hand) - MODES.indexOf(mode) + 3) % 3 }, () => ({ click: '[data-ui="hands"]' })));
    const kinds = { 'Toma strokes Gotchii.': 'stroke', 'Toma presses Gotchii.': 'press', 'Toma pokes Gotchii.': 'poke' };
    const wants = (what) => (kinds[goal] ? what.kind === 'touch' : what.sentence === goal && what.side === hand);
    if (isPut) {
      if (by === 'keys') return [...steps_, { press: 'KeyQ' }];
      const [w, h] = squaresOf(heldBy(hand));
      const home = aimOf(state, layout.form, heldBy(hand));
      const points = [[home[0] + layout.scene.x, home[1] + layout.scene.y]];
      for (let r = 0; r < layout.scene.rows; r++) for (let c = 0; c < layout.scene.columns; c++) points.push([layout.scene.x + (c + w / 2) * SQUARE, layout.scene.y + (r + h / 2) * SQUARE]);
      const at = points.find((point) => wants(doing(ctx, targets, hand, point)) && targetAt(targets, point)?.thing !== 'Gotchii');
      if (!at) return null;
      return [...steps_, ...pointTo(at, by), ...pressAt(at, 'put')];
    }
    const target = targets.find((one) => wants(doing(ctx, targets, hand, pointOn(ctx, one, heldBy(hand)))));
    if (!target) return null;
    const at = pointOn(ctx, target, heldBy(hand));
    const kind = kinds[goal] ?? doing(ctx, targets, hand, at).kind;
    if (by === 'keys') {
      const way = wayTo(target.id);
      if (!way || kind === 'press') return null;
      steps_.push(...way.map((each) => ({ press: `Arrow${upper(each)}` })));
      return [...steps_, ...(kind === 'stroke' ? [{ down: 'Enter' }, { wait: 'settled' }, { up: 'Enter' }] : [{ press: 'Enter' }])];
    }
    return [...steps_, ...pointTo(at, by), ...pressAt(at, kind)];
  }
  const does_ = (goal, hand) => heldBy(hand) && targets.some((one) => doing(ctx, targets, hand, pointOn(ctx, one, heldBy(hand))).sentence === goal);
  /** The arrows from what the hand is on to a thing: the shortest way, as onArrow goes. */
  function wayTo(id) {
    const from = targets.find((one) => one.id === on)?.point ?? aim;
    const seen = new Set([on]);
    let front = [{ from, id: on, way: [] }];
    if (on === id) return [];
    while (front.length) {
      const nextFront = [];
      for (const one of front) {
        for (const way of Object.keys(WAYS)) {
          const target = nextTarget(targets, one.from, way, one.id);
          if (!target || seen.has(target.id)) continue;
          if (target.id === id) return [...one.way, way];
          seen.add(target.id);
          nextFront.push({ from: target.point, id: target.id, way: [...one.way, way] });
        }
      }
      front = nextFront;
    }
    return null;
  }
  /** Where on the page a point of the scene is, px, the picture being at cam. */
  const onPage = ([x, y], cam) => [layout.left + (x - cam[0] + 0.0) * layout.scale, layout.top + (y - cam[1]) * layout.scale];
  let cameraThen = [0, 0];
  /** Brings the hand to a point, and with it the part of the picture that has it. */
  function pointTo(point, by) {
    cameraThen = cameraAt(layout, by === 'mouse' ? point : aim);
    const [x, y] = [point[0] - cameraThen[0], point[1] - cameraThen[1]];
    if (by === 'mouse') return (([px, py]) => [{ pointer: 'move', x: px, y: py }])(onPage(point, cameraThen));
    const isSeen = x > 3 && y > 3 && x < layout.window.width - 3 && y < layout.window.height - 3 && !isUnderWords([x, y]);
    if (isSeen) return [];
    // A drag beside him carries the picture along; it ends where the point can be seen.
    const share = [point[0] / layout.scene.width, point[1] / layout.scene.height];
    const [endX, endY] = underHand([share[0] * layout.window.width, share[1] * layout.window.height]);
    const end = [clamp(endX, 6, layout.window.width - 6), clamp(endY, 6, layout.window.height - 1)];
    const start = [[8, layout.window.height - 8], [layout.window.width - 8, layout.window.height - 8], [8, layout.window.height / 2], [layout.window.width - 8, layout.window.height / 2]].find((p) => !isUnderWords(p) && targetAt(targets, [p[0] + camera[0], p[1] + camera[1]])?.thing !== 'Gotchii');
    const aimThen = sceneAt(layout, overFinger(end));
    cameraThen = cameraAt(layout, aimThen);
    return [{ drag: [start, end].map(([a, b]) => [layout.left + a * layout.scale, layout.top + b * layout.scale]) }, { wait: 'settled' }];
  }
  /** On a phone on its side the words lie over the picture, and take the finger. */
  const isUnderWords = (point) => open.kind === 'tell' && panelAt.words && layout.panel.kind === 'side' && isInBox(panelAt.words, point);
  const isInBox = ([x, y, w, h], [px, py]) => px >= x - 2 && px < x + w + 2 && py >= y - 2 && py < y + h + 2;
  function pressAt(point, kind) {
    const [x, y] = onPage(point, cameraThen);
    const step = 26 * layout.scale;
    if (kind === 'rub') return [{ drag: [[x, y], [x + step, y], [x - step * 0.6, y], [x + step * 0.6, y]] }];
    if (kind === 'stroke') return [{ drag: [[x, y], [x + step * 0.5, y], [x - step * 0.3, y]] }];
    return kind === 'press' ? [{ pointer: 'down', x, y }, { wait: 'settled' }, { pointer: 'up' }] : [{ tap: [x, y] }];
  }

  return {
    unmount() {
      cancelAnimationFrame(frame);
      clearTimeout(holding);
      observer.disconnect();
      for (const [type, fn, capture = false] of listens) removeEventListener(type, fn, capture);
      offs.forEach((off) => off());
      sounds.end();
      root.replaceChildren();
    },
    plan,
    async settled() {
      const isBusy = () => holding || (!page.fast && ((gesture && !(down && gesture.isMine) && !(down && gesture.kind === 'press')) || moving.size || cut || fade || (sheet && now() - sheet.since < LIFT + 40) || isTyping() || wasMoving));
      while (sent.size || isBusy()) await (sent.size ? Promise.all(sent) : new Promise((done) => setTimeout(done, 16)));
    },
    shown: () => [...new Set(shownFacts)].sort(),
    /** For the checks: what is open, where the hands are and what they would do, where everything lies. */
    now: () => ({
      mode, side, aim: [...aim], on, does: { ...does, target: does.target?.id ?? null }, action: actionNow()?.id ?? null, meter: meter.seconds, gesture: gesture?.kind ?? null, camera: [...camera], used,
      open: open.kind, page: open.page, pages: open.pages?.length, entries: open.entries?.map(({ text, sentence }) => sentence ?? text), index: open.index, told: open.kind === 'tell' ? open.pages[open.page].map(({ text }) => text) : null,
      sheet: sheet && { month: sheet.month, on: sheet.on, isLeaving: sheet.isLeaving, over: isOnSheet() ? pointing() : null, ...sheetAt },
      spots: ctx.spots, layout, targets: targets.map(({ id, thing, boxes, point }) => ({ id, thing, boxes, point })), hands: Object.fromEntries(Object.entries(hands).map(([hand, each]) => [hand, { at: each.at, tool: each.tool }])), face: shownFace,
    }),
  };
}
