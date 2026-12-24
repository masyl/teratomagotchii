/**
 * What the 3D shows of the game (docs/VIEWS.md part 6): every turn, whoever asked for it, goes to the packages that show it. The story's window, the
 * act and the button that asks are drawn by src/story/ from the same link.
 */
import { is, value } from '../../game/read.js';

/** Turns after which the picture is compared with the game anew. */
const ANEW = ['open', 'close', 'reset', 'back'];

/** say: what the 3D says (say.js) → { off(), begin() } */
export function createFollow(game, say) {
  const { link, clock, room, sound, scenes, gotchii, events, settings } = game;

  function lights(state) {
    for (const [name, thing] of [['lamp', 'Lamp'], ['bulb', 'Bulb']]) if (room.lights.get(name) !== is(state, `${thing} is On`)) room.lights.set(name, !room.lights.get(name));
    if (sound.radio.on !== is(state, 'Radio is On')) sound.radio.set(!sound.radio.on);
  }

  /** While a story is loaded the game says what time it is, and it stands still. Without one the 3D's clock runs, and is put where somebody else put the game's. */
  function time(state, isPut) {
    if ((state.story || isPut) && say.clockMinute() !== say.gameMinute(state)) clock.set(new Date(say.gameMinute(state) * 60000));
    clock.hold(state.story !== null);
  }

  let isPaced = false;
  /** How fast he changes by himself: as a story says it, not at all under one that says nothing, and else as ever; a terminal's game does that itself. */
  function pace(state) {
    const said = value(state, 'Gotchii', 'Pace');
    gotchii.drift = said === undefined ? Number(!state.story && !settings.get('link')) : Number(said > 0);
    if (said !== undefined) gotchii.timeScale = Math.max(0, said);
    else if (isPaced) gotchii.timeScale = 1;
    isPaced = said !== undefined;
  }

  function carryOut(moment) {
    const way = /^Toma looks (Left|Right|Front)\.$/.exec(moment)?.[1].toLowerCase();
    if (way && scenes.current.def.looks?.[way]) scenes.look(way).catch((err) => console.warn(`[ttg] look "${way}" failed`, err));
    if (moment === 'Gotchii goes Home.') gotchii.goHome();
  }

  function hear(turn) {
    const { ok, kind, sentence, arg, moments, telling, changed } = turn;
    if (!ok) return;
    // Another turn may have come of this one already: what is so is read as it is by now.
    const { state } = link;
    const isAnew = kind === 'control' && ANEW.includes(sentence);
    if (isAnew && sentence === 'reset' && arg === 'gotchii') say.quietly(() => game.reset.show.gotchii());
    if (isAnew && sentence === 'reset' && arg !== 'gotchii') {
      if (arg === 'scene') say.quietly(() => game.reset.show.scene());
      say.keep();
    }
    say.quietly(() => {
      lights(state);
      time(state, sentence !== 'pulse' && changed.some(({ was, now }) => /^Clock has/.test(was ?? now)));
    });
    pace(state);
    say.follow(state);
    game.places.follow(state);
    if (isAnew) {
      say.again();
      say.flush();
    }
    for (const moment of moments) carryOut(moment);
    for (const { kind: what, who, by, text } of telling) if (what === 'said' || by) events.emit('story:say', { who: who ?? by, text });
  }

  return {
    off: link.on(hear),
    /** As the game is found, before the first frame. */
    begin() {
      const { state } = link;
      say.quietly(() => {
        lights(state);
        if (state.story) time(state, false);
      });
      pace(state);
    },
  };
}
