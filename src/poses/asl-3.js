/** ASL 3 — thumb, index and middle out, palm toward the signer: the thumb is one of the three. */
export default {
  id: 'asl-3',
  label: 'ASL 3',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL three: thumb, index and middle out, ring and pinky curled, palm toward the signer.',
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'ASL number 3: the thumb out to the side, index and middle up in a V, ring and pinky curled. Back of the hand toward the viewer (palm toward the signer), upright; the thumb counts, so it reads as its own digit on screen-left.',
  root: [16, 4, 0],
  joints: {
    // Thumb at its own rest direction, opened a little: up and out like the Pointer's.
    thumb_cmc: [0, 10, 0],
    index_mcp: [16, 6, 0],
    middle_mcp: [16, -10, 0],
    ring_mcp: [95, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [30, 0, 0],
    pinky_cmc: [8, 2, 0],
    pinky_mcp: [100, 10, -10],
    pinky_pip: [55, 0, 0],
    pinky_dip: [50, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Palm-back citation form (Lifeprint). Awaiting Deaf ASL and LSQ review.' },
};
