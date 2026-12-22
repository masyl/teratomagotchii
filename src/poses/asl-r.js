/**
 * ASL R — index and middle crossed, the middle finger over the back of the index
 * (docs/research/collections/sign-language.md §3a). Palm to the viewer: the index crosses in front.
 */
export default {
  id: 'asl-r',
  label: 'ASL R',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter R in ASL fingerspelling: index and middle fingers crossed, the others curled under the thumb.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'ASL R: index and middle fingers up and crossed, the middle finger passing behind (over the back of) the index, so for the viewer the index crosses in front and the tips part again in an X; ring and pinky curled, the thumb folded across them. Palm toward the viewer, upright.',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. The crossing is a spread past the bind fan with opposite flex (index palmar, middle dorsal, its middle joint curling back over the index); the two knuckles overlap a few units where the fingers leave the palm (sign-language.md §5 gap 4).',
  },
  root: [0, 180, 0],
  joints: {
    // Index toward the palm (in front for the viewer) and swung to the pinky side, straight.
    index_mcp: [20, -28, -10],
    index_pip: [-5, 0, 0],
    // Middle back (dorsal) and swung to the thumb side: it crosses behind the index, then curls
    // back over it so the two stay pressed together from the side (no V between them).
    middle_mcp: [-22, 28, 10],
    middle_pip: [25, 0, 0],
    middle_dip: [15, 0, 0],
    // Ring and pinky curled, the thumb across them.
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    thumb_cmc: [30, -54, -60],
    thumb_mcp: [60, -6, 0],
    thumb_ip: [15, 0, 0],
  },
};
