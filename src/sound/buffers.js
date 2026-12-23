/** Computed sample buffers, stereo. The looping ones have no seam: their end runs into their start. */
const SECONDS = 8;

const cache = new Map();
/** Made once per name and sample rate. */
function cached(name, ctx, make) {
  const key = `${name}@${ctx.sampleRate}`;
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

function stereo(ctx, seconds, fill) {
  const buffer = new AudioBuffer({ numberOfChannels: 2, length: Math.round(seconds * ctx.sampleRate), sampleRate: ctx.sampleRate });
  fill([buffer.getChannelData(0), buffer.getChannelData(1)]);
  return buffer;
}

const white = () => Math.random() * 2 - 1;

/** Noise colours: () → a filter, one sample in, one out. Each comes out at an RMS of about 0.2. */
const COLOURS = {
  white: () => (x) => x * 0.35,
  // Paul Kellet's economy filter.
  pink() {
    let [a, b, c] = [0, 0, 0];
    return (x) => {
      a = 0.99765 * a + x * 0.099046;
      b = 0.963 * b + x * 0.2965164;
      c = 0.57 * c + x * 1.0526913;
      return (a + b + c + x * 0.1848) * 0.115;
    };
  },
  brown() {
    let y = 0;
    return (x) => (y = 0.996 * y + x * 0.0893) * 0.35;
  },
};

export const noiseBuffer = (ctx, colour) =>
  cached(colour, ctx, () =>
    stereo(ctx, SECONDS, (channels) => {
      for (const data of channels) {
        for (let i = 0; i < data.length; i++) data[i] = white();
        const filter = COLOURS[colour]();
        // Run the filter in on the end of the loop, so that its start follows from its end.
        for (let i = data.length - Math.min(data.length, 24000); i < data.length; i++) filter(data[i]);
        for (let i = 0; i < data.length; i++) data[i] = filter(data[i]);
      }
    }),
  );

/** Many small drops: `rate` per second, ringing between `low` and `high` Hz for about `ring` seconds. */
export const dropsBuffer = (ctx, { rate, low, high, ring }) =>
  cached(`drops ${rate} ${low} ${high} ${ring}`, ctx, () =>
    stereo(ctx, SECONDS, ([left, right]) => {
      const length = Math.round(ring * 5 * ctx.sampleRate);
      for (let n = rate * SECONDS; n > 0; n--) {
        const start = Math.floor(Math.random() * left.length);
        const step = (2 * Math.PI * low * (high / low) ** Math.random()) / ctx.sampleRate;
        // Mostly faint ones, a few loud.
        const loud = 0.03 + 0.5 * Math.random() ** 5;
        const side = (Math.random() * Math.PI) / 2;
        const [toLeft, toRight] = [Math.cos(side), Math.sin(side)];
        // A sine that dies away, each sample from the last two: this runs in the click that starts it.
        const fade = Math.exp(-1 / (ring * ctx.sampleRate));
        const [k1, k2] = [2 * fade * Math.cos(step), -fade * fade];
        let last = 0;
        let y = loud * fade * Math.sin(step);
        for (let i = 1, at = start; i < length; i++) {
          if (++at >= left.length) at = 0;
          left[at] += y * toLeft;
          right[at] += y * toRight;
          [last, y] = [y, k1 * y + k2 * last];
        }
      }
    }),
  );

/** The echo of a space: noise that dies away over `seconds`. */
export const impulse = (ctx, seconds) =>
  cached(`room ${seconds}`, ctx, () =>
    stereo(ctx, seconds, (channels) => {
      for (const data of channels) for (let i = 0; i < data.length; i++) data[i] = white() * Math.exp((-6 * i) / data.length);
    }),
  );
