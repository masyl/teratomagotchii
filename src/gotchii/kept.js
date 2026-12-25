/**
 * What of him the game keeps and only the pixel 3D has tools for (docs/VIEWS.md part 6.5): the marker on his skin, and how warm it is. Here they go on by the frame; what came
 * of it is given to be said (`owes`, src/views/three/say.js), and what another view or time made of them is shown (`follow`).
 */

/** How much another warmth is worth saying; and it is said this often while he is warm at all, s: nobody else counts it then (src/game/core.js, PULSE of src/host/index.js). */
const WORTH = 0.05;
const AGAIN = 10;
const hundredths = (v) => Math.round(v * 100) / 100;

export function createKept({ ink, comfort }) {
  /** The marks as the game had them last, the version of the ink that is said, and what was said and is not back yet. */
  let seen = null;
  let version = ink.version;
  let said = [];
  let isWashed = false;
  /** The warmth that is said, the one the game had last, and the seconds since. */
  let told = 0;
  let had = 0;
  let since = 0;

  function lay(marks) {
    seen = marks;
    said = [];
    ink.load(marks);
    version = ink.version;
  }
  return {
    /** As the game is found. warmth: his number. */
    begin(marks, warmth) {
      lay(marks);
      told = had = warmth;
      comfort.setHeat(warmth);
    },
    /** The sponge was on him, and what it took off is known here. */
    washed: () => void (isWashed = true),
    /** What the game does not know of the ink yet, for `control('ink', …)`, or null. */
    inkOwed() {
      if (ink.version === version && !isWashed) return null;
      const washed = isWashed && { washed: true };
      isWashed = false;
      const marks = ink.save();
      const isSame = ink.version === version || JSON.stringify(marks) === (said.at(-1) ?? JSON.stringify(seen));
      version = ink.version;
      if (isSame) return washed && marks.length ? { marks, ...washed } : null;
      said.push(JSON.stringify(marks));
      return { marks, ...washed };
    },
    /** How warm he is, for `control('warmth', …)`, when that is worth saying; or null. */
    warmthOwed() {
      const now = hundredths(comfort.heat);
      const isDue = Math.abs(now - told) >= WORTH || (now === 0 && told > 0) || (now > 0 && since >= AGAIN);
      if (!isDue) return null;
      since = 0;
      return (told = now);
    },
    /** What the game has now. */
    follow(marks, warmth) {
      if (warmth !== had) {
        had = warmth;
        if (warmth !== told) comfort.setHeat((told = warmth));
      }
      if (marks === seen) return;
      const text = JSON.stringify(marks);
      const at = said.indexOf(text);
      if (at >= 0) {
        seen = marks;
        said.splice(0, at + 1);
      } else if (ink.version === version || !marks.length) lay(marks);
      // (Else what was drawn here meanwhile is said next, and is so then.)
    },
    update: (dt) => void (since += dt),
  };
}
