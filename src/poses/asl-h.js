/**
 * ASL H — fingerspelling, viewer's view: index and middle together pointing across the body
 * (screen-right), the other fingers curled under the thumb; the back of the hand faces the viewer.
 */
export default {
  id: 'asl-h',
  label: 'ASL H',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter H of the ASL manual alphabet: index and middle together, pointing sideways, the others curled.',
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'ASL letter H: index and middle straight and pressed together, pointing to screen-right; ring and pinky curled, held by the thumb. Back of the hand toward the viewer, the hand on its side.',
  // As G: pitch 20 shows the curled fingers as knuckle bumps under the pair; the MCP flex cancels it.
  root: [20, 0, -90],
  joints: {
    index_mcp: [20, -8, 0],
    middle_mcp: [20, -2, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer.',
  },
};
