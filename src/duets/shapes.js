/**
 * Handshapes for two-hand emotes (src/duets/*.js): absolute joint angles in the right-hand
 * convention (the helping hand's mirror makes them read as its left hand); omitted joints go to
 * bind. A key may also name a pose id (`shape: 'fist'`), or add joints over a shape (`joints`).
 */

/** An open hand, fingers straight and pressed together, the thumb alongside: a slap, a palm. */
export const FLAT = {
  thumb_cmc: [10, -6, -10],
  thumb_mcp: [-6, 0, 0],
  thumb_ip: [-6, 0, 0],
  index_mcp: [0, -8, 0],
  middle_mcp: [0, -2, 0],
  ring_cmc: [3, 0, 0],
  ring_mcp: [0, 5, 0],
  pinky_cmc: [6, 0, 0],
  pinky_mcp: [0, 12, 0],
};

/** An open hand, relaxed: fingers a little apart and softly bent (a hand on its way somewhere). */
export const OPEN = {
  thumb_cmc: [6, 4, 0],
  index_mcp: [6, -2, 0],
  index_pip: [8, 0, 0],
  middle_mcp: [6, 0, 0],
  middle_pip: [8, 0, 0],
  ring_mcp: [8, 2, 0],
  ring_pip: [10, 0, 0],
  pinky_mcp: [10, 6, 0],
  pinky_pip: [10, 0, 0],
};

/** Every finger flung wide open: the burst of the exploding fist bump. */
export const SPLAY = {
  thumb_cmc: [-6, 22, 0],
  thumb_mcp: [-8, 0, 0],
  thumb_ip: [-12, 0, 0],
  index_mcp: [-10, 18, 0],
  middle_mcp: [-10, 4, 0],
  ring_mcp: [-10, -12, 0],
  pinky_mcp: [-10, -22, 0],
  index_pip: [-4, 0, 0],
  middle_pip: [-4, 0, 0],
  ring_pip: [-4, 0, 0],
  pinky_pip: [-4, 0, 0],
};

/** A tight fist, thumb across the curled fingers (the launch Fist). */
export const FIST = {
  index_mcp: [80, -13, 0],
  index_pip: [95, 0, 0],
  index_dip: [16, 0, 0],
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
};

/**
 * Steepled: fingers straight and a little apart, the hand cupped a touch at the knuckles so the
 * fingertips lead (they meet the other hand's), the thumb up along the index.
 */
export const STEEPLE = {
  thumb_cmc: [14, -4, -8],
  thumb_mcp: [4, 0, 0],
  thumb_ip: [4, 0, 0],
  index_mcp: [16, -3, 0],
  index_pip: [6, 0, 0],
  middle_mcp: [16, -1, 0],
  middle_pip: [6, 0, 0],
  ring_mcp: [16, 1, 0],
  ring_pip: [6, 0, 0],
  pinky_mcp: [16, 4, 0],
  pinky_pip: [6, 0, 0],
};

/** The index straight out, the others curled into the palm and the thumb tucked on them: a poke. */
export const POKE = {
  thumb_cmc: [30, -24, -40],
  thumb_mcp: [20, 0, 0],
  thumb_ip: [20, 0, 0],
  index_mcp: [0, -4, 0],
  middle_mcp: [90, -2, 0],
  middle_pip: [85, 0, 0],
  middle_dip: [45, 0, 0],
  ring_mcp: [92, 5, 0],
  ring_pip: [82, 0, 0],
  ring_dip: [40, 0, 0],
  pinky_cmc: [8, 0, 0],
  pinky_mcp: [95, 12, 0],
  pinky_pip: [78, 0, 0],
  pinky_dip: [40, 0, 0],
};

/**
 * The ring of 👌, opened as wide as the rig's short thumb allows: the index curled into a hook that
 * the thumb meets, the other three fingers up and a little apart (the hole of finger-in-the-hole).
 */
export const RING = {
  thumb_cmc: [40, -24, -30],
  thumb_mcp: [10, 0, 0],
  thumb_ip: [10, 0, 0],
  index_mcp: [45, -4, 0],
  index_pip: [65, 0, 0],
  index_dip: [40, 0, 0],
  middle_mcp: [6, 0, 0],
  ring_mcp: [8, -4, 0],
  pinky_mcp: [10, -8, 0],
};

/**
 * The left hand's keys of a symmetric duet: the right hand's, mirrored across the meeting point
 * (x of `at` negated). Shapes and facings stay as written: the helping hand's own mirror turns them
 * into its left hand's mirror image. `patch(key, i)` may change a key.
 */
export function mirrorHand(hand, patch = null) {
  return {
    ...hand,
    keys: hand.keys.map((key, i) => {
      const out = { ...key, ...(key.at ? { at: [-key.at[0], key.at[1], key.at[2] ?? 0] } : {}) };
      return patch ? { ...out, ...patch(out, i) } : out;
    }),
  };
}
