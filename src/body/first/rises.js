/** The one who rises: drawn up taller than he is wide, his weight low in him, and his top gone a little aside. */
export default {
  format: 1,
  name: 'rises',
  seed: 2203,
  flesh: {
    sag: 2.4,
    strokes: [
      { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [0.05, 1, 0], amount: -0.32 },
      // The upper half of him goes over to the right, and stays full.
      { do: 'turn', at: [0, 90], depth: 45, reach: 15, core: 0.3, about: [0.3, 0, 1], angle: -28 },
      // The weight is low in him, and in front.
      { do: 'pull', at: [-20, -30], depth: 45, reach: 13, core: 0.35, by: [-0.5, -0.8, 0.8] },
      { do: 'pull', at: [-60, 60], depth: 20, reach: 11, core: 0.3, by: [-0.1, -0.4, -0.2] },
    ],
  },
  parts: [
    { id: 'eye', kind: 'eye', at: [36, 52], depth: 20, turn: 4, size: 1.2, grown: 0.6, open: 0.42, lid: 0.12, iris: 'brown', cloud: 0.15, curve: -0.05, aimX: 8, aimY: 14 },
    { id: 'bulge', kind: 'eye', at: [-46, 24], depth: 24, turn: -50, size: 1.45, grown: 0.15, open: 0, lid: 0.12, iris: 'milk', cloud: 0.9 },
    { id: 'mouth', kind: 'mouth', at: [14, 2], turn: 24, size: 1.2, open: 0.18, gape: 0.8, deep: 1.7, lip: 0.13, curve: -0.05, grown: 0.4 },
    { id: 'tooth', kind: 'tooth', at: [60, 14], depth: 3, turn: -30, size: 0.65, grown: 0.8, shape: 'shard' },
    { id: 'tooth-under', kind: 'tooth', at: [-18, 58], depth: 13, turn: 10, size: 0.45, grown: 0.4, shape: 'peg' },
    { id: 'nail', kind: 'nail', at: [116, 34], depth: 1, turn: 90, size: 0.5, grown: 0.6, shape: 'flat' },
    { id: 'scar', kind: 'scar', at: [-28, -14], turn: -14, size: 2.6, stitches: 6, age: 0.75, bend: -0.15 },
    { id: 'bone', kind: 'bone', at: [-160, 40], depth: 45, turn: 0, size: 1.5, grown: 0.5, shape: 'rib' },
    { id: 'hair-top', kind: 'hair', at: [-80, 76], size: 1.8, length: 3.6, thick: 0.45, comb: 160, grown: 0.5 },
    { id: 'hair-neck', kind: 'hair', at: [165, 28], size: 2.4, length: 2.2, thick: 0.6, comb: -90, grown: 0.6 },
    { id: 'hair-odd', kind: 'hair', at: [40, -22], size: 0.6, length: 1.3, thick: 0.3, comb: -20, grown: 0.4 },
  ],
  surface: { mottle: 0.45, veins: 0.65, moles: [[12, 34, 0.12], [-120, 20, 0.16]], marks: [] },
};
