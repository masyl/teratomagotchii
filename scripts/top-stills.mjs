/**
 * Still pictures of the view from above, drawn by its own painter and written as PNG, without a browser: bun scripts/top-stills.mjs [only] [out directory]
 * only: the names that begin so. What docs/VIEWS.md part 11 says of sizes was measured on these.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CELLS, TRIANGLES, cellAt } from '../src/body/cells.js';
import { createCore } from '../src/game/core.js';
import { nameOf } from '../src/game/read.js';
import { cameraAt, layoutOf, layOut } from '../src/views/top/grid.js';
import { lay, pictureOf } from '../src/views/top/things.js';
import { drawHand, handAt, POSES } from '../src/views/top/hands.js';
import { drawHim } from '../src/views/top/him.js';
import { palettes } from '../src/views/top/palette.js';
import { listOf, pagesOf, paintPanel } from '../src/views/top/panel.js';
import { doing, handFor, restOf, targetsOf } from '../src/views/top/reach.js';
import { createScene, wallOf } from '../src/views/top/scene.js';
import { createScreen } from '../src/views/top/screen.js';
import { paintSheet, sheetOf } from '../src/views/top/sheet.js';
import { monthIn } from '../src/story/today.js';
import { stories, world } from './lib/texts.mjs';
import { writePng } from './lib/png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2] ?? '';
const out = process.argv[3] ?? join(root, 'shots');
mkdirSync(out, { recursive: true });

const PAGES = { '': [1280, 800], '-390': [390, 844], '-844': [844, 390], '-pane': [640, 800], '-half': [386, 418], '-large': [1920, 1080] };

/**
 * One picture. said: what was done before it; set: facts; aim: { on: a thing or an id of the wall, by: [x, y] beside where it is } or [x, y] of the scene; gesture: as handFor takes it.
 */
function still(name, size, { story = null, said = [], set = '', ink = null, at = 'evening', aim, side = 'right', gesture = null, both = false, him = {}, told, list = null, skin = 'beige', vision = 'toma', grid = false, beat = 1, spots: kept = {}, lang = 'en', sheet = null }) {
  if (!name.startsWith(only)) return;
  const hours = { dawn: 6, morning: 9, noon: 12, afternoon: 16, dusk: 18, evening: 20, night: 23 };
  const core = createCore({ world, stories, lang, today: new Date(2026, 11, 24, hours[at], 30) });
  if (story) core.control('open', story);
  if (set) core.control('set', set);
  if (ink) core.control('ink', { marks: ink });
  for (const each of said) {
    const turn = core.do(...(Array.isArray(each) ? [each[0], { hand: each[1] }] : [each]));
    if (!turn.ok) throw new Error(`${name}: ${each}: ${turn.why}`);
  }
  const state = core.state();
  const [width, height] = PAGES[size];
  const layout = layoutOf({ width, height, isTouch: ['-390', '-844', '-half'].includes(size) });
  const { scene } = layout;
  const spots = layOut(state, layout.form, kept);
  const ctx = { state, scene, spots, wall: wallOf(state, scene) };
  const targets = targetsOf(ctx);
  const on = aim?.on && targets.find(({ id }) => id === aim.on);
  const point = Array.isArray(aim) ? aim : on ? [on.point[0] + (aim.by?.[0] ?? 0), on.point[1] + (aim.by?.[1] ?? 0)] : [scene.width * 0.6, scene.height * 0.6];
  const does = doing(ctx, targets, side, point);
  const other = side === 'left' ? 'right' : 'left';
  const busy = handFor(ctx, side, point, does, gesture);
  const idle = both ? handFor(ctx, other, point, does, gesture) : restOf(ctx, other, busy.at);
  const hands = [[other, idle], [side, busy]].map(([each, hand]) => ({ side: each, at: hand.at, tool: hand.tool, pose: POSES[hand.pose] }));
  const [cx, cy] = cameraAt(layout, point);
  // sheet: the day that the hand is on.
  const leaf = sheet && sheetOf(layout);
  if (leaf) {
    const month = monthIn(lang, state.time.date, sheet);
    const [bx, by, bw, bh] = leaf.cells[month.cells.findIndex(({ id }) => id === sheet)];
    Object.assign(hands[1], { at: handAt(POSES.point, side, [cx + leaf.box[0] + bx + bw * 0.62, cy + leaf.box[1] + by + bh * 0.8], 'point'), pose: POSES.point, tool: null });
    Object.assign(hands[0], { at: handAt(POSES.grip, other, [cx + leaf.box[0] + leaf.box[2] * 0.16, cy + leaf.box[1] + leaf.box[3] - 5]), pose: POSES.grip });
    leaf.drawn = { picture: paintSheet(leaf, month, sheet), at: [cx + leaf.box[0], cy + leaf.box[1]], over: side };
  }
  const { screen: picture, light } = createScene().draw({ ctx, hands, does, him, beat, grid, sheet: leaf?.drawn ?? null });
  const page = createScreen(layout.width, layout.height);
  const lit = new Uint8Array(layout.width * layout.height).fill(1);
  for (let y = 0; y < layout.window.height; y++) for (let x = 0; x < layout.window.width; x++) {
    page.put(x, y, picture.get(x + cx, y + cy));
    lit[y * page.width + x] = light[(y + cy) * scene.width + x + cx];
  }
  const texts = { action: told ? 'Put the sponge down' : 'Look around', place: nameOf(state, state.here).replace(/^the (.)/, (_, c) => c.toUpperCase()), menu: 'Menu', views: 'Views' };
  const seen = leaf?.words ? { ...layout, words: leaf.words, isBeside: true } : layout;
  const pages = told ? pagesOf([{ text: told, voice: 'told' }], seen.words) : [];
  const rows = list && { list: listOf(list.map((text) => ({ text })), layout, size !== ''), first: 0, index: 1 };
  const { words } = paintPanel(page, seen, { mode: both ? 'both' : side, texts, told: told ? { page: pages[0], letters: 999, isLast: pages.length < 2 } : null, idle: told ? null : { name: 'Gotchii', does: 'Stroke, poke or press him' }, list: rows, beat });
  for (const [x, y, w, h] of [words, rows && [rows.list.x, rows.list.y, rows.list.width, rows.list.high]].filter(Boolean)) for (let j = y; j < y + h; j++) lit.fill(1, j * page.width + x, j * page.width + x + w);
  const { day, dark } = palettes({ skin, vision, period: state.time.period });
  writePng(join(out, `hands-${name}${size}.png`), page, [day, dark], { light: lit, scale: layout.scale });
}

for (const [size, lang, on, at] of [['', 'en', '2026-12-30', 'evening'], ['-390', 'fr', '2026-12-28', 'night'], ['-844', 'en', '2026-12-25', 'noon'], ['-half', 'fr', '2026-12-25', 'noon'], ['-pane', 'en', '2027-01-16', 'dusk']]) still('month', size, { lang, at, sheet: on, aim: { on: 'calendar' }, told: size === '-pane' ? null : lang === 'en' ? 'You turn the calendar. It is Friday, December 25 now. The day is circled. Beside it, in pen: “His bath”.' : 'Pas maintenant. Tant qu’il y a une histoire, le jour est le sien.' });
const WASH = { story: 'visitor', said: ['Toma says Steps On The Stairs.', 'Toma takes Sponge.', 'Toma dips Sponge in Basin.', 'Toma washes Gotchii.'], aim: { on: 'Gotchii', by: [10, 0] }, gesture: { kind: 'rub', by: [2, 3], part: 0 }, him: { look: [0.75, 0.35], suds: 1 }, told: 'The sponge squelches over him, in suds. Grey water runs down. There is still dirt on him.' };
for (const size of Object.keys(PAGES)) if (size !== '-half') still('desk', size, WASH);
still('desk-noon', '', { at: 'noon', aim: { on: 'Brush' } });
still('desk-noon', '-390', { at: 'noon', aim: { on: 'Towel' }, skin: 'ebony' });
still('desk-morning', '', { at: 'morning', said: ['Toma takes Brush.'], aim: { on: 'Gotchii', by: [20, -10] }, gesture: { kind: 'rub', by: [-8, 2] }, skin: 'ebony' });
still('desk-dark', '', { at: 'night', said: ['Toma pokes Lamp.', 'Toma takes Towel.'], aim: { on: 'Gotchii', by: [0, -30] } });
still('desk-spoon', '', { at: 'afternoon', said: ['Toma takes Spoon.', 'Toma dips Spoon in Bowl.'], aim: { on: 'Gotchii' }, gesture: { kind: 'feed', part: 0.5 }, him: { chew: true } });
still('desk-slots', '', { said: ['Toma pokes Radio.', 'Toma takes Rabbit.'].slice(0, 1), aim: { on: 'calendar' }, spots: { Sponge: { slot: 'basin.water' }, Towel: { slot: 'basin.edge' }, Spoon: { slot: 'bowl.mush' }, Brush: { c: 14, r: 3, quarter: 1, slot: 'gotchii.side' } } });
still('desk-crown', '', { aim: { on: 'lamp' }, spots: { Sponge: { slot: 'basin.rim' }, Towel: { slot: 'gotchii.top' }, Brush: { c: 7, r: 4, quarter: 1 } } });
still('desk-grid', '', { said: ['Toma takes Brush.'], aim: [250, 190], grid: true });
still('desk-two', '', { at: 'dusk', said: ['Toma takes Sponge.', ['Toma takes Brush.', 'left']], aim: { on: 'Basin', by: [0, -8] } });
still('desk-flip', '', { said: ['Toma flips Gotchii.'], aim: { on: 'Gotchii', by: [0, 10] }, both: true, gesture: { kind: 'cup' } });
still('desk-foul', '', { set: 'Gotchii has Hunger 0.9, has Dirt 0.9, has Tangle 0.95, has Fatigue 0.9.', aim: { on: 'Gotchii', by: [0, 26] }, gesture: { kind: 'stroke', by: [6, 0] }, list: ['Wait. Is that somebody on the stairs?', 'Phew. You smell like a wet dog.', 'The story: what is left to do', 'Look around', 'Let time pass'] });
for (const place of ['Bed', 'Window', 'Mirror', 'Floor']) {
  still(place.toLowerCase(), '', { at: { Bed: 'night', Window: 'morning', Mirror: 'evening', Floor: 'dusk' }[place], said: [`Toma goes to ${place}.`], aim: { on: 'Gotchii', by: [16, 20] }, gesture: { kind: 'stroke', by: [0, 0] } });
  still(place.toLowerCase(), '-390', { at: { Bed: 'noon', Window: 'dusk', Mirror: 'noon', Floor: 'evening' }[place], said: ['Toma takes Brush.', `Toma goes to ${place}.`], aim: { on: 'Gotchii', by: [16, 0] }, gesture: { kind: 'rub', by: [0, 0] } });
}
for (const [size, at] of [['', 'night'], ['', 'noon'], ['-390', 'night'], ['-844', 'dusk'], ['-half', 'evening']]) for (const place of ['Bed', 'Window', 'Mirror', 'Floor']) {
  still(`${place.toLowerCase()}-${at}`, size, { at, said: ['Toma takes Towel.', ['Toma takes Brush.', 'left'], `Toma goes to ${place}.`, `Toma puts Towel on ${place}.`, `Toma puts Brush on ${place}.`], aim: { on: { Bed: 'footboard', Window: 'handle', Mirror: 'glass-mirror', Floor: 'telly' }[place] } });
}
// Put to bed: the blanket carried to him, around him, an end drawn in by each hand, tucked in; over him when he is a ball.
const COVERED = ['Toma goes to Bed.', 'Toma takes Blanket.', 'Toma puts Blanket on Gotchii.'];
const HALF = [...COVERED, 'Toma tucks Blanket at Left.'];
for (const size of ['', '-390', '-844']) {
  still('tuck-1', size, { said: COVERED.slice(0, 2), aim: { on: 'Gotchii' } });
  still('tuck-2', size, { said: COVERED, aim: { on: 'end-left' }, both: true, gesture: { kind: 'hem' } });
  still('tuck-3', size, { said: HALF, aim: { on: 'end-right' } });
  still('tuck-4', size, { said: [...HALF, 'Toma tucks Blanket at Right.'], at: 'night', aim: { on: 'Gotchii' } });
}
still('tuck-pull', '', { said: COVERED, aim: { on: 'end-right' }, gesture: { kind: 'tuck', end: 'Right', part: 0.8 } });
still('tuck-ball', '', { said: ['Toma flips Gotchii.', ...COVERED], aim: { on: 'Blanket' } });
// What keeps him company, the pillow, the music box, the flashlight.
const AT_BED = 'Toma goes to Bed.';
const COMPANY = [AT_BED, 'Toma takes Bottle.', 'Toma puts Bottle at Gotchii.', 'Toma takes Rabbit.', 'Toma puts Rabbit at Gotchii.'];
for (const size of ['', '-390', '-844']) {
  still('bed-side', size, { said: [AT_BED, 'Toma takes Bottle.'], aim: { on: 'Gotchii' } });
  still('bed-near', size, { said: [...COMPANY, 'Toma takes Blanket.', 'Toma puts Blanket on Gotchii.'], aim: { on: 'Rabbit' } });
  still('bed-pillow', size, { said: [...COMPANY, 'Toma puts Gotchii on Pillow.'], aim: { on: 'Pillow' } });
  still('bed-wind', size, { said: [AT_BED, 'Toma winds Musicbox.'], aim: { on: 'crank' }, gesture: { kind: 'wind', part: 0.4 } });
  still('bed-torch', size, { at: 'night', said: [AT_BED, 'Toma pokes Nightstand Lamp.', 'Toma takes Flashlight.', 'Toma pokes Flashlight.'], aim: { on: 'Rabbit' } });
}
still('bed-box', '', { said: [AT_BED, 'Toma takes Musicbox.', 'Toma winds Musicbox.'], aim: [230, 190], side: 'right', both: false });
still('bed-torch-lies', '', { at: 'night', said: [AT_BED, 'Toma pokes Nightstand Lamp.', 'Toma takes Flashlight.', 'Toma pokes Flashlight.', 'Toma puts Flashlight on Bed.'], aim: { on: 'Rabbit' }, spots: { Flashlight: { c: 7, r: 5, quarter: 0 } } });
still('bed-seat', '', { at: 'night', said: [AT_BED, 'Toma puts Gotchii on Pillow.', 'Toma takes Blanket.', 'Toma puts Blanket on Gotchii.', 'Toma tucks Blanket at Right.'], aim: { on: 'end-left' } });
for (const [i, part] of [0.1, 0.32, 0.6].entries()) still(`desk-candy-${i}`, '', { aim: { on: 'Jar' }, gesture: { kind: 'treat', part }, him: { chew: i === 2 }, set: `Jar has Candies ${[12, 7, 2][i]}.` });
still('mirror-tips', '', { at: 'afternoon', said: ['Toma goes to Mirror.'], aim: [260, 70], him: {} });
still('mirror-tips', '-390', { at: 'afternoon', said: ['Toma goes to Mirror.'], aim: [66, 84], skin: 'ebony' });
/** Everything there is of him, of the things and of the hands, on one sheet. */
function sheet() {
  if (!'sheet'.startsWith(only)) return;
  const s = createScreen(480, 520);
  s.clear(3);
  const bands = (Hunger, Dirt, Tangle, Fatigue) => ({ Hunger, Dirt, Tangle, Fatigue });
  const [l, m, h] = ['low', 'middle', 'high'];
  const him = [[bands(l, l, l, l)], [bands(m, m, m, m)], [bands(h, h, h, h)], [bands(l, l, l, l), { wet: true }, { suds: 1 }], [bands(l, l, l, l), { insideOut: true }], [bands(l, l, l, l), { tucked: true, asleep: true }], [bands(l, l, l, l), {}, { squash: 1 }], [bands(h, l, l, l)], [bands(l, h, l, l)], [bands(l, l, h, l)], [bands(l, l, l, h)], [bands(l, l, l, l), {}, { chew: true, beat: 1 }], [bands(l, l, l, l), {}, { look: [-1, -0.6] }], [bands(l, l, l, l), {}, { isBlinking: true }]];
  him.forEach(([one, more = {}, options = {}], i) => drawHim(s, 36 + (i % 7) * 66, 46 + Math.floor(i / 7) * 78, { bands: one, ...more }, options));
  const things = ['Sponge', 'Towel', 'Brush', 'Spoon', 'Blanket', 'Pillow', 'Bottle', 'Rabbit', 'Musicbox', 'Flashlight', 'Jar', 'Parcel'];
  let [x, y] = [6, 170];
  for (const thing of things) {
    const picture = pictureOf(thing);
    const wide = picture.width - 46;
    if (x + wide > 474) [x, y] = [6, y + 68];
    lay(s, picture, x, y);
    x += wide;
  }
  Object.values(POSES).forEach((pose, i) => drawHand(s, i % 2 ? 'left' : 'right', [36 + (i % 7) * 66, 350 + Math.floor(i / 7) * 92], pose));
  writePng(join(out, 'hands-sheet.png'), s, [palettes({ skin: 'beige', vision: 'full' }).page, []], { scale: 3 });
}
sheet();
console.log(`written to ${out}`);
// ─── The mirror: what he wears, and a wave and a ring around his eye drawn on him ───
const DRAWN = Array.from({ length: TRIANGLES }, (_, t) => [t, Array.from({ length: CELLS }, (__, c) => cellAt(t, c)).reduce((bits, [az, el], c) => bits + (Math.abs(el + 28 - Math.sin(az / 9) * 6) < 1.6 || Math.abs(Math.hypot(az - 38, el - 2) - 11) < 1.5 ? 2 ** c : 0), 0)]).filter(([, bits]) => bits).map(([t, bits]) => bits * 1e6 + t * 100 + (t % 3) * 10 + 9);
still('mirror-ink', '', { said: ['Toma goes to Mirror.'], ink: DRAWN, aim: [100, 100] });
for (const [place, on, thing] of [['Window', 'Magnifier', 'Mister'], ['Mirror', 'Comb', 'Scissors'], ['Floor', 'Paper', 'Ball']]) {
  still(`toys-${place}`, '', { at: 'afternoon', said: [`Toma goes to ${place}.`], aim: { on } });
  still(`toys-${place}-390`, '-390', { at: 'afternoon', said: [`Toma goes to ${place}.`, `Toma takes ${thing}.`], aim: { on: 'Gotchii' } });
}
still('toys-drawn', '', { at: 'afternoon', said: ['Toma goes to Floor.', 'Toma takes Markers.', 'Toma draws on Paper.', 'Toma opens Markers.', 'Toma draws on Paper.', 'Toma opens Markers.', 'Toma draws on Gotchii.', 'Toma draws on Gotchii.'], aim: { on: 'Paper' } });
still('toys-photos', '', { at: 'afternoon', said: ['Toma goes to Mirror.', 'Toma takes Camera.', 'Toma pokes Camera.', 'Toma pokes Camera.', 'Toma takes Photo One.', 'Toma shakes Photo One.', 'Toma puts Photo One on Mirror.'], aim: { on: 'Photo One' } });
still('carry-held', '', { at: 'afternoon', said: ['Toma takes Basin.', 'Toma takes Bowl.', 'Toma goes to Bed.'] });
still('carry-laid', '', { at: 'afternoon', said: ['Toma takes Basin.', 'Toma takes Jar.', 'Toma goes to Bed.', 'Toma puts Basin on Bed.', 'Toma puts Jar on Bed.', 'Toma takes Pillow.'] });
still('rain', '', { at: 'afternoon', said: ['Toma goes to Window.', 'Toma looks around.'], set: 'Window has Weather "rain".' });
still('glass', '', { at: 'afternoon', said: ['Toma goes to Window.', 'Toma takes Mister.', 'Toma mists Pane.', 'Toma draws on Pane.'], aim: { on: 'Pane' } });
still('telly', '', { at: 'evening', said: ['Toma goes to Floor.', 'Toma pokes Television.'], aim: { on: 'Television' } });
still('plant', '', { at: 'afternoon', said: ['Toma goes to Window.', 'Toma takes Mister.'], aim: { on: 'Geranium' } });
still('mirror', '', { said: ['Toma goes to Mirror.'], aim: { on: 'Hat' } });
still('mirror-390', '-390', { said: ['Toma goes to Mirror.', 'Toma takes Hat.', 'Toma puts Hat on Gotchii.', 'Toma takes Sock.'], aim: { on: 'Gotchii' } });
still('mirror-eyes', '', { said: ['Toma goes to Mirror.', 'Toma takes Hat.', 'Toma pulls Hat on Gotchii.'], set: 'Hat is Cut.', aim: [100, 100] });
still('mirror-sock', '', { said: ['Toma goes to Mirror.', 'Toma takes Hat.', 'Toma puts Hat on Gotchii.', 'Toma takes Sock.', 'Toma puts Sock on Gotchii.'], aim: [100, 100] });
still('mirror-bag', '', { said: ['Toma goes to Mirror.', 'Toma flips Gotchii.', 'Toma takes Sock.', 'Toma puts Sock on Gotchii.'], aim: [100, 100] });
