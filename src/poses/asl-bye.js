/**
 * Bye (ASL BYE) — an open B hand (fingers together, thumb alongside), palm to the viewer, its
 * fingers caught half folded down at the knuckles. The fold-and-open, repeated, is the hidden emote
 * `asl-bye-fold`; the brand's side-to-side Wave and the Bye bye emote are the other common goodbye.
 */
export default {
  id: 'asl-bye',
  label: 'ASL Bye',
  glyph: '',
  pack: 'sign-words',
  tags: ['farewell', 'friendly', 'asl', 'sign-words'],
  description: 'ASL BYE: an open hand, palm out, folds its fingers down at the knuckles and back, repeated. One of several forms.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'ASL BYE: the dominant open B hand (fingers straight and together, thumb alongside) held up, palm out; the fingers fold down together at the base knuckles and open again, two or three times (signers also wave it side to side). Static frame: fingers half folded toward the viewer, palm and thumb clear. Sources: Lifeprint GOODBYE (https://www.lifeprint.com/asl101/pages-signs/g/goodbye.htm, wave goodbye "with a bending of the large knuckles or at the wrist", unlike HELLO\'s side-to-side); Lifeprint BYE (https://www.lifeprint.com/asl101/pages-signs/b/bye.htm, video); Handspeak BYE (https://www.handspeak.com/word/296/, "Commonly used way of telling goodbye", with various ways to sign it); Signing Savvy BYE (https://www.signingsavvy.com/sign/BYE, five ASL variations).',
  // Yaw 150 turns the thumb side forward so the bend at the knuckles shows as a step on the outline;
  // pitch 10 tips the folded fingers toward the camera without hiding them.
  root: [10, 150, 0],
  joints: {
    // Fingers together (the bind fan closed), bent at the base knuckles, a touch at the middle joints.
    index_mcp: [55, -8, 0],
    index_pip: [10, 0, 0],
    middle_mcp: [55, -2, 0],
    middle_pip: [10, 0, 0],
    ring_cmc: [3, 0, 0],
    ring_mcp: [55, 5, 0],
    ring_pip: [10, 0, 0],
    pinky_cmc: [6, 0, 0],
    pinky_mcp: [55, 12, 0],
    pinky_pip: [10, 0, 0],
    // Stop's thumb: alongside the index, a little in front of the palm.
    thumb_cmc: [14, -8, -15],
    thumb_mcp: [-10, 0, 0],
    thumb_ip: [-10, 0, 0],
  },
  motion: 'asl-bye-fold',
  review: { status: 'unreviewed', note: 'Lifeprint GOODBYE names the knuckle bend; the B hand, palm out, and the count follow video forms. Needs a Deaf ASL reviewer.' },
};
