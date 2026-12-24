/** The one who slumps: his weight has gone over to one side, and his top with it, and there he stayed. */
export default {
  format: 1,
  name: 'slumps',
  seed: 1107,
  flesh: {
    sag: 2.4,
    strokes: [
      { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [0.05, 1, 0.05], amount: -0.1 },
      // The top goes over to the left and forward, all of it together.
      { do: 'pull', at: [-20, 80], depth: 30, reach: 15, core: 0.3, by: [-3.5, -1.2, 0.8] },
      // What stays behind sits: a low hip on the right; and the weight comes down on the left.
      { do: 'pull', at: [80, -20], depth: 45, reach: 13, core: 0.4, by: [0.7, 0.1, 0.2] },
      { do: 'pull', at: [-60, -60], depth: 45, reach: 14, core: 0.3, by: [-1.3, -0.5, 0.2] },
    ],
  },
  parts: [
    { id: 'eye', kind: 'eye', at: [-26, 28], depth: 21.5, turn: 10, size: 1.3, grown: 0.55, open: 0.38, lid: 0.12, iris: 'grey', cloud: 0.25, curve: -0.05, aimX: -6, aimY: 8 },
    { id: 'bulge', kind: 'eye', at: [108, 30], depth: 25, turn: 35, size: 1.5, grown: 0.2, open: 0, lid: 0.12, iris: 'brown', cloud: 0.8 },
    { id: 'mouth', kind: 'mouth', at: [30, -8], turn: -32, size: 1.3, open: 0.2, gape: 0.9, deep: 2.2, lip: 0.14, curve: -0.05, grown: 0.4 },
    { id: 'tooth', kind: 'tooth', at: [18, 42], depth: 3, turn: 15, size: 0.62, grown: 0.7, shape: 'peg' },
    { id: 'tooth-under', kind: 'tooth', at: [-14, 60], depth: 14, turn: 80, size: 0.5, grown: 0.5, shape: 'molar' },
    { id: 'nail', kind: 'nail', at: [76, -10], depth: 1, turn: 40, size: 0.5, grown: 0.5, shape: 'curl' },
    { id: 'scar', kind: 'scar', at: [168, 6], turn: 62, size: 2.8, stitches: 7, age: 0.7, bend: 0.12 },
    { id: 'bone', kind: 'bone', at: [120, -10], depth: 52, turn: 20, size: 1.3, grown: 0.4, shape: 'knob' },
    { id: 'hair-top', kind: 'hair', at: [-70, 62], size: 2.6, length: 3.2, thick: 0.7, comb: -120, grown: 0.6 },
    { id: 'hair-side', kind: 'hair', at: [66, 54], size: 1.4, length: 1.6, thick: 0.35, comb: 20, grown: 0.35 },
    { id: 'hair-odd', kind: 'hair', at: [-30, -24], size: 0.7, length: 1.8, thick: 0.25, comb: -70, grown: 0.5 },
  ],
  surface: { mottle: 0.55, veins: 0.5, moles: [[-12, 6, 0.14], [48, 40, 0.1], [170, -12, 0.2]], marks: [] },
};
