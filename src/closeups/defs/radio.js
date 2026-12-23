import * as THREE from 'three';
import { PALETTE } from '../../palette.js';
import { bar, box, group, place, prism, speckle } from '../../scene/parts.js';
import { pixelTexture, worldMaterial } from '../../util/pixelTexture.js';

/**
 * The desk radio from close by (docs/ROOM.md part 4): a power switch, a tuning knob that sweeps the needle along the stations with static
 * between them, and a volume knob. It has no state of its own: everything is `game.sound.radio` (ARCHITECTURE §11).
 */

const CREAM = '#f0daa6';
const CREAM_DARK = '#a08a5e';
const DARK = '#3a2b2a';
const RED = '#a5483c';
const AMBER = '#e6b25e';

/** The front of the case, cm behind the frame of the panel, and how deep the case is. */
const FRONT = -1.2;
const THICK = 5.6;
/** Turns of the tuning knob from one end of the dial to the other, and the arc of the volume knob, rad. */
const DIAL = 3 * Math.PI;
const VOLUME = 1.5 * Math.PI;
/** Let go this near to a station, the dial slips into its place. */
const SLIP = 0.045;

/** What is printed on the scale: the names of the music, in the same letters in both languages. */
const NAMES = { jazz: 'JAZZ', rock: 'ROCK', bossa: 'BOSSA', funk: 'FUNK', lofi: 'LO-FI' };
const LETTERS = {
  A: '.#.#.#####.##.#', B: '##.#.###.#.###.', C: '.###..#..#...##', F: '####..##.#..#..', I: '#####', J: '..#..#..##.#.#.',
  K: '#.##.###.#.##.#', L: '#..#..#..#..###', N: '##.#.##.##.##.#', O: '.#.#.##.##.#.#.', R: '##.#.###.#.##.#', S: '.###...#...###.', U: '#.##.##.##.####', Z: '###..#.#.#..###', '-': '......###......',
};

/** Letters 3 × 5 (an I is 1 × 5), one texel apart, around `middle`, but inside a line of `cols`. */
function print(put, text, middle, y, color, cols) {
  const widths = [...text].map((c) => LETTERS[c].length / 5);
  const wide = widths.reduce((a, b) => a + b + 1, -1);
  let x = Math.min(cols - wide - 2, Math.max(2, Math.round(middle - wide / 2)));
  [...text].forEach((c, i) => {
    [...LETTERS[c]].forEach((dot, k) => dot === '#' && put(x + (k % widths[i]), y + Math.floor(k / widths[i]), color));
    x += widths[i] + 1;
  });
}

/** The measures of the two layouts: places are [x, y] on the front, cm, around the middle of the whole. */
const LAYOUTS = {
  wide: {
    case: { at: [0, -2.4], size: [48, 25] }, scale: { at: [0, 4.6], size: [43, 7] }, texel: 0.33, rows: 1,
    grille: { at: [-12.6, -7.6], size: [19, 11] }, power: [1.6, -7.8], volume: [9.2, -7.8], tuning: [18.2, -7.4], knobs: [2.7, 3.9],
  },
  narrow: {
    case: { at: [0, -2.5], size: [27, 37] }, scale: { at: [0, 0.4], size: [24.6, 8.4] }, texel: 0.36, rows: 2,
    grille: { at: [0, 10.2], size: [21, 8.6] }, power: [-9.6, -13], volume: [-3, -13], tuning: [6.8, -12.6], knobs: [2.7, 4.3],
  },
};

function scaleTexture({ scale: { size: [w, h] }, texel, rows }, stations) {
  const [cols, lines] = [Math.round(w / texel), Math.round(h / texel)];
  return pixelTexture({
    size: [cols, lines],
    draw(put) {
      put(0, 0, AMBER, cols, lines);
      put(0, 0, '#c98f42', cols, 1);
      const foot = lines - 1;
      put(0, foot, DARK, cols, 1);
      const marks = stations.length * 6;
      for (let i = 0; i <= marks; i++) put(Math.min(cols - 1, (i / marks) * cols), foot - (i % 3 ? 2 : 3), '#8a5a35', 1, i % 3 ? 2 : 3);
      stations.forEach((id, i) => {
        const x = ((i + 0.5) / stations.length) * cols;
        put(x - 1, foot - 5, RED, 2, 5);
        print(put, NAMES[id], x, rows === 1 ? 4 : 3 + (i % 2) * 7, DARK, cols);
      });
    },
  });
}

/** A knob that lies on the front: it turns around z, its mark at the top. `cap` and `side`: colours. */
function knob(radius, high, { cap, side, mark }) {
  const flat = (part, z) => place(part, [0, 0, z], [90, 0, 0]);
  return group(
    'knob',
    flat(prism([radius * 0.92, radius, high], side, { sides: 12 }), 0),
    flat(prism([radius * 0.66, radius * 0.72, 0.5], cap, { sides: 12 }), high),
    box([0.7, radius * 0.7, 0.6], mark, { at: [0, radius * 0.58, high + 0.3] }),
  );
}

function build({ game, narrow }) {
  const { radio } = game.sound;
  const L = narrow ? LAYOUTS.narrow : LAYOUTS.wide;
  const [cx, cy] = L.case.at;
  const [cw, ch] = L.case.size;
  const [small, large] = L.knobs;

  const shell = speckle(CREAM, [['#e2c98f', 26, 3, 1], ['#f8e8bf', 16, 2, 1], ['#cdb27a', 7, 1, 1]], { size: [40, 30], seed: 14 });
  const printed = scaleTexture(L, radio.stations);
  const scale = worldMaterial({ map: printed });
  scale.emissiveMap = printed;
  const pilot = worldMaterial({ color: '#000000' });

  const front = (thing, [x, y], z = 0) => (thing.position.set(x, y, FRONT + z), thing);
  const [gw, gh] = L.grille.size;
  const slats = Array.from({ length: Math.floor(gh / 1.7) }, (_, i) => box([gw - 1.4, 0.8, 0.5], i === 2 ? '#8b6a50' : '#5b4238', { at: [i === 2 ? 0.5 : 0, gh / 2 - 1.5 - i * 1.7, 0.4], turn: [0, 0, i === 2 ? -2.6 : 0] }));
  const [sw, sh] = L.scale.size;
  const needle = box([0.55, sh - 0.8, 0.4], '#c9302c', { at: [0, 0, 0.75] });
  const rocker = group('rocker', box([3, 5, 1.6], DARK), box([1.7, 0.6, 0.3], CREAM, { at: [0, 1.4, 0.8] }), box([1.7, 0.6, 0.3], RED, { at: [0, -1.4, 0.8] }));
  const volume = knob(small, 1.8, { cap: '#cbb98f', side: '#6d5348', mark: RED });
  const tuning = knob(large, 2.4, { cap: '#e0d3b4', side: '#7a3a30', mark: '#f8e8bf' });
  /** Printed around the volume knob: from a dot to a bar. */
  const louder = Array.from({ length: 9 }, (_, i) => {
    const angle = -VOLUME / 2 + (i / 8) * VOLUME;
    const r = small + 1.1;
    return front(box([0.3 + i * 0.06, 0.4 + i * 0.12, 0.1], i > 6 ? RED : DARK, { turn: [0, 0, -THREE.MathUtils.radToDeg(angle)] }), [L.volume[0] + Math.sin(angle) * r, L.volume[1] + Math.cos(angle) * r], 0.05);
  });

  const top = cy + ch / 2;
  const body = group(
    'radio-close',
    box([cw, ch, THICK], shell, { at: [cx, cy, FRONT - THICK / 2], cm: 0.8 }),
    box([cw - 3, 0.8, THICK - 1.4], CREAM_DARK, { at: [cx, top + 0.4, FRONT - THICK / 2] }),
    box([cw, 1, 0.3], CREAM_DARK, { at: [cx, cy - ch / 2 + 0.9, FRONT + 0.1] }),
    // One foot is missing: a folded paper stands in for it.
    box([4, 0.9, 4], DARK, { at: [cx - cw / 2 + 4, cy - ch / 2 - 0.45, FRONT - 2.6] }),
    box([4.6, 0.9, 3.4], '#e8dfc6', { at: [cx + cw / 2 - 4, cy - ch / 2 - 0.45, FRONT - 2.4] }),
    // Tape holds a corner.
    front(box([7, 2.4, 0.2], '#e3dcc4', { turn: [0, 0, 41] }), [cx - cw / 2 + 2.4, top - 2.2], 0.1),
    bar([cx + cw / 2 - 5, top, FRONT - 4], [cx + cw / 2 - 1, top + 3.6, FRONT - 4.6], 0.7, PALETTE.metal),
    bar([cx + cw / 2 - 1, top + 3.6, FRONT - 4.6], [cx + cw / 2 - 2.4, top + 6, FRONT - 5], 0.5, PALETTE.metal),
    front(group('grille', box([gw, gh, 0.3], '#2c2022'), ...slats), L.grille.at, 0.1),
    front(group('scale', box([sw + 1.2, sh + 1.2, 0.8], DARK), box([sw, sh, 0.4], '#ffffff', { at: [0, 0, 0.3] }), needle), L.scale.at),
    front(box([4, 6, 0.4], '#6d5348'), L.power, 0.1),
    front(rocker, L.power, 0.6),
    front(box([1.2, 1.2, 0.6], pilot), [L.power[0], L.power[1] + 4.2], 0.1),
    ...louder,
    front(volume, L.volume),
    front(tuning, L.tuning),
  );
  // The lit glass: the picture once over its front.
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), scale);
  body.add(front(glass, L.scale.at, 0.56));

  const parts = [
    { id: 'power', object3D: rocker, radius: 2.4, front: 0.9, press: () => radio.toggle() },
    {
      id: 'volume', object3D: volume, radius: small, front: 1.6, detent: Math.PI / 12, grasp: 0.34,
      turn(angle) {
        const before = radio.volume;
        radio.setVolume(before + angle / VOLUME);
        return (radio.volume - before) * VOLUME;
      },
    },
    {
      id: 'tuning', object3D: tuning, radius: large, front: 2, detent: Math.PI / 10, grasp: 0.22,
      turn(angle) {
        const before = radio.dial;
        radio.setDial(before + angle / DIAL);
        return (radio.dial - before) * DIAL;
      },
      release() {
        const place = radio.placeOf(radio.station);
        if (Math.abs(place - radio.dial) < SLIP) radio.setDial(place);
      },
      act: () => radio.next(),
    },
  ];

  function show() {
    const { on, dial, volume: v } = radio;
    scale.emissive.set(on ? '#ffffff' : '#000000');
    scale.color.set(on ? '#ffffff' : '#8d8474');
    pilot.emissive.set(on ? '#ff6a3c' : '#3f1d1a');
    needle.position.x = Math.max(0.4 - sw / 2, Math.min(sw / 2 - 0.4, (dial - 0.5) * sw)); // (inside its glass at the ends)
    rocker.rotation.x = on ? -0.2 : 0.2;
    volume.rotation.z = VOLUME / 2 - v * VOLUME;
    tuning.rotation.z = -dial * DIAL;
  }
  show();
  return { group: body, parts, update: show };
}

export const radio = {
  id: 'radio',
  /** The thing in the room whose touch opens it. */
  touch: 'radio',
  size: { wide: [50, 32], narrow: [28.5, 45] },
  wall: '#5b5479',
  back: () => pixelTexture({
    size: [12, 12],
    draw(put) {
      put(0, 0, '#8f8cb0', 12, 12);
      put(0, 0, '#7b779d', 5, 12);
      put(8, 5, '#b3abc9', 1, 3);
      put(7, 6, '#b3abc9', 3, 1);
    },
  }),
  shelf: () => speckle('#96704a', [['#80603f', 12, 14, 1], ['#ab875c', 6, 9, 1], [PALETTE.woodDark, 2, 20, 1]], { size: [48, 12], seed: 23 }),
  build,
  says({ i18n, sound: { radio } }, part) {
    if (part === 'volume') return i18n.t('text.pair', { label: i18n.t('sound.volume'), value: i18n.t('unit.percent', { n: Math.round(radio.volume * 100) }) });
    if (!radio.on) return i18n.t('radio.off');
    return i18n.t(radio.clear > 0.5 ? `radio.${radio.station}` : 'radio.between');
  },
};
