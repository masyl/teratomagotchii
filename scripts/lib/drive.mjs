/**
 * Plays a story through a view's own inputs (docs/VIEWS.md part 13.2): the view says which keys, clicks and touches make it say a sentence, the browser
 * sends them for real, and after each one the game and what the view shows are held against the game played alone.
 */
import assert from 'node:assert/strict';
import { visible } from '../../src/game/read.js';
import { nextCircled } from '../../src/story/today.js';
import { reference } from './playthrough.mjs';

/** The frame of a view: the page itself, or its pane. */
export async function frameOf({ page }, at) {
  const count = await page.evaluate(() => window.__ttg.panes.length);
  if (!count) return page.mainFrame();
  return (await page.locator('.panes iframe').nth(at).elementHandle()).contentFrame();
}
const inView = (frame, fn, arg) => frame.evaluate(({ source, arg: given }) => (0, eval)(`(${source})`)(window.__ttg.views[0], given), { source: String(fn), arg });

/** A finger that goes over the screen, as Chrome gets it: playwright's own only taps. */
const fingers = new WeakMap();
async function finger(page, type, points) {
  if (!fingers.has(page)) fingers.set(page, await page.context().newCDPSession(page));
  for (const [x, y] of points) await fingers.get(page).send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
}
/** Points on the way from one to the next. */
const between = ([x0, y0], [x1, y1], count = 4) => Array.from({ length: count }, (_, i) => [x0 + ((x1 - x0) * (i + 1)) / count, y0 + ((y1 - y0) * (i + 1)) / count]);

/** Whether a day, 'YYYY-MM-DD', is circled on the calendar: it is the next one of the day before it. */
function isCircled(id) {
  const [year, month, day] = id.split('-').map(Number);
  const before = new Date(year, month - 1, day - 1, 12);
  return nextCircled([before.getFullYear(), before.getMonth() + 1, before.getDate()].map((part) => String(part).padStart(2, '0')).join('-')) === id;
}

/** One step, as the player's hand does it. Coordinates are those of the view's own area. */
async function send(h, frame, step, touch) {
  const { page } = h;
  const offset = async () => {
    const holder = frame === page.mainFrame() ? null : await (await frame.frameElement()).boundingBox();
    // The frame of a pane is 2 px wide.
    return holder ? [holder.x + 2, holder.y + 2] : [0, 0];
  };
  const at = async ([x, y]) => (([dx, dy]) => [x + dx, y + dy])(await offset());
  if (step.press) return page.keyboard.press(step.press);
  if (step.down) return page.keyboard.down(step.down);
  if (step.up) return page.keyboard.up(step.up);
  if (step.click) return touch ? frame.locator(step.click).tap() : frame.locator(step.click).click();
  if (step.tap) return touch ? page.touchscreen.tap(...(await at(step.tap))) : page.mouse.click(...(await at(step.tap)));
  if (step.drag) {
    const [first, ...others] = await Promise.all(step.drag.map(at));
    if (touch) {
      await finger(page, 'touchStart', [first]);
      let from = first;
      for (const point of others) {
        await finger(page, 'touchMove', between(from, point));
        from = point;
      }
      return finger(page, 'touchEnd', [from]);
    }
    await page.mouse.move(...first);
    await page.mouse.down();
    for (const point of others) await page.mouse.move(...point, { steps: 4 });
    return page.mouse.up();
  }
  if (step.pointer && touch) {
    // A finger is only there while it is down; without a place it stays where it was.
    if (step.x !== undefined) h.finger = await at([step.x, step.y]);
    if (step.pointer === 'move' && !h.isTouching) return undefined;
    h.isTouching = step.pointer !== 'up';
    return finger(page, { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[step.pointer], [h.finger ?? [0, 0]]);
  }
  if (step.pointer) {
    if (step.x !== undefined) await page.mouse.move(...(await at([step.x, step.y])));
    if (step.pointer !== 'move') await page.mouse[step.pointer]();
    return undefined;
  }
  if (step.advance) return frame.evaluate((seconds) => window.__game.time.advance(seconds), step.advance);
  if (step.wait === 'settled') return inView(frame, (view) => view.settled());
  throw new Error(`no such step: ${JSON.stringify(step)}`);
}

/** Gives a pane the keys, as a player does it. */
async function useKeys({ page }, at) {
  const active = () => page.evaluate(() => [...document.querySelectorAll('.panes iframe')].findIndex((frame) => frame.hasAttribute('data-active')));
  for (let left = await page.evaluate(() => window.__ttg.panes.length); left > 0 && (await active()) !== at; left--) await page.keyboard.press('Shift+O');
}

/** The game of the page, and what one view shows of it. */
const stateOf = ({ page }) => page.evaluate(() => JSON.parse(JSON.stringify(window.__ttg.link.state)));

/** Whether what it shows is at least what docs/VIEWS.md part 13.3 asks. */
export async function agrees(h, id) {
  const at = await h.page.evaluate((name) => window.__ttg.ids.indexOf(name), id);
  assert(at >= 0, `the view ${id} is not in this page`);
  const frame = await frameOf(h, at);
  await inView(frame, (view) => view.settled());
  const [state, shown] = [await stateOf(h), await inView(frame, (view) => view.shown())];
  const missing = visible(state).filter((fact) => !shown.includes(fact));
  // Of what it says as well, nothing may be false: a band, a place, a beat that is not so. (What is so at another place it may show.)
  const wrong = shown.filter((fact) => /^(Toma is at|Act has Phase|Gotchii has|Lamp is|Radio is|(Left|Right) Hand|.+ is Done)/.test(fact) && !visible(state).includes(fact) && !state.facts.includes(fact));
  assert.deepEqual([missing, wrong], [[], []], `${id} shows another game`);
}

async function play(h, frame, id, sentence, touch, some = (steps) => steps) {
  const plan = await inView(frame, (view, said) => view.plan(said), sentence);
  const steps = plan && some(plan);
  assert(steps, `${id} has no way to do "${sentence}"`);
  for (const step of steps) await (step.plan ? play(h, frame, id, step.plan, touch) : send(h, frame, step, touch));
  await inView(frame, (view) => view.settled());
}
/** One sentence through a view's own inputs, whatever the game is at. some: which of the steps are done, for what comes before the sentence is said. */
export async function act(h, id, sentence, { touch = false, some } = {}) {
  const at = await h.page.evaluate((name) => window.__ttg.ids.indexOf(name), id);
  const frame = await frameOf(h, at);
  await useKeys(h, at);
  await play(h, frame, id, sentence, touch, some);
}

/**
 * h: what launch() gives, the page at the beginning of the playthrough, or at step `from` of it; id: the view that is driven; others: views that have to
 * show the same after each step; touch: with fingers. → the State of the page at the end
 */
export async function drive(h, id, playthrough, { from = 0, to = playthrough.steps.length, others = [], touch = false } = {}) {
  const at = await h.page.evaluate((name) => window.__ttg.ids.indexOf(name), id);
  assert(at >= 0, `the view ${id} is not in this page`);
  const frame = await frameOf(h, at);
  const { time, lang, facts: found } = await stateOf(h);
  // He is as he was, where no story says otherwise: a game that began in the 3D has other numbers for him.
  const first = found.filter((fact) => (playthrough.story ? /^Gotchii has Fatigue/ : /^Gotchii has (Hunger|Dirt|Tangle|Fatigue|Wetness) /).test(fact)).join(' ');
  const { date, hour, minute } = from ? { date: '2026-12-23', hour: 22, minute: 30 } : time;
  const [year, month, day] = date.split('-').map(Number);
  const states = reference(playthrough, { lang, today: new Date(year, month - 1, day, hour, minute), first });
  const compare = async (i) => {
    const state = await stateOf(h);
    const where = i ? `after "${playthrough.steps[i - 1]}"` : 'before the first step';
    // The clock is told by `time`; a page that began at another minute than the reference is no other game.
    // Without a story nothing holds his needs still while the page is driven: they are compared as numbers.
    const needs = /^Gotchii has (Hunger|Dirt|Tangle|Fatigue|Wetness) ([\d.]+)\.$/;
    // Nor is one that ends its act on the eve of a circled day: that goes by its own date.
    assert.equal(state.facts.includes('Today is Circled.'), isCircled(state.time.date), `${state.time.date} and the calendar, ${where}`);
    const facts = (all) => all.facts.filter((fact) => (from === 0 || !/^(Clock has|Today is Circled)/.test(fact)) && (playthrough.story || !needs.test(fact)));
    if (!playthrough.story) {
      const numbers = (all) => all.facts.flatMap((fact) => (needs.test(fact) ? [fact.match(needs).slice(1)] : []));
      const [has, wants] = [numbers(state), new Map(numbers(states[i]))];
      assert.equal(has.length, wants.size, `his needs, ${where}`);
      for (const [name, value] of has) assert(Math.abs(value - wants.get(name)) < 0.05, `${name} is ${value} and not ${wants.get(name)}, ${where}`);
    }
    assert.deepEqual(facts(state), [...facts(states[i])], `the facts, ${where}`);
    assert.deepEqual(state.act, JSON.parse(JSON.stringify(states[i].act)), `the act, ${where}`);
    if (from === 0) assert.deepEqual(state.time, { ...states[i].time }, `the time, ${where}`);
    for (const each of [id, ...others]) await agrees(h, each);
    return state;
  };
  let state = await compare(from);
  await useKeys(h, at);
  for (let i = from; i < to; i++) {
    const sentence = playthrough.steps[i];
    await play(h, frame, id, sentence, touch);
    state = await compare(i + 1);
  }
  return state;
}
