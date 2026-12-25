/**
 * The bed in the 3D (docs/VIEWS.md parts 6 and 10.2), and what he wears: how those things are to Gotchii, and what they do. That the blanket is around him and which of its ends are
 * tucked in, that the bottle or the rabbit is beside him, that he sits on the pillow, that this stands on its edge and against him, that the music box plays and the flashlight is lit, that he has the hat on, or down over his eyes, or is in the sock: the game says so, whoever
 * did it. How it looks (over his head or over all of him, how far the spring is, where the light falls) is the picture's own.
 *
 * What a hand does with them is a sentence, said with those of the props (props.js). What the picture does by itself is said as it is: he was lifted away from
 * the rabbit, he has a hat on and the blanket finds no hold, the spring is down.
 */
import { is, value } from '../../game/read.js';
import { CARE } from '../../gotchii/careConfig.js';
import { nameOf } from './names.js';

/** So near, middle to middle, cm, is beside him: the same as what does him good there (gotchii/careConfig.js). */
const BESIDE = { bottle: 13, rabbit: 15 };
/** Where the bottle can be against him too. */
const AGAINST = ['gotchii.under', 'gotchii.pocket'];
/** What he wears: it goes with him from place to place. */
const CLOTHES = ['hat', 'sock'];
/** How much of the spring one winding is; and how often it plays on in the game after one (`Winding` in bed.story). */
const WINDING = { gives: 0.34, tunes: 4 };

export function createBed(game) {
  const { link, events, objects, scenes, gotchii, props, say, interactables } = game;
  const query = new URLSearchParams(location.search);
  let isReady = false;
  /** What the game has of each, as far as the picture knows. */
  const known = new Map();
  /** The game changed while the picture was at another place, or a close-up over the room. */
  let isLate = false;
  /** How far the spring of the music box was when it was last seen. */
  let spring = 0;
  /** The winding that was said is still going on. */
  let isWinding = false;
  /** For the checks and to show someone: ?tucked=1, both ends go in as soon as it is on him, until he is lifted out of it, or a reset. */
  let isAsked = query.get('tucked') === '1';

  const has = (fact) => is(link.state, fact);
  const set = (text) => link.control('set', text).then(({ ok, why }) => ok || console.warn(`[ttg] the game did not take \`${text}\`: ${why}`));
  const isAway = () => Boolean(game.closeups?.current) || nameOf(scenes.current.id) !== link.state.here;
  const him = () => interactables.get('gotchii');

  const isOnHim = (it) => Boolean(it.slot?.startsWith('gotchii.'));
  /** How he is in the sock: as in a costume, or as in a sleeping bag. */
  const inSock = () => (gotchii.flipped ? 'gotchii.bag' : 'gotchii.sock');
  /** The slot on him of what he wears, as the game has it; null: he does not. */
  function wornIn(id) {
    if (!CLOTHES.includes(id) || !has(`${nameOf(id)} is on Gotchii`)) return null;
    return id === 'sock' ? inSock() : has('Hat is Pulled Down') ? 'gotchii.eyes' : 'gotchii.hat';
  }

  /** Whether it is beside him where it lies, or would be at that spot. */
  function isBeside(id, spot = null) {
    const [it, his] = [objects.get(id), him()];
    if (!it || !his || his.heldBy.length || (!spot && it.heldBy.length)) return false;
    const slot = spot ? spot.slot : it.slot;
    if (slot) return id === 'bottle' && AGAINST.includes(slot);
    const [a, b] = [spot ?? it.spot ?? it.object3D.position, his.spot ?? his.object3D.position];
    return Math.hypot(a.x - b.x, a.z - b.z) < BESIDE[id];
  }
  /** A place on the table beside him: the first side where there is room near enough. */
  function besideHim(id) {
    const [it, his] = [objects.get(id), him()];
    if (!it || !his) return {};
    const { x, z } = his.spot ?? his.object3D.position;
    const sides = [[-1, 0.2], [1, 0.2], [-0.6, 0.8], [0.6, 0.8], [0, 1]].map(([dx, dz]) => ({ x: x + dx * (BESIDE[id] - 2), z: z + dz * (BESIDE[id] - 2) }));
    const near = sides.find((at) => ((spot) => spot && isBeside(id, spot))(game.placement.find(it, at)));
    return near ? { near } : {};
  }

  /** Whether the pillow, up on its edge, stands right against him where it is, or would at that spot. (As he feels it: gotchii/comfort.js.) */
  function isWall(spot = null) {
    const [it, his] = [objects.get('pillow'), him()];
    if (!it?.isUp?.() || !his || his.heldBy.length || (!spot && it.heldBy.length)) return false;
    const [a, b] = [spot ?? it.spot, his.spot];
    if (!a || !b) return false;
    const [dx, dz] = [a.x - b.x, a.z - b.z];
    const [far, off] = Math.abs(Math.sin(a.yaw ?? 0)) < 0.5 ? [dz, dx] : [dx, dz];
    return Math.abs(far) <= CARE.comfort.wall.near && Math.abs(off) <= CARE.comfort.wall.aside;
  }
  /** Where it can stand against him: behind him, or at a side; {}: nowhere. */
  function againstHim() {
    const [it, his] = [objects.get('pillow'), him()];
    if (!it || !his?.spot) return {};
    const { x, z } = his.spot;
    const near = [[0, -11.4, 0], [-11.4, 0, Math.PI / 2], [11.4, 0, Math.PI / 2]].map(([dx, dz, yaw]) => game.placement.find(it, { x: x + dx, z: z + dz, yaw })).find((spot) => spot && isWall(spot));
    return near ? { near } : {};
  }

  /** A thing of the picture: the facts of the game that it shows; `now`, which of them are so in the picture; `show`, as the game has it. */
  const company = (id) => ({
    facts: [`${nameOf(id)} is at Gotchii`],
    now: () => [isBeside(id)],
    show(it, [isThere]) {
      if (isThere && !it.heldBy.length && !isBeside(id)) objects.lieAt(id, scenes.current.id, besideHim(id));
    },
  });
  const THINGS = {
    blanket: {
      facts: ['Blanket is on Gotchii', 'Left End is Tucked', 'Right End is Tucked'],
      now: (it) => (it.slot?.startsWith('gotchii.') ? [true, ...it.ends()] : [false, false, false]),
      show(it, [isOn, ...ends]) {
        // Over all of him there are no ends to tuck in.
        const isAsSaid = isOn ? it.slot?.startsWith('gotchii.') && !(it.slot === 'gotchii.cover' && ends.some(Boolean)) && !(it.slot === 'gotchii.top' && has('Fort is Standing')) : !it.slot?.startsWith('gotchii.');
        if (!it.heldBy.length && !isAsSaid) objects.lieAt('blanket', scenes.current.id, { slot: isOn ? onHim() : null });
        it.tuck(isOn ? ends : [false, false]);
      },
    },
    bottle: company('bottle'),
    rabbit: company('rabbit'),
    pillow: {
      facts: ['Gotchii is on Pillow', 'Pillow is Standing', 'Pillow is at Gotchii'],
      now: (it) => [him()?.slot === 'pillow.seat', Boolean(it.isUp?.()), isWall()],
      show(it, [isOnIt, isUp, isAgainst]) {
        const his = him();
        if (it.isUp && it.isUp() !== isUp && !(isUp && his?.slot === 'pillow.seat')) {
          it.stand(isUp);
          // It takes other squares now.
          if (it.spot && !it.heldBy.length) objects.lieAt('pillow', scenes.current.id, { near: { ...it.spot } });
        }
        if (isAgainst && !it.heldBy.length && !isWall()) objects.lieAt('pillow', scenes.current.id, againstHim());
        if (!his || his.heldBy.length || isOnIt === (his.slot === 'pillow.seat')) return;
        // No room beside it (a full desk on a smaller screen): he stays on it, and the game is told (`heed`).
        if (!isOnIt) return void (game.placement.find(his, his.object3D.position) && his.stepOff());
        if (!it.heldBy.length && game.slots.open(his, 'pillow.seat')) his.onRelease({ spot: { slot: 'pillow.seat' } });
      },
    },
    musicbox: {
      facts: ['Musicbox is Wound', 'Musicbox is On', 'Musicbox is Running'],
      now(it) {
        const { wound, stopped } = it.spring();
        return [wound > 0, wound > 0 && !stopped, wound > 0 && !stopped];
      },
      // Here the spring goes down by the second, and not with what Toma does: one more thing that he does, should the 3D be gone, and it is down. (Letting it play on is a thing that he does.)
      more: ([isWound, isOn]) => (isWound ? ` Musicbox has Tunes ${isOn ? 1 : 2}.` : ''),
      show(it, [isWound, isOn, isRunning]) {
        const { wound, stopped, isTurning } = it.spring();
        if (isTurning) return;
        const left = isOn && !isRunning ? (WINDING.gives * Math.min(WINDING.tunes, value(link.state, 'Musicbox', 'Tunes') ?? 0)) / WINDING.tunes : 0;
        if (isWound !== wound > 0 || (isWound && isOn === stopped) || left > wound) it.run({ wound: isWound ? Math.max(wound, left) || WINDING.gives : 0, stopped: !isOn });
      },
    },
    hat: {
      facts: ['Hat is on Gotchii', 'Hat is Pulled Down', 'Hat is Cut'],
      now: (it) => [isOnHim(it), it.slot === 'gotchii.eyes', Boolean(it.cutOpen)],
      show(it, [isOn, isDown, isCut]) {
        it.beCut(isCut);
        wear(it, isOn ? (isDown ? 'gotchii.eyes' : 'gotchii.hat') : null);
      },
    },
    sock: {
      facts: ['Sock is on Gotchii'],
      now: (it) => [isOnHim(it)],
      show: (it, [isOn]) => wear(it, isOn ? inSock() : null),
    },
    flashlight: { facts: ['Flashlight is On'], now: (it) => [it.isLit()], show: (it, [isOn]) => it.light(isOn) },
  };
  /** Into this slot on him, or, null, off him. */
  function wear(it, slot) {
    if (!it.heldBy.length && (it.slot?.startsWith('gotchii.') ? it.slot : null) !== slot) objects.lieAt(it.id, scenes.current.id, { slot });
  }
  const said = ({ facts, more }, now) => facts.map((fact, i) => `${now[i] ? fact : fact.replace(' is ', ' is not ')}.`).join(' ') + (more?.(now) ?? '');
  /** Those that are here, and with which nothing is being done just now. (With the stand-in of the objects there is nothing of the bed.) */
  const here = () => Object.entries(THINGS).map(([id, thing]) => [id, thing, objects.get?.(id)]).filter(([id, , it]) => it?.own && !props.isAsked(id));

  /** The slot on him where the blanket goes: over all of him, too, when it goes over the pillow against him. */
  const onHim = () => (gotchii.flipped || has('Fort is Standing') ? 'gotchii.cover' : 'gotchii.top');

  /** All of it as the game has it. */
  function show() {
    const wasLate = isLate;
    isLate = isAway();
    if (isLate) return;
    for (const [id, thing, it] of here()) {
      const now = thing.facts.map(has);
      // The picture is another by itself and the game does not know yet (no room on the table: he sits on the pillow now): it is told (`heed`), nothing is undone.
      if (!wasLate && said(thing, now) === known.get(id) && said(thing, thing.now(it)) !== known.get(id)) continue;
      say.quietly(() => thing.show(it, now));
      // What goes with it is the picture's to say: as long as the game has it otherwise, it is told (`heed`).
      const more = thing.more?.(now).trim();
      known.set(id, !more || link.state.facts.includes(more) ? said(thing, now) : null);
    }
  }

  /** The picture is another by itself, or cannot be as the game has it: then that is so. */
  function heed() {
    const news = [];
    for (const [id, thing, it] of here()) {
      const now = said(thing, thing.now(it));
      if (now === known.get(id)) continue;
      known.set(id, now);
      news.push(now);
    }
    if (news.length) set(news.join(' ')); // at once: after the first of several the game would still have the others otherwise
  }

  events.on('act', ({ id, what, side }) => {
    if (!isReady || say.isQuiet) return;
    if (id === 'blanket' && what === 'tuck') props.does(id, `Toma tucks Blanket at ${side === 'left' ? 'Left' : 'Right'}.`);
    if (id === 'blanket' && what === 'loose') isAsked = false;
    if (id === 'pillow' && ['stand', 'lay'].includes(what)) props.does(id, `Toma ${what}s Pillow.`);
    if (id === 'musicbox' && what === 'wind' && !isWinding) {
      isWinding = true;
      props.does(id, 'Toma winds Musicbox.');
    }
    if ((id === 'musicbox' && ['stop', 'go'].includes(what)) || (id === 'flashlight' && ['on', 'off'].includes(what))) props.does(id, `Toma pokes ${nameOf(id)}.`);
  });
  events.on('release', ({ id }) => {
    if (id === 'gotchii' && isReady && !say.isQuiet && him().slot === 'pillow.seat') props.does('pillow', 'Toma puts Gotchii on Pillow.');
  });

  return {
    /** As the game is found, once the packages have their records back. What the address says of them is told to the game: they are its own from then on. */
    begin() {
      isReady = true;
      const asked = [
        ...(query.has('flashlight') ? [`Flashlight is ${query.get('flashlight') === '1' ? 'On' : 'Off'}.`] : []),
        ...(query.get('musicbox') === 'stopped' ? ['Musicbox is Wound. Musicbox is Off. Musicbox is not Running. Musicbox has Tunes 2.'] : []),
        ...(query.get('pillow') === 'up' && !has('Gotchii is on Pillow') ? ['Pillow is Standing.'] : []),
      ];
      if (asked.length) set(asked.join(' '));
      show();
    },
    isBeside,
    /** Where a thing goes that the game has here: on him, beside him, or null for its own place. */
    placeOf(id) {
      if (id === 'blanket') return { slot: has('Blanket is on Gotchii') ? onHim() : undefined };
      if (CLOTHES.includes(id)) return { slot: wornIn(id) ?? undefined };
      if (id === 'pillow') return has('Pillow is at Gotchii') ? againstHim() : {};
      return id in BESIDE && has(`${nameOf(id)} is at Gotchii`) ? besideHim(id) : {};
    },
    isWorn: (id) => wornIn(id) !== null,
    /** The sentence for letting go of a thing, when it was put to use by that; or null: it is only put down. */
    letGo({ id, slot }) {
      if (['blanket', ...CLOTHES].includes(id) && slot?.startsWith('gotchii.')) return `Toma ${slot === 'gotchii.eyes' ? 'pulls' : 'puts'} ${nameOf(id)} on Gotchii.`;
      if (id === 'pillow') return isWall() ? 'Toma puts Pillow at Gotchii.' : null;
      return id in BESIDE && isBeside(id) ? `Toma puts ${nameOf(id)} at Gotchii.` : null;
    },
    /** Every turn, whoever asked for it. */
    hear: () => isReady && show(),
    /** The game has begun anew, or went back. */
    anew: () => void (isAsked = false),
    /** Once a frame, after everything that can happen in it. */
    update() {
      if (!isReady) return;
      if (isWinding && !objects.get('musicbox')?.spring?.().isTurning) isWinding = false;
      if (isLate) show();
      if (isLate || isAway()) return;
      heed();
      const box = objects.get?.('musicbox');
      if (box?.spring) spring = box.spring().wound;
      // Left behind at another place it goes down with what Toma does, from where it was: there is nobody here to say when it is down.
      else if (!box && has('Musicbox is Running')) set(`Musicbox is not Running. Musicbox has Tunes ${1 + Math.ceil((spring / WINDING.gives) * (WINDING.tunes - 1))}.`);
      if (isAsked && has('Blanket is on Gotchii') && !has('Gotchii is Tucked In')) set('Left End is Tucked. Right End is Tucked.');
    },
  };
}
