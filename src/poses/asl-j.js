/**
 * ASL J — the I handshape (pinky up), which then traces a J with the pinky: down, then hooking
 * toward the thumb as the forearm turns the palm in (the hidden emote `asl-j`). The pose is the
 * start of the movement, palm to the viewer (docs/research/collections/sign-language.md §3a).
 */
export default {
  id: 'asl-j',
  label: 'ASL J',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter J in ASL fingerspelling: the I handshape, then the pinky draws a J as the palm turns in.',
  hotspot: 'pinky_tip',
  facing: 'palm',
  brief: 'ASL J, start handshape (= I): pinky straight up, index/middle/ring curled tight into the palm, thumb folded across the front of the curled index and middle. Palm toward the viewer, upright, seen a little from below so the curled fingers read as three bars beside the raised pinky. The movement (the pinky tracing a J, hooking toward the thumb while the palm turns in) is the asl-j emote.',
  motion: 'asl-j',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. Start handshape only; the trace is the asl-j emote, authored in signer space so the hook curves to the viewer\'s right. Thumb across the curled fingers (HKNC has it closed against the index).',
  },
  // Pitch −15 (seen a little from below): the curled fingers show their middle phalanges as bars.
  root: [-15, 180, 0],
  joints: {
    // Pinky: flex cancels the pitch so it stands straight up.
    pinky_mcp: [-15, 6, 0],
    // Curled fingers as in Fist: tips just touching the palm.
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
    // Thumb across the front of the curled index and middle, its tip pressed on the middle bar.
    thumb_cmc: [40, -45, -70],
    thumb_mcp: [40, 0, 0],
    thumb_ip: [25, 0, 0],
  },
};
