/** The sounds of the device, over the shared synth: a click of its own for each control, a voice for whoever speaks, and what Gotchii makes of it. */
import { createSynth } from '../shared/synth.js';

/** Of a long line only so many letters are voiced: the rest is read. */
const SPOKEN = 44;

export function createSounds(page) {
  const synth = createSynth(page);
  const timers = new Set();
  const later = (ms, fn) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      fn();
    }, ms);
    timers.add(timer);
  };
  /** Notes one after another: [Hz, ms] each → how long, ms. */
  function run(notes, rest = {}) {
    let at = 0;
    for (const [freq, ms, more] of notes) {
      if (freq) {
        const sound = { freq, ms, ...rest, ...more };
        if (at) later(at, () => synth.tone(sound));
        else synth.tone(sound);
      }
      at += ms;
    }
    return at;
  }

  /** How a bubble comes out of the grille, by its kind → how long it takes, ms. */
  const VOICES = {
    toma: (text) => synth.speak(text.slice(0, SPOKEN), { pitch: 208, type: 'square', gain: 0.07 }),
    other: (text) => synth.speak(text.slice(0, SPOKEN), { pitch: 311, type: 'triangle', gain: 0.12 }),
    told: () => run([[523, 110], [440, 150]], { type: 'triangle', gain: 0.13 }),
    refused: () => run([[98, 110], [0, 40], [87, 170]], { type: 'sawtooth', gain: 0.1 }),
    beat: () => run([[523, 90], [659, 90], [784, 180]], { type: 'square', gain: 0.07 }),
    resolved: () => run([[523, 110], [659, 110], [784, 110], [1047, 320]], { type: 'square', gain: 0.08 }),
    ended: () => run([[392, 160], [330, 160], [262, 300]], { type: 'triangle', gain: 0.14 }),
  };
  /** The controls: rubber gives a dull thump and a small dome's snap, the dial a tick of its ridges. */
  const CONTROLS = {
    dial: () => synth.tone({ freq: 1900, ms: 9, type: 'square', gain: 0.05 }) + synth.noise({ ms: 12, band: 3200, gain: 0.12 }),
    look: () => synth.noise({ ms: 22, band: 1500, gain: 0.16 }) + synth.tone({ freq: 620, ms: 24, type: 'triangle', gain: 0.1 }),
    select: () => synth.noise({ ms: 20, band: 900, gain: 0.18 }) + synth.tone({ freq: 880, ms: 40, type: 'square', gain: 0.045 }),
    do: () => synth.noise({ ms: 34, band: 420, gain: 0.26 }) + synth.tone({ freq: 440, ms: 46, slide: 660, type: 'square', gain: 0.05 }),
    back: () => synth.noise({ ms: 20, band: 700, gain: 0.18 }) + synth.tone({ freq: 520, ms: 50, slide: 330, type: 'square', gain: 0.045 }),
    line: () => synth.tone({ freq: 740, ms: 30, type: 'triangle', gain: 0.1 }),
  };
  /** Gotchii: a short chirp of noise, gliding or not, and what a deed does to him. */
  const chirp = (band, ms = 70, gain = 0.14) => synth.noise({ ms, band, gain });
  const squeak = (freq, slide, ms) => synth.tone({ freq, slide, ms, type: 'sawtooth', gain: 0.05 });
  const HIS = {
    Washing: () => [0, 160, 330, 520, 700].forEach((at, i) => later(at, () => chirp(i % 2 ? 900 : 1300, 90, 0.1))),
    Drying: () => [0, 180, 360, 540].forEach((at) => later(at, () => chirp(2600, 110, 0.06))),
    Brushing: () => [0, 330, 660].forEach((at) => later(at, () => chirp(4200, 160, 0.05))),
    Feeding: () => [560, 760, 960, 1160].forEach((at) => later(at, () => chirp(620, 70, 0.2))),
    Soaking: () => later(280, () => chirp(700, 180, 0.16)),
    Loading: () => later(280, () => chirp(380, 160, 0.2)),
    Stroking: () => later(200, () => squeak(420, 560, 260)),
    Poking: () => later(230, () => squeak(900, 1500, 90)),
    Pressing: () => later(250, () => { squeak(700, 380, 420); later(480, () => squeak(500, 1300, 110)); }),
    'Turning In': () => [0, 260, 520].forEach((at, i) => later(at, () => squeak(300 + i * 160, 420 + i * 200, 200))),
    'Turning Back': () => [0, 260, 520].forEach((at, i) => later(at, () => squeak(620 - i * 120, 760 - i * 120, 200))),
  };

  /** Bubbles whose turn it is not yet: one speaks after the other. */
  let queue = [];
  let speaking = null;
  function next() {
    speaking = null;
    const one = queue.shift();
    if (!one) return;
    one.show?.();
    const ms = VOICES[one.kind](one.text);
    speaking = setTimeout(next, ms + 90);
  }
  return {
    /** [{ kind, text, show }]: each is shown as it begins to sound. */
    say(bubbles) {
      queue.push(...bubbles);
      if (speaking === null) next();
    },
    /** Nobody waits for a voice: what has not been said yet is shown at once. */
    hush() {
      clearTimeout(speaking);
      speaking = null;
      const rest = queue;
      queue = [];
      rest.forEach(({ show }) => show?.());
    },
    get isSaying() {
      return queue.length > 0;
    },
    control: (id) => void CONTROLS[id]?.(),
    deed(name, isRefused) {
      if (isRefused) return;
      HIS[name]?.();
    },
    close() {
      clearTimeout(speaking);
      timers.forEach(clearTimeout);
      queue = [];
      synth.close();
    },
  };
}
