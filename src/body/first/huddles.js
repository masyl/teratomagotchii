/** The one who huddles: wide and low, all there is of a face crowded into one corner of him, and a great deal of him that is only him. */
export default {
  format: 1,
  name: 'huddles',
  seed: 3301,
  flesh: {
    sag: 1.4,
    strokes: [
      { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [-0.15, 1, 0.1], amount: 0.2 },
      { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [1, 0.1, 0.3], amount: -0.16 },
      // The heavy side, to the left: a hump, and what sags from it.
      { do: 'pull', at: [-80, 40], depth: 45, reach: 8, core: 0.2, by: [-1.6, 2.2, -0.3] },
      { do: 'pull', at: [-60, -25], depth: 45, reach: 6.5, core: 0.2, by: [-1.5, -0.6, 1] },
      { do: 'pull', at: [165, 0], depth: 45, reach: 7, core: 0.2, by: [0.4, 0.2, -1.6] },
      // The corner with the face draws itself together, and leans out.
      { do: 'pull', at: [58, 28], depth: 40, reach: 6, core: 0.3, by: [1.2, 0.9, 1.3] },
      { do: 'pull', at: [30, -35], depth: 40, reach: 5, core: 0.2, by: [0.4, -0.3, 1.3] },
      // The deep fold between the two, and a smaller one under the hump.
      { do: 'pull', at: [6, 40], depth: 0, reach: 2.8, by: [0.1, -1.5, -0.9], broad: [0.9, 1.6, -2.2] },
      { do: 'pull', at: [-40, 0], depth: 0, reach: 2.2, by: [0.6, 0.2, -1], broad: [2.6, 0.9, 1.4] },
      { do: 'pull', at: [115, 5], depth: 0, reach: 2.4, by: [-1, 0, 0.6], broad: [0.6, 2.4, 0.8] },
      // Lumps.
      { do: 'pull', at: [-15, 65], depth: 25, reach: 3.8, core: 0.35, by: [-0.2, 0.9, 0.2] },
      { do: 'pull', at: [-130, 25], depth: 25, reach: 4.2, core: 0.35, by: [-0.9, 0.4, -0.8] },
      // A flap of skin that hangs over: nearly an ear.
      { do: 'pull', at: [120, 55], depth: 12, reach: 3, core: 0.4, by: [0.7, 1.7, -0.6] },
      { do: 'press', at: [120, 55], depth: 4, reach: 3, along: [0.6, 0, 1], amount: 0.45 },
      { do: 'pull', at: [120, 55], depth: 2, reach: 2.4, core: 0.2, by: [1.1, -0.7, 0.3] },
    ],
  },
  parts: [
    { id: 'eye', kind: 'eye', at: [44, 38], depth: 12, turn: 12, size: 1.2, grown: 0.5, open: 0.45, lid: 0.17, iris: 'green', cloud: 0.35, curve: 0.25 },
    { id: 'bulge', kind: 'eye', at: [98, 27], depth: 14.5, turn: -15, size: 1.25, grown: 0.2, open: 0, lid: 0.14, iris: 'blue', cloud: 0.85 },
    { id: 'mouth', kind: 'mouth', at: [36, -6], turn: 22, size: 1.45, open: 0.25, gape: 1, deep: 2, lip: 0.24, curve: 0.4, grown: 0.4 },
    { id: 'tooth', kind: 'tooth', at: [68, 8], depth: 2, turn: -12, size: 0.55, grown: 0.7, shape: 'molar' },
    { id: 'tooth-under', kind: 'tooth', at: [10, 18], depth: 13, turn: 45, size: 0.45, grown: 0.4, shape: 'shard' },
    { id: 'nail', kind: 'nail', at: [-64, 30], depth: 1, turn: -60, size: 0.45, grown: 0.45, shape: 'curl' },
    { id: 'scar', kind: 'scar', at: [-48, 12], turn: 22, size: 3.1, stitches: 8, age: 0.65, bend: 0.1 },
    { id: 'bone', kind: 'bone', at: [-110, 10], depth: 48, turn: 60, size: 1.6, grown: 0.45, shape: 'splinter' },
    { id: 'hair-side', kind: 'hair', at: [-120, 48], size: 3, length: 2.8, thick: 0.6, comb: -100, grown: 0.55 },
    { id: 'hair-brow', kind: 'hair', at: [40, 62], size: 1.1, length: 1.9, thick: 0.5, comb: 30, grown: 0.4 },
    { id: 'hair-odd', kind: 'hair', at: [118, -12], size: 0.6, length: 1.4, thick: 0.3, comb: -90, grown: 0.4 },
  ],
  surface: { mottle: 0.65, veins: 0.4, moles: [[-20, 30, 0.18], [5, 5, 0.1], [-90, -10, 0.12]], marks: [] },
};
