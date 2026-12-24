/**
 * The sounds of a flat view, made on the spot (WebAudio, no files). Silent when the page is muted, when its pane is not the one in use, and until the first
 * gesture: a browser gives no sound before it, and nothing that came earlier is played late.
 */

/** A letter → where its blip lies over the voice's pitch, in half tones: the same text always sounds the same. */
const SCALE = [0, 2, 4, 7, 9];
/** One blip for every two letters, ms; a space is a rest as long. */
const BLIP = 55;

/** page → { tone, noise, speak, close }; each of the three gives how long it lasts, ms, sounding or not. */
export function createSynth(page) {
  let context = null;
  let out = null;

  /** The context when there is one that may sound now, with its volume as it is set. */
  function ready() {
    if (!page.audible || page.get('mute')) return null;
    if (!context) {
      if (!navigator.userActivation?.hasBeenActive) return null;
      context = new AudioContext();
      out = context.createGain();
      out.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume();
    out.gain.value = page.get('volume');
    return context;
  }

  /** From nothing to `gain` and back, without a click. → the node to play into. */
  function shape(at, seconds, gain) {
    const node = context.createGain();
    const edge = Math.min(0.008, seconds / 3);
    node.gain.setValueAtTime(0, at);
    node.gain.linearRampToValueAtTime(gain, at + edge);
    node.gain.setValueAtTime(gain, at + seconds - edge);
    node.gain.linearRampToValueAtTime(0, at + seconds);
    node.connect(out);
    return node;
  }

  function blip({ freq, ms, type = 'square', gain = 0.12, slide = null }, after = 0) {
    const at = context.currentTime + after / 1000;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, at);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(slide, at + ms / 1000);
    oscillator.connect(shape(at, ms / 1000, gain));
    oscillator.start(at);
    oscillator.stop(at + ms / 1000);
  }

  return {
    /** freq: Hz; type: 'square', 'triangle', 'sine', 'sawtooth'; gain: 0..1; slide: the Hz it ends at, when it glides. */
    tone(sound) {
      if (ready()) blip(sound);
      return sound.ms;
    },
    /** band: the middle of what is heard of the noise, Hz; without it, all of it. */
    noise({ ms, gain = 0.1, band = null }) {
      if (!ready()) return ms;
      const seconds = ms / 1000;
      const buffer = context.createBuffer(1, Math.max(1, Math.ceil(context.sampleRate * seconds)), context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const to = shape(context.currentTime, seconds, gain);
      if (band) {
        const filter = context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = band;
        source.connect(filter).connect(to);
      } else source.connect(to);
      source.start();
      return ms;
    },
    /** A text as a voice without words. pitch: Hz, of its lowest blip. */
    speak(text, { pitch = 220, type = 'square', gain = 0.08 } = {}) {
      const pairs = text.match(/[\s\S]{1,2}/g) ?? [];
      if (ready()) {
        pairs.forEach((pair, i) => {
          const letter = /[\p{L}\p{N}]/u.exec(pair)?.[0];
          if (letter) blip({ freq: pitch * 2 ** (SCALE[letter.toLowerCase().codePointAt(0) % SCALE.length] / 12), ms: BLIP * 0.8, type, gain }, i * BLIP);
        });
      }
      return pairs.length * BLIP;
    },
    /** For the view that is taken away. */
    close() {
      context?.close();
      context = null;
    },
  };
}
