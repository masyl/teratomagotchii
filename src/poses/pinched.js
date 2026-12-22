/**
 * Pinched 🤌 — seen from the thumb side, three-quarter from below the wrist (camera in the hand
 * frame ≈ radial 0.63, proximal 0.60, palmar 0.50), so the thumb is the nearest digit and the
 * four fingers stand up behind it and close into one bud at the top.
 *
 * The rig's thumb is short (its tip cap reaches ~41 u from its CMC), so the bud cannot sit high
 * above the knuckles: the fingers flex mostly at the MCP and come down to meet it. A pure profile
 * (radial edge square to the camera) then stacks the four fingers in depth and reads as a beak or a
 * sock puppet; turning ~40° toward the wrist and rolling the fingers upright spreads them into four
 * converging bars (pinky on the left, then ring, middle at the apex, index on the right) with the
 * thumb crossing in front of them from the heel to press the index.
 * Compromise: the thumb tip meets the index just below its DIP, not the fingertip pads. Folding the
 * fingers further down onto it turns the bud into a fist; this is the tallest bud it can still touch.
 * (Bunching all five tips into one point needs a longer thumb in spec.js, not a different pose.)
 */
export default {
  id: 'pinched',
  label: 'Pinched',
  glyph: '🤌',
  pack: 'launch',
  sets: ['emoji'],
  tags: ['question', 'wait', 'emphatic', 'italy', 'launch', 'sensitive'],
  description: "Fingertips pinched together, pointing up: Italian 'what do you want?'; in the Arab world and Israel, 'wait, patience'.",
  // The middle fingertip is the apex of the bud on screen (the ring tip sits just below it).
  hotspot: 'middle_tip',
  facing: 'side',
  brief: 'Pinched fingers (🤌, "ma che vuoi?"): all fingertips gathered into one bud pointing up, fingers flexed mostly at the MCP and converging, the thumb pad pressed against the index from the front. Seen from the thumb side and a little from below the wrist: the thumb is the nearest digit, crossing up from the heel, and the four fingers stand behind it as converging bars that close into one rounded apex at the top. The heel/thenar is the round base, lower left.',
  // Pitch −130 turns the palm up and tips the fingertips away from the viewer (we look up from below
  // the wrist); yaw 39 brings the thumb side round to the camera; roll 173 stands the finger bars
  // upright with the heel at lower left, leaning like the vendor emoji. Rolling it more upright
  // (176+) makes the thumb and palm edges graze each other in the three-quarter view and merge into
  // a thick ink band.
  root: [-130, 39, 173],
  joints: {
    // Thumb opposed and straight, its tip at the end of its reach, pressing the index just below the
    // DIP (surfaces touching, so one line, no wedge).
    thumb_cmc: [23, -41, 0],
    thumb_mcp: [-2, 0, 0],
    thumb_ip: [0, 0, 0],
    // Index: most MCP flex, closed hard toward the middle (spread −30, bend plane turned with twist)
    // so it folds down onto the thumb.
    index_mcp: [68, -30, -20],
    index_pip: [33, 0, 0],
    index_dip: [11, 0, 0],
    // Middle: least MCP flex, more PIP, so its tip is the apex of the bud; spread +7 moves it toward
    // the index so the ring shows as its own bar beside it instead of a sliver. Twist −10 turns its
    // curl toward the ring and the slightly straighter PIP/DIP lift its tip clear of the index: the
    // apex shows a round cap instead of a crescent wedged behind the index tip, and the middle and
    // ring tips touch (one shared line) instead of nearly touching.
    middle_mcp: [44, 7, -10],
    middle_pip: [46, 0, 0],
    middle_dip: [14, 0, 0],
    // Ring and pinky step down from the apex on the left; a little cmc spread/twist cups them so their
    // tips reach the bunch. Spread kept small so each one stays a readable bar (more spread tucks the
    // ring behind its neighbours as a thin wedge of ink).
    ring_cmc: [0, -6, 10],
    ring_mcp: [47, 12, 0],
    ring_pip: [45, 0, 0],
    ring_dip: [14, 0, 0],
    pinky_cmc: [1, 6, 10],
    pinky_mcp: [79, 5, 5],
    pinky_pip: [0, 0, 0],
    pinky_dip: [1, 0, 0],
  },
};
