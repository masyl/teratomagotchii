/** The patches he is born with: where the middle of each is, how wide it is (its radius, degrees), its locks and how long they are, cm. */
export const BORN = [
  { at: [-50, 67], angle: 23, locks: 15, length: 2.6 },
  { at: [84, 32], angle: 18, locks: 9, length: 2.1 },
  { at: [-54, -4], angle: 14, locks: 6, length: 1.5 },
];

/**
 * The numbers of his hair beside those of the scissors and the comb (careConfig.js). ALL PROVISIONAL. A lock's `long` is 1 at the length it is born with.
 * No imports, so scripts can read it too.
 */
export const HAIR = {
  /** So many patches at most, the three he is born with among them, and so many locks in all of them. */
  patches: 12,
  locks: 210,
  /** What the razor leaves; under `short` the skin shows through it. */
  stubble: 0.03,
  short: 0.1,
  /** GROW: one press adds `step`, to `longest` at most; it takes `seconds`, each lock starting up to `late` s after the first. */
  grow: { step: 0.5, longest: 3, seconds: [0.55, 0.95], late: 0.3 },
  /** Locks in a patch: its radius in degrees squared, times this, times how thick it is, 0..1. */
  density: 0.056,
  /** The razor: how far around its blade it takes the hair, degrees; what a whole patch of hair off him adds to his dirt; so much hair makes a tuft. */
  razor: { reach: 12, dirt: 0.01, tuft: 0.6, tickles: [1.1, 2] },
  /**
   * The cream. A dab reaches `reach` degrees; it sinks in by itself in `sinks` s, or after `rubs` cm of rubbing within `near` degrees of it; a hand that only presses on it does as much as `pressed` cm/s. From it comes a patch with a radius of `size`
   * degrees and locks of `length` cm, `sprouts` of that at first, `thick`; one inside a patch makes it `thicker`, one beside it larger, up to `widest` degrees.
   */
  cream: { reach: 9, sinks: 4, rubs: 5, pressed: 5, near: 16, size: [12, 16], length: [1.8, 2.6], thick: 0.6, thicker: 0.2, widest: 32, sprouts: 0.4, seconds: [0.9, 1.5], late: 0.7, cold: 0.05 },
  /**
   * The hair removal cream: a dab makes a spot of `size` degrees bald for good (and what has its root within `edge` more), rubbed in as the other. New hair keeps `clear` away from it. At
   * most `most` spots are kept apart; for a tuft on the table it takes `tuft` locks, and one dab makes no more than `tufts`.
   */
  remover: { size: 12, edge: 0.15, clear: 0.5, most: 160, tuft: 3, tufts: 3 },
  /** Hair of a dab's patch covers the skin this far around each lock, degrees; how near an eye or the mouth it may have its root, degrees more than they are wide. */
  root: 7.5,
  clear: { eyes: 4, mouth: 3 },
};
