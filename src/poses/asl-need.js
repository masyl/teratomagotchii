/**
 * Need (ASL NEED) — the X hand (index raised and crooked into a hook, the rest a fist), palm out,
 * tipped toward the camera and rolled clockwise as if dipping. The bend down at the wrist, twice, is
 * the hidden emote `asl-need-bend`. The hook uses Hook nine's trick (index spread and twisted) so it
 * curls out past the fist's edge instead of straight at the viewer.
 */
export default {
  id: 'asl-need',
  label: 'ASL Need',
  glyph: '',
  pack: 'sign-words',
  tags: ['ask', 'emphatic', 'asl', 'sign-words'],
  description: 'ASL NEED: a hooked index (X hand) bends down at the wrist, twice. One firm bend reads as MUST. For illustration.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'ASL NEED (also SHOULD): the dominant X hand (index crooked into a hook, other fingers curled, thumb across them) starts palm out and bends down from the wrist to palm down, with a double movement; a single strong bend is MUST / HAVE-TO. Static frame: the X hand, its hook curling out to screen-right, tipped toward the camera on the way down. Sources: Lifeprint NEED (https://www.lifeprint.com/asl101/pages-signs/n/need.htm, "x" hand bends down from the wrist, palm forward to palm down); Handspeak X (https://www.handspeak.com/word/2483/, the X handshape).',
  // Hook nine's facing (fist face to the camera, pinky side turned 20° forward) tipped 20° toward the
  // camera and rolled 25° clockwise: the hook leans out and down, mid-bend.
  root: [20, -160, -25],
  joints: {
    // The hook: knuckle leaning back, spread and twisted so the bend curls out to the side.
    index_mcp: [-15, 20, 20],
    index_pip: [100, 0, 10],
    index_dip: [75, 0, 0],
    // Fist below (the launch Fist's curl and thumb).
    middle_mcp: [90, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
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
  motion: 'asl-need-bend',
  review: { status: 'unreviewed', note: 'Same X handshape as the cultural Hook nine; single vs double movement (MUST vs NEED/SHOULD) to confirm. Needs a Deaf ASL reviewer.' },
};
