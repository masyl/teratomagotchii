/** The one who leans: his top has slid over to a side, and he rests on a roll of himself. */
export default {
  format: 1,
  name: 'leans',
  seed: 1107,
  flesh: {
    sag: 1.5,
    strokes: [
      { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [0.2, 1, 0.1], amount: -0.12 },
      // The top goes over to the left, and hangs.
      { do: 'pull', at: [0, 90], depth: 45, reach: 10, core: 0.2, by: [-4.4, -0.2, 0.9] },
      { do: 'pull', at: [-60, 50], depth: 40, reach: 7, core: 0.2, by: [-1.6, -2, 0.8] },
      // What it left behind: a hip that sits, and a belly.
      { do: 'pull', at: [70, -35], depth: 45, reach: 7, core: 0.2, by: [2.4, -1, 0.5] },
      { do: 'pull', at: [0, -30], depth: 45, reach: 7, core: 0.2, by: [-0.4, -0.5, 1.7] },
      // The creases between them.
      { do: 'pull', at: [-62, 2], depth: 0, reach: 2.3, by: [1.1, 0.2, -0.7], broad: [1.1, -0.8, 2.2] },
      { do: 'pull', at: [52, 16], depth: 0, reach: 2.5, by: [-0.45, -0.1, -0.9], broad: [1.2, 2.2, -0.5] },
      { do: 'pull', at: [130, 5], depth: 0, reach: 2.6, by: [-0.8, 0, 0.9], broad: [0.6, 2.4, 0.5] },
      // Lumps, soft ones.
      { do: 'pull', at: [160, 25], depth: 30, reach: 5, core: 0.3, by: [0.5, 0.5, -1.3] },
      { do: 'pull', at: [-130, -20], depth: 35, reach: 5, core: 0.3, by: [-1.1, -0.2, -0.9] },
      { do: 'pull', at: [44, 50], depth: 30, reach: 4.6, core: 0.3, by: [0.8, 0.9, 0.3] },
      { do: 'pull', at: [-28, 66], depth: 24, reach: 3.6, core: 0.3, by: [-0.1, 0.6, 0.3] },
    ],
  },
  parts: [
    { id: 'eye', kind: 'eye', at: [-24, 12], depth: 13.5, turn: 14, size: 1.4, grown: 0.55, open: 0.5, lid: 0.16, iris: 'grey', cloud: 0.25, curve: -0.12 },
    { id: 'bulge', kind: 'eye', at: [78, 12], depth: 17, turn: 35, size: 1.35, grown: 0.2, open: 0, lid: 0.14, iris: 'brown', cloud: 0.8 },
    { id: 'mouth', kind: 'mouth', at: [22, -20], turn: -20, size: 1.5, open: 0.22, gape: 1.1, deep: 2.2, lip: 0.24, curve: -0.35, grown: 0.4 },
    { id: 'tooth', kind: 'tooth', at: [18, 30], depth: 2, turn: 15, size: 0.55, grown: 0.7, shape: 'peg' },
    { id: 'tooth-under', kind: 'tooth', at: [-14, 52], depth: 14, turn: 80, size: 0.5, grown: 0.5, shape: 'molar' },
    { id: 'nail', kind: 'nail', at: [104, -8], depth: 1, turn: 40, size: 0.42, grown: 0.5, shape: 'curl' },
    { id: 'scar', kind: 'scar', at: [150, 30], turn: 62, size: 2.8, stitches: 7, age: 0.7, bend: 0.12 },
    { id: 'bone', kind: 'bone', at: [120, -10], depth: 52, turn: 20, size: 1.3, grown: 0.4, shape: 'knob' },
    { id: 'hair-top', kind: 'hair', at: [-70, 62], size: 2.6, length: 3.4, thick: 0.7, comb: -120, grown: 0.6 },
    { id: 'hair-side', kind: 'hair', at: [95, 48], size: 1.4, length: 1.6, thick: 0.35, comb: 20, grown: 0.35 },
    { id: 'hair-odd', kind: 'hair', at: [-14, -34], size: 0.7, length: 2.1, thick: 0.25, comb: -70, grown: 0.5 },
  ],
  surface: { mottle: 0.55, veins: 0.5, moles: [[-12, 8, 0.14], [48, 30, 0.1], [170, -12, 0.2]], marks: [] },
};
