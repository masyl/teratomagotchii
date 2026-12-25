/** The sounds of the device, over the shared synth: a click of its own for each control, a voice for whoever speaks, and what Gotchii makes of it. */
import { makeTune, STEPS } from '../../objects/lullaby.js';
import { createSynth } from '../shared/synth.js';

/** Five notes that go with one another and with the voices, Hz. */
const SCALE = [349, 392, 440, 523, 587, 698];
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
    // Three soft notes that fall, not the same for every sentence; of one sentence always the same.
    told: (text) => {
      const sum = [...text].reduce((all, letter) => (all * 31 + letter.charCodeAt(0)) >>> 0, 7);
      const from = 2 + (sum % 4);
      return run([[SCALE[from], 95], [SCALE[from - 1 + ((sum >> 3) % 3)], 95], [SCALE[(sum >> 5) % 2], 170]], { type: 'triangle', gain: 0.12 });
    },
    refused: () => run([[98, 110], [0, 40], [87, 170]], { type: 'sawtooth', gain: 0.1 }),
    beat: () => run([[523, 90], [659, 90], [784, 180]], { type: 'square', gain: 0.07 }),
    resolved: () => run([[523, 110], [659, 110], [784, 110], [1047, 320]], { type: 'square', gain: 0.08 }),
    ended: () => run([[392, 160], [330, 160], [262, 300]], { type: 'triangle', gain: 0.14 }),
  };
  const snap = (freq) => synth.noise({ ms: 12, band: 3600, gain: 0.26 }) + synth.tone({ freq, ms: 14, type: 'square', gain: 0.05 });
  /** The controls: rubber gives a dull thump and a small dome's snap, the dial a tick of its ridges. */
  const CONTROLS = {
    dial: () => synth.tone({ freq: 1900, ms: 9, type: 'square', gain: 0.05 }) + synth.noise({ ms: 12, band: 3200, gain: 0.12 }),
    look: () => synth.noise({ ms: 22, band: 1500, gain: 0.16 }) + synth.tone({ freq: 620, ms: 24, type: 'triangle', gain: 0.1 }),
    select: () => synth.noise({ ms: 20, band: 900, gain: 0.18 }) + synth.tone({ freq: 880, ms: 40, type: 'square', gain: 0.045 }),
    do: () => synth.noise({ ms: 34, band: 420, gain: 0.26 }) + synth.tone({ freq: 440, ms: 46, slide: 660, type: 'square', gain: 0.05 }),
    back: () => synth.noise({ ms: 20, band: 700, gain: 0.18 }) + synth.tone({ freq: 520, ms: 50, slide: 330, type: 'square', gain: 0.045 }),
    line: () => synth.tone({ freq: 740, ms: 30, type: 'triangle', gain: 0.1 }),
    // The shell: hard plastic snaps twice, metal rings, rubber gives way, a ratchet ticks round and falls in.
    'pad-left': () => synth.noise({ ms: 60, band: 260, gain: 0.3 }) + synth.tone({ freq: 210, slide: 150, ms: 70, type: 'triangle', gain: 0.12 }),
    'pad-right': () => synth.noise({ ms: 60, band: 300, gain: 0.3 }) + synth.tone({ freq: 236, slide: 168, ms: 70, type: 'triangle', gain: 0.12 }),
    lamp: () => { snap(1350); later(38, () => snap(2100)); },
    latch: () => { synth.noise({ ms: 26, band: 2300, gain: 0.24 }); synth.tone({ freq: 1180, ms: 150, type: 'triangle', gain: 0.07 }); synth.tone({ freq: 1760, ms: 110, type: 'sine', gain: 0.05 }); },
    talk: () => { synth.noise({ ms: 18, band: 1100, gain: 0.18 }); return run([[587, 45], [784, 60]], { type: 'square', gain: 0.045 }); },
    ratchet: () => synth.noise({ ms: 9, band: 2700, gain: 0.2 }) + synth.tone({ freq: 1500, ms: 8, type: 'square', gain: 0.03 }),
    'crank-end': () => synth.noise({ ms: 40, band: 600, gain: 0.3 }) + synth.tone({ freq: 300, slide: 190, ms: 60, type: 'triangle', gain: 0.14 }),
    crank: () => { for (let i = 0; i < 8; i++) later(i * 62, CONTROLS.ratchet); later(520, CONTROLS['crank-end']); },
    bars: () => { synth.noise({ ms: 20, band: 1300, gain: 0.18 }); return run([[988, 34], [1319, 46]], { type: 'square', gain: 0.035 }); },
    grille: () => synth.noise({ ms: 90, band: 1900, gain: 0.16 }) + synth.tone({ freq: 460, ms: 26, type: 'triangle', gain: 0.1 }),
    // The slider falls into its notch; the wheel clicks on its spring, and hisses past what lies between two stations.
    place: () => { synth.noise({ ms: 70, band: 850, gain: 0.2 }); later(70, () => { synth.noise({ ms: 16, band: 1700, gain: 0.3 }); synth.tone({ freq: 330, slide: 247, ms: 60, type: 'triangle', gain: 0.13 }); }); },
    radio: () => { synth.noise({ ms: 14, band: 2900, gain: 0.28 }); synth.tone({ freq: 1560, ms: 16, type: 'square', gain: 0.05 }); later(55, () => synth.tone({ freq: 392, slide: 294, ms: 80, type: 'triangle', gain: 0.1 })); },
    tune: () => { synth.noise({ ms: 150, band: 3100, gain: 0.09 }); synth.tone({ freq: 1250, slide: 2300, ms: 90, type: 'sine', gain: 0.045 }); later(110, CONTROLS.ratchet); },
    pinhole: () => synth.tone({ freq: 2640, ms: 14, type: 'sine', gain: 0.09 }) + synth.noise({ ms: 10, band: 5200, gain: 0.12 }),
    jam: () => synth.noise({ ms: 46, band: 380, gain: 0.3 }) + synth.tone({ freq: 132, ms: 50, type: 'square', gain: 0.05 }),
  };
  /** Gotchii: a short chirp of noise, gliding or not, and what a deed does to him. */
  const chirp = (band, ms = 70, gain = 0.14) => synth.noise({ ms, band, gain });
  const squeak = (freq, slide, ms) => synth.tone({ freq, slide, ms, type: 'sawtooth', gain: 0.05 });
  /** The lullaby that the box has in every view, two bars at a time, on the teeth of a comb. */
  const TUNE = makeTune();
  let bar = 0;
  const comb = (from = 0) => {
    const steps = TUNE.slice(bar * STEPS, (bar + 2) * STEPS);
    bar = (bar + 2) % (TUNE.length / STEPS);
    steps.forEach(({ high, low }, i) => {
      for (const [note, gain] of [[high, 0.09], [low, 0.06]]) {
        if (note === null) continue;
        const freq = 440 * 2 ** ((note - 69) / 12);
        later(from + i * 210, () => synth.tone({ freq, ms: 520, type: 'sine', gain }) + synth.tone({ freq: freq * 3, ms: 130, type: 'sine', gain: gain / 5 }));
      }
    });
  };
  const cloth = (at, band = 1500, ms = 200) => later(at, () => chirp(band, ms, 0.08));
  const set = (at) => later(at, () => synth.noise({ ms: 40, band: 340, gain: 0.24 }) + synth.tone({ freq: 175, slide: 120, ms: 60, type: 'triangle', gain: 0.12 }));
  const click = (at, freq) => later(at, () => snap(freq));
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
    'Giving A Candy': () => { later(180, () => synth.tone({ freq: 1870, ms: 60, type: 'sine', gain: 0.08 })); [650, 800, 950].forEach((at) => later(at, () => chirp(2300, 40, 0.18))); },
    // His own steps, soft on the boards; down on the rug at the end.
    Going: () => [60, 330, 600].forEach((at, i) => later(at, () => synth.noise({ ms: 70, band: 190 + i * 25, gain: 0.26 }) + synth.noise({ ms: 24, band: 900, gain: 0.04 }))),
    Taking: () => { cloth(170, 1100, 60); later(230, () => synth.tone({ freq: 330, slide: 440, ms: 70, type: 'triangle', gain: 0.07 })); },
    'Putting Down': () => set(290),
    // The bed: cloth that is spread, tucked and patted, a coo; what a spring, a switch and a comb of steel make.
    Covering: () => { cloth(120, 1200, 260); cloth(380, 800, 240); later(620, () => squeak(420, 520, 160)); },
    'Covering The Ball': () => { cloth(120, 1200, 260); cloth(380, 800, 240); },
    'Tucking The Left End': () => { cloth(190, 1300, 230); set(500); },
    'Tucking The Right End': () => { cloth(190, 1500, 230); set(500); },
    'Laying The Bottle Beside Him': () => { later(280, () => synth.tone({ freq: 240, slide: 420, ms: 90, type: 'sine', gain: 0.12 })); later(390, () => synth.tone({ freq: 300, slide: 210, ms: 120, type: 'sine', gain: 0.1 })); },
    'Sitting The Rabbit Beside Him': () => { cloth(290, 700, 120); later(430, () => squeak(1200, 900, 90)); },
    'Putting Him On The Pillow': () => { later(80, () => squeak(520, 900, 240)); cloth(540, 500, 220); },
    'Taking Him Off The Pillow': () => { later(80, () => squeak(520, 900, 240)); set(540); },
    Winding: () => { for (let i = 0; i < 9; i++) later(230 + i * 62, CONTROLS.ratchet); comb(980); },
    'Letting It Play': () => { click(330, 1500); comb(480); },
    'Stopping The Tune': () => click(330, 1100),
    'Lighting The Flashlight': () => click(270, 1700),
    'Dousing The Flashlight': () => click(270, 1300),
    'Putting The Nightlight On': () => click(330, 2000),
    'Putting The Nightlight Out': () => click(330, 1500),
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
    /** Whatever still sounds is cut off, but for the click that did it. */
    silence: () => later(110, () => page.get('mute') && synth.close()),
    /** isPlaying: the music box goes on, two bars for each deed. */
    deed(name, isRefused, isPlaying = false) {
      if (isRefused || !name) return;
      const sound = HIS[name] ?? (name.startsWith('Putting Down') ? HIS['Putting Down'] : name.startsWith('Going To') ? HIS.Going : null);
      sound?.();
      if (isPlaying && !/^(Winding|Letting It Play)$/.test(name)) comb(700);
    },
    close() {
      clearTimeout(speaking);
      timers.forEach(clearTimeout);
      queue = [];
      synth.close();
    },
  };
}
