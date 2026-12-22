/**
 * Thumb-first three — thumb, index and middle up: three in German, French and Italian counting
 * (counting starts at the thumb), 8 in coastal southern China. The same digits are the Serbian
 * three-finger salute, a national and nationalist sign that provokes Croats, Bosniaks and Kosovar
 * Albanians, hence the flag; spread wide on an outstretched arm they are the Kühnengruß (a
 * watchlist shape), so the index and middle stay close and the thumb only half out.
 * Back of the hand to the camera, the way it is held up to order three of something; tipped toward
 * the viewer so the thumb stands clear of the palm as its own bar. Raised palm out, the same digits
 * are also the Latin blessing (sacred, reference only): the back facing keeps it off that reading.
 */
export default {
  id: 'three-thumb',
  label: 'Thumb-first three',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'europe', 'balkans', 'china', 'cultural', 'sensitive'],
  description: 'Thumb, index, middle up: three in German, French and Italian counting, eight in southern China; also the Serbian salute.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'Counting three from the thumb: thumb, index and middle extended, ring and pinky curled tight. Index and middle straight up and slightly apart, the thumb out at about 45° to the upper left as its own bar with a clear crotch. Back of the hand toward the camera, upright, tipped toward the viewer so the curled ring and pinky read as knuckle bumps on the right.',
  // Pitch 25 lets the thumb stand clear of the palm (square on it melts into the heel); the raised
  // fingers' flex cancels it so they stay full length.
  root: [25, 0, 0],
  joints: {
    // Index and middle: upright, a narrow gap between them (index at the bind fan, middle closed in).
    index_mcp: [25, 0, 0],
    middle_mcp: [25, -6, 0],
    // Ring and pinky curled as in Fuck You (seen from the back, tipped: knuckle bumps).
    ring_cmc: [6, 0, 0],
    ring_mcp: [65, 4, 0],
    ring_pip: [110, 0, 0],
    ring_dip: [46, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [50, 14, 0],
    pinky_pip: [115, 0, 0],
    pinky_dip: [70, 0, 0],
    // Thumb swung out a little and lifted off the palm, tip bent back a touch: a bar ~40° above
    // level (more spread lays it flat into a Loser L foot).
    thumb_cmc: [15, 15, -30],
    thumb_ip: [-10, 0, 0],
  },
};
