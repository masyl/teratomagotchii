/**
 * The things that a hand takes in the text too (docs/VIEWS.md parts 5.3 and 6): the sponge, the towel, the brush and the spoon, and those of the bed (how they are to him, and what they do: bed.js). What a hand does with one in the 3D is
 * a sentence (`Toma takes Sponge.`, `Toma dips Sponge in Basin.`, `Toma puts Sponge on Desk.`), and who holds it, at which place it lies, whether it is wet or full is as
 * the game says, whoever did it. Where on the table it lies, and in which slot: lies.js.
 *
 * The picture goes first: a hand closes at once, the sentence is said at the end of the frame. Until the answer is there, that thing is left as it is; then
 * it is put where the game has it, which is where it is already, but when the game said no.
 */
import { PHOTO_NAMES } from '../../game/photos.js';
import { can, is, value, where } from '../../game/read.js';
import { clamp } from '../../util/math.js';
import { nameOf } from './names.js';

export const PROPS = ['sponge', 'towel', 'brush', 'spoon', 'blanket', 'bottle', 'rabbit', 'musicbox', 'flashlight', 'hat', 'sock',
  'mister', 'handfan', 'magnifier', 'globe', 'comb', 'scissors', 'camera', 'ball', 'markers', 'paper', 'controller', 'controller-2', 'basin', 'bowl', 'jar', 'pillow',
  // Those that the camera made (tools.js has what is on them).
  ...PHOTO_NAMES.map((_, i) => `photo-${i + 1}`)];
/** So many washes are in a sponge. */
const WATER = 4;
/** While it is wet at all it looks it. */
const DAMP = 0.05;

export function createProps(game) {
  const { link, events, objects, controls, scenes, slots, say } = game;
  let isReady = false;
  /** What was done since the last frame, and what was asked and has no answer yet: [{ id, sentence, hand, sides, isTried }]. */
  let deeds = [];
  let asks = [];
  /** Those in a hand of the picture. */
  const held = new Set();
  /** Where each was when the picture and the game last agreed: a hand, 'both', or a place. */
  const seen = new Map();
  /** Those that could not be shown as the game had them. */
  const sentHome = new Set();
  /** Those of which the game was told where they are, and has not answered yet: until then the picture is right. */
  const toldOf = new Map();
  /** Those that were in the game at some time; and whether the picture is compared with it for the first time. */
  const inGame = new Set();
  let isFound = false;
  /** The game changed while a close-up was over the room. */
  let isLate = false;

  const isOurs = (id) => isReady && PROPS.includes(id);
  const idOfPlace = (name) => scenes.list().find((id) => nameOf(id) === name) ?? null;
  const set = (text) => link.control('set', text).then(({ ok, why }) => ok || console.warn(`[ttg] the game did not take \`${text}\`: ${why}`));

  /** Where it is in the picture. */
  function stands(id) {
    if (!isMade(id)) return null;
    const { length, 0: side } = objects.get(id)?.heldBy ?? [];
    return length ? (length === 1 ? side : 'both') : (objects.placeOf?.(id) ?? scenes.current.id);
  }

  /** Whether there is such a thing in the picture: a photo is there once it was taken. */
  const isMade = (id) => objects.isThere?.(id) ?? true;

  // ─── What is done ───

  const does = (id, sentence, more = {}) => void deeds.push({ id, sentence, hand: null, sides: [], ...more });
  const takes = (id, sides, more) => does(id, `Toma takes ${nameOf(id)}.`, { hand: sides.length === 1 ? sides[0] : null, sides: [...sides], ...more });
  const dips = (id, into) => does(id, `Toma dips ${nameOf(id)} in ${nameOf(into)}.`);

  /** Something comes of it when it goes into the water: the ball only floats there. */
  const isDipped = (it) => it?.def?.takes !== null;

  events.on('grab', ({ id, sides }) => {
    // From two hands into one of them: no deed.
    if (!isOurs(id) || held.has(id)) return;
    held.add(id);
    if (!say.isQuiet) takes(id, sides);
  });
  events.on('release', ({ id }) => {
    if (!isOurs(id)) return;
    held.delete(id);
    if (say.isQuiet) return;
    // Laid into the water, or the mush: it goes in while he holds it still.
    const it = objects.get(id);
    if (it?.slot && !it.dipped && isDipped(it) && slots.fitOf(it, it.slot)?.content) dips(id, slots.hostOf(it).id);
    does(id, game.bed.letGo(it) ?? `Toma puts ${nameOf(id)} on ${nameOf(scenes.current.id)}.`, { at: game.lies.at(id) });
  });
  events.on('dip', ({ id, into, dipped }) => dipped && held.has(id) && isOurs(id) && isDipped(objects.get(id)) && !say.isQuiet && dips(id, into));
  // Everything back by itself, and not because the game began anew: a check does that.
  events.on('objects:reset', () => {
    if (!isReady || say.isQuiet) return;
    const wrong = [['Sponge is Wet', 'Sponge is not Wet, has Water 0.'], ['Spoon is Loaded', 'Spoon is not Loaded.'], ['Pillow is Standing', 'Pillow is not Standing. Pillow is not at Gotchii.']].filter(([fact]) => is(link.state, fact));
    if (wrong.length) set(wrong.map(([, text]) => text).join(' '));
  });

  /** Says what was done. (say.js calls it, after what is only so in the picture.) */
  function tell() {
    const done = deeds;
    deeds = [];
    asks.push(...done);
    for (const { sentence, hand, at } of done) link.do(sentence, { hand, at });
  }

  // ─── What is so ───

  /** Where it goes at this place: on him or beside him, where the list has it, or, {}, where it belongs. */
  function placeAt(id) {
    const his = game.bed.placeOf(id);
    const lies = his.slot === undefined && game.lies.of(id);
    if (!lies) return his;
    const it = objects.get(id);
    return lies.slot && it && slots.open(it, lies.slot) ? { slot: lies.slot } : { near: { x: lies.x, z: lies.z, yaw: lies.yaw } };
  }

  /** One of them as the game has it. */
  function show(id) {
    if (toldOf.has(id) || [...asks, ...deeds].some((each) => each.id === id)) return;
    const at = where(link.state, nameOf(id));
    // Torn in another view.
    if (!at && id.startsWith('photo-')) {
      held.delete(id);
      seen.set(id, null);
      // One that the game never had is no photo of the game: it hangs in the museum.
      return void (isMade(id) && (isFound || inGame.has(id)) && objects.discard?.(id));
    }
    inGame.add(id);
    const now = stands(id);
    const inHand = held.has(id);
    // What he wears goes with him, in the picture too: until that is where the game has him it is left as it is.
    if (at?.spot && !inHand && game.bed.isWorn(id) && idOfPlace(at.spot) !== scenes.current.id) return void (isLate = true);
    if (at?.hand) {
      if (now !== at.hand && now !== 'both') {
        if (!objects.list.some((it) => it.id === id)) objects.lieAt?.(id, scenes.current.id);
        controls.entrust?.(objects.get(id), at.hand);
      }
    } else if (at) {
      const place = idOfPlace(at.spot);
      if (place && (inHand || now !== place)) objects.lieAt?.(id, place, placeAt(id));
    } else if (inHand) controls.drop(now === 'both' ? 'left' : now, { force: true });
    seen.set(id, stands(id));
  }
  /** One that cannot be shown as the game has it goes to its own place, in the picture and in the game, once: a saved game never keeps the page from starting. */
  function showOrSendHome(id) {
    try {
      show(id);
    } catch (err) {
      console.warn(`[ttg] "${id}" cannot be shown as the game has it${sentHome.has(id) ? '' : ', it goes to its own place'}:`, err);
      if (sentHome.has(id) || !objects.homeOf) return;
      sentHome.add(id);
      const home = objects.homeOf(id);
      try {
        objects.lieAt(id, home);
      } catch (again) {
        console.warn(`[ttg] "${id}" finds no place in the picture:`, again);
      }
      const at = where(link.state, nameOf(id));
      if (at?.hand || at?.spot !== nameOf(home)) set(`${at?.hand ? `Toma does not hold ${nameOf(id)}. ` : ''}${nameOf(id)} is on ${nameOf(home)}.`);
    }
  }
  function showAll() {
    // In a close-up the hands hold nothing.
    isLate = Boolean(game.closeups?.current);
    if (!isLate) say.quietly(() => PROPS.filter((id) => at(id)).forEach(showOrSendHome));
    fill();
  }
  /** Whether there is such a thing in the picture, here or elsewhere. (With the stand-in of the objects there are two of them.) */
  const at = (id) => Boolean(objects.get(id) ?? objects.lieAt);

  /** How wet and how full they look: with the wash that is under way. */
  function fill() {
    const { state } = link;
    const water = (value(state, 'Sponge', 'Water') ?? 0) - (game.desk?.washing ?? 0);
    objects.fill?.('sponge', is(state, 'Sponge is Wet') ? Math.min(1, Math.max(DAMP, water / WATER)) : 0);
    objects.fill?.('spoon', is(state, 'Spoon is Loaded') ? 1 : 0);
  }

  function tells(id, text) {
    toldOf.set(id, (toldOf.get(id) ?? 0) + 1);
    set(text).then(() => (toldOf.get(id) > 1 ? toldOf.set(id, toldOf.get(id) - 1) : toldOf.delete(id)));
  }
  /** The picture moved one by itself: it went along in the bowl, found no room and went home, or went from two hands into one. Then that is so. */
  function heed(id) {
    if ([...asks, ...deeds].some((each) => each.id === id)) return;
    const now = stands(id);
    if (now === null || now === seen.get(id)) return;
    seen.set(id, now);
    const name = nameOf(id);
    const was = where(link.state, name);
    const hands = { left: 'Left Hand', right: 'Right Hand' };
    if (now === 'both') return;
    if (hands[now]) {
      if (was?.hand && was.hand !== now) tells(id, `${hands[was.hand]} does not hold ${name}. ${hands[now]} holds ${name}.`);
    } else if (was?.spot !== nameOf(now)) tells(id, `${was?.hand ? `Toma does not hold ${name}. ` : ''}${name} is on ${nameOf(now)}.`);
  }

  return {
    /** As the game is found, once the packages have their records back. */
    begin() {
      isReady = true;
      // What the address asked for lies here now: that is so in the game too.
      const asked = (game.settings?.get('spawn') ?? []).filter((id) => PROPS.includes(id) && objects.homeOf?.(id) !== scenes.current.id && !where(link.state, nameOf(id))?.hand && objects.list.some((it) => it.id === id && !it.heldBy.length) && where(link.state, nameOf(id))?.spot !== nameOf(scenes.current.id));
      if (asked.length) set(asked.map((id) => `${nameOf(id)} is on ${nameOf(scenes.current.id)}.`).join(' '));
      isFound = true;
      showAll();
      isFound = false;
    },
    tell,
    /** Something else is done with one of them: said after what was done before it. */
    does,
    /** The game is told of it another way, and the picture is right until it has answered. */
    waitsFor(id, answer) {
      inGame.add(id);
      toldOf.set(id, (toldOf.get(id) ?? 0) + 1);
      return answer.then((turn) => (toldOf.get(id) > 1 ? toldOf.set(id, toldOf.get(id) - 1) : toldOf.delete(id), turn));
    },
    /** It is gone for good. */
    gone(id) {
      inGame.delete(id);
      held.delete(id);
      seen.set(id, null);
    },
    /** Whether something was done with it that has no answer yet. */
    isAsked: (id) => [...asks, ...deeds].some((each) => each.id === id),
    get isWaiting() {
      return deeds.length > 0;
    },
    /**
     * Whether a hand may close on it. When the game says no it is asked all the same, for its words; should it say yes by then, the thing comes into the hand.
     */
    mayTake(it, sides) {
      // What came out of the pocket goes back there for it.
      game.kit.makeWay();
      // Tried here while its own place is not built: then this is where it is.
      const there = isOurs(it.id) ? where(link.state, nameOf(it.id))?.spot : null;
      if (there && idOfPlace(there) === null) tells(it.id, `${nameOf(it.id)} is on ${nameOf(scenes.current.id)}.`);
      if (!isOurs(it.id) || toldOf.has(it.id) || (can(link.state, `Toma takes ${nameOf(it.id)}.`) && !(sides.length === 1 && link.state.hands[sides[0]]))) return true;
      takes(it.id, sides, { isTried: true });
      return false;
    },
    /** Every turn, whoever asked for it, also one that was refused. */
    hear({ kind, ok, sentence, refusal }) {
      if (!isReady) return;
      const mine = kind === 'do' ? asks.find((each) => each.sentence === sentence) : null;
      if (mine) asks = asks.filter((each) => each !== mine);
      if (mine && !ok) {
        if (!mine.isTried && mine.sides.length) controls.refuse?.(objects.get(mine.id), mine.sides, 'told');
        if (refusal) events.emit('story:say', { who: 'Toma', text: refusal });
      }
      if (mine || ok) showAll();
    },
    /** The sponge got wet, and not from the basin (the mister, which the text does not have): so much of what it can hold, 0..1, and enough for a wash. */
    soak(share) {
      const water = clamp( (value(link.state, 'Sponge', 'Water') ?? 0) + share * WATER, 1, WATER);
      set(`Sponge is Wet, has Water ${+water.toFixed(2)}.`);
    },
    /** The game has begun anew, or went back: nothing is in the middle of anything. */
    anew() {
      deeds = [];
      asks = [];
    },
    /** Once a frame, after everything that can happen in it. */
    update() {
      if (!isReady) return;
      if (deeds.length) say.flush();
      if (isLate && !game.closeups?.current) showAll();
      if (!isLate) PROPS.filter(at).forEach(heed);
      fill();
    },
  };
}
