/**
 * A tattoo is put on him (docs/TATTOOS.md parts 4 and 6): the paper lies on him under the pointer and is laid down, rubbed wet with the sponge, and pulled off by a
 * corner. One thing to do at a time, each with a picture that moves. It has the pointer and most keys meanwhile; the game hears of it when the paper is off.
 */
import { SIZE, SPOTS } from '../../../game/tattoos.js';
import { placeOf } from '../../../body/globe.js';
import { TATTOOS } from '../../../tattoos/strings.js';
import { createSynth } from '../../shared/synth.js';
import { HINTS, SIGNS } from './hints.js';
import { frameOf, heightsOf, onto, turnFor, under } from './frame.js';

/** How near the camera comes, of its whole way; then so near that the paper is this wide in the picture: of its width, of its height, whichever is less. */
const NEAR = 0.52;
const FILLS = [0.37, 0.3];
/** Degrees of one press of a turning button; and of the buttons that turn him. */
const TURN = 15;
const ROUND = 40;
/** How wide the sponge wets, cm; how much with each cm that it is rubbed, and with each second that it lies there. */
const WIDE = 1.15;
const RUBBED = 0.55;
const HELD = 1.3;
/** So much of the paper wet, and the rest drinks it. */
const SOAKED = 0.9;
/** From so much of it wet it can be pulled off: what is dry then stays on the paper. From here to there it lets go of the print, of 1. */
const EARLY = 0.35;
const LETS_GO = [0.2, 0.5];
/** Pulled faster than this, cm a second, the print tears. With `fast=1` every move takes a tenth of a second. */
const FAST = 26;
/** Off when so much of the way across is peeled. */
const OFF = 0.86;
/** s until it shows by itself how it is done; how long the paper flies. */
const SHOWS = 1.1;
const FLIES = 0.45;
const ACROSS = 2 * Math.SQRT2;

const make = (tag, given = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(given)) node.setAttribute(name, value);
  node.append(...children);
  return node;
};

/** box: takes what lies over the picture; picture: its element; scene(): scene.js, or null; toggled(element | null); put(tattoo) → a promise: the game has it; more(): the folder again. */
export function createLaying({ page, picture, scene, toggled, put, more }) {
  const say = page.t(TATTOOS);
  const synth = createSynth(page);
  let on = null;
  let parts = null;
  let frame = 0;
  let count = 0;

  // ─── What lies over the picture ───
  function build() {
    const button = (ui, sign, press, more_ = {}) => {
      const node = make('button', { type: 'button', 'data-ui': ui, ...more_ });
      node.innerHTML = SIGNS[sign];
      node.addEventListener('click', (event) => {
        // The keys are for the step, not for the button that was pressed last.
        if (event.detail) node.blur();
        press();
      });
      return node;
    };
    const sheet = make('div', { class: 'sheet-over' });
    const hint = make('div', { class: 'hint', 'aria-hidden': 'true' });
    const words = make('p', { 'data-ui': 'laying-words', role: 'status' });
    const dots = make('div', { class: 'dots', 'aria-hidden': 'true' }, [make('i'), make('i'), make('i')]);
    const buttons = {
      left: button('laying-left', 'left', () => round(-ROUND), { class: 'side' }), right: button('laying-right', 'right', () => round(ROUND), { class: 'side' }),
      back: button('laying-turn-back', 'back', () => turn(TURN)), on: button('laying-turn', 'on', () => turn(-TURN)),
      again: button('laying-again', 'again', again), stop: button('laying-stop', 'stop', stop),
      peel: button('laying-peel', 'peel', () => dried()),
      more: button('laying-more', 'more', () => (stop(), more())), done: button('laying-done', 'done', finish, { class: 'good' }),
    };
    const bar = make('div', { class: 'card-bar', 'data-ui': 'laying-bar' }, [hint, make('div', { class: 'said' }, [words, dots]), buttons.back, buttons.on, buttons.again, buttons.stop, buttons.peel, buttons.more, buttons.done]);
    const box = make('div', { class: 'laying', 'data-ui': 'laying', 'data-fast': page.fast }, [sheet, buttons.left, buttons.right, bar]);
    parts = { box, sheet, hint, words, dots, buttons, off: hands(sheet) };
  }
  const SHOWN = { lay: ['left', 'right', 'back', 'on', 'stop'], wet: ['again', 'stop', 'peel'], peel: ['stop'], there: ['more', 'done'] };
  function draw() {
    if (!on) return;
    const { step } = on;
    const name = say(`tattoos.${on.design}`);
    parts.box.dataset.step = step;
    if (parts.hint.dataset.step !== step) {
      parts.hint.dataset.step = step;
      parts.hint.innerHTML = HINTS[step];
    }
    parts.words.textContent = say(`tattoos.step.${step}`, { name });
    [...parts.dots.children].forEach((dot, i) => (dot.dataset.on = ['lay', 'wet', 'peel', 'there'].indexOf(step) >= i));
    for (const [key, node] of Object.entries(parts.buttons)) {
      node.hidden = !SHOWN[step].includes(key) || (key === 'peel' && on.soaked < EARLY);
      node.title = say(`tattoos.do.${key}`);
      node.setAttribute('aria-label', node.title);
    }
  }

  // ─── The paper ───
  const shares = ({ clientX, clientY }) => {
    const { left, top, width, height } = picture.getBoundingClientRect();
    return [(clientX - left) / width, (clientY - top) / height];
  };
  /** Up in the picture, for a paper that is to stand upright in it. */
  function upward() {
    const [a, b] = [scene().aim(0.5, 0.45).way, scene().aim(0.5, 0.55).way];
    return a.map((v, i) => v - b[i]);
  }
  /** Where a hand can lay it: on his skin, not down in a hole. */
  const spotAt = (at) => {
    const spot = scene().hit(...at);
    return spot && !(spot.wall > 0.3) ? spot : null;
  };
  /** Where on the paper that is, each from -1 to 1, as it lies in the picture; null beside it. An eye, a tooth or a fold under it does not matter, nor does a finger's breadth. */
  const onPaper = (at) => {
    if (!on.frame) return null;
    const [mid, right, top] = [[0, 0], [1, 0], [0, 1]].map((corner) => scene().see(cornerAt(corner)));
    const [ax, ay, bx, by, x, y] = [right[0] - mid[0], right[1] - mid[1], top[0] - mid[0], top[1] - mid[1], at[0] - mid[0], at[1] - mid[1]];
    const area = ax * by - ay * bx;
    const spot = [(x * by - y * bx) / area, (ax * y - ay * x) / area];
    return spot.every((v) => Math.abs(v) < 1.3) ? spot : null;
  };
  /** Under the pointer; where there is nothing of him it stays where it was. */
  function lie(isQuick) {
    const spot = spotAt(on.pointer) ?? (on.frame ? null : [0, 0.1, -0.1, 0.2, -0.2].flatMap((x) => [0.45, 0.55, 0.65, 0.35].map((y) => spotAt([0.5 + x, y]))).find(Boolean));
    if (spot) {
      on.at = placeOf(spot.dir).map((v) => Math.round(v * 100) / 100);
      on.upright = turnFor(under(scene().body, on.at), upward());
    }
    if (on.at) rest(isQuick);
  }
  /** On the place where it lies: also on another shape of him. */
  function rest(isQuick) {
    const { body } = scene();
    on.turn = Math.round(on.upright + on.own);
    on.frame = frameOf(under(body, on.at), on.turn);
    on.high = heightsOf(body, on.frame, SIZE * 1.08, isQuick);
    on.isRough = isQuick;
    show();
  }
  const others = { list: null, all: null };
  function show() {
    count += 1;
    scene()?.look(looks());
  }
  const looks = () => ({
    paper: on?.frame && on.gone < 1 ? { design: on.design, frame: on.frame, high: on.high, size: SIZE * 1.08, wet: on.wet, kept: on.kept, corner: on.corner, front: on.front, gone: on.gone, count } : null,
    sponge: on?.step === 'wet' ? on.sponge : null,
    tattoos: laying.with(others.list),
  });

  // ─── The steps ───
  function to(step) {
    on.step = step;
    on.idle = 0;
    draw();
    show();
  }
  /** A few times, since how much larger he gets by it is known only then. */
  function fit() {
    const [a, b] = [scene().see(cornerAt([-1, 0])), scene().see(cornerAt([1, 0]))];
    const [w, h] = [picture.clientWidth, picture.clientHeight];
    const wide = Math.hypot((a[0] - b[0]) * w, (a[1] - b[1]) * h);
    const k = Math.min(w * FILLS[0], h * FILLS[1]) / Math.max(1, wide);
    on.fits += k < 1.08 ? 9 : 1;
    if (k > 1.08) scene().camera.near(k ** -0.8, on.frame.position);
  }
  /** He is there, and his skin is outside. */
  const can = () => Boolean(scene()?.now && scene().body && !scene().now.inside);
  function begin(design) {
    if (!can()) return false;
    end();
    on = {
      design, step: 'lay', at: null, upright: 0, own: 0, turn: 0, frame: null, high: null, wet: new Uint8Array(SPOTS * SPOTS), soaked: 0, corner: [1, -1], front: 0, ...unpeeled(), gone: 0, pointer: [0.5, 0.5], sponge: null, idle: 0, isMoved: true, fits: 0,
      id: `new${count}`,
    };
    build();
    toggled(parts.box);
    // To his middle; who is close to him already stays there.
    if (scene().camera.goal.away > NEAR) scene().camera.near(NEAR / scene().camera.goal.away, spotAt(scene().see([0, scene().body.box.most[1] * 0.52, 0]))?.position ?? null);
    draw();
    last = null;
    frame = requestAnimationFrame(tick);
    return true;
  }
  function turn(by) {
    if (on.step !== 'lay') return;
    on.own += by;
    rest(false);
    synth.tone({ freq: 520 + by * 4, ms: 40, type: 'sine', gain: 0.05 });
  }
  function round(by) {
    scene().camera.turn(by, 0);
    on.isMoved = true;
  }
  function laid() {
    if (!on.at) return;
    rest(false);
    const spot = under(scene().body, on.at);
    const id = page.fast ? null : scene().press(spot, 0.7);
    if (id !== null) setTimeout(() => scene()?.release(id), 220);
    synth.noise({ ms: 90, gain: 0.12, band: 420 });
    // Seen from the side it is brought to the front, so that all of it is in reach.
    const { way } = scene().aim(0.5, 0.5);
    if (-spot.normal.reduce((sum, v, a) => sum + v * way[a], 0) < 0.72) {
      const { goal } = scene().camera;
      const aside = (Math.atan2(spot.normal[0], spot.normal[2]) * 180) / Math.PI - goal.turn;
      scene().camera.turn((((aside % 360) + 540) % 360) - 180, (Math.asin(spot.normal[1]) * 180) / Math.PI - goal.rise);
    }
    scene().camera.near(1, spot.position);
    to('wet');
  }
  function again() {
    Object.assign(on, { wet: new Uint8Array(SPOTS * SPOTS), soaked: 0, sponge: null, front: 0, isMoved: true });
    to('lay');
  }
  /** Of the sponge: what it wets round a point of him, cm of the paper. */
  function wetten(point, much) {
    const [x, y] = onto(on.frame, 1, point);
    let sum = 0;
    for (let j = 0; j < SPOTS; j++) {
      for (let i = 0; i < SPOTS; i++) {
        const [dx, dy] = [i, j].map((k, a) => (((k + 0.5) / SPOTS) * 2 - 1) * SIZE * 1.08 - [x, y][a]);
        const k = Math.max(0, 1.25 - Math.hypot(dx, dy) / WIDE);
        const at = j * SPOTS + i;
        on.wet[at] = Math.min(255, on.wet[at] + 255 * much * Math.min(1, k * 2));
        sum += on.wet[at];
      }
    }
    const was = on.soaked;
    on.soaked = sum / 255 / on.wet.length;
    if (on.soaked >= SOAKED) {
      on.wet.fill(255);
      dried();
    } else {
      if (was < EARLY !== on.soaked < EARLY) draw();
      show();
    }
  }
  /** The sponge goes away, and it can be pulled off. */
  function dried() {
    if (on.step !== 'wet') return;
    on.sponge = on.hold = null;
    synth.tone({ freq: 640, ms: 110, type: 'sine', gain: 0.06, slide: 880 });
    // The corner that lies lowest and most to the right is where it lifts by itself.
    on.corner = [[1, -1], [1, 1], [-1, -1], [-1, 1]].map((corner) => ({ corner, at: scene().see(cornerAt(corner)) })).sort((a, b) => b.at[0] + b.at[1] - a.at[0] - a.at[1])[0].corner;
    to('peel');
  }
  /** What is on him, a digit for each spot from the top left as the game has it, and what is still on the paper, as `wet` is. */
  const unpeeled = () => ({ left: Array(SPOTS * SPOTS).fill('f'), kept: new Uint8Array(SPOTS * SPOTS), lost: 0, isOff: false, torn: 0 });
  /** The paper leaves him from one line across it to the next, so many cm a second. */
  function leave(from, till, pace) {
    const torn = Math.min(1, Math.max(0, pace / FAST - 1));
    const by = (i, j) => (Math.sin(i * 12.9898 + j * 78.233 + count * 0.001) * 43758.5453) % 1;
    for (let j = 0; j < SPOTS; j++) {
      for (let i = 0; i < SPOTS; i++) {
        const [x, y] = [i, j].map((k) => (((k + 0.5) / SPOTS) * 2 - 1) * SIZE);
        const [cx, cy] = on.corner.map((v) => v * SIZE * 1.08);
        const d = (Math.abs(x - cx) + Math.abs(y - cy)) * Math.SQRT1_2;
        if (d <= from || d > till) continue;
        const wet = on.wet[j * SPOTS + i] / 255;
        // In rags: some large, some small.
        const rag = Math.abs(by(i >> 2, j >> 2)) * 0.6 + Math.abs(by(i + 40, j)) * 0.4;
        const goes = torn > 0 && rag < 0.24 + 0.3 * torn ? 0 : Math.min(1, Math.max(0, (wet - LETS_GO[0]) / (LETS_GO[1] - LETS_GO[0])));
        if (goes > 0.99) continue;
        on.left[(SPOTS - 1 - j) * SPOTS + i] = Math.round(goes * 15).toString(16);
        on.kept[j * SPOTS + i] = 255 * (1 - goes);
        on.lost += 1;
      }
    }
    if (torn > 0 && !on.torn) synth.noise({ ms: 190, gain: 0.16, band: 3400 });
    on.torn = Math.max(on.torn, torn);
  }
  const cornerAt = ([x, y]) => on.frame.position.map((v, a) => v + (on.frame.right[a] * x + on.frame.up[a] * y) * SIZE * 0.98);
  function sponge(at, down) {
    const spot = spotAt(at);
    on.sponge = spot && { spot: { position: spot.position, out: spot.normal, up: on.frame.up }, down };
    return spot;
  }
  async function off() {
    on.isOff = true;
    on.pull = null;
    on.front = ACROSS * SIZE * 1.1;
    on.gone = page.fast ? 1 : 0.001;
    synth.noise({ ms: 70, gain: 0.14, band: 1500 });
    const mine = on;
    const { design, at, turn: way } = on;
    const { ok } = await put({ design, at, turn: way, size: SIZE, left: on.left.join('') });
    if (on !== mine) return;
    if (!ok) return void stop();
    on.isPut = true;
    others.all = null;
    to('there');
    synth.tone({ freq: 523, ms: 120, type: 'triangle', gain: 0.07 });
    setTimeout(() => synth.tone({ freq: 784, ms: 220, type: 'triangle', gain: 0.07 }), 130);
  }
  /** pace: cm a second */
  function peel(front, pace = 0) {
    if (on.isOff) return;
    const next = Math.min(ACROSS * SIZE, Math.max(on.front, front));
    const isLast = next >= ACROSS * SIZE * OFF;
    leave(on.peeled ?? 0, isLast ? Infinity : next, pace);
    on.peeled = next;
    if (Math.floor(next * 5) > Math.floor(on.front * 5)) synth.noise({ ms: 45, gain: 0.05 + 0.03 * Math.random(), band: 2200 + 900 * Math.random() });
    on.front = next;
    if (isLast) off();
    else show();
  }

  // ─── By itself: what has to be done, shown until one does it ───
  let last = null;
  function tick(time) {
    if (!on) return;
    frame = requestAnimationFrame(tick);
    const seconds = last === null ? 0 : Math.min(0.1, (time - last) / 1000);
    last = time;
    const now = scene();
    if (!now?.now || !now.body) return;
    if (now.now.inside) return void stop();
    const { turn: t, rise, away, spot } = now.at;
    const seen = [t, rise, away, ...(spot ?? [])].map((v) => v.toFixed(2)).join();
    if (on.body && on.body !== now.body) rest(false);
    on.body = now.body;
    on.idle += seconds;
    if (on.step === 'lay') {
      const isMoved = on.isMoved || seen !== on.seen;
      on.isMoved = false;
      if (isMoved) lie(!page.fast);
      else if (on.isRough) rest(false);
      else if (on.fits < 4) fit();
    }
    on.seen = seen;
    if (on.gone > 0 && on.gone < 1) {
      on.gone = Math.min(1, on.gone + seconds / FLIES);
      show();
    }
    if (page.fast || !on.frame) return;
    if (on.step === 'wet') {
      if (on.hold) wetten(on.hold.position, HELD * seconds);
      else if (on.idle > SHOWS && !on.isOver) {
        const a = (on.idle - SHOWS) * 2.6;
        const [x, y] = [Math.sin(a) * 0.62, Math.sin(a * 0.37) * 0.55].map((v) => v * SIZE);
        const { position, right, up, out } = on.frame;
        const met = now.body.hit(position.map((v, i) => v + right[i] * x + up[i] * y + out[i] * 4), out.map((v) => -v));
        if (met) on.sponge = { spot: { position: met.position, out: met.normal, up }, down: 0.8 };
        show();
      }
    }
    if (on.step === 'peel' && !on.pull && !on.isPulled) {
      on.front = (0.62 - 0.38 * Math.cos(on.idle * 2.4)) * SIZE;
      show();
    }
  }

  // ─── The pointer: on him it does what is to be done, beside him and with two fingers it goes round him ───
  function hands(element) {
    const down = new Map();
    let two = null;
    let rub = 0;
    const high = () => element.clientHeight || 1;
    const pair = () => {
      const [a, b] = [...down.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    element.addEventListener('pointerdown', (event) => {
      if (event.button > 0 || !scene()?.body) return;
      element.setPointerCapture(event.pointerId);
      scene().camera.stop();
      const at = shares(event);
      const one = { x: event.clientX, y: event.clientY, from: [event.clientX, event.clientY], isMoved: false, does: null };
      down.set(event.pointerId, one);
      if (down.size === 2) {
        two = pair();
        on.hold = on.pull = null;
        for (const each of down.values()) each.does = 'look';
        return;
      }
      const spot = spotAt(at);
      const paper = onPaper(at);
      one.does = (spot || paper) && on.step !== 'there' ? on.step : 'look';
      on.idle = 0;
      if (one.does === 'lay') [on.pointer, on.isMoved] = [at, true];
      if (one.does === 'wet') {
        on.hold = sponge(at, 1);
        if (spot) wetten(spot.position, 0.3);
        synth.noise({ ms: 120, gain: 0.09, band: 650 });
      }
      if (one.does === 'peel') {
        const [x, y] = paper ?? onto(on.frame, SIZE, spot.position);
        // Any corner will do: the nearest one, as long as none was pulled.
        if (!on.isPulled) Object.assign(on, { corner: [x < 0 ? -1 : 1, y < 0 ? -1 : 1], front: 0.25 * SIZE, isPulled: true });
        const [a, b] = [on.corner, on.corner.map((v) => -v)].map((corner) => scene().see(cornerAt(corner)));
        const way = [(b[0] - a[0]) * element.clientWidth, (b[1] - a[1]) * element.clientHeight];
        on.pull = { from: on.front, way, long: Math.max(60, Math.hypot(...way)), time: event.timeStamp, pace: 0 };
        show();
      }
    });
    element.addEventListener('pointermove', (event) => {
      if (!scene()?.body) return;
      const at = shares(event);
      const one = down.get(event.pointerId);
      if (!one) {
        // A mouse that only goes over him.
        if (event.pointerType === 'touch') return;
        on.idle = 0;
        if (on.step === 'lay') [on.pointer, on.isMoved] = [at, true];
        if (on.step === 'wet') {
          on.isOver = Boolean(sponge(at, 0.1));
          show();
        }
        return;
      }
      const [dx, dy] = [event.clientX - one.x, event.clientY - one.y];
      Object.assign(one, { x: event.clientX, y: event.clientY });
      if (Math.hypot(event.clientX - one.from[0], event.clientY - one.from[1]) > 6) one.isMoved = true;
      if (two && down.size === 2) {
        const next = pair();
        if (two.apart > 0 && next.apart > 0) scene().camera.near(two.apart / next.apart);
        scene().camera.drag((next.x - two.x) / high(), (next.y - two.y) / high());
        two = next;
        return;
      }
      if (one.does === 'look') scene().camera.drag(dx / high(), dy / high());
      if (one.does !== on.step) return;
      if (one.does === 'lay') [on.pointer, on.isMoved] = [at, true];
      if (one.does === 'wet') {
        const was = on.hold;
        const spot = sponge(at, 1);
        on.hold = spot;
        if (!spot) return show();
        const cm = was ? Math.hypot(...spot.position.map((v, a) => v - was.position[a])) : 0.3;
        rub += cm;
        if (rub > 1.1) {
          rub = 0;
          synth.noise({ ms: 100, gain: 0.05 + Math.random() * 0.03, band: 500 + 500 * Math.random() });
        }
        // Along the way, also when it went fast.
        const steps = Math.max(1, Math.ceil(cm / 0.6));
        for (let i = 1; i <= steps && on.step === 'wet'; i++) wetten(spot.position.map((v, a) => (was ? was.position[a] + (v - was.position[a]) * (i / steps) : v)), (RUBBED * cm) / steps);
      }
      if (one.does === 'peel' && on.pull) {
        const by = [event.clientX - one.from[0], event.clientY - one.from[1]];
        const { way, long, from } = on.pull;
        // Across the paper is the way; whoever pulls another way gets there too.
        const far = Math.max((by[0] * way[0] + by[1] * way[1]) / long, 0.62 * Math.hypot(...by));
        const next = from + (far / long) * ACROSS * SIZE * 0.95;
        const seconds = page.fast ? 0.1 : Math.max(0.004, (event.timeStamp - on.pull.time) / 1000);
        on.pull.time = event.timeStamp;
        // One jerk of the hand is no pull: over a twentieth of a second.
        on.pull.pace += (Math.max(0, next - on.front) / seconds - on.pull.pace) * (page.fast ? 1 : 1 - Math.exp(-seconds / 0.05));
        peel(next, on.pull.pace);
      }
    });
    const up = (event) => {
      const one = down.get(event.pointerId);
      down.delete(event.pointerId);
      if (!one || !on) return;
      if (two) {
        if (down.size < 2) two = null;
        return;
      }
      on.hold = on.pull = null;
      on.idle = 0;
      if (event.type === 'pointercancel') return;
      if (one.does === 'lay' && on.step === 'lay') {
        lie(false);
        laid();
      } else if (one.does === 'wet' && on.step === 'wet') {
        on.isOver = event.pointerType !== 'touch';
        if (on.isOver) sponge(shares(event), 0.1);
        else on.sponge = null;
        show();
      }
    };
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    element.addEventListener('wheel', (event) => {
      event.preventDefault();
      scene()?.camera.near(Math.exp(Math.max(-0.5, Math.min(0.5, event.deltaY * (event.deltaMode === 1 ? 16 : 1) * (event.ctrlKey ? 0.011 : 0.0019)))));
    }, { passive: false });
  }

  // ─── Its end ───
  function end() {
    cancelAnimationFrame(frame);
    if (!on) return;
    parts.box.remove();
    on = parts = null;
    others.all = null;
    toggled(null);
    show();
  }
  /** The paper goes back into its pocket, when it is not on him yet. */
  const stop = () => end();
  function finish() {
    end();
    scene()?.camera.near(1 / scene().camera.goal.away);
  }

  /** The same with the keys: one press does a part of what is to be done. */
  const DOES = {
    lay: () => laid(),
    wet: () => {
      const { position, right } = on.frame;
      const part = on.keyed = ((on.keyed ?? -1) + 1) % 3;
      const { up } = on.frame;
      for (const y of [-1, 0, 1]) if (on.step === 'wet') wetten(position.map((v, a) => v + (right[a] * (part - 1) + up[a] * y) * SIZE * 0.7), 1);
    },
    peel: () => {
      if (!on.isPulled) Object.assign(on, { isPulled: true, front: 0 });
      peel(on.front + ACROSS * SIZE * 0.3);
    },
    there: () => finish(),
  };
  const laying = {
    can,
    begin,
    stop,
    draw,
    get isOn() { return on !== null; },
    /** The paper is on its way under the pointer, or the camera to it. */
    get isBusy() { return on !== null && on.step === 'lay' && Boolean(on.isMoved || on.isRough || on.fits < 4); },
    /** The list of the game, and the one that is not in it yet but on him already, under its paper. */
    with(list) {
      others.list = list;
      if (!on?.at || on.step === 'lay' || on.isPut) return list;
      const key = `${on.id} ${on.at} ${on.turn} ${list?.length} ${on.lost}`;
      if (others.key !== key || !others.all) Object.assign(others, { key, all: [...(list ?? []), { id: on.id, kind: 'tattoo', design: on.design, at: on.at, turn: on.turn, size: SIZE, wear: 0, left: on.left.join('') }] });
      return others.all;
    },
    /** → whether the key was its own */
    key({ code, shiftKey, repeat, target }) {
      if (['Enter', 'NumpadEnter', 'Space'].includes(code)) {
        // On one of the buttons it presses that.
        if (target.closest?.('button')) return false;
        if (!repeat && on.frame) DOES[on.step]();
        return true;
      }
      if (code === 'KeyR') return turn(shiftKey ? TURN : -TURN), true;
      if (code === 'Escape') return stop(), true;
      if (code === 'Backspace' && on.step === 'wet') return again(), true;
      return false;
    },
    /** For the checks: how far it is. */
    get now() {
      return on && { step: on.step, design: on.design, at: on.at, turn: on.turn, wet: on.wet.reduce((sum, v) => sum + v, 0) / 255 / on.wet.length, front: on.front, torn: on.torn, corners: on.frame && scene()?.body ? [[-1, 1], [1, 1], [1, -1], [-1, -1]].map((corner) => scene().see(cornerAt(corner))) : null };
    },
    dispose() {
      cancelAnimationFrame(frame);
      on = null;
      synth.close?.();
    },
  };
  return laying;
}
