/**
 * ASL F — fingerspelling, viewer's view: the index and thumb tips touching in a loop, the other
 * three fingers up and fanned. Turned 30° to the pinky side and tipped back 10°: the three
 * raised fingers fan out on the left and the loop rounds off the right edge (square on, the loop is
 * edge-on and the index reads as merely folded down; turned to the thumb side, the three fingers stack behind one another).
 */
export default {
  id: 'asl-f',
  label: 'ASL F',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter F of the ASL manual alphabet: index and thumb tips touching in a loop, three fingers up and apart.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL letter F: the index curled down so its tip touches the thumb tip, making a round loop; middle, ring and pinky straight up and spread. Palm toward the viewer, turned a little to the pinky side so the three fingers fan out and the loop reads on the thumb side.',
  root: [10, 210, 0],
  joints: {
    // Index curled round onto the thumb tip (contact solved on the capsules, ~0 u on the glove).
    index_mcp: [61, 0, 0],
    index_pip: [58, 0, 0],
    index_dip: [47, 0, 0],
    // The three raised fingers fanned a little wider than bind.
    middle_mcp: [0, 4, 0],
    ring_mcp: [0, -2, 0],
    pinky_mcp: [0, -6, 0],
    // Thumb opposed (out of the palm, toward the index, pad turned in) to meet the index tip.
    thumb_cmc: [35, -23, -44],
    thumb_mcp: [10, 0, 0],
    thumb_ip: [16, 0, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer.',
  },
};
