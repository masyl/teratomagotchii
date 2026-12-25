/**
 * The Gotchii of the pixel 3D (docs/BODY.md part 2.6). His numbers are those of src/gotchii/, which this directory may not import: check-body.mjs holds the two together.
 * Flesh: LUMPS and REST_HEIGHT of shape.js, as strokes, to 4 mm. Eyes and mouth: EYES and MOUTH of face.js, an eye as deep as it is seated there. Hair: BLOTCHES of patches.js.
 */
export default {
  format: 1,
  name: 'round',
  seed: 4127,
  flesh: {
    sag: 1.5,
    strokes: [
      { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [0, 1, 0], amount: -0.07 },
      { do: 'pull', at: [-75, 28], depth: 35, reach: 13, core: 0.2, by: [-0.22, 0.12, 0.06] },
      { do: 'pull', at: [70, -8], depth: 35, reach: 12, core: 0.2, by: [0.38, -0.06, 0.14] },
      { do: 'pull', at: [28, 72], depth: 35, reach: 11, core: 0.2, by: [-0.06, -0.38, -0.08] },
      { do: 'pull', at: [170, 20], depth: 35, reach: 14, core: 0.2, by: [0.07, 0.14, -0.39] },
      { do: 'pull', at: [-125, 50], depth: 35, reach: 12, core: 0.2, by: [0.2, -0.28, 0.14] },
    ],
  },
  parts: [
    { id: 'eye', kind: 'eye', at: [-21, 29], depth: 28.41, turn: 0, size: 2.05, grown: 1, open: 1, lid: 0.09, iris: 'black', cloud: 0, wide: 0.72, pupil: 0.8, curve: 0, aimX: 13, aimY: -14 },
    { id: 'eye-small', kind: 'eye', at: [24, 33], depth: 19.4, turn: 0, size: 1.4, grown: 1, open: 0.92, lid: 0.08, iris: 'black', cloud: 0, wide: 0.72, pupil: 0.8, curve: -0.04, aimX: -14, aimY: -17 },
    { id: 'mouth', kind: 'mouth', at: [4, 6], turn: 5, size: 1.2, open: 0.8, gape: 1.15, deep: 1.8, lip: 0.16, curve: 0.32, grown: 1, tooth: 0.41 },
    { id: 'hair-top', kind: 'hair', at: [-50, 67], size: 2.81, length: 2.6, thick: 1, comb: -120, grown: 1, dark: 1, stand: 1 },
    { id: 'hair-side', kind: 'hair', at: [84, 32], size: 2.2, length: 2.1, thick: 1, comb: -60, grown: 1, dark: 1, stand: 1 },
    { id: 'hair-cheek', kind: 'hair', at: [-54, -4], size: 1.71, length: 1.5, thick: 1, comb: 120, grown: 1, dark: 1, stand: 1 },
  ],
  surface: { mottle: 0.12, veins: 0, calm: 1, moles: [], marks: [] },
};
