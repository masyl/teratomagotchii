/**
 * What the 3D shows of the game (docs/VIEWS.md part 6): every turn, whoever asked for it, goes to the packages that show it. The story's window, the
 * act and the button that asks are drawn by src/story/ from the same link.
 */
import { is } from '../../game/read.js';

/** Turns after which the picture is compared with the game anew. */
const ANEW = ['open', 'close', 'reset', 'back'];

/** say: what the 3D says (say.js) → { off(), begin() } */
export function createFollow(game, say) {
  const { link, room, sound, scenes, gotchii, events, desk, props, bed, dial } = game;

  function lights(state) {
    for (const [name, thing] of [['lamp', 'Lamp'], ['bulb', 'Bulb'], ['nightstand', 'Nightstand Lamp'], ['daylight', 'Daylight']]) if (room.lights.get(name) !== is(state, `${thing} is On`)) room.lights.set(name, !room.lights.get(name));
    room.telly.set(is(state, 'Television is On'));
    if (sound.radio.on !== is(state, 'Radio is On')) sound.radio.set(!sound.radio.on);
  }

  function carryOut(moment) {
    const way = /^Toma looks (Left|Right|Front)\.$/.exec(moment)?.[1].toLowerCase();
    if (way && scenes.current.def.looks?.[way]) scenes.look(way).catch((err) => console.warn(`[ttg] look "${way}" failed`, err));
    if (moment === 'Gotchii goes Home.') gotchii.goHome();
  }

  function hear(turn) {
    const { ok, kind, sentence, arg, moments, telling } = turn;
    if (!ok) return void (props.hear(turn), bed.hear(turn));
    // Another turn may have come of this one already: what is so is read as it is by now.
    const { state } = link;
    const isAnew = kind === 'control' && ANEW.includes(sentence);
    if (isAnew) [props, bed, game.lies].forEach((each) => each.anew());
    if (isAnew && sentence === 'reset' && arg === 'gotchii') say.quietly(() => game.reset.show.gotchii());
    if (isAnew && sentence === 'reset' && ['scene', 'room'].includes(arg)) say.quietly(() => game.reset.show.scene());
    if (isAnew) desk.anew();
    say.quietly(() => lights(state));
    dial.follow(isAnew);
    desk.follow(turn);
    props.hear(turn);
    bed.hear(turn);
    game.kit.hear();
    game.litter.hear();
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
      say.quietly(() => lights(link.state));
      dial.begin();
    },
  };
}
