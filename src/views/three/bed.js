/**
 * The bed in the 3D (docs/VIEWS.md parts 6 and 10.2): how its things are to Gotchii. That the blanket is around him, and which of its ends are tucked in, the
 * game says, whoever did it; how it lies there, over his head or over all of him, is the picture's own. A hand that lays it on him or pats an end in says a
 * sentence (props.js); what the picture does by itself is said as it is: he has a hat on, so the blanket finds no hold.
 */
import { is } from '../../game/read.js';
import { nameOf } from './names.js';

export function createBed(game) {
  const { link, events, objects, scenes, gotchii, props, say } = game;
  let isReady = false;
  /** What the game has of it, as far as the picture knows. */
  let known = '';
  /** The game changed while the picture was at another place, or a close-up over the room. */
  let isLate = false;
  /** For the checks and to show someone: ?tucked=1, both ends go in as soon as it is on him, until he is lifted out of it, or a reset. */
  let isAsked = new URLSearchParams(location.search).get('tucked') === '1';

  const set = (text) => link.control('set', text).then(({ ok, why }) => ok || console.warn(`[ttg] the game did not take \`${text}\`: ${why}`));
  const blanket = () => objects.get?.('blanket');
  const isAway = () => Boolean(game.closeups?.current) || nameOf(scenes.current.id) !== link.state.here;

  /** What is so of the blanket in the picture. */
  function picture() {
    const it = blanket();
    const isOn = Boolean(it.slot?.startsWith('gotchii.'));
    const [left, right] = isOn ? it.ends() : [false, false];
    return { 'Blanket is on Gotchii': isOn, 'Left End is Tucked': left, 'Right End is Tucked': right };
  }
  const saidOf = (facts) => Object.entries(facts).map(([fact, so]) => `${so ? fact : fact.replace(' is ', ' is not ')}.`).join(' ');

  /** As the game has it. */
  function show() {
    isLate = isAway();
    const it = blanket();
    if (isLate || !it?.ends || props.isAsked('blanket')) return;
    const { state } = link;
    const ends = ['Left', 'Right'].map((side) => is(state, `${side} End is Tucked`));
    say.quietly(() => {
      const slot = slotOf('blanket');
      // Over all of him there are no ends to tuck in.
      const lies = slot === null ? it.slot : it.slot?.startsWith('gotchii.') && !(it.slot === 'gotchii.cover' && ends.some(Boolean)) ? slot : null;
      if (!it.heldBy.length && lies !== slot) objects.lieAt('blanket', scenes.current.id, { slot });
      it.tuck(slot ? ends : [false, false]);
    });
    known = saidOf(Object.fromEntries(Object.keys(picture()).map((fact) => [fact, is(state, fact)])));
  }
  /** Where on him a thing lies by the word of the game: a slot, or null. */
  function slotOf(id) {
    if (id !== 'blanket' || !is(link.state, 'Blanket is on Gotchii')) return null;
    return gotchii.flipped ? 'gotchii.cover' : 'gotchii.top';
  }

  /** The picture is another by itself, or cannot be as the game has it: then that is so. */
  function heed() {
    const it = blanket();
    if (!it?.ends || it.heldBy.length || props.isAsked('blanket')) return;
    const now = saidOf(picture());
    if (now === known) return;
    known = now;
    set(now);
  }

  events.on('act', ({ id, what, side }) => {
    if (id !== 'blanket' || !isReady || say.isQuiet) return;
    if (what === 'tuck') props.does('blanket', `Toma tucks Blanket at ${side === 'left' ? 'Left' : 'Right'}.`);
    if (what === 'loose') isAsked = false;
  });

  return {
    /** As the game is found, once the packages have their records back. */
    begin() {
      isReady = true;
      show();
    },
    slotOf,
    /** The sentence for letting go of a thing, when it was put to use by that; or null: it is only put down. */
    letGo: (it) => (it.id === 'blanket' && it.slot?.startsWith('gotchii.') ? 'Toma puts Blanket on Gotchii.' : null),
    /** Every turn, whoever asked for it. */
    hear: () => isReady && show(),
    /** The game has begun anew, or went back. */
    anew: () => void (isAsked = false),
    /** Once a frame, after everything that can happen in it. */
    update() {
      if (!isReady) return;
      if (isLate) show();
      if (isLate || isAway()) return;
      heed();
      if (isAsked && is(link.state, 'Blanket is on Gotchii') && !is(link.state, 'Gotchii is Tucked In')) set('Left End is Tucked. Right End is Tucked.');
    },
  };
}
