/**
 * Finger gun — US/UK "you got it", a friendly wink-and-point. Back of the hand to the camera, the
 * way the gesturer sees it: rolled 80° clockwise so the index aims right (a touch above level) and
 * the cocked thumb stands up, pitched 45° so the curled fingers step down under the barrel as
 * knuckle bars (the palm view hides the thumb's crotch in the thenar web: a fin, not a hammer).
 */
export default {
  id: 'finger-gun',
  label: 'Finger gun',
  glyph: '',
  pack: 'cultural',
  tags: ['approval', 'pointing', 'playful', 'us', 'cultural', 'sensitive'],
  description: "Index as the barrel, thumb cocked: a playful 'you got it'; aimed at someone, it can read as a threat.",
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'Finger gun: index straight out as the barrel (its tip the hotspot), thumb cocked straight up as the hammer with a clear crotch at the index knuckle, middle/ring/pinky curled tight under the barrel as the grip. Back of the hand toward the camera, index aiming right and a little up, tipped toward the viewer so the curled fingers read as three knuckle bars stepping down under the index.',
  // Like Call Me: pitch 45 shows the curled fingers as stacked bars and lets the raised thumb stand
  // clear of the palm; roll −80 aims the barrel 10° above level.
  root: [45, 5, -80],
  joints: {
    // Thumb swung out (spread) so it stands up as its own bar, lifted only a little off the palm:
    // with more flex (or twist) it lies over the palm and its inner edge ends in a tick at the
    // crotch instead of running straight into it. The tip bent back a touch, cocked.
    thumb_cmc: [15, 46, -30],
    thumb_ip: [-10, 0, 0],
    // Index: flex cancels the root pitch so the barrel lies in the screen plane at full length.
    index_mcp: [44, -6, 0],
    // The grip: curled, fan closed, fingertips resting on the palm. The pinky is barely cupped
    // (cmc 4): more cups a crease into the back that shows as an ink speck at icon size.
    middle_mcp: [90, -2, 0],
    middle_pip: [80, 0, 0],
    middle_dip: [55, 0, 0],
    ring_mcp: [90, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [50, 0, 0],
    pinky_cmc: [4, 2, 0],
    pinky_mcp: [90, 12, 0],
    pinky_pip: [80, 0, 0],
    pinky_dip: [45, 0, 0],
  },
};
