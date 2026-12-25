/**
 * What comes out of Toma's pocket for one job, in the 3D (docs/VIEWS.md part 6; src/story/world/kit.story): the razor, the two creams, a water tattoo on its way onto Gotchii. The game
 * has which one is in which hand, whoever took it or put it away; what is done with it is src/objects/hairTools.js and tattoos/.
 */
const NAMES = { razor: 'Razor', cream: 'Cream', remover: 'Remover', tattoopaper: 'Water Tattoo', tattoosponge: 'Water Tattoo', tattoopull: 'Water Tattoo' };
export const TOOLS = [...new Set(Object.values(NAMES))];
/** Its name in the game: a water tattoo is one thing, whichever of the three the hand works with. */
export const kitOf = (id) => NAMES[id] ?? null;

export function createKit(game) {
  const { link, objects, say } = game;
  let isReady = false;
  /** The game is told of the picture, and has not answered yet. */
  let waits = 0;
  /** What the picture had when the two were last the same: another one since is news of the picture. */
  let known = null;
  /** In a close-up the hands hold nothing. */
  const isAway = () => Boolean(game.closeups?.current);

  const boxes = () => [objects.hairTools, objects.tattooTools].filter(Boolean);
  /** What a hand has, 'right Razor', in the picture; or null. */
  function shown() {
    for (const box of boxes()) {
      const [side] = (box.current && box.all[box.current].heldBy) || [];
      if (side) return `${side} ${kitOf(box.current)}`;
    }
    return null;
  }
  /** And in the game. */
  const had = () => Object.entries(link.state.hands).filter(([, thing]) => TOOLS.includes(thing)).map(([side, thing]) => `${side} ${thing}`)[0] ?? null;
  const thingOf = (key) => key.slice(key.indexOf(' ') + 1);

  function set(text) {
    waits += 1;
    link.control('set', text).then(({ ok, why }) => {
      waits -= 1;
      if (!ok) console.warn(`[ttg] the game did not take \`${text}\`: ${why}`);
    });
  }
  /** Into that hand: `holds` alone picks one by itself. */
  function comes(key) {
    const [mine, other] = key.startsWith('left') ? ['Left Hand', 'Right Hand'] : ['Right Hand', 'Left Hand'];
    set(`Toma holds ${thingOf(key)}. ${other} does not hold ${thingOf(key)}. ${mine} holds ${thingOf(key)}.`);
  }
  const goes = (key) => set(`Toma does not hold ${thingOf(key)}.`);

  /** The picture has another one in the hand than the game: that is so. `between`: what is said of the other things, after this one is gone and before that one comes. */
  function tell(between = () => {}) {
    const now = isReady && !isAway() ? shown() : known;
    const isNews = now !== known;
    const was = isNews && had();
    if (was && was !== now) goes(was);
    between();
    known = now;
    if (isNews && now && had() !== now) comes(now);
  }

  /** The hands as the game has them, unless there is news of the picture. */
  function show() {
    if (!isReady || waits || isAway()) return;
    const [now, was] = [shown(), had()];
    if (now === was || now !== known) return;
    say.quietly(() => {
      if (!was) return void (objects.tattooTools?.current ? game.tattooing.stop() : boxes().forEach((box) => box.putAway()));
      const id = Object.keys(NAMES).find((one) => NAMES[one] === thingOf(was));
      // A tattoo that is not on him yet is begun anew, from the folder; and what no hand has room for goes back too.
      if (!objects.hairTools?.all[id] || game.gotchii.groom?.why || !objects.hairTools.take(id, was.split(' ')[0])) goes(was);
    });
    known = shown();
  }

  return {
    nameOf: kitOf,
    tell,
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
    /** Every turn, whoever asked for it. */
    hear: show,
    update: () => tell(),
  };
}
