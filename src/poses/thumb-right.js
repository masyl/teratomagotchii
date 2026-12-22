/**
 * Rightwards Thumb Sign 🫺 (Emoji 18.0, U+1FAFA "rightwards thumb sign") — an upright fist, the
 * curled fingers toward the camera, the thumb straight out to the right, as in Google's art (the only
 * one so far): Thumbs down turned a quarter counter-clockwise, so the middle phalanges stand as four
 * bars and the thumb is its own bar along the bottom. Thumb left is its mirror image.
 */
export default {
  id: 'thumb-right',
  label: 'Thumb right',
  glyph: '🫺',
  pack: 'emoji',
  tags: ['pointing', 'ask', 'unsure', 'select', 'playful', 'emoji'],
  description: 'Fist with the thumb out to the right: that one over there, hitching a ride, off you go, or not sure.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'Rightwards thumb sign: an upright fist, the four curled fingers facing the camera as upright bars (palm side), the thumb sticking straight out to screen-right from the lower side of the fist as its own bar, its tip the hotspot. Wrist at the bottom.',
  // Thumbs down's facing ([140, -5, 90]) turned a quarter counter-clockwise, and 5° more so the
  // thumb rises a touch, like a hitchhiker's.
  root: [140, -5, -175],
  joints: {
    // Thumb straight, swung away from the index: it stands off the fist as its own bar.
    thumb_cmc: [0, 30, 0],
    // Curled fingers as in Thumbs down: the launch fist with ring spread 4 and the pinky cupped
    // more at its cmc, so the bars meet the outline without stubs or white wedges.
    index_mcp: [80, -13, 0],
    index_pip: [95, 0, 0],
    index_dip: [16, 0, 0],
    middle_mcp: [90, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 4, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [18, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
  },
};
