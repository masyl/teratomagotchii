/**
 * The room as it is now, in palette numbers: what stands in it, what lies about, Gotchii, Toma, the light. Everything that is a fact of the game is noted
 * as it is drawn (docs/VIEWS.md part 13.3), so what the view says it shows is what it has drawn.
 */
import { bandOf, is, value } from '../../game/read.js';
import { drawGotchii, HIGH } from './gotchii.js';
import { isDark, lightOf } from './light.js';
import { CLEAR } from './palette.js';
import { ASKS } from './plan.js';
import { drawBulb, drawRoom, HEIGHT, STANDING, WIDTH } from './room.js';
import { createScreen } from './screen.js';
import { drawToma, PROPS, SIGNS } from './sprites.js';

const NUMBERS = ['Hunger', 'Dirt', 'Tangle', 'Fatigue'];

/** The picture of a thing as it is now. */
export function propOf(state, thing) {
  if (thing === 'Sponge' && is(state, 'Sponge is Wet')) return PROPS['Sponge wet'];
  if (thing === 'Spoon' && is(state, 'Spoon is Loaded')) return PROPS['Spoon loaded'];
  if (thing === 'Lamp' && is(state, 'Lamp is On')) return PROPS['Lamp lit'];
  if (thing === 'Radio' && is(state, 'Radio is On')) return PROPS['Radio on'];
  return PROPS[thing] ?? PROPS.Unknown;
}

/** What moves over 0.4 s when something is done: the name of the Action → how. `rub`: the tool goes over him; `dip`: into what it is dipped in. */
const MOVES = {
  Washing: 'rub', Drying: 'rub', Brushing: 'rub', Feeding: 'feed', Stroking: 'stroke', Poking: 'poke', Pressing: 'press', 'Turning In': 'turn', 'Turning Back': 'turn',
  Soaking: 'dip', Loading: 'dip', Taking: 'take', 'Putting Down': 'put', 'Putting The Lamp On': 'click', 'Putting The Lamp Out': 'click', 'Turning The Radio On': 'click', 'Turning The Radio Off': 'click',
};
export const moveOf = (action) => MOVES[action] ?? (/^Putting Down/.test(action) ? 'put' : undefined);

/** Where he sits when he rides on Toma's head: the middle of what he sits on, from Toma's feet. */
export const RIDES = -22;

export function createPicture() {
  const room = createScreen(WIDTH, HEIGHT);
  const screen = createScreen(WIDTH, HEIGHT);
  const actor = createScreen(WIDTH, HEIGHT);
  /** 1 where the colours are the day's; the room's own, and with those who move in it. */
  const roomLight = new Uint8Array(WIDTH * HEIGHT);
  const light = new Uint8Array(WIDTH * HEIGHT);
  let period = null;
  let lights = '';

  /** Draws one who moves: all of him in the light of where he stands, whatever its edge does. */
  function whole(draw, x, y) {
    actor.clear();
    const answer = draw(actor);
    const lit = roomLight[Math.min(HEIGHT - 1, Math.max(0, y - 2)) * WIDTH + Math.min(WIDTH - 1, Math.max(0, x))];
    for (let i = 0; i < actor.data.length; i++) {
      if (actor.data[i] === CLEAR) continue;
      screen.data[i] = actor.data[i];
      light[i] = lit;
    }
    return answer;
  }

  /**
   * toma: { x, y, way, step }; things: lying(state); beat: twice a second one more; move: { how, at: 0..1, tool, thing, was } or null; mark: the thing
   * that he faces, or null; ride: null while Gotchii is on his mark, else { at: 0..1, from: [x, y] }, how far he has got from there to Toma's head; lands: the
   * same, on his way down to his mark; view: the part of the room that is seen, [x, y, wide, high]. → { facts: what is seen of the game, spots: thing → [x, y, wide, high] }
   */
  function draw(state, { toma, things, beat = 0, move = null, mark = null, ride = null, lands = null, view = [0, 0, WIDTH, HEIGHT], isBlinking = false }) {
    const facts = [`Toma is at ${state.here}.`];
    const spots = {};
    if (state.time.period !== period) {
      period = state.time.period;
      drawRoom(room, { period });
    }
    const on = { period, dark: isDark(period), lamp: is(state, 'Lamp is On'), bulb: is(state, 'Bulb is On'), night: is(state, 'Nightstand Lamp is On') };
    if (lights !== JSON.stringify(on)) {
      lights = JSON.stringify(on);
      lightOf(on, roomLight);
    }
    screen.copy(room);
    light.set(roomLight);

    const wave = move ? Math.sin(move.at * Math.PI) : 0;
    // What was taken is gone from its place: it is seen leaving it.
    const target = things.find(({ thing }) => thing === move?.thing) ?? move?.was;
    const goes = move && ['rub', 'feed', 'dip'].includes(move.how) && target;
    const flies = move && ['take', 'put'].includes(move.how);
    const isOff = ride || lands;
    const pieces = things.filter(({ thing }) => !isOff || thing !== 'Gotchii').map((one) => ({ base: one.at[1], draw: () => lies(one) }));
    pieces.push(...STANDING.map((one) => ({ base: one.base, draw: () => one.draw(screen, { nightLamp: on.night, telly: false }) })));
    pieces.push({ base: toma.y, draw: person });
    pieces.sort((a, b) => a.base - b.base).forEach((piece) => piece.draw());
    if (isOff) rides(things.find(({ thing }) => thing === 'Gotchii'));
    drawBulb(screen, on.bulb);
    if (move && target) over();
    if (mark && spots[mark] && !move) {
      const [x, y, wide] = spots[mark];
      screen.draw(SIGNS.mark, Math.round(x + wide / 2 - 3), Math.max(1, y - 7 - (beat % 2)));
    }
    if (state.asked && ASKS[state.asked]) wanted(ASKS[state.asked]);
    if (on.lamp) facts.push('Lamp is On.');
    return { facts, spots, screen, light };

    function lies({ thing, fact, at: [x, y] }) {
      if (thing === 'Gotchii') return him(fact, x, y);
      const sprite = propOf(state, thing);
      const [left, top] = [Math.round(x - sprite.width / 2), y - sprite.height + 1];
      spots[thing] = [left, top, sprite.width, sprite.height];
      facts.push(fact);
      // It is on its way: its place is still empty.
      if (move?.how === 'put' && move.tool === thing) return undefined;
      const nudge = move?.how === 'click' && move.thing === thing ? Math.round(wave) : 0;
      screen.remap(left + 1, y, sprite.width, 1, { 3: 2, 2: 1, 14: 13, 7: 6, 5: 4 });
      screen.draw(sprite, left, top + nudge);
      if (thing === 'Radio' && sprite === PROPS['Radio on']) {
        facts.push('Radio is On.');
        screen.draw(SIGNS.note, left + 2 + (beat % 2) * 2, top - 6 - (beat % 4));
        screen.draw(SIGNS.note, left + 12 - (beat % 2), top - 10 - ((beat + 2) % 4));
      }
      if (thing === 'Bowl' && beat % 4 < 3) {
        screen.put(left + 5 + (beat % 2), top - 2 - (beat % 4), 7);
        screen.put(left + 9 - (beat % 2), top - 3 - (beat % 4), 15);
      }
      return undefined;
    }

    /** On his way with Toma: up on his head, along with him, and down again where they are. */
    function rides(him_) {
      if (!him_) return;
      const seat = [toma.x, toma.y + RIDES + (toma.step % 2)];
      const { from, at } = ride ?? { from: seat, at: 1 };
      const [a, b, part] = lands ? [lands.from, him_.at, lands.at] : [from, seat, at];
      him(him_.fact, Math.round(a[0] + (b[0] - a[0]) * part), Math.round(a[1] + (b[1] - a[1]) * part - Math.sin(part * Math.PI) * 14));
    }

    /** The sign over the place that a story asks him to come to; at the edge of what is seen when that is farther. */
    function wanted([ax, ay]) {
      const { width, height } = SIGNS.asks;
      const [vx, vy, wide, high] = view;
      const x = Math.min(vx + wide - width - 3, Math.max(vx + 3, ax - 5));
      const y = Math.min(vy + high - height - 3, Math.max(vy + 3, ay - height - (beat % 2) * 2));
      screen.draw(SIGNS.asks, x, y);
      for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) if (SIGNS.asks.data[j * width + i] !== CLEAR) light[(y + j) * WIDTH + x + i] = 1;
      facts.push(`Toma is asked to ${state.asked}.`);
    }

    function him(fact, x, y) {
      const bands = Object.fromEntries(NUMBERS.map((what) => [what, bandOf(value(state, 'Gotchii', what) ?? 0)]));
      const insideOut = is(state, 'Gotchii is Inside Out');
      const tucked = is(state, 'Gotchii is Tucked In');
      const squash = Math.round(wave * ({ press: 7, poke: 3, stroke: 1, turn: 8, rub: 1 }[move?.how] ?? 0));
      const look = { left: 1, right: -1, up: 0, down: 0 }[toma.way] || Math.sign(Math.round((toma.x - x) / 24));
      const { left, top } = whole((into) => drawGotchii(into, x, y, { bands, insideOut, tucked, asleep: is(state, 'Gotchii is Asleep'), wet: (value(state, 'Gotchii', 'Wetness') ?? 0) > 0 }, { beat, look, squash, isBlinking, chew: move?.how === 'feed' }), ...(isOff ? [toma.x, toma.y] : [x, y]));
      facts.push(fact, ...NUMBERS.map((what) => `Gotchii has ${what} "${bands[what]}".`));
      if (insideOut) facts.push('Gotchii is Inside Out.');
      if (tucked) facts.push('Gotchii is Tucked In.');
      if (is(state, 'Gotchii is Asleep')) screen.draw(SIGNS.z, left + 19 + (beat % 2), top - 4 - (beat % 4) * 2);
      spots.Gotchii = [left, top - 4, 24, HIGH + 4];
    }

    function person() {
      const isUnder = Boolean(ride);
      const { right, left } = state.hands;
      const inRight = right && !((goes || flies) && move.tool === right);
      const inLeft = left && !((goes || flies) && move.tool === left);
      const act = move && !flies ? Math.round(wave * 2) : 0;
      const [x, y] = [toma.x, toma.y - act];
      const bob = toma.step % 2;
      whole((into) => {
        if (inLeft && toma.way === 'up') atSide(into, left, 1);
        if (inRight && isUnder && toma.way !== 'down') atSide(into, right, -1);
        drawToma(into, x, y, { way: toma.way, step: toma.step, lift: isUnder ? !inRight : Boolean(inRight) || flies });
        if (inLeft && toma.way !== 'up') atSide(into, left, 1);
        if (inRight && isUnder && toma.way === 'down') atSide(into, right, -1);
        // Over his head, unless somebody sits there.
        if (inRight && !isUnder) {
          const sprite = propOf(state, right);
          into.draw(sprite, Math.round(x - sprite.width / 2), y - 25 - sprite.height + bob);
        }
      }, toma.x, toma.y);
      if (right) facts.push(`Right Hand holds ${right}.`);
      if (left) facts.push(`Left Hand holds ${left}.`);

      /** hand: 1 for the left one, -1 for the right. */
      function atSide(into, thing, hand) {
        const sprite = propOf(state, thing);
        const side = { up: -1, down: 1, left: -1, right: 1 }[toma.way] * hand;
        into.draw(sprite, Math.round(x + side * 9 - sprite.width / 2), y - 10 + bob - Math.floor(sprite.height / 2));
      }
    }

    /** What is over everything while something is done. */
    function over() {
      const [x, y, wide, high] = spots[target.thing] ?? [target.at[0], target.at[1], 0, 0];
      const { how, at, tool } = move;
      if (flies && tool) {
        const sprite = propOf(state, tool);
        const from = how === 'take' ? target.at : [toma.x, toma.y - 26];
        const to = how === 'take' ? [toma.x, toma.y - 26] : target.at;
        const put = [0, 1].map((i) => from[i] + (to[i] - from[i]) * at);
        whole((into) => into.draw(sprite, Math.round(put[0] - sprite.width / 2), Math.round(put[1] - sprite.height + 1 - wave * 8)), toma.x, toma.y);
      }
      if (goes && tool) {
        const sprite = propOf(state, tool);
        const swing = how === 'rub' ? Math.sin(at * Math.PI * 4) * 8 : 0;
        const drop = how === 'dip' ? Math.round(wave * 5) - 6 : how === 'feed' ? 9 - Math.round(at * 3) : 4 + Math.round(Math.cos(at * Math.PI * 4) * 3);
        whole((into) => into.draw(sprite, Math.round(x + wide / 2 - sprite.width / 2 + swing + (how === 'feed' ? 7 : 0)), Math.round(y + drop)), toma.x, toma.y);
        if (tool === 'Sponge' || how === 'dip') for (let i = 0; i < 6; i++) screen.draw(i % 2 ? SIGNS.bubble : SIGNS.drop, Math.round(x + ((i * 11 + at * 9) % (wide + 6)) - 4), Math.round(y + high - 4 - ((i * 7 + at * 22) % (high + 6))));
      }
      if (['stroke', 'poke', 'press', 'click'].includes(how)) {
        const slide = how === 'stroke' ? Math.round(Math.sin(at * Math.PI * 2) * 7) : 0;
        whole((into) => into.draw(SIGNS.hand, Math.round(x + wide / 2 - 4 + slide), Math.round(y - 7 + wave * (how === 'press' ? 9 : 6))), toma.x, toma.y);
      }
      if (how === 'turn') for (let i = 0; i < 8; i++) screen.rect(Math.round(x + wide / 2 + Math.cos((i * Math.PI) / 4) * (8 + at * 14)), Math.round(y + high / 2 + Math.sin((i * Math.PI) / 4) * (6 + at * 10)), 2, 2, i % 2 ? 7 : 3);
    }
  }
  return { draw };
}
