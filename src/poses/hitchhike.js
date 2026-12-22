/**
 * Hitchhike — the thumb held out from a fist and tilted back the way the ride should go: asking
 * drivers for a lift (US, Europe). The real gesture adds the outstretched arm, which the hand alone
 * cannot show; the held thumb is what reads. Thumbs Up turned 35° counter-clockwise: the thumb
 * leans back over the "shoulder" to the upper left. The raised thumb is an insult in Iran (and,
 * reportedly, a few other places), the same risk as Thumbs Up, hence the flag.
 */
export default {
  id: 'hitchhike',
  label: 'Hitchhike',
  glyph: '',
  pack: 'cultural',
  tags: ['ask', 'friendly', 'us', 'europe', 'cultural', 'sensitive'],
  description: 'Thumb held up from a fist, tilted back: asking drivers for a ride; the thumb is an insult in Iran.',
  hotspot: 'thumb_tip',
  facing: 'side',
  brief: 'Hitchhiking thumb: all four fingers curled tight into a fist, the thumb straight out as its own bar, leaning back to the upper left at about 35° from vertical. The curled fingers stacked as four bars on the lower right (Thumbs Up tilted back). Thumb tip is the hotspot.',
  // Thumbs Up is [70, −5, −90]; 35° counter-clockwise tilts the thumb back to the upper left.
  // Pitch 65 and yaw −12 (not 70 and −5): tilted, the knuckle creases otherwise leave stray ink dots
  // on the back of the hand at some sizes (the thumbnail, a 300–400 px stage).
  root: [65, -12, -55],
  joints: {
    thumb_cmc: [0, 36, 0],
    index_mcp: [80, -13, 0],
    index_pip: [95, 0, 0],
    index_dip: [16, 0, 0],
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
};
