/** The one who spreads: low and wide, one end of him a little higher, all there is of a face gone to that end. */
export default {
  format: 1,
  name: 'spreads',
  seed: 3301,
  flesh: {
    sag: 2.0,
    strokes: [
      { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [-0.04, 1, 0.04], amount: 0.24 },
      // One side of him stays up; the other has run out, and is full there too.
      { do: 'pull', at: [50, 45], depth: 50, reach: 14, core: 0.4, by: [0.6, 0.6, 0.2] },
      { do: 'pull', at: [-100, -5], depth: 50, reach: 14, core: 0.45, by: [-1, -0.1, -0.3] },
    ],
  },
  parts: [
    { id: 'eye', kind: 'eye', at: [50, 34], depth: 20, turn: 12, size: 1.2, grown: 0.5, open: 0.34, lid: 0.12, iris: 'green', cloud: 0.35, curve: 0.08, aimX: 10, aimY: -4 },
    { id: 'bulge', kind: 'eye', at: [-26, 48], depth: 24, turn: -15, size: 1.45, grown: 0.2, open: 0, lid: 0.12, iris: 'blue', cloud: 0.85 },
    { id: 'mouth', kind: 'mouth', at: [16, 0], turn: -58, size: 1.25, open: 0.22, gape: 0.9, deep: 2, lip: 0.14, curve: 0.06, grown: 0.4 },
    { id: 'tooth', kind: 'tooth', at: [88, 20], depth: 3, turn: -12, size: 0.6, grown: 0.7, shape: 'molar' },
    { id: 'tooth-under', kind: 'tooth', at: [-14, 12], depth: 13, turn: 45, size: 0.45, grown: 0.4, shape: 'shard' },
    { id: 'nail', kind: 'nail', at: [-76, 22], depth: 1, turn: -60, size: 0.6, grown: 0.45, shape: 'curl' },
    { id: 'scar', kind: 'scar', at: [-40, 0], turn: 18, size: 3, stitches: 8, age: 0.65, bend: 0.1 },
    { id: 'bone', kind: 'bone', at: [-110, 10], depth: 48, turn: 60, size: 1.6, grown: 0.45, shape: 'splinter' },
    { id: 'hair-side', kind: 'hair', at: [-115, 50], size: 3, length: 2.6, thick: 0.6, comb: -100, grown: 0.55 },
    { id: 'hair-brow', kind: 'hair', at: [52, 68], size: 1.2, length: 1.7, thick: 0.5, comb: 30, grown: 0.4 },
    { id: 'hair-odd', kind: 'hair', at: [118, -8], size: 0.6, length: 1.4, thick: 0.3, comb: -90, grown: 0.4 },
  ],
  surface: { mottle: 0.65, veins: 0.4, moles: [[-20, 34, 0.18], [8, 8, 0.1], [-90, -6, 0.12]], marks: [] },
};
