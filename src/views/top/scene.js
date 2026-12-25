/**
 * A state, and where things and hands are, → one picture of the place in palette numbers, the light over it, and the facts that were laid down in it
 * (docs/VIEWS.md parts 11.2 and 11.7). Pure. Of Toma it draws his two hands, and nothing else.
 */
import { dateOf, monthPage } from '../../core/month.js';
import { bandOf, is, value } from '../../game/read.js';
import { bedWall, drawBed } from './bed.js';
import { deskWall, drawDesk, drawMat } from './desk.js';
import { drawFloor, floorWall } from './floor.js';
import { covers, FITS, homeOf, kindOf, SLOTS, SQUARE, squares, squaresOf } from './grid.js';
import { drawHand } from './hands.js';
import { drawHim } from './him.js';
import { flatHair } from '../shared/hair.js';
import { lightOf, roundOf, roundOn, shineOn, sunOn } from './light.js';
import { drawMirror, mirrorWall, reflect } from './mirror.js';
import { cornerOf, hintOf, isFlipped, LIFTED } from './reach.js';
import { createScreen, dithers } from './screen.js';
import { SIGNS } from './sprites.js';
import { lay, outline, pictureOf, shade } from './things.js';
import { write } from './font.js';
import { drawWindow, windowWall } from './window.js';

const NUMBERS = ['Hunger', 'Dirt', 'Tangle', 'Fatigue'];

/** The five places. wall(scene, { beats }): what is on it and where; draw(screen, scene, how, his middle): its ground and its wall. */
const PLACES = {
  Desk: { wall: deskWall, draw: (s, scene, how, [x, y]) => (drawDesk(s, scene, how), sunOn(s, scene, how.weather || how.isShut ? 'evening' : how.period), drawMat(s, x - 32, y - 32)) },
  Bed: { wall: bedWall, draw: (s, scene, how, [x, y]) => (drawBed(s, scene, how, [x, y + 4]), sunOn(s, scene, how.weather || how.isShut ? 'evening' : how.period, 'Bed')) },
  Window: { wall: windowWall, draw: (s, scene, how) => (drawWindow(s, scene, how), sunOn(s, scene, how.weather || how.isShut ? 'evening' : how.period, 'Window')) },
  Mirror: { wall: mirrorWall, draw: (s, scene, how) => (drawMirror(s, scene, how), sunOn(s, scene, how.weather || how.isShut ? 'evening' : how.period, 'Mirror')) },
  Floor: { wall: floorWall, draw: (s, scene, how) => (drawFloor(s, scene, how), sunOn(s, scene, how.weather || how.isShut ? 'evening' : how.period, 'Floor')) },
};
/** A place the view has no picture of is as the desk, with nothing on it. */
const placeOf = (name) => PLACES[name] ?? PLACES.Desk;

/** The boxes of the story's leaf: whether each beat is done; null while no story is on. */
export const beatsOf = ({ act }) => (act.phase === 'open' ? null : act.beats.map(({ done }) => done));
/** What is on the wall of the place, its boxes as far as they are in the picture. */
export const wallOf = (state, scene) => placeOf(state.here).wall(scene, { beats: beatsOf(state) }).map((it) => ({ ...it, boxes: it.boxes.map((box) => inside(box, scene)) }));
const inside = ([x, y, w, h], { width, height }) => (([left, top]) => [left, top, Math.min(width, x + w) - left, Math.min(height, y + h) - top])([Math.max(0, x), Math.max(0, y)]);

/** What is so of him, as drawHim wants it. less: { Dirt, Tangle }: what the rubbing took already, and the game does not know yet. */
export function himOf(state, less = {}) {
  const number = (what) => value(state, 'Gotchii', what) ?? 0;
  return {
    bands: Object.fromEntries(NUMBERS.map((what) => [what, bandOf(number(what))])),
    amounts: { Dirt: Math.max(0, number('Dirt') - (less.Dirt ?? 0)), Tangle: Math.max(0, number('Tangle') - (less.Tangle ?? 0)) },
    wet: is(state, 'Gotchii has Wetness more than 0'),
    insideOut: is(state, 'Gotchii is Inside Out'),
    asleep: is(state, 'Gotchii is Asleep'),
    bald: is(state, 'Gotchii is Bald'),
    covered: Boolean(covers(state)),
    tucked: is(state, 'Gotchii is Tucked In'),
    warm: is(state, 'Gotchii is Warm'),
    tattoos: state.tattoos?.on, ink: state.ink, hair: flatHair(state.hair),
  };
}
const howOf = (state, thing, beat = 0) => (thing === 'Jar' ? { candies: Math.max(0, Math.min(12, Math.round(value(state, 'Jar', 'Candies') ?? 0))) } : thing === 'Handfan' ? { on: is(state, 'Handfan is On'), turn: is(state, 'Handfan is On') ? beat % 2 : 0 } : thing === 'Musicbox' ? { turn: is(state, 'Musicbox is On') ? ((beat % 4) + 4) % 4 : 0 } : ownOf(state, thing));
const ownOf = (state, thing) => (thing === 'Pillow' ? { isUp: is(state, 'Pillow is Standing') } : thing === 'Sponge' ? { wet: is(state, 'Sponge is Wet') } : thing === 'Spoon' ? { full: is(state, 'Spoon is Loaded') } : thing === 'Flashlight' ? { lit: is(state, 'Flashlight is On') } : thing === 'Hat' ? { holed: is(state, 'Hat is Cut') } : thing.startsWith('Photo ') ? { isGrey: !is(state, `${thing} is Developed`), one: state.photos?.[thing] ?? null } : thing === 'Paper' ? { marks: state.paper } : thing === 'Markers' ? { colour: Math.max(0, COLOURS.indexOf(value(state, 'Markers', 'Colour'))) } : {});
const COLOURS = ['blue', 'red', 'green', 'black'];
/** How the blanket is around him: which ends are in, or over all of him. */
const wrapOf = (state) => ({ left: is(state, 'Left End is Tucked'), right: is(state, 'Right End is Tucked'), isBall: is(state, 'Gotchii is Inside Out') });

/** The flashlight while it is on and to be seen: [[x, y] of its glass, the way it shines], or null. */
function beamOf(ctx, hands) {
  if (!is(ctx.state, 'Flashlight is On')) return null;
  const spot = ctx.spots.Flashlight;
  if (spot) return (([x, y]) => (spot.quarter % 2 ? [[x + 16, y + 32], [0, 1]] : [[x + 32, y + 16], [1, 0]]))(cornerOf(ctx, 'Flashlight'));
  const hand = hands.find(({ side, tool }) => tool && ctx.state.hands[side] === 'Flashlight');
  return hand ? [[hand.tool[0] + 16, hand.tool[1]], [0, -1]] : null;
}

export function createScene() {
  let ground = null;
  let groundOf = '';
  let mask = null;
  let maskOf = '';
  let screen = null;

  return {
    /**
     * ctx: as in reach.js. hands: [{ side, at, pose: numbers, tool: [x, y] or null, lift }], the one that works last. does: what a press would do (reach.js),
     * for the outline. him: what drawHim takes beside the state: { look, squash, suds, …, less }. moved: { thing: [dx, dy] }: where a thing is still on its way.
     * drops: [{ kind, x, y }]: what flies about. beat: twice a second. grid: draws the squares. sheet: { picture, at: [x, y], over: the hand that points at it, or
     * null }: the calendar in the hand, over all but that one hand and always lit.
     */
    draw({ ctx, hands, does = null, him = {}, moved = {}, drops = [], beat = 0, grid = false, sheet = null }) {
      const { state, scene, spots, wall } = ctx;
      const facts = [];
      const { period } = state.time;
      const beats = beatsOf(state);
      const weather = value(state, 'Window', 'Weather') ?? 'fair';
      const lit = { weather: weather === 'fair' ? undefined : weather, lamp: is(state, 'Lamp is On'), radio: is(state, 'Radio is On'), bulb: is(state, 'Bulb is On'), night: is(state, 'Nightstand Lamp is On'), telly: is(state, 'Television is On') };
      const his = cornerOf(ctx, 'Gotchii') ?? [scene.x, scene.y];
      const middle = [his[0] + 32, his[1] + 32].map((n, i) => Math.round(n + (moved.Gotchii?.[i] ?? 0)));
      // The hollow in the duvet stays where it is, also while he is on the pillow or on his way there.
      const nest = (([c, r]) => [scene.x + c * SQUARE + 32, scene.y + r * SQUARE + 32])(homeOf(scene.form, state.here, 'Gotchii'));
      const isShut = is(state, 'Daylight is Off');
      const how = { ...lit, isShut, beat: lit.radio ? beat : 0, beats, isOver: state.act.phase === 'epilogue', period, month: null, isAway: Boolean(sheet), plant: state.here === 'Window' && state.plant ? { water: Math.round(state.plant.water * 10) / 10, grown: Math.round(state.plant.grown * 10) / 10 } : undefined, pane: state.here === 'Window' && state.pane?.marks ? state.pane.marks : undefined };
      const key = JSON.stringify([state.here, scene, how, nest, state.time.date]);
      if (key !== groundOf) {
        groundOf = key;
        ground = ground?.width === scene.width && ground.height === scene.height ? ground : createScreen(scene.width, scene.height);
        placeOf(state.here).draw(ground, scene, { ...how, month: monthPage(dateOf(state.time.date)) }, nest);
      }
      const lightKey = JSON.stringify([state.here, scene, period, lit, isShut]);
      if (lightKey !== maskOf) {
        maskOf = lightKey;
        mask = lightOf(scene, state.here, { period: isShut ? 'night' : period, ...lit });
      }
      if (screen?.width !== scene.width || screen.height !== scene.height) screen = createScreen(scene.width, scene.height);
      const s = screen;
      s.copy(ground);
      const beam = beamOf(ctx, hands);
      if (beam) roundOn(s, scene, ...beam);
      facts.push(`Toma is at ${state.here}.`, `Act has Phase "${state.act.phase}".`);
      if (beats) facts.push(...state.act.beats.filter(({ done }) => done).map(({ name }) => `${name} is Done.`));

      // What is on the wall is part of the ground; what is on elsewhere comes in from there: a tune, a glow in the corner.
      const isHere = (thing) => state.facts.find((fact) => new RegExp(`^${thing} is (on|in|at) ${state.here}\\.$`).test(fact));
      for (const { thing } of wall) if (thing && isHere(thing)) facts.push(isHere(thing));
      const note = (x, y, n) => s.draw(SIGNS.note, x + (n % 2) * 3, y - (n % 4) * 3);
      if (lit.radio) {
        const radio = wall.find(({ id }) => id === 'radio');
        if (radio) {
          note(radio.at[0] - 14, scene.wall - 30, beat);
          note(radio.at[0] + 2, scene.wall - 26, beat + 2);
        } else note(scene.width - 12, 18, beat);
        facts.push('Radio is On.');
      }
      if (lit.lamp) {
        if (!wall.some(({ id }) => id === 'lamp')) for (let y = 0; y < 30; y++) for (let x = scene.width - 34 + y; x < scene.width; x++) if (dithers(x, y, 0.5 * (1 - Math.hypot(scene.width - x, y) / 36))) s.put(x, y, 3);
        facts.push('Lamp is On.');
      }

      // ─── What lies there: the shadows first, then from far to near, what is in a slot after its host ───
      const at = (thing) => (([x, y], [dx, dy]) => [Math.round(x + dx), Math.round(y + dy)])(cornerOf(ctx, thing), moved[thing] ?? [0, 0]);
      // Who sits on the pillow is nearer than it.
      const nearEdge = (thing) => (spots[thing].slot === 'pillow.seat' ? cornerOf(ctx, 'Pillow')[1] + 1 : cornerOf(ctx, thing)[1]) + squaresOf(thing, spots[thing].quarter)[1] * SQUARE;
      const order = Object.keys(spots).filter((thing) => !spots[thing].slot || spots[thing].c !== undefined).sort((a, b) => nearEdge(a) - nearEdge(b));
      // The hat over the sock.
      const guests = Object.keys(spots).filter((thing) => !order.includes(thing)).sort((a, b) => (kindOf(a) === 'Hat') - (kindOf(b) === 'Hat'));
      const place = (thing) => {
        const [x, y] = at(thing);
        const { slot, c, quarter } = spots[thing];
        const pose = slot && c === undefined ? { slot } : { quarter };
        lay(s, pictureOf(thing, { ...howOf(state, thing, beat), ...(slot === 'gotchii.cover' ? wrapOf(state) : {}), ...pose, beat }), x, y);
        if (isHere(thing)) facts.push(isHere(thing));
        if (is(state, `${thing} is at Gotchii`)) facts.push(`${thing} is at Gotchii.`);
        if (is(state, `${thing} is On`)) facts.push(`${thing} is On.`);
        if (SLOTS[slot]?.isSaid && slot !== 'gotchii.cover' && slot !== 'pillow.seat') facts.push(`${thing} is on Gotchii.`, ...(slot === 'gotchii.eyes' ? ['Hat is Pulled Down.'] : []));
        if (slot !== 'gotchii.cover') return;
        const { left, right, isBall } = wrapOf(state);
        facts.push(`${thing} is on Gotchii.`, ...(isBall ? [] : [left && 'Left End is Tucked.', right && 'Right End is Tucked.'].filter(Boolean)));
      };
      if (state.here === 'Mirror') reflect(s, scene, {
        things: [...order, ...guests].filter((thing) => kindOf(thing) !== 'Gotchii' && !SLOTS[spots[thing].slot]?.isSaid).map((thing) => (([x, y]) => ({ picture: pictureOf(thing, { ...howOf(state, thing), quarter: spots[thing].quarter ?? 0, beat }), x, y, foot: spots[thing].c === undefined ? y : nearEdge(thing) }))(at(thing))),
        gotchii: spots.Gotchii ? { at: middle, him: himOf(state, him.less), beat } : null,
        hands,
      });
      const tufts = value(state, state.here, 'Tufts') ?? 0;
      for (let i = 0; i < tufts; i++) {
        // Around him, to the front; where each lies is this picture's own.
        const turn = 0.25 + ((i * 0.618) % 1) * 2.64;
        const far = 44 + (i % 4) * 7;
        s.draw(SIGNS.tuft, Math.round(his[0] + 32 + Math.cos(turn) * far) - 3, Math.round(his[1] + 32 + (state.facts.includes('Gotchii is Held.') ? LIFTED : 0) + Math.sin(turn) * far * 0.8), { flip: i % 2 === 1 });
      }
      for (const thing of order) if (kindOf(thing) !== 'Gotchii') shade(s, thing, ...at(thing), spots[thing].quarter);
      let drawnHim = null;
      for (const thing of order) {
        if (kindOf(thing) === 'Gotchii') {
          const is_ = { ...himOf(state, him.less), dazzled: Boolean(beam) && (([bx, by, rx, ry]) => Math.hypot((bx - middle[0]) / rx, (by - middle[1]) / ry) < 1)(roundOf(...beam)) };
          drawnHim = drawHim(s, middle[0], middle[1], is_, { ...him, beat });
          if (is_.asleep) s.draw(SIGNS.z, middle[0] + 24 + (beat % 3) * 3, middle[1] - 30 - (beat % 3) * 6);
          facts.push(...NUMBERS.map((what) => `Gotchii has ${what} "${is_.bands[what]}".`));
          if (is_.insideOut) facts.push('Gotchii is Inside Out.');
          if (is_.tucked) facts.push('Gotchii is Tucked In.');
          if (is_.warm) facts.push('Gotchii is Warm.');
          if (spots[thing].slot === 'pillow.seat') facts.push('Gotchii is on Pillow.');
          if (isHere(thing)) facts.push(isHere(thing));
        } else place(thing);
        for (const guest of guests) if (SLOTS[spots[guest].slot].host === thing) place(guest);
      }

      // The lullaby goes up from where the box is.
      if (is(state, 'Musicbox is On')) {
        const box = spots.Musicbox ? at('Musicbox') : hands.find(({ side, tool }) => tool && kindOf(state.hands[side] ?? '') === 'Musicbox')?.tool;
        if (box) (note(box[0] + 4, box[1] - 4, beat), note(box[0] + 24, box[1] - 9, beat + 2));
      }

      if (grid) drawGrid(s, ctx, does);

      // ─── The outline where a slot or a use waits, then the hands, each over what it holds ───
      const drawOne = ({ side, at: back, pose, tool, lift = 0 }) => {
        const held = state.hands[side];
        if (held && held !== 'Gotchii' && does?.side === side) {
          const hint = hintOf(ctx, does, tool);
          if (hint) outline(s, pictureOf(hint.thing, { ...howOf(state, held), ...(hint.slot ? { slot: hint.slot, ...(hint.slot === 'gotchii.cover' ? wrapOf(state) : {}) } : { quarter: hint.quarter ?? 0, isHeld: Boolean(hint.isHeld), flip: Boolean(hint.isHeld) && isFlipped(held, side) }) }), ...hint.at);
        }
        if (held === 'Gotchii') facts.push(`${side === 'left' ? 'Left' : 'Right'} Hand holds Gotchii.`);
        else if (held && tool) {
          shade(s, held, tool[0] + 4 + lift, tool[1] + 5 + lift);
          lay(s, pictureOf(held, { ...howOf(state, held, beat), isHeld: true, flip: isFlipped(held, side) }), ...tool);
          if (is(state, `${held} is On`)) facts.push(`${held} is On.`);
          facts.push(`${side === 'left' ? 'Left' : 'Right'} Hand holds ${held}.`);
        }
        drawHand(s, side, back, pose, { ground: 4 + Math.round(lift) });
      };
      for (const hand of hands) if (hand.side !== sheet?.over) drawOne(hand);
      for (const { kind, x, y } of drops) if (SIGNS[kind]) s.draw(SIGNS[kind], Math.round(x), Math.round(y));
      let light = beam ? shineOn(mask, scene, ...beam) : mask;
      if (sheet) {
        const { picture, at: [x, y] } = sheet;
        for (let j = Math.max(0, y + 5); j < Math.min(scene.height, y + picture.height + 5); j++) for (let i = Math.max(0, x + 4); i < Math.min(scene.width, x + picture.width + 4); i++) if (dithers(i, j, 0.7)) s.put(i, j, 12);
        s.draw(picture, x, y);
        light = Uint8Array.from(light);
        for (let j = Math.max(0, y); j < Math.min(scene.height, y + picture.height); j++) light.fill(1, j * scene.width + Math.max(0, x), j * scene.width + Math.min(scene.width, x + picture.width));
        for (const hand of hands) if (hand.side === sheet.over) drawOne(hand);
      }
      return { screen: s, light, facts, face: drawnHim?.face ?? null, mouth: drawnHim?.mouth ?? null };
    },
  };
}

/** The squares, for who builds the game: free ones, taken ones with the first letter of what is there, the slots, and where the held thing would go. */
function drawGrid(s, { scene, spots }, does) {
  const taken = squares(scene.form, spots);
  for (let r = 0; r < scene.rows; r++) {
    for (let c = 0; c < scene.columns; c++) {
      const [x, y] = [scene.x + c * SQUARE, scene.y + r * SQUARE];
      const thing = taken[r * scene.columns + c];
      for (let i = 0; i < SQUARE; i += 2) (s.put(x + i, y, thing ? 5 : 15), s.put(x, y + i, thing ? 5 : 15));
      if (thing) write(s, thing[0], x + 6, y + 5, 0);
    }
  }
  const open = new Set(Object.values(FITS).flat());
  for (const slot of open) {
    const { host, at } = SLOTS[slot];
    if (!at || !spots[host] || spots[host].c === undefined) continue;
    const [x, y] = [scene.x + spots[host].c * SQUARE + at[0], scene.y + spots[host].r * SQUARE + at[1]];
    s.rect(x - 3, y, 7, 1, 5);
    s.rect(x, y - 3, 1, 7, 5);
  }
  if (does?.kind === 'put' && does.spot.c !== undefined) {
    const [w, d] = squaresOf(does.thing, does.spot.quarter).map((n) => n * SQUARE);
    const [x, y] = [scene.x + does.spot.c * SQUARE, scene.y + does.spot.r * SQUARE];
    for (const [i, j, a, b] of [[0, 0, w, 1], [0, d - 1, w, 1], [0, 0, 1, d], [w - 1, 0, 1, d]]) s.rect(x + i, y + j, a, b, 7);
  }
}
