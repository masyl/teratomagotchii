# 07 — In-browser hand tracking: make a pose with your own hand

Status: research, a spike, and now a **working Phase 1 prototype** (the Capture panel; see
"Prototype status" below). Inputs: `docs/ARCHITECTURE.md`,
`src/rig/spec.js`, `src/rig/skeleton.js`, `src/ui/PoseEditor.js`, `src/render/Thumbnailer.js`, the 30
authored poses, and the sign-language and emoji docs (thumb reach). Written 2026-10-24.

The spike, kept out of the repo, did two things. (1) It wrote a retargeter (21 landmarks → `root` +
`joints`) and round-tripped every authored pose through synthetic landmarks made from our own
skeleton, with and without noise. (2) It ran MediaPipe in headless Chrome (Apple M5, ANGLE Metal, as
`scripts/shot.mjs` does) on renders of the rig. Every number marked **spike** below comes from that.
Appendix A has the solver, so Phase 1 starts from tested math.

## Summary and recommendation

1. **Use MediaPipe Tasks Vision `HandLandmarker`** (`@mediapipe/tasks-vision` 1.1.1, Apache-2.0). It is
   the only option that is maintained (1.0 shipped 2026-07-28, 1.1.1 on 2026-10-14), browser-first,
   and gives **3D world landmarks** and handedness. TF.js `hand-pose-detection` and ml5 `handPose` wrap
   older builds of the same model. WebXR needs a headset, Leap needs hardware and a native service,
   and the newer research models are 2D only or need a server GPU.
2. **Self-host and lazy-load.** The model is 7.8 MB and the WASM is 13.5 MB (2.7 MB with brotli),
   plus 156 KB of JS. Load them only when the user presses "Use my camera"; everyone else pays nothing.
   Frames never leave the page. Feed the model the raw frames and mirror only the preview.
3. **Retarget by directions, not positions.** Fit the palm frame with a weighted Horn fit of the wrist
   and the four knuckles (MCPs), refined with ring/pinky cupping. Then point each bone along its
   measured segment (shortest arc) and twist it so the bend beyond it lies in its flex plane.
   Decode with our own `quaternionToAngles`, and split the spread/twist slack near flex 90.
   Scale drops out. A left hand is a right hand with X mirrored.
   **Spike:** 28 of 30 authored poses come back within 3.3 u (about half the 6 u stroke). The two
   exceptions, Pinched and Pinch & drag, use rig tricks with no anatomical equivalent (§4.8).
4. **Treat a capture as a draft, not a final pose.** MediaPipe's own 2D error is 5–10 % of palm size
   ([model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf)).
   At that noise level a single frame gives joint errors of 8–16° (median). Averaging 0.4 s
   (10–12 frames) brings them down to 2.5–7°. A straight finger's twist cannot be seen at all. So the snapshot opens in the
   existing PoseEditor, with low-confidence joints marked.
5. **Capture UX.** The main glove follows the hand live; the preview is mirrored and cropped to the
   hand. Capture by holding still (auto), Space, or a 3-2-1 countdown that the helping hand reads out.
   The snapshot is averaged, then edited, then saved to a local **"Mine"** set, with JSON export in
   the pose-file format.
6. **Testing.** A node `check:track` round-trips synthetic landmarks made from the rig (the spike,
   promoted). Recorded landmark fixtures cover real hands. Rendered images only work as a smoke test:
   **MediaPipe does not see our white glove** (0 of 12 detected), and skin-toned renders without the
   outline only get 6 of 12.
7. **Capture will expose the rig's limits.** The thumb is short, there is no wrist or forearm, the
   glove's proportions are its own, and some joint limits are narrow. Add a "style map" step after
   retargeting: rig-legible DIP, closed fans, and thumb-contact IK shared with the IK/natural-controls
   doc.
8. **Phases:** P1 is the capture prototype behind `?capture=1`. P2 adds "Mine", calibration, a worker
   and confidence display. P3 adds 2D reprojection refinement, fixtures and a "looks like" classifier.
   P4 adds two hands, motion capture to emotes, and WebXR (§11).

---

## Prototype status (2026-10-24)

**Working:** the "Capture" panel section captures a pose from the camera, end to end, in dev and in a
production build. Checked headless with Chrome's fake camera (`scripts/capture-smoke.mjs`); **not yet
tried with a real webcam and a real hand**, nor in Safari (open question 4 still stands; question 8 is
answered by MediaPipe's own changelog, §4.6). The files live in `src/capture/` (§10 said `src/track/`);
`docs/ARCHITECTURE.md` ("Capture") describes them.

| Phase 1 item (§11) | State | Where / notes |
|---|---|---|
| Lazy, local MediaPipe | Done | `@mediapipe/tasks-vision` 1.1.1 (pinned) is a lazy chunk; its WASM is served from the npm package by Vite `?url` imports (`src/capture/mediapipeAssets.js`): no CDN. Nothing loads before the click (checked). |
| Model file | Changed | Fetched once from Google's official URL (float16 v1, 7.8 MB) instead of self-hosted, so no multi-MB binary sits in git. `VITE_HAND_MODEL_URL` points a build at a self-hosted copy. The panel says where it comes from. |
| Retarget + 1€ | Done | `src/capture/retarget.js`, `src/capture/oneEuro.js` (min cutoff 0.7 Hz, β 12: jitter ÷ 3.0, 8.6° behind a 180°/s turn) |
| Camera on/off, preview | Done | Mirrored preview with the 21 landmarks, zoomed toward the hand ("Crop to hand"), a "Camera on · GPU 9 ms" chip. Stops on Stop, a hidden tab, `ui=0`, and 60 s without a hand. |
| Live glove | Done | One `app.setPose` (the "Live camera" pose), then the pose controller only: no 'pose' event per frame. Layout is not held: the filtered hand re-centres smoothly, so a rolled or turned hand stays on the stage. The editor's unedited draft follows the frames; editing it (a slider, a bone ring) pauses following and keeps the edit. Following off or Stop leaves the last frame as a "Capture". |
| Right hand drawn mirrored to match the preview (§4.6 table) | Not done | The glove shows what the camera saw, so a right hand moves opposite to the mirrored preview; one line of panel text says so. A left hand moves like a reflection. |
| 3-2-1 → editor → Copy JSON | Done | Averages the last 0.4 s, sets the result as the editor's base (opened). Copy JSON is the editor's. |
| "Mine" | Done (early, P2 item) | `src/capture/customPoses.js`: localStorage, sanitised on load, `app.addPose?.(pose, { set: 'mine' })` when the pose-set API exists; list with Show, Copy, Delete, Copy all, Download .json. No thumbnails yet. |
| Behind `?capture=1` | Not done | The section shows by default: it costs nothing until clicked. |
| Space, hold-still auto capture, helping-hand countdown | Not done | Only the 3-2-1 button. |
| Graceful states | Done | No camera API / insecure page, blocked (checked), no camera, camera busy, model failed, no hand. |
| `check:track` | Done as `npm run check:capture` | `scripts/capture-selftest.mjs` (below) |

Solver changes from Appendix A, all driven by the self-test or the fake-camera runs:

| Change | Why |
|---|---|
| Euler swing (`flex = asin(−v_z)`, `spread = atan2(−v_x, v_y)`, the twin past 90) instead of the shortest arc | A straight digit then has exactly twist 0 (the authoring convention), and the angles are written without a decode |
| PIP, DIP and the thumb's IP are hinges (no spread) | Their ±8 spread only soaked up noise (p90 hit the limit); real ones are hinges |
| Bend-plane confidence from the bend *angle* (13–30°), not its sine | A tightly curled finger (chord past 90°) lost its twist |
| Twist faded out when it would leave the limits; knuckle (MCP) twist within ±10 | On the fake camera, nearly straight fingers curled sideways by MediaPipe pinned MCP twist at ±20 |
| Thumb twist prior `clamp(−1.3 · flex, −70, 0)` | Fitted by eye to the authored thumbs; a straight thumb gets a plausible opposition instead of 0 |
| A straight finger at flex > 78° eases its (invisible) spread to 0 | Spread is unobservable there and was pure noise |

**Self-test** (`npm run check:capture`, node, 0.16 ms per solve):

| Check | Result |
|---|---|
| Exact round trip, 300 random poses the camera can see | worst joint 0.0012°, facing 0.0006°, landmarks 0.0004 u |
| Authored poses (landmark error after facing) | 19 within 0.5 u. Rig-only tricks: Peace 1.9, Pointer 1.6, Finger gun 1.4, Loser L 2.1, Three-finger salute 3.2, Horns / Index up / Corna down 5.5 (thumb MCP twist 30 vs the IP hinge), Hook nine 6.3, Pinched 10.2, Pinch & drag 28 (reported only) |
| Hand size, place, left = mirrored right | < 1e-6° |
| Noise, rotation error median / p90 (°) | σ 1 %: fingers 3.9 / 8.7, thumb 4.8 / 11.1, facing 2.0 / 4.4. σ 3 % one frame: 10.9 / 24.1, 14.4 / 26.6, 5.6 / 12.2. **σ 3 % averaged over 10 frames (a capture): 3.8 / 8.4, 4.4 / 10.1, 1.8 / 3.8.** σ 5 % × 10: 6.0 / 13.6, 8.0 / 16.9, 3.0 / 6.8 |

**Fake-camera smoke test** (`scripts/capture-smoke.mjs`; Apple M5, headless Chrome, GPU delegate): the
camera is a skin-toned, outline-free render of the rig (§4.9), then the same picture flipped. Splayed and
Wave: a hand found in 1–2 s, detect 5–20 ms per frame, labelled **Right** unflipped and **Left** flipped
(the camera-true hand on unmirrored frames, as the spike saw and as MediaPipe has done since 0.10.5,
§4.6), median |Δflex| 8–12°, facing off by 20–37° (the pitch bias of §4.9), capture → editor → Mine → stop all pass; a blocked camera
shows its message; only `storage.googleapis.com` is contacted after the click. The Fist render is
found once in a while and badly (out of MediaPipe's domain), so it is not in the default run.

Next: try real webcams (both hands, the label convention, phones), then the P2 items — a calibration
for the facing bias, hold-still capture, low-confidence joints marked in the editor, Mine thumbnails,
the worker.

---

## 1. Options

### 1.1 What each one gives

| Option | Joints | 2D / 3D | Accuracy (published) | Speed or platform: desktop | Speed or platform: phone |
|---|---|---|---|---|---|
| **MediaPipe Tasks `HandLandmarker`** ([guide](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker), [web](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js)) | 21 per hand, N hands, plus handedness (label and score) | Image landmarks (x, y normalised, z relative to the wrist) **and world landmarks in metres** (origin at the hand's centre) | MNAE 10.09 % of palm size (full model, 14 regions), 5.08 % on the skin-tone set (the inter-annotator floor is 3.8–6 %). The palm detector's AP is 95.7 % ([legacy doc](https://github.com/google-ai-edge/mediapipe/blob/master/docs/solutions/hands.md)). Error grows toward the fingertips. | **Spike, M5 Chrome:** GPU 10–18 ms per full detect, 8–12 ms per tracked video frame. CPU 32–34 ms per full detect, 16–18 ms tracked. | Pixel 6, native: 17.12 ms CPU, 12.27 ms GPU. No published web numbers on phones (open question 4). |
| Legacy MediaPipe Hands (`@mediapipe/hands`) | 21 + handedness, lite and full | Same two sets | Same model family | MacBook Pro 2019: 62 / 48 FPS (lite / full, two hands) ([TF blog](https://blog.tensorflow.org/2021/11/3D-handpose.html)) | iPhone 11: 8 / 5 FPS. Pixel 5: 19 / 15. |
| TF.js `hand-pose-detection` ([repo](https://github.com/tensorflow/tfjs-models/tree/master/hand-pose-detection)) | 21 + handedness | 2D in px, plus `keypoints3D` "metric" (origin at the mean of the four MCPs) | 2D mAP 79.2 / 83.8 %; 3D mean error 1.4 / 1.3 cm (lite / full) | TF.js WebGL: MacBook Pro 2019 36 / 31 FPS | iPhone 11: 15 / 12 FPS. Pixel 5: 11 / 8. |
| ml5 `handPose` (1.4.0) | 21 + `keypoints3D` + handedness + confidence. Wraps the line above (default runtime `tfjs`, model `full`, `maxHands` 2, a `flipped` option) | Same | Same | Same, plus ml5's own overhead | Same |
| WebXR Hand Input ([W3C WD 2024-06](https://www.w3.org/TR/webxr-hand-input-1/)) | **25 joints with full pose and radius** (finger metacarpals included) | True 3D, **with orientation**, so twist is measured | The headset's own tracking; very good | Headsets only: Quest Browser; Vision Pro Safari (WebXR on by default since visionOS 2, VR only, with a hand-tracking consent prompt) ([UploadVR](https://www.uploadvr.com/visionos-2-apple-vision-pro-webxr/), [WebKit](https://webkit.org/blog/15162/introducing-natural-input-for-webxr-in-apple-vision-pro/)); Chrome on Android XR, where hand input is the default ([Android XR](https://developer.android.com/develop/xr/web)) | — |
| Ultraleap / Leap Motion Controller 2 (hardware) | 4 bones per digit with bases, plus palm and arm | True 3D with orientation | Optical IR, high | USB device, $139 at launch in 2023 ([Auganix](https://www.auganix.org/xr-news-ultraleap-launches-2nd-gen-of-its-hand-tracking-camera-with-the-leap-motion-controller-2)) | Not on phones |
| Fingerpose-style classifiers ([fingerpose](https://github.com/andypotato/fingerpose)) and the MediaPipe Gesture Recognizer ([guide](https://developers.google.com/edge/mediapipe/solutions/vision/gesture_recognizer)) | **No joints out.** Fingerpose labels each finger with a curl state (none, half, full) and one of 8 directions, then scores gestures 0–10. The Recognizer has 8 canned classes (None, Closed_Fist, Open_Palm, Pointing_Up, Thumb_Down, Thumb_Up, Victory, ILoveYou), and custom ones via Model Maker. | Classification | — | Recognizer on Pixel 6: 16.76 ms CPU, 20.87 ms GPU | — |
| Newer, 2025–26: [LiteRT.js](https://developers.googleblog.com/en/litertjs-googles-high-performance-web-ai-inference/) (`@litertjs/core`, a runtime) | Runs `.tflite` models, so the same hand models, on WebGPU (ML Drift), XNNPACK or WebNN (experimental) | Whatever the model gives | — | Google's own benchmarks: GPU 5–60× faster than CPU on an M4 | WebGPU support on phones is uneven ([get started](https://developers.google.com/edge/litert/web/get_started)) |
| Newer: [RTMPose](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose) hand plus RTMDet-nano, on ONNX Runtime Web | 21 | **2D only** | PCK@0.2 81.5 (COCO-WholeBody-Hand); the detector's AP is 76.0. Both are marked "alpha". | 2.6 GFLOPs at 256² | Unmeasured |
| Newer: mesh recovery, e.g. [HaMeR](https://openaccess.thecvf.com/content/CVPR2024/html/Pavlakos_Reconstructing_Hands_in_3D_with_Transformers_CVPR_2024_paper.html) (CVPR 2024) or [WiLoR](https://openaccess.thecvf.com/content/CVPR2025/papers/Potamias_WiLoR_End-to-end_3D_Hand_Localization_and_Reconstruction_in-the-wild_CVPR_2025_paper.pdf) (CVPR 2025) | A MANO mesh with joint rotations | 3D | State of the art in the wild | Large ViT backbones need a server GPU; WiLoR's detector alone runs at 100+ FPS | No |
| Others checked | [Kalidokit](https://github.com/yeemachine/kalidokit) (MIT) is officially deprecated, and its hand solver turns the fingers about one axis only. Ultralytics YOLO hand keypoints are 2D, the dataset is [CC BY-NC-SA 4.0](https://docs.ultralytics.com/datasets/pose/hand-keypoints) with labels generated by MediaPipe, and the code is AGPL-3.0. | | | | |

### 1.2 What each one costs

| Option | Download (first use) | Licence | Offline / privacy | Maintenance (Oct 2026) | Verdict |
|---|---|---|---|---|---|
| **MediaPipe Tasks** | Model `hand_landmarker.task` 7,819,105 B (palm detector 2.3 MB + landmarks 5.5 MB; 5.8 MB gzipped). WASM 13.5 MB (3.9 MB gzip, **2.7 MB brotli**). JS 156 KB. | Apache-2.0 (code and model card) | Fully local once self-hosted. The examples load from jsDelivr and googleapis, so don't use those defaults. | **Active:** 0.10.35 (2026-04), 1.0.0 (2026-07-28), 1.1.1 (2026-10-14), plus nightlies. The model file itself is from 2023-04. | **Recommended** |
| Legacy MediaPipe Hands | Similar | Apache-2.0 | Local | Upgraded away from on 2023-03-01; last npm release 2023-02-04 | No: superseded |
| TF.js `hand-pose-detection` | TF.js core + WebGL backend + converter, about 1.0 MB of minified JS, plus the weights | Apache-2.0 | Local | Last release 2.0.1 (2023-07-31); `tfjs-core` last release 4.22.0 (2024-10-21) | Fallback only: in 2021 it was faster on iPhone |
| ml5 `handPose` | `ml5.min.js` is **4.5 MB** (bundles everything) | npm says MIT, but the package ships the **ml5.js License**. It adds Code of Conduct conditions, and contributions revert to Blue Oak after 3 years. | Local inference, but by default the weights (or, for the `mediapipe` runtime, `@mediapipe/hands` from jsDelivr) come from CDNs | Active (1.4.0, 2026-08-07); built for teaching | No: heavier, older model, extra licence terms |
| WebXR Hand Input | None (the browser's API) | Web standard | The browser asks for consent; the spec requires anonymised precision | Spec is a Working Draft; implementations are shipping | **Phase 4**, as an optional headset capture |
| Ultraleap | Device + tracking service + [LeapJS](https://github.com/leapmotion/leapjs) + a WebSocket bridge you build from source | Proprietary service; LeapJS is open | Local | In 2024 the company halved its staff and sought a buyer for hand tracking ([UploadVR](https://www.uploadvr.com/ultraleap-selling-leap-motion-amid-layoffs/)). It was reported bought by ROLI in Nov 2025 ([CB Insights](https://www.cbinsights.com/company/ultrahaptics)). | No |
| Fingerpose / Gesture Recognizer | Fingerpose is tiny. The Recognizer bundle is 8.4 MB. | MIT / Apache-2.0 | Local | Fingerpose's last release was 0.1.0 (2021-10) | Not for capture. A "looks like" hint is better done on our own angles (§6). |
| LiteRT.js | Runtime 2.6.0 | Apache-2.0 | Local | Launched 2026-07 | Watch in Phase 3, for a WebGPU path |
| RTMPose (ONNX) | ~10 MB-class ONNX models + onnxruntime-web 1.30 | Apache-2.0 | Local | Hand models still "alpha" | No: 2D only |
| HaMeR / WiLoR | Hundreds of MB | Code is open, but the **MANO model is non-commercial only** ([MANO licence](https://mano.is.tue.mpg.de/license.html)) | Needs a server, so frames would leave the device | Research code | No |

---

## 2. The recommended setup

| Setting | Value | Why |
|---|---|---|
| Package | `@mediapipe/tasks-vision` pinned to 1.1.1, imported dynamically by the capture module | Nobody else downloads it |
| Assets | `hand_landmarker.task` and `wasm/*` copied to `public/vendor/mediapipe/` by a small script, then `FilesetResolver.forVisionTasks('/vendor/mediapipe/wasm')` | No CDN requests (privacy, offline), and the version is pinned |
| `runningMode` | `VIDEO` with `detectForVideo(video, now)` only when `video.currentTime` changes | Tracking skips palm detection while the hand stays in view ([guide](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)) |
| `numHands` | 1 (2 in P4) | Less work and no confusion over which hand |
| `delegate` | `GPU`, falling back to `CPU` if creation throws | The 1.1.1 typings only offer CPU and GPU (WebGL2) |
| Confidences | `minHandDetectionConfidence` 0.5, **`minHandPresenceConfidence` 0.7** while capturing, `minTrackingConfidence` 0.5 | Fewer half-seen hands during capture |
| Camera | `getUserMedia({ video: { facingMode: 'user', width: 640, height: 480, frameRate: 30 } })` | Enough for a hand that fills a third of the frame; keeps the cost down |
| Thread | Main thread in P1; a **worker** in P2. The guide warns that `detect()` blocks the UI thread. | The rig's own frame budget |
| WebGL contexts | The GPU delegate needs WebGL2 and its own context, alongside the stage's, the hand cursor's and each hand sprite's. Make one at start and close it on Stop (in a worker: an `OffscreenCanvas`). | Chrome drops the oldest context past its limit (about 16) |

**Spike (Apple M5, headless Chrome, 640² images):**

| Path | GPU delegate | CPU delegate |
|---|---|---|
| Create the landmarker (local files) | 84–133 ms | 47–63 ms |
| `detect()` with a hand found (palm detector + landmarks) | 10–18 ms | 32–34 ms |
| `detect()` with no hand (palm detector only) | 4–8 ms | 17–20 ms |
| `detectForVideo()` while tracking | 8.4–11.9 ms | 16.4–17.5 ms |

A 30 fps camera leaves plenty of headroom on a recent laptop. Phones are unmeasured (open question 4).

---

## 3. Pipeline

```
camera (raw frames; the preview alone is mirrored with CSS)
  → HandLandmarker VIDEO → 21 world landmarks (m) + 21 image landmarks + handedness
  → handedness decision (user choice > label with hysteresis > geometry check)   §4.6
  → mirror X if left
  → One Euro filter on the 63 world coordinates                                   §5.1
  → palm fit (Horn, weighted) ⇄ ring/pinky cupping → root facing                 §4.2
  → per-bone solve: swing along each segment, twist from the bend plane          §4.3–4.5
  → JOINT_LIMITS (soft) → calibration offsets → style map (optional)             §5.3, §9
  → draft pose { root, joints, hotspot }
      live:     app.setPose(draft, { animate: false }), layout held while capturing
      snapshot: average 0.4 s → PoseEditor → save to "Mine" / export JSON        §6
```

---

## 4. Retargeting: 21 landmarks to our joints

### 4.1 Frames

| Source | Axes | To our camera frame (x right, y up, z toward the camera) |
|---|---|---|
| MediaPipe world landmarks | x right, y down, z away from the camera; metres; origin at the hand's centre | `(x, −y, −z)` |
| MediaPipe image landmarks | x, y normalised to the image; z relative to the wrist, "roughly the same scale as x"; smaller z is closer to the camera | `(x·W, −y·H, −z·W)` |
| Our rig | Hand frame: +Y toward the fingertips, +X toward the pinky, +Z dorsal. `root` = facing, applied to the hand frame (`facingToQuaternion`) | — |

The webcam *is* our camera: a right hand held palm-to-webcam is `root ≈ [0, 180, 0]`, exactly as authored
poses mean it (the viewer's view, as in the sign-language doc). The spike confirmed the
conversion: palm-facing renders came back with yaw ≈ 180.

Landmark ↔ rig mapping (each rig bone spans from its landmark to the next one):

| Landmarks | Rig bone (head → child) |
|---|---|
| 0 wrist | `hand` origin |
| 1 → 2 | `thumb_cmc` (the metacarpal, mostly buried in the thenar) |
| 2 → 3, 3 → 4 | `thumb_mcp`, `thumb_ip` (4 = `thumb_tip` marker) |
| 5 / 9 / 13 / 17 | `<f>_mcp` heads (the knuckles); `<f>_cmc` bones run from fixed bases in the palm to them |
| 5 → 6 → 7 → 8 (and so on for each finger) | `<f>_mcp`, `<f>_pip`, `<f>_dip` (8 = `<f>_tip` marker) |

### 4.2 Palm frame and root facing

- Fit the rig's palm points (wrist and the four MCP heads) to the measured ones with a **weighted
  similarity fit** ([Horn 1987](https://doi.org/10.1364/JOSAA.4.000629), unit quaternions; a 4×4
  eigenproblem). Weights 1, 1, 1, 0.5, 0.25 for the wrist, index, middle, ring and pinky: the index
  and middle metacarpals are nearly rigid, while the ring and pinky cup.
- The result is the rotation R (hand frame to camera frame), the scale s (metres per u), and the
  centroids. `root = quaternionToFacing(R, [0,0,0], previousRoot)`: the hint keeps the facing
  continuous over time.
- **Cupping:** read `ring_cmc` and `pinky_cmc` flex from the out-of-plane direction of each fixed base
  to its measured MCP, rebuild the model points with that cupping, and fit again. It converges to the
  exact facing in about 30 iterations. **Spike:** a whole retarget, unoptimised (fit iterations, a fresh
  skeleton, every bone), takes 0.22 ms in node, so it fits in any frame.
- *Spike lesson:* a plain triad (Y from wrist to the MCPs, X from index to pinky) cannot tell yaw from
  cupping. On the Fist it settled 15° off.
- `index_cmc` and `middle_cmc` stay at 0: they barely move in real hands.

### 4.3 Per joint

| Rig joint | Solved from | DOF | Observable? |
|---|---|---|---|
| Root facing | 0, 5, 9, 13, 17 | 3 + scale | Yes. On renders, MediaPipe's depth showed a pitch bias (§4.9). |
| `ring_cmc`, `pinky_cmc` | 13, 17 against the palm plane | flex | Yes |
| `index_cmc`, `middle_cmc` | — | none (0) | Anatomically rigid |
| `<f>_mcp` | Direction 5→6; bend plane 6→8 | flex, spread, twist | Twist only when the PIP or DIP bends (10–25° bend for full weight) |
| `<f>_pip` | 6→7 | flex (+ spread within ±8) | Yes |
| `<f>_dip` | 7→8 | flex | The shortest segment, so the noisiest |
| `thumb_cmc` | Direction 1→2; bend plane 2→4 | flex, spread, **twist (opposition)** | Twist only when the thumb bends |
| `thumb_mcp`, `thumb_ip` | 2→3, 3→4 | flex (+ spread) | Yes. Their twist (±30 on the MCP) is not seen: it stays at 0. |

### 4.4 The bone solve

For bone b, with its parent already posed, let `B = parentWorld · bindLocal(b)` be its bind frame
under the parent. The measured direction in that frame is `v = B⁻¹ d`.

1. **Swing:** the shortest arc that turns +Y onto v. It is well defined everywhere, including the lock.
   In closed form, `anglesToQuaternion` (intrinsic Z→X→Y) sends +Y to
   `v = (−cos f · sin s, cos f · cos s, −sin f)`, so `flex = asin(−v_z)` and
   `spread = atan2(−v_x, v_y)`. Past flex 90 use the twin `(180 − f, s + 180)` (PIP flex goes to 115).
2. **Twist from the bend plane:** express the bend direction u of the chain beyond (for an MCP, from
   PIP to tip) in the swung frame. A palmar hinge bend has `u_x = 0, u_z < 0`, so
   `t = atan2(−u_x, −u_z)` (or the dorsal twin, whichever is smaller). Weight it by
   `w = smoothstep(0.17, 0.42, √(u_x² + u_z²))`, i.e. 10–25° of bend. A straight chain has no plane
   and keeps the prior twist (0).
3. **Decode** the swing·twist quaternion with **`quaternionToAngles(q, out, hint)`**, the rig's own
   inverse, so whatever we write, the rig reads back.
4. **Lock regularisation:** near flex 90 (|cos f| < 0.45) spread and twist turn about the same
   axis, so only spread − twist is visible. Split it evenly (`c = −(s + t)/2 · lockWeight`, then
   s += c and t += c) instead of letting noise pick a large opposite pair such as −30 / −20.
5. **Clamp** to `JOINT_LIMITS` before solving the children, so each child is solved against what the
   rig will actually show.

### 4.5 The thumb

The same solve with 1→2 as the direction and 2→4 as the bend. Its twist is the **opposition** that
turns the pad toward the fingers (authored poses use −60 to −70). That can only be read when the MCP or
IP bends. With a straight thumb (Call me, Loser L, Finger gun) the twist falls to the prior. That is
invisible in the landmarks: the spike's landmark error there is 0–1.4 u while the twist is 37–82° off.
Phase 2 can replace the 0 prior with one learned from the authored thumbs. Expect a weak prior: most
pair flex ≥ 30 with twist −60 to −70, but `[45, −40, 0]` and `[23, −41, 0]` exist too. The short
thumb is §9.

### 4.6 Handedness and mirroring

| Situation | Solve | Preview | Saved pose |
|---|---|---|---|
| The user shows a **right hand** | As is | Video mirrored (selfie); the glove preview drawn mirrored too (the left `HandSprite` holder, `scale.x = −1`), so it matches the video | **What the camera saw**, as a right hand. Like a selfie camera that stores the unmirrored photo. |
| The user shows a **left hand** | Mirror X first: a mirrored left hand *is* a right hand | Video mirrored; glove unmirrored (it already matches) | **What the preview showed** |

- The rig is a right hand, and a right hand's mirror image is a left hand. So no right-hand pose can
  show "my right hand as in a mirror". The table above is the only consistent rule. Say it in one line
  of UI text.
- **Never mirror the frames given to the model.** Mirror the preview with CSS only.
- **Do not trust the label blindly.** The legacy docs say handedness assumes a mirrored image and must
  be swapped otherwise. In the spike, Tasks 1.1.1 labelled six *unmirrored* renders of our right hand
  "Right" (0.73–0.99). *Checked since:* that legacy note is stale. MediaPipe 0.10.5 shipped "Swap left
  and right hand labels" ([release notes](https://github.com/google-ai-edge/mediapipe/releases/tag/v0.10.5), closing [#4724](https://github.com/google-ai-edge/mediapipe/issues/4724), 2023-09), so on unmirrored
  frames Tasks labels the subject's own hand; a 2026-10 report on real photos and an Android front
  camera confirms it and asks Google to document it ([#6376](https://github.com/google-ai-edge/mediapipe/issues/6376), open). Still worth a real-webcam
  check (open question 8). Order of
  authority: the user's switch (Auto / Right / Left) > the label, with hysteresis (switch after 10
  frames above 0.8) > a geometric check (fingers curl toward the palm side; the thumb sits palmar).
- **Spike:** mirrored input with `handedness: 'left'` gives exactly the right-hand result (0.00°).

### 4.7 Scale independence

Only directions reach the joints, so lengths, the user's hand size, and the distance to the camera drop
out. Horn's scale s (metres per u) is kept only to express thresholds as fractions of palm size
(contacts, stillness). **Spike:** 0.6× the size at another offset changes no angle (3.7e-10°).
A side effect worth keeping: the saved pose holds no hand geometry (§7).

### 4.8 Exact round trip (spike, no noise)

Synthetic landmarks from the skeleton (bone heads, tip markers) of every authored pose, rotated by its
`root`, scaled to metres and moved, then retargeted. Errors are 3D landmark distances in u, after the
recovered facing.

| Result | Poses |
|---|---|
| ≤ 0.4 u (exact up to the lock split) | 19: Fist, Stop, Wave, Splayed, Vulcan, Point ×4, Thumbs up/down, Oncoming fist, Love you, Palm up, Rightwards, Pinky up… |
| 1.3–2.0 u | Peace, Pointer, Loser L, Finger gun, Hook nine. Each has a small authored spread on `ring_cmc` or `pinky_cmc` (2–3°, not solved) or a PIP twist (Hook nine's index, 10°, set to 0). |
| 3.2–3.3 u | Horns, Point up, Corna down (authored `thumb_mcp` twist 30, unobservable); Three-finger salute (`pinky_cmc` spread 6, and a pinky MCP at flex 91 with spread 18 / twist 20) |
| 7.1 u | Pinched (`ring_cmc` and `pinky_cmc` spread and twist used to cup the bud) |
| 21 u, facing 35° | Pinch & drag (`index_cmc` 18: a rig trick for the short thumb; no landmark equivalent) |

Facing error is 0–1.1° everywhere except Three-finger salute (4.2°) and Pinch & drag. The joint
*values* can differ even when the landmarks match: the spread/twist split at the lock, and the twist
of straight digits. Report landmark error, not angle error.

### 4.9 Under noise (spike)

Each landmark gets isotropic Gaussian noise of σ (a fraction of palm size: wrist to middle MCP,
58.5 u). There are 20 trials for each of the 30 poses. "10 frames" is the mean of 10 independent frames
(σ/√10): it models averaging the jitter at snapshot time, not a model's bias. Values are degrees,
median / p90; tip error is in u.

| | σ 1 % (0.6 u) | σ 3 % | σ 3 %, 10 frames | σ 5 % | σ 5 %, 10 frames |
|---|---|---|---|---|---|
| Facing | 2.2 / 5.4 | 6.5 / 15.5 | 2.1 / 5.2 | 9.6 / 21.4 | 3.7 / 8.6 |
| Finger MCP flex | 2.6 / 6.5 | 7.7 / 17.5 | 2.5 / 6.1 | 10.0 / 26.5 | 4.2 / 9.8 |
| Finger MCP spread | 2.6 / 8.2 | 6.5 / 23.3 | 2.5 / 8.4 | 12.0 / 31.0 | 3.3 / 11.0 |
| Finger PIP flex | 3.8 / 9.1 | 10.4 / 27.8 | 3.7 / 8.8 | 15.8 / 45.4 | 5.0 / 14.9 |
| Finger DIP flex | 4.0 / 10.4 | 12.1 / 27.5 | 4.1 / 10.3 | 15.0 / 40.0 | 6.4 / 15.5 |
| Thumb CMC twist | 3.7 / 33.9 | 7.3 / 48.9 | 4.1 / 29.5 | 15.5 / 70.0 | 5.0 / 34.8 |
| Thumb IP flex | 4.5 / 10.9 | 12.8 / 25.9 | 4.4 / 11.4 | 16.0 / 40.8 | 7.3 / 17.4 |
| Fingertip error (u) | 1.6 / 3.4 | 4.8 / 8.8 | 1.5 / 3.1 | 7.9 / 14.4 | 2.6 / 5.0 |

**MediaPipe on renders of the rig (spike):**

| Input | Detected |
|---|---|
| The white glove with its ink outline (12 poses) | 0 of 12 (the model card puts gloves out of scope) |
| Skin tone (`#D9A27E`), no outline, default zoom | 1 of 12 |
| Same, at 40 % zoom | 6 of 12 (Call me, Fist, Splayed, Thumbs up, Vulcan, Wave) |

On the six it found:

| Measure | From world landmarks | From image landmarks |
|---|---|---|
| Facing error | 3–34° (median 26°). The four upright palm poses all read **24–31° of pitch toward the camera**. | 16–35° |
| \|Δflex\| per joint, median / p90 | 11° / 35° | 5.4° / 42° |

Our glove's proportions are out of the model's domain, so these numbers bound nothing for real hands.
They do show (a) a facing bias that calibration should remove (§5.3) and (b) why Phase 3 refines
against the 2D landmarks.

---

## 5. Filtering, confidence, calibration

### 5.1 Filtering

| Stage | Filter | Starting values (to tune) |
|---|---|---|
| World landmarks (63 values, metres) | [One Euro](https://gery.casiez.net/1euro/) (Casiez, Roussel, Vogel, CHI 2012) per coordinate, filtered before retargeting so the solver sees one consistent hand | `minCutoff` 1.0 Hz, `dCutoff` 1.0 Hz, `beta` from 0 upward. Casiez's procedure: set beta to 0, lower minCutoff until a still hand stops jittering, then raise beta until fast moves stop lagging. |
| Root facing | Hinted decode only (continuity); the landmarks are already filtered | — |
| Live glove | None extra; at most one `setPose` per camera frame (≤ 30 Hz) | — |
| Snapshot | Average the filtered **landmarks** over the last 0.4 s (12 frames at 30 fps), then retarget once | Removes jitter, which the noise table shows matters most (a 3× smaller error at σ 3 %) |

### 5.2 Confidence

| Signal | Source | Use |
|---|---|---|
| Hand presence | `minHandPresenceConfidence` (0.7 while capturing) | No capture without a hand |
| Handedness score | `handedness[0][0].score` | Hysteresis (§4.6) |
| Observability | `w` from the bend plane (§4.4) for the MCP and thumb CMC twist | Twist marked "guessed" when w < 0.5 |
| Jitter | Running standard deviation of each angle over 0.5 s | Auto-capture waits until every joint is under 2° (to tune). Persistent jitter marks the joint. |
| Occlusion | Palm normal against the camera: from the back, curled fingertips are hidden; edge-on, the far fingers are | Marks the DIPs and the far fingers |
| 2D/3D agreement | World landmarks reprojected (with scale and translation fitted) against the image landmarks | A large residual flags the landmark |

Marked joints become the editor's hot joints (`boneDisplay.setHot(names)`, polish pink) with a tooltip
("guessed from the camera, check it").

### 5.3 Calibration (optional, about 5 s, stored per device)

1. **Flat hand** (palm to the camera, fingers together, thumb alongside): one second. Gives the facing
   bias (expect a pitch bias, §4.9) and per-joint offsets toward the rig's "pressed together" flat
   pose (spread −8 / −2 / +5 / +12, flex 0), each capped at ±10°.
2. **Fist:** flex gains. A real fist has DIPs at 60–70°, but the glove's authored fists use 12–16:
   more would bury the short fingertips in the palm. That remap belongs in the style map (§9), not in
   calibration.
3. **Spread hand:** spread gains for each finger.

No calibration means zero offsets and unit gains. The capture still works, just less tidily.

---

## 6. Capture UX

| Step | Behaviour |
|---|---|
| Entry | A "Capture" panel section (`src/ui/CapturePanel.js`, one line in mountUI) with **Use my camera**. A first-time note says the camera stays on this device. |
| Live mirror | A small brand-framed preview (2 px ink border, 6 px radius), mirrored, **cropped to the hand's box** from the image landmarks, so the face is not on screen when streaming or sharing. The main glove follows the hand live, with layout held (`poseController.holdLayout()`, as the editor's sliders do) so the hand does not re-centre on every frame. A Right / Left / Auto chip. |
| Countdown | Three ways to capture, because the user's other hand may be on the mouse: (1) **hold still** for 0.6 s with every joint quiet, while a polish-pink ring fills; (2) **Space**; (3) the **3-2-1** button, where the helping hand counts out loud (`helper.say('3… 2… 1…')`) and cheers on capture. Reduced motion means no ring animation and a text countdown. |
| Snapshot | Freeze. The glove shows the averaged pose next to the still frame, which stays in memory only. **Retake** or **Keep**. |
| Edit | **Keep** loads the draft into the PoseEditor (`app.setPose(draft, { animate: false })`, the "edited" badge), the bone rings and the sliders, with the low-confidence joints hot. The hotspot defaults to the fingertip farthest from the palm along the hand's +Y. |
| "Looks like" | The nearest authored pose by joint-angle distance (weighted by confidence) is shown as a hint ("looks like Peace"), with its tags offered. This is fingerpose's idea, applied to our full joint set. |
| Save | Name, glyph and tags (the TAGS.md vocabulary) → **Save to Mine**. Each pose gets a thumbnail rendered at save time by `Thumbnailer.pose()` in the browser. "Mine" has its own grid and uses the pager being added for large sets. |
| Export / import | **Copy JSON** and **Download .json** in the pose-file format (`PoseEditor.toPoseObject()`, so it pastes into `src/poses/<id>.js` as is), plus an import (file or paste). A "Mine" set exports as one array. |
| Stop | **Stop camera** (also on panel close, tab hidden, or 60 s without a hand): all tracks stopped and the landmarker closed. |

Accessibility: every action has a button and a key; the countdown and "captured" are announced through
a polite live region; the preview has a text alternative ("camera preview, right hand found").

---

## 7. Privacy

| Rule | How |
|---|---|
| The camera stays local | Inference runs on the device (WASM / WebGL). No frame, landmark or pose is sent anywhere. |
| No third-party fetches | Model and WASM self-hosted (§2); no CDN defaults; versions pinned |
| Explicit and visible | The camera starts only on a click; a "Camera on" chip and a Stop button show while it runs; it stops on hide, close and idle |
| Nothing stored but angles | Saved poses hold `root` and `joints` in the rig's convention. Directions only, so no lengths and no hand geometry (§4.7). No frames, and raw landmarks only with an explicit debug switch. |
| Local storage only | "Mine" lives in browser storage (IndexedDB, falling back to localStorage) on this device. Leaving means exporting JSON. |
| Deployment | Secure context (HTTPS or localhost) and `Permissions-Policy: camera=(self)` |
| Face on screen | The preview is cropped to the hand (§6) |

---

## 8. Testing strategy

| Level | What | Where | Gate |
|---|---|---|---|
| 0. Synthetic round trip | The spike promoted to `scripts/track-selftest.mjs` (`npm run check:track`, plain node like `check:rig`): every authored pose plus random poses within limits → landmarks → retarget → landmarks. Invariance checks for rotation, scale, offset and mirroring. A noise sweep. | CI | Max landmark error ≤ 0.5 u on the 19 exact poses and ≤ 3.5 u on the other 9; Pinched and Pinch & drag are listed as known exceptions. Mirror difference < 1e-6°. Noise medians within 1° of the §4.9 table. |
| 1. Recorded fixtures | Landmark JSON (no video) of consented real hands, a few seconds per pose × several people, skin tones, lighting and both hands, labelled with the intended pose | `test/fixtures/landmarks/*.json`, node | Each fixture's nearest authored pose is the label; angles stay within the recorded tolerances |
| 2. Render smoke test | Skin-toned renders without the outline at 40 % zoom → MediaPipe in headless Chrome → retarget | Optional script | Only checks the integration (model loads, axes, labels); not accuracy (§4.9) |
| 3. Manual | Checklist: both hands, glasses, a dark room, a back light, the hand partly out of frame, two hands in view, a phone | Before release | — |
| Perf | Per-frame time (detect + retarget + `setPose`) in a dev overlay; target < 16 ms on a 2020 laptop | Dev | — |

---

## 9. What the rig cannot reproduce

| Limit | Effect on a capture | Mitigation |
|---|---|---|
| **Short thumb** (reach): it cannot touch curled fingers or far fingertips (sign-language doc: gaps of 22–29 u for M and N; README "Thumb reach") | Pinches (🤏), 👌, and A/S/E/M/N come out open. Contact in the input (tip-to-tip under 8 % of palm size) is not contact on the glove. | **Contact IK in the style map:** detect contacts in the input and solve the thumb (and the finger) toward touching within `JOINT_LIMITS`, reporting the leftover gap. Shared with the IK/natural-controls doc. |
| **No wrist, no forearm** | Wrist flexion and deviation fold into `root` facing; the forearm, the hand's position and any movement are dropped | Fine for static poses. Signing location and motion wait for emotes (P4). |
| **Glove proportions** (short, round fingers; 60 × 62 u palm) | Directions transfer but positions don't: fingertip contacts, crossings (fingers crossed) and the thumb across the fist land elsewhere | Style map: contacts (above); a collision push-out against the palm |
| **DIP style**: authored glove fists use DIP 12–16, a real fist 60–70 | A faithful capture buries the fingertips in the palm | Style map remap of DIP against PIP (a curve fitted to the authored poses) |
| **Joint limits**: MCP hyperextension −25, PIP/DIP spread ±8, thumb CMC twist ±70 | Double-jointed and very flexible hands are clamped | Show "at limit" on the slider |
| **Finger CMCs**: the rig has them, real index and middle metacarpals are rigid | Authoring tricks such as Pinch & drag's `index_cmc` 18 never come out of a capture | Hand-tune after capture |
| **Twist of a straight finger or thumb** | Not observable (§4.5); stays at the prior | Prior from the authored poses; editor marks it |
| **Palm folding** (thenar and hypothenar hollowing) | Only ring/pinky cupping exists | — |
| **One hand** | The second hand is ignored | P4: `numHands` 2, the second hand drives the helping hand |
| **Props and held objects** | Out of the model's scope (model card) | — |

---

## 10. Integration sketch (for Phase 1)

| File | Content | Shared-file touch |
|---|---|---|
| `src/track/retarget.js` | Appendix A: pure, three + skeleton, node-testable | — |
| `src/track/oneEuro.js` | The filter | — |
| `src/track/HandTracker.js` | Camera, lazy `import('@mediapipe/tasks-vision')`, VIDEO loop, handedness policy, events `{ landmarks, world, handedness, confidence }` | — |
| `src/ui/CapturePanel.js` (+ `capture.css`) | §6; uses `app.setPose`, `ui.editor`, `poseController.holdLayout()`, `helpingHand.say()` | One line in `mountUI.js` |
| `src/track/mineStore.js` | "Mine" pose set: IndexedDB, export/import | — |
| `scripts/vendor-mediapipe.mjs` | Copies the model and WASM into `public/vendor/mediapipe/` (or downloads the pinned model once) | `package.json`: one dependency and one script |
| `scripts/track-selftest.mjs` | §8 level 0 | `package.json`: `check:track` |
| `config.js` | `capture` setting, `?capture=1` | Append-only |

`app.setPose(object)` already accepts a pose object, so "Mine" poses need no change to `src/poses/index.js`.

---

## 11. Phased plan

| Phase | Scope | Exit criteria |
|---|---|---|
| **0 — done** | This doc; spike: solver, synthetic round trip, MediaPipe timing in headless Chrome | — |
| **1 — Prototype** (behind `?capture=1`) | Self-hosted MediaPipe on the main thread; retarget + One Euro; Capture panel: camera on/off, mirrored cropped preview, live glove, Space / countdown, snapshot → PoseEditor → Copy JSON; `check:track` | A capture lands in the editor on Chrome and Safari desktop at ≥ 30 fps; `check:track` green; no console errors; nothing loads until the button is pressed |
| **2 — Mine and quality** | "Mine" set (storage, thumbnails, pager, export/import); hold-still auto capture; confidence display; calibration; worker; handedness hysteresis; the thumb twist prior | Five testers capture 10 poses each; median edit time after capture under 30 s |
| **3 — Robustness** | Style map (DIP remap, contact IK with the IK doc, palm push-out); 2D reprojection refinement (fit the rig to the image landmarks, with world landmarks as the initial guess); recorded fixtures in CI; "looks like" hints; phone measurements; LiteRT.js / WebGPU trial | Fixture accuracy targets met; 👌 and 🤏 captures touch or report their gap |
| **4 — Beyond** | Two hands (the second hand drives the helping hand); motion capture to emote keys (record, then key reduction); WebXR headset capture (25 joints with orientation: map each joint's −Z to our +Y and +Y to our +Z); sign-language captures reviewed by Deaf consultants | Decided after Phase 3 |

---

## 12. Open questions

1. **Who is it for?** An authoring tool for the team (fast, rough) or a public feature (polish, notices,
   phones)? This sets how much of Phases 2–3 is needed.
2. **About 10 MB on first use** (2.7 MB WASM + 7.8 MB model, then cached), loaded only after the click:
   acceptable? Self-host (recommended) or use Google's CDN?
3. **"Mine" storage:** local only, or synced later? Share by link (a pose as URL-safe JSON is about
   600 bytes)?
4. **Phones:** which ones must work? No web numbers exist for Tasks on recent iPhones; measure in
   Phase 1.
5. **The mirroring rule (§4.6):** is "right hand = what the camera saw, left hand = what the preview
   showed" acceptable, or should a right-hand capture be offered as a silhouette-matching flip
   (yaw + 180)?
6. **The style map:** how far may it move a capture toward the glove's style (DIP, fans, contacts)? Is
   it a toggle?
7. **Thumb length:** captures will show the short thumb in every pinch. This reopens the designer
   decision in the research README.
8. **The handedness label convention** on real webcams (§4.6): does Tasks 1.1.1 report the camera-true
   hand? *Mostly answered:* yes since 0.10.5 ([#4724](https://github.com/google-ai-edge/mediapipe/issues/4724), [#6376](https://github.com/google-ai-edge/mediapipe/issues/6376)); confirm on our own
   webcams.
9. **Sign language:** captured signs must not ship as "the sign" without the Deaf review the
   sign-language doc requires.
10. **Legal:** we store no landmarks or images. If this goes public, confirm with counsel that joint
    angles alone are not biometric data (Quebec Law 25, GDPR).

---

## Appendix A — solver sketch (from the spike)

```js
// Inputs: P[21] (camera frame, any unit), handedness. Uses HandSkeleton, quaternionToAngles,
// quaternionToFacing, BONE_MAP, JOINT_LIMITS. Writes joints on a scratch skeleton as it goes.
if (handedness === 'left') for (const p of P) p.x = -p.x;
for (let it = 0; it < 30; it++) {                        // palm fit ⇄ cupping
  const M = rigLandmarks(skeleton);                      // bone heads + tip markers, hand frame
  ({ q: R, s, mc, pc } = horn([0, 5, 9, 13, 17].map((i) => M[i]), [0, 5, 9, 13, 17].map((i) => P[i]), [1, 1, 1, 0.5, 0.25]));
  H = P.map((p) => p.clone().sub(pc).applyQuaternion(R.clone().invert()).divideScalar(s).add(mc));
  for (const f of ['ring', 'pinky']) set(`${f}_cmc`, [solve(`${f}_cmc`, H[mcp(f)].clone().sub(base(f))).angles[0], 0, 0]);
}
for (const f of FINGERS) {
  const i = mcp(f);                                      // 5, 9, 13, 17
  set(`${f}_mcp`, solve(`${f}_mcp`, H[i + 1].clone().sub(H[i]), { bend: H[i + 3].clone().sub(H[i + 1]) }).angles);
  set(`${f}_pip`, zeroTwist(solve(`${f}_pip`, H[i + 2].clone().sub(H[i + 1]), { hint: [60, 0, 0] }).angles));
  set(`${f}_dip`, zeroTwist(solve(`${f}_dip`, H[i + 3].clone().sub(H[i + 2]), { hint: [20, 0, 0] }).angles));
}
set('thumb_cmc', solve('thumb_cmc', H[2].clone().sub(H[1]), { bend: H[4].clone().sub(H[2]), hint: [20, -20, -30], lock: false }).angles);
set('thumb_mcp', zeroTwist(solve('thumb_mcp', H[3].clone().sub(H[2]), { hint: [10, 0, 0] }).angles));
set('thumb_ip', zeroTwist(solve('thumb_ip', H[4].clone().sub(H[3]), { hint: [10, 0, 0] }).angles));
root = quaternionToFacing(R, [0, 0, 0], previousRoot);

function solve(bone, dir, { bend, hint = [45, 0, 0], lock = true } = {}) {
  const B = worldRotation(BONE_MAP.get(bone).parent).multiply(skeleton.bindLocal.get(bone));
  const inv = B.clone().invert();
  const q = new THREE.Quaternion().setFromUnitVectors(Y, dir.normalize().applyQuaternion(inv)); // swing
  let w = 0;
  if (bend) {
    const u = bend.normalize().applyQuaternion(inv).applyQuaternion(q.clone().invert());
    const a = Math.atan2(-u.x, -u.z), b = Math.atan2(u.x, u.z);          // palmar / dorsal plane
    w = smoothstep(0.17, 0.42, Math.hypot(u.x, u.z));                    // 10–25° of bend
    q.multiply(new THREE.Quaternion().setFromAxisAngle(Y, w * (Math.abs(a) <= Math.abs(b) ? a : b)));
  }
  const out = quaternionToAngles(q, [0, 0, 0], hint);
  if (lock) {                                                            // flex ≈ 90: split the slack
    const c = (-(out[1] + out[2]) / 2) * (1 - smoothstep(0.15, 0.45, Math.abs(Math.cos(out[0] * D2R))));
    out[1] += c; out[2] += c;
  }
  return { angles: out, confidence: w };                                 // set() clamps to JOINT_LIMITS
}
```

`horn()` is the closed-form weighted absolute orientation of Horn (1987): the eigenvector of the
largest eigenvalue of the 4×4 matrix built from the weighted cross-covariance, found with Jacobi
sweeps. The scale is `√(Σw|p−p̄|² / Σw|m−m̄|²)`.

---

## Sources

- MediaPipe Hand Landmarker: [overview](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker), [web guide](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js), [model card (Lite/Full, fairness, Oct 2021)](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf), [model file](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task), [npm `@mediapipe/tasks-vision`](https://www.npmjs.com/package/@mediapipe/tasks-vision) (versions, dates, sizes read from the registry, 2026-10-24)
- Legacy MediaPipe Hands (deprecation, handedness note, palm detector AP): [docs/solutions/hands.md](https://github.com/google-ai-edge/mediapipe/blob/master/docs/solutions/hands.md)
- Handedness labels in Tasks: [v0.10.5 release notes](https://github.com/google-ai-edge/mediapipe/releases/tag/v0.10.5) ("Swap left and right hand labels"), [issue #4724](https://github.com/google-ai-edge/mediapipe/issues/4724) (filed against the Gesture Recognizer, which runs the same hand landmarker; the fix confirmed 2023-09-21), [issue #6376](https://github.com/google-ai-edge/mediapipe/issues/6376) (the convention on unmirrored input, 2026-10, open)
- MediaPipe Gesture Recognizer: [overview](https://developers.google.com/edge/mediapipe/solutions/vision/gesture_recognizer)
- TF.js: [hand-pose-detection](https://github.com/tensorflow/tfjs-models/tree/master/hand-pose-detection), [3D Hand Pose blog post (FPS table, accuracy)](https://blog.tensorflow.org/2021/11/3D-handpose.html)
- ml5: [npm `ml5`](https://www.npmjs.com/package/ml5) (1.4.0 source read for the handPose options; LICENSE.md links [ml5js.org/license](https://ml5js.org/license))
- WebXR: [WebXR Hand Input Module Level 1](https://www.w3.org/TR/webxr-hand-input-1/), [WebKit: natural input on Vision Pro](https://webkit.org/blog/15162/introducing-natural-input-for-webxr-in-apple-vision-pro/), [UploadVR: visionOS 2 WebXR](https://www.uploadvr.com/visionos-2-apple-vision-pro-webxr/), [Android XR: develop for the web](https://developer.android.com/develop/xr/web)
- Ultraleap: [Leap Motion Controller 2 launch](https://www.auganix.org/xr-news-ultraleap-launches-2nd-gen-of-its-hand-tracking-camera-with-the-leap-motion-controller-2), [2024 restructuring](https://www.uploadvr.com/ultraleap-selling-leap-motion-amid-layoffs/), [acquisition listing](https://www.cbinsights.com/company/ultrahaptics), [LeapJS](https://github.com/leapmotion/leapjs)
- Classifiers and retargeting prior art: [fingerpose](https://github.com/andypotato/fingerpose), [Kalidokit](https://github.com/yeemachine/kalidokit)
- Newer options: [LiteRT.js announcement](https://developers.googleblog.com/en/litertjs-googles-high-performance-web-ai-inference/), [LiteRT.js get started](https://developers.google.com/edge/litert/web/get_started), [RTMPose](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose), [onnxruntime-web](https://www.npmjs.com/package/onnxruntime-web), [HaMeR (CVPR 2024)](https://openaccess.thecvf.com/content/CVPR2024/html/Pavlakos_Reconstructing_Hands_in_3D_with_Transformers_CVPR_2024_paper.html), [WiLoR (CVPR 2025)](https://openaccess.thecvf.com/content/CVPR2025/papers/Potamias_WiLoR_End-to-end_3D_Hand_Localization_and_Reconstruction_in-the-wild_CVPR_2025_paper.pdf), [MANO licence](https://mano.is.tue.mpg.de/license.html), [Ultralytics hand keypoints](https://docs.ultralytics.com/datasets/pose/hand-keypoints)
- Math and filtering: [Horn 1987, absolute orientation with unit quaternions](https://doi.org/10.1364/JOSAA.4.000629), [1€ filter](https://gery.casiez.net/1euro/)
- In-repo: `docs/research/collections/sign-language.md` (thumb reach), `docs/research/README.md` ("Thumb reach", "A mirrored left hand")
