/**
 * View 2, the room in 3D (docs/VIEWS.md part 7): the game of src/main.js in the page, over the link like every other view. follow.js has it show what the
 * game says, say.js says what is done in it. Every change of view loads the page anew, and that is what frees it.
 */
import { start } from '../../main.js';
import { is, value, bandOf } from '../../game/read.js';
import { nameOf } from './names.js';
import './menu.css';

/** The settings that every view shares go through the page, which tells the others. */
const SHARED = ['lang', 'vision', 'volume', 'skin'];

/** A press on a thing of the room, where it is on the screen now: the hand comes, presses, and goes back up. */
function press(game, id) {
  const { x, y } = game.debug.screenOf(id);
  const wait = (seconds) => (game.settings.get('paused') ? { advance: seconds } : { wait: 'settled' });
  return [{ pointer: 'move', x, y }, wait(0.5), { pointer: 'down' }, wait(0.12), { pointer: 'up' }, wait(0.5), { wait: 'settled' }];
}

export async function mount({ root, link, page, settings, ...own }) {
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  const hud = document.createElement('div');
  hud.id = 'hud';
  root.append(canvas, hud);
  const game = await start({ canvas, link, page, settings: { ...settings, set: (key, to) => (SHARED.includes(key) ? page : settings).set(key, to) }, ...own });

  const put = { lang: (to) => game.i18n.setLang(to), vision: (to) => game.vision.set(to), volume: (to) => game.sound.setVolume(to), skin: (to) => game.skin.set(to) };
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
    /** For what is the game's in it already (docs/VIEWS.md part 14.2): the lamp, the radio, the lines, where a story wants him, the end of an act. */
    plan(sentence) {
      const click = (name) => [{ click: `[data-ui="${name}"]` }, { wait: 'settled' }];
      const line = /^Toma says (.+)\.$/.exec(sentence)?.[1];
      if (line) return [...(ui('story').getAttribute('aria-expanded') === 'true' ? [] : [{ click: '[data-ui="story"]' }]), { click: `[data-line="${line}"]` }, { wait: 'settled' }];
      if (/^Toma pokes (the )?Lamp\.$/.test(sentence) && game.scenes.current.id === 'desk') return press(game, 'lamp');
      if (/^Toma pokes (the )?Radio\.$/.test(sentence)) return [{ click: '[data-ui="sound"]' }, { click: '[data-ui="sound-radio"]' }, { click: '[data-ui="sound"]' }, { wait: 'settled' }];
      if (/^Toma ends (the )?Act\.$/.test(sentence)) return click('story-end-act');
      if (/^Toma gives up\.$/.test(sentence)) return click('story-give-up');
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
      const phase = !isShown(act) ? 'open' : act.classList.contains('over') ? 'epilogue' : 'stage';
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
