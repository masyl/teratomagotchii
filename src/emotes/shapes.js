/**
 * Handshapes emotes blend in with `set` (absolute joint angles; omitted joints go to bind).
 * See docs/research/improvements/04-emote-bye-bye.md, "Handshape presets".
 */

/** The brand mark's open hand: the bind fan closed so the fingers touch; the bind thumb is the mark's. */
export const OPEN = {
  index_mcp: [0, -8, 0],
  middle_mcp: [0, -2, 0],
  ring_mcp: [0, 5, 0],
  pinky_mcp: [0, 12, 0],
};

/** Limp: every finger softly bent, a little more toward the pinky; the thumb falls in. */
export const LIMP = {
  thumb_cmc: [12, -8, 8],
  thumb_mcp: [10, 0, 0],
  thumb_ip: [14, 0, 0],
  index_mcp: [12, -3, 0],
  index_pip: [16, 0, 0],
  index_dip: [8, 0, 0],
  middle_mcp: [16, -1, 0],
  middle_pip: [20, 0, 0],
  middle_dip: [10, 0, 0],
  ring_mcp: [20, 2, 0],
  ring_pip: [24, 0, 0],
  ring_dip: [11, 0, 0],
  pinky_mcp: [25, 5, 0],
  pinky_pip: [26, 0, 0],
  pinky_dip: [12, 0, 0],
};
