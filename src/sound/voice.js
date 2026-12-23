import { lerp } from '../util/math.js';
import { impulse, noiseBuffer } from './buffers.js';

/** Fade of an ambience in and out, s; the radio has a shorter one. */
const FADE = 0.6;

/** Take `param` to `value` within `seconds`, from wherever it is, and exactly there at the end. */
export function glide(param, value, t, seconds) {
  param.cancelScheduledValues(t);
  param.setTargetAtTime(value, t, seconds / 6);
  param.setValueAtTime(value, t + seconds);
}

/**
 * What a sound is made with: nodes, sources and envelopes, wired into `v.out` (at `gain`). Sources go
 * through `v.play`, so that their owner can end them all; `ended` is called when the last one is over.
 */
function createTools(ctx, gain, ended) {
  const born = ctx.currentTime + 0.02;
  const sources = new Set();
  const random = (lo, hi) => lerp(lo, hi, Math.random());

  const v = {
    ctx,
    out: new GainNode(ctx, { gain }),
    random,
    pick: (list) => list[Math.floor(Math.random() * list.length)],
    gain: (value) => new GainNode(ctx, { gain: value }),
    pan: (value) => new StereoPannerNode(ctx, { pan: value }),
    filter: (type, frequency, Q = 0.7, dB = 0) => new BiquadFilterNode(ctx, { type, frequency, Q, gain: dB }),
    /** The echo of a room or a garden, wet only. */
    room: (seconds) => new ConvolverNode(ctx, { buffer: impulse(ctx, seconds) }),
    /** Connect nodes one after the other. → the last one */
    chain: (...nodes) => nodes.reduce((from, to) => from.connect(to)),

    /** Start a source now, or from `t` to `end`. → the source */
    play(source, t = born, end) {
      const offset = source.loop ? Math.random() * source.buffer.duration : undefined;
      if (offset === undefined) source.start(t);
      else source.start(t, offset);
      if (end) source.stop(end);
      sources.add(source);
      source.onended = () => {
        sources.delete(source);
        if (!sources.size) ended?.();
      };
      return source;
    },
    osc: (type, frequency, t, end) => v.play(new OscillatorNode(ctx, { type, frequency }), t, end),
    loop: (buffer, t, end) => v.play(new AudioBufferSourceNode(ctx, { buffer, loop: true }), t, end),
    /** Endless noise, 'white', 'pink' or 'brown', different in each ear. */
    noise: (colour, t, end) => v.loop(noiseBuffer(ctx, colour), t, end),

    /** A gain that opens at `t` and dies away. → a node, silent again after attack + 1.5 × decay */
    pluck(t, peak, attack, decay) {
      const node = v.gain(0);
      node.gain.setValueAtTime(0, t);
      node.gain.linearRampToValueAtTime(peak, t + attack);
      node.gain.setTargetAtTime(0, t + attack, decay / 5);
      return node;
    },
  };
  return { v, born, sources };
}

/**
 * One short sound: `build(v, t, params)` puts it on the clock from `t` on, every source with an end.
 * done() is called when it is over and let go.
 */
export function playShot(ctx, { build, gain }, params, to, done) {
  const { v, born } = createTools(ctx, gain, () => {
    v.out.disconnect();
    done();
  });
  v.out.connect(to);
  build(v, born, params);
}

/**
 * One ambience, or the radio, while it is on: its nodes, its random events and its fade. `build(v)` wires the
 * ambience into `v.out` with the tools above and below. Works in an OfflineAudioContext too
 * (scripts/check-sound.mjs).
 */
export function createVoice(ctx, build, gain = 1, fade = FADE) {
  const output = new GainNode(ctx, { gain: 0 });
  const { v, born, sources } = createTools(ctx, gain);
  const clocks = [];
  const cues = {};
  Object.assign(v, {
    /** Call play(t) `after` seconds from the start, then again after the number of seconds it returns. */
    every: (after, play) => clocks.push({ at: born + after, play }),
    /** play(t, params) whenever its owner cues `name`. */
    on: (name, play) => (cues[name] = play),
    /** Let a parameter drift between lo and hi, with a new aim every so many seconds. */
    wander(param, lo, hi, [shortest, longest]) {
      param.value = v.random(lo, hi);
      v.every(0, (t) => {
        const seconds = v.random(shortest, longest);
        param.setTargetAtTime(v.random(lo, hi), t, seconds / 3);
        return seconds;
      });
    },
    /** Let a parameter swing around its value. */
    swing(param, depth, hertz) {
      v.osc('sine', hertz).connect(v.gain(depth)).connect(param);
    },
  });

  build(v);
  v.out.connect(output);
  output.gain.setValueAtTime(0, born);
  output.gain.setTargetAtTime(1, born, fade / 4);

  return {
    output,
    /** Put the events up to `until` on the clock. After a stall, what was missed is skipped. */
    schedule(now, until) {
      for (const clock of clocks) {
        clock.at = Math.max(clock.at, now);
        while (clock.at < until) clock.at += clock.play(clock.at);
      }
    },
    /** Something that comes when somebody says so, at `t`: an event the ambience waits for (`v.on`). */
    cue: (name, t, params) => cues[name]?.(t, params),
    /** Fade out, then let go of everything and call done(). */
    release(done) {
      const end = ctx.state === 'running' ? ctx.currentTime + fade : ctx.currentTime;
      if (ctx.state === 'running') glide(output.gain, 0, ctx.currentTime, fade);
      const free = () => {
        for (const source of sources) {
          source.onended = null;
          source.stop();
        }
        sources.clear();
        output.disconnect();
        done();
      };
      if (end === ctx.currentTime) return free();
      // The audio clock says when the fade is over.
      const clock = new ConstantSourceNode(ctx, { offset: 0 });
      clock.connect(output);
      clock.onended = free;
      clock.start();
      clock.stop(end + 0.05);
    },
  };
}
