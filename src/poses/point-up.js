/**
 * Index up ☝️ — palm to the camera like the vendor emoji (thumb on screen-right, folded across the
 * curled fingers), tipped back 20° so the curled middle/ring/pinky read as three bars topped by
 * knuckle bumps and the thumb crosses their lower half. The palm-side twin of the back-facing Pointer.
 */
export default {
  id: 'point-up',
  label: 'Index up',
  glyph: '☝️',
  pack: 'emoji',
  sets: ['counting'],
  tags: ['counting', 'attention', 'wait', 'up', 'emphatic', 'emoji', 'sensitive'],
  description: "Index raised with the palm out: one, 'one moment' or a point to make; in Islam, the tawhid finger of prayer.",
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'Index pointing straight up, middle/ring/pinky curled tight into the palm (their middle phalanges stack as three bars), thumb folded across the curled fingers from the right. Palm toward the camera, upright: the palm-side "one moment" / "number one", not the back-facing pointer cursor.',
  root: [20, 178, 2],
  joints: {
    index_mcp: [0, 0, 0],
    // Curled fingers as in the Fist (tips resting on the palm), the fan over-closed so the three bars
    // spread evenly and their side outlines stay single lines.
    middle_mcp: [90, -10, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 10, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 20, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    // The Horns thumb: off the palm and across the middle and ring bars, tip resting on the ring.
    thumb_cmc: [45, -56, -65],
    thumb_mcp: [20, 0, -30],
    thumb_ip: [50, 0, 0],
  },
};
