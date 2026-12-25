/**
 * View 2, the room in 3D (docs/VIEWS.md part 7): the game of src/main.js in the page, over the link like every other view. follow.js has it show what the
 * game says, say.js says what is done in it. Every change of view loads the page anew, and that is what frees it.
 */
import { start } from '../../main.js';
import { is, value, bandOf } from '../../game/read.js';
import { onEngineTrouble } from '../../render/engine.js';
import { nameOf } from './names.js';
import { PROPS } from './props.js';
import './menu.css';

/** The settings that every view shares go through the page, which tells the others. */
const SHARED = ['lang', 'vision', 'volume', 'radiovolume', 'skin'];

const waits = (game) => (seconds) => (game.settings.get('paused') ? { advance: seconds } : { wait: 'settled' });
/** What is unfolded of the story over a point of the picture is folded first, as a player does it. */
function uncover(x, y) {
  const over = document.elementFromPoint(x, y);
  return [...(over?.closest('.story-act') ? ['story-act-toggle'] : []), ...(over?.closest('.story-window') ? ['story'] : [])].map((name) => ({ click: `[data-ui="${name}"]` }));
}
/** A press on a thing of the room, or on a point of it ({ onScreen: { x, y } }: of the picture), where it is on the screen now: the hand comes, presses for so many seconds, and goes back up. */
function press(game, target, seconds = 0.12) {
  const { x, y } = target.onScreen ?? game.debug.screenOf(target);
  const wait = waits(game);
  return [...uncover(x, y), { pointer: 'move', x, y }, wait(0.5), { pointer: 'down' }, wait(seconds), { pointer: 'up' }, wait(0.5), { wait: 'settled' }];
}
/** Round and round over a point of him for so many seconds, `reach` cm to each side; first the hand gets there and lies still for `rests`. */
function rub(game, target, seconds, { reach = 1.7, high = 0.5, rests = 0.4 } = {}) {
  const { x, y } = game.debug.screenOf(target);
  const wide = reach * Math.abs(game.debug.screenOf([target[0] + 1, target[1], target[2]]).x - x);
  const wait = waits(game);
  const steps = [...uncover(x, y), { pointer: 'move', x, y }, wait(0.5), { pointer: 'down' }, ...(rests ? [wait(rests)] : [])];
  for (let t = 1 / 60; t <= seconds + 1e-6; t += 1 / 60) steps.push({ pointer: 'move', x: x + Math.sin(t * 14) * wide, y: y + (Math.cos(t * 14) - 1) * wide * high }, wait(1 / 60));
  return [...steps, { pointer: 'up' }, wait(0.8), { wait: 'settled' }];
}

/** Half as wide as the tip of a finger, CSS px. */
const FINGER = 14;

const propOf = (name) => PROPS.find((id) => nameOf(id) === name) ?? null;
/** The one hand that is driven for a press: its button in the bar, when it is not that one already; in a compact window the button that is on unfolds the others. */
function withHand(game, side) {
  if (game.controls.effectiveMode === side) return [];
  const isFolded = !document.querySelector(`[data-ui="mode-${side}"]`)?.offsetParent;
  return [...(isFolded ? [{ click: '#hud .modes [aria-pressed="true"]' }] : []), { click: `[data-ui="mode-${side}"]` }, waits(game)(0.1)];
}
/** The hand that does something with this thing: the one that holds it. */
const holderOf = (game, id) => ['right', 'left'].find((side) => game.controls.holding(side)?.id === id) ?? null;
/** The hand that a hand is asked for of: the right one, when it holds nothing. */
const freeHand = (game) => ['right', 'left'].find((side) => !game.controls.holding(side)) ?? null;

/** The point of the picture nearest to `middle` (CSS px, or a thing or point of the room) where a press of that hand does what `suits` asks, and no button is under the finger; what is unfolded of the story is folded first (`uncover`). */
function pointFor(game, middle, side, suits, reach = 160) {
  const canvas = game.pipeline.renderer.domElement;
  const box = canvas.getBoundingClientRect();
  const { x, y } = game.debug.screenOf(middle);
  const top = (px, py) => document.elementsFromPoint(px, py).find((node) => !node.closest('.story-window, .story-act'));
  const isBare = (at) => [[0, 0], [-FINGER, 0], [FINGER, 0], [0, -FINGER], [0, FINGER]].every(([dx, dy]) => top(box.left + at.x + dx, box.top + at.y + dy) === canvas);
  for (let r = 0; r <= reach; r += 6) {
    const count = Math.max(1, Math.round(r / 2));
    for (let i = 0; i < count; i++) {
      const at = { x: x + Math.cos((i / count) * 2 * Math.PI) * r, y: y + Math.sin((i / count) * 2 * Math.PI) * r };
      if (isBare(at) && suits(game.controls.foresee(at, [side].flat()))) return at;
    }
  }
  return null;
}

/** What a hand holds, the blanket or what he wears, laid on him by a press on him. */
function onHim(game, id = 'blanket') {
  const side = holderOf(game, id);
  const at = side && pointFor(game, 'gotchii', side, ({ kind, places }) => kind === 'place' && Boolean(places[0].spot.slot?.startsWith('gotchii.')));
  return at && [...withHand(game, side), ...press(game, { onScreen: at })];
}
/** The hat on his head: with both hands on right, with one down over his eyes. */
function onHead(game, isRight) {
  const holds = ['left', 'right'].filter((side) => game.controls.holding(side)?.id === 'hat');
  if (!holds.length) return null;
  if ((holds.length === 2) !== isRight) return null;
  const at = pointFor(game, 'gotchii', holds, ({ kind, places }) => kind === 'place' && places[0].spot.slot === (isRight ? 'gotchii.hat' : 'gotchii.eyes'));
  return at && [...(isRight ? [] : withHand(game, holds[0])), ...press(game, { onScreen: at })];
}
/** An end of the blanket around him: a press of the bare hand low on that side of him. */
function tuck(game, end) {
  const side = freeHand(game);
  if (!side) return null;
  const { x, y, z } = game.gotchii.center();
  const at = pointFor(game, [x + (end === 'Left' ? -5 : 5), y - 2, z + 4], side, ({ kind, it }) => kind === 'touch' && it?.id === 'gotchii', 24);
  return at && [...withHand(game, side), ...press(game, { onScreen: at })];
}

/** The bottle or the rabbit that a hand holds, put down on the free table beside him. */
function besideHim(game, id) {
  const side = holderOf(game, id);
  const { x, z } = game.gotchii.center();
  const suits = ({ kind, places }) => kind === 'place' && game.bed.isBeside(id, places[0].spot);
  const at = side && [[-10, 3], [10, 3], [-7, 9], [7, 9]].reduce((found, [dx, dz]) => found ?? pointFor(game, [x + dx, 0, z + dz], side, suits, 40), null);
  return at && [...withHand(game, side), ...press(game, { onScreen: at })];
}
/** Gotchii in both hands, onto the pillow or, from there, onto the free table. */
function moveHim(game, sentence, isOnto) {
  const both = [{ click: '[data-ui="mode-both"]' }, waits(game)(0.1)];
  if (game.controls.holding('left')?.id !== 'gotchii') {
    if (game.controls.effectiveMode !== 'both') return document.querySelector('[data-ui="mode-both"]')?.offsetParent ? [...both, { plan: sentence }] : [{ click: '#hud .modes [aria-pressed="true"]' }, ...both, { plan: sentence }];
    return [...press(game, 'gotchii'), { plan: sentence }];
  }
  const at = pointFor(game, isOnto ? 'pillow' : [0, 0, 4], ['left', 'right'], ({ kind, places }) => kind === 'place' && (places[0].spot?.slot === 'pillow.seat') === isOnto, 240);
  return at && press(game, { onScreen: at });
}

/** The lamp beside the bed is to be seen in the look to the right. */
function nightstand(game, sentence) {
  const wait = waits(game);
  const first = (name) => [{ click: `[data-ui="${name}"]` }, wait(1), { wait: 'settled' }, { plan: sentence }];
  if (game.near.on) return first('near-close');
  if (game.scenes.looking !== 'right') return first('turn-right');
  const side = freeHand(game);
  return side && [...withHand(game, side), ...press(game, 'nightstand'), { click: '[data-ui="turn-left"]' }, wait(1)];
}

/** With the sponge, the towel, the brush and the spoon: taken by a press on it, put down by one on the free table near its place, dipped by one on what is in the basin or the bowl. */
function withProp(game, sentence) {
  const { controls, objects, scenes, slots } = game;
  const [, took] = /^Toma takes (?:the )?(\w+)\.$/.exec(sentence) ?? [];
  const [, putDown, place] = /^Toma puts (?:the )?(\w+) on (?:the )?(.+)\.$/.exec(sentence) ?? [];
  if (/^Toma puts (the )?Blanket on Gotchii\.$/.test(sentence)) return onHim(game);
  if (/^Toma puts (the )?Sock on Gotchii\.$/.test(sentence)) return onHim(game, 'sock');
  if (/^Toma (puts|pulls) (the )?Hat on Gotchii\.$/.test(sentence)) return onHead(game, / puts /.test(sentence));
  const beside = /^Toma puts (?:the )?(Bottle|Rabbit) at Gotchii\.$/.exec(sentence)?.[1];
  if (beside) return besideHim(game, propOf(beside));
  const [, dipped, into] = /^Toma dips (?:the )?(\w+) in (?:the )?(\w+)\.$/.exec(sentence) ?? [];
  const id = propOf(took ?? putDown ?? dipped);
  const it = id && objects.list.find((each) => each.id === id);
  if (!it || (putDown && place !== nameOf(scenes.current.id))) return null;
  const side = took ? freeHand(game) : holderOf(game, id);
  if (!side) return null;
  let at = null;
  if (took) at = pointFor(game, id, side, ({ kind, it: on }) => kind === 'take' && on === it, 60);
  if (putDown) {
    const [x, , z] = scenes.current.spawns[id] ?? [0, 0, 10];
    // Not back into the water.
    at = pointFor(game, [x, 0, z], side, ({ kind, places }) => kind === 'place' && !(places[0].spot.slot && slots.fitOf(it, places[0].spot.slot)?.content), 400);
  }
  if (dipped) {
    const host = objects.list.find((each) => nameOf(each.id) === into && each.def.opening);
    at = host && pointFor(game, host.id, side, ({ kind, it: on, hands }) => kind === 'tool' && on === host && hands.includes(side), 40);
  }
  return at && [...withHand(game, side), ...press(game, { onScreen: at })];
}

export async function mount({ root, link, page, settings, ...own }) {
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  const hud = document.createElement('div');
  hud.id = 'hud';
  root.append(canvas, hud);
  // Everything that is drawn here belongs to one engine: with another one the page begins anew.
  let isLeft = false;
  const offTrouble = onEngineTrouble(() => ((isLeft = true), page.shared.again()));
  const game = await start({ canvas, link, page, settings: { ...settings, set: (key, to) => (SHARED.includes(key) ? page : settings).set(key, to) }, ...own }).catch((error) => {
    if (isLeft) return new Promise(() => {});
    throw error;
  });

  const put = { lang: (to) => game.i18n.setLang(to), vision: (to) => game.vision.set(to), volume: (to) => game.sound.setVolume(to), radiovolume: (to) => game.sound.radio.setVolume(to), skin: (to) => game.skin.set(to) };
  const off = page.on(({ key, value: to }) => put[key]?.(to));
  // The page's menu; the other keys are the bar's.
  const onKey = (event) => event.code === 'KeyO' && !event.target.closest?.('input, select, textarea') && page.key(event) && event.preventDefault();
  addEventListener('keydown', onKey);

  const ui = (name) => hud.querySelector(`[data-ui="${name}"]`);
  const isShown = (node) => Boolean(node?.offsetParent);

  return {
    /** The word "Updating…" is in its bar's layer. */
    notices: true,
    /** A tattoo is on its way onto him: a reload would throw that away. */
    get midway() {
      return Boolean(game.tattooing?.now);
    },
    unmount() {
      game.time.pause();
      game.follow.off();
      offTrouble();
      off();
      removeEventListener('keydown', onKey);
      // The engine is closed whole (ARCHITECTURE §5.1); the loop goes on and draws nothing.
      const { renderer } = game.pipeline;
      game.pipeline.render = () => {};
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      hud.remove();
    },
    /** For what is the game's in it already (docs/VIEWS.md part 14.2): the things of the desk, the lamp, the radio, what is done to Gotchii, the lines, where a story wants him, the end of an act. */
    plan(sentence) {
      const click = (name) => [{ click: `[data-ui="${name}"]` }, { wait: 'settled' }];
      // The list of the act may be folded.
      const ofAct = (name) => [...(isShown(ui('story-act')) ? [] : [{ click: '[data-ui="story-act-toggle"]' }]), ...click(name)];
      const line = /^Toma says (.+)\.$/.exec(sentence)?.[1];
      if (line) return [...(ui('story').getAttribute('aria-expanded') === 'true' ? [] : [{ click: '[data-ui="story"]' }]), { click: `[data-line="${line}"]` }, { wait: 'settled' }];
      if (/^Toma pokes (the )?Lamp\.$/.test(sentence) && game.scenes.current.id === 'desk') return freeHand(game) && [...withHand(game, freeHand(game)), ...press(game, 'lamp')];
      if (/^Toma pokes (the )?Nightstand Lamp\.$/.test(sentence) && game.interactables.get('nightstand')) return nightstand(game, sentence);
      const prop = withProp(game, sentence);
      if (prop) return prop;
      const end = /^Toma tucks (?:the )?Blanket at (?:the )?(Left|Right)\.$/.exec(sentence)?.[1];
      if (end) return tuck(game, end);
      if (/^Toma puts Gotchii on (the )?Pillow\.$/.test(sentence)) return moveHim(game, sentence, true);
      if (/^Toma lifts Gotchii\.$/.test(sentence)) return moveHim(game, sentence, false);
      // What a thing in the hand does: the button for it. A crank that turns is stopped with a finger.
      const does = /^Toma (?:winds|pokes) (?:the )?(Musicbox|Flashlight)\.$/.exec(sentence)?.[1];
      if (does === 'Musicbox' && / pokes /.test(sentence)) return freeHand(game) && [...withHand(game, freeHand(game)), ...press(game, 'crank')];
      if (does) return ((side) => side && [...withHand(game, side), ...click('action'), waits(game)(2)])(holderOf(game, propOf(does)));
      const dial = /^Toma (pokes|tunes) (?:the )?Radio\.$/.exec(sentence)?.[1];
      if (dial) {
        // In a compact window the sounds are in the bar's drawer.
        const [open, shut] = !isShown(ui('tools')) ? [[], 'sound'] : [isShown(ui('sound')) ? [] : ['tools'], 'tools'];
        return [...[...open, 'sound', dial === 'pokes' ? 'sound-radio' : 'sound-station', shut].map((name) => ({ click: `[data-ui="${name}"]` })), { wait: 'settled' }];
      }
      const deed = /^Toma (washes|dries|brushes|feeds|pokes|presses|strokes) Gotchii\.$/.exec(sentence)?.[1];
      if (deed) {
        const { gotchii, objects } = game;
        const tool = { washes: 'sponge', dries: 'towel', brushes: 'brush', feeds: 'spoon' }[deed];
        const side = tool ? holderOf(game, tool) : freeHand(game);
        if (!side) return null;
        const hand = objects.get(tool)?.heldBy.length === 2 ? [] : withHand(game, side);
        const { x, y, z } = gotchii.center();
        if (deed === 'feeds') return [...hand, ...press(game, gotchii.mouthWorld(), 0.8)];
        if (deed === 'pokes') return [...hand, ...press(game, 'gotchii')];
        if (deed === 'presses') return [...hand, ...press(game, 'gotchii', 0.6)];
        if (deed === 'strokes') return [...hand, ...rub(game, [x, y, z], 0.7, { reach: 4, rests: 0 })];
        // A little over a second of it is one deed, with what the hand moves by itself as it gets there.
        return [...hand, ...(deed === 'brushes' ? rub(game, [x - 2.1, y + 6.4, z + 1.8], 0.8, { high: 0.1 }) : rub(game, [x, y, z], 0.84))];
      }
      if (/^Toma ends (the )?Act\.$/.test(sentence)) return ofAct('story-end-act');
      if (/^Toma gives up\.$/.test(sentence)) return ofAct('story-give-up');
      if (/^Toma stays\.$/.test(sentence)) return click('story-stay');
      const place = /^Toma goes to (?:the )?(.+)\.$/.exec(sentence)?.[1];
      const id = place && game.scenes.list().find((each) => nameOf(each) === place);
      if (id) return [{ click: '[data-ui="place"]' }, ...click(`place-${id}`)];
      return null;
    },
    async settled() {
      const isBusy = () => game.controls.isBusy || game.props.isWaiting || game.objects.list.some(({ falling }) => falling);
      if (game.settings.get('paused')) {
        // A hand that is down stays down: what it does is over when it is up.
        for (let i = 0; i < (game.pointer.primary.down ? 1 : 8) && (i === 0 || isBusy()); i++) {
          game.time.advance(0.5);
          await null;
        }
        return;
      }
      await game.places.settled();
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      await frame();
      await frame();
      while (!game.pointer.primary.down && isBusy()) await frame();
    },
    /** What is in the picture and on the screen, of the facts that are the game's already or that the 3D says of itself. */
    shown() {
      const { gotchii, objects, scenes, sound } = game;
      const act = ui('story-act');
      // Folded, the act is one press away, and its button says how far it is.
      const phase = !isShown(ui('story-act-toggle')) ? 'open' : act.classList.contains('over') ? 'epilogue' : 'stage';
      const beats = phase === 'open' ? [] : [...act.querySelectorAll('[data-beat][aria-checked="true"]')].map((node) => `${node.dataset.beat} is Done.`);
      const bands = [['Hunger', 'hunger'], ['Dirt', 'dirt'], ['Tangle', 'tangle'], ['Fatigue', 'fatigue']].map(([what, key]) => `Gotchii has ${what} "${bandOf(Math.round(gotchii.care[key] * 100) / 100)}".`);
      const here = nameOf(scenes.current.id);
      // (The razor and the hair cream come from nowhere and go there: the text does not have them.)
      const [left, right] = ['left', 'right'].map((side) => game.controls.holding(side)).map((it) => (it?.passing ? null : it));
      const lying = [...objects.list.filter(({ heldBy }) => !heldBy.length), ...['lamp', 'radio'].map((id) => game.interactables.get(id)).filter(Boolean)];
      return [
        `Toma is at ${here}.`,
        // What two hands hold the text has in the right one.
        ...(right && nameOf(right.id) ? [`Right Hand holds ${nameOf(right.id)}.`] : []),
        ...(left && left !== right && nameOf(left.id) ? [`Left Hand holds ${nameOf(left.id)}.`] : []),
        ...lying.flatMap(({ id }) => (nameOf(id) ? [`${nameOf(id)} is on ${here}.`] : [])),
        ...(game.interactables.get('calendar') ? [`Calendar is at ${here}.`] : []),
        ...(game.interactables.get('plant') ? [`Geranium is on ${here}.`] : []),
        ...(game.interactables.get('pane') ? [`Pane is at ${here}.`] : []),
        ...(game.interactables.get('nightstand') ? [`Nightstand Lamp is at ${here}.`, ...(game.room.lights.get('nightstand') ? ['Nightstand Lamp is On.'] : [])] : []),
        ...(game.interactables.get('telly') ? [`Television is at ${here}.`] : []),
        ...(objects.get('blanket')?.slot?.startsWith('gotchii.') ? ['Blanket is on Gotchii.'] : []),
        // He sits where the picture is, whatever has him there.
        ...(game.interactables.get('gotchii') ? [`Gotchii is on ${nameOf(scenes.current.id)}.`] : []),
        ...(scenes.lampOn ? ['Lamp is On.'] : []),
        ...(sound.radio.on ? ['Radio is On.'] : []),
        ...(gotchii.flipped ? ['Gotchii is Inside Out.'] : []),
        ...(gotchii.tucked ? ['Gotchii is Tucked In.'] : []),
        ...bands,
        `Act has Phase "${phase}".`,
        ...beats,
      ].sort();
    },
  };
}
