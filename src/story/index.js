import { createAccess } from './access.js';
import { createActView } from './act.js';
import { bindGame } from './bindings.js';
import { createEngine } from './engine.js';
import { sentence } from './lang.js';
import { createPanel } from './panel.js';
import bedtime from './stories/bedtime.story?raw';
import example from './stories/example.story?raw';
import { createWindow } from './window.js';

/**
 * The door of the story (`game.story`, docs/STORY.md part 6, ARCHITECTURE §16): the engine, what the game offers it, the
 * window in which Toma talks to himself, and the button that asks before he goes to another place. A story goes in and
 * comes out as text only.
 */

/** What `story=<name>` in the address can load. */
const STORIES = { example, bedtime };

export function createStory(game) {
  const { clock } = game;
  /** What goes back with the story: the clock, and what was done for Gotchii in the act. */
  const outside = {
    take: () => ({ time: clock.now().getTime(), cared: world.cared }),
    give({ time, cared }) {
      clock.set(new Date(time));
      world.setCared(cared);
    },
  };
  const engine = createEngine({ language: () => game.i18n.lang, outside });
  /** The id of the place the story asks him to go to: the player decides (`accept`). Not saved. */
  let pending = null;
  let started = false;
  /** Whether there is a story. */
  let isLoaded = false;
  let panel = null;
  const access = createAccess();
  const view = createWindow(game, access, { lines: () => engine.lines?.() ?? [], say: (name) => story.say(name), accept: () => story.accept() });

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
      world.repace(isLoaded);
    }
    return answer;
  }

  /** The lines the story has, on offer or not: without any there is no window. */
  const review = () => view.setAvailable(engine.ask('Something is a Line') !== '');

  /** While a story is loaded time stands still, and nothing about Gotchii changes by itself (docs/STORY.md part 9.6): nobody is hurried. */
  function holdTime() {
    const before = isLoaded;
    isLoaded = engine.layers().some(({ kind }) => kind === 'story');
    if (isLoaded && !before) world.setCared([]); // his act begins
    if (!isLoaded && before) {
      // Taken away: nothing of it stays on the screen.
      ask(null);
      view.clear();
    }
    clock.hold(isLoaded);
    world.repace(isLoaded);
  }

  const following = () => clock.periods[(clock.periods.findIndex(({ id }) => id === clock.period()) + 1) % clock.periods.length];
  /** On to the next period of the day; from the night, to the dawn that follows. */
  function nextPeriod() {
    const { at } = following();
    const now = clock.now();
    const then = new Date(now);
    then.setHours(...at, 0, 0);
    if (then <= now) then.setDate(then.getDate() + 1);
    clock.set(then);
  }

  /** What the act was when last told: `story:act` says when it is another. */
  let told = '';
  function tellAct({ phase, story: name }) {
    const now = JSON.stringify([phase, name]);
    if (now === told) return;
    const first = !told;
    told = now;
    if (!first) game.events.emit('story:act', { phase, story: name });
  }

  engine.on((event) => {
    if (event.type === 'moment') return;
    panel?.refresh();
    if (event.type === 'told' || event.type === 'loaded') holdTime();
    if (event.type === 'line') view.said({ who: 'Toma', text: event.text });
    if (event.type !== 'rule' && event.type !== 'line') world.repace(isLoaded);
    review();
  });
  game.events.on('lang', review);
  game.events.on('scene', ({ id }) => id === pending && ask(null));

  /** The story the address asks for, for a game that has none. */
  function start() {
    started = true;
    holdTime(); // also when the story that stopped it is not there any more
    const name = game.settings.get('story');
    if (!name || engine.export().trim()) return;
    if (!Object.hasOwn(STORIES, name)) return console.warn(`[ttg] story: no story "${name}"`);
    const { refused } = story.load(STORIES[name]);
    if (refused.length) console.warn(`[ttg] story "${name}" refused:`, refused);
  }

  const story = {
    engine,
    tell: (text, options) => whole(() => engine.tell(text, options)),
    load: (text) =>
      whole(() => {
        ask(null); // where the story before it wanted him
        return engine.load(text);
      }),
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
    /** The act (docs/STORY.md part 9.4): where it is, and what the player and the tests do to it. */
    act: engine.act,
    endAct() {
      const answer = engine.endAct(['Act ends.', ...(following() === clock.periods[0] ? ['Day ends.'] : [])]);
      if (!answer.ok) return answer;
      world.setCared([]);
      nextPeriod();
      return answer;
    },
    giveUp() {
      const answer = engine.giveUp();
      if (answer.ok) ask(null);
      return answer;
    },
    stories: engine.stories,
    begin: engine.begin,
    resolve: engine.resolve,
    tick: engine.tick,
    rollback(to) {
      const answer = engine.rollback(to);
      if (answer.ok) ask(null);
      return answer;
    },
    why: engine.why,
    nextPeriod,
    /** The stories that come with the game, as text to `load`, by name. */
    texts: STORIES,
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
    /** Part of the scene's reset: what happened while playing is forgotten, the story stays. Or only a part of it: 'session', 'played'. */
    reset(what) {
      if (what) return engine.reset(what);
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
      const act = engine.act();
      tellAct(act);
      actView.update(act);
      panel.update(dt);
    },
  };

  const actView = createActView(game, access, story);
  panel = createPanel(game, story);
  game.store.register('story', {
    version: 1,
    save: () => ({ ...engine.save(), cared: world.cared }),
    load(data) {
      engine.restore(data);
      world.setCared(Array.isArray(data.cared) ? data.cared : []);
    },
  });
  return story;
}
