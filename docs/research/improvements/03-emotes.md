# 03 · Emotes: a short movement that says something, then returns

Status: research and design. Nothing is implemented yet. I wrote this against the contracts in `docs/ARCHITECTURE.md`
(PoseController, HandRig, ToonOutlineRenderer), not against the current stubs. Inputs: `src/rig/spec.js`,
`src/rig/skeleton.js`, `src/poses/*.js`, `src/config.js`, the identity canvas (`Main`, `Poses`, `Wardrobe`, `Agents`),
and sibling docs [01 colour](01-color-options.md) and [02 thickness](02-outline-thickness.md). The Bye bye and Snap
variation docs build on the model defined here.

## Summary and recommendation

- **An emote is an additive clip.** It runs on top of the live base pose, starts at zero, and is forced back to
  zero at its end, so the return to the base is exact by construction. Poses are verbs (Point, Tap, Wave); emotes
  are interjections ("hi!", "yes", "nope", "done!", "ouch").
- **Channels:** joint deltas `[flex, spread, twist]`, a new virtual **`wrist`** joint (hand frame), and a **`root`**
  (stage frame: rotation about a pivot, plus an offset in u). There is no scale channel and no squash. Absolute
  values exist only as **`set`** blocks with a weight envelope, which handle handshape changes (wave from a fist, snap).
- **Engine:** an `EmoteController` sits between the PoseController (which produces the base) and the rig (written
  once per frame). It has three layers (ambient < reaction < alert), per-trigger policies (interrupt, queue,
  drop, restart), **inertialized** interruptions in place of cross-fades, and two cursor modes: `pin` keeps the
  hotspot under the pointer, `float` lets the hand move around it.
- **Ink overlays** (motion arcs, rings, bursts, trails) are **analytic capsule/ring distance fields unioned into the outline
  composite**. They get the same AA and round caps/joins as the hand outline, and their widths come from doc 02's `resolveStroke()`.
- **Blocking finding:** angle deltas must be added to the base's **angle triples**. Decoding quaternions does not work:
  `quaternionToAngles()` (ZXY) folds flex above 90° (`[100,0,0]` decodes as `[80,180,180]`), and the fist uses 90–100°.
  The PoseController being built now must sample joints in angle space (Phase 0 ask).
- **Ship order:** Phase 0 asks to the in-flight modules. Phase 1 is the engine plus 5 motion-only emotes and headless
  frame strips. Phase 2 adds ink overlays, `set` keys and product triggers. Phase 3 adds the timeline editor. Phase 4 adds exports.

---

## 1. Vocabulary

| Term | Meaning |
|---|---|
| **Base pose** | What the PoseController shows: a pose, or a transition between two poses. Emotes never change it. |
| **Emote (clip)** | JSON/JS data: keys, overlays, events and metadata. One file per emote in `src/emotes/<id>.js`, the same pattern as poses. |
| **Instance** | A clip that is playing, with its own clock, weight, layer and cursor mode. |
| **Channel** | One animated value: a joint triple, `wrist`, `root.rotate` or `root.offset`. |
| **Key** | A time, an easing for the segment *leaving* it, and the values of the channels it names. |
| **Delta** (relative) | A value added to the base. This is the default for every channel block (`joints`, `wrist`, `root`). |
| **Set** (absolute) | A target handshape or facing, blended in by a weight `w`. This is the only absolute form. |
| **Envelope** | The weight of an instance or a set over time. It is implicitly 0 at both clip ends. |
| **Layer** | `ambient` (loops, idle) < `reaction` (one-shots) < `alert` (errors). A higher layer suppresses lower ones on the channels it uses. |
| **Pivot** | The point `root.rotate` turns about: `wrist`, `palm`, `hotspot`, any marker, or a hand-frame `[x,y,z]`. |
| **Marks** | Named times in the clip (`strike`, `contact`, `peak`) used to schedule and skip. |
| **Sustain** | A mark where the clip waits while its trigger is held (pointer down). |
| **Poster** | The most readable frame. It is used for thumbnails, reduced motion and static exports. The brand's **Tap** icon is the poster frame of the `tap` emote. |
| **Overlay** | Ink drawn in the stroke system (arcs, ring, burst, trail, line), spawned at a time and anchored to a marker or the stage. |
| **Event** | A timed signal to the app (`click`, `contact`, `press`/`release`, `peak`). |
| **Residual** | What is left of an interrupted instance. It decays to zero by inertialization. |

## 2. Changes to the shared baseline

The three emote docs share a working baseline. This doc changes it as follows, and only as follows.

| Baseline says | This doc sets | Why |
|---|---|---|
| Channels: facing + joints + a root transform (offset, rotation about a pivot) | **`root.rotate` replaces the facing delta.** A facing delta is a `root.rotate` with pivot `wrist`. Absolute facing lives only in `set.facing` | Facing delta and root rotation are the same three degrees of freedom. Keeping both makes authoring ambiguous and counts the rotation twice. |
| — | **New `wrist` virtual joint**, hand frame, same `[flex, spread, twist]` convention as the fingers, at the hand-frame origin | Anatomical motions (wave, nod, knock, wag) keep their meaning on any facing and stay coherent with finger deltas. It maps to a future forearm bone for glTF. |
| Keys hold deltas *or* absolute values (say which) | Block names say which: `joints` / `wrist` / `root` are **always deltas**. `set` is **always absolute**, with a weight `w` | No global mode flag to get wrong, and deltas and sets can mix in one key. |
| Returns exactly to the base | Relative channels get **implicit zero keys at t = 0 and t = duration**. Set weights are implicitly 0 at both ends. The engine snaps to the exact base on the last frame | The return cannot be forgotten or drift. |
| Keyframes have an easing | The easing on key *k* governs the segment **k → k+1** (CSS keyframes and Lottie convention) | The clip can be exported to CSS/Lottie and is unambiguous in the editor. |
| Root offset in u | `root.offset` is in the **stage frame** by default. `offsetSpace: "hand"` (along the fingers) is available for pokes and knocks. z is accepted but invisible in orthographic view | Some offsets have a screen meaning (bob, flinch) and some have an anatomical meaning (poke along the finger). |
| Loop flag | `loop: true` (whole clip, ambient) **or** a region `{ from, to, count \| until: "stop", exit }` with an intro and outro | A wave needs a raise, N swings and a settle, not a raw repeat. |
| ≈ 0.4–2.5 s | One-shots 0.3–2.5 s. Ambient loop cycles 0.7–4 s (exempt) | The Agents canvas loops run 0.7–3 s. |
| Overlays in the brand stroke | Overlay width is a **ratio of the resolved hand stroke** (`full` 1.0, `half` 0.5, or a number), via doc 02's `resolveStroke()`. Colour uses doc 01's semantic tokens (`scene.ink`, `accent.action`) | The canvas uses 6 u arcs and 3 u rings/ticks, and the thickness and colour options must apply to overlays too. |
| Hotspot events (click) | Adds `contact`, `press`/`release` (with a `required` flag), `peak`, and `marks` | Knock, snap, cursor press-and-hold, and sound sync need them. |
| — | **No scale channel.** No squash, stretch or smear | The brand form rules (16 u bars, half-round tips) would break. A stroke tied to zoom would hide the problem but not fix it. |

---

## 3. Data model

### 3.1 Channels

| Channel | Frame | Convention | Pivot | Author with it when the motion means… |
|---|---|---|---|---|
| `joints.<name>` (19) | bone local | `[flex, spread, twist]` deltas, degrees, then clamped to `JOINT_LIMITS` (soft knee) | the joint | finger strikes, curls, splay, follow-through |
| `wrist` (virtual) | hand frame | `[flex, spread, twist]`. Flex + toward the palm, spread + toward the thumb (radial), twist + about hand +Y. Advisory limits `[[-70,80],[-35,25],[-80,80]]` | hand origin (wrist centre) | something anatomical: wave, nod, knock, wag, flap. It reads the same on back, palm or 3/4 facings |
| `root.rotate` | stage (front-camera X/Y/Z) | `[pitch, yaw, roll]` deltas. Roll + = counter-clockwise on screen (checked) | `pivot` (default `wrist`) | something screen-directional: tilt, sway, the bob of the Agents walker |
| `root.offset` | stage (or hand with `offsetSpace`) | `[x, y]` u (z ignored in orthographic view) | — | bob, hop, flinch away, drift, scan, a poke along the finger |
| `set.joints` / `set.pose` | bone local | absolute angles or a pose id (handshape only) | — | the emote needs a handshape the base lacks (snap set, open hand for a wave, thumb up) |
| `set.facing` | stage | absolute `[pitch, yaw, roll]`, slerped by `w` | wrist | turning palm-out for ta-da or beckon |

**Rule of thumb.** If the meaning is anatomical, use `wrist` or `joints`. If the meaning is "move on screen", use `root`. This
matters because finger deltas are in the hand frame. On a palm-facing hand a stage roll and a finger spread point opposite ways
on screen, so follow-through authored against a stage roll breaks when the facing flips. A wave on `wrist.spread` stays coherent:
spread + is toward the thumb for both the wrist and the fingers.

### 3.2 Relative vs absolute, and where to add the deltas

| | Relative (`joints`, `wrist`, `root`) | Absolute (`set`) |
|---|---|---|
| Portable across the 8 base poses | Yes, which is the point | No. It overwrites what it names |
| Return to base | Automatic (implicit zeros) | Through the weight envelope (`w` → 0) |
| Base changes mid-emote | Follows the new base | Holds its target while `w` > 0, then lands on the new base |
| Cursor mode | Composes | Composes |
| Used for | Motion: swing, strike, flinch, splay | Handshape: snap set, thumb up, open hand for a wave from a fist |
| Failure mode | Meaningless on some bases (a tap on a fist). Mitigated by `base.worksOn` and "try on all poses" | Pops if `in`/`out` is too short (< 0.1 s) |

**Add deltas in angle space, from the base's angle triples.** `a = clampSoft(lerp(base, set, w) + Σ deltas)`, then
`anglesToQuaternion(a)` once. Do not decode slerped quaternions back to angles. I checked this with the project's
`skeleton.js` (script in the scratchpad, numbers below):

| Input `[flex, spread, twist]` | `quaternionToAngles(anglesToQuaternion(x))` | Problem |
|---|---|---|
| `[90, 5, 3]` | `[90, 2, 0]` | Gimbal lock at flex 90: spread and twist merge |
| `[100, 0, 0]` (fist PIP) | `[80, 180, 180]` | Flex above 90 folds back |
| `[115, -6, 5]` | `[65, 174, -175]` | Same |
| `[90, -2, 0]` with a spread +6 quaternion post-multiplied | `[84, 88, 90]` (angle add gives `[90, 4, 0]`) | A quaternion delta on a bent joint is a different motion |

So the PoseController must **interpolate joints as angle triples** (an eased lerp; at these ranges it looks the same as slerp)
and expose them. Facing stays a quaternion. The pose editor should treat its authored angles as the source of truth for the same reason.

### 3.3 Clip fields

| Field | Type | Default | Notes |
|---|---|---|---|
| `id`, `label`, `glyph`, `intent` | string | required | As in poses. `intent` is one line: what it says |
| `duration` | s | required | Authored length. A loop region extends it by `(count − 1) · (to − from)` |
| `layer` | `ambient` \| `reaction` \| `alert` | `reaction` | Priority (§5.3) |
| `base` | `{ designedOn, worksOn: [ids] \| "any" }` | required | The base poses it was authored on and tested on |
| `enter` | `{ pose? , joints?, facing?, only?, in, out }` | — | Shorthand for a set with weight 1 between `in` and `duration − out` |
| `cursor` | `pin` \| `float` | `float` | Cursor-mode behaviour (§5.6) |
| `pivot` | `wrist` \| `palm` \| `hotspot` \| marker \| `[x,y,z]` | `wrist` | For `root.rotate`. `palm` = `[-1, 30, 0]`, close to the mark's own tilt pivot |
| `offsetSpace` | `stage` \| `hand` | `stage` | Frame of `root.offset` |
| `ease` | easing | `ease-in-out` | Easing of the implicit start key |
| `keys[]` | see 3.4 | required | Sparse: a channel interpolates between the keys that name it |
| `stagger` | `{ group, step, order }` | — | Overlap: time-shift the named group's tracks (e.g. fingers 0.02 s, index → pinky; or `chain` mcp → pip → dip) |
| `loop` | `true` \| `{ from, to, count \| until, exit }` | — | `exit`: `finish-cycle` \| `nearest-zero` \| `blend` |
| `marks` | `{ name: t }` | — | `strike`, `contact`, `peak`… for `skipTo` and scheduling |
| `sustain` | mark name \| t | — | Pause point while the trigger is held |
| `overlays[]`, `events[]` | §6, §7 | `[]` | Overlays and events inside a loop region repeat every cycle |
| `poster` | s | required | Thumbnail, reduced motion, static export |
| `reduced` | `{ mode: poster \| skip \| same, hold }` | `poster`, 0.4 s | §5.7 |
| `retrigger` | `{ policy, skipTo }` | `restart` | The same emote fired while it is playing |
| `cooldown` | s | 0 | Throttle for product events |
| `onPoseChange` | `continue` \| `fade` \| `defer` | `continue` | §5.5 |

### 3.4 Key fields

| Field | Type | Notes |
|---|---|---|
| `t` | s | Key time, 3 decimals |
| `ease` | name \| `[x1,y1,x2,y2]` \| `{ spring: { bounce } }` | Segment leaving this key (§4.2) |
| `hold` | s | Sugar for a duplicate key at `t + hold`. The value is held in between, and the key's `ease` applies to the segment after the hold |
| `joints` | `{ <joint> \| <group>: [Δflex, Δspread, Δtwist] }` | Groups: `fingers.mcp`, `fingers.*`, `index.*`, `thumb.*` |
| `wrist` | `[Δflex, Δspread, Δtwist]` | Hand frame |
| `root` | `{ rotate: [Δp, Δy, Δr], offset: [x, y] }` | Stage frame |
| `set` | `{ pose?, joints?, facing?, w }` | Absolute. `w` is eased like any value and may overshoot past 1 (extrapolates) |

### 3.5 Example: `tap` (complete)

```json
{
  "id": "tap",
  "label": "Tap",
  "glyph": "👆",
  "intent": "Click. The fingertip strikes once; two rings mark the contact.",
  "duration": 0.42,
  "layer": "reaction",
  "base": { "designedOn": "pointer", "worksOn": ["pointer", "peace", "horns"] },
  "cursor": "pin",
  "poster": 0.32,
  "marks": { "strike": 0.07, "contact": 0.13 },
  "sustain": "contact",
  "retrigger": { "policy": "restart", "skipTo": "strike" },
  "keys": [
    { "t": 0.07, "ease": "ease-in",
      "joints": { "index_mcp": [-10, 0, 0] },
      "root": { "offset": [0, 2] } },
    { "t": 0.13, "hold": 0.04, "ease": "overshoot",
      "joints": { "index_mcp": [38, 0, 0], "index_pip": [14, 0, 0] },
      "root": { "offset": [0, -3] } }
  ],
  "overlays": [
    { "type": "ring", "t": 0.13, "life": 0.29, "anchor": { "at": "hotspot", "follow": false },
      "radius": [8, 22], "grow": 0.19, "width": "half", "color": "action", "out": "fade" },
    { "type": "ring", "t": 0.17, "life": 0.25, "anchor": { "at": "hotspot", "follow": false },
      "radius": [6, 14], "grow": 0.15, "width": "half", "color": "action", "out": "fade" }
  ],
  "events": [ { "t": 0.13, "type": "click" } ],
  "reduced": { "mode": "poster", "hold": 0.4 }
}
```

How to read it: an anticipation lift (index hyperextends 10°, hand up 2 u), then a strike that accelerates into contact, a 40 ms
hold, and an overshoot return that passes zero at about 0.32 s and settles by 0.42 s. At 0.32 s the rings are at r 22 and 14 and the
finger is straight again, which is exactly the brand Tap icon (`Poses`: rings r 22/14, 3 u, cobalt). In cursor `pin` mode, the
`root.offset` keys are ignored, because the engine solves the translation that keeps the tip on the pointer.

### 3.6 Example: `wave` (loop region, `enter`, stagger, arcs)

```json
{
  "id": "wave",
  "label": "Wave",
  "glyph": "👋",
  "intent": "Hello / bye bye: the open hand swings from the wrist, arcs at the extremes.",
  "duration": 1.1,
  "layer": "reaction",
  "base": { "designedOn": "rest", "worksOn": "any" },
  "enter": { "pose": "rest", "in": 0.12, "out": 0.3 },
  "cursor": "float",
  "poster": 0.30,
  "loop": { "from": 0.30, "to": 0.70, "count": 2, "exit": "finish-cycle" },
  "stagger": { "group": "fingers", "step": 0.02, "order": "index-to-pinky" },
  "keys": [
    { "t": 0.12, "ease": "ease-in-out", "wrist": [0, -5, 0] },
    { "t": 0.30, "ease": "ease-in-out", "wrist": [0, 14, 0], "joints": { "fingers.mcp": [0, 4, 0] } },
    { "t": 0.50, "ease": "ease-in-out", "wrist": [0, -8, 0], "joints": { "fingers.mcp": [0, -3, 0] } },
    { "t": 0.70, "ease": "overshoot",   "wrist": [0, 14, 0], "joints": { "fingers.mcp": [0, 4, 0] } }
  ],
  "overlays": [
    { "type": "arcs", "t": 0.26, "life": 0.42, "anchor": { "at": "wrist", "follow": true },
      "side": "leading", "count": 2, "gap": 16, "clearance": 14,
      "width": "full", "color": "ink", "in": "draw", "out": "erase" }
  ],
  "events": [ { "t": 0.30, "type": "peak" } ]
}
```

`enter` puts on the rest handshape (fingers fanned, the mark's open hand) without turning the hand. On the back-facing bind,
`wrist.spread +14` tilts the hand 14° counter-clockwise, the same tilt as the mark (`rotate(-14 60 100)` in SVG y-down). The
fingers carry on 4° past each extreme in the swing direction (spread +4 at the +14 extreme), staggered 20 ms from index to pinky. That is the follow-through. The length is 1.1 s + 0.4 s for the second cycle.
The full set of variations is in the Bye bye doc.

---

## 4. Timing and easing

### 4.1 The principles of animation, applied to an outlined glove

Source: the Thomas & Johnston principles ([Wikipedia summary](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation)).

| Principle | On this glove | Data / engine support |
|---|---|---|
| Squash & stretch | **Not allowed** (form rules, one clean outline). Use the **fan** instead: spread fingers at the peak to stretch, curl or close to squash. Hyperextension (−flex) at release reads as elasticity | spread/flex deltas, soft clamp |
| Anticipation | A small move the opposite way (15–30% of the action amplitude) for 60–120 ms. **Skip it for user-driven clicks** (latency, §5.6) | `marks.strike`, `skipTo` |
| Staging | Move in the **screen plane**. Orthographic view hides z completely and foreshortening is weak: a 35° MCP flex shortens the index only about 18% (cos 35°). In my capsule-rig check the tap barely reads without help | Pair flexes with a stage offset or an overlay. Pitch/yaw needs ≥ 30° to read |
| Straight-ahead vs pose-to-pose | Pose-to-pose (keys are partial poses) | `keys[]` |
| Follow-through & overlap | Fingers trail the wrist by 15–40 ms and overshoot by 2–5° at the extremes. Proximal → distal chain for curls | `stagger`, `overshoot` |
| Slow in / slow out | Named easings | §4.2 |
| Arcs | Rotate about pivots instead of translating in straight lines. Key two-axis offsets slightly out of phase to get curved paths | `pivot`, per-axis keys |
| Secondary action | Thumb flick, ink overlays | `joints.thumb_*`, overlays |
| Timing | §4.3 | — |
| Exaggeration | Joint limits are advisory: a soft clamp allows about 10° of cartoon overshoot. Root/wrist up to ±25° | `clampSoft` |
| Smears and motion blur | **Use motion arcs instead** (ink, not blur) | `arcs`, `trail` |
| Holds | Never a dead freeze inside an emote: use a **moving hold** (1–3% drift) | `ease: "moving-hold"` |

### 4.2 Easing vocabulary

| Name | Definition | Use |
|---|---|---|
| `linear` | identity | Loop phases, trims, constant drift |
| `ease-in` / `ease-out` / `ease-in-out` | CSS keywords: `(0.42,0,1,1)`, `(0,0,0.58,1)`, `(0.42,0,0.58,1)` | Accelerate into a strike / decelerate into a rest / swings |
| `snap` | `cubic-bezier(0.2, 0, 0, 1)` | Releases: snap, flick, flinch |
| `anticipate` | `cubic-bezier(0.36, 0, 0.66, -0.56)` (easeInBack, [easings.net](https://easings.net)) | A dip backward built into one segment |
| `overshoot` | `cubic-bezier(0.34, 1.56, 0.64, 1)` (easeOutBack, the value JUCE cites from easings.net: [docs](https://docs.juce.com/master/structEasings.html)) | Passes the key by about 10% and settles. The default return |
| `spring` | Damped spring with `{ bounce }` 0–0.5, perceptual duration = the segment length (Apple's duration/bounce model, [WWDC23 "Animate with springs"](https://developer.apple.com/videos/play/wwdc2023/10158/)) | Settles with 1–2 wobbles (thumbs-pop, ouch recovery) |
| `hold` | Step (glTF `STEP`, [sampler schema](https://github.com/KhronosGroup/glTF/blob/27988cbe931308c7b57bdfae3e4ca9e1a34292e1/specification/2.0/schema/animation.sampler.schema.json)) | Snaps, "on twos" cadence |
| `moving-hold` | linear with a ±2% drift toward the next key | Readable holds that do not freeze |

Easing applies to the value of the segment (deltas, set weights, overlay radius and trim). Overshoot may push a joint past its limit.
The soft clamp then compresses it, rather than sticking it at the limit.

### 4.3 Beat timings (starting values to tune in the editor)

| Beat | Duration | Notes |
|---|---|---|
| Anticipation | 60–120 ms | Opposite direction, 15–30% amplitude |
| Strike / action | 80–200 ms | The fastest segment. Use `ease-in` into contact |
| Contact hold | 40–100 ms | Rings spawn and the `click`/`contact` event fires here |
| Overshoot / settle | 120–300 ms | 8–15% overshoot or spring bounce 0.2–0.35 |
| Read hold | 150–600 ms | Moving hold |
| Return | 150–300 ms | Lands on the exact base |
| Swing half-cycle (wave, wag) | 180–220 ms | 2–3 cycles. Faster reads as frantic |
| Ambient cycle | 0.7–4 s | From the Agents canvas: bob 0.7 s, ring 1.4 s, drift 2.4 s, scan 3 s |

---

## 5. Playback engine

### 5.1 Architecture

```
PoseController.sample(dt) ──► BaseState { angles[19], facingQ, layout, hotspot }   (writes nothing)
                                    │
EmoteController.evaluate(base, dt) ─► EmoteState { delta[], set[]/w, wrist, rootQ, offset, pivot,
                                    │               residual[], overlays[], events[], cursor }
                                    ▼
compose(rig, base, fx, cursor) ──► one write to rig.skeleton + rig.object, one rig.update()
                                    ▼
outline.setOverlays(prims); outline.render()
```

`evaluate(clip, base, t)` is a **pure function**. The controller adds clocks, layers and policies on top of it. Tests and
exports call the pure function directly.

### 5.2 Per-frame composition

```js
function compose(rig, base, fx, cursor) {
  for (const j of JOINTS) {
    const a = lerpAngles(base.angles[j], fx.set[j] ?? base.angles[j], fx.setW[j]); // absolute layer
    addInPlace(a, fx.delta[j]); addInPlace(a, fx.residual[j]);                     // additive + interrupted residual
    rig.skeleton.setJointAngles(j, clampSoft(a, LIMITS[j]));
  }
  const facing = fx.setFacingW ? slerp(base.facingQ, fx.setFacingQ, fx.setFacingW) : base.facingQ;
  const hand = facing.clone().multiply(fx.wristQ);                    // wrist: hand frame, post-multiplied
  const q = fx.rootQ.clone().multiply(hand);                          // root: stage frame, pre-multiplied
  const P = base.layout.clone().add(fx.pivotHand.clone().applyQuaternion(hand)); // pivot, on the base
  const p = P.clone().add(base.layout.clone().sub(P).applyQuaternion(fx.rootQ)).add(fx.offset);
  rig.object.quaternion.copy(q); rig.object.position.copy(p);
  if (cursor.on && fx.cursor === 'pin') {                             // keep the live hotspot on the pointer
    rig.skeleton.update(); rig.object.updateMatrixWorld();
    rig.object.position.add(cursor.world.clone().sub(rig.getMarkerWorld(base.hotspot)));
  }
  rig.update({ skin: fx.jointsMoved || base.jointsMoved });          // rigid-only frames skip CPU skinning
}
```

Layout (centring, cursor pin) is computed **from the base pose only**. Centring on the displayed pose would cancel the emote
and jitter. If a clip has an `enter` handshape and `recenter: true`, the centre offset is computed **once** at the start
from the set pose and then blended in.

### 5.3 Layers, priority, policies

| Situation | Default | Notes |
|---|---|---|
| Layers | Up to one instance each in `ambient`, `reaction`, `alert` | Predictable. Several reactions at once are not supported in v1 |
| A higher layer starts | It suppresses lower layers **on the channels it uses** (weight → 0 over 0.12 s) | Ambient resumes 0.3 s after the higher layer ends. An interrupted reaction does not resume (it is stale) |
| Same layer, different emote | UI and API: `interrupt`. Product events: `queue` | Per call: `policy: interrupt \| queue \| drop \| restart` |
| Same emote while it plays | `retrigger` (tap: restart from `strike`, which gives a natural double-tap) | — |
| Queue | Max 2 pending. Duplicates coalesce. Items expire after 1.5 s | Stale product events are dropped, not replayed late |
| Cooldown | Per clip (e.g. `thumbs-pop` 3 s) | Rate-limits noisy events |
| `stop()` | Loops: `exit` (default `finish-cycle`), then the outro. One-shots: inertialize to the base over 0.2 s | `handle.stop({ mode })` |

### 5.4 Interruption and return: inertialization, not cross-fade

Cross-fading needs both clips to be evaluated, and blends two motions into mush. When an instance is interrupted,
record its current contribution `x0` per channel (about 25 triples) and its velocity `v0`, start the new instance from zero, and decay the
residual to zero over `T` = 0.15–0.25 s with Bollo's quintic (zero value, velocity and acceleration at `T`) ([GDC 2018,
"Inertialization"](https://gdcvault.com/play/1025165/Inertialization-High-Performance-Animation-Transitions)). Holden's
[dead blending](https://theorangeduck.com/page/dead-blending) is a simpler variant: extrapolate the old motion and fade it out.
Either one is about 30 lines of code. Spawned overlays finish their life (ink is fire-and-forget). Pending events are dropped,
except `required` ones (a `release` after a `press`), which fire immediately.

### 5.5 The base pose changes during an emote

| `onPoseChange` | Behaviour | Use |
|---|---|---|
| `continue` (default) | Deltas ride the new base while the PoseController transitions underneath. `set` keeps its target until `w` → 0, then lands on the new base | Short emotes (< 1 s) |
| `fade` | Inertialize out over 0.15 s. Automatic if the new base is not in `worksOn` | Shape-specific clips (tap on a fist) |
| `defer` | `setPose` is held until the emote ends (its promise resolves later) | Scripted sequences: "wave, then leave" |

### 5.6 Cursor mode

| `cursor` | What stays under the pointer | Use | Caveat |
|---|---|---|---|
| `pin` | The **live** hotspot. The engine solves the translation every frame, ignores `root.offset`, and makes rotations pivot about the hotspot | tap, knock, press: anything that acts *at* the point | The hand body moves around the tip. A tap reads as the hand leaning onto the finger |
| `float` | The **base** hotspot. The emote moves the hand freely and it comes back | wave, nod, ouch, ta-da | The visible tip leaves the true click point. **The polish hotspot dot stays at the pointer**, so the dot always shows the true point |

The layout follows the pointer every frame even during an emote. **User clicks:** `pointerdown` plays `tap` from `strike`
(no anticipation, contact in about 60 ms) to `sustain`. `pointerup` releases it. If the button comes up before contact, the clip plays
straight through. Anticipation is for **scripted** agent clicks: the app listens for the `click` event to time the button's
pressed state, or starts the clip `marks.contact` seconds early.

### 5.7 Reduced motion

`settings.motion: full | reduced | off`. It defaults from `prefers-reduced-motion` ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion))
and can be overridden in the panel. This follows WCAG 2.3.3 Animation from Interactions ([Understanding](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions),
script technique [SCR40](https://w3c.github.io/wcag/techniques/client-side-script/SCR40)). Ambient loops longer than 5 s also fall
under 2.2.2 Pause, Stop, Hide, so they need an off switch (`ambient: false`) in every mode.

| Kind | `reduced` |
|---|---|
| One-shot (wave, nod, ta-da…) | Cut to the **poster** frame, hold `reduced.hold` (0.4 s), cut back. Overlays are drawn **static and complete** (arcs fully drawn, rings at final radius), so the brand's motion lines show motion without moving |
| Contact (tap, knock, snap) | No hand motion. The rings are drawn static for 0.3 s. Events fire at their normal times |
| Ambient loops | Off (static base) |
| Product "attention" (knock loop) | Poster plus a static overlay. No repetition |
| `off` | No emotes. Events still fire |

### 5.8 API

```js
const ec = new EmoteController(poseController, { settings, library, clock });   // clock: 'raf' | 'manual'
const h = ec.play('tap', { policy: 'interrupt', speed: 1, intensity: 1, loops: 2, mirror: false });
h.finished;                 // Promise<'completed' | 'interrupted' | 'dropped'>
h.stop({ mode: 'finish-cycle' | 'blend' });  h.release();     // release = end of sustain
ec.on('event', ({ emote, type, t, marker, world, screen }) => {});
ec.update(dt) → boolean;     ec.isActive;   ec.seek(t);         // seek: manual clock (tests, exports)
evaluate(clip, base, t) → EmoteState;                            // pure

// app additions
app.emote(id | clip, opts) → handle;  app.emotes;  app.stopEmotes({ layer });
// events: 'emote' { phase: 'start' | 'event' | 'end', … };  whenSettled() also waits for non-ambient emotes
// URL: emote=<id>, motion=reduced, clock=manual, t=<s>, ambient=0
```

`intensity` scales the deltas (0.5 = a subtle variant for small hands). `mirror` negates stage roll and x offset for directional
clips (a poke toward a target on the left).

---

## 6. Ink overlays

### 6.1 Types

| Type | Brand source | Geometry | Width | Colour | Animation |
|---|---|---|---|---|---|
| `arcs` (motion arcs) | Mark wave lines: quadratic arcs, 6 u, round caps, 2 per side, about 16 u apart | 1–3 concentric arcs about the pivot. Radius = farthest fingertip + `clearance` (14 u). Span = swing range. `side`: leading \| trailing \| both. Explicit Bézier is also allowed | `full` (6 u) | `ink` | `draw` in (trim), `erase` out (trim from the tail) |
| `ring` | Poses "Tap": r 14 and 22, 3 u, cobalt. Agents `bb-ring`: r 9 → 27, fades over 1.4 s | Circle about the anchor | `half` (3 u) | `action` (cobalt) | `grow` radius, `fade` out (the brand ring fades) |
| `burst` | Wardrobe "Ouch" crosses (3.5 u) | N radial ticks, or `cross` marks, between inner and outer radius | `half` (≈ 0.6 for crosses) | `ink` | Ticks shoot out (trim), then erase |
| `trail` | New. Needed for ASL **J and Z** (the two fingerspelled letters that move, [Lifeprint](https://www.lifeprint.com/asl101/pages-layout/fingerspelling.htm)) and swipes | Polyline of a marker's last `length` seconds | `half`–`full` | `ink` | Tail erases as it ages |
| `line` | Walk/Crawl dotted ground line (3 u, dash 1/7) | Segment, optional dash | `half` | `ink` | `draw` / `cut` |

Ink stays solid. Opacity is used only for `ring` (`fade`), to match `bb-ring`. Overlays never pulse the hand's own stroke
(doc 02 says the same).

### 6.2 Rendering in the same stroke system

**Decision:** overlays are flattened on the CPU into **capsules** (segment + half-width) and **rings** (centre, radius,
half-width). They are passed as a small uniform array (budget: 48 capsules + 8 rings) and evaluated with exact 2D distance functions
([Quílez, sdSegment / sdRing / sdArc](https://iquilezles.org/articles/distfunctions2d/)) in the outline composite. They are
**unioned** with the hand outline as `d = min(d_outline − w/2, dᵢ − wᵢ/2)`, with the same coverage ramp as doc 02's R6, only
inside the overlays' screen bbox. A union of round-capped capsules of one width *is* an SVG stroke with
`stroke-linecap: round; stroke-linejoin: round`, so overlays get the brand's caps and joins for free. Where an arc or ring touches
the glove outline, the two merge into one ink shape, like adjacent fingers sharing one stroke.

| Option | Verdict | Why |
|---|---|---|
| **Analytic SDF in the composite** | **Recommended** | Exact, cheap for fewer than 60 primitives, per-primitive width and colour, in every canvas frame and export, union with the outline |
| Seed overlays into the JFA | No | Per-seed widths are wrong at junctions: a thin seed nearer than a thick one notches it. Doc 02 found the same for interior lines ([Golus on JFA outlines](https://bgolus.medium.com/the-quest-for-very-wide-outlines-ba82ed442cd9)) |
| SVG/DOM layer over the canvas | No (debug only) | Missing from canvas exports, cannot merge with or hide behind the glove, one frame of lag |
| 3D ribbons in the scene | No | Would be outlined *again* by the edge pass (double lines) |

**Space:** overlay geometry lives in the **screen plane** through its anchor (a billboard), in u, so it scales with zoom like the stroke
and stays readable when orbiting. **Depth:** `layer: front` (default) or `behind`. `behind` masks the overlay with the G-buffer's glove
coverage, for arcs that tuck behind the hand. **Anchor:** `{ at: hotspot | wrist | pivot | <marker> | stage, offset, follow }`.
`follow: false` freezes the overlay at spawn (an impact stays where it happened). `follow: true` tracks the marker live.
The CPU-flattened geometry is also emitted as SVG paths, which is the single source for the Lottie and SVG exports (§11).

---

## 7. Hotspot events

| Type | When | Payload | Notes |
|---|---|---|---|
| `click` | Contact of the hotspot (tap) | `{ emote, t, marker, world, screen, instanceId }` | The app syncs the target's pressed state or ripple to it. **It is never a synthetic DOM click** |
| `press` / `release` | Sustain start and end | same | `required: true` on `release`: it fires even when the clip is interrupted |
| `contact` | A non-click impact (knock, snap, slap) | same + `strength` | Sound cue |
| `peak` | The apex of a gesture | same | Sync with captions or sound |
| `start` / `end` | Lifecycle | `{ result }` | `end.result`: completed \| interrupted \| dropped |

Events fire when the clock **crosses** their time (`(t_prev, t]`), so a dropped frame never skips one. Under reduced motion they
fire at the same times, which keeps sound and UI in sync. Inside a loop region they fire every cycle.

---

## 8. Triggers

| Source | Example | Default policy |
|---|---|---|
| Panel buttons, keys | Emote row in the panel, Shift+1…9 | `interrupt` |
| API | `app.emote('wave')` | Caller chooses |
| URL | `?emote=wave` (embeds, shots) | — |
| Pointer (cursor mode) | down → `tap` to sustain, up → release | `restart` |
| Product events | See the map below | `queue` + cooldown + coalesce |
| Idle | 8 s without activity → `breathe` | ambient layer |

Product map, as data (`src/emotes/triggers.js`), seeded from the Agents canvas crew states:

| Product state (Agents canvas) | Emote | Notes |
|---|---|---|
| waiting on you | `knock` | Repeats every 6 s, at most 3 times, then holds the poster (WCAG 2.2.2) |
| walking · 62% | `bob` loop on Walk | Walk pose comes from the pose collections |
| grabbing / carrying | `drift` loop on Grab | — |
| tapping ("Pressing Deploy") | `tap` | `click` event → Deploy button pressed |
| crawling (scanning logs) | `scan` loop on Crawl | — |
| done | `thumbs-pop` or `snap`; job closed → `wave`, then exit | "A job closes and the hand leaves" (Poses: Wave) uses `onPoseChange: defer` |
| error | `ouch` | alert layer |

```json
{ "job.done":     { "emote": "thumbs-pop", "policy": "queue", "cooldown": 3 },
  "job.closed":   { "emote": "wave", "then": "exit", "onPoseChange": "defer" },
  "job.failed":   { "emote": "ouch", "policy": "interrupt" },
  "input.needed": { "emote": "knock", "repeat": { "every": 6, "max": 3 } } }
```

---

## 9. Authoring workflow (extends the pose editor)

| Element | Behaviour |
|---|---|
| Mode | Pose \| **Emote** toggle. Choose the base pose (any of the 8 + rest) |
| Timeline | Track groups: Root, Wrist, Thumb, Index … Pinky, Set, Overlays, Events. Keys are diamonds. A loop region and sustain/marks are flags on the ruler. Snaps to 1/30 s |
| Scrub / play | Scrub bar with a time readout. Play, loop, 0.25× and 0.5×, step one frame with `,` and `.` |
| Posing a key | Pose the hand as in pose mode. The editor stores **Δ = current − base** (angle triples, never decoded quaternions). A per-key toggle switches a group to `set` |
| Key inspector | `t`, ease (preset list + bezier + spring bounce), `hold`, group shorthands |
| Overlays | Place on the timeline. Drag the anchor to a marker. Preview radius and trim |
| Try on all poses | A 3×3 grid plays the clip on every base pose. This catches deltas that only work on one pose |
| Validation | Live checklist: exact return, limits hit, duration range, loop seam, overlay budget, events inside the clip, pin drift |
| Export | Copy JSON, download `<id>.js`, a frame strip PNG (seek + `toBlob`), GIF/APNG in Phase 4 |
| Later | Onion skin (neighbouring keys as faint ink outlines), curve view per channel |

---

## 10. Testing

**Numeric tests, no browser:** run `evaluate()` over each clip × each base pose in `worksOn`.

| Check | Pass |
|---|---|
| Exact return | Composite at `t = 0` and `t = end` equals the base (bitwise after the final snap) |
| Loop seam | C0 exact, C1 within 1°/s |
| Limits | No joint beyond `JOINT_LIMITS` ± 10° after the soft clamp |
| Events | Sorted, inside `[0, end]`, press/release balanced |
| Cursor pin | `‖hotspot − pointer‖ < 0.25 u` at every frame for `cursor: pin` |
| Interruption | 10 random A→B cuts per pair: no NaN, residual < 0.01 after `T` |
| Overlay budget | ≤ 48 capsules + 8 rings at every t |
| Reduced | Only the poster swap changes the rig |

**Headless frame strips** (extending `scripts/shot.mjs`, which already does `--sheet` contact sheets):

```
node scripts/shot.mjs --pose pointer --emote tap --times 0,0.07,0.13,0.2,0.32,0.42 --sheet --out shots/emotes/tap
node scripts/shot.mjs --pose all --emote wave --times poster --sheet --out shots/emotes/wave-on-all
node scripts/shot.mjs --pose fist --emote knock --fps 12 --sheet
```

These need: `clock=manual` in the URL, `app.emoteController.seek(t)` followed by `whenSettled()` for each frame, and labels such as
"tap · pointer · 0.13 s". Golden strips can be diffed once the renderer is stable. The capsule-rig checks for this doc are in
`shots/research-emotes/`: roll +14 = CCW, tap contact, pitch −25, wave extremes, MCP flap.

---

## 11. Export targets

| Target | Alpha | Size | Fidelity | Use | Pipeline | Phase |
|---|---|---|---|---|---|---|
| PNG frame sequence | 8-bit | large | exact | Source for everything else | `shot.mjs --emote --fps 30` | 1 |
| Sprite sheet (PNG atlas + JSON) | 8-bit | medium | exact | Small agent avatars, CSS `steps(n)` ([how-to](https://blog.teamtreehouse.com/css-sprite-sheet-animations-steps)) | pack frames, one stroke resolve per sheet (doc 02) | 2 |
| APNG | 8-bit | > GIF | exact | Web, docs | `ffmpeg -f apng -plays 0` (local ffmpeg has `apng`). Support is broad ([LoC](https://loc.gov/preservation/digital/formats/fdd/fdd000649.shtml)) | 2 |
| GIF | 1-bit | small | jaggy edges on transparency, fine on a solid background | Email, chat, GitHub | [gifenc](https://github.com/mattdesl/gifenc) (flat vector art, no dithering) or ffmpeg palettegen | 2 |
| WebM VP9 + alpha | yes | small | lossy | Web (Chrome/Firefox [alpha playback](https://developer.chrome.com/blog/alpha-transparency-in-chrome-video/)) | `ffmpeg -c:v libvpx-vp9 -pix_fmt yuva420p` | 3 |
| HEVC + alpha (.mov) | yes | small | lossy | Safari, Keynote | `ffmpeg -c:v hevc_videotoolbox -alpha_quality 0.75` (available locally) | 3 |
| MP4 H.264 | no | small | lossy | Social | ffmpeg | 3 |
| In-browser (editor) | — | — | — | Designer self-serve | gifenc in a worker. WebCodecs `alpha: "keep"` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder/configure)) once support is verified | 4 |
| Lottie | vector | tiny | **overlays exact, glove hard** | Apps | Overlays map to shape layers with trim paths ([spec](https://docs.lottiefiles.com/en/format/lottie-json/specification)). The 3D glove would need per-frame contour tracing (inconsistent vertex counts) | research |

Rules for every export: a fixed px-per-u and the **union bbox over the whole clip** (never re-fit per frame, which matches doc 02),
the hotspot on an integer pixel, a transparent background (renderer requirement), 30 fps for video, 12–15 fps for GIF.
Animated WebP is not available locally (this ffmpeg build has no `libwebp`).

---

## 12. Performance

| Cost | Estimate / budget | Mitigation |
|---|---|---|
| `evaluate()` | About 25 channels × a few keys: microseconds | Precompile keys to `Float32Array` per track. No per-frame allocation |
| CPU dual-quaternion skinning | The dominant cost while joints move. Budget ≤ 2–3 ms per frame (measure in Phase 1) | **Rigid-only emotes** (root/wrist only: bob, drift, scan, wave without finger lag) only change `rig.object`, so they skip skinning |
| Outline (G-buffer + JFA + composite) | Every frame while an emote runs (the app is otherwise dirty-flag idle) | Scissor to the hand box (doc 02 R8). Cache the G-buffer and JFA when only overlays change |
| Overlays | Under 60 SDF evaluations per pixel inside their bbox | bbox scissor |
| Ambient loops | Keep the loop rendering forever | 30 fps cap. Pause when `document.hidden` or offscreen (IntersectionObserver) |
| Many hands (agents list) | N × skin + outline | Live rig for 1–2 hero hands. **Baked sprite sheets** for list avatars under 96 px |

---

## 13. Starter library (15)

| # | id | Says | Duration | Base pose | Channels | Ink · event | Layer · cursor |
|---|---|---|---|---|---|---|---|
| 1 | `tap` | "Click." Index strikes once; the Tap icon is its poster. `repeat: 2` = double-tap (0.62 s) | 0.42 s | pointer | index joints, root offset | 2 rings · `click` | reaction · pin |
| 2 | `wave` | "Hi / bye bye." Swings ±14° from the wrist, fingers follow through, arcs like the mark | 1.1 s (+0.4 per cycle) | any (enters rest handshape) | wrist, fingers.mcp | arcs · `peak` | reaction · float |
| 3 | `snap` | "Done / got it." Thumb–middle set, release, middle slaps the palm. No snapping emoji exists, though 🫰 lists "snap" as a keyword ([L2/19-327](https://www.unicode.org/L2/L2019/19327-thumb-index-crossed.pdf)) | 0.6 s | any (enters snap-set) | set + joints | burst · `contact` | reaction · float |
| 4 | `nod` | "Yes / OK." The wrist dips forward twice, decaying, like a head nod | 0.6 s | fist (thumb-up later) | wrist flex, root offset | — | reaction · float |
| 5 | `wag` | "No / not that." Upright index, wrist swings ±10° three times, quickening | 0.8 s | pointer | wrist spread, index spread | — | reaction · float |
| 6 | `knock` | "Knock knock, I need you." The fist raps twice | 0.7 s | fist | wrist flex, root offset | 2 rings at the knuckle · 2× `contact` | reaction · pin |
| 7 | `thumbs-pop` | "Approved." The thumb springs up out of the fist (set weight overshoots) | 0.7 s | fist | set thumb | small burst | reaction · float |
| 8 | `ouch` | "That failed, no alarm." Flinch up and away, fingers splay then curl | 0.6 s | any | root rotate + offset, fingers | crosses (Ouch costume) | alert · float |
| 9 | `ta-da` | "Here it is." Turns palm-out with fingers fanned wide, then back | 0.9 s | any back-facing | set facing, spread | burst · `peak` | reaction · float |
| 10 | `poke` | "Look here." Index jabs twice along its own axis | 0.6 s | pointer | root offset (`hand` space) | short arcs | reaction · float |
| 11 | `beckon` | "Come here." Palm out, index curls twice. **Rude in the Philippines and parts of East Asia** ([travel guide](https://www.readersdigest.com.au/culture/9-common-hand-gestures-that-are-considered-rude-around-the-world)); ship the palm-down variant as an alternative | 1.0 s | pointer (sets palm facing) | set facing, index joints | — | reaction · float |
| 12 | `breathe` | "Alive." ±1.5° wrist, 1 u rise, moving hold | 3.2 s loop | any | wrist, root offset | — | ambient |
| 13 | `bob` | "On the way." Port of `bb-bob`: roll ±6° about the wrist + 7.5 u lift | 0.7 s loop | walk (future) / pointer | root | (ground line) | ambient |
| 14 | `drift` | "Carrying." Port of `bb-drift`: float to (+14, +8) u and back | 2.4 s loop | grab (future) / fist | root offset | — | ambient |
| 15 | `scan` | "Searching." Port of `bb-scan`: down 63 u and back (`amplitude` param) | 3.0 s loop | crawl (future) | root offset | — | ambient |

CSS → u conversions use the Agents SVG sizes. For example, `bb-bob` lifts 4 px on a 64 px-wide hand drawn on 120 u, which is 7.5 u. CSS
`rotate(-6deg)` is roll +6. The Bye bye and Snap docs expand rows 2 and 3 into a dozen variations each. The sign-language collection
needs `trail` and emotes for J and Z.

---

## 14. Rig, renderer and controller requirements

| # | Module | Requirement | Phase |
|---|---|---|---|
| R1 | PoseController | `sample(dt) → BaseState` that **writes nothing**. Joints are **angle triples interpolated in angle space** (eased lerp), facing is a quaternion. Reason: ZXY decoding folds flex > 90° (§3.2) | 0 |
| R2 | PoseController | Layout (centring + cursor pin) computed from the base pose only and exposed as `base.layout` | 0 |
| R3 | PoseController / app | `isSettled` and `whenSettled()` account for non-ambient emotes. `setPose` supports deferral (`defer`) | 0 |
| R4 | PoseController | `getHotspotWorld()` = the displayed hotspot. `getBaseHotspotWorld()` = the base one (for the dot in `float` mode) | 1 |
| R5 | Rig | A single compositor write per frame. `update({ skin })` so rigid-only frames skip skinning. Markers valid after `skeleton.update()` (already true in `HandSkeleton`) | 0 |
| R6 | Rig / spec | Virtual `wrist` joint, applied on `rig.object` (`rootQ · facing · wristQ`), advisory limits in `JOINT_LIMITS.wrist`. A real forearm bone later for glTF | 1 |
| R7 | Rig | No scale on `rig.object`, ever | 0 |
| R8 | Renderer | `setOverlays(prims)`: capsules `{a, b, half, color, opacity}` and rings `{c, r, half, color, opacity}` in screen-plane u, unioned with the outline distance and using the same coverage ramp, budget 48 + 8, bbox-scissored | 0 (hook) / 2 |
| R9 | Renderer | `behind` masking with the glove coverage from the G-buffer | 2 |
| R10 | Renderer | Widths through `resolveStroke()` × ratio (doc 02 R1). Colours from `scene.ink` / `accent.*` (doc 01) | 2 |
| R11 | Renderer | Transparent-background output (premultiplied) for exports. Reuse the G-buffer/JFA when only overlays change | 3 |
| R12 | App / tools | `app.emote`, `emote` events, `settings.motion`, `ambient`, URL `emote`, `clock=manual`, `t`. `shot.mjs --emote --times/--fps --bases` | 1 |
| R13 | Editors | The pose and emote editors keep authored angle triples as the source of truth (never `getJointAngles` from quaternions) | 1 |

---

## 15. Phased plan

| Phase | Ships | Why in this order | Depends on | Size |
|---|---|---|---|---|
| **0 · Asks now** | R1, R2, R3, R5, R7, the R8 hook | These are cheap while the PoseController, rig and renderer are being written. Changing those contracts after merge means rewrites | in-flight work | S |
| **1 · Motion** | `evaluate()`, EmoteController (layers, policies, inertialization, stagger, loops, sustain), cursor pin/float, reduced motion, `click` event, `app.emote` + panel row, `wrist` joint, **tap, wave (no arcs), nod, wag, breathe**, numeric tests + frame strips | Proves the additive model on all 8 poses, gives the product an API, and needs nothing from the renderer | Phase 0 | M |
| **2 · Ink and intent** | Overlays (arcs, ring, burst, trail, line), `set`/`enter`, snap, knock, thumbs-pop, ouch, ta-da, poke, beckon, the product trigger map, queue/cooldown, **the Bye bye and Snap sets** | The brand's motion language (arcs, rings) depends on the renderer composite, which lands with the outline pass | Renderer composite | M |
| **3 · Authoring** | Timeline editor, try-on-all-poses, validation, export to `src/emotes/*.js`, ambient bob/drift/scan alongside the Walk/Grab/Crawl poses | Hand-written JSON is fine for 15 clips but not for 40 or more | Pose editor (UI pass) | L |
| **4 · Out of the browser** | Sprite sheets, APNG, GIF, WebM/HEVC alpha via frames + ffmpeg, in-editor GIF, Lottie spike (overlays first) | Needed for agent avatars, docs and social. Built on the deterministic `seek()` | Phases 1–3, R11 | M |

---

## 16. Open questions

1. **Uniform "pop" scale** (≤ 6%) for emphasis: the stroke would stay 6 u because width follows zoom, not object scale, but the
   brand keeps the hand one size. Allow it or not? (This doc says no for v1.)
2. **`float` in cursor mode:** is it acceptable for the visible tip to leave the true click point (with the dot staying at the pointer), or
   should every emote be forced to `pin` while cursor mode is on?
3. **Ring colour:** cobalt `action` (as in Tap and Agents), or ink everywhere for a single-colour mode?
4. **Sound:** should `contact` and `peak` carry sound ids (snap click, knock)? Is sound part of the brand?
5. **Stepped cadence:** an optional "on twos" display (sample the emote at 12 fps, layout at 60 fps) for a hand-drawn feel?
6. **Beckon:** gate it by locale, default to the palm-down variant, or drop it?
7. **Left hand:** mirrored clips (negate stage roll and x offset; hand-frame channels carry over unchanged). Needed?
8. **Locomotion** (walk travelling along a path with a ground line): emotes cover walking in place only. Should travel be a separate system?
9. **Hotspot during an emote:** an emote cannot change the hotspot (overlays and events can name any marker). Confirm.
10. **`worksOn`:** advisory (warn in the editor) or enforced (`fade` on other bases)? This doc says enforced at runtime.

## Sources

Animation: [Twelve principles](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation) ·
[Inertialization, Bollo GDC 2018](https://gdcvault.com/play/1025165/Inertialization-High-Performance-Animation-Transitions) ·
[Dead blending, Holden](https://theorangeduck.com/page/dead-blending) ·
[Animate with springs, WWDC23](https://developer.apple.com/videos/play/wwdc2023/10158/) · [easings.net](https://easings.net) ·
[JUCE easings](https://docs.juce.com/master/structEasings.html) ·
[glTF sampler schema](https://github.com/KhronosGroup/glTF/blob/27988cbe931308c7b57bdfae3e4ca9e1a34292e1/specification/2.0/schema/animation.sampler.schema.json).
Rendering: [2D distance functions, Quílez](https://iquilezles.org/articles/distfunctions2d/) ·
[Very wide outlines (JFA), Golus](https://bgolus.medium.com/the-quest-for-very-wide-outlines-ba82ed442cd9).
Accessibility: [WCAG 2.3.3](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions) ·
[SCR40](https://w3c.github.io/wcag/techniques/client-side-script/SCR40) ·
[prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion).
Export: [gifenc](https://github.com/mattdesl/gifenc) · [APNG (LoC)](https://loc.gov/preservation/digital/formats/fdd/fdd000649.shtml) ·
[Chrome alpha video](https://developer.chrome.com/blog/alpha-transparency-in-chrome-video/) ·
[VideoEncoder.configure](https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder/configure) ·
[Lottie spec](https://docs.lottiefiles.com/en/format/lottie-json/specification) ·
[CSS sprite steps()](https://blog.teamtreehouse.com/css-sprite-sheet-animations-steps).
Gesture facts: [ASL fingerspelling (J, Z move)](https://www.lifeprint.com/asl101/pages-layout/fingerspelling.htm) ·
[Beckoning rudeness (travel media)](https://www.readersdigest.com.au/culture/9-common-hand-gestures-that-are-considered-rude-around-the-world) ·
[Unicode L2/19-327](https://www.unicode.org/L2/L2019/19327-thumb-index-crossed.pdf).
