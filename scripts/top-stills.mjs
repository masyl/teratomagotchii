/**
 * Still pictures of the view from above, drawn by its own painter and written as PNG, without a browser: bun scripts/top-stills.mjs [only] [out directory]
 * only: the names that begin so. What docs/VIEWS.md part 11 says of sizes was measured on these.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCore } from '../src/game/core.js';
import { nameOf } from '../src/game/read.js';
import { cameraAt, layoutOf, layOut } from '../src/views/top/grid.js';
import { POSES } from '../src/views/top/hands.js';
import { palettes } from '../src/views/top/palette.js';
import { listOf, pagesOf, paintPanel } from '../src/views/top/panel.js';
import { cornerOf, doing, elbowOf, handFor, restOf, targetsOf } from '../src/views/top/reach.js';
import { createScene, wallOf } from '../src/views/top/scene.js';
import { createScreen } from '../src/views/top/screen.js';
import { stories, world } from './lib/texts.mjs';
import { writePng } from './lib/png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2] ?? '';
const out = process.argv[3] ?? join(root, 'shots');
mkdirSync(out, { recursive: true });

const PAGES = { '': [1280, 800], '-390': [390, 844], '-844': [844, 390], '-pane': [640, 800], '-large': [1920, 1080] };

/**
 * One picture. said: what was done before it; set: facts; aim: { on: a thing or an id of the wall, by: [x, y] beside where it is } or [x, y] of the scene; gesture: as handFor takes it.
 */
function still(name, size, { story = null, said = [], set = '', at = 'evening', aim, side = 'right', gesture = null, both = false, him = {}, told, list = null, skin = 'beige', vision = 'toma', grid = false, beat = 1, spots: kept = {}, lang = 'en' }) {
  if (!name.startsWith(only)) return;
  const hours = { dawn: 6, morning: 9, noon: 12, afternoon: 16, dusk: 18, evening: 20, night: 23 };
  const core = createCore({ world, stories, lang, today: new Date(2026, 11, 24, hours[at], 30) });
  if (story) core.control('open', story);
  if (set) core.control('set', set);
  for (const each of said) {
    const turn = core.do(...(Array.isArray(each) ? [each[0], { hand: each[1] }] : [each]));
    if (!turn.ok) throw new Error(`${name}: ${each}: ${turn.why}`);
  }
  const state = core.state();
  const [width, height] = PAGES[size];
  const layout = layoutOf({ width, height, isTouch: size === '-390' || size === '-844' });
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
  const hands = [[other, idle], [side, busy]].map(([each, hand]) => ({ side: each, at: hand.at, tool: hand.tool, pose: POSES[hand.pose], elbow: elbowOf(scene, each, hand.at) }));
  const { screen: picture, light } = createScene().draw({ ctx, hands, does, him, beat, grid });
  const page = createScreen(layout.width, layout.height);
  const lit = new Uint8Array(layout.width * layout.height).fill(1);
  const [cx, cy] = cameraAt(layout, point);
  for (let y = 0; y < layout.window.height; y++) for (let x = 0; x < layout.window.width; x++) {
    page.put(x, y, picture.get(x + cx, y + cy));
    lit[y * page.width + x] = light[(y + cy) * scene.width + x + cx];
  }
  const texts = { action: told ? 'Put the sponge down' : 'Look around', place: nameOf(state, state.here).replace(/^the (.)/, (_, c) => c.toUpperCase()), menu: 'Menu', views: 'Views' };
  const pages = told ? pagesOf([{ text: told, voice: 'told' }], layout.words) : [];
  const rows = list && { list: listOf(list.map((text) => ({ text })), layout, size !== ''), first: 0, index: 1 };
  const { words } = paintPanel(page, layout, { mode: both ? 'both' : side, texts, told: told ? { page: pages[0], letters: 999, isLast: pages.length < 2 } : null, idle: told ? null : { name: 'Gotchii', does: 'Stroke, poke or press him' }, list: rows, beat });
  for (const [x, y, w, h] of [words, rows && [rows.list.x, rows.list.y, rows.list.width, rows.list.high]].filter(Boolean)) for (let j = y; j < y + h; j++) lit.fill(1, j * page.width + x, j * page.width + x + w);
  const { day, dark } = palettes({ skin, vision, period: state.time.period });
  writePng(join(out, `hands-${name}${size}.png`), page, [day, dark], { light: lit, scale: layout.scale });
  void cornerOf;
}

const WASH = { story: 'visitor', said: ['Toma says Steps On The Stairs.', 'Toma takes Sponge.', 'Toma dips Sponge in Basin.', 'Toma washes Gotchii.'], aim: { on: 'Gotchii', by: [10, 0] }, gesture: { kind: 'rub', by: [2, 3], part: 0 }, him: { look: [0.75, 0.35], suds: 1 }, told: 'The sponge squelches over him, in suds. Grey water runs down. There is still dirt on him.' };
for (const size of Object.keys(PAGES)) still('desk', size, WASH);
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
console.log(`written to ${out}`);
