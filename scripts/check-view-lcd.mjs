#!/usr/bin/env bun
/**
 * The device (docs/VIEWS.md parts 12 and 13): what the dial and the buttons stand for in every state of a story, without a browser; then a story to its end
 * by keys, by the mouse and by fingers, in both sizes and languages, what the dots show held against the game, its bubbles and their sounds.
 * Shots: shots/lcd-*.png.
 *   --part place,bed   these parts only (PARTS), each with a browser of its own; without it, all of them
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { can, is, plain, visible } from '../src/game/read.js';
import { DESIGNS } from '../src/game/tattoos.js';
import { missing } from '../src/views/lcd/font.js';
import { fit, LAYOUTS } from '../src/views/lcd/fit.js';
import { drawBars } from '../src/views/lcd/bars.js';
import { crankOf, deedsOf, gripOf, isLampOn, lampOf, latchOf, nextLine, placeOf, PLACES, planOf, putDown, radioOf, stationOf, targetsOf, tuneOf } from '../src/views/lcd/model.js';
import { drawScene, lasts } from '../src/views/lcd/scene.js';
import { STAMPS } from '../src/views/lcd/tattoos.js';
import { STRINGS } from '../src/views/lcd/strings.js';
import { act, agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { BEDTIME, PLACES as ROUND, reference, TODAY, VISITOR } from './lib/playthrough.mjs';
import { serveSite } from './lib/site.mjs';
import { stories, world } from './lib/texts.mjs';

const PARTS = {
  pure: 'the model, the dots and the sizes, without a browser',
  desk: 'the desk and the shell at 1280x800, by keys and by the mouse, and a story',
  places: 'the slider of the places and the wheel of the radio, both sizes, and the switch at the bed',
  bedtime: 'the story of the bed: by the keys, by fingers in French on both phones, then the rest of the bed',
  phones: 'phones both ways and with the bars of a browser: what is pressed is large enough, nothing is cut off or covered',
  calendar: 'the calendar on the wall, both sizes',
  phone: 'a story with a finger at 390x844, in French',
  shell: 'the same with the controls of the shell, in English',
  sound: 'its movements and its sounds, in real time',
  pane: 'beside the told view, both sizes',
  build: 'what the site serves',
};
const asked = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1].split(',') : Object.keys(PARTS);
for (const part of asked) if (!PARTS[part]) throw new Error(`No part "${part}". There are: ${Object.keys(PARTS).join(', ')}`);
const has = (part) => asked.includes(part);

async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}
const stateOf = (h) => h.ttg((ttg) => ttg.link.state);
const settled = (h) => h.ttg((ttg) => ttg.views[0].settled());
const target = (h) => h.page.locator('[data-ui="lcd-dial"] [aria-selected="true"]').getAttribute('data-target');
const choice = (h) => h.page.locator('[data-ui="lcd-choice"] .what').innerText();
const last = (h) => h.page.locator('.log .bubble').last();
const key = async (h, ...codes) => {
  for (const code of codes) await h.page.keyboard.press(code);
  await settled(h);
};
const click = async (h, name) => {
  await h.page.locator(`[data-ui="lcd-${name}"]`).click();
  await settled(h);
};
/** Turns the dial by its key until it is on a thing. */
async function dialTo(h, name) {
  for (let i = 0; i < 20 && (await target(h)) !== name; i++) await h.page.keyboard.press('ArrowDown');
  assert.equal(await target(h), name);
}
const newGame = (today = TODAY) => createCore({ world, stories, today });

// ─── Without a browser ───
const pure = (name, fn) => (has('pure') ? check(name, fn) : undefined);

await pure('the strings: the same keys in both languages', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.fr).sort());
  for (const lang of ['en', 'fr']) for (const [name, value] of Object.entries(STRINGS[lang])) assert(value, `${lang} ${name}`);
});

await pure('every name can be written on the dots, in both languages', () => {
  const core = newGame();
  for (const lang of ['en', 'fr']) {
    core.control('lang', lang);
    for (const { text } of Object.values(core.state().texts)) assert.deepEqual(missing(text ?? ''), [], text);
  }
});

/** All that can be done at the bed, from a new game. */
const AT_BED = [
  'Toma goes to the Bed.', 'Toma takes the Bottle.', 'Toma puts the Bottle at Gotchii.', 'Toma takes the Rabbit.', 'Toma puts the Rabbit at Gotchii.', 'Toma winds the Musicbox.', 'Toma pokes the Musicbox.', 'Toma pokes the Musicbox.',
  'Toma takes the Flashlight.', 'Toma pokes the Flashlight.', 'Toma pokes the Flashlight.', 'Toma puts the Flashlight on the Bed.', 'Toma puts Gotchii on the Pillow.', 'Toma lifts Gotchii.', 'Toma pokes the Nightstand Lamp.', 'Toma pokes the Nightstand Lamp.',
  'Toma flips Gotchii.', 'Toma takes the Blanket.', 'Toma puts the Blanket on Gotchii.', 'Toma goes to the Desk.', 'Toma flips Gotchii.', 'Toma feeds Gotchii at the Jar.', 'Toma tunes the Radio.',
];
await pure('everything that can be done or said has a way, in every state of the story, whatever is open on the device', () => {
  let count = 0;
  // A quiet game once, a story from its line to its end, and what there is only at the other places.
  for (const state of [...reference(VISITOR), ...reference(ROUND).filter(({ here }, i, all) => all.findIndex((one) => one.here === here) === i), ...reference(ROUND).slice(-7, -2),
    ...reference(BEDTIME).slice(4, 8), ...reference({ story: null, steps: AT_BED }).filter((_, i) => [5, 6, 9, 10, 13, 19].includes(i))]) {
    const held = Object.values(state.hands).filter(Boolean);
    // The dial and Select alone go through all that can be done, Talk through all that can be said.
    const through = new Set(targetsOf(state).flatMap((on) => deedsOf(state, on).map(({ sentence }) => sentence)));
    assert.deepEqual(state.actions.map(({ sentence }) => sentence).filter((one) => !through.has(one)), []);
    const spoken = state.lines.reduce((names) => [...names, nextLine(state, names.at(-1))], [null]).slice(1);
    assert.deepEqual(spoken, state.lines.map(({ name }) => name));
    for (const on of targetsOf(state)) {
      const last = deedsOf(state, on).at(-1)?.sentence ?? null;
      // What is open on the device closes the same way wherever the dial is: tried on three.
      const opened = [{ chosen: null, line: null, page: null }, ...(targetsOf(state).indexOf(on) > 2 ? [] : [{ chosen: last, line: null, page: null }, { chosen: null, line: null, page: 'bars' }, ...state.lines.slice(-1).map(({ name }) => ({ chosen: null, line: name, page: null }))])];
      for (const more of opened) {
        for (const sentence of [...state.actions.map((one) => one.sentence), ...state.lines.map(({ name }) => `Toma says ${name}.`)]) {
          const ui = { target: on, held, ...more };
          const plan = planOf(state, ui, sentence);
          const from = `from ${on}, ${JSON.stringify(more)}: ${JSON.stringify(plan)}`;
          assert(plan, `no way to "${sentence}" ${from}`);
          const done = sentenceOf(state, ui, plan);
          assert.equal(plain(done.sentence), plain(sentence), from);
          // A grip takes with the hand that the game would have taken.
          if (done.hand && sentence.startsWith('Toma takes')) assert.equal(done.hand, state.hands.right ? 'left' : 'right', from);
          count += 1;
        }
      }
    }
  }
  return `${count} plans`;
});
/** What the presses of a plan say, done by hand here: { sentence, hand }. */
function sentenceOf(state, ui, plan) {
  const at = { ...ui };
  const targets = targetsOf(state);
  const close = () => Object.assign(at, { chosen: null, line: null, page: null });
  for (const step of plan) {
    const [what, more] = step.split(' ');
    const deeds = deedsOf(state, at.target);
    const chosen = Math.max(0, deeds.findIndex(({ sentence }) => sentence === at.chosen));
    if (step === 'next' || step === 'previous') {
      close();
      at.target = targets[(targets.indexOf(at.target) + (step === 'next' ? 1 : -1) + targets.length) % targets.length];
    } else if (step === 'select') Object.assign(at, { chosen: deeds[(chosen + 1) % deeds.length].sentence, line: null });
    else if (step === 'talk') Object.assign(at, { chosen: null, line: nextLine(state, at.line) });
    else if (step === 'do') return { sentence: at.line ? `Toma says ${at.line}.` : deeds[chosen].sentence };
    else if (step === 'back' && (at.chosen !== null || at.line || at.page)) close();
    else if (step === 'back') return { sentence: putDown(state, at.held.at(-1)) };
    else if (step === 'look') return { sentence: at.target === 'Toma' ? 'Toma looks around.' : `Toma looks at ${at.target}.` };
    else return { left: () => gripOf(state, 'left', at.target), right: () => gripOf(state, 'right', at.target), lamp: () => lampOf(state), latch: () => latchOf(state), crank: () => crankOf(state), radio: () => radioOf(state), place: () => placeOf(state, more), tune: () => tuneOf(state, Number(more)) }[what]();
  }
  return { sentence: '' };
}

await pure('the shell: what each control asks for, and when the device says why not', () => {
  const core = newGame();
  assert.deepEqual(gripOf(core.state(), 'left', 'Toma'), { why: 'bare' });
  assert.deepEqual(gripOf(core.state(), 'left', 'Sponge'), { sentence: 'Toma takes Sponge.', hand: 'left' });
  assert.equal(can(core.state(), gripOf(core.state(), 'left', 'Lamp').sentence), null, 'the game says why not');
  core.do('Toma takes Sponge.', { hand: 'left' });
  assert.deepEqual(gripOf(core.state(), 'right', 'Sponge'), { why: 'other' });
  assert.deepEqual(gripOf(core.state(), 'left', 'Brush'), { sentence: 'Toma puts Sponge on Desk.', hand: 'left' });
  assert.equal(crankOf(core.state()).sentence, 'Toma waits.');
  assert.equal(crankOf(reference(VISITOR).at(-2)).sentence, 'Toma ends Act.');
  assert.equal(nextLine(core.state(), null), null);
  // The wheel: one on is the next, whichever; farther, straight there, both ways round.
  assert.equal(tuneOf(core.state()).sentence, 'Toma tunes Radio.');
  assert.deepEqual([-1, 2, 5].map((steps) => tuneOf(core.state(), steps).sentence), ['lofi', 'bossa', 'jazz'].map((id) => `Toma tunes Radio "${id}".`));
  assert.deepEqual(planOf(core.state(), { target: 'Gotchii', chosen: null, line: null, page: null, held: [] }, 'Toma tunes the Radio "lofi".'), ['tune -1']);
  // At the bed the switch is the lamp there, whatever the one on the desk does.
  core.do('Toma goes to the Bed.');
  assert.equal(lampOf(core.state()).sentence, 'Toma pokes Nightstand Lamp.');
  core.do('Toma pokes the Nightstand Lamp.');
  assert.deepEqual([isLampOn(core.state()), is(core.state(), 'Lamp is On')], [false, true]);
  assert.equal(can(core.state(), radioOf(core.state()).sentence), null, 'out of reach');
});

await pure('the page of the bars: each number in its band, a bar that begins a band at its mark, both languages', () => {
  for (const lang of ['en', 'fr']) {
    const say = (name) => STRINGS[lang][name];
    for (const text of Object.keys(STRINGS.en).filter((name) => name.startsWith('bar.')).map(say)) assert.deepEqual(missing(text), [], text);
    const core = newGame();
    for (const number of [0, 0.02, 0.29, 0.3, 0.55, 0.69, 0.7, 1]) {
      core.control('tell', `Gotchii has Hunger ${number}, has Dirt ${number}, has Tangle ${number}, has Fatigue ${number}.`);
      for (const beat of [0, 1]) {
        const p = drawBars({ state: core.state(), say, beat });
        assert.deepEqual(p.seen().sort(), visible(core.state()).filter((fact) => fact.startsWith('Gotchii has')));
        const cells = Array.from({ length: 10 }, (_, i) => p.get(42 + i * 5, 8)).filter(Boolean).length;
        assert.equal(cells, number > 0 ? Math.max(1, Math.floor(number * 10 + 1e-9)) : 0, `${number}`);
      }
    }
  }
});

await pure('the dots show each state: every place, both hands full, every band, inside out, tucked in', () => {
  const core = newGame();
  const tell = (text) => core.control('tell', text);
  const shows = (what) => {
    for (const beat of [0, 1]) {
      for (const target of targetsOf(core.state())) {
        const seen = drawScene({ state: core.state(), target, beat }).seen();
        // The act is told by the note and by the shapes of the glass, and so is the lamp away from the desk.
        assert.deepEqual(visible(core.state()).filter((fact) => !fact.startsWith('Act has') && !(fact === 'Lamp is On.' && core.state().here !== 'Desk') && !seen.includes(fact)), [], `${what}, the dial on ${target}, beat ${beat}`);
      }
    }
  };
  for (const inside of ['is not Inside Out', 'is Inside Out']) {
    for (const number of [0.1, 0.5, 0.9]) {
      assert(tell(`Gotchii ${inside}, has Hunger ${number}, has Dirt ${number}, has Tangle ${number}, has Fatigue ${number}, has Wetness ${number}.`).ok);
      shows(`${inside} at ${number}`);
    }
  }
  const looks = ['Hunger', 'Dirt', 'Tangle', 'Fatigue'].map((what) => {
    const pictures = [0.1, 0.5, 0.9].map((number) => {
      tell('Gotchii is not Inside Out, has Hunger 0, has Dirt 0, has Tangle 0, has Fatigue 0, has Wetness 0.');
      tell(`Gotchii has ${what} ${number}.`);
      return drawScene({ state: core.state(), target: 'Toma' }).bits;
    });
    const apart = (a, b) => a.reduce((sum, on, i) => sum + (on !== b[i]), 0);
    const least = Math.min(apart(pictures[0], pictures[1]), apart(pictures[1], pictures[2]));
    assert(least >= 14, `${what}: only ${least} dots tell one band from the next`);
    return `${what} ${least}`;
  });
  tell('Gotchii is Tucked In.');
  shows('tucked in');
  tell('Gotchii is not Tucked In.');
  for (const step of ['Toma takes Sponge.', 'Toma takes Brush.', 'Toma pokes Lamp.']) core.do(step);
  assert.deepEqual(Object.values(core.state().hands).filter(Boolean).length, 2);
  shows('both hands full');
  for (const place of ['Bed', 'Window', 'Mirror', 'Floor']) {
    assert(core.do(`Toma goes to the ${place}.`).ok);
    shows(`${place}, both hands full`);
  }
  // The bed: what lies on it, on him, beside him and under him; then all that can be carried there and elsewhere at once.
  for (const [what, ...steps] of [
    ['bed', 'Toma goes to the Desk.', 'Toma puts the Sponge on the Desk.', 'Toma puts the Brush on the Desk.', 'Toma goes to the Bed.'],
    ['in the hands', 'Toma takes the Rabbit.', 'Toma takes the Flashlight.', 'Toma pokes the Flashlight.'],
    ['beside him', 'Toma puts the Rabbit at Gotchii.', 'Toma puts the Flashlight on the Bed.', 'Toma takes the Bottle.', 'Toma puts the Bottle at Gotchii.', 'Toma winds the Musicbox.'],
    ['on the pillow', 'Toma puts Gotchii on the Pillow.', 'Toma pokes the Nightstand Lamp.'],
    ['covered', 'Toma takes the Blanket.', 'Toma puts the Blanket on Gotchii.'],
    ['the left end', 'Toma tucks the Blanket at the Left.'],
    ['both ends', 'Toma tucks the Blanket at the Right.'],
    ['a covered ball', 'Toma takes the Blanket.', 'Toma flips Gotchii.', 'Toma puts the Blanket on Gotchii.'],
    ['bare, two things carried off', 'Toma takes the Blanket.', 'Toma takes the Rabbit.', 'Toma goes to the Window.'],
    ['one put down there', 'Toma puts the Rabbit on the Window.'],
    ['both put down there', 'Toma puts the Blanket on the Window.'],
    ['the hat and the sock on him', 'Toma flips Gotchii.', 'Toma goes to the Mirror.', 'Toma takes the Hat.', 'Toma puts the Hat on Gotchii.', 'Toma takes the Sock.', 'Toma puts the Sock on Gotchii.'],
    ['worn at the desk', 'Toma goes to the Desk.'],
    ['the hat down', 'Toma takes the Sock.', 'Toma takes the Hat.', 'Toma pulls the Hat on Gotchii.'],
    ['looking out of it', 'Hat is Cut.'],
    ['in the sock inside out', 'Toma flips Gotchii.', 'Toma puts the Sock on Gotchii.'],
  ]) {
    for (const step of steps) assert((step.startsWith('Toma') ? core.do(step) : tell(step)).ok, `${what}: ${step}`);
    shows(what);
  }
  return `dots between two bands: ${looks.join(', ')}`;
});

await pure('his water tattoos are stamps of nine dots, each another one; what the facts say of him can still be made out', () => {
  assert.deepEqual(Object.keys(STAMPS), DESIGNS);
  for (const [id, rows] of Object.entries(STAMPS)) assert(rows.length === 9 && rows.every((row) => /^[.#]{9}$/.test(row)), id);
  assert.equal(new Set(Object.values(STAMPS).map(String)).size, DESIGNS.length);
  const core = newGame();
  const plain = drawScene({ state: core.state(), target: 'Gotchii' });
  const [one, two] = Object.keys(core.state().tattoos.have);
  core.control('tattoos', { put: { design: one, at: [-50, -25], turn: 0, size: 1.8 } });
  const worn = drawScene({ state: core.state(), target: 'Gotchii' });
  const count = (a, b) => a.bits.reduce((sum, bit, i) => sum + (bit !== b.bits[i] ? 1 : 0), 0);
  assert(count(plain, worn) > 12 && count(plain, worn) < 90, `${count(plain, worn)} dots`);
  assert.deepEqual(worn.seen(), plain.seen());
  core.control('tattoos', { put: { design: two, at: [180, 0], turn: 0, size: 1.8 } });
  assert.equal(count(worn, drawScene({ state: core.state(), target: 'Gotchii' })), 0, 'one on his back is not seen');
  const ball = newGame();
  assert(ball.control('tell', 'Gotchii is Inside Out.').ok);
  const bare = drawScene({ state: ball.state(), target: 'Gotchii' });
  ball.control('tattoos', { put: { design: Object.keys(ball.state().tattoos.have)[0], at: [-50, -25], turn: 0, size: 1.8 } });
  assert.equal(ball.state().tattoos.on.length, 1);
  assert.equal(count(bare, drawScene({ state: ball.state(), target: 'Gotchii' })), 0, 'inside out none is seen');
  // Full of them he is still told by a glance.
  const [first] = core.state().tattoos.on;
  const full = Array.from({ length: 24 }, (_, i) => ({ ...first, design: DESIGNS[i], at: [i * 30 - 180, (i % 5) * 25 - 50] }));
  for (const number of [0.1, 0.5, 0.9]) {
    core.control('tell', `Gotchii has Hunger ${number}, has Dirt ${number}, has Tangle ${number}, has Fatigue ${number}.`);
    const state = core.state();
    for (const beat of [0, 1]) assert.deepEqual(drawScene({ state: { ...state, tattoos: { ...state.tattoos, on: full } }, target: 'Gotchii', beat }).seen(), drawScene({ state: { ...state, tattoos: { ...state.tattoos, on: [] } }, target: 'Gotchii', beat }).seen(), `at ${number}`);
  }
  return `${count(plain, worn)} dots`;
});
await pure('his hair as the game has it: shaved, cut, long, a patch gone, in each style, each another picture; what the facts say of him can still be made out', () => {
  const core = newGame();
  core.control('reset', 'gotchii');
  const { patches } = core.state().hair;
  const draw = (state = core.state()) => drawScene({ state, target: 'Gotchii' });
  const own = draw();
  const all = (long, more = {}) => ({ patches: patches.map((patch) => ({ ...patch, ...more, locks: patch.locks.map(([az, el, , name]) => [az, el, long, name]) })) });
  const cream = (at) => ({ ...patches[2], id: 'c101', at, locks: [[...at, 1, 101000]] });
  const pictures = [all(0.03), all(0.4), all(2), all(3), { patches: patches.slice(1) }, { patches: patches.slice(0, 1) }, ...['part', 'spike', 'flat'].map((style) => all(1, { style, set: 1 })), { patches: [...patches, cream([10, 15])] }, { patches: [cream([170, 0])] }, { patches: [] }].map((given, i) => {
    core.control('reset', 'gotchii');
    core.control('hair', given);
    const one = draw();
    assert.deepEqual([i, one.seen()], [i, own.seen()]);
    return one.bits.join('');
  });
  // (The last two are bald for whoever stands before him.)
  assert.equal(new Set([own.bits.join(''), ...pictures]).size, pictures.length);
  core.control('reset', 'gotchii');
  assert.deepEqual(draw().bits, own.bits, 'his own again');
});
await pure('the device goes into every page and pane, whole dots of the screen, with room beside or over it', () => {
  const sizes = [[1280, 800], [1440, 900], [1920, 1080], [1024, 768], [390, 844], [390, 664, 3], [360, 740, 3], [844, 390, 3], [667, 375, 2], [636, 796], [386, 416], [386, 416, 3], [636, 396]];
  return sizes.map(([width, height, dense = 1]) => {
    const { layout, unit, columns } = fit(width, height, dense);
    const { size, out } = LAYOUTS[layout];
    const [w, h] = [(size[0] + out[0] + out[2]) * unit, (size[1] + out[1] + out[3]) * unit];
    const at = `${width}x${height}`;
    assert(w <= width && h <= height, `${at}: ${w} x ${h}`);
    assert(Math.abs(unit * dense - Math.round(unit * dense)) < 1e-9 && unit >= 1.6, `${at}: ${unit} px for a dot`);
    assert(columns === 1 ? height - h >= 150 : width - w >= 120, `${at}: no room for what is said`);
    return `${at} ${layout} ${Math.round(unit * 100) / 100}`;
  }).join(', ');
});

await pure('what a deed looks like can be drawn at every moment of it', () => {
  const names = new Set();
  for (const { story, steps } of [VISITOR, BEDTIME, { story: null, steps: AT_BED }]) {
    const core = newGame();
    if (story) core.control('open', story);
    for (const step of steps) {
      const before = core.state();
      const { ok, why, refusal, action, hand } = core.do(step);
      assert(ok, `${step} ${why} ${refusal}`);
      if (step.startsWith('Toma says')) continue;
      assert(lasts(action) > 0, `no picture for ${action}`);
      const still = drawScene({ state: core.state(), target: 'Gotchii' }).bits.join('');
      let moved = 0;
      for (let t = 0; t <= 1; t += 0.05) moved += drawScene({ state: core.state(), target: 'Gotchii', deed: { name: action, t, hand: hand ?? 'right', before, thing: /^Toma (?:takes|puts) (?:the )?(.+?)(?: (?:on|at) .+)?\.$/.exec(step)?.[1] ?? null } }).bits.join('') !== still;
      assert(moved > 5, `${action}: hardly anything moves`);
      names.add(action);
    }
  }
  return `${names.size} deeds`;
});

// ─── Wide, in English, by its keys, then by the mouse ───

/** The bits of the canvas: which dots are dark, read from its pixels. */
const dark = (h) =>
  h.page.evaluate(() => {
    const canvas = document.querySelector('canvas.dots');
    const cell = canvas.width / 96;
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 96; x++) count += data[(Math.floor((y + 0.4) * cell) * canvas.width + Math.floor((x + 0.4) * cell)) * 4 + 3] > 128;
    return count;
  });
/** That everything is in the page, nothing on the device lies over something else, and what is pressed is large enough. */
const layout = (h, least) =>
  h.page.evaluate((min) => {
    const box = (node) => node.getBoundingClientRect();
    const parts = [...document.querySelectorAll('.device .part')].filter((node) => !['loop'].includes(node.dataset.part));
    const wrong = [];
    for (const node of [...parts, document.querySelector('.device .body')]) {
      const { left, top, right, bottom } = box(node);
      if (left < -0.5 || top < -0.5 || right > innerWidth + 0.5 || bottom > innerHeight + 0.5) wrong.push(`${node.className} is cut off`);
    }
    parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
      const [p, q] = [box(a), box(b)];
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) wrong.push(`${a.dataset.part} lies over ${b.dataset.part}`);
    }));
    for (const node of document.querySelectorAll('.lcd-view button, .notch')) {
      let { width, height } = box(node);
      // The notches lie on one another; a hand that is a little beside one still pushes the slider.
      if (node.matches('.notch')) height *= 1.3;
      if (node.closest('[popover]')) continue;
      if (width < min || height < min) wrong.push(`${node.dataset.ui ?? node.dataset.do ?? node.dataset.notch} is ${Math.round(width)} × ${Math.round(height)}`);
    }
    // What is under the middle of a control is that control, and so is what is under what moves on it.
    for (const node of document.querySelectorAll('.device button')) {
      if (node.closest('[popover]')) continue;
      const part = node.closest('.part');
      for (const seen of [node, ...part.querySelectorAll(':scope > .cap, .grip, .knob, .tip, .grasp, .hub')]) {
        const { left, top, right, bottom } = box(seen);
        if (seen !== node && part.matches('.dial')) continue;
        const under = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest('button');
        if (under !== node) wrong.push(`${node.dataset.ui} is not under ${seen.className || 'its middle'}: ${under?.dataset.ui}`);
      }
      if (!node.getAttribute('aria-label') && !node.textContent) wrong.push(`${node.dataset.ui} has no name`);
    }
    for (const node of document.querySelectorAll('.device .legend, .device .label')) {
      const { left, right, top, bottom } = box(node);
      const mine = node.closest('.part');
      for (const other of parts) {
        if (other === mine) continue;
        const q = box(other);
        if (Math.min(right, q.right) - Math.max(left, q.left) > 1.5 && Math.min(bottom, q.bottom) - Math.max(top, q.top) > 1.5) wrong.push(`"${node.textContent}" lies over ${other.dataset.part}`);
      }
      if (parseFloat(getComputedStyle(node).fontSize) < 9) wrong.push(`"${node.textContent}" is too small`);
    }
    const [talk, device] = [box(document.querySelector('.said')), box(document.querySelector('.device'))];
    if (Math.min(talk.right, device.right) - Math.max(talk.left, device.left) > 1 && Math.min(talk.bottom, device.bottom) - Math.max(talk.top, device.top) > 1) wrong.push('the bubbles lie over the device');
    return wrong;
  }, least);

if (has('desk')) {
  const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1' });
  try {
    await check('the desk alone: the dots, the shapes, the dial and the buttons by their keys', async () => {
      await agrees(h, 'lcd');
      assert.equal(await h.page.evaluate(() => window.__game), undefined);
      assert((await dark(h)) > 500);
      assert.deepEqual(await layout(h, 36), []);
      assert.equal(await h.page.evaluate(() => document.querySelector('canvas.dots').width / 96), 4);
      assert.equal(await target(h), 'Gotchii');
      await key(h, 'ArrowUp');
      assert.equal(await target(h), 'Toma');
      await key(h, 'ArrowUp');
      assert.equal(await target(h), 'Towel', 'it goes round');
      await key(h, 'ArrowDown', 'ArrowDown', 'ArrowDown');
      assert.equal(await target(h), 'Basin');
      await key(h, 'Space');
      assert.match(await last(h).innerText(), /An enamel basin/);
      await dialTo(h, 'Sponge');
      assert.equal(await choice(h), 'Take the sponge');
      await key(h, 'Enter');
      assert.equal((await stateOf(h)).hands.right, 'Sponge');
      assert.match(await last(h).innerText(), /You take the sponge/);
      assert.equal(await choice(h), 'Dip the sponge in the basin', 'what comes next is ready');
      await agrees(h, 'lcd');
      await key(h, 'ArrowLeft');
      assert.equal(await choice(h), 'Put the sponge on the desk');
      await key(h, 'Backspace');
      assert.equal(await choice(h), 'Dip the sponge in the basin', 'Back closes the choice first');
      assert.equal((await stateOf(h)).hands.right, 'Sponge');
      await key(h, 'Backspace');
      assert.equal((await stateOf(h)).hands.right, null, 'then puts down');
      await key(h, 'Backspace');
      assert.equal(await last(h).getAttribute('data-kind'), 'refused');
      assert.match(await last(h).innerText(), /hands are empty/);
      await agrees(h, 'lcd');
    });

    await check('two things in two hands: Back puts down the last one first', async () => {
      for (const thing of ['Brush', 'Towel']) {
        await dialTo(h, thing);
        await key(h, 'Enter');
      }
      assert.deepEqual((await stateOf(h)).hands, { left: 'Towel', right: 'Brush' });
      await agrees(h, 'lcd');
      await h.shot('lcd-two-hands');
      await key(h, 'Backspace');
      assert.deepEqual((await stateOf(h)).hands, { left: null, right: 'Brush' });
      await key(h, 'Backspace');
    });

    const part = (name) => h.page.locator(`[data-part="${name}"]`);
    const isOn = (name) => part(name).evaluate((node) => node.classList.contains('on'));
    /** Every control stands where the game is. */
    const stands = async () => {
      const state = await stateOf(h);
      const wanted = { lamp: is(state, 'Lamp is On'), latch: is(state, 'Gotchii is Inside Out'), 'pad-left': Boolean(state.hands.left), 'pad-right': Boolean(state.hands.right), talk: state.lines.length > 0, crank: Boolean(can(state, crankOf(state).sentence)) };
      for (const [name, on] of Object.entries(wanted)) assert.equal(await isOn(name), on, `${name} says ${!on}`);
      for (const name of ['lamp', 'latch']) assert.equal(await h.page.locator(`[data-ui="lcd-${name}"]`).getAttribute('aria-checked'), String(wanted[name]));
      for (const name of ['pad-left', 'pad-right']) assert.equal(await h.page.locator(`[data-ui="lcd-${name}"]`).getAttribute('aria-pressed'), String(wanted[name]));
      await agrees(h, 'lcd');
    };

    await check('the shell by its keys and by the mouse: the grips, the lamp, the latch, the crank', async () => {
      for (const go of [(name, code) => key(h, code), (name) => click(h, name)]) {
        await stands();
        await dialTo(h, 'Brush');
        await go('pad-left', 'KeyA');
        await stands();
        assert.deepEqual((await stateOf(h)).hands, { left: 'Brush', right: null });
        // The hand beside it does not take what this one holds, and says so.
        const turn = (await stateOf(h)).turn;
        await go('pad-right', 'KeyD');
        assert.match(await last(h).innerText(), /other hand/);
        assert.equal((await stateOf(h)).turn, turn);
        await dialTo(h, 'Radio');
        await go('pad-right', 'KeyD');
        assert.match(await last(h).innerText(), /radio stays on the desk/);
        await dialTo(h, 'Towel');
        await go('pad-right', 'KeyD');
        assert.deepEqual((await stateOf(h)).hands, { left: 'Brush', right: 'Towel' });
        await stands();
        // Both hands full: the switch is pushed, refused, and stands where the lamp is.
        await go('lamp', 'KeyK');
        assert.equal(await last(h).getAttribute('data-kind'), 'refused');
        await stands();
        await go('latch', 'KeyF');
        assert.equal(await isOn('latch'), true);
        await stands();
        await go('latch', 'KeyF');
        await go('pad-left', 'KeyA');
        assert.deepEqual((await stateOf(h)).hands, { left: null, right: 'Towel' });
        await go('pad-right', 'KeyD');
        await go('lamp', 'KeyK');
        assert.equal(await isOn('lamp'), false);
        await stands();
        await go('lamp', 'KeyK');
        await dialTo(h, 'Toma');
        await go('pad-left', 'KeyA');
        assert.match(await last(h).innerText(), /Turn the dial to a thing/);
        const { period } = (await stateOf(h)).time;
        await go('crank', 'KeyW');
        assert.notEqual((await stateOf(h)).time.period, period);
        await go('talk', 'KeyT');
        assert.match(await last(h).innerText(), /nothing to say/);
        await stands();
      }
      assert.equal(await h.page.evaluate(() => document.activeElement === document.body), true, 'no control keeps the keys');
    });

    await check('a control goes by itself when something else moves what it stands for', async () => {
      await h.ttg((ttg) => ttg.link.control('tell', 'Lamp is Off.'));
      assert.equal(await isOn('lamp'), false);
      await stands();
      await h.ttg((ttg) => ttg.link.control('tell', 'Lamp is On. Gotchii is Inside Out.'));
      await stands();
      await h.ttg((ttg) => ttg.link.control('tell', 'Gotchii is not Inside Out.'));
      await dialTo(h, 'Lamp');
      await key(h, 'Enter');
      assert.equal(await isOn('lamp'), false, 'done with the dial');
      await key(h, 'Enter');
      await stands();
    });

    /** Drags from one place of a part to others, as shares of its width and height. */
    const drag = async (name, ...points) => {
      const box = await part(name).boundingBox();
      const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
      await h.page.mouse.move(...at(points[0]));
      await h.page.mouse.down();
      for (const point of points.slice(1)) await h.page.mouse.move(...at(point), { steps: 5 });
      await h.page.mouse.up();
      await settled(h);
    };
    const round = (from, to) => Array.from({ length: Math.floor(Math.abs(to - from) / 15) + 1 }, (_, i) => ((from + Math.sign(to - from) * i * 15) * Math.PI) / 180).map((angle) => [0.5 + 0.35 * Math.cos(angle), 0.5 + 0.35 * Math.sin(angle)]);

    await check('pushed and turned with the mouse: the switch, the latch, the crank and its ratchet', async () => {
      const lit = async () => is(await stateOf(h), 'Lamp is On');
      const turnOf = async () => (await stateOf(h)).turn;
      await drag('lamp', [0.75, 0.3], [0.2, 0.3]);
      assert.equal(await lit(), false);
      await drag('lamp', [0.25, 0.3], [0.35, 0.3]);
      assert.equal(await lit(), false, 'not far enough: it springs back');
      await stands();
      await drag('lamp', [0.25, 0.3], [0.9, 0.3]);
      assert.equal(await lit(), true);
      await drag('lamp', [0.75, 0.3], [0.2, 0.3], [0.75, 0.3]);
      assert.equal(await lit(), true, 'back where it was: nothing');
      await drag('latch', [0.35, 0.3], [0.8, 0.3]);
      assert.equal(is(await stateOf(h), 'Gotchii is Inside Out'), true);
      await stands();
      await drag('latch', [0.65, 0.3], [0.2, 0.3]);
      assert.equal(is(await stateOf(h), 'Gotchii is Inside Out'), false);
      let turn = await turnOf();
      await drag('crank', ...round(-60, 200));
      assert.equal(await turnOf(), turn, 'less than a round is none');
      await drag('crank', ...round(-60, -500));
      assert.equal(await turnOf(), turn, 'it does not turn back');
      const { period } = (await stateOf(h)).time;
      await drag('crank', ...round(-60, 330));
      assert.equal(await turnOf(), turn + 1);
      assert.notEqual((await stateOf(h)).time.period, period);
      turn = await turnOf();
      await drag('crank', ...round(-60, 690));
      assert.equal(await turnOf(), turn + 2, 'twice round');
      await stands();
    });

    await check('the bars: a press keeps them, holding shows them as long, the next press of anything takes them away', async () => {
      const shown = () => h.ttg((ttg) => ttg.views[0].shown());
      const bands = async () => visible(await stateOf(h)).filter((fact) => fact.startsWith('Gotchii has'));
      const up = async (isUp) => {
        assert.equal(await isOn('bars'), isUp);
        assert.equal(await h.page.locator('[data-ui="lcd-bars"]').getAttribute('aria-pressed'), String(isUp));
        if (!isUp) return agrees(h, 'lcd');
        assert.deepEqual((await shown()).filter((fact) => fact.startsWith('Gotchii has')), await bands());
        return assert.equal((await shown()).some((fact) => fact.startsWith('Toma is')), false);
      };
      await click(h, 'bars');
      await up(true);
      await h.shot('lcd-bars');
      await click(h, 'bars');
      await up(false);
      await key(h, 'KeyB');
      await up(true);
      await key(h, 'KeyB');
      await up(false);
      await h.page.keyboard.down('KeyB');
      await up(true);
      await h.page.waitForTimeout(420);
      await h.page.keyboard.up('KeyB');
      await up(false);
      const box = await part('bars').boundingBox();
      await h.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await h.page.mouse.down();
      await up(true);
      await h.page.waitForTimeout(420);
      await h.page.mouse.up();
      await up(false);
      await key(h, 'KeyB', 'ArrowDown');
      await up(false);
      await key(h, 'KeyB', 'Backspace');
      await up(false);
      await key(h, 'KeyB');
      await h.ttg((ttg) => ttg.link.control('pulse', 15));
      await up(true);
      await h.ttg((ttg) => ttg.link.do('Toma strokes Gotchii.', { by: 'told' }));
      await up(false);
      await h.page.locator('[data-ui="lcd-bars"]').focus();
      await key(h, 'Enter');
      await up(true);
      await key(h, 'Space');
      await up(false);
      await h.page.evaluate(() => document.activeElement.blur());
    });

    await check('the grille closes and opens the sound, for the page and its menu too; the strip says what is under the mouse', async () => {
      const muted = () => h.page.evaluate(() => window.__ttg.page.get('mute'));
      const was = await muted();
      await click(h, 'grille');
      assert.equal(await muted(), !was);
      assert.equal(await isOn('grille'), was);
      await key(h, 'KeyM');
      assert.equal(await muted(), was);
      await h.page.evaluate((mute) => window.__ttg.page.set('mute', !mute), was);
      assert.equal(await isOn('grille'), was, 'changed elsewhere');
      await key(h, 'KeyM');
      const strip = h.page.locator('[data-ui="lcd-strip"]');
      await part('crank').hover();
      assert.match(await strip.innerText(), /^time\s+W\s+Wait a few hours$/i);
      await dialTo(h, 'Sponge');
      await part('pad-right').hover();
      assert.match(await strip.innerText(), /^right hand\s+D\s+Take the sponge$/i);
      for (const name of ['pad-left', 'lamp', 'latch', 'talk', 'crank', 'place', 'radio', 'bars', 'grille', 'pinhole', 'dial', 'select', 'do', 'back']) {
        await part(name).hover();
        assert.equal(await strip.evaluate((node) => node.classList.contains('shown')), true, name);
        const { left, right, bottom } = await strip.evaluate((node) => node.getBoundingClientRect().toJSON());
        assert(left >= 0 && right <= 1280 && bottom <= 800, `${name}: the strip is cut off`);
      }
      await h.page.mouse.move(5, 5);
      assert.equal(await strip.evaluate((node) => node.classList.contains('shown')), false);
      // As a screen reader finds them.
      for (const [role, name] of [['switch', 'Lamp'], ['switch', 'Inside out'], ['switch', 'Sound'], ['button', 'Right hand: Take the sponge'], ['button', 'Time: Wait a few hours'], ['button', 'Talk'], ['button', 'Vitals']]) assert.equal(await h.page.getByRole(role, { name, exact: true }).count(), 1, name);
    });

    await check('by the mouse: the three buttons, the dial pressed, dragged and with the wheel; the keys stay free', async () => {
      await dialTo(h, 'Lamp');
      await click(h, 'do');
      assert.equal(is(await stateOf(h), 'Lamp is On'), false);
      await agrees(h, 'lcd');
      await click(h, 'do');
      assert.equal(is(await stateOf(h), 'Lamp is On'), true);
      await click(h, 'look');
      assert.match(await last(h).innerText(), /A desk lamp[\s\S]*It is lit/);
      await click(h, 'next');
      assert.equal(await target(h), 'Radio');
      await click(h, 'previous');
      assert.equal(await target(h), 'Lamp');
      await click(h, 'select');
      assert.equal(await choice(h), 'Look at the lamp');
      await click(h, 'back');
      assert.equal(await choice(h), 'Put the lamp out');
      const box = await h.page.locator('.part.dial').boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + 30];
      const bubbles = await h.page.locator('.log .bubble').count();
      await h.page.mouse.move(x, y);
      await h.page.mouse.down();
      await h.page.mouse.move(x, y + (box.height / 9) * 2 + 4, { steps: 6 });
      await h.page.mouse.up();
      await settled(h);
      assert.equal(await target(h), 'Sponge', 'two ridges on');
      assert.equal(await h.page.locator('.log .bubble').count(), bubbles, 'and it was no press');
      await h.page.mouse.wheel(0, -100);
      await h.page.waitForFunction(() => document.querySelector('[data-ui="lcd-dial"] [aria-selected="true"]').dataset.target === 'Radio');
      assert.equal(await h.page.evaluate(() => document.activeElement === document.body), true, 'no button keeps the keys');
    });

    await check('a button that was gone to with Tab is pressed by the keys once', async () => {
      await h.page.locator('[data-ui="lcd-do"]').focus();
      const before = (await stateOf(h)).turn;
      await key(h, 'Enter');
      await key(h, 'Space');
      assert.equal((await stateOf(h)).turn, before + 2);
      assert.equal(is(await stateOf(h), 'Radio is On'), false);
      await key(h, 'ArrowUp');
      assert.equal(await target(h), 'Lamp', 'the other keys go on');
      await h.page.evaluate(() => document.activeElement.blur());
    });

    await check('what goes by itself changes nothing that is being chosen or read', async () => {
      await dialTo(h, 'Gotchii');
      await key(h, 'ArrowLeft', 'ArrowLeft');
      const [chosen, said] = [await choice(h), await h.page.locator('.log').innerHTML()];
      await h.ttg((ttg) => ttg.link.control('pulse', 15));
      assert.deepEqual([await choice(h), await h.page.locator('.log').innerHTML()], [chosen, said]);
      await agrees(h, 'lcd');
    });

    await check('the pinhole: the page menu, by its key and by a click; the language, the vision, a new game', async () => {
      const menu = (id) => h.page.locator(`[data-menu="${id}"]`);
      await h.page.keyboard.press('o');
      assert.equal(await menu('show-lcd').getAttribute('aria-pressed'), 'true');
      assert.equal((await menu('show-lcd').innerText()).includes('coming'), false);
      await h.page.keyboard.press('o');
      await h.page.locator('[data-ui="page-menu-open"]').click();
      await h.shot('lcd-menu');
      const look = () => h.page.evaluate(() => [getComputedStyle(document.querySelector('.lcd-view')).getPropertyValue('--red'), [...document.querySelector('canvas.dots').getContext('2d').getImageData(0, 0, 40, 40).data].join()].join('|'));
      const was = await look();
      await menu('vision-full').click();
      assert.notEqual((await look()).split('|')[0], was.split('|')[0]);
      await menu('lang-fr').click();
      assert.equal(await h.page.locator('.well.do .label').innerText().then((text) => text.toLowerCase()), 'faire');
      assert.match(await h.page.locator('.log').innerText(), /Le bureau de Toma/);
      await menu('done').click();
      await h.shot('lcd-full-colour-fr');
      await h.page.keyboard.press('v');
      await h.page.keyboard.press('l');
      assert.equal(await h.ttg((ttg) => ttg.link.state.lang), 'en');
      await h.page.evaluate(() => window.__ttg.page.set('vision', 'toma'));
      await h.page.keyboard.press('o');
      await menu('reset').click();
      await menu('reset').click();
      assert.equal(await menu('reset').isVisible(), false);
      assert.equal(await h.page.locator('.log .bubble').count(), 1, 'told from the start');
      await agrees(h, 'lcd');
    });

    await check('a story by its keys to the half, a reload, taken away and put back, and to its end', async () => {
      await h.ttg((ttg) => ttg.link.control('open', 'visitor'));
      const half = 11;
      // Talk goes through the lines and round again, Back closes, the dial leaves it; Do says the one that is shown.
      const said = () => h.page.locator('.offer.up').evaluateAll((all) => all.map((node) => node.dataset.do));
      assert.deepEqual(await said(), []);
      await key(h, 'KeyT');
      assert.deepEqual(await said(), ['Toma says Steps On The Stairs.']);
      assert.match(await choice(h), /^“Wait/);
      await key(h, 'KeyT');
      assert.deepEqual(await said(), ['Toma says You Smell.']);
      await key(h, 'KeyT');
      assert.deepEqual(await said(), ['Toma says Steps On The Stairs.']);
      await h.shot('lcd-talk');
      await key(h, 'Backspace');
      assert.deepEqual(await said(), []);
      await key(h, 'KeyT', 'ArrowDown');
      assert.deepEqual(await said(), []);
      await key(h, 'KeyT', 'ArrowLeft');
      assert.deepEqual(await said(), []);
      await stands();
      await drive(h, 'lcd', VISITOR, { to: 4 });
      // Time stands still: the crank is folded, by the key, pressed and turned.
      const { turn, time } = await stateOf(h);
      assert.equal(await isOn('crank'), false);
      for (const go of [() => key(h, 'KeyW'), () => click(h, 'crank'), () => drag('crank', ...round(-60, 400))]) {
        await go();
        assert.match(await last(h).innerText(), /The clock stands still until the story is over/);
      }
      assert.deepEqual((await stateOf(h)).time, time);
      assert.equal((await stateOf(h)).turn, turn + 3, 'asked once each');
      assert.equal(await h.page.locator('[data-ui="lcd-note"]').isVisible(), true);
      await h.shot('lcd-story');
      assert((await h.page.locator('.log .bubble').count()) >= 4, 'the last four stay');
      await drive(h, 'lcd', VISITOR, { from: 4, to: half });
      assert.equal(await h.page.locator('[data-beat="Scrubbed"]').getAttribute('aria-checked'), 'true');
      const was = (await stateOf(h)).facts;
      await h.page.reload();
      await h.ready();
      assert.deepEqual((await stateOf(h)).facts, was);
      await h.ttg(async (ttg) => {
        const root = document.querySelector('#root');
        ttg.views[0].unmount();
        if (root.childElementCount) throw new Error('something is left');
        const { mount } = await import('/src/views/lcd/index.js');
        ttg.views[0] = await mount({ root, link: ttg.link, page: ttg.page });
      });
      await drive(h, 'lcd', VISITOR, { from: half, to: VISITOR.steps.length - 1 });
      assert.deepEqual(await h.page.locator('.log .bubble').evaluateAll((all) => all.map((node) => node.dataset.kind)).then((kinds) => kinds.slice(-1)), ['told']);
      assert.equal(await h.page.locator('.note .over').isVisible(), true);
      await h.shot('lcd-story-over');
      assert.deepEqual(await layout(h, 36), []);
      assert.equal(await isOn('crank'), true, 'the crank is out: the act can end');
      const end = await drive(h, 'lcd', VISITOR, { from: VISITOR.steps.length - 1 });
      assert.equal(end.act.phase, 'open');
      assert.equal(await h.page.locator('[data-ui="lcd-note"]').isVisible(), false);
    });
  } finally {
    await h.close();
  }
}

// ─── The slider and the wheel, in both sizes: by the mouse and the keys, then by a finger ───
for (const [size, phone] of !has('places') ? [] : [[[1280, 800], false], [[390, 844], true], [[844, 390], true]]) {
  const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1', size, phone });
  const at = `at ${size.join('x')}`;
  const slider = h.page.locator('[data-ui="lcd-place"]');
  /** A push from one place on the page to another, by the mouse or a finger. */
  let session = null;
  const push = async (from, to, between = async () => {}) => {
    if (!phone) {
      await h.page.mouse.move(...from);
      await h.page.mouse.down();
      await h.page.mouse.move(...to, { steps: 8 });
      await between();
      await h.page.mouse.up();
    } else {
      session ??= await h.page.context().newCDPSession(h.page);
      const touch = (type, points) => session.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
      await touch('touchStart', [from]);
      for (let i = 1; i <= 8; i++) await touch('touchMove', [[from[0] + ((to[0] - from[0]) * i) / 8, from[1] + ((to[1] - from[1]) * i) / 8]]);
      await between();
      await touch('touchEnd', []);
    }
    await settled(h);
  };
  const middle = async (locator) => {
    const { x, y, width, height } = await locator.boundingBox();
    return [x + width / 2, y + height / 2];
  };
  const notch = (place) => h.page.locator(`[data-notch="${place}"]`);
  const stands = async (place) => {
    const state = await stateOf(h);
    assert.equal(state.here, place);
    assert.equal(await slider.getAttribute('aria-valuenow'), String(PLACES.indexOf(place) + 1));
    assert.equal(await slider.getAttribute('aria-valuetext'), state.texts[place].text);
    // The thumb is at the notch, and so is what a press there would find.
    const [[, thumb], [, wanted]] = [await middle(h.page.locator('.thumb')), await middle(notch(place))];
    assert(Math.abs(thumb - wanted) < 2, `the thumb is at ${thumb}, the notch of ${place} at ${wanted}`);
    await agrees(h, 'lcd');
  };
  try {
    await check(`the slider ${at}: each notch pressed, pushed, let go where it was, out of the way of the other hand; the round of all places`, async () => {
      await stands('Desk');
      assert.deepEqual(await layout(h, phone ? 32 : 36), []);
      for (const place of ['Bed', 'Floor', 'Window', 'Mirror']) {
        await (phone ? notch(place).tap() : notch(place).click());
        await stands(place);
        await h.shot(`lcd-place-${place.toLowerCase()}-${size[0]}`);
      }
      const { turn } = await stateOf(h);
      await push(await middle(notch('Mirror')), await middle(notch('Desk')), async () => {
        assert.equal((await stateOf(h)).turn, turn, 'nothing goes before it is let go');
        await h.shot(`lcd-place-pushed-${size[0]}`);
      });
      await stands('Desk');
      const [x, y] = await middle(notch('Desk'));
      await push([x, y], [x, y + 9]);
      assert.equal((await stateOf(h)).turn, turn + 1, 'a little push is none');
      await stands('Desk');
      await (phone ? notch('Desk').tap() : notch('Desk').click());
      await settled(h);
      assert.match(await last(h).innerText(), /there already/);
      await drive(h, 'lcd', ROUND, { touch: phone });
      if (phone) return;
      // Neither the slider nor the wheel takes the keys away from the dial and Do.
      const free = async (what) => {
        assert.equal(await h.page.evaluate(() => document.activeElement?.closest('.device') === null), true, `${what} keeps the keys`);
        const { target, here, turn: at } = { target: await h.page.locator('.wheel').getAttribute('aria-activedescendant'), ...(await stateOf(h)) };
        await key(h, 'ArrowDown');
        assert.notEqual(await h.page.locator('.wheel').getAttribute('aria-activedescendant'), target, `${what}: the arrows are the dial's`);
        await key(h, 'ArrowUp', 'Enter');
        const after = await stateOf(h);
        assert.deepEqual([after.here, after.turn], [here, at + 1], `${what}: Enter is Do`);
      };
      await notch('Window').click();
      await settled(h);
      await h.page.evaluate(() => 0);
      await free('a notch that was pressed');
      await push(await middle(notch('Window')), await middle(notch('Desk')));
      await free('the slider that was pushed');
      const drum = await middle(h.page.locator('[data-ui="lcd-radio"]'));
      await h.page.mouse.click(...drum);
      await settled(h);
      await free('the wheel that was pressed');
      await push(drum, [drum[0], drum[1] - 40]);
      await free('the wheel that was turned');
      await push(drum, [drum[0], drum[1] + 40]);
      await h.page.mouse.click(...drum);
      await settled(h);
      for (const [i, place] of PLACES.entries()) {
        await key(h, `Digit${i + 1}`);
        await stands(place);
      }
      await slider.focus();
      await key(h, 'Home', 'ArrowDown');
      await stands('Bed');
      await h.page.evaluate(() => document.activeElement.blur());
      await key(h, 'Digit1');
    });

    await check(`the slider ${at}: a story asks for a place and its notch is lit; one that shuts a way is refused there, and the thumb goes back`, async () => {
      await h.ttg((ttg) => ttg.link.control('open', 'bedtime').then(() => null));
      for (const step of ['Toma says Good Night.', 'Toma pokes the Lamp.']) await act(h, 'lcd', step, { touch: phone });
      assert.equal((await stateOf(h)).asked, 'Bed');
      assert.deepEqual(await h.page.locator('.notch.asked').evaluateAll((all) => all.map((node) => node.dataset.notch)), ['Bed']);
      await h.shot(`lcd-place-asked-${size[0]}`);
      await (phone ? notch('Bed').tap() : notch('Bed').click());
      await stands('Bed');
      assert.equal(await h.page.locator('.notch.asked').count(), 0);
      await h.ttg((ttg) => ttg.link.control('open', 'Going To The Mirror is Off, has Refusal "Not that way tonight."').then(() => null));
      const { here } = await stateOf(h);
      await push(await middle(notch(here)), await middle(notch('Mirror')));
      assert.match(await last(h).innerText(), /Not that way tonight/);
      await stands(here);
      await h.ttg((ttg) => ttg.link.control('close').then(() => null));
    });

    await check(`the switch ${at} is the lamp on the nightstand at the bed, and that of the desk at the desk`, async () => {
      const go = (name, code) => (phone ? h.page.locator(`[data-ui="lcd-${name}"]`).tap().then(() => settled(h)) : key(h, code));
      const isOn = () => h.page.locator('[data-part="lamp"]').evaluate((node) => node.classList.contains('on'));
      const word = () => h.page.locator('[data-ui="lcd-lamp"]').getAttribute('aria-label');
      await act(h, 'lcd', `Toma goes to the ${(await stateOf(h)).here === 'Bed' ? 'Desk' : 'Bed'}.`, { touch: phone });
      if ((await stateOf(h)).here !== 'Bed') await act(h, 'lcd', 'Toma goes to the Bed.', { touch: phone });
      assert.equal(await word(), 'Night light');
      const lamp = is(await stateOf(h), 'Lamp is On');
      await go('lamp', 'KeyK');
      assert.deepEqual([is(await stateOf(h), 'Nightstand Lamp is On'), is(await stateOf(h), 'Lamp is On'), await isOn()], [false, lamp, false]);
      await agrees(h, 'lcd');
      await act(h, 'lcd', 'Toma goes to the Desk.', { touch: phone });
      assert.deepEqual([await word(), await isOn()], ['Lamp', lamp]);
      await act(h, 'lcd', 'Toma goes to the Window.', { touch: phone });
      await go('lamp', 'KeyK');
      assert.match(await last(h).innerText(), /cannot get to the lamp/);
      await go('lamp', 'KeyK');
      assert.equal(await h.page.locator('.bubble.refused').count(), 1, 'the same refusal again is no second bubble');
      assert.equal(await h.page.locator('.lcd-view[data-lit]').count(), lamp ? 1 : 0);
      assert.equal(await isOn(), lamp);
      await act(h, 'lcd', 'Toma goes to the Desk.', { touch: phone });
    });

    await check(`the wheel of the radio ${at}: pressed on and off, turned to the next station and back, farther in one turn; refused with full hands and from elsewhere`, async () => {
      const wheel = h.page.locator('[data-ui="lcd-radio"]');
      const press = async () => (phone ? wheel.tap() : wheel.click()).then(() => settled(h));
      const printed = () => h.page.locator('.names b').nth(1).innerText();
      const station = async () => stationOf(await stateOf(h));
      const isOn = async (on) => {
        assert.equal(is(await stateOf(h), 'Radio is On'), on);
        assert.equal(await wheel.getAttribute('aria-checked'), String(on));
        await agrees(h, 'lcd');
      };
      await isOn(false);
      assert.deepEqual([await station(), await printed()], ['jazz', 'JAZZ']);
      await press();
      await isOn(true);
      await h.shot(`lcd-radio-${size[0]}`);
      const [x, y] = await middle(wheel);
      const { height } = await h.page.locator('[data-part="radio"]').boundingBox();
      const { turn } = await stateOf(h);
      await push([x, y], [x, y - height * 0.62]);
      assert.deepEqual([await station(), await printed()], ['rock', 'ROCK']);
      await push([x, y], [x, y + height * 0.62]);
      assert.deepEqual([await station(), await printed()], ['jazz', 'JAZZ']);
      await push([x, y], [x, y - height * 1.86]);
      assert.deepEqual([await station(), await printed()], ['funk', 'FUNK']);
      await push([x, y], [x, y - height * 0.2]);
      assert.equal((await stateOf(h)).turn, turn + 3, 'one deed each, and a little turn is none');
      await isOn(true);
      await act(h, 'lcd', 'Toma tunes the Radio "bossa".', { touch: phone });
      assert.equal(await printed(), 'BOSSA');
      await act(h, 'lcd', 'Toma tunes the Radio.', { touch: phone });
      assert.equal(await station(), 'funk');
      if (!phone) {
        await key(h, 'Shift+KeyR');
        assert.equal(await station(), 'lofi');
        await h.page.mouse.move(x, y);
        await h.page.mouse.wheel(0, 100);
        await h.page.waitForFunction(() => window.__ttg.link.state.facts.includes('Radio has Station "jazz".'));
        await key(h, 'KeyR');
        await isOn(false);
        await key(h, 'KeyR');
      }
      // The two hands full: it is pushed, and stands where it was.
      const was = await station();
      for (const thing of ['Brush', 'Towel']) await act(h, 'lcd', `Toma takes the ${thing}.`, { touch: phone });
      await press();
      await isOn(true);
      assert.equal(await last(h).getAttribute('data-kind'), 'refused');
      await push([x, y], [x, y - height * 0.62]);
      assert.deepEqual([await station(), await last(h).getAttribute('data-kind')], [was, 'refused']);
      for (const thing of ['Brush', 'Towel']) await act(h, 'lcd', `Toma puts the ${thing} on the Desk.`, { touch: phone });
      await act(h, 'lcd', 'Toma goes to the Floor.', { touch: phone });
      await press();
      assert.match(await last(h).innerText(), /cannot get to the radio/);
      await isOn(true);
    });
  } finally {
    await h.close();
  }
}

// ─── The bed: its story by the keys, then by fingers in both directions; what the story does not ask for ───
for (const [size, phone, lang] of !has('bedtime') ? [] : [[[1280, 800], false, 'en'], [[390, 844], true, 'fr'], [[844, 390], true, 'fr']]) {
  const h = await launch({ view: 'lcd', query: `fast=1&fresh=1&lang=${lang}&story=bedtime`, size, phone });
  const at = `at ${size.join('x')}`;
  try {
    await check(`the story of the bed ${at}, ${phone ? 'by fingers' : 'by the keys'}: from Good Night to its end, the note beside the device ticked off`, async () => {
      await drive(h, 'lcd', BEDTIME, { touch: phone });
      await h.shot(`lcd-bedtime-${size[0]}`);
    });
    await check(`the bed ${at}: all that its story does not ask for, as the text has it`, async () => {
      for (const step of ['Toma takes the Bottle.', 'Toma puts the Bottle at Gotchii.', 'Toma takes the Rabbit.', 'Toma puts the Rabbit at Gotchii.', 'Toma winds the Musicbox.', 'Toma takes the Blanket.', 'Toma puts Gotchii on the Pillow.', 'Toma takes the Flashlight.', 'Toma pokes the Flashlight.']) {
        const { turn } = await stateOf(h);
        await act(h, 'lcd', step, { touch: phone });
        assert.equal((await stateOf(h)).turn, turn + 1, step);
        await agrees(h, 'lcd');
      }
      await h.shot(`lcd-bed-${size[0]}`);
    });
  } finally {
    await h.close();
  }
}

// ─── Phones, held both ways, with the bars of a browser and what a camera takes ───
for (const { size, density, kept, least } of !has('phones') ? [] : [
  { size: [844, 390], density: 3, least: 38 }, { size: [750, 342], density: 3, least: 33 }, { size: [667, 375], density: 2, least: 32 },
  { size: [390, 844], density: 3, least: 36 }, { size: [390, 664], density: 3, least: 32 }, { size: [844, 390], density: 3, least: 33, kept: { left: 47, right: 47, bottom: 21 } },
]) {
  const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1&lang=fr&story=bedtime', size, phone: true, density });
  try {
    await check(`a phone of ${size.join('x')}${kept ? ' with a camera at its side' : ''}: everything large enough for a finger, nothing cut off, the bubbles beside or over it`, async () => {
      if (kept) {
        const session = await h.page.context().newCDPSession(h.page);
        await session.send('Emulation.setSafeAreaInsetsOverride', { insets: kept });
        await h.page.waitForFunction(() => document.querySelector('.device').getBoundingClientRect().left >= 47);
        assert((await h.page.locator('.said').boundingBox().then(({ x, width }) => x + width)) <= size[0] - 47);
      }
      assert.deepEqual(await layout(h, least), []);
      await act(h, 'lcd', 'Toma says Good Night.', { touch: true });
      await act(h, 'lcd', 'Toma pokes the Lamp.', { touch: true });
      assert.deepEqual(await layout(h, least), []);
      // All of the last turn can be read, over what Do does now.
      const said = await h.page.evaluate(() => {
        const [last, talk] = [[...document.querySelectorAll('.log .bubble')].at(-1), document.querySelector('.said')].map((node) => node.getBoundingClientRect());
        return [last.top - talk.top, talk.bottom - last.bottom];
      });
      assert(said.every((room) => room >= -1), `the last bubble is cut: ${said}`);
      await h.shot(`lcd-phone-${size.join('x')}${kept ? '-kept' : ''}`);
      const note = h.page.locator('.note h2 button');
      await note.tap();
      assert.equal(await h.page.locator('.note').getAttribute('data-open') !== null, true);
      await note.tap();
    });
    if (size[0] === 844 && !kept) await check('held sideways, by a finger: the grips, the lamp, the latch, the bars, the grille, the dial and the crank turned; nothing scrolls away', async () => {
      await h.ttg((ttg) => ttg.link.control('close').then(() => null));
      const tap = async (name) => (await h.page.locator(`[data-ui="lcd-${name}"]`).tap(), await settled(h));
      const session = await h.page.context().newCDPSession(h.page);
      const drag = async (points) => {
        for (const [i, [x, y]] of points.entries()) await session.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await settled(h);
      };
      const lamp = is(await stateOf(h), 'Lamp is On');
      await tap('lamp');
      assert.equal(is(await stateOf(h), 'Lamp is On'), !lamp);
      await tap('latch');
      assert.equal(is(await stateOf(h), 'Gotchii is Inside Out'), true);
      await tap('latch');
      const dial = await h.page.locator('[data-part="dial"]').boundingBox();
      const on = () => h.page.locator('.wheel').getAttribute('aria-activedescendant');
      const was = await on();
      const middle = [dial.x + dial.width / 2, dial.y + dial.height / 2];
      await drag([0, 10, 20, 30, 40].map((down) => [middle[0], middle[1] + down]));
      assert.notEqual(await on(), was, 'the dial turned');
      await dialTo(h, 'Brush');
      await tap('pad-left');
      assert.equal((await stateOf(h)).hands.left, 'Brush');
      await tap('pad-left');
      assert.equal((await stateOf(h)).hands.left, null);
      const barsUp = () => h.page.locator('[data-part="bars"]').evaluate((node) => node.classList.contains('on'));
      await tap('bars');
      assert.equal(await barsUp(), true);
      await tap('bars');
      assert.equal(await barsUp(), false);
      const muted = await h.page.evaluate(() => window.__ttg.page.get('mute'));
      await tap('grille');
      assert.notEqual(await h.page.evaluate(() => window.__ttg.page.get('mute')), muted);
      const { x, y, width, height } = await h.page.locator('[data-part="crank"]').boundingBox();
      const { turn } = await stateOf(h);
      await drag(Array.from({ length: 20 }, (_, i) => ((i * 20 - 60) * Math.PI) / 180).map((angle) => [x + width / 2 + 22 * Math.cos(angle), y + height / 2 + 22 * Math.sin(angle)]));
      assert.equal((await stateOf(h)).turn, turn + 1, 'one round');
      assert.equal(await h.page.evaluate(() => document.querySelector('.lcd-view').scrollTop + scrollY + scrollX), 0);
      await agrees(h, 'lcd');
    });
  } finally {
    await h.close();
  }
}

// ─── The calendar on the wall, in both sizes ───
for (const [size, phone, lang, words] of !has('calendar') ? [] : [[[1280, 800], false, 'en', /Today is \w+, December 23\..*circle is \w+, December 25\..*“His bath”/], [[390, 844], true, 'fr', /Aujourd'hui, c'est le \S+ 23 décembre\..*encerclé est le \S+ 25 décembre\..*Son bain/]]) {
  const h = await launch({ view: 'lcd', query: `fast=1&fresh=1&lang=${lang}`, size, phone });
  try {
    await check(`the calendar is on the dial and tells its day, at ${size.join('x')}`, async () => {
      await act(h, 'lcd', 'Toma looks at the Calendar.', { touch: phone });
      const said = await h.page.locator('.log .bubble:not(.old)').evaluateAll((all) => all.map((node) => node.textContent).join(' '));
      assert.match(said.replace(/\s+/g, ' '), words);
      await agrees(h, 'lcd');
      await h.shot(`lcd-calendar-${size[0]}`);
      // To the next circle and on: there is no choosing any day on 96 by 64 dots (docs/VIEWS.md part 12).
      const day = () => h.ttg((ttg) => ttg.link.state.time.date);
      assert.equal(await day(), '2026-12-23', 'a look turns nothing');
      for (const next of ['2026-12-25', '2027-01-02']) {
        await act(h, 'lcd', `Toma turns Calendar "${next}".`, { touch: phone });
        assert.equal(await day(), next);
        await agrees(h, 'lcd');
        await h.shot(`lcd-calendar-${next.slice(-2)}-${size[0]}`);
      }
      const offered = await h.ttg((ttg) => { ttg.link.control('open', 'visitor'); return ttg.views[0].plan('Toma turns Calendar "2027-01-06".'); });
      assert.equal(offered, null, 'not while there is a story');
    });
  } finally {
    await h.close();
  }
}

// ─── A phone, with fingers, in French ───
if (has('phone')) {
  const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1&lang=fr&story=visitor', size: [390, 844], phone: true });
  try {
    await check('a phone, in French: the whole story with a finger', async () => {
      assert.deepEqual(await layout(h, 32), []);
      assert.equal(await h.page.evaluate(() => document.querySelector('canvas.dots').getBoundingClientRect().width), 288);
      await h.page.locator('[data-ui="lcd-next"]').tap();
      await h.page.locator('[data-ui="lcd-previous"]').tap();
      await drive(h, 'lcd', VISITOR, { touch: true, to: 5 });
      assert.deepEqual(await layout(h, 32), []);
      await h.shot('lcd-phone');
      const said = await h.page.locator('.log .bubble:not(.old)').evaluateAll((all) => all.map((node) => node.getBoundingClientRect().top));
      assert(said.every((top) => top > 30), `what was said last can be read: ${said}`);
      const fold = h.page.locator('[data-ui="lcd-note-fold"]');
      assert.equal(await h.page.locator('.note li > :last-child').first().isVisible(), false);
      await fold.tap();
      assert.equal(await h.page.locator('.note li > :last-child').first().isVisible(), true);
      await h.shot('lcd-phone-note');
      await fold.tap();
      await drive(h, 'lcd', VISITOR, { touch: true, from: 5, to: VISITOR.steps.length - 2 });
      await h.shot('lcd-phone-over');
      assert.deepEqual(await layout(h, 32), []);
      await drive(h, 'lcd', VISITOR, { touch: true, from: VISITOR.steps.length - 2 });
    });
  } finally {
    await h.close();
  }
}

// ─── The same, with the controls of the shell wherever there is one, the mute kept over a reload ───
if (has('shell')) {
  const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1&story=visitor', size: [390, 844], phone: true });
  const tap = async (name) => {
    await h.page.locator(`[data-ui="lcd-${name}"]`).tap();
    await settled(h);
  };
  const on = async (thing) => {
    for (let i = 0; i < 20 && (await target(h)) !== thing; i++) await tap('next');
    assert.equal(await target(h), thing);
  };
  try {
    await check('a phone, in English: the story with the grips, Talk, the bars, the crank', async () => {
      const states = reference(VISITOR);
      for (const [i, step] of VISITOR.steps.entries()) {
        const [, verb, thing] = /^Toma (\w+) (?:the )?(.+?)(?: (?:on|in) .+)?\.$/.exec(step);
        if (verb === 'says') {
          for (let n = 0; n < 5 && (await h.page.locator('.offer.up').getAttribute('data-do').catch(() => null)) !== `Toma says ${thing}.`; n++) {
            await tap('talk');
            const { left, right } = await h.page.locator('.offer.up').evaluate((node) => node.getBoundingClientRect().toJSON());
            assert(left >= 0 && right <= 390, `the line that is shown is in sight: ${left} to ${right}`);
          }
          await tap('do');
        } else if (verb === 'takes') {
          await on(thing);
          await tap('pad-right');
        } else if (verb === 'puts') await tap('pad-right');
        else if (verb === 'ends') await tap('crank');
        else {
          await on(verb === 'dips' ? thing : 'Gotchii');
          await tap('do');
        }
        assert.deepEqual((await stateOf(h)).facts, [...states[i + 1].facts], step);
        await agrees(h, 'lcd');
        if (i === 12) {
          await tap('bars');
          await h.shot('lcd-phone-bars');
          assert.deepEqual(await layout(h, 32), []);
        }
      }
    });
    await check('by a finger: the lamp, the latch, the grille, a crank that is turned; nothing scrolls away', async () => {
      await tap('lamp');
      assert.equal(is(await stateOf(h), 'Lamp is On'), false);
      await tap('latch');
      assert.equal(is(await stateOf(h), 'Gotchii is Inside Out'), true);
      await tap('grille');
      await h.shot('lcd-phone-shell');
      await agrees(h, 'lcd');
      const { x, y, width, height } = await h.page.locator('[data-part="crank"]').boundingBox();
      const { turn } = await stateOf(h);
      const session = await h.page.context().newCDPSession(h.page);
      const touch = (type, angle) => session.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + width / 2 + 24 * Math.cos((angle * Math.PI) / 180), y: y + height / 2 + 24 * Math.sin((angle * Math.PI) / 180) }] });
      await touch('touchStart', -60);
      for (let angle = -40; angle <= 320; angle += 20) await touch('touchMove', angle);
      await touch('touchEnd');
      await settled(h);
      assert.equal((await stateOf(h)).turn, turn + 1, 'one round');
      assert.equal(await h.page.evaluate(() => document.querySelector('.lcd-view').scrollTop + scrollY), 0);
      const mute = await h.page.evaluate(() => window.__ttg.page.get('mute'));
      await h.page.goto(h.page.url().replace('fresh=1&', '').replace(/&?mute=\d/, ''));
      await h.ready();
      assert.equal(await h.page.evaluate(() => window.__ttg.page.get('mute')), mute);
      assert.equal(await h.page.locator('[data-part="grille"]').evaluate((node) => node.classList.contains('on')), !mute);
      assert.deepEqual(await layout(h, 32), []);
    });
  } finally {
    await h.close();
  }
}

// ─── With its movements and its sounds ───
if (has('sound')) {
  const h = await launch({ view: 'lcd', query: 'fresh=1&story=visitor&mute=0' });
  try {
    await check('its sounds are asked for: each control, each kind of bubble, and Gotchii; none when it is muted', async () => {
      await h.page.evaluate(() => {
        window.__heard = [];
        // A frequency that was only asked for cannot be read back yet.
        const { setValueAtTime } = AudioParam.prototype;
        let asked = 0;
        AudioParam.prototype.setValueAtTime = function set(value, at) {
          if (value > 20) asked = Math.round(value);
          return setValueAtTime.call(this, value, at);
        };
        for (const [Kind, name] of [[OscillatorNode, 'tone'], [AudioBufferSourceNode, 'noise']]) {
          const { start } = Kind.prototype;
          Kind.prototype.start = function begin(...args) {
            window.__heard.push(name === 'tone' ? `${this.type} ${asked}` : 'noise');
            return start.apply(this, args);
          };
        }
      });
      const heard = async (fn) => {
        await h.page.evaluate(() => (window.__heard.length = 0));
        await fn();
        await settled(h);
        await h.page.waitForTimeout(500);
        return h.page.evaluate(() => [...window.__heard]);
      };
      const all = {
        dial: await heard(() => h.page.keyboard.press('ArrowDown')),
        select: await heard(() => h.page.keyboard.press('ArrowLeft')),
        back: await heard(() => h.page.keyboard.press('Backspace')),
        look: await heard(() => h.page.keyboard.press('Space')),
        refused: await heard(() => h.page.keyboard.press('Backspace')),
        line: await heard(() => h.page.locator('.offer').first().click()),
        talk: await heard(() => h.page.keyboard.press('KeyT')),
        bars: await heard(() => h.page.keyboard.press('KeyB')),
        lamp: await heard(() => h.page.keyboard.press('KeyK')),
        latch: await heard(() => h.page.keyboard.press('KeyF')),
        stuck: await heard(() => h.page.keyboard.press('KeyW')),
        grille: [...(await heard(() => h.page.keyboard.press('KeyM'))), ...(await heard(() => h.page.keyboard.press('KeyM')))],
        pinhole: await heard(async () => {
          await h.page.keyboard.press('o');
          await h.page.keyboard.press('o');
        }),
      };
      await h.ttg((ttg) => ttg.link.control('close').then(() => null));
      all.radio = await heard(() => h.page.keyboard.press('KeyR'));
      all.tune = await heard(() => h.page.keyboard.press('Shift+KeyR'));
      all.place = await heard(() => h.page.keyboard.press('Digit2'));
      await h.page.keyboard.press('Digit1');
      await h.page.keyboard.press('KeyR');
      await settled(h);
      await h.ttg((ttg) => ttg.link.control('open', 'visitor').then(() => null));
      await dialTo(h, 'Brush');
      all.left = await heard(() => h.page.keyboard.press('KeyA'));
      await dialTo(h, 'Towel');
      all.right = await heard(() => h.page.keyboard.press('KeyD'));
      await key(h, 'KeyA', 'KeyD', 'KeyF');
      // What moves by itself is heard too.
      const told = await heard(() => h.ttg((ttg) => ttg.link.control('tell', 'Lamp is On.')));
      assert.deepEqual(told, ['noise', 'square 1350', 'noise', 'square 2100'], 'the switch clicks by itself');
      for (const [name, sounds] of Object.entries(all)) assert(sounds.length, `${name} is silent`);
      assert(new Set(Object.values(all).map(String)).size === Object.keys(all).length, 'each has a sound of its own');
      assert(all.line.filter((each) => each.startsWith('square')).length >= 10, 'Toma has a voice');
      await dialTo(h, 'Gotchii');
      const poked = await heard(async () => {
        while ((await choice(h)) !== 'Poke Gotchii') await h.page.keyboard.press('ArrowLeft');
        await h.page.keyboard.press('Enter');
      });
      assert(poked.some((each) => each.startsWith('sawtooth')), 'he squeaks');
      // What is done at the bed, on the way there and with the hands, each with a sound of its own.
      await h.ttg((ttg) => ttg.link.control('close').then(() => null));
      const deeds = {};
      for (const step of ['Toma goes to the Bed.', 'Toma takes the Rabbit.', 'Toma puts the Rabbit at Gotchii.', 'Toma takes the Bottle.', 'Toma puts the Bottle at Gotchii.', 'Toma takes the Flashlight.', 'Toma pokes the Flashlight.', 'Toma puts the Flashlight on the Bed.', 'Toma takes the Blanket.', 'Toma puts the Blanket on Gotchii.', 'Toma tucks the Blanket at the Left.', 'Toma winds the Musicbox.', 'Toma goes to the Desk.']) {
        deeds[step] = await h.page.evaluate(async (sentence) => {
          window.__heard.length = 0;
          const { action } = await window.__ttg.link.do(sentence);
          await new Promise((done) => setTimeout(done, 700));
          return { action, sounds: [...window.__heard] };
        }, step);
        await settled(h);
      }
      const silent = Object.values(deeds).filter(({ sounds }) => sounds.filter((each) => !each.startsWith('triangle')).length < 1).map(({ action }) => action);
      assert.deepEqual(silent, [], 'deeds without a sound');
      // Closing the grille cuts off what sounds, but not its own click.
      await h.page.evaluate(() => {
        window.__closed = [];
        const { close } = AudioContext.prototype;
        AudioContext.prototype.close = function end(...args) {
          window.__closed.push(performance.now());
          return close.apply(this, args);
        };
        window.__at = performance.now();
      });
      assert((await heard(() => h.page.keyboard.press('KeyM'))).length > 0, 'it clicks as it closes');
      assert(await h.page.evaluate(() => window.__closed.length === 1 && window.__closed[0] - window.__at >= 90));
      assert.deepEqual(await heard(() => h.page.keyboard.press('ArrowDown')), []);
    });

    await check('the crank: a whole round with its ticks, once the time runs', async () => {
      await h.page.evaluate(() => window.__ttg.page.set('mute', false));
      await h.ttg((ttg) => ttg.link.control('close'));
      await settled(h);
      await h.page.evaluate(() => (window.__heard.length = 0));
      const turned = () => h.page.locator('.arm').evaluate((node) => getComputedStyle(node).rotate);
      const before = await turned();
      await h.page.keyboard.press('KeyW');
      await h.page.waitForTimeout(200);
      assert.notEqual(await turned(), before, 'it moves');
      await settled(h);
      await h.page.waitForTimeout(500);
      assert.equal(await turned(), '360deg');
      assert((await h.page.evaluate(() => window.__heard.filter((one) => one === 'square 1500').length)) === 8, 'eight ticks');
      await h.page.evaluate(() => window.__ttg.page.set('mute', true));
      await h.ttg((ttg) => ttg.link.control('open', 'visitor'));
    });

    await check('nobody waits: a deed is shown while it is done, and the next press goes on at once', async () => {
      await dialTo(h, 'Sponge');
      await h.page.keyboard.press('Enter');
      await h.page.keyboard.press('Enter');
      await h.page.waitForFunction(() => window.__ttg.link.state.facts.some((fact) => fact === 'Sponge is Wet.'));
      await dialTo(h, 'Gotchii');
      await key(h, 'ArrowUp', 'ArrowDown');
      assert.equal(await choice(h), 'Wash Gotchii');
      const picture = () => h.page.evaluate(() => document.querySelector('canvas.dots').toDataURL());
      await h.page.keyboard.press('Enter');
      await h.page.waitForTimeout(350);
      const one = await picture();
      await h.shot('lcd-washing');
      await h.page.waitForTimeout(150);
      assert.notEqual(await picture(), one);
      await settled(h);
      await agrees(h, 'lcd');
      assert.equal(await h.page.locator('.log .bubble.told').count() > 0, true);
    });
  } finally {
    await h.close();
  }
}

// ─── Beside another view, and what the site serves ───
for (const [size, phone] of !has('pane') ? [] : [[[1280, 800], false], [[390, 844], true]]) {
  const h = await launch({ view: 'told,lcd', query: 'fast=1&fresh=1&story=visitor', size, phone });
  try {
    await check(`beside the told view at ${size.join('x')}: driven by either, both show it`, async () => {
      await drive(h, 'told', VISITOR, { touch: phone, others: ['lcd'], to: 3 });
      await drive(h, 'lcd', VISITOR, { touch: phone, others: ['told'], from: 3, to: 6 });
      await h.shot(`lcd-pane-${size[0]}`);
      const frame = h.page.frames().find((each) => each.url().includes('view=lcd'));
      assert.deepEqual(await layout({ page: frame }, 20), []);
      // The strip is in sight here too, over no control.
      if (!phone) {
        for (const name of ['pad-left', 'lamp', 'latch', 'talk', 'crank', 'place', 'radio', 'bars', 'grille', 'pinhole', 'dial', 'select', 'do', 'back']) {
          await frame.locator(`[data-part="${name}"]`).hover();
          const wrong = await frame.evaluate(() => {
            const box = (node) => node.getBoundingClientRect();
            const strip = document.querySelector('[data-ui="lcd-strip"]');
            const { left, right, top, bottom } = box(strip);
            if (!strip.classList.contains('shown') || left < 0 || right > innerWidth || top < 0 || bottom > innerHeight) return ['out of sight'];
            return [...document.querySelectorAll('.device .part:has(button)')].filter((node) => Math.min(right, box(node).right) - Math.max(left, box(node).left) > 1 && Math.min(bottom, box(node).bottom) - Math.max(top, box(node).top) > 1).map((node) => `over ${node.dataset.part}`);
          });
          assert.deepEqual(wrong, [], `the strip of ${name}`);
        }
        await h.shot('lcd-pane-strip');
      }
    });
  } finally {
    await h.close();
  }
}
if (has('build')) {
  const site = serveSite();
  try {
    const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1&story=visitor', url: site.url });
    try {
      await check('a build: played without three.js', async () => {
        const asked = [];
        h.page.on('response', (response) => asked.push(response));
        await h.page.reload({ waitUntil: 'networkidle' });
        await h.ready();
        await drive(h, 'lcd', VISITOR, { to: 4 });
        const scripts = await Promise.all(asked.filter((response) => /\.js(\?|$)/.test(response.url()) && response.status() === 200).map((response) => response.text()));
        assert(scripts.length > 0);
        assert.equal(scripts.some((body) => /WebGLRenderer|THREE\.|webgl2/.test(body)), false);
        return `${scripts.length} scripts, ${Math.round(scripts.reduce((sum, body) => sum + body.length, 0) / 1024)} kB`;
      });
    } finally {
      await h.close();
    }
  } finally {
    site.close();
  }
}
console.log('view lcd ok');
