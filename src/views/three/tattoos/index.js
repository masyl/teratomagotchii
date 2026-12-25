/**
 * A water tattoo is put on Gotchii in the pixel 3D (docs/TATTOOS.md part 8): it comes out of the folder into Toma's hand, near him one holds it where it is to be, and
 * presses it on. The things in the hand are src/objects/tattooTools.js, the paper on him is src/gotchii/tattoos.js, what one has and what is on him is the game's
 * (src/game/tattoos.js), which hears of it at the end.
 */
import * as THREE from 'three';
import { SIZE } from '../../../game/tattoos.js';
import { DEG, dirOf, dot, frameAt } from '../../../body/globe.js';
import { TATTOOS } from '../../../tattoos/strings.js';
import { icon } from '../../../ui/icons.js';
import { createFolder } from './folder.js';
import { hintOf } from './hints.js';
import './tattoos.css';

/** Degrees of one press of a turning button. */
const TURN = 15;
/** The buttons of each step. */
const SHOWN = { lay: ['back', 'on', 'stop'], there: ['more', 'done'] };
const ICONS = { back: 'paperLeft', on: 'paperRight', stop: 'close', more: 'folder', done: 'check' };
/** Until somebody points at him the paper lies here, on a phone: so much below the middle of him, CSS px. */
const LOW = 20;

export function createTattooing(game) {
  const { page, link, controls, gotchii, near, settings, hud } = game;
  // (The stubs of the checks have neither.)
  const tools = game.objects?.tattooTools;
  if (!tools || !gotchii?.placeAt || !hud?.menuBoxes) return { now: null, label: '', open() {}, begin() {}, update() {} };
  const say = page.t(TATTOOS);
  const him = () => game.interactables.get('gotchii');
  const folder = createFolder(game, { say, take });
  /** The one that is being put on him: { design, step, at, own, turn, size, version, … }, or null. */
  let on = null;

  // ─── The card at the lower edge ───
  const words = document.createElement('p');
  words.dataset.ui = 'tattoo-words';
  words.setAttribute('role', 'status');
  const does = { back: () => turn(TURN), on: () => turn(-TURN), stop, more: () => (end(), folder.open()), done };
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
  hud.bindings.bar.push({ get: () => on && [on.step, on.design, page.get('lang'), page.get('vision')].join(), put: draw });

  function draw() {
    card.hidden = !on;
    if (!on) return;
    card.dataset.step = on.step;
    picture.replaceChildren(hintOf(on.step, { vision: page.get('vision'), fast: page.fast }));
    words.textContent = say(`tattoos.step.${on.step}`);
    for (const [key, button] of Object.entries(buttons)) {
      button.hidden = !SHOWN[on.step].includes(key);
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
    if (!tools.take('tattoopaper')) return null;
    on = { design, step: 'lay', at: null, own: 0, turn: 0, size: SIZE, version: 0, wasDown: false, comes: true };
    hud.close();
    // The mouse went over the folder, of which the room heard nothing.
    if (event?.clientX && !page.touch) game.pointer.inject('move', { x: event.clientX, y: event.clientY });
    near.closer();
    return null;
  }
  function to(step) {
    on.step = step;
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
  /** Pressed on him, there. */
  async function laid() {
    const mine = on;
    const { design, at, turn: way, size } = on;
    game.events.emit('act', { id: 'tattoo', what: 'laid' });
    on.isPutting = true;
    near.stay();
    const { ok } = await link.control('tattoos', { put: { design, at, turn: way, size } });
    if (on !== mine) return;
    if (!ok) return void stop();
    gotchii.paper(null);
    to('there');
    tools.putAway();
    game.events.emit('act', { id: 'tattoo', what: 'there' });
  }
  /** Whatever is in the hand goes, the paper back into its pocket unless it is on him. */
  function end() {
    if (!on) return;
    on = null;
    gotchii.paper(null);
    tools.putAway();
    hud.refresh();
  }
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
    Escape: stop, Enter: () => (on.step === 'there' ? done() : on.at ? laid() : toHim()), NumpadEnter: () => KEYS.Enter(),
    KeyR: ({ shiftKey }) => turn(shiftKey ? TURN : -TURN),
  };
  addEventListener('keydown', (event) => {
    if (!on || hud.menu || hud.shelf || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, select, textarea, [popover]')) return;
    const press = KEYS[event.code];
    if (!press) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if (!on.isPutting || on.step === 'there') press(event);
  }, true);

  const point = new THREE.Vector3();
  return {
    folder,
    /** For the button that opens the folder: its name, with how many are new. */
    get label() {
      const count = link.state.tattoos.fresh.length;
      return count ? say('tattoos.new', { count }) : say('tattoos');
    },
    open: () => (stop(), folder.open()),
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
      return on && { design: on.design, step: on.step, at: on.at, turn: on.turn };
    },
    update() {
      if (!on) return;
      if (on.step === 'there') return void (!near.on && near.enabled && end());
      const it = tools.all.tattoopaper;
      // Something else was taken, another place, inside out: it is back in its pocket.
      if (!it.heldBy.length || gotchii.groom.why) return void (on.isPutting || end());
      const [side] = it.heldBy;
      if (on.comes && !near.on) near.closer();
      if (on.comes && (!near.enabled || (near.on && near.amount === 1))) {
        on.comes = false;
        if (page.touch) toHim();
      }
      const { nx, ny } = game.pointer.primary;
      const isOver = controls.target(side) === him();
      if (isOver && !on.isPutting) {
        him().surfacePoint(game.pointer.ray(nx, ny + near.above), point);
        on.at = gotchii.placeAt(point).map((v) => Math.round(v * 10) / 10);
        stand();
      }
      const isDown = controls.working(side) === him();
      if (on.wasDown && !isDown && on.at && !on.isPutting) laid();
      on.wasDown = isDown;
      const isOnHim = isOver || isDown || on.isPutting;
      it.own.show({ design: on.design, turn: on.own, isOnHim });
      gotchii.paper(isOnHim && on.at ? on : null);
    },
  };
}
