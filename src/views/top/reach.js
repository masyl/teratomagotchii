/**
 * What a hand reaches, and what it does there (docs/VIEWS.md parts 11.4 and 11.5): what is under an aim, what a press asks of the game, where the hand and
 * the tool in it are for that, the next thing an arrow goes to. Pure: no page, nothing is asked here.
 *
 * All points are pixels of the scene of a place (grid.js, layoutOf().scene).
 * ctx: { state, scene, spots, wall }: the State, the scene, where everything lies (grid.js), what is on the wall (desk.js, deskWall, or of another place).
 */
import { can, is } from '../../game/read.js';
import { covers, freeAt, isBeside, keepsCompany, kindOf, NEAR, sideOf, SLOTS, slotAt, SQUARE, squaresOf, WALL } from './grid.js';
import { handAt, POSES } from './hands.js';

const clamp = (value, least, most) => Math.min(most, Math.max(least, value));
const other = (side) => (side === 'left' ? 'right' : 'left');
/** On the pillow he sits higher than on the duvet, px. */
const RAISED = 14;
/** In a hand he is held up over where he sat, px. */
export const LIFTED = 26;
const isIn = ([x, y, w, h], [px, py], more = 0) => px >= x - more && px < x + w + more && py >= y - more && py < y + h + more;

// ─── What there is ───

/** A thing in a slot is found here, from the upper left of its host. */
const IN_SLOT = { 'basin.water': [16, 10, 48, 28], 'basin.rim': [40, 38, 46, 32], 'basin.edge': [0, 34, 40, 44], 'bowl.mush': [22, 18, 42, 32], 'gotchii.top': [6, -8, 52, 28], 'gotchii.cover': [0, -8, 64, 28],
  'gotchii.hat': [12, -18, 40, 24], 'gotchii.eyes': [8, -14, 48, 26], 'gotchii.sock': [0, 40, 64, 24], 'gotchii.bag': [0, 36, 64, 28] };
/** Where a thing is in the scene: [x, y] the upper left of its squares, or of its host's. */
export function cornerOf({ scene, spots, state }, thing) {
  const spot = spots[thing];
  if (!spot) return null;
  if (spot.c !== undefined) return [scene.x + spot.c * SQUARE, scene.y + spot.r * SQUARE - (spot.slot === 'pillow.seat' ? RAISED : 0) - (thing === 'Gotchii' && state && is(state, 'Gotchii is Held') ? LIFTED : 0)];
  if (spot.slot) return cornerOf({ scene, spots, state }, SLOTS[spot.slot].host);
  // Along the wall, its near edge where the squares begin.
  return [Math.round(scene.x + spot.band - squaresOf(thing)[0] * 8), scene.y - 2 - squaresOf(thing)[1] * SQUARE];
}
export function boxOf(ctx, thing) {
  const [x, y] = cornerOf(ctx, thing);
  const { slot, c, quarter } = ctx.spots[thing];
  if (slot && c === undefined) return (([dx, dy, w, h]) => [x + dx, y + dy, w, h])(IN_SLOT[slot]);
  const [w, h] = squaresOf(thing, quarter).map((n) => n * SQUARE);
  // On the pillow he ends where its near edge begins.
  return kindOf(thing) === 'Gotchii' ? [x, y - 8, w, h + (slot ? 0 : 8)] : [x, y, w, h];
}

/** The crank of the music box: from the upper left of its squares, lying as it is drawn, and turned a quarter. */
const CRANK = { box: [35, -4, 24, 32], at: [42, 13] };
const crankOf = (ctx, thing, isTurned) => (([x, y]) => (isTurned ? { box: [x + CRANK.box[1], y + CRANK.box[0], CRANK.box[3], CRANK.box[2]], at: [x + CRANK.at[1], y + CRANK.at[0]] } : { box: [x + CRANK.box[0], y + CRANK.box[1], CRANK.box[2], CRANK.box[3]], at: [x + CRANK.at[0], y + CRANK.at[1]] }))(cornerOf(ctx, thing));
/** What a finger on the crank does: it winds, or stops the tune, or lets it go on. */
export const crankSays = (state) => `Toma ${is(state, 'Musicbox is Wound') || is(state, 'Musicbox is On') ? 'pokes' : 'winds'} Musicbox.`;
/** What only a finger is for: a part of a thing, or what hangs on the wall. */
const isFine = (target) => Boolean(target && (target.kind === 'wall' || target.end || target.id === 'crank'));

/** Where an end of the blanket lies, px from the left of his squares; and which ends of it are still out, while it is around him. */
const ENDS = { Left: -18, Right: 54 };
export const endsOf = ({ state, spots }) => (spots.Gotchii && covers(state) === 'Blanket' && !is(state, 'Gotchii is Inside Out') ? Object.keys(ENDS).filter((end) => !is(state, `${end} End is Tucked`)) : []);

/**
 * Everything a finger can be put on, what lies over another last: { id, thing: in the game or null, end: 'Left' or 'Right' of the blanket, kind: 'thing' or 'wall', boxes, point: where an arrow takes the hand }.
 */
export function targetsOf(ctx) {
  const lies = Object.keys(ctx.spots).map((thing) => {
    const box = boxOf(ctx, thing);
    const { slot, c } = ctx.spots[thing];
    return { id: thing, thing, kind: 'thing', boxes: [box], isOver: slot === 'pillow.seat' ? 1 : slot && c === undefined ? 2 : 0, point: [box[0] + box[2] / 2, box[1] + box[3] / 2] };
  });
  // The ends of the blanket that lie loose beside him.
  const ends = endsOf(ctx).map((end) => ({ id: `end-${end.toLowerCase()}`, thing: null, end, kind: 'thing', boxes: [(([x, y]) => [x + ENDS[end], y + 40, 28, 32])(cornerOf(ctx, 'Gotchii'))], isOver: 2 }));
  lies.push(...ends.map((one) => ({ ...one, point: [one.boxes[0][0] + 14, one.boxes[0][1] + 16] })));
  const box = Object.keys(ctx.spots).find((thing) => kindOf(thing) === 'Musicbox');
  if (box) lies.push((({ box: at, at: point }) => ({ id: 'crank', thing: null, kind: 'thing', boxes: [at], isOver: 2, point }))(crankOf(ctx, box, ctx.spots[box].quarter % 2)));
  lies.sort((a, b) => a.isOver - b.isOver || a.boxes[0][1] + a.boxes[0][3] - b.boxes[0][1] - b.boxes[0][3]);
  const wall = ctx.wall.map(({ id, thing, boxes }) => ({ id, thing, kind: 'wall', boxes, point: [boxes[0][0] + boxes[0][2] / 2, boxes[0][1] + boxes[0][3] / 2] }));
  const all = [...wall, ...lies];
  // Where something hangs over the middle of a thing, the hand goes to a part of it that is free.
  for (const target of all) if (targetAt(all, target.point) !== target) {
    const [x, y, w, h] = target.boxes[0];
    let best = null;
    for (let j = 4; j < h; j += 6) for (let i = 4; i < w; i += 6) {
      const far = Math.hypot(x + i - target.point[0], y + j - target.point[1]);
      if ((!best || far < best.far) && targetAt(all, [x + i, y + j]) === target) best = { far, point: [x + i, y + j] };
    }
    if (best) target.point = best.point;
  }
  return all;
}
/** What is under a point: exactly, or just beside it. */
export function targetAt(targets, point) {
  for (const more of [0, 3]) {
    const found = targets.findLast(({ boxes }) => boxes.some((box) => isIn(box, point, more)));
    if (found) return found;
  }
  return null;
}
/** Where the hand goes for a thing when no pointer says where: on Gotchii at his chin, with a tool at his side. */
export function pointOn(ctx, target, held) {
  if (target.thing !== 'Gotchii') return kindOf(target.thing ?? '') === 'Basin' ? ((at) => [at[0] + SLOTS['basin.water'].at[0], at[1] + SLOTS['basin.water'].at[1]])(cornerOf(ctx, target.thing)) : target.point;
  const [x, y] = cornerOf(ctx, 'Gotchii');
  return held ? [x + 32, y + 36] : [x + 32, y + 56];
}

const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
/** The next thing that way, from a point or from what the hand is on → a target, or null. What lies straight that way comes before what is nearer but aside. */
export function nextTarget(targets, from, way, current = null) {
  const [dx, dy] = WAYS[way];
  let best = null;
  for (const target of targets) {
    if (target.id === current) continue;
    const [vx, vy] = [target.point[0] - from[0], target.point[1] - from[1]];
    const [on, aside] = [vx * dx + vy * dy, Math.abs(vx * dy) + Math.abs(vy * dx)];
    if (on < 3) continue;
    const far = on + aside * 2 + (aside > on * 1.6 ? 400 : 0);
    if (!best || far < best.far) best = { far, target };
  }
  return best?.target ?? null;
}

// ─── What a press does ───

/** What a tool does to Gotchii: the sentence, and whether it takes rubbing. */
export const TOOLS = {
  Sponge: { sentence: 'Toma washes Gotchii.', isRubbed: true },
  Towel: { sentence: 'Toma dries Gotchii.', isRubbed: true },
  Brush: { sentence: 'Toma brushes Gotchii.', isRubbed: true },
  Spoon: { sentence: 'Toma feeds Gotchii.', isRubbed: false },
  Comb: { sentence: 'Toma combs Gotchii.', isRubbed: true },
  Markers: { sentence: 'Toma draws on Gotchii.', isRubbed: true },
  Mister: { sentence: 'Toma mists Gotchii.' },
  Handfan: { sentence: 'Toma fans Gotchii.' },
  Magnifier: { sentence: 'Toma studies Gotchii.' },
  Ball: { sentence: 'Toma rolls Ball.' },
  Camera: { sentence: 'Toma pokes Camera.' },
  Scissors: { sentence: 'Toma trims Gotchii.', other: { fact: 'Hat is on Gotchii', sentence: 'Toma cuts Hat.' } },
};
/** What a held thing does by itself, at the button: the sentence for it, and its short label. */
export const WORKS = {
  Flashlight: ['Toma pokes Flashlight.', 'do.switch.short'],
  Handfan: ['Toma pokes Handfan.', 'do.switch.short'],
  Comb: ['Toma changes Comb.', 'do.change.short'],
  Markers: ['Toma opens Markers.', 'do.change.short'],
  Globe: ['Toma shakes Globe.', 'do.shake.short'],
  Paper: ['Toma changes Paper.', 'do.fresh.short'],
  Camera: ['Toma pokes Camera.', 'do.photo.short'],
};
/** The same for a photo: shaken while it is grey, then it can be torn. */
export const workOf = (state, held) => (kindOf(held) !== 'Photo' ? WORKS[kindOf(held)] : is(state, `${held} is Developed`) ? null : [`Toma shakes ${held}.`, 'do.shake.short']);
/** What a tool is dipped into, while that is of use. */
const DIPS = {
  Sponge: { host: 'Basin', sentence: 'Toma dips Sponge in Basin.', isOfUse: (state) => !is(state, 'Sponge is Wet') },
  Spoon: { host: 'Bowl', sentence: 'Toma dips Spoon in Bowl.', isOfUse: (state) => !is(state, 'Spoon is Loaded') },
  Markers: { host: 'Paper', sentence: 'Toma draws on Paper.', isOfUse: () => true },
};
/** What has a switch. */
const SWITCHES = ['Lamp', 'Radio', 'Nightstand Lamp', 'Television'];

/** Where a thing lands that is let go: its slot, else the free squares nearest to where its middle is, else null: there is no room. */
export function landing({ state, scene, spots }, thing, aim, middle) {
  const here = ([x, y]) => [x - scene.x, y - scene.y];
  const slot = slotAt(state, scene.form, spots, thing, here(aim));
  return slot ? slot.spot : freeAt(scene.form, spots, thing, here(middle));
}
const putOf = (ctx, side, aim) => {
  const thing = ctx.state.hands[side];
  // What came out of the pocket lies nowhere: it goes back in there.
  if (thing === 'Gotchii') return { kind: 'use', side, target: null, thing, sentence: `Toma puts Gotchii on ${ctx.state.here}.` };
  if (is(ctx.state, `${thing} is a Tool`)) return { kind: 'use', side, target: null, thing, sentence: `Toma stows ${thing}.` };
  const [w, h] = squaresOf(thing).map((n) => n * SQUARE);
  const [x, y] = toolAt(thing, side, aim);
  const spot = landing(ctx, thing, aim, [x + w / 2, y + h / 2]);
  return spot ? { kind: 'put', side, thing, spot, sentence: `Toma puts ${thing} on ${ctx.state.here}.` } : { kind: 'full', side, thing };
};

/** What keeps him company goes to his side, the one that is nearer. */
const giveTo = ({ scene, spots }, side, thing, target, aim) => ({ kind: 'give', side, target, thing, spot: sideOf(scene.form, spots, thing, aim[0] - scene.x), sentence: `Toma puts ${thing} at Gotchii.` });

/**
 * What a press of a hand at a point does → { kind, side, target, sentence?, … }:
 *   take · switch · look: said at once; dip: the tool goes in; rub: as long as it is rubbed; feed; touch: the bare hand on Gotchii, by how it moves;
 *   cover: the blanket around him, or what he wears, { slot }; tuck: an end of it; give: { thing, spot }: beside him; seat: onto the pillow, or off it; crank: of the music box; treat: a candy out of the jar for him; page: the calendar comes off the wall; put: { thing, spot }; full: there is no room to put it; own: a line of the view (`target.id`); story: the leaf; none
 */
export function doing(ctx, targets, side, aim) {
  const { state } = ctx;
  const target = targetAt(targets, aim);
  const held = state.hands[side];
  const thing = target?.thing ?? null;
  if (held) {
    const kind = kindOf(held);
    const tool = TOOLS[kind];
    const dip = DIPS[kind];
    if (kind === 'Mister' && thing === 'Geranium') return { kind: 'use', side, target, sentence: 'Toma mists Geranium.' };
    if (kind === 'Mister' && thing === 'Pane') return { kind: 'use', side, target, sentence: 'Toma mists Pane.' };
    if (thing === 'Gotchii' && tool) return { kind: tool.isRubbed ? 'rub' : tool.isRubbed === false ? 'feed' : 'use', side, target, sentence: tool.other && is(state, tool.other.fact) ? tool.other.sentence : tool.sentence };
    if (kind === 'Blanket' && thing === 'Gotchii') return { kind: 'cover', side, target, slot: 'gotchii.cover', sentence: 'Toma puts Blanket on Gotchii.' };
    // The hat: over his face it goes down to there, higher up it sits on his head.
    if (kind === 'Hat' && thing === 'Gotchii') return (([, y]) => (aim[1] > y + 26 ? { kind: 'cover', side, target, slot: 'gotchii.eyes', sentence: 'Toma pulls Hat on Gotchii.' } : { kind: 'cover', side, target, slot: 'gotchii.hat', sentence: 'Toma puts Hat on Gotchii.' }))(cornerOf(ctx, 'Gotchii'));
    if (kind === 'Sock' && thing === 'Gotchii') return { kind: 'cover', side, target, slot: is(state, 'Gotchii is Inside Out') ? 'gotchii.bag' : 'gotchii.sock', sentence: 'Toma puts Sock on Gotchii.' };
    if (dip && thing === dip.host && dip.isOfUse(state) && can(state, dip.sentence)) return { kind: 'dip', side, target, sentence: dip.sentence };
    if (keepsCompany(state, held) && (thing === 'Gotchii' || (ctx.spots.Gotchii && isBeside(ctx.scene.form, ctx.spots, held, [aim[0] - ctx.scene.x, aim[1] - ctx.scene.y])))) return giveTo(ctx, side, held, target, aim);
    // What only a finger is for, the other hand does, when it is free.
    if (!isFine(target) || state.hands[other(side)]) return { ...putOf(ctx, side, aim), target };
    side = other(side);
  }
  if (!target) return { kind: 'none', side, target };
  if (target.id === 'story') return { kind: 'story', side, target };
  if (target.end) return { kind: 'tuck', side, target, sentence: `Toma tucks Blanket at ${target.end}.` };
  if (target.id === 'crank') return { kind: 'crank', side, target, sentence: crankSays(state) };
  if (thing === 'Pillow' && is(state, 'Pillow is Standing')) return { kind: 'use', side, target, sentence: 'Toma lays Pillow.' };
  if (kindOf(thing ?? '') === 'Pillow' && ctx.spots.Gotchii) return { kind: 'seat', side, target, sentence: is(state, 'Gotchii is on Pillow') ? 'Toma lifts Gotchii.' : 'Toma puts Gotchii on Pillow.' };
  // What the text knows nothing of has only a line of the view's.
  if (!thing || !state.texts[thing]) return { kind: 'own', side, target };
  if (thing === 'Gotchii') return { kind: 'touch', side, target };
  if (thing === 'Calendar') return { kind: 'page', side, target };
  if (thing === 'Jar' && ctx.spots.Gotchii && is(state, 'Jar has Candies at least 1')) return { kind: 'treat', side, target, sentence: 'Toma feeds Gotchii at Jar.' };
  // A finger in the fog.
  if (thing === 'Pane' && is(state, 'Pane is Fogged')) return { kind: 'switch', side, target, sentence: 'Toma draws on Pane.' };
  if (SWITCHES.includes(thing)) return { kind: 'switch', side, target, sentence: `Toma pokes ${thing}.` };
  if (target.kind === 'thing' && is(state, `${thing} is a Prop`)) return { kind: 'take', side, target, sentence: `Toma takes ${thing}.` };
  return { kind: 'look', side, target, sentence: `Toma looks at ${thing}.` };
}
/** Puts down what a hand holds, whatever else could be done there. */
export const puttingDown = (ctx, side, aim) => (ctx.state.hands[side] ? putOf(ctx, side, aim) : null);

/** The hand that works: the one of the mode; with both, the one that has what it takes, the right one first. aim: where they are, target: what is there. */
export function workingHand(state, mode, target) {
  if (mode !== 'both') return mode;
  const full = ['right', 'left'].filter((side) => state.hands[side]);
  // Each end of the blanket has its hand.
  const own = target?.end?.toLowerCase();
  if (own && !state.hands[own]) return own;
  if (!full.length) return 'right';
  const isTool = (side) => TOOLS[kindOf(state.hands[side])];
  if (target?.thing === 'Gotchii') return full.find(isTool) ?? full[0];
  if (target && (isFine(target) || is(state, `${target.thing} is a Prop`))) return ['right', 'left'].find((side) => !state.hands[side]) ?? 'right';
  return full.find((side) => DIPS[kindOf(state.hands[side])]?.host === target?.thing) ?? full[0];
}

// ─── Where the hand is for it ───

/**
 * How a thing is held in the right hand: grip: the fingertips, from the upper left of its picture; work: the part of it that works, and is where the aim is.
 * In the left hand it is the mirror image.
 */
export const HOLD = {
  Sponge: { grip: [33, 12], work: [18, 15], pose: 'grip' },
  Towel: { grip: [31, 24], work: [20, 16], pose: 'grip' },
  Brush: { grip: [64, 15], work: [22, 15], pose: 'pinch' },
  Spoon: { grip: [60, 15], work: [13, 15], pose: 'pinch' },
  Blanket: { grip: [33, 12], work: [18, 15], pose: 'grip' },
  Hat: { grip: [40, 34], work: [24, 30], pose: 'grip' },
  Sock: { grip: [34, 14], work: [18, 16], pose: 'grip' },
  Basin: { grip: [74, 62], work: [40, 30], pose: 'grip' },
  Bowl: { grip: [56, 48], work: [32, 26], pose: 'grip' },
  Jar: { grip: [26, 26], work: [16, 12], pose: 'grip' },
  Pillow: { grip: [46, 44], work: [32, 28], pose: 'grip' },
  Bottle: { grip: [40, 15], work: [18, 15], pose: 'grip' },
  Rabbit: { grip: [20, 20], work: [16, 14], pose: 'grip' },
  Mister: { grip: [22, 14], work: [4, -8], pose: 'grip' },
  Handfan: { grip: [18, 20], work: [16, 2], pose: 'grip' },
  Magnifier: { grip: [48, 17], work: [15, 15], pose: 'pinch' },
  Globe: { grip: [24, 24], work: [16, 6], pose: 'grip' },
  Comb: { grip: [42, 10], work: [14, 20], pose: 'pinch' },
  Scissors: { grip: [38, 16], work: [6, 14], pose: 'pinch' },
  Photo: { grip: [28, 22], work: [16, 14], pose: 'pinch' },
  Camera: { grip: [38, 18], work: [24, 14], pose: 'grip' },
  Ball: { grip: [22, 20], work: [16, 14], pose: 'grip' },
  Markers: { grip: [36, 16], work: [2, 12], pose: 'pinch' },
  Paper: { grip: [38, 34], work: [22, 20], pose: 'pinch' },
  Controller: { grip: [38, 18], work: [24, 14], pose: 'grip' },
  Controllertwo: { grip: [38, 18], work: [24, 14], pose: 'grip' },
  // Its crank is on the side of the other hand.
  Musicbox: { grip: [37, 20], work: [26, 14], pose: 'grip' },
  Flashlight: { grip: [18, 24], work: [16, 8], pose: 'grip' },
  Razor: { grip: [16, 23], work: [16, 5], pose: 'grip' },
  Cream: { grip: [16, 23], work: [16, 3], pose: 'grip' },
  Remover: { grip: [16, 23], work: [16, 3], pose: 'grip' },
};
/** Whether the picture of a held thing is turned over: in the left hand, and the music box in the right one. */
export const isFlipped = (thing, side) => (side === 'left') !== (kindOf(thing) === 'Musicbox');
const PARCEL = { grip: [22, 18], work: [16, 16], pose: 'grip' };
const holdOf = (thing) => HOLD[kindOf(thing)] ?? PARCEL;
const wideOf = (thing) => squaresOf(thing)[0] * SQUARE;
const mirrored = (thing, side, [x, y]) => [side === 'left' ? wideOf(thing) - x : x, y];
/** Where the picture of a held thing is, its upper left, when its working part is at a point; and the other way round. */
export const toolAt = (thing, side, [x, y]) => (([dx, dy]) => [x - dx, y - dy])(mirrored(thing, side, holdOf(thing).work));
export const aimFor = (thing, side, [x, y]) => (([dx, dy]) => [x + dx, y + dy])(mirrored(thing, side, holdOf(thing).work));
const gripOf = (thing, side, [x, y]) => (([dx, dy]) => [x + dx, y + dy])(mirrored(thing, side, holdOf(thing).grip));

/** At his side: where the picture of a tool is, from the upper left of his squares, for the right hand; how far it goes to and fro. Never over his face. */
const BESIDE = {
  Sponge: { at: [57, 14], x: [-2, 8], y: [-9, 13] },
  Towel: { at: [55, 6], x: [-1, 8], y: [-8, 12] },
  Brush: { at: [42, -17], x: [-16, 10], y: [-4, 6] },
  Spoon: { at: [55, 40], x: [-1, 8], y: [-6, 6] },
};
/** The same for what is no tool. */
const ELSE_BESIDE = { at: [57, 14], x: [-1, 8], y: [-8, 12] };
/** His face from the upper left of his squares (him.js), and the bare hand's distance to it: how far to the side of it the aim stays, how far under it. */
const FACE = { left: 12, right: 52, bottom: 51 };
const APART = { side: { point: 6, press: 21, else: 19 }, under: { point: 10, else: 9 } };

function besideFace([hx, hy], [x, y], side, pose) {
  const flip = (px) => (side === 'left' ? 2 * hx + 64 - px : px);
  const px = flip(x);
  const at = [hx + FACE.right + (APART.side[pose] ?? APART.side.else), hy + FACE.bottom + (APART.under[pose] ?? APART.under.else)];
  if (px >= at[0] || y >= at[1]) return [x, y];
  return at[0] - px <= at[1] - y ? [flip(at[0]), y] : [x, at[1]];
}

/** Where the hand that does nothing lies: low over the near edge, at its own side; it draws back when the other one comes. What it holds is seen before it. */
export function restOf({ scene, state }, side, busy = null) {
  const x = side === 'left' ? 26 : scene.width - 26;
  const held = state.hands[side];
  const isNear = busy && Math.hypot(busy[0] - x, busy[1] - scene.height + 30) < 72;
  const y = scene.height + (isNear ? 34 : 4);
  if (!held) return { at: [x, y], pose: 'rest', tool: null };
  // Toward the middle by as much of it as would be outside the picture.
  const { pose } = holdOf(held);
  const by = pose === 'pinch' ? 'pinch' : 'tips';
  const wide = wideOf(held);
  const left = gripOf(held, side, [0, 0])[0];
  const tool = [clamp(x - left, 6, scene.width - wide - 6), scene.height - 44 + (isNear ? 34 : 0)];
  return { at: handAt(POSES[pose], side, gripOf(held, side, tool), by), pose, tool };
}

/**
 * Where a hand is while it aims at a point → { at: the middle of its back, pose, tool: [x, y] of the picture of what it holds, or null }.
 * on: { target, kind } as doing() gives it; gesture: { kind: 'poke' | 'press' | 'stroke' | 'rub' | 'feed' | 'use' | 'dip' | 'wring' | 'cup' | 'hem' | 'tuck' | 'wind' | 'crank' | 'carry' | 'treat', by: [x, y], part: 0..1 } or null.
 */
export function handFor(ctx, side, aim, on, gesture = null) {
  const { state, spots } = ctx;
  const held = state.hands[side];
  const his = spots.Gotchii ? cornerOf(ctx, 'Gotchii') : null;
  const isOnHim = on?.target?.thing === 'Gotchii' && his;
  const sign = side === 'left' ? -1 : 1;
  const by = gesture?.by ?? [0, 0];
  const made = (pose, tips, how) => ({ at: handAt(POSES[pose], side, tips, how), pose, tool: null });
  if (['wind', 'crank'].includes(gesture?.kind)) {
    // The knob goes round; a finger only holds it.
    const at = crankPoint(ctx, side, aim);
    const turn = gesture.kind === 'wind' ? gesture.part * Math.PI * 4 : 0;
    if (at) return made(gesture.kind === 'wind' ? 'turnKnob' : 'point', [at[0] + Math.sin(turn) * 5, at[1] - Math.cos(turn) * 5], gesture.kind === 'wind' ? 'pinch' : 'point');
  }
  if (his && gesture?.kind === 'treat') return made('pinch', treatAt(ctx, side, gesture.part), 'pinch');
  if (his && gesture?.kind === 'carry') return made('cup', [his[0] + 32 + sign * 38, his[1] + 44 - Math.sin(gesture.part * Math.PI) * 6]);
  if (his && held === 'Gotchii') return made('cup', [his[0] + 32 + sign * 38, his[1] + 48]);
  if (held) {
    const kind = kindOf(held);
    const { pose } = holdOf(held);
    const beside = BESIDE[kind] ?? ELSE_BESIDE;
    let tool = toolAt(held, side, aim);
    if (isOnHim && gesture?.kind === 'feed') tool = toolAt(held, side, [his[0] + 33, his[1] + 46]);
    else if (isOnHim) {
      // It goes with the aim, as far as it may.
      const [bx, by_] = [beside.at[0], beside.at[1]];
      const rest = [side === 'left' ? his[0] + 64 - bx - wideOf(held) : his[0] + bx, his[1] + by_];
      const [dx, dy] = gesture ? by : [(aim[0] - his[0] - 32) * 0.12, (aim[1] - his[1] - 32) * 0.3];
      tool = [rest[0] + sign * clamp(sign * dx, ...beside.x), rest[1] + clamp(dy, ...beside.y)];
    } else if (gesture?.kind === 'dip') tool = [tool[0], tool[1] + Math.sin(gesture.part * Math.PI) * 7];
    tool = tool.map(Math.round);
    const poseNow = gesture?.kind === 'dip' ? 'dip' : gesture?.kind === 'wring' ? 'wring' : pose;
    const tips = gripOf(held, side, tool);
    return { at: handAt(POSES[poseNow], side, tips, pose === 'pinch' ? 'pinch' : 'tips'), pose: poseNow, tool };
  }
  if (his && gesture?.kind === 'tuck') {
    // From where the end lies to under his chin: it is drawn across him and pushed in.
    const [x, y] = [his[0] + ENDS[gesture.end] + 14, his[1] + 58];
    const part = Math.sin((Math.min(1, gesture.part * 1.25) * Math.PI) / 2);
    return made('tuck', [x + (his[0] + 32 - x) * part * 0.72, y + 4 * Math.sin(part * Math.PI)], 'tips');
  }
  if (his && gesture?.kind === 'hem') return made('tuck', [his[0] + (side === 'left' ? 0 : 64), his[1] + 60]);
  if (on?.target?.end) return made('tuck', [on.target.point[0], on.target.point[1] + 4]);
  if (isOnHim && gesture?.kind === 'cup') return made('cup', [his[0] + 32 + sign * 40, his[1] + 40], 'tips');
  if (isOnHim) {
    const pose = { poke: 'point', press: 'press', stroke: 'stroke' }[gesture?.kind] ?? 'reach';
    const how = pose === 'point' ? 'point' : 'tips';
    const at = besideFace(his, [aim[0] + by[0], aim[1] + by[1]], side, pose);
    // A poke goes in, by a little.
    const deep = gesture?.kind === 'poke' ? Math.sin(gesture.part * Math.PI) * 5 : 0;
    return made(pose, [at[0], at[1] - deep], how);
  }
  if (!on?.target) return made('open', aim);
  if (on.kind === 'crank') return made('turnKnob', aim, 'pinch');
  if (on.target.kind === 'wall' || on.kind === 'look') return made(['switch'].includes(on.kind) && !['Nightstand Lamp', 'Pane'].includes(on.target.thing) ? 'turnKnob' : 'point', aim, 'point');
  // On a thing the tips stop at its near third, so that it is seen.
  const [bx, by_, bw, bh] = on.target.boxes[0];
  return made('reach', [clamp(aim[0], bx + 6, bx + bw - 6), clamp(aim[1], by_ + bh * 0.66, by_ + bh)]);
}

/** From his middle and his corner to just under his mouth; how far the way there goes round him, px. */
const MOUTH = [4, 66];
const ROUND = 62;
/** Where the fingertips are that bring a candy from the jar to his mouth and go back for the next, part: 0..1; round him on the hand's side, never over his face. */
export function treatAt(ctx, side, part) {
  const [x, y] = cornerOf(ctx, 'Gotchii');
  const out = side === 'left' ? -1 : 1;
  const to = [x + 32 + out * MOUTH[0], y + MOUTH[1]];
  const jar = ctx.spots.Jar ? cornerOf(ctx, 'Jar') : null;
  const from = jar ? [jar[0] + 16, jar[1] - 4] : to;
  const share = Math.max(0, Math.min(1, (part - 0.15) / 0.35, (1 - part) / 0.3));
  const eased = (t) => t * t * (3 - 2 * t);
  // Down beside him first, then in from below.
  const [across, down] = [eased(share), eased(Math.min(1, share * 1.6))];
  return [from[0] + (to[0] - from[0]) * across + out * Math.sin(across * Math.PI) * ROUND, from[1] + (to[1] - from[1]) * down];
}
/** Where the crank is that a hand turns: of the box that lies there, or of the one in the other hand. */
function crankPoint(ctx, side, aim) {
  const box = Object.keys(ctx.spots).find((thing) => kindOf(thing) === 'Musicbox');
  if (box) return crankOf(ctx, box, ctx.spots[box].quarter % 2).at;
  const held = ctx.state.hands[other(side)];
  if (kindOf(held ?? '') !== 'Musicbox') return null;
  const { tool } = handFor(ctx, other(side), aim, { target: null });
  return [tool[0] + (isFlipped(held, other(side)) ? wideOf(held) - CRANK.at[0] : CRANK.at[0]), tool[1] + CRANK.at[1]];
}

/** Where the outline of the held thing shows: only for a slot that takes it, or for a use. → { thing, slot, at: [x, y] of its picture } or null */
export function hintOf(ctx, does, tool) {
  if ((does.kind === 'put' || does.kind === 'give') && does.spot?.slot) {
    const { slot, c, r, quarter } = does.spot;
    if (c !== undefined) return { thing: does.thing, quarter, at: [ctx.scene.x + c * SQUARE, ctx.scene.y + r * SQUARE] };
    return { thing: does.thing, slot, at: cornerOf(ctx, SLOTS[slot].host) };
  }
  if (does.kind === 'cover') return { thing: ctx.state.hands[does.side], slot: does.slot, at: cornerOf(ctx, 'Gotchii') };
  if (!['dip', 'rub', 'feed', 'use'].includes(does.kind) || !can(ctx.state, does.sentence)) return null;
  return { thing: ctx.state.hands[does.side], isHeld: true, at: tool };
}
export { NEAR, other, WALL };
