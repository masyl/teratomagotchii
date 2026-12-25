/**
 * A water tattoo is put on Gotchii in the pixel 3D (docs/TATTOOS.md part 8): it comes out of the folder into Toma's hand, near him one holds it where it is to be, and
 * presses it on; then the sponge wets it, and thumb and finger pull it off by a corner. The things in the hand are src/objects/tattooTools.js, the paper on him is
 * src/gotchii/tattoos.js, what water and pulling do to it src/tattoos/water.js; what one has and what is on him is the game's (src/game/tattoos.js), which hears of it at the end.
 */
import * as THREE from 'three';
import { SIZE } from '../../../game/tattoos.js';
import { DEG, RADIUS, dirOf, dot, frameAt, placeOf, unit } from '../../../body/globe.js';
import { createFlap } from '../../../objects/tattooTools.js';
import { TATTOOS } from '../../../tattoos/strings.js';
import { ACROSS, EARLY, HELD, OFF, PAPER, RUBBED, SOAKED, dry, leave, unpeeled, wetten } from '../../../tattoos/water.js';
import { icon } from '../../../ui/icons.js';
import { createFolder } from './folder.js';
import { hintOf } from './hints.js';
import './tattoos.css';

/** Degrees of one press of a turning button. */
const TURN = 15;
/** The buttons of each step. */
/** What is in the hand. */
const TOOLS = { lay: 'tattoopaper', wet: 'tattoosponge', peel: 'tattoopull' };
const SHOWN = { lay: ['back', 'on', 'stop'], wet: ['again', 'stop', 'peel'], peel: ['stop'], there: ['more', 'done'] };
const ICONS = { back: 'paperLeft', on: 'paperRight', again: 'before', peel: 'peel', stop: 'close', more: 'folder', done: 'check' };
/** Until somebody points at him the paper lies here, on a phone: so much below the middle of him, CSS px. */
const LOW = 20;
/** The line where the paper holds comes along so far with the hand, of its way: the corner goes ahead, as with a paper that is folded over. */
const LAGS = 0.62;
/** A corner that nobody has pulled yet is up so far, cm. */
const CURL = [0.75, 0.25];
/** So long the paper hangs from the fingers when it is off, s of the game. */
const HANGS = 0.7;
/** The parts of the paper that a press of Enter wets, one after the other, cm. */
const PARTS = [-1, 0, 1].map((x) => [-1, 0, 1].map((y) => [x, y].map((v) => v * PAPER * 0.66)));

export function createTattooing(game) {
  const { page, link, controls, gotchii, near, settings, hud } = game;
  // (The stubs of the checks have neither.)
  const tools = game.objects?.tattooTools;
  if (!tools || !gotchii?.placeAt || !hud?.menuBoxes) return { now: null, label: '', open() {}, begin() {}, update() {} };
  const say = page.t(TATTOOS);
  const him = () => game.interactables.get('gotchii');
  const folder = createFolder(game, { say, take });
  const flap = createFlap(game.world);
  /** The one that is being put on him: { design, step, at, own, turn, size, version, … } and what src/tattoos/water.js has of its paper, or null. */
  let on = null;

  // ─── The card at the lower edge ───
  const words = document.createElement('p');
  words.dataset.ui = 'tattoo-words';
  words.setAttribute('role', 'status');
  const does = { back: () => turn(TURN), on: () => turn(-TURN), again, stop, peel: () => dried(), more: () => (end(), folder.open()), done };
  const buttons = Object.fromEntries(Object.entries(does).map(([key, press]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.ui = `tattoo-${key}`;
    button.append(icon(ICONS[key]));
    button.addEventListener('click', press);
    return [key, button];
  }));
  const picture = document.createElement('div');
  const card = document.createElement('div');
  card.className = 'tattoo-card';
  card.dataset.ui = 'tattoo-card';
  card.hidden = true;
  card.append(picture, words, ...Object.values(buttons));
  document.querySelector('#hud').append(card);
  hud.bindings.bar.push({ get: () => on && [on.step, on.design, on.soaked >= EARLY, page.get('lang'), page.get('vision')].join(), put: draw });

  function draw() {
    card.hidden = !on;
    if (!on) return;
    card.dataset.step = on.step;
    picture.replaceChildren(hintOf(on.step, { vision: page.get('vision'), fast: page.fast }));
    words.textContent = say(`tattoos.step.${on.step}`);
    for (const [key, button] of Object.entries(buttons)) {
      button.hidden = !SHOWN[on.step].includes(key) || (key === 'peel' && on.soaked < EARLY);
      for (const what of ['title', 'aria-label']) button.setAttribute(what, say(`tattoos.do.${key}`));
    }
  }

  // ─── The steps ───
  /** One comes out of its pocket → null, or the key of why not now. */
  function take(design, event) {
    const { why } = gotchii.groom;
    if (why) return why === 'inside' ? 'tattoos.inside' : 'tattoos.covered';
    if (!him() || !link.state.tattoos.have[design]) return 'tattoos.covered';
    end();
    if (game.scenes.looking !== 'front') game.scenes.look('front', { duration: 0 });
    if (!tools.take(TOOLS.lay)) return null;
    on = { design, step: 'lay', at: null, own: 0, turn: 0, size: SIZE, version: 0, wasDown: false, comes: true, ...blank() };
    hud.close();
    // The mouse went over the folder, of which the room heard nothing.
    if (event?.clientX && !page.touch) game.pointer.inject('move', { x: event.clientX, y: event.clientY });
    near.closer();
    return null;
  }
  /** A paper that nothing was done to. */
  const blank = () => ({ ...dry(), corner: [1, -1], front: 0, peeled: 0, isPulled: false, pull: null, last: null, hangs: 0 });
  function to(step) {
    on.step = step;
    on.wasDown = false;
    // What is pressed still was for the step before.
    on.waits = game.pointer.primary.down;
    // Between two things in the hand the camera stays.
    near.stay();
    if (TOOLS[step] && !tools.take(TOOLS[step])) return void stop();
    spare(step === 'wet');
    hud.refresh();
  }
  function turn(by) {
    if (on?.step !== 'lay') return;
    on.own += by;
    if (on.at) stand();
  }
  /** Upright in the picture where it lies, and as far from that as one turned it. */
  const [up, turned] = [new THREE.Vector3(), new THREE.Quaternion()];
  function stand() {
    up.setFromMatrixColumn(game.camera.matrixWorld, 1).applyQuaternion(him().object3D.getWorldQuaternion(turned).invert());
    const { east, north } = frameAt(dirOf(on.at));
    const way = up.toArray();
    on.turn = Math.round(Math.atan2(-dot(way, east), dot(way, north)) / DEG + on.own);
  }
  /** The sponge of the desk is the one in the hand. */
  function spare(isUsed) {
    const own = game.interactables.get('sponge');
    if (own && !own.heldBy.length) own.object3D.visible = !isUsed;
  }
  const heard = (what) => game.events.emit('act', { id: 'tattoo', what });
  /** Pressed on him, there. */
  function laid() {
    heard('laid');
    Object.assign(on, unpeeled());
    to('wet');
  }
  /** It comes off again, to go somewhere else. */
  function again() {
    Object.assign(on, blank(), { left: null, version: on.version + 1 });
    to('lay');
  }
  /** Where on the paper a point of the room is, cm to the right and up from its middle; null when that is round the corner. */
  function onPaper(point) {
    const dir = dirOf(gotchii.placeAt(point));
    const out = dirOf(on.at);
    const ahead = dot(dir, out);
    if (ahead < 0.2) return null;
    const { east, north } = frameAt(out, on.turn);
    return [east, north].map((side) => (dot(dir, side) / ahead) * RADIUS);
  }
  /** And back: his skin under that place of the paper. */
  function under(x, y, target) {
    const out = dirOf(on.at);
    const { east, north } = frameAt(out, on.turn);
    return gotchii.skinAt(placeOf(unit(out.map((v, i) => v * RADIUS + east[i] * x + north[i] * y))), target);
  }
  /** The sponge, there, so much. */
  function wets(at, much) {
    wetten(on, at, much);
    on.version++;
    if (on.soaked < SOAKED) return;
    on.wet.fill(255);
    dried();
  }
  /** The sponge goes away, and it can be pulled off: by the corner that is farthest from the hand, up and across, so that the hand leaves what it uncovers. */
  function dried() {
    if (on?.step !== 'wet') return;
    const across = controls.effectiveMode === 'left' ? 1 : -1;
    const far = (corner) => {
      const { x, y } = under(corner[0] * PAPER, corner[1] * PAPER, point).project(game.camera);
      return x * across * game.camera.aspect + y;
    };
    on.corner = [[1, -1], [1, 1], [-1, -1], [-1, 1]].map((corner) => [corner, far(corner)]).sort((a, b) => b[1] - a[1])[0][0];
    heard('soaked');
    to('peel');
  }
  /** Where a corner is on the screen, CSS px. */
  const seen = ([x, y]) => game.debug.screenOf(under(x * PAPER, y * PAPER, point));
  /** Taken by the nearest corner, as long as none was pulled. */
  function pinch(at) {
    if (!on.isPulled) Object.assign(on, { isPulled: true, corner: at.map((v) => (v < 0 ? -1 : 1)), front: 0.25 * SIZE });
    const [a, b] = [on.corner, on.corner.map((v) => -v)].map(seen);
    const way = [b.x - a.x, b.y - a.y];
    const { x, y } = game.pointer.primary;
    on.pull = { x, y, from: on.front, way, long: Math.max(60, Math.hypot(...way)), pace: 0 };
    on.version++;
  }
  function pulls(dt) {
    const { x, y } = game.pointer.primary;
    const { way, long, from } = on.pull;
    const by = [x - on.pull.x, y - on.pull.y];
    // Across the paper is the way; whoever pulls another way gets there too.
    const far = Math.max((by[0] * way[0] + by[1] * way[1]) / long, 0.62 * Math.hypot(...by));
    const next = from + (far / long) * ACROSS * SIZE * LAGS;
    // How fast the hand is, over a twentieth of a second: one jerk is no pull.
    if (dt > 0) on.pull.pace += (Math.max(0, next - on.front) / LAGS / dt - on.pull.pace) * (1 - Math.exp(-dt / 0.05));
    peels(next, on.pull.pace);
  }
  /** Off as far as there. pace: cm a second */
  function peels(front, pace = 0) {
    if (on.isOff || front <= on.front) return;
    const next = Math.min(ACROSS * SIZE, front);
    const isLast = next >= ACROSS * SIZE * OFF;
    const wasTorn = on.torn;
    leave(on, on.peeled, isLast ? Infinity : next, pace, on.version);
    if (on.torn && !wasTorn) heard('tear');
    else if (Math.floor(next * 4) > Math.floor(on.front * 4)) heard('peel');
    Object.assign(on, { peeled: next, front: next, version: on.version + 1 });
    if (isLast) off();
  }
  async function off() {
    const mine = Object.assign(on, { isOff: true, pull: null, front: flap.whole, hangs: HANGS });
    const { design, at, turn: way, size, left } = on;
    const { ok } = await link.control('tattoos', { put: { design, at, turn: way, size, left: left.join('') } });
    if (on !== mine) return;
    if (!ok) return void stop();
    // The game has it: it is drawn as one of those on him.
    on.isPut = true;
    gotchii.paper(null);
    heard('there');
    to('there');
  }
  /** Whatever is in the hand goes, the paper back into its pocket unless it is on him. */
  function end() {
    if (!on) return;
    on = null;
    gotchii.paper(null);
    flap.hide();
    spare(false);
    tools.putAway();
    hud.refresh();
  }
  const point = new THREE.Vector3();
  function stop() {
    end();
    near.stepBack();
  }
  function done() {
    end();
    near.stepBack();
  }

  /** The hand to him, for who has no mouse over him. */
  function toHim() {
    const { x, y } = game.debug.screenOf('gotchii');
    game.pointer.inject('move', { x, y: y + LOW + (near.above * innerHeight) / 2 });
  }
  const KEYS = {
    Escape: () => (on.step === 'there' ? done() : stop()),
    /** One press does a part of what is to be done. */
    Enter() {
      if (on.step === 'there') done();
      else if (on.step === 'lay') (on.at ? laid : toHim)();
      else if (on.step === 'wet') {
        const part = PARTS[(on.keyed = ((on.keyed ?? -1) + 1) % 3)];
        for (const at of part) if (on.step === 'wet') wets(at, 1);
      } else {
        if (!on.isPulled) Object.assign(on, { isPulled: true, front: 0 });
        peels(on.front + ACROSS * SIZE * 0.3);
      }
    },
    NumpadEnter: () => KEYS.Enter(),
    Backspace: () => on.step === 'wet' && again(),
    KeyR: ({ shiftKey }) => turn(shiftKey ? TURN : -TURN),
  };
  addEventListener('keydown', (event) => {
    if (!on || hud.menu || hud.shelf || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, select, textarea, [popover]')) return;
    const press = KEYS[event.code];
    if (!press) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if (!on.isOff || on.isPut) press(event);
  }, true);

  /** What each step does with the hand, once a frame. */
  const STEPS = {
    lay({ it, isDown, isOver }) {
      if (isOver) {
        const { nx, ny, pointerType } = game.pointer.primary;
        him().surfacePoint(game.pointer.ray(nx, ny + (pointerType === 'touch' ? near.above : 0)), point);
        on.at = gotchii.placeAt(point).map((v) => Math.round(v * 10) / 10);
        stand();
      }
      const isOnHim = (isOver || isDown) && !!on.at;
      it.own.show({ design: on.design, turn: on.own, isOnHim });
      gotchii.paper(isOnHim ? on : null);
      if (on.wasDown && !isDown && on.at) laid();
    },
    wet({ side, dt, isDown }) {
      gotchii.paper(on);
      const spot = isDown && controls.workingAt(side);
      const at = spot && onPaper(spot);
      if (!at) return void (on.last = null);
      const cm = on.last ? Math.hypot(at[0] - on.last[0], at[1] - on.last[1]) : 0.3;
      const from = on.last ?? at;
      on.last = at;
      if (dt > 0 && cm > 0.01) game.events.emit('smear', { id: 'tattoo', speed: Math.max(8, cm / dt) });
      // Along the way, also when it went fast.
      const steps = Math.max(1, Math.ceil(cm / 0.6));
      for (let i = 1; i <= steps && on.step === 'wet'; i++) wets(at.map((v, k) => from[k] + (v - from[k]) * (i / steps)), (RUBBED * cm + HELD * dt) / steps);
    },
    peel({ it, side, dt, isDown }) {
      gotchii.paper(on);
      if (isDown && !on.wasDown) {
        const spot = controls.workingAt(side);
        pinch((spot && onPaper(spot)) ?? on.corner);
      }
      if (on.pull && game.pointer.primary.down) pulls(dt);
      else on.pull = null;
      if (!on.isPulled) {
        // It curls up by itself: there one takes it.
        on.front = CURL[0] + CURL[1] * Math.sin(game.time.now * 3);
        on.version++;
      }
      if (!on.isOff) hangs(it);
    },
  };
  const [middle, held, out, ahead] = Array.from({ length: 4 }, () => new THREE.Vector3());
  /** The part that is off him: from the line where it holds to the fingers, or folded over by itself. */
  function hangs(it) {
    const half = 2 * PAPER;
    const foldAt = (u, target) => {
      const [a, b] = [on.front + u, on.front - u].map((v) => Math.min(half, Math.max(0, v * Math.SQRT1_2)));
      return under(on.corner[0] * (PAPER - a), on.corner[1] * (PAPER - b), target);
    };
    foldAt(0, middle);
    him().pickCenter(out).sub(middle).negate().normalize();
    under(-on.corner[0] * PAPER, -on.corner[1] * PAPER, ahead).sub(middle).normalize();
    if (on.pull) it.own.pinch(held);
    else held.copy(middle).addScaledVector(ahead, on.front * 0.35).addScaledVector(out, on.front * 0.75);
    // No longer than it is.
    held.sub(middle).clampLength(0, on.front).add(middle);
    flap.show(on, foldAt, held, out);
  }
  /** Off him it hangs from the fingers for a moment, then the hands are empty and rest beside him. */
  function hang(dt) {
    if (on.hangs > 0) {
      on.hangs -= dt;
      const it = tools.all[TOOLS.peel];
      if (on.hangs > 0 && it.heldBy.length) {
        it.own.pinch(held);
        const right = ahead.setFromMatrixColumn(game.camera.matrixWorld, 0);
        flap.show(on, (u, target) => target.copy(held).addScaledVector(right, u * 0.9).setY(held.y - flap.whole * 0.9), held, out.set(0, 0, 0));
        return;
      }
      flap.hide();
      tools.putAway();
      near.stay();
    }
    if (!near.on && near.enabled) end();
  }

  return {
    folder,
    /** For the button that opens the folder: its name, with how many are new. */
    get label() {
      const count = link.state.tattoos.fresh.length;
      return count ? say('tattoos.new', { count }) : say('tattoos');
    },
    open: () => (stop(), folder.open()),
    /** Back into its pocket. */
    stop,
    /** What the address asks for: `folder=2`, `tattoo=snail`. */
    begin() {
      const [open, design] = [settings.asked('folder'), settings.asked('tattoo')];
      if (design && link.state.tattoos.have[design]) {
        const why = take(design);
        if (why) (folder.open(), folder.tell(why));
      } else if (open) folder.open(open);
    },
    /** The one that is on its way onto him, for the checks. */
    get now() {
      return on && { design: on.design, step: on.step, at: on.at, turn: on.turn, soaked: on.soaked, front: on.front, torn: on.torn ?? 0 };
    },
    update(dt) {
      if (!on) return;
      if (on.isPut) return void hang(dt);
      const it = tools.all[TOOLS[on.step]];
      // Something else was taken, another place, inside out: it is back in its pocket.
      if (!it.heldBy.length || gotchii.groom.why) return void (on.isOff || end());
      const [side] = it.heldBy;
      if (on.comes && !near.on) near.closer();
      if (on.comes && (!near.enabled || (near.on && near.amount === 1))) {
        on.comes = false;
        if (page.touch) toHim();
      }
      on.waits &&= game.pointer.primary.down;
      const isDown = !on.waits && controls.working(side) === him();
      STEPS[on.step]({ it, side, dt, isDown, isOver: controls.target(side) === him() });
      if (on) on.wasDown = isDown;
    },
  };
}
