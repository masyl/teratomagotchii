/**
 * Palm down 🫳 — a flat hand held out palm down, fingers relaxed and drooping, seen from the thumb
 * side. Vendors draw it with the fingers to the right and the thumb hanging on the near side, which
 * is a left hand; this right hand points left so its thumb hangs on the near side too (the mirror
 * of the vendor art, like Point left), as Palm up 🫴 rolled over.
 */
export default {
  id: 'palm-down',
  label: 'Palm down',
  glyph: '🫳',
  pack: 'emoji',
  tags: ['drop', 'down', 'calm', 'emoji'],
  description: "Open hand held out palm down: let it drop, calm down, or 'about this high'.",
  hotspot: 'palm_center',
  facing: 'side',
  brief: 'Palm-down hand: an open hand held out level, palm toward the floor, fingers relaxed and drooping at the tips, their tips stepping down behind the index; the thumb hanging below on the near side as its own bar. Seen from the thumb side, wrist on the right, fingers pointing left. Hotspot: the centre of the palm, where something would be dropped or patted.',
  // Palm up's facing rolled over: yaw 84 shows the thumb side, roll 95 lays the hand down with the
  // fingers to the left (dipping a little) and the palm toward the floor.
  root: [0, 84, 95],
  joints: {
    // Thumb hanging down from the palm (flexed toward it), toward the index, softly bent.
    thumb_cmc: [35, -20, 0],
    thumb_mcp: [10, 0, 0],
    thumb_ip: [10, 0, 0],
    // Fan closed; the droop grows index → pinky so each fingertip steps down behind the one in front,
    // gently (a deeper curl turns the steps into claw loops at icon size).
    index_mcp: [6, -7, 0],
    index_pip: [8, 0, 0],
    index_dip: [4, 0, 0],
    middle_mcp: [12, -2, 0],
    middle_pip: [14, 0, 0],
    middle_dip: [6, 0, 0],
    ring_mcp: [18, 4, 0],
    ring_pip: [20, 0, 0],
    ring_dip: [9, 0, 0],
    pinky_mcp: [24, 10, 0],
    pinky_pip: [26, 0, 0],
    pinky_dip: [12, 0, 0],
  },
};
