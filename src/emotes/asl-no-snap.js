/** The two snaps (the fingers shut on the thumb). */
const SNAPS = [0.26, 0.56];
/** From the open No beak to shut: index and middle fold onto the thumb, which rises to meet them. */
const SHUT = {
  index_mcp: [55, 0, 0],
  index_pip: [21, 0, 0],
  index_dip: [10, 0, 0],
  middle_mcp: [55, 0, 0],
  middle_pip: [21, 0, 0],
  middle_dip: [10, 0, 0],
  thumb_cmc: [-25, 0, 0],
};
const OPEN = Object.fromEntries(Object.keys(SHUT).map((name) => [name, [0, 0, 0]]));

/**
 * ASL NO, its movement — hidden (`listed: false`, no key), played by the No pose's `motion`.
 * Index and middle snap shut onto the thumb twice (Handspeak: "tap with the thumb twice"): a fast
 * close, a quick reopen, the second snap, then the open beak again. Sets the No handshape and its
 * side-on facing.
 */
export default {
  id: 'asl-no-snap',
  label: 'No (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL NO: index and middle snap shut onto the thumb, twice.',
  duration: 1.0,
  poster: SNAPS[0],
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-no', facing: [-10, 95, 38] },
  keys: [
    { t: 0.1, ease: 'cubicOut', set: 1 },
    { t: SNAPS[0], ease: 'quadIn', joints: SHUT },
    { t: 0.4, ease: 'cubicOut', joints: OPEN },
    { t: SNAPS[1], ease: 'quadIn', joints: SHUT },
    { t: 0.74, ease: 'cubicOut', joints: OPEN },
    { t: 0.84, ease: 'linear', set: 1 },
  ],
  out: 'cubicInOut',
  events: SNAPS.map((t) => ({ t, type: 'beat' })),
};
