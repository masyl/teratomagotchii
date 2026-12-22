/**
 * ASL 10 — a fist with the thumb straight up; selecting it plays the shake (emote asl-10).
 * The rig's thumb is short: pointing along the fingers it stops level with the knuckles, so it is
 * opened out (as in the thumbs-up) and the hand rolled until it stands straight up, the fist's
 * curled fingers stacked as bars toward screen-left and the wrist at the lower right.
 */
export default {
  id: 'asl-10',
  label: 'ASL 10',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL ten: a fist with the thumb straight up, twisted back and forth at the wrist.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL number 10: all four fingers curled into a fist, the thumb straight up. Curled fingers toward the viewer, stacked as bars, the wrist at the lower right; the wrist twists back and forth a few times (the shake is the emote asl-10).',
  // Palm to the viewer, rolled 80° counter-clockwise so the opened thumb points up; pitch 15 and a
  // 25° turn round the fist so its bars and knuckles read in depth.
  root: [15, 155, 80],
  motion: 'asl-10',
  joints: {
    // Thumb straight, swung away from the index so it stands up as its own bar.
    thumb_cmc: [0, 30, 0],
    // Curled fingers as in the Fist, tips resting on the palm, the fan over-closed.
    index_mcp: [90, -10, 0],
    index_pip: [95, 0, 0],
    index_dip: [12, 0, 0],
    middle_mcp: [90, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Drawn rolled (the thumb is short); the citation fist stands upright. Awaiting Deaf ASL and LSQ review.' },
};
