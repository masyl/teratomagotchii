/**
 * What the pixel 3D had to itself before the game had it (docs/VIEWS.md part 6.6): once, for a game that was saved without it, its own records are told to the game as
 * plain facts. Each step is for one release; `OWNS` is how many of them a saved game has behind it. Pure.
 */

/** The names of the places by their ids in the 3D. */
export const PLACES = { desk: 'Desk', bed: 'Bed', window: 'Window', mirror: 'Mirror', floor: 'Floor' };

/** So many tufts of cut hair lie at a place at most. */
export const MOST_TUFTS = 24;

/** The notes from under the door, by what they say: `note.1` … `note.8` of the strings. */
export const MESSAGES = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'].map((n) => `Message ${n}`);

/** Where the record `objects` has each thing: [{ id, name of the place, isCarried, slot, own }]. */
function placed(objects) {
  if (!objects) return [];
  const { at = 'desk', elsewhere = {}, ...here } = objects;
  return Object.entries({ ...elsewhere, [at]: here }).flatMap(([place, things]) => (PLACES[place] ? Object.entries(things ?? {}).filter(([, entry]) => entry && typeof entry === 'object').map(([id, entry]) => ({ id, place: PLACES[place], isCarried: entry.carried === true, slot: entry.slot ?? null, own: entry.own ?? {} })) : []));
}
/** What is drawn on the paper there, or null. */
export const paperOf = (objects) => placed(objects).find(({ id }) => id === 'paper')?.own.marks ?? null;
/** The photos there: [{ n, place, own }]. */
export const photosOf = (objects) => placed(objects).flatMap(({ id, place, own }) => ((n) => (n ? [{ n: Number(n[1]), place, own }] : []))(/^photo-(\d+)$/.exec(id)));
/** One that lies where it does not belong, unless a hand has it. */
const lies = ({ place, isCarried }, name, isHeld) => (isHeld(name) ? [] : isCarried ? [`${name} is on ${place}.`] : []);

/** What a hand takes that is at home elsewhere than on the desk and the bed: what it is called, and where that is. */
const THINGS = {
  mister: ['Mister', 'Window'], handfan: ['Handfan', 'Window'], magnifier: ['Magnifier', 'Window'], globe: ['Globe', 'Window'],
  comb: ['Comb', 'Mirror'], scissors: ['Scissors', 'Mirror'], camera: ['Camera', 'Mirror'],
  ball: ['Ball', 'Floor'], markers: ['Markers', 'Floor'], paper: ['Paper', 'Floor'], controller: ['Controller', 'Floor'], 'controller-2': ['Controller Two', 'Floor'],
};

const COLOURS = ['blue', 'red', 'green', 'black'];

const STEPS = [
  /** What he wears, and how warm he is. (The ink: ink.js.) */
  ({ gotchii, objects }, isHeld) => {
    const said = [];
    const heat = gotchii?.heat;
    if (typeof heat === 'number' && heat > 0 && heat <= 1) said.push(`Gotchii has Warmth ${Math.round(heat * 100) / 100}.`);
    for (const thing of placed(objects)) {
      const name = { hat: 'Hat', sock: 'Sock' }[thing.id];
      if (!name) continue;
      if (isHeld(name)) said.push(`${name} is not on Mirror.`);
      else if (/^gotchii\.(hat|eyes|sock|bag)$/.test(thing.slot ?? '')) said.push(`${name} is on Gotchii.${thing.slot === 'gotchii.eyes' ? ' Hat is Pulled Down.' : ''}`);
      else said.push(...lies(thing, name, isHeld));
      if (thing.id === 'hat' && thing.own.holed) said.push('Hat is Cut.');
    }
    return said;
  },
  /** What a hand takes at the mirror, at the window and on the rug: where each is. */
  ({ objects }, isHeld) => [
    ...Object.values(THINGS).filter(([name]) => isHeld(name)).map(([name, home]) => `${name} is not on ${home}.`),
    ...placed(objects).flatMap((thing) => (Object.hasOwn(THINGS, thing.id) ? lies(thing, THINGS[thing.id][0], isHeld) : [])),
  ],
  /** How some of them are: the fan, the comb, the markers. (The paper: sheet.js.) */
  ({ objects }) => placed(objects).flatMap(({ id, own }) => {
    if (id === 'handfan' && own.on) return ['Handfan is On.'];
    if (id === 'comb' && ['spike', 'flat'].includes(own.style)) return [`Comb has Style "${own.style}".`];
    return id === 'markers' && own.colour in COLOURS ? [`Markers has Colour "${COLOURS[own.colour]}".`] : [];
  }),
  /** Whether the pillow stands on its edge. */
  ({ objects }) => (placed(objects).some(({ id, own }) => id === 'pillow' && own.up === true) ? ['Pillow is Standing.'] : []),
  /** How much cut hair lies where. (Where each tuft lies stays in the record.) */
  ({ tufts }) => (tufts ? Object.entries({ ...tufts.elsewhere, [tufts.at]: tufts.here }).flatMap(([place, list]) => (PLACES[place] && Array.isArray(list) && list.length ? [`${PLACES[place]} has Tufts ${Math.min(MOST_TUFTS, list.length)}.`] : [])) : []),
  /** The notes from under the door. */
  ({ objects }) => placed(objects).flatMap(({ id, place, own }) => (/^note-\d$/.test(id) && MESSAGES[own.says - 1] ? [`${MESSAGES[own.says - 1]} is Delivered, has Place "${place}".`] : [])),
];
export const OWNS = STEPS.length;

/** before: { gotchii, objects }, the records; owns: how many steps are done; isHeld(name): whether a hand has it, as the game says. → sentences */
export const takenOver = (before, owns, isHeld) => (before ? STEPS.slice(owns).flatMap((step) => step(before, isHeld)) : []);
