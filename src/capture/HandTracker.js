/**
 * The camera and MediaPipe's HandLandmarker (docs/research/improvements/07-hand-tracking.md §2).
 * Nothing is downloaded before start(): the library and its WASM come from the npm package
 * (@mediapipe/tasks-vision, Apache-2.0), the model (hand_landmarker.task, 7.8 MB, float16 v1) from
 * Google's model storage, or from VITE_HAND_MODEL_URL when the build sets it (self-hosting).
 * Frames go to the model in this page and nowhere else.
 */

export const MODEL_URL =
  import.meta.env?.VITE_HAND_MODEL_URL ||
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/** Enough for a hand that fills a third of the frame; keeps detection cheap. */
const CAMERA = { audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } };

/** With the camera off this long (ms), the landmarker is closed too; a start before then reuses it. */
const KEEP_MODEL = 3 * 60 * 1000;
/** Landmarkers rebuilt after a lost WebGL context, per start, before giving up. */
const MAX_REBUILDS = 2;

/** The model's bytes, kept once fetched (a second start does not download it again). */
let modelBytes = null;

/** getUserMedia's DOMException → our reason: 'denied' | 'no-camera' | 'busy' | 'unsupported'. */
function cameraError(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return 'denied';
    case 'NotFoundError':
    case 'OverconstrainedError':
    case 'DevicesNotFoundError':
      return 'no-camera';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'busy';
    default:
      return 'unsupported';
  }
}

/** `error` tagged with our reason ('model': the download; 'runtime': it cannot run here). */
const failure = (reason, error) => Object.assign(error instanceof Error ? error : new Error(String(error)), { reason });

/** Fetch the model, reporting progress 0–1 (null while the size is unknown). */
async function fetchModel(onProgress) {
  if (modelBytes) return modelBytes;
  const response = await fetch(MODEL_URL);
  if (!response.ok) throw new Error(`Hand model: HTTP ${response.status}`);
  const total = Number(response.headers.get('content-length')) || 0;
  if (!response.body || !total) {
    modelBytes = new Uint8Array(await response.arrayBuffer());
    return modelBytes;
  }
  const bytes = new Uint8Array(total);
  const reader = response.body.getReader();
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (received + value.length > total) throw new Error('Hand model: longer than announced');
    bytes.set(value, received);
    received += value.length;
    onProgress?.(received / total);
  }
  modelBytes = received === total ? bytes : bytes.slice(0, received);
  return modelBytes;
}

/** The canvas MediaPipe draws with: an OffscreenCanvas where it would make one itself (not Safari < 17). */
function trackerCanvas() {
  const ua = navigator.userAgent;
  const safari = ua.includes('Safari') && !ua.includes('Chrome');
  const offscreen = typeof OffscreenCanvas !== 'undefined' && (!safari || Number(ua.match(/Version\/(\d+).*Safari/)?.[1]) >= 17);
  return offscreen ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
}

/** The WebGL context MediaPipe made on `canvas` (the same type returns the same context). */
const glOf = (canvas) => canvas.getContext('webgl2') || canvas.getContext('webgl');

/** MediaPipe's loader adds its WASM glue as a <script> on every landmarker it makes: drop it once run. */
function removeLoaderScript(path) {
  const src = new URL(path, document.baseURI).href;
  for (const script of document.querySelectorAll('script[src]')) if (script.src === src) script.remove();
}

/**
 * const tracker = new HandTracker(video, { onFrame(result, seconds), onState(state, detail) });
 * await tracker.start();   // asks for the camera, loads the model, runs on every video frame
 * tracker.stop();          // camera off; the model stays loaded for KEEP_MODEL, then is closed
 * States: 'off' | 'starting' (asking for the camera) | 'loading' (detail: progress 0–1 or null) |
 * 'on' | 'error' (detail: 'unsupported' | 'denied' | 'no-camera' | 'busy' | 'model' (the download
 * failed) | 'runtime' (it cannot run on this device) | 'disconnected' (the camera went away)).
 *
 * Robustness: a GPU landmarker whose detection fails (no FP16 render targets…) is rebuilt on the
 * CPU once; a lost WebGL context (GPU reset, sleep) rebuilds it from the kept model; a camera that
 * ends (unplugged, permission revoked) is reported. One landmarker serves every start until it is
 * closed, and MediaPipe's loader <script> is removed once it has run.
 */
export class HandTracker {
  constructor(video, { onFrame = null, onState = null } = {}) {
    this.video = video;
    this.onFrame = onFrame;
    this.onState = onState;
    this.state = 'off';
    this.error = null;
    this.stream = null;
    this.landmarker = null;
    /** 'GPU' or 'CPU', once loaded. */
    this.delegate = null;
    /** Milliseconds the last detectForVideo took. */
    this.detectMs = 0;
    /** The delegate to ask for: 'CPU' once the GPU one has failed on this device. */
    this._want = 'GPU';
    this._canvas = null;
    /** The landmarker's WebGL context (to see it lost): read once MediaPipe has made it. */
    this._gl = null;
    this._glRead = false;
    this._loading = null;
    this._closeTimer = 0;
    this._rebuilds = 0;
    this._token = 0;
    this._frame = null;
    this._lastVideoTime = -1;
    this._lastStamp = 0;
    this._tick = this._tick.bind(this);
    this._ended = () => this._disconnected();
    window.addEventListener('pagehide', () => {
      this.stop();
      this._closeModel();
    });
  }

  get running() {
    return this.state === 'on';
  }

  /** Ask for the camera (call it from a click), then load the model. Resolves when on or failed. */
  async start() {
    if (this.state === 'starting' || this.state === 'loading' || this.state === 'on') return;
    const token = ++this._token;
    clearTimeout(this._closeTimer);
    this.error = null;
    this._rebuilds = 0;
    this._set('starting');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return this._fail('unsupported');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(CAMERA);
    } catch (error) {
      if (token === this._token) this._fail(cameraError(error), error);
      return;
    }
    if (token !== this._token) return stopTracks(stream); // stopped meanwhile
    this.stream = stream;
    for (const track of stream.getVideoTracks()) track.addEventListener('ended', this._ended);
    this.video.srcObject = stream;
    try {
      await this.video.play();
      if (token !== this._token) return;
      if (!this._usable()) {
        this._set('loading', null);
        await this._model();
      }
    } catch (error) {
      if (token !== this._token) return;
      this._release();
      return this._fail(error?.reason ?? 'model', error);
    }
    if (token !== this._token) return;
    this._run();
  }

  /** Camera off (every track stopped); the landmarker is kept a while for the next start. */
  stop() {
    this._token++;
    this._release();
    this.error = null;
    if (this.state !== 'off') this._set('off');
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  /** True when the kept landmarker can detect (loaded, its WebGL context alive). */
  _usable() {
    return !!this.landmarker && !this._gl?.isContextLost();
  }

  /** The landmarker: a load in flight is shared, a dead one is closed first. */
  _model() {
    if (this._usable()) return Promise.resolve(this.landmarker);
    if (!this._loading) {
      this._closeModel();
      const progress = (p) => this.state === 'loading' && this._set('loading', p);
      this._loading = this._load(this._want, progress).then(
        (landmarker) => {
          this._loading = null;
          this.landmarker = landmarker;
          if (this.state === 'off' || this.state === 'error') this._scheduleClose();
          return landmarker;
        },
        (error) => {
          this._loading = null;
          throw error;
        },
      );
    }
    return this._loading;
  }

  /** A new landmarker on a canvas of its own: `delegate` first, the CPU if the GPU one cannot be made. */
  async _load(delegate, onProgress) {
    let modules;
    let bytes;
    try {
      [modules, bytes] = await Promise.all([Promise.all([import('@mediapipe/tasks-vision'), import('./mediapipeAssets.js')]), fetchModel(onProgress)]);
    } catch (error) {
      throw failure('model', error);
    }
    const [{ FilesetResolver, HandLandmarker }, { WASM_FILESETS }] = modules;
    const fileset = (await FilesetResolver.isSimdSupported()) ? WASM_FILESETS.simd : WASM_FILESETS.nosimd;
    const make = async (kind) => {
      const canvas = trackerCanvas();
      try {
        const landmarker = await HandLandmarker.createFromOptions(fileset, {
          canvas,
          baseOptions: { modelAssetBuffer: bytes, delegate: kind },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.7,
          minTrackingConfidence: 0.5,
        });
        this.delegate = kind;
        this._canvas = canvas;
        // The GPU graph has made its context by now; the CPU one makes it at its first detection.
        this._glRead = kind === 'GPU';
        this._gl = this._glRead ? glOf(canvas) : null;
        return landmarker;
      } finally {
        removeLoaderScript(fileset.wasmLoaderPath);
      }
    };
    try {
      return await make(delegate);
    } catch (error) {
      if (delegate === 'CPU') throw failure('runtime', error);
    }
    try {
      const landmarker = await make('CPU');
      this._want = 'CPU'; // the GPU one cannot be made here: do not try again
      return landmarker;
    } catch (error) {
      throw failure('runtime', error);
    }
  }

  /** Detection on: every video frame from now. */
  _run() {
    this._lastVideoTime = -1;
    this._set('on');
    this._schedule();
  }

  _schedule() {
    if (this.state !== 'on') return;
    const video = this.video;
    this._frame = video.requestVideoFrameCallback
      ? { video: true, id: video.requestVideoFrameCallback(this._tick) }
      : { video: false, id: requestAnimationFrame(this._tick) };
  }

  _tick() {
    this._frame = null;
    if (this.state !== 'on') return;
    const video = this.video;
    if (video.readyState >= 2 && video.currentTime !== this._lastVideoTime) {
      // A lost context detects nothing without failing: rebuild instead of reporting "no hand".
      if (this._gl?.isContextLost()) return this._rebuild('lost');
      this._lastVideoTime = video.currentTime;
      // detectForVideo wants strictly increasing timestamps (ms).
      const stamp = Math.max(performance.now(), this._lastStamp + 1);
      this._lastStamp = stamp;
      let result;
      try {
        result = this.landmarker.detectForVideo(video, stamp);
      } catch (error) {
        return this._rebuild('failed', error);
      }
      if (!this._glRead && this._canvas) {
        // Asked for only now: before its first detection MediaPipe may not have made it yet.
        this._glRead = true;
        this._gl = glOf(this._canvas);
      }
      this.detectMs = performance.now() - stamp;
      this.onFrame?.(result, stamp / 1000);
    }
    this._schedule();
  }

  /**
   * Detection broke with the camera on: a GPU landmarker that fails is rebuilt on the CPU (once:
   * a CPU failure means it cannot run here), a lost context gets a new landmarker (MAX_REBUILDS).
   */
  async _rebuild(cause, error) {
    const token = this._token;
    const toCPU = cause === 'failed' && this.delegate === 'GPU';
    if ((cause === 'failed' && !toCPU) || (cause === 'lost' && ++this._rebuilds > MAX_REBUILDS)) {
      this._release();
      this._closeModel();
      return this._fail('runtime', error ?? new Error('The WebGL context was lost'));
    }
    console.warn(toCPU ? 'Hand tracking: the GPU delegate failed, switching to the CPU.' : 'Hand tracking: WebGL context lost, reloading the landmarker.', error ?? '');
    if (toCPU) this._want = 'CPU';
    this._closeModel();
    this._set('loading', null);
    try {
      await this._model();
    } catch (failed) {
      if (token !== this._token) return;
      this._release();
      return this._fail(failed?.reason ?? 'runtime', failed);
    }
    if (token === this._token) this._run();
  }

  /** The camera's track ended under us (unplugged, permission revoked): stop and say so. */
  _disconnected() {
    if (this.state === 'off' || this.state === 'error') return;
    this._token++;
    this._release();
    this._fail('disconnected');
  }

  /** Camera off: frame callbacks cancelled, tracks stopped; the landmarker closes after KEEP_MODEL. */
  _release() {
    const frame = this._frame;
    if (frame) {
      if (frame.video) this.video.cancelVideoFrameCallback?.(frame.id);
      else cancelAnimationFrame(frame.id);
      this._frame = null;
    }
    if (this.stream) {
      for (const track of this.stream.getVideoTracks()) track.removeEventListener('ended', this._ended);
      stopTracks(this.stream);
    }
    this.stream = null;
    this.video.srcObject = null;
    this._scheduleClose();
  }

  _scheduleClose() {
    clearTimeout(this._closeTimer);
    if (this.landmarker) this._closeTimer = setTimeout(() => this._closeModel(), KEEP_MODEL);
  }

  /** Close the landmarker and free its WebGL context now (not at the next GC). */
  _closeModel() {
    clearTimeout(this._closeTimer);
    const { landmarker, _gl: gl } = this;
    this.landmarker = null;
    this._canvas = null;
    this._gl = null;
    this._glRead = false;
    try {
      landmarker?.close();
    } catch (error) {
      console.warn('Hand tracking: closing the landmarker failed', error);
    }
    if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  _fail(reason, error) {
    this.error = reason;
    this._scheduleClose(); // a start that failed (camera blocked…) cancelled the kept landmarker's close
    if (error && (reason === 'model' || reason === 'runtime')) console.warn('Hand tracking could not start:', error);
    this._set('error', reason);
  }

  _set(state, detail) {
    this.state = state;
    this.onState?.(state, detail);
  }
}

function stopTracks(stream) {
  for (const track of stream.getTracks()) track.stop();
}
