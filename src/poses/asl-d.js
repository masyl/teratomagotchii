/**
 * ASL D — fingerspelling, viewer's view: the index straight up, the other fingers curved onto the
 * thumb tip in a loop, so the viewer sees a "d": the stick on the right, the bowl to its left.
 * Turned 25° to the pinky side, the way signers angle the palm for D (Lifeprint: "10 o'clock"):
 * the curled fingers round off onto the thumb tip. Turned to the thumb side instead, the thumb
 * reads as a bar across the curled fingers, as in the number 1.
 */
export default {
  id: 'asl-d',
  label: 'ASL D',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter D of the ASL manual alphabet: index up, the other fingertips touching the thumb tip in a loop.',
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'ASL letter D: index straight up; middle, ring and pinky curved forward so the middle fingertip rests on the thumb tip, together making a round loop under and beside the index. Palm toward the viewer, turned a little toward the signer’s left (pinky side forward); reads as a lower-case d.',
  root: [0, 205, 0],
  joints: {
    // Index straight up, bind fan closed.
    index_mcp: [0, -8, 0],
    // Middle curved forward onto the thumb tip (the contact); ring and pinky follow it, a little
    // looser, cupped at the cmc so the loop's back is round.
    middle_mcp: [75, -2, 0],
    middle_pip: [64, 0, 0],
    middle_dip: [33, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [55, 5, 0],
    ring_pip: [70, 0, 0],
    ring_dip: [35, 0, 0],
    pinky_cmc: [14, 0, 0],
    pinky_mcp: [55, 12, 0],
    pinky_pip: [70, 0, 0],
    pinky_dip: [35, 0, 0],
    // Thumb opposed: out of the palm, toward the fingers, pad turned in, tip on the middle's.
    thumb_cmc: [50, -34, -58],
    thumb_mcp: [16, 0, 0],
    thumb_ip: [19, 0, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer.',
  },
};
