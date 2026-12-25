/** The sounds of the view from above, over the shared synthesiser: a click, what each deed sounds like. */
import { makeTune, STEPS } from '../../objects/lullaby.js';
import { createSynth } from '../shared/synth.js';

/** The voices of the box: Toma's, everything else that is told, a refusal's. */
const VOICES = { said: { pitch: 196, type: 'square', gain: 0.05 }, told: { pitch: 330, type: 'triangle', gain: 0.07 }, no: { pitch: 131, type: 'square', gain: 0.05 } };

export function createSounds(page) {
  const synth = createSynth(page);
  const waiting = new Set();
  const later = (ms, sound) => {
    const id = setTimeout(() => {
      waiting.delete(id);
      sound();
    }, ms);
    waiting.add(id);
  };
  const { tone, noise } = synth;
  const run = (notes, ms, { type = 'square', gain = 0.06 } = {}) => notes.forEach((freq, i) => later(i * ms, () => tone({ freq, ms: ms * 0.9, type, gain })));
  const rub = (band) => [0, 110, 220, 330].forEach((at, i) => later(at, () => noise({ ms: 90, gain: 0.08, band: band * (i % 2 ? 1.3 : 1) })));
  const tuck = () => (noise({ ms: 210, gain: 0.07, band: 760 }), later(230, () => noise({ ms: 70, gain: 0.1, band: 260 })), later(320, () => noise({ ms: 60, gain: 0.08, band: 230 })));
  /** The lullaby: a step of it now and the next one later, for as long as the box plays; slower when it is about to run down. */
  const TUNE = makeTune();
  const STEP = 333;
  let lullaby = null;
  const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
  function playOn() {
    const { high, low } = TUNE[lullaby.at];
    if (high) tone({ freq: hertz(high), ms: 620, type: 'sine', gain: 0.055 });
    if (low) tone({ freq: hertz(low), ms: 760, type: 'triangle', gain: 0.03 });
    lullaby.at = (lullaby.at + 1) % TUNE.length;
    lullaby.timer = setTimeout(playOn, STEP * (lullaby.isLow ? 1.5 : 1) * (lullaby.at % STEPS ? 1 : 1.05));
  }
  const ratchet = () => [0, 90, 180, 270, 420, 510, 600, 690].forEach((at) => later(at, () => noise({ ms: 22, gain: 0.12, band: 3200 })));
  const DEEDS = {
    Winding: ratchet,
    // Fingers in the glass; then it cracks on his tooth.
    'Giving A Candy': () => (tone({ freq: 2093, ms: 70, type: 'sine', gain: 0.07 }), later(90, () => tone({ freq: 2637, ms: 60, type: 'sine', gain: 0.05 })), [1000, 1170, 1350].forEach((at) => later(at, () => noise({ ms: 30, gain: 0.13, band: 2400 })))),
    'Laying The Bottle Beside Him': () => (noise({ ms: 90, gain: 0.08, band: 300 }), [90, 190, 260].forEach((at, i) => later(at, () => tone({ freq: 190 + i * 45, slide: 130 + i * 30, ms: 80, type: 'sine', gain: 0.1 })))),
    'Sitting The Rabbit Beside Him': () => (noise({ ms: 90, gain: 0.07, band: 420 }), later(120, () => tone({ freq: 700, slide: 880, ms: 70, type: 'sine', gain: 0.06 }))),
    'Putting Him On The Pillow': () => (tone({ freq: 380, slide: 560, ms: 120, gain: 0.04 }), later(220, () => noise({ ms: 420, gain: 0.07, band: 360 }))),
    'Taking Him Off The Pillow': () => (tone({ freq: 560, slide: 420, ms: 120, gain: 0.04 }), later(200, () => noise({ ms: 160, gain: 0.07, band: 260 }))),
    Washing: () => rub(900),
    Drying: () => rub(2200),
    Brushing: () => rub(3400),
    Soaking: () => (noise({ ms: 160, gain: 0.1, band: 500 }), later(140, () => tone({ freq: 380, slide: 720, ms: 90, type: 'sine', gain: 0.1 }))),
    Loading: () => (noise({ ms: 120, gain: 0.08, band: 260 }), later(110, () => tone({ freq: 170, slide: 110, ms: 120, type: 'triangle', gain: 0.12 }))),
    Feeding: () => [0, 130, 260].forEach((at) => later(at, () => noise({ ms: 60, gain: 0.09, band: 420 }))),
    Stroking: () => tone({ freq: 240, slide: 300, ms: 320, type: 'sine', gain: 0.1 }),
    Poking: () => tone({ freq: 620, slide: 940, ms: 90, gain: 0.05 }),
    Pressing: () => (tone({ freq: 420, slide: 180, ms: 220, gain: 0.05 }), later(230, () => tone({ freq: 300, slide: 900, ms: 90, gain: 0.05 }))),
    'Turning In': () => (tone({ freq: 180, slide: 860, ms: 330, type: 'sawtooth', gain: 0.04 }), later(330, () => noise({ ms: 50, gain: 0.14, band: 700 }))),
    'Turning Back': () => (tone({ freq: 760, slide: 200, ms: 300, type: 'sawtooth', gain: 0.04 }), later(300, () => noise({ ms: 50, gain: 0.14, band: 1100 }))),
    // Wool that comes down over him; an end of it drawn across and pushed in.
    Covering: () => (noise({ ms: 260, gain: 0.08, band: 520 }), later(210, () => noise({ ms: 160, gain: 0.05, band: 300 }))),
    'Covering The Ball': () => (noise({ ms: 320, gain: 0.08, band: 480 }), later(260, () => noise({ ms: 160, gain: 0.05, band: 280 }))),
    'Tucking The Left End': tuck,
    'Tucking The Right End': tuck,
    Taking: () => run([392, 587], 50),
    'Putting Down': () => (noise({ ms: 40, gain: 0.1, band: 240 }), run([330, 247], 50)),
    // A leaf of paper, and two strokes of a pen.
    'Turning The Calendar': () => (noise({ ms: 130, gain: 0.07, band: 3000 }), [150, 250].forEach((at) => later(at, () => noise({ ms: 60, gain: 0.06, band: 4600 })))),
    // The tools of the sill, the trunk and the rug.
    Combing: () => rub(2800),
    ...Object.fromEntries(['Desk', 'Bed', 'Window', 'Mirror', 'Floor'].map((place) => [`Sweeping The ${place}`, () => rub(1500)])),
    'Drawing On Him': () => rub(4200),
    'Drawing On Paper': () => rub(5000),
    Watering: () => [0, 260, 520].forEach((at) => later(at, () => noise({ ms: 220, gain: 0.07, band: 6000 }))),
    Fogging: () => [0, 230, 460].forEach((at) => later(at, () => noise({ ms: 240, gain: 0.07, band: 6000 }))),
    'Drawing In The Fog': () => rub(1900),
    Misting: () => noise({ ms: 260, gain: 0.07, band: 6000 }),
    Fanning: () => noise({ ms: 700, gain: 0.05, band: 700 }),
    'Starting The Fan': () => tone({ freq: 90, slide: 180, ms: 320, type: 'sawtooth', gain: 0.03 }),
    'Stopping The Fan': () => tone({ freq: 180, slide: 80, ms: 380, type: 'sawtooth', gain: 0.03 }),
    'Taking A Picture': () => (noise({ ms: 26, gain: 0.16, band: 2600 }), later(160, () => tone({ freq: 210, slide: 260, ms: 620, type: 'sawtooth', gain: 0.025 }))),
    'Shaking The Photo': () => [0, 110, 220].forEach((at) => later(at, () => noise({ ms: 50, gain: 0.05, band: 2400 }))),
    Tearing: () => noise({ ms: 320, gain: 0.1, band: 3800 }),
    Trimming: () => [0, 170].forEach((at) => later(at, () => noise({ ms: 40, gain: 0.1, band: 5200 }))),
    'Cutting The Hat': () => [0, 190, 380].forEach((at) => later(at, () => noise({ ms: 70, gain: 0.1, band: 3600 }))),
    'Shaking The Globe': () => [0, 120, 240].forEach((at) => later(at, () => noise({ ms: 60, gain: 0.05, band: 1500 }))),
    'Rolling The Ball': () => (noise({ ms: 420, gain: 0.06, band: 300 }), later(480, () => tone({ freq: 220, slide: 140, ms: 80, type: 'triangle', gain: 0.1 }))),
    'Changing The Sheet': () => noise({ ms: 160, gain: 0.07, band: 3000 }),
    Waiting: () => run([523, 494, 440, 392, 330], 110, { type: 'triangle', gain: 0.09 }),
  };
  /** What each place sounds like under a thing that is put there; the desk as `Putting Down`. */
  const SOFT = { Bed: 260, Floor: 340, Window: 900, Mirror: 420 };
  const put = (place) => (noise({ ms: place === 'Bed' || place === 'Floor' ? 90 : 40, gain: 0.09, band: SOFT[place] }), run(place === 'Window' ? [392, 294] : [294, 220], 50, { type: 'triangle', gain: 0.09 }));
  const click = () => noise({ ms: 18, gain: 0.16, band: 1900 });
  return {
    /** Whether the music box plays where Toma can hear it; isLow: its spring is nearly down. */
    lullaby(isOn, isLow = false) {
      if (!isOn) {
        clearTimeout(lullaby?.timer);
        lullaby = null;
      } else if (lullaby) lullaby.isLow = isLow;
      else {
        lullaby = { at: 0, isLow, timer: 0 };
        // The ratchet first.
        lullaby.timer = setTimeout(playOn, 800);
      }
    },
    move: () => tone({ freq: 660, ms: 22, gain: 0.03 }),
    open: () => run([440, 660], 32, { gain: 0.04 }),
    close: () => tone({ freq: 392, ms: 34, gain: 0.04 }),
    bump: () => tone({ freq: 98, ms: 50, type: 'triangle', gain: 0.1 }),
    refuse: () => run([147, 131], 110, { gain: 0.05 }),
    beat: () => run([523, 659, 784], 80, { type: 'triangle', gain: 0.12 }),
    resolved: () => run([392, 523, 659, 1047], 110, { type: 'triangle', gain: 0.12 }),
    deed(name) {
      const [, place] = /^Putting Down On The (\w+)$/.exec(name) ?? [];
      if (/^Going To The /.test(name)) run([330, 440], 70, { type: 'triangle', gain: 0.09 });
      else if (place) put(place);
      else (DEEDS[name] ?? click)();
    },
    /** The calendar comes off its nail, or a page of it is turned. */
    page: () => (noise({ ms: 90, gain: 0.07, band: 2600 }), later(70, () => noise({ ms: 110, gain: 0.05, band: 3600 }))),
    /** The sponge is wrung out: drops in the basin's water, or on the mat. */
    squeeze: () => (noise({ ms: 180, gain: 0.08, band: 700 }), [150, 230, 340].forEach((at, i) => later(at, () => tone({ freq: 700 + i * 160, slide: 1200, ms: 40, type: 'sine', gain: 0.06 })))),
    /** While a tool or the hand is on him: one short stroke of it. */
    rubbed: (thing) => noise({ ms: 90, gain: 0.05, band: { Sponge: 900, Towel: 2200, Brush: 3400 }[thing] ?? 420 }),
    /** → how long it speaks, ms. */
    speak: (text, voice) => synth.speak(text, VOICES[voice]),
    end() {
      waiting.forEach(clearTimeout);
      clearTimeout(lullaby?.timer);
      synth.close();
    },
  };
}
