import { createVoice, glide, playShot } from './voice.js';

/** Events are put on the audio clock this far ahead (s), so a slow page does not delay them. */
const AHEAD = 3;
const TICK_MS = 500;
/** This many ticks in a row without any sound, or with a clock that stands still, before something is done. */
const PATIENCE = 2;
/** While effects are on the context stays awake through a longer silence, so that the next one is not late. */
const QUIET = 20;
/** This many effects at once at most; one more is dropped. */
const MANY = 12;
/** An effect that could not start for this long is dropped, ms: it would belong to nothing by then. */
const LATE = 300;

/** Straight up to KNEE, then rounded off below 1: whatever comes in, the output does not clip. */
const KNEE = 0.7;
const softCeiling = Float32Array.from({ length: 2049 }, (_, i) => {
  const x = i / 1024 - 1;
  const over = Math.max(0, Math.abs(x) - KNEE);
  return Math.sign(x) * (Math.min(Math.abs(x), KNEE) + 0.28 * Math.tanh(over / 0.28));
});

/** What everything goes through: a gentle limiter, the ceiling, the volume. → { input, volume, output } */
export function createMaster(ctx) {
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -12, knee: 8, ratio: 8, attack: 0.004, release: 0.3 });
  // The limiter raises everything by a fixed amount of its own; take that back.
  const trim = new GainNode(ctx, { gain: 0.57 });
  const ceiling = new WaveShaperNode(ctx, { curve: softCeiling });
  const volume = new GainNode(ctx, { gain: 0 });
  limiter.connect(trim).connect(ceiling).connect(volume);
  return { input: limiter, volume: volume.gain, output: volume };
}

/** The live audio: one AudioContext, made by the first wake() and suspended after a silence. */
export function createEngine() {
  let ctx = null;
  let master;
  /** All effects go through here. */
  let bus;
  let analyser;
  let samples;
  let volume = 0;
  let timer = 0;
  /** id → the voice that plays it. */
  const playing = new Map();
  /** How many voices are fading out. */
  let fading = 0;
  /** How many effects are heard now. */
  let shots = 0;
  let effects = false;
  let idle = 0;
  let stalled = 0;
  let lastTime = 0;

  function open() {
    ctx = new AudioContext();
    master = createMaster(ctx);
    bus = new GainNode(ctx, { gain: effects ? 1 : 0 });
    bus.connect(master.input);
    analyser = new AnalyserNode(ctx, { fftSize: 8192 });
    samples = new Float32Array(analyser.fftSize);
    master.output.connect(analyser).connect(ctx.destination);
    glide(master.volume, volume, ctx.currentTime, 0.1);
  }

  function schedule() {
    for (const voice of playing.values()) voice.schedule(ctx.currentTime, ctx.currentTime + AHEAD);
  }

  /**
   * Runs from the first wake() on until the context is suspended.
   * When a resume() and a suspend() overlap, Chrome can now and then end up with a context that says
   * 'running' while its clock stands still, for good. So the suspend waits for a calm moment, and a
   * clock found standing still is started again.
   */
  function tick() {
    schedule();
    const running = ctx.state === 'running';
    stalled = running && ctx.currentTime === lastTime ? stalled + 1 : 0;
    lastTime = ctx.currentTime;
    idle = running && !playing.size && !fading && !shots ? idle + 1 : 0;
    if (idle >= (effects ? QUIET : PATIENCE)) {
      clearInterval(timer);
      timer = idle = stalled = 0;
      ctx.suspend().catch(() => {});
    } else if (stalled >= PATIENCE) {
      stalled = 0;
      ctx.suspend().then(() => ctx.resume()).catch(() => {});
    }
  }

  function wake() {
    if (!ctx) open();
    ctx.resume().catch(() => {});
    timer ||= setInterval(tick, TICK_MS);
    idle = 0;
  }

  function start({ id, build, gain, fade }) {
    const voice = createVoice(ctx, build, gain, fade);
    voice.output.connect(master.input);
    playing.set(id, voice);
  }

  function stop(id) {
    const voice = playing.get(id);
    playing.delete(id);
    fading++;
    voice.release(() => fading--);
  }

  /** The latest output; all zero while the context rests (an analyser then still holds its last block). */
  function read() {
    if (ctx?.state !== 'running') return [];
    analyser.getFloatTimeDomainData(samples);
    return samples;
  }

  return {
    wake,
    /** Whether effects are heard. */
    setEffects(on) {
      effects = on;
      if (ctx) glide(bus.gain, on ? 1 : 0, ctx.currentTime, 0.1);
    },
    /** One effect (effects.js), now. begun() is called when it is really on the clock. */
    effect(recipe, params, begun) {
      const fire = () => {
        if (shots >= MANY) return;
        shots++;
        playShot(ctx, recipe, params, bus, () => shots--);
        begun();
      };
      wake();
      if (ctx.state === 'running') return fire();
      const asked = performance.now();
      ctx.resume().then(() => performance.now() - asked < LATE && fire()).catch(() => {});
    },
    /** An event for the voice `id`, `after` seconds from now. → when, on the audio clock: [now, then]; null while it is not heard */
    cue(id, name, after, params) {
      const voice = playing.get(id);
      if (!voice || ctx.state !== 'running') return null;
      const now = ctx.currentTime;
      voice.cue(name, now + after, params);
      return [now, now + after];
    },
    get state() {
      if (!ctx) return 'none';
      return ctx.state === 'running' ? 'running' : 'suspended';
    },
    /** Play exactly these, by id: ambiences (ambiences.js) and the radio, { id, build, gain, fade }. */
    play(wanted) {
      if (wanted.length) wake();
      for (const id of [...playing.keys()]) if (!wanted.some((one) => one.id === id)) stop(id);
      for (const one of wanted) if (!playing.has(one.id)) start(one);
      if (ctx) schedule();
    },
    setVolume(v) {
      volume = v;
      if (ctx) glide(master.volume, v, ctx.currentTime, 0.1);
    },
    level() {
      let sum = 0;
      const block = read();
      for (const x of block) sum += x * x;
      return block.length && Math.sqrt(sum / block.length);
    },
    peak: () => read().reduce((max, x) => Math.max(max, Math.abs(x)), 0),
  };
}
