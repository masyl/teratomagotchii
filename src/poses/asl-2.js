/** ASL 2 — index and middle up in a V, palm toward the signer (the citation form: the back faces the viewer). */
export default {
  id: 'asl-2',
  label: 'ASL 2',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL two: index and middle up and apart, thumb over the curled ring and pinky, palm toward the signer.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'ASL number 2: index and middle straight up in a V, ring and pinky curled, the thumb closed over them on the palm side. Back of the hand toward the viewer (palm toward the signer), upright, tipped a little toward the viewer.',
  root: [16, 4, 0],
  joints: {
    // The V: flex cancels the root pitch, spread opens it (index +14°, middle −8° from the hand axis).
    index_mcp: [16, 6, 0],
    middle_mcp: [16, -10, 0],
    // Ring and pinky curled as in the Pointer.
    ring_mcp: [95, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [30, 0, 0],
    pinky_cmc: [8, 2, 0],
    pinky_mcp: [100, 10, -10],
    pinky_pip: [55, 0, 0],
    pinky_dip: [50, 0, 0],
    // Thumb swung across the palm, bent at its knuckle, the tip pressed on the curled ring finger.
    thumb_cmc: [24, -46, -70],
    thumb_mcp: [47, 0, 0],
    thumb_ip: [-25, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Palm-back citation form (Lifeprint). Awaiting Deaf ASL and LSQ review.' },
};
