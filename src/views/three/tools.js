/**
 * How the things in his hand are set, in the 3D (docs/VIEWS.md parts 6 and 10.2): the hand fan runs or not, which way the comb combs, which marker is open, what is drawn on the paper, what is on a photo; and the geranium on the sill and the glass behind it. The game has
 * it (src/story/world/, src/game/sheet.js, src/game/photos.js); the picture only shows it, and says what was done to it here. A thing that was just laid down knows nothing yet: it is shown as the game has it.
 */
import { is, value } from '../../game/read.js';
import { weatherOf } from '../../room/weather.js';
import { PHOTO_NAMES } from '../../game/photos.js';
import { BLANK } from '../../game/sheet.js';

const COLOURS = ['blue', 'red', 'green', 'black'];
/** What is drawn is said this often while it goes on, s. */
const EVERY = 1;

export function createTools(game) {
  const { link, events, objects, props, say } = game;
  const query = new URLSearchParams(location.search);
  const set = (text) => link.control('set', text);
  let isReady = false;
  let now = 0;
  let last = -EVERY;
  /** What picture and game agreed on last: id → that. */
  const known = new Map();
  /** Those of which the game was told, and has not answered yet. */
  const told = new Set();

  /** of: as the game has it; tell: it is so here; deed: the sentence for what was done, on these `acts`. */
  const TOOLS = {
    handfan: { of: (state) => is(state, 'Handfan is On'), tell: (isOn) => set(`Handfan is ${isOn ? 'On' : 'Off'}.`), acts: ['on', 'off'], deed: 'Toma pokes Handfan.' },
    comb: { of: (state) => value(state, 'Comb', 'Style') ?? 'part', tell: (style) => set(`Comb has Style "${style}".`), acts: ['style'], deed: 'Toma changes Comb.' },
    markers: { of: (state) => Math.max(0, COLOURS.indexOf(value(state, 'Markers', 'Colour'))), tell: (colour) => set(`Markers has Colour "${COLOURS[colour]}".`), acts: ['cap'], deed: 'Toma opens Markers.' },
    paper: { of: (state) => state.paper ?? BLANK, tell: (marks) => link.control('paper', marks), isSlow: true, acts: ['sheet'], deed: 'Toma changes Paper.' },
    ...Object.fromEntries(PHOTO_NAMES.map((name, i) => [`photo-${i + 1}`, {
      of: (state) => (state.photos?.[name] ? { ...state.photos[name], isDeveloped: is(state, `${name} is Developed`) } : null),
      tell: (one) => link.control('photo', { name, ...one }),
      isSlow: true,
      acts: ['tear'],
      deed: `Toma tears ${name}.`,
    }])),
  };
  /** The geranium on the sill: it lives here by the same rules, and only a spray is news. */
  const plant = () => game.room?.part?.('window')?.plant;
  const NEAR = 0.004;
  const isLike = (a, b) => Math.abs(a.water - b.water) < NEAR && Math.abs(a.grown - b.grown) < NEAR;
  /** What both agreed on last, or what the game was told and has not answered yet. */
  let agreed = null;
  let waits = 0;
  function sayPlant(here) {
    lastPlant = now;
    agreed = here;
    waits += 1;
    link.control('plant', here).then(({ ok, why }) => {
      waits -= 1;
      if (!ok) console.warn(`[ttg] the game did not take how the plant is: ${why}`);
    });
  }
  function tellPlant(all) {
    const [it, there] = [plant(), link.state.plant];
    if (!it?.setting || !there) return;
    const here = it.setting();
    if (waits) return void (all && !isLike(here, agreed) && sayPlant(here));
    if (!agreed || !isLike(there, agreed)) {
      if (!isLike(here, there)) it.set(there, !agreed);
      agreed = there;
    } else if (!isLike(here, there) && (all || now - lastPlant >= EVERY)) sayPlant(here);
  }
  let lastPlant = -EVERY;
  /** The weather is what the ambient sounds of the 3D say, which are its own setting; the game knows which one it is. One that comes from there is heard here from then on. */
  const SOUNDS = { fair: [], rain: ['rain'], storm: ['storm'] };
  /** What both agreed on last. When the picture comes up it is the sounds that count. */
  let sky = null;
  let skyWaits = 0;
  function tellWeather() {
    if (skyWaits) return;
    const [here, there] = [weatherOf(game.sound?.active ?? []), value(link.state, 'Window', 'Weather') ?? 'fair'];
    if (here === there) sky = here;
    else if (sky !== null && there !== sky && SOUNDS[there]) {
      sky = there;
      for (const id of ['rain', 'storm']) game.sound.set(id, SOUNDS[there].includes(id));
    } else {
      sky = here;
      skyWaits += 1;
      set(`Window has Weather "${here}".`).then(() => (skyWaits -= 1));
    }
  }
  /** How warm the room is: the degrees of the thermostat. */
  let warm = value(link.state, 'Thermostat', 'Degrees');
  let warmWaits = 0;
  function tellWarm() {
    const there = value(link.state, 'Thermostat', 'Degrees');
    if (warmWaits || !Number.isFinite(there) || !game.room) return;
    const here = game.room.temperature;
    if (there !== warm) game.room.temperature = warm = there;
    else if (here !== there) {
      warm = here;
      warmWaits += 1;
      set(`Thermostat has Degrees ${here}.`).then(() => (warmWaits -= 1));
    }
  }
  /** The glass of the window: here it dries by itself while Toma is before it, and that is told now and then; what was done to it elsewhere is shown. */
  const FOG_EVERY = 2;
  let lastGlass = -FOG_EVERY;
  let glassOf = null;
  let glassSaid = null;
  let glassWaits = 0;
  function tellGlass(all) {
    const [it, there] = [game.room?.part?.('window')?.pane, link.state.pane];
    if (!it?.setting || !there || glassWaits) return;
    const isBefore = game.scenes?.current?.id === 'window';
    if (glassOf !== there.of || (!isBefore && glassSaid !== there.marks)) {
      it.set(there);
      [glassOf, glassSaid] = [there.of, there.marks];
      return;
    }
    if (!isBefore || !(all || now - lastGlass >= FOG_EVERY)) return;
    lastGlass = now;
    const here = it.setting();
    if (here.marks === glassSaid) return;
    glassSaid = here.marks;
    glassWaits += 1;
    link.control('pane', here).then(({ ok, why }) => {
      glassWaits -= 1;
      if (!ok) console.warn(`[ttg] the game did not take how the glass is: ${why}`);
    });
  }
  const isSame = (a, b) => a === b || (a !== null && b !== null && typeof a === 'object' && a.picture === b.picture && a.marks === b.marks && a.isDeveloped === b.isDeveloped);

  events.on('act', ({ id, what }) => {
    if (!isReady || say.isQuiet) return;
    if (id === 'globe' && what === 'shake') props.does(id, 'Toma shakes Globe.');
    // Drawn on just now, and the game does not know yet: then there is nothing for it to change.
    if (TOOLS[id]?.acts.includes(what) && !(id === 'paper' && !is(link.state, 'Paper is Drawn On'))) props.does(id, TOOLS[id].deed);
  });

  // A photo came out of the camera: from now on there is one more in the game. And one is gone for good, torn, or by a check.
  // (The notes from under the door are made too: they are the 3D's own.)
  events.on('made', ({ id }) => {
    if (!isReady || say.isQuiet || !TOOLS[id]) return;
    known.set(id, objects.get(id).setting());
    props.waitsFor(id, TOOLS[id].tell(known.get(id)));
  });
  events.on('unmade', ({ id }) => {
    if (!isReady || !TOOLS[id]) return;
    props.gone(id);
    known.delete(id);
    if (!say.isQuiet && !props.isAsked(id)) link.control('photo', { name: PHOTO_NAMES[Number(id.slice(6)) - 1], isGone: true });
  });

  /** all: what is drawn too, though some of it was said just now. */
  function tell(all = true) {
    if (!isReady) return;
    tellPlant(all);
    tellGlass(all);
    tellWeather();
    tellWarm();
    for (const [id, { of, tell: say_, isSlow }] of Object.entries(TOOLS)) {
      const it = objects.get?.(id);
      if (!it?.setting) continue;
      const [here, there] = [it.setting(), of(link.state)];
      // Not in the game yet, or torn there: props.js takes it away.
      if (there === null) continue;
      if (here !== null && (told.has(id) || props.isAsked(id))) continue;
      if (here === null || !known.has(id) || !isSame(there, known.get(id))) {
        if (!isSame(here, there)) it.set(there);
        known.set(id, there);
      } else if (!isSame(here, there) && (!isSlow || all || now - last >= EVERY)) {
        if (isSlow) last = now;
        known.set(id, here);
        told.add(id);
        say_(here).then(({ ok, why }) => {
          told.delete(id);
          if (!ok) console.warn(`[ttg] the game did not take how "${id}" is: ${why}`);
        });
      }
    }
  }

  return {
    /** What the address says of them (?handfan=1, ?comb=spike) is told to the game: it is its own from then on. */
    begin() {
      isReady = true;
      const asked = [
        ...(query.has('handfan') ? [`Handfan is ${query.get('handfan') === '1' ? 'On' : 'Off'}.`] : []),
        ...(['part', 'spike', 'flat'].includes(query.get('comb')) ? [`Comb has Style "${query.get('comb')}".`] : []),
      ];
      if (asked.length) set(asked.join(' '));
      tell();
    },
    tell,
    update: (dt) => void (now += dt),
  };
}
