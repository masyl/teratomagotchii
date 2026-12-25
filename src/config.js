/** Constants of the shell, the hands and the pixels. Units: cm, seconds, degrees, CSS px. */
export const CONFIG = {
  /** cm per rig unit (u): the palm is 60 u, 9.6 cm wide. */
  handScale: 0.16,
  /** Grid spacing of the hand mesh in u (about 21k triangles). */
  handResolution: 1.5,
  pixel: {
    /**
     * The six densities: CSS px per pixel, the same for the hands and the world on every screen. The last one comes
     * around before the first: a step is kept by its index (settings, `px=`), so a new one is added at the end.
     */
    steps: [2, 3, 4, 6, 9, 1],
    /** Index of the default step. */
    step: 1,
  },
  /** The one-pixel outline around what a hand would act on: display colour, and how much of it shows. */
  outline: { color: '#fff0cf', strength: 0.5 },
  /** The start camera (the scene definition takes over on scene entry). */
  camera: { fov: 52, near: 1, far: 400, position: [0, 36, 44], target: [0, 0.6, -4] },
  hand: {
    /** Where the right hand comes from, below and beside the view, in camera space (+X right, +Y up, −Z forward); x is mirrored for the left. */
    from: [24, -32, -6],
    /** Exponential approach of the hand to its aim, 1/s. */
    follow: 16,
    /** How far a hand hovers back along the pointer's ray, cm. */
    hover: 3,
    /** Distance between the two hands' aims in 'both' mode at spread 1, cm. */
    gap: 15,
    /** Rest spot of the right hand on the table (world); x is mirrored for the left. */
    rest: [21, 3, 9],
  },
  /** Auto-update: how often the released version is asked for, and how long the notice shows before the reload, and how long nothing is pressed before the hand is at rest; the same while something is half done (`view.midway`), ms. */
  update: { every: 30000, notice: 1200, rest: 1500, midway: 120000 },
};
