/**
 * Where (ASL WHERE) — the 1 hand (index up, thumb across the curled fingers), palm to the viewer,
 * leaning 16° to screen-right as if caught at one end of its wag. The side-to-side wag is the hidden
 * emote `asl-where-wag`.
 */
export default {
  id: 'asl-where',
  label: 'ASL Where',
  glyph: '',
  pack: 'sign-words',
  tags: ['question', 'place', 'calm', 'asl', 'sign-words'],
  description: 'ASL WHERE: a raised index pivots side to side a couple of times from the wrist. Drawn for illustration.',
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'ASL WHERE: the 1 handshape (index straight up, middle/ring/pinky curled, thumb across them), palm out, pivoting side to side a couple of times from the wrist and elbow (not bending the finger), with furrowed brows as for any wh-question. Static frame: the 1 hand leaning to one side mid-wag. Sources: Lifeprint WHERE (https://www.lifeprint.com/asl101/pages-signs/w/where.htm, index-finger handshape, not D, pivots side to side); Handspeak WHAT (https://www.handspeak.com/word/2383/, notes the sideways-shaking index is now understood as WHERE).',
  // Index up's facing (palm out, thumb on screen-right) with less pitch, so the finger stands tall,
  // and roll −16: the lean of one end of the wag.
  root: [5, 178, -16],
  joints: {
    index_mcp: [0, 0, 0],
    // Curled fingers as in Index up, the fan over-closed so the three bars spread evenly.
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
    // Thumb across the middle and ring bars (the ASL 1 thumb).
    thumb_cmc: [45, -56, -65],
    thumb_mcp: [20, 0, -30],
    thumb_ip: [50, 0, 0],
  },
  motion: 'asl-where-wag',
  review: { status: 'unreviewed', note: 'The non-manual part (furrowed brows) cannot be shown. Needs a Deaf ASL reviewer.' },
};
