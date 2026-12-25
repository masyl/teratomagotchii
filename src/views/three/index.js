/**
 * View 2, the room in 3D (docs/VIEWS.md part 7): the game of src/main.js in the page, over the link like every other view. follow.js has it show what the
 * game says, say.js says what is done in it. Every change of view loads the page anew, and that is what frees it.
 */
import { start } from '../../main.js';
import { is, value, bandOf } from '../../game/read.js';
import { nameOf } from './names.js';
import './menu.css';

/** The settings that every view shares go through the page, which tells the others. */
const SHARED = ['lang', 'vision', 'volume', 'radiovolume', 'skin'];

const waits = (game) => (seconds) => (game.settings.get('paused') ? { advance: seconds } : { wait: 'settled' });
/** What is unfolded of the story over a point of the picture is folded first, as a player does it. */
function uncover(x, y) {
  const over = document.elementFromPoint(x, y);
  return [...(over?.closest('.story-act') ? ['story-act-toggle'] : []), ...(over?.closest('.story-window') ? ['story'] : [])].map((name) => ({ click: `[data-ui="${name}"]` }));
}
/** A press on a thing of the room, or on a point of it, where it is on the screen now: the hand comes, presses for so many seconds, and goes back up. */
function press(game, target, seconds = 0.12) {
  const { x, y } = game.debug.screenOf(target);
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

export async function mount({ root, link, page, settings, ...own }) {
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  const hud = document.createElement('div');
  hud.id = 'hud';
  root.append(canvas, hud);
  const game = await start({ canvas, link, page, settings: { ...settings, set: (key, to) => (SHARED.includes(key) ? page : settings).set(key, to) }, ...own });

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
    unmount() {
      game.time.pause();
      game.follow.off();
      off();
      removeEventListener('keydown', onKey);
      canvas.remove();
      hud.remove();
    },
    /** For what is the game's in it already (docs/VIEWS.md part 14.2): the lamp, the radio, what is done to Gotchii, the lines, where a story wants him, the end of an act. */
    plan(sentence) {
      const click = (name) => [{ click: `[data-ui="${name}"]` }, { wait: 'settled' }];
      // The list of the act may be folded.
      const ofAct = (name) => [...(isShown(ui('story-act')) ? [] : [{ click: '[data-ui="story-act-toggle"]' }]), ...click(name)];
      const line = /^Toma says (.+)\.$/.exec(sentence)?.[1];
      if (line) return [...(ui('story').getAttribute('aria-expanded') === 'true' ? [] : [{ click: '[data-ui="story"]' }]), { click: `[data-line="${line}"]` }, { wait: 'settled' }];
      if (/^Toma pokes (the )?Lamp\.$/.test(sentence) && game.scenes.current.id === 'desk') return press(game, 'lamp');
      const dial = /^Toma (pokes|tunes) (?:the )?Radio\.$/.exec(sentence)?.[1];
      if (dial) {
        // In a compact window the sounds are in the bar's drawer.
        const [open, shut] = !isShown(ui('tools')) ? [[], 'sound'] : [isShown(ui('sound')) ? [] : ['tools'], 'tools'];
        return [...[...open, 'sound', dial === 'pokes' ? 'sound-radio' : 'sound-station', shut].map((name) => ({ click: `[data-ui="${name}"]` })), { wait: 'settled' }];
      }
      const deed = /^Toma (washes|dries|brushes|feeds|pokes|presses|strokes) Gotchii\.$/.exec(sentence)?.[1];
      if (deed) {
        const { gotchii, objects } = game;
        // The tool is in a hand already: how it gets there is shown here from C5 on.
        const tool = { washes: 'sponge', dries: 'towel', brushes: 'brush', feeds: 'spoon' }[deed];
        if (tool && !objects.get(tool)?.heldBy.length) return null;
        const { x, y, z } = gotchii.center();
        if (deed === 'feeds') return press(game, gotchii.mouthWorld(), 0.8);
        if (deed === 'pokes') return press(game, 'gotchii');
        if (deed === 'presses') return press(game, 'gotchii', 0.6);
        if (deed === 'strokes') return rub(game, [x, y, z], 0.7, { reach: 4, rests: 0 });
        // A little over a second of it is one deed, with what the hand moves by itself as it gets there.
        return deed === 'brushes' ? rub(game, [x - 2.1, y + 6.4, z + 1.8], 0.8, { high: 0.1 }) : rub(game, [x, y, z], 0.84);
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
      if (game.settings.get('paused')) return void game.time.advance(0.5);
      await game.places.settled();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    },
    /** What is in the picture and on the screen, of the facts that are the game's already or that the 3D says of itself. */
    shown() {
      const { gotchii, scenes, sound } = game;
      const act = ui('story-act');
      // Folded, the act is one press away, and its button says how far it is.
      const phase = !isShown(ui('story-act-toggle')) ? 'open' : act.classList.contains('over') ? 'epilogue' : 'stage';
      const beats = phase === 'open' ? [] : [...act.querySelectorAll('[data-beat][aria-checked="true"]')].map((node) => `${node.dataset.beat} is Done.`);
      const bands = [['Hunger', 'hunger'], ['Dirt', 'dirt'], ['Tangle', 'tangle'], ['Fatigue', 'fatigue']].map(([what, key]) => `Gotchii has ${what} "${bandOf(Math.round(gotchii.care[key] * 100) / 100)}".`);
      return [
        `Toma is at ${nameOf(scenes.current.id)}.`,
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
