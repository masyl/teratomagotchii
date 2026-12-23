import { bindGame } from './bindings.js';
import { createEngine } from './engine.js';
import { sentence } from './lang.js';
import example from './stories/example.story?raw';
import { createWindow } from './window.js';

/**
 * The door of the story (`game.story`, docs/STORY.md part 6, ARCHITECTURE §16): the engine, what the game offers it, the
 * window in which Toma talks to himself, and the button that asks before he goes to another place. A story goes in and
 * comes out as text only.
 */

/** What `story=<name>` in the address can load. */
const STORIES = { example };

export function createStory(game) {
  const engine = createEngine({ language: () => game.i18n.lang });
  /** The id of the place the story asks him to go to: the player decides (`accept`). Not saved. */
  let pending = null;
  let started = false;
  const view = createWindow(game, { lines: () => engine.lines?.() ?? [], say: (name) => story.say(name), accept: () => story.accept() });

  function ask(id) {
    pending = id;
    view.prompt(id);
  }

  const world = bindGame(game, engine, {
    pending: () => pending,
    /** `Toma is at the Bed.`: asked, not done. */
    travel(id) {
      // On the way to another place, back here is a move too.
      if (id !== (game.scenes.heading ?? game.scenes.current.id)) ask(id);
    },
    say(line) {
      game.events.emit('story:say', line);
      view.said(line);
    },
  });

  /** A text that is refused leaves nothing behind, neither a prompt nor a pace. */
  function whole(receive) {
    const before = pending;
    const answer = receive();
    if (!answer.ok) {
      if (pending !== before) ask(before);
      world.repace();
    }
    return answer;
  }

  /** The lines the story has, on offer or not: without any there is no window. */
  const review = () => view.setAvailable(engine.ask('Something is a Line') !== '');

  engine.on((event) => {
    if (event.type === 'line') view.said({ who: 'Toma', text: event.text });
    if (event.type !== 'rule' && event.type !== 'line') world.repace();
    review();
  });
  game.events.on('lang', review);
  game.events.on('scene', ({ id }) => id === pending && ask(null));

  /** The story the address asks for, for a game that has none. */
  function start() {
    started = true;
    const name = game.settings.get('story');
    if (!name || engine.export().trim()) return;
    if (!Object.hasOwn(STORIES, name)) return console.warn(`[ttg] story: no story "${name}"`);
    const { refused } = story.load(STORIES[name]);
    if (refused.length) console.warn(`[ttg] story "${name}" refused:`, refused);
  }

  const story = {
    engine,
    tell: (text, options) => whole(() => engine.tell(text, options)),
    load: (text) => whole(() => engine.load(text)),
    forget: engine.forget,
    ask: engine.ask,
    layers: engine.layers,
    move: engine.move,
    remove: engine.remove,
    export: engine.export,
    report: engine.report,
    words: engine.words,
    bind: engine.bind,
    /** The lines on offer now, as sentences. */
    lines: () => (engine.lines?.() ?? []).map(({ name, text }) => sentence({ subject: name, verb: 'has', object: 'Text', value: text })).join('\n'),
    say: (name) => engine.say(name),
    /** The id of the place he is asked to go to, or null. */
    pending: () => pending,
    /** Go there → whether there was a place to go to. */
    accept() {
      const id = pending;
      if (!id) return false;
      ask(null);
      game.scenes.goTo(id).catch((err) => console.warn(`[ttg] story: going to "${id}" failed`, err));
      return true;
    },
    decline: () => ask(null),
    /** Part of the scene's reset: what happened while playing is forgotten, the story stays. */
    reset() {
      world.reset();
      ask(null);
      view.clear();
      engine.reset();
    },
    /** Once a frame, after everything that can happen in it. */
    update(dt) {
      if (!started) start();
      for (const text of world.moments(dt)) engine.moment(text);
      engine.update();
      view.update(dt);
    },
  };

  game.store.register('story', { version: 1, save: engine.save, load: engine.restore });
  return story;
}
