/** From the Milk C grip to an S fist (the launch Fist's curl and thumb), as angle deltas. */
const SQUEEZE = {
  index_mcp: [55, -5, 0],
  index_pip: [45, 0, 0],
  index_dip: [-14, 0, 0],
  middle_mcp: [65, -2, 0],
  middle_pip: [45, 0, 0],
  middle_dip: [-18, 0, 0],
  ring_cmc: [8, 0, 0],
  ring_mcp: [65, 2, 0],
  ring_pip: [51, 0, 0],
  ring_dip: [-14, 0, 0],
  pinky_cmc: [12, 0, 0],
  pinky_mcp: [70, 5, 0],
  pinky_pip: [45, 0, 0],
  pinky_dip: [-18, 0, 0],
  thumb_cmc: [-35, -40, -70],
  thumb_mcp: [20, 0, 0],
  thumb_ip: [5, 0, 0],
};
const OPEN = Object.fromEntries(Object.keys(SQUEEZE).map((name) => [name, [0, 0, 0]]));
/** The two squeezes (the fist shut). */
const SQUEEZES = [0.3, 0.68];

/**
 * ASL MILK, its movement — hidden (`listed: false`, no key), played by the Milk pose's `motion`.
 * The C grip closes into an S fist and opens again, twice, like milking a cow, with a small drop on
 * each squeeze. Sets the Milk handshape and facing.
 */
export default {
  id: 'asl-milk-squeeze',
  label: 'Milk (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL MILK: the C hand squeezes shut into a fist and opens, twice.',
  duration: 1.15,
  /** Thumbnail and reduced motion: mid-squeeze (the shut fist, seen over the knuckles, is a lump). */
  poster: 0.24,
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-milk', facing: [30, 51, 24] },
  keys: [
    { t: 0.1, ease: 'cubicOut', set: 1 },
    { t: SQUEEZES[0], ease: 'quadIn', joints: SQUEEZE, offset: [0, -2, 0] },
    { t: 0.48, ease: 'cubicOut', joints: OPEN, offset: [0, 0, 0] },
    { t: SQUEEZES[1], ease: 'quadIn', joints: SQUEEZE, offset: [0, -2, 0] },
    { t: 0.88, ease: 'cubicOut', joints: OPEN, offset: [0, 0, 0] },
    { t: 0.96, ease: 'linear', set: 1 },
  ],
  out: 'cubicInOut',
  events: SQUEEZES.map((t) => ({ t, type: 'beat' })),
};
