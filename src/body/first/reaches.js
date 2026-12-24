/** The one who reaches: tall, narrow in the middle, his head end bent the other way, looking up at whoever is there. */
export default {
  format: 1,
  name: 'reaches',
  seed: 2203,
  flesh: {
    sag: 1.3,
    strokes: [
      { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [0.15, 1, 0.05], amount: -0.4 },
      // A foot that spreads to one side, and a belly over it.
      { do: 'pull', at: [-70, -50], depth: 45, reach: 7.5, core: 0.2, by: [-2.2, -0.4, 0.8] },
      { do: 'pull', at: [30, -35], depth: 45, reach: 6.5, core: 0.2, by: [0.9, -0.5, 1.5] },
      { do: 'pull', at: [130, -40], depth: 45, reach: 6.5, core: 0.2, by: [1, -0.2, -1.4] },
      // The upper half bends to the right and looks up; it is the smaller one.
      { do: 'pull', at: [0, 90], depth: 45, reach: 9, core: 0.25, by: [3.3, 0.3, 0.8] },
      { do: 'pull', at: [55, 60], depth: 30, reach: 5, core: 0.3, by: [1.2, -0.5, 0.6] },
      { do: 'pull', at: [-75, 72], depth: 25, reach: 4.4, core: 0.3, by: [-1, 1.1, -0.3] },
      // Where he bends he creases.
      { do: 'pull', at: [72, 14], depth: 0, reach: 2.6, by: [-1.5, -0.1, -0.4], broad: [-0.5, 0.4, 2.6] },
      { do: 'pull', at: [-20, -6], depth: 0, reach: 2.2, by: [0.3, 0.1, -1], broad: [2.8, -0.9, 0.6] },
      { do: 'pull', at: [-150, 5], depth: 0, reach: 2.6, by: [0.5, 0, 1.1], broad: [2.4, 0.5, -1.2] },
      // Lumps.
      { do: 'pull', at: [-95, 20], depth: 25, reach: 4, core: 0.35, by: [-1.1, 0.2, -0.1] },
      { do: 'pull', at: [170, 45], depth: 25, reach: 4, core: 0.35, by: [0.2, 0.4, -1.1] },
      { do: 'pull', at: [14, 24], depth: 26, reach: 4, core: 0.3, by: [0.1, -0.4, 0.8] },
      // The nub.
      { do: 'pull', at: [108, 30], depth: 34, reach: 4.4, core: 0.3, by: [1.5, 0.5, -0.6] },
    ],
  },
  parts: [
    { id: 'eye', kind: 'eye', at: [32, 57], depth: 12.5, turn: 4, size: 1.3, grown: 0.6, open: 0.55, lid: 0.15, iris: 'brown', cloud: 0.15, curve: -0.15 },
    { id: 'bulge', kind: 'eye', at: [-62, 34], depth: 17, turn: -50, size: 1.2, grown: 0.15, open: 0, lid: 0.14, iris: 'milk', cloud: 0.9 },
    { id: 'mouth', kind: 'mouth', at: [-4, 12], turn: 34, size: 1.4, open: 0.18, gape: 0.9, deep: 1.7, lip: 0.2, curve: 0.3, grown: 0.4 },
    { id: 'tooth', kind: 'tooth', at: [58, 22], depth: 1.5, turn: -30, size: 0.6, grown: 0.8, shape: 'shard' },
    { id: 'tooth-under', kind: 'tooth', at: [-18, 58], depth: 13, turn: 10, size: 0.45, grown: 0.4, shape: 'peg' },
    { id: 'nail', kind: 'nail', at: [112, 44], depth: 1, turn: 90, size: 0.36, grown: 0.6, shape: 'flat' },
    { id: 'scar', kind: 'scar', at: [-24, -34], turn: -14, size: 2.6, stitches: 6, age: 0.75, bend: -0.15 },
    { id: 'bone', kind: 'bone', at: [-160, 40], depth: 45, turn: 0, size: 1.5, grown: 0.5, shape: 'rib' },
    { id: 'hair-top', kind: 'hair', at: [-80, 74], size: 1.8, length: 4.2, thick: 0.45, comb: 160, grown: 0.5 },
    { id: 'hair-neck', kind: 'hair', at: [165, 28], size: 2.4, length: 2.4, thick: 0.6, comb: -90, grown: 0.6 },
    { id: 'hair-odd', kind: 'hair', at: [-40, -2], size: 0.6, length: 1.3, thick: 0.3, comb: -20, grown: 0.4 },
  ],
  surface: { mottle: 0.45, veins: 0.65, moles: [[12, 34, 0.12], [-120, 20, 0.16]], marks: [] },
};
