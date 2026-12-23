import * as THREE from 'three';
import { box, group, panel, place, prism } from '../../scene/parts.js';
import { print, textWidth } from '../../util/pixelFont.js';
import { pixelTexture, repaint, worldMaterial } from '../../util/pixelTexture.js';

/**
 * The thermostat and the light switches beside the door from close by (docs/ROOM.md part 4). One plate: a thermostat with a dial to turn
 * and a button on each side of it, and under it a switch for the ceiling bulb and one for the desk lamp. It has no state of its own:
 * everything is `game.room` (ARCHITECTURE §10.1).
 */

const CREAM = '#e6dcc2';
const SHADE = '#a89d84';
const DARK = '#3a2b2a';
const AMBER = '#ffb45c';
const COLD = '#3f7fc4';
const HOT = '#c0482f';

/** The front of the plate, cm behind the frame of the panel; how thick the plate is; the wall behind it. */
const FRONT = -1.6;
const THICK = 1.6;
const DEPTH = 3.2;
/** Turn of the dial for one degree, rad: also one press of an arrow key. The whole range is once around, the coldest and the warmest at the foot. */
const DEGREE = Math.PI / 10;
/** cm per texel of what is printed on the plate, and of the little screen. */
const PRINT = 0.4;
const DOT = 0.28;
const SCREEN = [36, 16];

/** The two layouts: places are [x, y] on the plate, cm, around its middle. */
const LAYOUTS = {
  wide: { size: [25, 34], screen: 12.6, dial: [0, 3.6], radius: 4, buttons: 8.9, line: -3, signs: -4.9, switches: [5.4, -11.6], rocker: [5.6, 8] },
  narrow: { size: [21.6, 38], screen: 14.4, dial: [0, 4.8], radius: 3.9, buttons: 8, line: -2.6, signs: -4.9, switches: [4.9, -12.4], rocker: [5.8, 9] },
};

/** What each switch is for, printed over it. */
const SIGNS = {
  bulb: ['...#...', '...#...', '..###..', '.#####.', '.#####.', '.#####.', '..###..'],
  lamp: ['..###..', '.#####.', '#######', '...#...', '...#...', '...#...', '.#####.'],
};

/** The wallpaper beside the door. */
const doorWall = () =>
  pixelTexture({
    size: [12, 12],
    draw(put) {
      put(0, 0, '#a08bab', 12, 12);
      put(0, 0, '#8c7898', 5, 12);
      put(8, 5, '#bda9c4', 1, 3);
      put(7, 6, '#bda9c4', 3, 1);
    },
  });

/** The enamel of the plate, yellowed and touched every day, with its signs. */
function enamel(L) {
  const [w, h] = L.size.map((n) => Math.round(n / PRINT));
  const at = (x, y) => [Math.round(w / 2 + x / PRINT), Math.round(h / 2 - y / PRINT)];
  return pixelTexture({
    size: [w, h],
    seed: 5,
    draw(put, rng) {
      put(0, 0, CREAM, w, h);
      for (let i = 0; i < 46; i++) put(rng() * w, rng() * h, rng() < 0.6 ? '#dccfae' : '#f1ead6', 1 + rng() * 3, 1);
      // Fingers that missed.
      for (let i = 0; i < 60; i++) {
        const [x, y] = at((rng() - 0.5) * 15, L.switches[1] + (rng() - 0.5) * 11);
        put(x, y, '#cdbd97', 1 + rng() * 2, 1);
      }
      put(3, at(0, L.line)[1], SHADE, w - 6, 1);
      put(3, at(0, L.line)[1] + 1, '#f8f2e2', w - 6, 1);
      for (const [name, side] of [['bulb', -1], ['lamp', 1]]) {
        const [x, y] = at(side * L.switches[0], L.signs);
        SIGNS[name].forEach((row, j) => [...row].forEach((c, i) => c === '#' && put(x - 6 + i, y - 3 + j, '#6d5348')));
      }
    },
  });
}

function build({ game, narrow }) {
  const { room } = game;
  const L = narrow ? LAYOUTS.narrow : LAYOUTS.wide;
  const [w, h] = L.size;
  const front = (thing, [x, y], z = 0) => (thing.position.set(x, y, FRONT + z), thing);

  const picture = {
    draw(put) {
      const text = String(room.temperature);
      const wide = textWidth(text, 2);
      const x = Math.round((SCREEN[0] - wide - 14) / 2);
      put(0, 0, '#2a1712', ...SCREEN);
      for (let y = 0; y < SCREEN[1]; y += 2) put(0, y, '#321c15', SCREEN[0], 1);
      print(put, text, x, 3, AMBER, 2);
      put(x + wide + 2, 3, AMBER, 4, 4);
      put(x + wide + 3, 4, '#2a1712', 2, 2);
      print(put, 'C', x + wide + 8, 3, AMBER, 2);
    },
  };
  const texture = pixelTexture({ size: SCREEN, ...picture });
  const glass = worldMaterial({ map: texture, color: '#000000', emissive: '#ffffff' });
  glass.emissiveMap = texture;

  // The dial: its mark up is 20 degrees.
  const flat = (part, z) => place(part, [0, 0, z], [90, 0, 0]);
  const r = L.radius;
  const dial = group(
    'dial',
    flat(prism([r * 0.94, r, 2], '#cbbd9c', { sides: 14 }), 0),
    flat(prism([r * 0.7, r * 0.76, 0.5], '#f1ead6', { sides: 14 }), 2),
    box([0.8, r * 0.75, 0.6], HOT, { at: [0, r * 0.56, 2.3] }),
  );
  const { min, max } = room.temperatureRange;
  const middle = (min + max) / 2;
  const angleOf = (celsius) => (celsius - middle) * DEGREE;
  /** Around it, one for each degree between the ends, from cold to warm. */
  const degrees = Array.from({ length: max - min - 1 }, (_, i) => {
    const celsius = min + 1 + i;
    const angle = angleOf(celsius);
    const long = celsius % 5 ? 0.7 : 1.2;
    const color = celsius < 17 ? COLD : celsius > 23 ? HOT : DARK;
    return front(box([0.4, long, 0.1], color, { turn: [0, 0, -THREE.MathUtils.radToDeg(angle)] }), [L.dial[0] + Math.sin(angle) * (r + 1.1), L.dial[1] + Math.cos(angle) * (r + 1.1)], 0.05);
  });

  const button = (color, plus) =>
    group('button', box([3.2, 3.2, 1.1], color, { at: [0, 0, 0.4] }), box([1.8, 0.5, 0.3], '#f8f2e2', { at: [0, 0, 1] }), ...(plus ? [box([0.5, 1.8, 0.3], '#f8f2e2', { at: [0, 0, 1] })] : []));
  const [cooler, warmer] = [button(COLD, false), button(HOT, true)];

  const switches = [['bulb', -1], ['lamp', 1]].map(([name, side]) => {
    const [x, y] = [side * L.switches[0], L.switches[1]];
    const [rw, rh] = L.rocker;
    const pilot = worldMaterial({ color: '#000000' });
    const rocker = group('rocker', box([rw, rh, 1.8], '#f8f2e2'), box([rw - 1.6, 0.5, 0.3], SHADE, { at: [0, rh * 0.3, 0.9] }), box([rw - 1.6, 0.5, 0.3], SHADE, { at: [0, -rh * 0.3, 0.9] }), box([1.1, 1.1, 0.3], pilot, { at: [0, 0, 0.95] }));
    return { name, pilot, rocker: front(rocker, [x, y], 0.3), well: front(box([rw + 1, rh + 1, 0.3], DARK), [x, y], 0.05), radius: rw / 2 };
  });

  const screws = [[0, 1], [0, -1]].map(([, s]) => front(group('screw', flat(prism([0.6, 0.7, 0.3], '#b9b3a4', { sides: 8 }), 0), box([0.9, 0.2, 0.1], DARK, { at: [0, 0, 0.3], turn: [0, 0, s * 25] })), [0, s * (h / 2 - 1.2)]));
  const body = group(
    'plate-close',
    box([w + 0.8, h + 0.8, THICK], SHADE, { at: [0, 0, FRONT - THICK / 2 - 0.1] }),
    panel([w, h], worldMaterial({ map: enamel(L) }), { at: [0, 0, FRONT] }),
    ...screws,
    front(box([SCREEN[0] * DOT + 1, SCREEN[1] * DOT + 1, 0.6], DARK), [0, L.screen], 0.1),
    front(panel(SCREEN.map((n) => n * DOT), glass), [0, L.screen], 0.45),
    ...degrees,
    front(dial, L.dial),
    front(cooler, [-L.buttons, L.dial[1]]),
    front(warmer, [L.buttons, L.dial[1]]),
    ...switches.flatMap(({ well, rocker }) => [well, rocker]),
  );

  /** Where the dial stands: between two degrees while it is being turned. */
  let turned = angleOf(room.temperature);
  let shown = room.temperature;
  const celsius = () => Math.round(turned / DEGREE + middle);
  const push = (by) => () => {
    const before = room.temperature;
    room.temperature = before + by;
    return room.temperature === before ? 'end' : by > 0 ? 'warmer' : 'cooler';
  };

  const parts = [
    { id: 'cooler', object3D: cooler, radius: 1.6, front: 1, press: push(-1) },
    {
      id: 'dial', object3D: dial, radius: r, front: 2, detent: DEGREE, grasp: 0.22,
      turn(angle) {
        const before = turned;
        turned = Math.min(angleOf(max), Math.max(angleOf(min), turned + angle));
        room.temperature = celsius();
        return turned - before;
      },
      release: () => void (turned = angleOf(room.temperature)),
    },
    { id: 'warmer', object3D: warmer, radius: 1.6, front: 1, press: push(1) },
    ...switches.map(({ name, rocker, radius }) => ({
      id: name, object3D: rocker, radius, front: 1,
      press() {
        room.lights.set(name, !room.lights.get(name));
        return room.lights.get(name) ? 'on' : 'off';
      },
    })),
  ];

  function show() {
    const now = room.temperature;
    if (now !== celsius()) turned = angleOf(now); // set by something else than the dial
    if (now !== shown) {
      shown = now;
      repaint(texture, picture);
    }
    dial.rotation.z = -turned;
    for (const { name, rocker, pilot } of switches) {
      const on = room.lights.get(name);
      rocker.rotation.x = on ? -0.2 : 0.2;
      pilot.emissive.set(on ? '#3f1d1a' : '#ff8a3c'); // it glows to be found in the dark
    }
  }
  show();
  return { group: body, parts, update: show, start: () => 1 };
}

export const plate = {
  id: 'plate',
  /** The thing in the room whose touch opens it. */
  touch: 'plate',
  size: { wide: LAYOUTS.wide.size, narrow: LAYOUTS.narrow.size },
  wall: '#5a4d63',
  back: doorWall,
  depth: DEPTH,
  build,
  says({ i18n, room }, part) {
    const pair = (label, value) => i18n.t('text.pair', { label: i18n.t(label), value });
    if (part === 'bulb' || part === 'lamp') return pair(part === 'bulb' ? 'plate.bulb' : 'object.lamp', i18n.t(room.lights.get(part) ? 'plate.on' : 'plate.off'));
    return pair('plate.temperature', i18n.t('unit.celsius', { n: room.temperature }));
  },
};
