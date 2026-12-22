/**
 * No (ASL NO) — index and middle together over an extended thumb, seen from the thumb side so the
 * two read as an open beak (fingers on top, thumb below, pointing screen-left). The snap shut onto
 * the thumb is the hidden emote `asl-no-snap`. A side view is a chart convention: from the front the
 * snap would point straight at the viewer and disappear.
 */
export default {
  id: 'asl-no',
  label: 'ASL No',
  glyph: '',
  pack: 'sign-words',
  tags: ['disapproval', 'cancel', 'emphatic', 'asl', 'sign-words'],
  description: 'ASL NO: index and middle snap shut onto the thumb, once or twice. Shown from the side, drawn for illustration.',
  hotspot: 'middle_tip',
  facing: 'side',
  brief: 'ASL NO: the dominant hand with index and middle held together and the thumb extended, palm out; the two fingers snap down onto the thumb tip, usually twice (a single firm snap for a command). Ring and pinky curled. Static frame: the open beak, seen from the thumb side so the fingers (top) and the thumb (below) read as two jaws with a gap, pointing to screen-left. Sources: Lifeprint NO (https://www.lifeprint.com/asl101/pages-signs/n/no.htm, single or double motion); Handspeak NO (https://www.handspeak.com/word/1496/, palm out, index and middle tap the thumb twice).',
  // The helping hand's talking-beak framing (Talk.js BEAK, unmirrored): yaw 95 shows the thumb side,
  // roll 38 leans the fingers to point up-left, pitch −10 looks a little from below.
  root: [-10, 95, 38],
  joints: {
    // Index and middle together, barely bent: the upper jaw.
    index_mcp: [20, -8, 0],
    index_pip: [4, 0, 0],
    middle_mcp: [20, -2, 0],
    middle_pip: [4, 0, 0],
    // Ring and pinky curled into the palm (the launch Fist's curl).
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    // Thumb straight and lifted far out of the palm (flex 75), swung toward the index (spread −45):
    // the lower jaw, clear of the curled fingers.
    thumb_cmc: [75, -45, 0],
    thumb_mcp: [0, 0, 0],
    thumb_ip: [0, 0, 0],
  },
  motion: 'asl-no-snap',
  review: { status: 'unreviewed', note: 'Palm orientation shown sideways for legibility (citation: palm out). Thumb is short, so the jaws meet near the knuckles. Needs a Deaf ASL reviewer.' },
};
