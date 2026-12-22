/** ASL 4 — four fingers up and apart, the thumb folded into the palm, palm toward the signer. */
export default {
  id: 'asl-4',
  label: 'ASL 4',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL four: four fingers up and spread, the thumb folded across the palm, palm toward the signer.',
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'ASL number 4: index, middle, ring and pinky straight up and spread, the thumb folded across the palm (hidden behind it). Back of the hand toward the viewer (palm toward the signer), upright.',
  root: [6, 3, 0],
  joints: {
    // Thumb folded across the palm behind the hand, toward the index side, so the hand's thumb
    // edge stays smooth from the front (folded flat along that edge it bulged out as a lump); the
    // short thumb reaches about the middle of the palm.
    thumb_cmc: [40, -20, -60],
    thumb_mcp: [60, 0, 0],
    thumb_ip: [50, 0, 0],
    // Fan a little wider than bind so each finger stands clear (gaps open to the background).
    index_mcp: [0, 6, 0],
    middle_mcp: [0, 1, 0],
    ring_mcp: [0, -5, 0],
    pinky_mcp: [0, -10, 0],
  },
  review: { status: 'unreviewed', note: 'Palm-back citation form (Lifeprint). Awaiting Deaf ASL and LSQ review.' },
};
