/**
 * What is in Toma's hands in the 3D beside the things that lie about (props.js): what comes out of his pocket for one job (src/story/world/kit.story: the razor, the two creams, a water tattoo on its way
 * onto Gotchii), and Gotchii himself (lift.story). The game has which one is in which hand, whoever took it or put it away; what is done with a tool is src/objects/hairTools.js and tattoos/.
 */
import { is } from '../../game/read.js';

const NAMES = { razor: 'Razor', cream: 'Cream', remover: 'Remover', tattoopaper: 'Water Tattoo', tattoosponge: 'Water Tattoo', tattoopull: 'Water Tattoo' };
export const TOOLS = [...new Set(Object.values(NAMES))];
/** Its name in the game: a water tattoo is one thing, whichever of the three the hand works with. */
export const kitOf = (id) => NAMES[id] ?? null;

const sideOf = (key) => key.slice(0, key.indexOf(' '));
const thingOf = (key) => key.slice(key.indexOf(' ') + 1);

/**
 * One of these things that a hand can have, kept the same in the picture and in the game, as 'right Razor'. what: the names in the game; held(): [name, hands] of the picture, or null;
 * take(name, side) → whether the picture has it in that hand now; away(): out of the hands of the picture.
 */
function createHeld(game, { what, held, take, away }) {
  const { link, say } = game;
  let isReady = false;
  /** The game is told of the picture, and has not answered yet. */
  let waits = 0;
  /** What the picture had when the two were last the same: another one since is news of the picture. */
  let known = null;
  /** In a close-up the hands hold nothing. */
  const isAway = () => Boolean(game.closeups?.current);

  /** And in the game. */
  const had = () => Object.entries(link.state.hands).filter(([, thing]) => what.includes(thing)).map(([side, thing]) => `${side} ${thing}`)[0] ?? null;
  function shown() {
    const [name, hands = []] = held() ?? [];
    if (!hands.length) return null;
    // What two hands hold the text has in one of them.
    return `${hands.length === 1 ? hands[0] : ((was) => (was ? sideOf(was) : 'right'))(known ?? had())} ${name}`;
  }

  function set(text) {
    waits += 1;
    link.control('set', text).then(({ ok, why }) => {
      waits -= 1;
      if (!ok) console.warn(`[ttg] the game did not take \`${text}\`: ${why}`);
    });
  }
  /** Into that hand: `holds` alone picks one by itself. */
  function comes(key) {
    const [mine, other] = sideOf(key) === 'left' ? ['Left Hand', 'Right Hand'] : ['Right Hand', 'Left Hand'];
    set(`Toma holds ${thingOf(key)}. ${other} does not hold ${thingOf(key)}. ${mine} holds ${thingOf(key)}.`);
  }
  const goes = (key) => set(`Toma does not hold ${thingOf(key)}.`);

  /** The hands as the game has them, unless there is news of the picture. */
  function show() {
    if (!isReady || waits || isAway()) return;
    const [now, was] = [shown(), had()];
    if (now === was || now !== known) return;
    say.quietly(() => {
      if (!was) away();
      else if (!take(thingOf(was), sideOf(was))) goes(was);
    });
    known = shown();
  }

  return {
    /** The picture has another one in the hand than the game: that is so. `between`: what is said of the other things, after this one is gone and before that one comes. */
    tell(between = () => {}) {
      const now = isReady && !isAway() ? shown() : known;
      const isNews = now !== known;
      const was = isNews && had();
      if (was && (!now || thingOf(was) !== thingOf(now))) goes(was);
      between();
      known = now;
      if (isNews && now && had() !== now) comes(now);
    },
    /** As the game is found, once the packages have their records back. */
    begin() {
      isReady = true;
      show();
    },
    /** Something else is taken: it is back in the pocket before that. */
    makeWay() {
      const was = isReady && had();
      if (!was) return;
      goes(was);
      known = null;
    },
    hear: show,
  };
}

export function createKit(game) {
  const { objects, controls, interactables } = game;
  const boxes = () => [objects.hairTools, objects.tattooTools].filter(Boolean);
  const tools = createHeld(game, {
    what: TOOLS,
    held() {
      const box = boxes().find(({ current }) => current);
      return box ? [kitOf(box.current), box.all[box.current].heldBy] : null;
    },
    away: () => (objects.tattooTools?.current ? game.tattooing.stop() : boxes().forEach((box) => box.putAway())),
    // A tattoo that is not on him yet is begun anew, from the folder; and what no hand has room for goes back too.
    take(name, side) {
      const id = Object.keys(NAMES).find((one) => NAMES[one] === name);
      return Boolean(objects.hairTools?.all[id]) && !game.gotchii.groom?.why && objects.hairTools.take(id, side);
    },
  });
  const him = () => interactables.get('gotchii');
  const lifted = createHeld(game, {
    what: ['Gotchii'],
    held: () => (him()?.heldBy.length ? ['Gotchii', him().heldBy] : null),
    away() {
      const isOnPillow = is(game.link.state, 'Gotchii is on Pillow') && game.slots.open(him(), 'pillow.seat');
      controls.drop(him().heldBy[0], { force: true, ...(isOnPillow && { spot: { slot: 'pillow.seat' } }) });
    },
    take(_, side) {
      controls.entrust?.(him(), side);
      return Boolean(him()?.heldBy.length);
    },
  });
  const both = [tools, lifted];
  return {
    nameOf: kitOf,
    tell: (between) => tools.tell(() => lifted.tell(between)),
    begin: () => both.forEach((each) => each.begin()),
    makeWay: tools.makeWay,
    /** Every turn, whoever asked for it. */
    hear: () => both.forEach((each) => each.hear()),
    /** Once a frame, after everything that can happen in it. */
    update() {
      this.tell();
    },
  };
}
