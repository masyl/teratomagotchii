import { stories } from '../game/texts.js';
import { nameOf } from '../views/three/names.js';
import { createAccess } from './access.js';
import { createActView } from './act.js';
import { sentence } from './lang.js';
import { createPanel } from './panel.js';
import { createWindow } from './window.js';

/**
 * The door of the story in the 3D (`game.story`, docs/STORY.md part 6, ARCHITECTURE §16): the window in which Toma talks to himself, the act, the buttons
 * that ask before he goes to another place, and what the test panel and the checks do to the text. The game itself is behind `game.link`
 * (docs/VIEWS.md part 7.2): all of this shows its State, and asks it. In a pane, where the game is the page's above, the text is out of reach: there is no
 * panel, and only what a player does is there.
 */
export function createStory(game) {
  const { link, clock } = game;
  const { play } = link.core ?? {};
  /** The place he is on his way to because a story asked: it does not ask again before he is there. */
  let going = null;
  let shown = null;
  const access = createAccess();

  /** Has something done, as a sentence → the Turn; from a pane, once it is there. */
  const ask = (text) => {
    game.say.flush();
    return link.core ? link.core.do(text, { by: '3d' }) : link.do(text);
  };
  /** The id of the place the game asks for. */
  const askedFor = () => (link.state.asked ? (game.scenes.list().find((id) => nameOf(id) === link.state.asked) ?? null) : null);
  const pending = () => ((id) => (id === going ? null : id))(askedFor());

  const story = {
    /** What a player does, in a pane too. */
    say: (name) => ask(`Toma says ${name}.`),
    endAct: () => ask('Toma ends Act.'),
    giveUp: () => ask('Toma gives up.'),
    /** The lines on offer now, as sentences. */
    lines: () => link.state.lines.map(({ name, text }) => sentence({ subject: name, verb: 'has', object: 'Text', value: text })).join('\n'),
    /** The act (docs/STORY.md part 9.4): where it is. */
    act: () => link.state.act,
    /** The id of the place he is asked to go to, or null. */
    pending,
    /** Go there → whether there was a place to go to. */
    accept() {
      const id = pending();
      if (!id) return false;
      going = id;
      prompt();
      game.scenes.goTo(id).catch((err) => {
        going = null;
        prompt();
        console.warn(`[ttg] story: going to "${id}" failed`, err);
      });
      return true;
    },
    decline: () => ask('Toma stays.'),
    /** Nothing of what was said stays on the screen: part of the scene's reset. */
    clear() {
      going = null;
      view.clear();
    },
    /** Once a frame, after everything that can happen in it. */
    update(dt) {
      prompt();
      view.update(dt);
      actView.update(link.state.act);
      panel?.update(dt);
    },
    ...(play && textOf()),
  };

  const view = createWindow(game, access, { lines: () => link.state.lines, say: story.say, accept: story.accept, stay: story.decline });
  const actView = createActView(game, access, story);
  const panel = play && createPanel(game, story);

  function prompt() {
    const id = pending();
    if (id === shown) return;
    shown = id;
    view.prompt(id);
  }
  /** The lines the story has, on offer or not: without any there is no window. */
  const review = () => view.setAvailable(link.state.story?.lines > 0);

  let had = link.state.story !== null;
  const phaseOf = ({ act: { phase, story: name } }) => JSON.stringify([phase, name]);
  let told = phaseOf(link.state);
  link.on(() => {
    const { state } = link;
    if (!state.asked) going = null;
    // Taken away: nothing of it stays on the screen.
    if (had && !state.story) view.clear();
    had = state.story !== null;
    prompt();
    review();
    panel?.refresh();
    if (phaseOf(state) === told) return;
    told = phaseOf(state);
    game.events.emit('story:act', { phase: state.act.phase, story: state.act.story });
  });
  game.events.on('lang', review);
  game.events.on('story:say', view.said);
  // On the way he went elsewhere: it asks again.
  game.events.on('scene', ({ id }) => id !== going && (going = null));
  prompt();
  review();
  return story;

  /** What only the page that holds the game can do to its text. Every change of it is a turn, which all views hear. */
  function textOf() {
    const { engine } = play;
    const change = (name, fn) => {
      game.say.flush();
      return play.apply(name, fn);
    };
    return {
      /** A sentence or more, into the story; with no story, plain facts are said as a rule says them. */
      tell(text, options) {
        game.say.flush();
        return { refused: [], ...play.tell(text, options) };
      },
      /** A story in the place of the one there was; '' takes it away. What was played stays. */
      load(text) {
        game.say.flush();
        const before = going;
        going = null; // where the story before it wanted him
        const answer = { refused: [], ...(text.trim() ? play.open(text) : play.close()) };
        if (!answer.ok) going = before;
        return answer;
      },
      forget: (text, options) => change('forget', () => engine.forget(text, options)),
      move: (name, place) => change('move', () => engine.move(name, place)),
      remove: (name) => change('remove', () => engine.remove(name)),
      ask(text) {
        game.say.flush();
        return engine.ask(text);
      },
      layers: () => engine.layers().filter(({ kind }) => kind !== 'ground'),
      export: () => engine.export({ own: true }),
      report: engine.report,
      words: engine.words,
      stories: engine.stories,
      begin: (name) => change('begin', () => engine.begin(name)),
      resolve: () => change('resolve', () => engine.resolve()),
      tick: (name, done) => change('tick', () => engine.tick(name, done)),
      rollback: (to) => change('back', () => engine.rollback(to)),
      why: engine.why,
      /** The stories that come with the game, as text to `load`, by name. */
      texts: stories,
      /** On to the next period of the day; from the night, to the dawn that follows. */
      nextPeriod() {
        const { at } = clock.periods[(clock.periods.findIndex(({ id }) => id === clock.period()) + 1) % clock.periods.length];
        const now = clock.now();
        const then = new Date(now);
        then.setHours(...at, 0, 0);
        if (then <= now) then.setDate(then.getDate() + 1);
        clock.set(then);
      },
      /** What was played is forgotten ('played'), or what happened ('session'); the story and the time stay. */
      reset: (what) =>
        change('reset', () => {
          const now = play.now();
          engine.reset(what);
          play.setClock(now);
          return { ok: true, happened: engine.update() };
        }),
    };
  }
}
