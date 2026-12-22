/**
 * Leftwards Thumb Sign 🫹 (Emoji 18.0, U+1FAF9 "leftwards thumb sign") — an upright fist, the thumb
 * straight out to the left: Thumbs up turned a quarter counter-clockwise, so the curled fingers stand
 * as four bars along the top and the thumb is its own bar with a short crotch line. Google's art (the
 * only one so far) is a left hand showing its curled fingers; a right hand shows the backs of the
 * curled fingers instead. Thumb right is its mirror image.
 */
export default {
  id: 'thumb-left',
  label: 'Thumb left',
  glyph: '🫹',
  pack: 'emoji',
  tags: ['pointing', 'ask', 'unsure', 'select', 'playful', 'emoji'],
  description: 'Fist with the thumb out to the left: that one over there, hitching a ride, off you go, or not sure.',
  hotspot: 'thumb_tip',
  facing: 'back',
  brief: 'Leftwards thumb sign: an upright fist, the four curled fingers stacked as bars along the top (backs of the fingers, a 3/4 between the back of the hand and the fist face), the thumb sticking straight out to screen-left from the lower side of the fist as its own bar, its tip the hotspot. Wrist at the bottom.',
  // Thumbs up's facing turned a quarter counter-clockwise ([70, -5, -90] → roll 0), pitched back to
  // 65 so the bars stay long, and 5° clockwise so the thumb rises a touch, like a hitchhiker's.
  // Other yaws (0, -10) leave stray ink dots on the back of the hand at icon sizes.
  root: [65, -5, -5],
  joints: {
    // Thumb straight, swung away from the index (a little more than Thumbs up, so it points level)
    // and a touch dorsal: it stands off the fist with a short crotch line.
    thumb_cmc: [-5, 40, 0],
    // Curled fingers as in the launch fist (tips resting on the palm, fan over-closed).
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
