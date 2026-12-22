/**
 * Milk (ASL MILK) — the C grip (fingers together and curved, thumb opposite them), seen from the
 * thumb side and a little above, over the knuckles: the signer's own view of the C, so the grip
 * opens to screen-left. From the pinky side (the onlooker's view, a C opening right) the rig's
 * short thumb hides behind the palm and the grip reads as a lump. The squeeze into an S fist,
 * twice, is the hidden emote `asl-milk-squeeze`.
 */
export default {
  id: 'asl-milk',
  label: 'ASL Milk',
  glyph: '',
  pack: 'sign-words',
  tags: ['food', 'ask', 'friendly', 'asl', 'sign-words'],
  description: 'ASL MILK: a C hand squeezes into a fist twice, like milking a cow. Seen from the signer\'s side, for illustration.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'ASL MILK: the dominant hand, upright in neutral space, closes from a C into an S twice, as if milking a cow. Static frame: the open C grip, fingers together and curved over, thumb below opposite them, seen from the thumb side over the knuckles (the signer\'s view), so the cupped grip opens to screen-left. Sources: Lifeprint MILK (https://www.lifeprint.com/asl101/pages-signs/m/milk.htm, "C" closing twice into an "S" hand); Handspeak MILK (https://www.handspeak.com/word/1382/, dominant "S" upright, squishes twice).',
  // Yaw 51 turns the thumb side and the back toward the camera, pitch 30 looks down over the
  // knuckles and roll 24 tips the fingertips left: the curled fingers (top) and the thumb (below)
  // frame an open mouth on screen-left.
  root: [30, 51, 24],
  joints: {
    // Fingers together (the bind fan closed), curved evenly along their length.
    index_mcp: [25, -8, 0],
    index_pip: [50, 0, 0],
    index_dip: [30, 0, 0],
    middle_mcp: [25, -2, 0],
    middle_pip: [50, 0, 0],
    middle_dip: [30, 0, 0],
    ring_mcp: [25, 5, 0],
    ring_pip: [50, 0, 0],
    ring_dip: [30, 0, 0],
    pinky_mcp: [25, 12, 0],
    pinky_pip: [50, 0, 0],
    pinky_dip: [30, 0, 0],
    // Thumb lifted out of the palm as far as it goes (flex 80) and curved up at the tip: the lower
    // arc of the C, opposite the fingertips.
    thumb_cmc: [80, 10, 0],
    thumb_mcp: [10, 0, 0],
    thumb_ip: [35, 0, 0],
  },
  motion: 'asl-milk-squeeze',
  review: { status: 'unreviewed', note: 'Lifeprint starts from a C, Handspeak from an S; the C is shown, from the signer\'s side (it opens left). Needs a Deaf ASL reviewer.' },
};
