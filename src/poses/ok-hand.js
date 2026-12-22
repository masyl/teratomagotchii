/**
 * OK hand 👌 — the thumb and index tips touching in a ring, the other three fingers up (cultural.md
 * H1, emojis.md 👌). OK almost everywhere; zero or worthless in France (mostly the south) and
 * Tunisia, money in Japan (palm up), three in Chinese counting; a vulgar insult in Turkey, Greece,
 * Brazil and much of Latin America and the Middle East; co-opted as a "white power" sign since a
 * 2017 hoax (ADL: most uses are innocent). Also the vitarka mudra's shape (sacred, not this pose).
 * As the vendors draw it (the Emoji pass's OK hand, the same shape and view): the ring on the left
 * of the screen, the three fingers fanned up to the right, the back of the hand turned 48° to the
 * thumb side and tipped 35° toward the camera so the ring opens toward the viewer instead of
 * edge-on. The rig's short thumb cannot meet the index pad to pad: the index curls down (twisted
 * toward the thumb, so its bend opens the ring sideways) and its tip rests on the thumb tip, which
 * keeps a hole that survives the stroke.
 */
export default {
  id: 'ok-hand',
  label: 'OK hand',
  glyph: '👌',
  pack: 'cultural',
  sets: ['emoji', 'counting'],
  tags: ['approval', 'counting', 'done', 'calm', 'japan', 'china', 'cultural', 'sensitive'],
  description: 'Thumb and index in a ring: OK; zero in France, money in Japan, three in China; an insult in Brazil and Turkey.',
  hotspot: 'thumb_tip',
  facing: 'side',
  brief: 'OK hand: the thumb tip and the index tip touching in a round ring with a clear hole, on the left of the screen; middle, ring and pinky straight and fanned up to the right as three separate bars. Back of the hand turned toward the thumb side and tipped toward the camera so the ring faces the viewer.',
  // Yaw 48 turns the thumb side toward the camera (more stacks the three fingers into one bar),
  // pitch 35 tips the fingertips forward so the ring is seen open, roll 9 stands the fan upright.
  root: [35, 48, 9],
  joints: {
    // Thumb opposed (twisted −60 so its pad turns toward the index), its IP bent up into the ring.
    thumb_cmc: [41, -3, -60],
    thumb_mcp: [-20, 0, 0],
    thumb_ip: [42, 0, 0],
    // Index cupped at the cmc and bent mostly at the knuckle; the twist turns its curl toward the
    // thumb so the loop opens sideways (a round hole) instead of folding flat onto the palm.
    index_cmc: [6, 0, 10],
    index_mcp: [75, 8, 20],
    index_pip: [40, 0, 0],
    index_dip: [21, 0, 0],
    // The other three straight, fanned a little wider than bind so each reads as its own bar.
    middle_mcp: [0, 2, 0],
    ring_mcp: [0, -6, 0],
    pinky_mcp: [0, -12, 0],
  },
};
