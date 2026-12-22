# 08 · Control methods: more natural ways to pose the hand

Status: research and design, with a working prototype of Joints, Shape, Tips and Blend side by side (see
[Prototype status](#prototype-status)). It was written against the tree at `0a34ed4` (30 poses,
the pose editor, joint rings, the ragdoll and the helping hand), against the contracts in `docs/ARCHITECTURE.md`. Inputs:
`src/rig/spec.js`, `src/rig/skeleton.js`, `src/ui/PoseEditor.js`, `src/ui/BoneTool.js`, `src/render/JointGizmo.js`,
`src/anim/Ragdoll.js`, `src/anim/MotionLayers.js`, `src/poses/*.js`, `src/emotes/shapes.js`, and the sibling docs
[03 emotes](03-emotes.md) (angle-space deltas, the timeline editor) and the hand-tracking analysis written in parallel
(landmarks as an input). The numbers in §1.2 were measured with a throwaway script over the pose files as authored.

## Summary and recommendation

- **Today the editor is pure forward kinematics (FK).** It has 54 slider rows (facing plus 17 joints × flex, spread
  and twist) and a rotation-ring gizmo per joint. It is exact and complete, but a designer thinks in whole-finger and
  whole-hand moves: "curl the ring finger", "touch the thumb to the index", "a bit more relaxed". Each of those takes
  3 to 20 slider moves.
- **The pose library shows that the hand moves in a few coordinated patterns** (§1.2). 4 principal components explain
  86 % of the variance of our 30 poses. PIP follows MCP (r = 0.89). One "fan" number gives the four knuckle spreads of
  20 of the 30 poses within 4°. The thumb's CMC twist goes with its flex (r = −0.80), so opposition is one motion. The
  textbook DIP ≈ ⅔ PIP coupling does **not** fit the glove: in a full curl the DIP is either tucked (12–16°, the fist
  family) or rolled (45–55°, the pointer family). Our coupling needs a "tuck" parameter.
- **Recommendation: keep Joints (FK) as the exact layer and keep the file format.** Add the other methods beside it as
  *lenses*: each one reads the one editor draft and writes plain joint angles back into it. In order:
  1. **Shape** (postural synergies). Per finger: **Curl**, **Tuck** and **Knuckle**. Whole hand: **Grasp**, **Fan**,
     **Cup** and **Relax**. A 2D **Thumb pad** (across ↔ out × bend, with the twist coupled). Curl + Tuck alone give
     101 of the library's 120 finger shapes within 10°. With Knuckle, all 120 fit, so Shape loses no finger we have.
     **Prototype this first.** It is cheap, carries no viewport risk, and its finger model is the parameter space that
     IK solves in.
  2. **Tips** (fingertip IK). Drag a fingertip, or the pinch point, in the view. The solver works in Shape's
     coordinates: an analytic coupled-curl solve for 3D targets, and damped least squares (DLS) for screen-projected
     targets and for the thumb. It honours the limits and moves as little as it can from the pose at the grab.
     **Prototype second.**
  3. **Blend**: a 2D pad between four poses, with per-finger masks, and "stamp this finger from a pose". Third.
  4. Later: **Puppet** (spring physics, reusing the Ragdoll integrator), **Capture** (landmarks from hand tracking,
     retargeted so that contacts are kept) and a **Strings** (tendon) view. Two of the tendon model's ideas, Knuckle
     (intrinsic-plus) and neighbour enslavement, belong in Shape from the start.
- **The switch.** A `Control` segmented control (`Joints · Shape · Tips · Blend`) sits at the top of *Edit pose*, under
  Hotspot and Facing. It is a setting, `settings.controlMethod`, with a URL parameter `control=`. Switching never moves the
  hand. Every method writes through a small editor API: batched `setJoints`, gestures with undo, shared finger locks and
  `onDraft` sync. Each gesture applies its change **as a delta from the draft at the start of the gesture**, so detail a
  model cannot express (a twist, an odd spread) is never lost. The joint sliders stay one click away under every
  method (a *Joint values* disclosure), and the bone rings stay available as the precision layer.
- **Not recommended:**
  - CCD as the finger solver: it moves distal joints first and makes hooks.
  - FABRIK: it has no natural coupling and needs 3D targets that an orthographic front view does not give.
  - PCA eigen-poses as the main sliders: their meaning depends on the library, and their worst-channel error is 23°.
  - Full musculotendon simulation: research-grade cost, for a glove with no muscles to show.

## Prototype status

**Built:** the switch and three methods beside Joints — Shape, Tips (fingers and thumb) and Blend —
all writing one editor draft. Most of Phases 1, 2 and 4, Tips for the thumb from Phase 3, and the parts
of 0 the methods need (the gaps are in the last column below). Contract in `docs/ARCHITECTURE.md` ›
Control methods; numbers below from `npm run check:control`.

| Piece | Files | State | Differs from the design above |
| --- | --- | --- | --- |
| Switch | `src/ui/ControlPanel.js`, `control.css` | `Joints · Shape · Tips · Blend` under Facing; `settings.controlMethod`, `control=`; joint sliders behind *Joint values* | The math is in `src/control/*.js`, the methods' UI in `src/ui/` classes with `el` + `setActive()` rather than §5.3's `mount(ctx)` objects |
| Editor services | `PoseEditor.setJoints(map, { source, edited, root })`, `onDraft()` | Done; switching writes nothing (checked: 0 pose events, rig bit-identical, edited drafts too) | **No undo/redo and no digit locks yet**; gestures are per method, not `beginGesture()` |
| Shape | `src/control/fingerModel.js`, `src/ui/ShapeControls.js` | Grasp, Fan, Cup; thumb Oppose + Bend; Curl per finger; Tuck, Knuckle, Spread per finger; ≈ marks; deltas from the grab; Escape cancels | Curl is read from the PIP alone (MCP and PIP exact, Knuckle takes the rest); Grasp interpolates toward a fixed fist (`GRASP_CLOSED`); the thumb pad is two sliders; **no Relax, no Natural (enslavement)** |
| Tips | `src/control/ik.js`, `src/render/TipHandles.js`, `src/ui/TipsTool.js` | Five tip handles (hover, cursor context, tooltip with angles or "out of reach"); view-plane drags; Escape; keyboard nudges incl. depth | **One DLS solver for every digit** over joint angles (DIP coupled to PIP at the grab's ratio) instead of the analytic coupled-curl solve in Shape coordinates; priors in the null space; a curled start + canonical starts against the singularity and local minima. **No pinch handle, no tile dragging, no curl path, no wheel-to-curl** |
| Blend | `src/control/blend.js`, `src/ui/BlendPad.js` | Bilinear 4-corner pad, corner selects with thumbnails, per-digit masks, optional facing (quaternion mix), arrows | Deltas from a fitted puck (the design left Blend absolute): exact for drafts that are a corner or a mix, detail kept otherwise. **No stamps, no Mix-toward slider** |

| Measured (node, `scripts/control-selftest.mjs`) | Result |
| --- | --- |
| Tips: random reachable 3D targets (5 start poses × 60 per digit) | 1500/1500 within 0.5 u, worst 0.05 u; all inside JOINT_LIMITS, no NaN, deterministic |
| Tips: front-view drag of the rest index, 10 u down | Curls (MCP 21°, PIP 21°, DIP 10.5°), on target; back to the start: straight again |
| Tips: Pointer's index (pitched 22°, lying in the screen plane) dragged down | Curls (MCP 22° → 45°) rather than tipping toward the camera |
| Tips: cost | 0.015 ms per pointer move in a drag; 0.31 ms for random jumps incl. out-of-reach ones (all starts tried) |
| Shape: f(fit(f(P))) = f(P) | Worst 3·10⁻¹⁴° |
| Shape: library fingers (Curl + Tuck + Knuckle) | 120/120 within 10°, 117 within 5° (worst 9.0°, Pinched's middle): §1.2's figure |
| Shape: gesture back to its start | Bit for bit, every pose; changed channels inside the limits |
| Shape: Grasp 0 → 1 from the rest pose | Within 7.9° of the Fist pose on every finger flex and spread |
| Blend | A corner fits exactly; corner → corner exact; another pose back at its start bit for bit |
| Blend: facing on, every pose over the pad | Each angle within ±180° (the editor's facing range), the mix's rotation within 10⁻⁶ rad |

Checked in the browser with real mouse sequences (`scripts/pointer.mjs` as a module): hover, drag and
Escape on tips of Pointer, Fist and Splayed (thumb included); Grasp dragged to a fist and back (exact);
the Blend puck from Pointer to Fist; keyboard paths; ragdoll on/off; phone width. No console errors.

**Next, in order:** (1) undo/redo and digit locks in the editor (Phase 0's rest: every method needs
them, Blend's masks would become the locks); (2) Tips: the pinch handle and the thumb's opposition
objective (OK sign, 🤏), then dragging in the small views for depth; (3) Shape: Relax and the
Natural toggle; (4) Blend stamps. Open questions 1, 2 and 4 are answered provisionally by the
prototype (Joints by default; Curl / Tuck / Knuckle / Fan / Cup / Oppose / Bend on screen, joint
names only in Tips' tooltip; angles stay the only truth, parameters are re-read on load); the others
stand.

---

## 1. Today: forward kinematics, and what the library tells us

### 1.1 The editor as it is

| Surface | What it gives | How it writes |
| --- | --- | --- |
| *Edit pose* sliders (`PoseEditor`) | Facing pitch, yaw and roll, plus flex, spread and twist for each of 17 joints (range + number per row), grouped by digit | `draft.root` / `draft.joints[name][axis]` → `app.setPose(draft, { animate: false })` |
| Joint rings (`BoneTool` + `JointGizmo`, Bones on) | Flex, spread and twist rings on the selected joint; whole degrees; clamped | `editor.setJoint(name, angles)`; `poseController.holdLayout()` while a ring is pressed; Escape cancels |
| Hotspot select, Copy pose JSON, Revert | The marker list; the pose file's object at full precision | Unsaved drafts are kept per pose; everything is locked while the ragdoll is on |

Common design tasks, and what they cost today:

| Designer's intent | FK edits today | What they would rather do |
| --- | --- | --- |
| Make a fist from the rest pose | ~20: 12 flexes, 4 spreads, 2 cupping CMCs, 3–5 thumb values | "close the hand" |
| OK sign: thumb pad on the index pad | Guess-and-check thumb CMC (3 axes) + MCP + IP + index (3 joints), orbiting to see the gap | "put this pad on that pad" |
| "A bit more relaxed" | A few degrees on every joint | "relax 20 %" |
| Fold only the ring finger | 3 flexes, a cupping CMC, a spread to close the gap | "curl ring" |
| Spread the fingers evenly | 4 spreads | "fan out" |
| A point-right index (bent at the knuckle, straight beyond) | MCP 45, PIP 0, DIP 0, find the spread | "bend at the knuckle" |

### 1.2 What our 30 poses say (measured)

The measurements cover the angles in `src/poses/*.js` as authored, plus `LIMP` and `OPEN` from `src/emotes/shapes.js`
where noted. "Fingers" means index to pinky; the thumb is reported on its own.

| Measure | Result | Consequence for control |
| --- | --- | --- |
| PCA of all 57 joint channels (30 poses) | PC1 45.8 %, PC2 15.2 %, PC3 13.6 %, PC4 11.3 % → **4 PCs: 85.9 %**, 8 PCs: 96.7 % | Synergies are real in our library too. Santello et al. found that 2 PCs explain > 80 % of 15 glove angles. |
| What the PCs are | PC1 closes middle + ring + pinky (grasp). PC2 is pinky against middle (horns, call me vs the middle finger). PC3 is index + thumb (point, gun). PC4 is index against thumb | Our eigen-poses are *gesture families*, not grasp sizes. They depend on the library, so they are poor slider names. |
| Leave-one-out reconstruction, 4 PCs | Mean error 3.7° per channel, but the worst channel per pose has a median of 23° and a max of 66° | PCA gets the gist and never the final pose. Any synergy method must be a rough-in layer over exact angles. |
| Finger states (128 fingers, incl. LIMP and OPEN) | 43 straight, 60 fully curled, 9 knuckle-only, 1 hook, 15 other | Mostly two states. One "curl" control carries most of the work. |
| MCP vs PIP flex | r = 0.89; PIP ≈ 0.98 × MCP | Curl moves the two together. |
| DIP vs PIP flex | r = 0.69. DIP/PIP median 0.35 (p25 0.16, p75 0.56). Best single ratio 0.33, with a p90 error of 24°. At PIP ≥ 80, the DIP is 12–16° in the fist family (Fist, Point up, Point at you, Thumbs up/down, Oncoming fist, Pinky up) and 25–75°, mostly 45–55°, in the pointer family (e.g. Pointer, Peace, Call me, Finger gun, L, Point left/right/down) | The anatomical ⅔ rule does not hold on the glove. Its short, thick fingers would bury the tip in the palm, so a tight fist backs the DIP off. **Tuck** is a parameter, not a constant. |
| Fan | `spread = s × bind splay` (8, 2, −5, −12) gives the MCP spreads of **20/30 poses within 4°**. s ≈ −1.5 for the fist family, −1 for closed fingers (exactly `OPEN`), 0 at bind, +1.5 to 1.7 for Wave and Splayed | One Fan slider replaces four spreads in most poses. |
| Cupping | `ring_cmc` and `pinky_cmc` are 8–14° whenever those fingers curl | Curl should cup the palm through the 4th and 5th metacarpals. |
| Thumb CMC | Twist against flex r = −0.80; flex against spread r = −0.67. Twist ≈ max(−70, −1.5 × flex) holds within 15° for **25/30 poses** | Opposition is one coupled motion. Expose "across ↔ out" and "bend", not raw twist. |
| Twist anywhere else | 36 of the 57 channels are ever non-zero. Finger twists appear in 1–4 poses each, against 19 for `thumb_cmc` | Natural methods can leave finger twist alone and keep whatever is authored. |
| Thumb MCP/IP | Mostly 30/40, 20/50 or 5/5 (IP ≈ 1.3–2.5 × MCP). The exceptions are thumbs pressing fingers down (Peace 60/15, Three-finger salute 53/−15) | A "bend" with IP ≈ 1.33 × MCP, plus a per-joint override. |
| Curl model fit (§3.3), on the MCP, PIP and DIP flexes | Curl + Tuck (2 numbers instead of 3 flexes and a cupping CMC): 101/120 fingers within 10°, 108 within 15°. Adding Knuckle: **120/120 within 10°** (117 within 5°) | Shape spans every finger in the library. A negative Tuck ("roll", DIP up to 0.9 × PIP) is needed for the middle finger of Call me, Point left/right/down and Finger gun (80/55: the anatomical ⅔) and for Hook nine's index. |

## 2. What "natural" means here

| Criterion | The question we ask of a method |
| --- | --- |
| Intent match | Is one gesture one designer thought ("curl ring", "touch these")? |
| Plausible by default | Without effort, does the result look like a hand (coupling, limits, cupping, no finger through the palm)? |
| Precision and completeness | Can it reach any pose a file can hold, to the degree? If not, does it hand over cleanly to Joints? |
| Predictable | Same input, same pose; no jumps on switch or grab; reversible; cancellable with Escape |
| Fits the glove | The glove is not anatomy: short, thick fingers, a short thumb, and one ink outline whose fingers must not merge. "Natural" is the hand's mechanics bent to what reads as an icon. |
| Accessible | Keyboard and screen-reader path; works without the viewport |
| Cost and risk | Days to a useful prototype; what it could break |

A design note: the brand's best icons are often slightly *unnatural* (Vulcan's split; Horns with the ring finger
folded while the pinky stands). Coupling between fingers (enslavement) is therefore a **style toggle**, off by default, not a law.

## 3. The methods

Each subsection covers how the method works, how it feels to a designer, what it is good and bad at, its cost, how it
maps onto this rig and the editor draft, and a UI sketch. Costs are rough estimates for one person who knows the code,
including shots and docs.

### 3.1 Joints (FK): the baseline, kept

- **How it feels:** a mixing desk. Exact, and slow for whole-hand shapes. It is the only method that can express every
  file, and it stays the ground truth.
- **Good at:** final touches, odd shapes, twists, reproducing a number from a brief. **Bad at:** coordination, contacts,
  "a bit more".
- **Cheap upgrades that help every method** (Phase 0, §7): per-digit **lock** (a padlock in each digit's summary),
  **undo/redo**, **copy a finger to another** (index → middle, with the bind splay difference applied), **reset digit**.
- **On the rig:** unchanged. Sliders and rings already share `editor.setJoint()`.

### 3.2 Tips: fingertip inverse kinematics

**How it works.** The designer drags a handle on a fingertip (or on the pinch point between the thumb and index pads).
A solver turns that target into joint angles for that one digit, within `JOINT_LIMITS`, keeping the natural coupling.

**The chains on this rig** (`spec.js`):

| Chain | Joints and degrees of freedom used | Effector | Redundancy |
| --- | --- | --- | --- |
| Finger | `cmc` (hidden metacarpal; cupping, kept as is) → `mcp` flex + spread (twist kept) → `pip` flex → `dip` flex | `<f>_tip` (DIP + `lengths[2]` + tip radius: index 14.9 u past the DIP; 43.9 u from MCP to tip when straight) | 4 DoF for 3 coordinates, 1 spare. Coupling DIP to PIP through Tuck makes it exact. |
| Thumb | `thumb_cmc` flex + spread + twist → `thumb_mcp` flex → `thumb_ip` flex | `thumb_tip`, or `thumb_pad` for pinches | 5 DoF for 3 coordinates, 2 spare. Couple the twist to the flex (25/30 poses) and IP ≈ 1.33 × MCP as soft priors. |
| Pinch | Thumb + index chains | `pinch` (the midpoint of the two pads, already a derived marker) | Two effectors meeting at one point, pads `r₁ + r₂` apart along their normals |

**Solver families compared.**

| | CCD | FABRIK | Analytic: 2-bone + coupling | Jacobian: pseudo-inverse / DLS |
| --- | --- | --- | --- | --- |
| Idea | Rotate one joint at a time, tip to root, to point the effector at the target | Move joint *positions* backward then forward along the chain; recover rotations afterwards | Closed form for the in-plane chain once the coupling removes the spare DoF | Linearise: Δq = Jᵀ(JJᵀ + λ²I)⁻¹ e, iterate |
| Joint limits | Clamp per step (easy) | Needs position-space cones and hinge projections; Euler-style limits are awkward | Clamp the 2 unknowns; out of reach → nearest reachable | Clamp, then re-solve with clamped joints removed; or weight them |
| Natural coupling (DIP–PIP, thumb twist) | Not built in; distal joints move first → **hooks** | Not built in; post-process only | **Built in**: solve in the coupled parameters | Built in: parameterise the chain with the coupling, add priors as extra rows |
| Screen-projected (2D) targets | Possible, ad hoc | No: needs a 3D target | No: needs 3D | **Yes**: a 2-row residual is just a smaller J |
| Multiple effectors (pinch) | Poor | Supported (sub-bases) | Per chain only | Natural: stack residuals |
| Stability | Can jitter, order-dependent | Stable, fast, realistic for long chains | Exact, no iterations to chatter | Stable with damping λ; smooth near singularities |
| Cost here | three's `CCDIKSolver` addon exists (`iks: target, effector, links`, per-link `limitation`), but our ZXY angle convention and CPU skeleton do not map onto its per-axis limits | ~150 lines | ~80 lines; µs per solve | ~200 lines; ~0.05 ms for 3–5 DoF × 10 iterations |
| Verdict | **No** for fingers | **No** (no gain over analytic on 3-link planar chains) | **Yes**, fingers with a 3D target | **Yes**, projected targets, the thumb, pinch, landmarks |

**Recommended finger solver: the coupled curl solve.** It works in the Shape coordinates of §3.3: spread, Knuckle
(MCP offset), Curl c, and Tuck (held from the grab). With the MCP twist at 0, which is the case for 112 of the 120
library fingers:

1. Express the target in the finger's MCP bind frame (after the authored `cmc`). `spread = atan2(−x, y)`. This is the
   swing about the dorsal Z that `anglesToQuaternion` applies first, + toward the thumb. Clamp it to ±30°.
2. Flex then moves the finger in the plane spanned by the swung Y and the palm normal. In that plane, the distance from
   MCP to tip depends only on the PIP, because the DIP follows it through Tuck. That distance falls **monotonically**
   for every finger. This was checked at DIP/PIP ratios 0.15, 0.33, 0.67 and 0.9; only the pinky flattens, in its last
   degree at 0.9. The index goes from 43.9 u straight to 16.7 u at PIP 115 with DIP ⅓ PIP. So bisect for the PIP
   (≤ 20 steps). The MCP flex is then the target's elevation minus the chain's own angle.
3. Clamp to `JOINT_LIMITS`. A target out of reach gives the nearest reachable pose (pointing straight at the target,
   or fully curled), and the handle shows it (§3.8).
4. With a non-zero MCP twist (8 fingers), or for a projected target, use the DLS path below.

**The orthographic depth problem, and why DLS matters.** In a front view of a back-facing or palm-facing hand, which
covers most poses, flexing a finger moves its tip mostly *along the view axis*. Dragging the tip down the screen only
shows the shortening. A 3D target at the tip's current depth then has no natural solution. The recommended answer is a
**projected target**: minimise the screen distance between the tip and the pointer (a 2-row residual), over
`[spread, knuckle, curl]`, with DLS (λ ≈ 0.5–1 u). Two priors resolve the spare DoF:

- a pull toward the parameters at the grab (minimal change);
- "prefer curl over hyperextension". The limits help: MCP −25°, PIP −5° and DIP −15° can shorten the projection by
  only ~9 %. Beyond that, only curling does.

So dragging the index tip of the bind pose down 20 u curls the index toward the palm, which is what the designer
means. Depth can also be set exactly in three ways:

- **Drag in a side view.** The small views ("tiles") are orthographic left, right, top and three-quarter views. A
  fingertip dragged in the `right` tile moves in the plane that the front view hides. This is CAD-style tri-view
  editing for free (picking per view through `app.views`).
- **Shift-drag** moves the target along the view axis (vertical mouse → depth).
- **Wheel over a fingertip** changes Curl alone.

**The thumb.** DLS over `[cmc flex, cmc spread, cmc twist, mcp flex, ip flex]`, with soft priors twist ≈ max(−70,
−1.5 × flex) and IP ≈ 1.33 × MCP. A secondary, low-weight objective turns the pad normal toward the nearest finger pad
when it is within ~15 u (opposition). The known rig limit, the short thumb that reaches only a well-curled index,
appears as "out of reach" feedback, not as a broken pose.

**Pinch.** Drag the `pinch` marker. Both chains solve for their pads to meet at the target with the pads touching. A gap
of 3 u or less counts as touching, as the contact-validator proposal in `docs/research/README.md` defines it. If the
thumb cannot reach, the index comes to it: weight the thumb's residual less than the index's.

**Writes.** Only the dragged digit's joints change; locked digits never do. The hotspot is untouched. The hand does not
re-centre during the drag (`poseController.holdLayout()`, as the rings do). Escape cancels to the draft at the grab. The
solve uses the rigid `skeleton.getMarker()`; the handle is drawn at the skinned `rig.getMarkerWorld()`. The small
difference (the glove is fuller) is captured at the grab and subtracted from the target.

| | |
| --- | --- |
| **How it feels** | "Grab the fingertip and put it there." The most direct and physical method; contacts become one drag. |
| **Good at** | Contacts (OK, pinch, the fig sign, a fingertip on a spot), pointing at a place, quick curls in side views |
| **Bad at** | "A bit more relaxed"; whole-hand changes; curls along the view axis in a front view without the priors; the thumb's reach |
| **Cost** | Fingers with handles: 3–4 days. Thumb, pinch and tile dragging: +2–3 days. |

```
 Front view, Tips method                          ◉  handle (white, 2 px ink ring; polish when hot)
                 ◉ middle                         ┊  curl path of the hovered finger (dotted ink)
          ◉ index ┊   ◉ ring                      ⊕  pinch handle (between thumb and index pads)
          ┊           ┊   ◉ pinky
          ┊               ┊        ┌────────────────────────────────────┐
   ◉ thumb    ⊕                    │ Index tip · reach 92 %             │
                                   │ drag · ⇧ depth · wheel curl · Esc  │
                                   └────────────────────────────────────┘
```

### 3.3 Shape: postural synergies

**Background.** Santello, Flanders and Soechting recorded 15 joint angles with an instrumented glove while subjects
shaped the hand for many familiar objects. The first two principal components explained more than 80 % of the
variance. Ciocarlie and Allen turned this into *eigengrasps* for planning robot grasps in a low-dimensional space.
Commercial tools converge on a few named controls:

- SteamVR's skeletal summary: 5 curls (0–1) and 4 splays.
- Meta's Interaction SDK: per-finger curl, flexion, abduction and opposition.
- Clip Studio Paint's hand controller: a triangle pad that opens and closes the hand, with **Lock finger**.
- Rigify's finger master control: scaling one bone curls the finger.

**Two flavours.**

| | PCA eigen-poses | Semantic synergies (recommended) |
| --- | --- | --- |
| What a slider is | A principal component of the pose library | A named coordinated motion: curl, fan, oppose |
| Our data | PC1 grasp-ish, PC2 "horns ↔ middle finger", PC3 "point": understandable only after the fact; changes when poses are added | Fits measured above; stable as the library grows |
| Coverage | 4 PCs: mean 3.7°, worst-channel median 23° | 120/120 fingers within 10° (Curl, Tuck, Knuckle) |
| Feel | "Morph targets" | "Puppet with a few knobs" |

**Proposed parameters**, each calibrated from §1.2:

| Parameter | Range | Drives | Calibrated from |
| --- | --- | --- | --- |
| **Curl** c (per finger) | 0 … 1.15 | MCP 90c, PIP min(115, 98c), DIP from Tuck. Ring and pinky CMC cup 10c² and 12c². As c → 1 the spread is pulled toward the fist fan (−1.5 × splay). | MCP ≈ PIP (r = 0.89); cupping 8–14°; fist fan s ≈ −1.5 |
| **Tuck** t (per finger) | −1 … 1 | DIP = PIP × ratio. For t ≥ 0, ratio = 0.5 − 0.36 t · smoothstep(0.55, 1, c): 0.5 rolled (pointer family) … 0.14 tucked (fist family), with no effect before mid-curl. For t < 0, ratio = 0.5 + 0.4 \|t\| (a deeper roll; t ≈ −0.4 is the anatomical ⅔) | Bimodal DIP at full curl; the 80/55 middle fingers |
| **Knuckle** k (per finger) | −25 … +60° | Added to MCP flex only. Intrinsic-plus: bent at the knuckle, straight beyond (Point right's index, Finger gun, the helping hand's duck beak); negative for a hook | Knuckle-only fingers 40–45/0/0 |
| **Spread** (per finger) | ±20° | Offset over the fan | Vulcan, Peace, Horns |
| **Fan** s (hand) | −1.5 … +2 | MCP spread = s × bind splay (8, 2, −5, −12) | 20/30 poses within 4°; s = −1 is exactly `OPEN` |
| **Grasp** g (hand) | 0 … 1 | All four curls together, pinky leading by 0.1 and index lagging by 0.1; the thumb toward its fist tuck | PC1 |
| **Relax** r (hand) | 0 … 1 | Blend toward `LIMP` (shapes.js), the ragdoll's rest | `LIMP` |
| **Cup** (hand) | 0 … 1 | Ring and pinky CMC flex beyond what Curl gives | Cupping |
| **Thumb pad** (2D) | x: across … out; y: flat … bent | x: CMC spread −60 … +55, twist ≈ max(−70, −1.5 × flex) when across. y: CMC flex 0 … 45, MCP 0 … 40, IP ≈ 1.33 × MCP | Thumb rows; 25/30 twist fit |

**How Shape writes: deltas from the grab.** Shape must never destroy what it cannot describe. At the start of a gesture
(slider pressed, key held, pad grabbed) it snapshots the draft D₀ and its own parameters P₀. While moving it writes
`D = D₀ + f(P) − f(P₀)` per joint, where f is the parameter-to-angles map above, and then clamps to the limits. Moving a
slider and back returns the draft *exactly*. When the draft changes from elsewhere (sliders, rings, Tips, Revert,
another pose), Shape **re-fits** its parameters: a small least-squares fit per finger, the same fit used in §1.2. It
shows a quiet `≈` beside any finger whose fit misses by more than 5° ("this finger has detail Shape does not describe;
moving it keeps that detail").

**Neighbour coupling ("Natural", off by default).** When on, a finger's Curl leaks into its neighbours by enslavement
coefficients, ring ↔ middle and ring ↔ pinky the most. This follows Häger-Ross and Schieber: the middle and ring fingers
are the least independent. It is useful for relaxed, lifelike hands and wrong for crisp icons, hence the toggle.

| | |
| --- | --- |
| **How it feels** | "Knobs that mean something." Fast to rough in, always plausible, and it teaches the hand. |
| **Good at** | Fists, relaxed and open hands, curl variants, fan, cupping, "more or less of this" |
| **Bad at** | Exact contacts; crossed fingers (twist + spread tricks); anything the Joints layer is for |
| **Cost** | 2 days, +1 for the thumb pad. Pure math over the draft: no picking, no rendering. |

```
 Control  [ Joints | Shape● | Tips | Blend ]
 Hand     Grasp ━━━━━●━━━━━━━ 0.30    Relax ━●━━━━━━━ 0.10
          Fan   ━━●━━━━━━━━━ −1.0     Cup   ━━━●━━━━━ 0.20     [ ] Natural (neighbours follow)
 ┌─────┬────────┬──────────────────┬─────────────┬────────────────┐
 │ [ ] │ Index  │ curl ●━━━━━━━ 0  │ tuck ━━●━ .5│ knuckle ━━●━ 0°│
 │ [ ] │ Middle │ curl ━━━━━━━● 1.0│ tuck ━━━━● 1│ knuckle ━━●━ 0°│
 │ [L] │ Ring   │ curl ━━━━━━━● 1.0│ tuck ━━━━● 1│ knuckle ━━●━ 0°│  ≈
 │ [ ] │ Pinky  │ curl ━━━━━━━● 1.0│ tuck ━━━━● 1│ knuckle ━━●━ 0°│
 └─────┴────────┴──────────────────┴─────────────┴────────────────┘
 Thumb  ┌──────────────────┐  ← across · out →        (the pad is a slider pair for keyboard:
        │        ·    ●    │  ↑ bent  ↓ flat           arrows move the dot 1 step, ⇧ 5)
        └──────────────────┘
```

`[L]` is the per-digit lock toggle (drawn as an ink padlock icon); `≈` marks a finger the Shape fit only approximates.

### 3.4 Strings: tendon- and muscle-driven

**How real hands do it.** Fingers are moved by tendons that cross several joints. One pull moves a whole chain:

| Muscle (group) | What one pull does | Proposed label |
| --- | --- | --- |
| Flexor digitorum profundus | Flexes DIP + PIP + MCP | "Deep curl" |
| Flexor digitorum superficialis | Flexes PIP + MCP, not the DIP | "Shallow curl" (≈ Tuck 1) |
| Extensor digitorum (+ juncturae tendinum tying middle, ring and pinky) | Extends all; the ring finger cannot extend alone | "Straighten" |
| Lumbricals | Flex the MCP **and extend** the IP joints (intrinsic-plus) | "Beak" (≈ Knuckle) |
| Dorsal / palmar interossei | Spread / close the fingers | "Fan" |
| Thenar group (opponens, abductor pollicis brevis) | Opposes and abducts the thumb | "Oppose" |
| Flexor pollicis longus | Flexes the thumb IP | "Thumb tip" |

**Model options.**

| Option | What it is | Verdict |
| --- | --- | --- |
| Full musculotendon simulation (Sueda, Kaufman & Pai 2008; Tsang, Singh & Fiume 2005) | Tendon routing, activations solved to match motion | No: research-grade, and nothing under the glove would show it |
| Static linear tendon model | θ = θ_rest + K⁻¹ Rᵀ a: moment arms R (muscle × joint), stiffness K, non-negative activations a | Possible: a synergy model with anatomical axes and pull-only knobs |
| Enslavement matrix only | A fraction of one finger's curl leaks into its neighbours | **Yes**, folded into Shape as "Natural" |
| Strain readout | The same model scores how hard a pose is for a real hand (ring straight with middle and pinky curled = high) | **Yes**, later, as an optional readout shared by all methods |

- **How it feels:** a marionette. Very physical, and the duck beak or the tabletop hand is one string instead of eight
  numbers. **Bad:** indirect ("which string?"), and anatomy names are jargon, so the labels name effects.
- **Mapping:** a linear map from activations to angles, written as deltas from the grab like Shape.
- **Cost:** about 3 days, with tuning risk. Most of its value overlaps Shape. **Recommendation:** put Knuckle (the
  intrinsic pull) and Natural (enslavement) into Shape now. A playful *Strings* view can come later if the brand wants a
  marionette as a feature.

```
            ┌═══════════════ control bar ═══════════════┐      drag a string up = pull (curl)
            ┊        ┊          ┊          ┊        ┊          drag the bar = move the whole hand
            ┊        ┊          ┊          ┊        ┊          each string ends in a ◉ on the nail side
          thumb    index     middle      ring    pinky
   [ Deep curl ━━●━━ ] [ Beak ━●━━━ ] [ Fan ━━━●━ ] [ Oppose ━●━━━ ]    strain: low ▮▯▯▯
```

### 3.5 Blend: pose blending and a blend pad

**How it works.** Poses are points on a 2D pad. Moving a puck mixes them. This is a blend space in Unity or Unreal
terms, the "adverb" space of Rose, Cohen and Bodenheimer, and Clip Studio's open/close triangle.

**Blend in angle space.** The draft's own representation is angle triples. `JOINT_LIMITS` are boxes, so **any convex
mix of in-limit poses stays in limits**. No quaternion decoding is needed, which avoids the fold at flex > 90° that doc
03 found. Facing is not blended by default; an option blends it as a quaternion nlerp decoded near the draft's root.

| Weighting | Exact at the poses | Smooth | Overshoot | Notes |
| --- | --- | --- | --- | --- |
| Bilinear (4 corners) | Yes | C⁰ | No | Simplest; fixed square layout. **Prototype.** |
| Barycentric over a triangulation | Yes | C⁰ (creases) | No | Free placement; needs Delaunay |
| Inverse distance weighting | Yes | Flat spots at the poses | No | Trivial; feels sticky |
| Gradient band (Unity's 2D freeform, Johansen) | Yes | Good | No | Proven for free layouts. **Later.** |
| RBF (Rose et al. 1998) | Yes | Smooth | Can overshoot (clamp) | Best for many poses, more tuning |

**Masks and stamps.** Per-digit locks (the same locks as everywhere) keep fingers out of the blend, as with Clip
Studio's *Lock finger*. **Stamp**: drop a pose thumbnail onto a finger in the view, or pick "From pose…" in a digit's
menu, to copy just that digit's joints. A 1D "Mix toward ⟨pose⟩" slider is the smallest useful blend and could ship
first.

| | |
| --- | --- |
| **How it feels** | Browsing and mixing: fast exploration of in-betweens and families (pointing variants, loose vs tight fists) |
| **Good at** | Variations of what exists; relaxed in-betweens; building a family from two good poses |
| **Bad at** | New shapes; contacts break in between (an OK sign at 50 % no longer touches); it is only as good as the library |
| **Cost** | 2 days for the pad, the corner pickers and the masks; +1 for stamping |

```
 Splayed  ┌─────────────────────────┐  Pointer        corners: pick any pose (thumbnail menu)
   [img]  │                         │  [img]          puck: drag; arrows move it 2 %, ⇧ 10 %
          │              ●          │                 readout: Splayed 12 % · Pointer 58 % ·
          │                         │                          Fist 9 % · Pinched 21 %
   [img]  │                         │  [img]
 Fist     └─────────────────────────┘  Pinched
 Blend    [x] Thumb [x] Index [x] Middle [x] Ring [x] Pinky   [ ] Facing
```

### 3.6 Puppet: physics puppeteering

**How it works.** Every joint is a damped spring toward the draft at the grab. The dragged fingertip is pulled toward
the pointer by another spring, whose force becomes joint torques through the Jacobian transpose. `Ragdoll.js` already
does this with its levers from the live skeleton. Neighbours follow through enslavement springs. On release the hand
settles, and **Keep** commits the settled pose to the draft (one undo step), while **Spring back** returns it (a
"jiggle test"). If Puppet ever needs contacts (fingers pressing on each other or on the palm), position-based dynamics
(Müller et al.) or XPBD (Macklin et al., stiffness independent of the iteration count) would replace the springs.

- **Reuse:** the Ragdoll integrator. It runs a fixed 240 Hz substep with per-joint flex and spread springs, bounded
  drives, clamping and sleep. Change its rest to the draft and its drive from the pointer's inertial force to a tip
  spring.
- **How it feels:** alive and playful, with organic imperfection; poses are found by play. A recorded take is an emote
  clip (doc 03's timeline).
- **Good at:** relaxed, lifelike hands; finding poses by play. **Bad at:** precision; results depend on how the drag was
  made; lag.
- **Cost:** 3 days.

```
   ◉──── ─ ─ ─ ─ ─ ● pointer      rubber band: a thin ink line from the grabbed tip to the pointer
  /                               neighbours sway; release → settles in ~0.6 s
 ‖  [ Keep ]  [ Spring back ]  stiffness ━━●━━  neighbours ━●━━━
```

### 3.7 Capture: gesture from landmarks

The hand tracker itself belongs to the hand-tracking analysis. Here we only cover how its output becomes a draft.
MediaPipe's Hand Landmarker (`@mediapipe/tasks-vision`) gives 21 landmarks per hand, both normalised to the image and
in world metres. WebXR Hand Input gives 25 joints.

| Retargeting | How | Strength | Weakness |
| --- | --- | --- | --- |
| A. Angle transfer (Kalidokit-style) | Bone directions → our angles | Simple, fast, live | The glove's proportions (short thumb, thick fingers) break contacts: a tracked OK sign shows a gap |
| B. Contact-preserving IK (recommended for Capture) | A, then where the tracked hand shows a contact (thumb–index tips closer than ~15 % of hand length), run the Tips pinch solve | Keeps the *meaning* of the gesture | One more step; it depends on the Tips solver |

Pipeline:

1. **Palm frame** from landmarks 0 (wrist), 5 (index MCP), 9 (middle MCP) and 17 (pinky MCP) → facing `root`.
2. **Fingers:** directions of MCP→PIP→DIP→TIP in the palm frame → MCP flex and spread (minus the bind splay), PIP and
   DIP flex.
3. **Thumb:** DLS matching the three thumb segment directions, because our thumb's bind frame (the thenar) differs from
   the landmarks' CMC.
4. **Clean up:** clamp to the limits, smooth with a 1€ filter (Casiez et al.) while live, and optionally project onto
   the Shape model to remove noise.
5. **Mirror:** a left hand (or a mirrored selfie image) is flipped in X into a right-hand pose.
6. **Freeze:** hold still for ~0.8 s, or a 3-2-1 countdown, because the user's hands are busy; then write the draft as
   one undo step.

- **How it feels:** "show it, don't tell it." The fastest route for any gesture the user can make.
- **Bad at:** noise, occlusion (a fist seen from behind), camera permission, and the thumb, the weakest landmark chain.
- **Cost:** 2–3 days for retargeting once landmarks arrive. The camera UI belongs to the hand-tracking work.
- **Privacy:** frames never leave the page, and the camera starts only on a click.

```
 ┌ camera ─────────────┐   [● Live]  [ Capture (hold still) ]  [ Mirror ]
 │   (video, skeleton  │   contacts: thumb–index ✓ (kept by IK)
 │    overlay in ink)  │   confidence ▮▮▮▯
 └─────────────────────┘
```

### 3.8 Direct manipulation in the viewport

The handles are the visible face of Tips and Puppet. Several are useful with other methods too, and the palm disc with
every method:

| Handle | Where | Drag does | Modifiers / alternatives | Methods |
| --- | --- | --- | --- | --- |
| Tip dot ◉ | `<digit>_tip` (skinned) | Tip IK, projected | ⇧ depth; wheel = Curl; Esc cancels | Tips, Puppet |
| Pinch ⊕ | `pinch` | Two-chain pinch | — | Tips |
| Knuckle bar | Across the four `<finger>_knuckle` markers | Vertical = Knuckle, horizontal = Fan | Alt: one finger | Shape, Tips |
| Finger body | Hover a finger's surface (part id) | — | Wheel = that finger's Curl; ⇧ wheel = its Spread | Shape, Tips |
| Palm disc | `back_center` / `palm_center` | ArcBall turn of the facing (Shoemake) | ⇧ = constrained to one axis | All (facing is common) |
| Thumb joystick | Beside `thumb_knuckle` | The Thumb pad in the view | — | Shape, Tips |
| Curl path | Dotted ink arc of the hovered finger's Curl (0 … 1.15 at its Knuckle and Spread) | — (it shows where the tip can go) | — | Tips |

Mechanics, all existing patterns:

- Handles live in `app.overlayScene` (main view only), drawn like `BoneDisplay`: white with ink edges, polish when hot.
- Picking projects the markers per view through `app.views`, so a drag can start in a tile (depth), even though tiles do
  not draw the overlay. A hover dot in the DOM marks the handle there.
- `poseController.holdLayout()` holds the layout during a drag. Orbit is off only while a handle is pressed. The hand
  cursor shows its *pinch & drag* pose during any drag, so it visibly pinches the fingertip it moves.
- Picking order: the method's handles, then the rings of the selected joint, then the bones.
- Keyboard path: the method panel lists its handles as buttons ("Index tip" …). Focus one, then use the arrows to nudge
  the target 1 u (⇧ 5 u) and PageUp/PageDown for depth. A polite live region reports "reach 92 %".

## 4. Comparison

Scores run from ●○○ (weak) to ●●● (strong). Cost is in person-days to a useful prototype.

| Method | Intent match | Plausible by default | Precision | Contacts | Rough-in speed | Predictable | Keyboard | Cost | Risk |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Joints (FK) | ●○○ | ●○○ | ●●● | ●○○ | ●○○ | ●●● | ●●● | 0 | none |
| **Shape** | ●●● | ●●● | ●●○ (deltas keep detail) | ●○○ | ●●● | ●●● | ●●● | 2–3 | low |
| **Tips** | ●●● | ●●○ | ●●○ | ●●● | ●●○ | ●●○ | ●●○ (nudge) | 3–4 (+2–3) | depth in front views; thumb reach |
| **Blend** | ●●○ | ●●● (if the library is) | ●○○ | ●○○ | ●●● | ●●● | ●●● | 2–3 | contacts break mid-blend |
| Puppet | ●●○ | ●●● | ●○○ | ●○○ | ●●○ | ●○○ | ●○○ | 3 | tuning, feel |
| Strings | ●●○ | ●●● | ●○○ | ●○○ | ●●○ | ●●● | ●●● | 3 | jargon, overlap with Shape |
| Capture | ●●● (for gestures you can make) | ●●○ | ●○○ | ●●○ (with IK) | ●●● | ●○○ | ●○○ | 2–3 after tracking | camera, noise |

## 5. The "Control method" switch

### 5.1 Principles

1. **One source of truth: the draft.** `{ root, joints: { name: [flex, spread, twist] }, hotspot }`, as today. The pose
   file format, Copy JSON, unsaved drafts per pose, thumbnails and emotes are untouched. No method stores hidden state in
   a pose file.
2. **Lenses, not data modes.** Switching changes which controls are shown and which handles are active, never an angle.
   A method `sync`s (fits) from the draft when shown and whenever the draft changes elsewhere.
3. **Deltas from the grab.** Each gesture writes `D₀ + change`, so nothing outside the method's model is lost, and a
   gesture moved back to its start restores the draft exactly.
4. **Shared services.** Finger locks, undo/redo, limits (hard, as with the sliders; no soft overshoot, which is for
   emotes), hold-layout, Escape-to-cancel and the ragdoll lock are the same for every method.
5. **The exact layer is always one look away.** A collapsed *Joint values* disclosure under every method shows the live
   sliders. The bone rings stay usable in every method as the precision layer, with picking priority below the method's
   handles.

### 5.2 UI

It reuses the panel's segmented control (`.bb-seg`, as in *Camera view*) as a single-choice group with `aria-pressed`
buttons. Only implemented methods are listed.

```
┌ Edit pose · Pointer ───────────────────────────────────── edited ┐
│ Hotspot  [ Index tip                ▾ ]                          │
│ Facing   pitch ━━━━●━━━ 22   yaw ━━●━━━━ 3   roll ━━━●━━ −4       │
│ Control  [ Joints | Shape | Tips | Blend ]          ↶ Undo  ↷    │
│ ──────────────────────────────────────────────────────────────── │
│   (the chosen method's controls, §3)                             │
│ ▸ Joint values · 51                                              │
│ [ Copy pose JSON ]  [ Revert ]                                   │
└──────────────────────────────────────────────────────────────────┘
```

- **Default:** Joints, so the first visit holds no surprise. `settings.controlMethod` (`joints | shape | tips |
  blend`) is a key in `DEFAULT_SETTINGS` with a URL parameter `control=`, parsed like `bones=`. Like the other
  settings, it is not persisted across reloads.
- **Key binding:** none by default. Keys 1–9, the arrows, B S D A Q U N and Esc are taken (open question).
- **Ragdoll on:** the method body is disabled with the existing hint, and handles are hidden, as the joint sliders and
  rings are now.
- **An emote playing:** a gesture's first write goes through `app.setPose`, which already fades a running clip.

### 5.3 Module contract

New code goes in its own modules, mounted with one line. Edits to shared files are append-only.

```js
// src/control/<id>.js — one file per method; src/control/index.js holds the order.
export default {
  id: 'shape',
  label: 'Shape',
  description: 'Curl, tuck and fan whole fingers',
  /** Build the method's panel body and (optionally) its viewport handles. */
  mount(ctx) {
    // ctx = { app, editor, skeleton, locks, model (fingerModel.js), solver (ik.js) }
    return {
      el,                 // HTMLElement shown under the switch
      handles: null,      // THREE.Object3D for app.overlayScene, or null
      sync(draft) {},     // re-fit the method's parameters from the draft (no write)
      setActive(on) {},   // shown / hidden: attach or detach handles and listeners
      dispose() {},
    };
  },
};

// Additions to PoseEditor (append-only; today's setJoint keeps working):
editor.setJoints({ index_mcp: [80, -13, 0], … }, { edited: true }); // batch: clamp each, one app.setPose
const g = editor.beginGesture('Curl ring');   // snapshot the draft, hold layout, open an undo step
g.end();  g.cancel();                         // cancel restores the snapshot (Escape)
editor.locks;                                 // Set of digits no method may change ('thumb', 'index', …)
editor.onDraft((draft, source) => {});        // after any write (slider, ring, method, revert, pose switch)
editor.undo();  editor.redo();                // ⌘Z / ⇧⌘Z while the panel or the stage has focus
```

Files:

| File | Contents |
| --- | --- |
| `src/ui/ControlMethodPanel.js` | The switch, the method host, the *Joint values* disclosure; mounted from `PoseEditor` or mountUI in one line |
| `src/control/fingerModel.js` | Curl / Tuck / Knuckle / Fan / thumb pad ↔ angles, and the per-finger fit (shared by Shape, Tips, Capture) |
| `src/control/ik.js` | The coupled curl solve; DLS (projected and 3D targets, priors, limits); pinch |
| `src/control/shape.js`, `tips.js`, `blend.js` | The methods |
| `src/render/ControlHandles.js` | Overlay dots, the curl path, the pinch handle (like `BoneDisplay`) |

### 5.4 Interplay with the rest of the app

| Situation | Behaviour |
| --- | --- |
| Pose switch (buttons, keys, code) | The editor parks or restores drafts as today; the active method `sync`s from the new draft |
| Revert | The draft is reloaded; the method re-syncs; the undo history is kept (Revert itself is undoable) |
| Joint ring or slider edit | `onDraft` → the method re-fits (Shape shows `≈` where its fit misses) |
| Ragdoll (Esc) | Methods disabled; a gesture in progress ends (what was done stays) |
| Hand cursor, helping hand | Unaffected: they mirror or own poses. The cursor's drag context shows *pinch & drag* while a handle is dragged. |
| Reduced motion | No change: methods write instantly; Puppet settles at once and commits |
| Headless shots | `control=` with the panel shown (`shot.mjs --ui`) shows a method's panel; a `handles=1` URL flag (like `bones=1`) shows its viewport handles |

## 6. Prototype brief: Shape and the switch first, then Tips

**Step 1: plumbing.** Add `setJoints`, gestures, locks, `onDraft` and undo to `PoseEditor`, and the switch with Joints as
its first method (today's sliders, unchanged).

**Step 2: Shape.** Add `fingerModel.js` with the curves of §3.3 and the fit, and `shape.js`. Acceptance:

- Switching methods without touching anything leaves the draft bit-identical (`JSON.stringify` equal) for all 30 poses.
- Moving any Shape slider and back restores the draft exactly; Escape mid-drag restores it too.
- Fit + write of each library pose through Curl/Tuck/Knuckle stays within 10° for all 120 fingers (the §1.2 figure),
  checked by a node script like `check:rig`.
- Grasp 0 → 1 from the rest pose gives a fist that reads as the Fist pose (side-by-side shots front and three-quarter);
  no fingertip inside the palm (eyeball, until the contact validator exists).
- No console errors; `npm run check:rig` and `npx vite build` pass; the shots of the panel at desktop and phone widths
  are read.

**Step 3: Tips (fingers).** Add `ik.js` (coupled curl solve + DLS), `ControlHandles.js` and `tips.js`. Acceptance:

- A reachable 3D target is hit within 0.5 u; an unreachable one gives the nearest reachable pose; never outside
  `JOINT_LIMITS`; deterministic; no NaN at a straight finger (singularity: DLS damping).
- A projected drag of the index tip downward in the front view of the rest pose curls the index (MCP and PIP both
  increase), and does not hyperextend it.
- Solver CPU ≤ 0.1 ms per pointer move, measured; the frame is then dominated by skinning, as today.
- A real-mouse sequence with `scripts/pointer.mjs` (hover a tip, drag, release, Escape) passes with screenshots read.

## 7. Phased plan

| Phase | Scope | Exit criteria | Estimate |
| --- | --- | --- | --- |
| 0 | Editor services: `setJoints`, gestures, undo/redo, locks, `onDraft`; the switch with Joints | Today's behaviour unchanged; undo works for sliders and rings | 1.5–2 d |
| 1 | **Shape**: finger model, fit, panel, Natural toggle, Thumb pad | §6 step 2 checks | 2–3 d |
| 2 | **Tips (fingers)**: coupled solve, projected DLS, tip handles, curl path, wheel-to-curl | §6 step 3 checks | 3–4 d |
| 3 | Tips for the thumb and pinch; dragging in the tiles; ArcBall palm disc; knuckle bar | An OK sign and a pinch authored in under a minute each; out-of-reach feedback | 2–3 d |
| 4 | **Blend**: corner pad (bilinear), masks, Mix-toward slider, finger stamp | Four-corner pad over any four poses; locked fingers untouched | 2–3 d |
| 5 | Puppet (Ragdoll integrator reuse), Keep / Spring back | Settles in < 1 s, commits as one undo step | 3 d |
| 6 | Capture: retarget landmarks (A + contact IK), freeze, mirror (after the hand-tracking work) | A tracked OK sign lands as a touching OK sign | 2–3 d |
| 7 | Strings view and the strain readout (optional) | Owner decides after phases 1–4 | 3 d |

## 8. Open questions

1. **Default method.** Joints (no surprise) or Shape (friendlier) on the first visit?
2. **Vocabulary.** "Curl / Tuck / Knuckle / Fan" in the UI, with MCP, PIP and DIP only in tooltips? Or anatomy terms
   for the power users who read pose files?
3. **Natural coupling.** Enslavement off by default (crisp icons) or on (lifelike)? Per method?
4. **Saving method parameters.** Should a pose file ever carry Shape parameters (e.g. `shape: { curl: … }`) for
   re-editing, or do angles stay the only truth (recommended: angles only, re-fit on load)?
5. **Undo scope.** One history per pose (with the unsaved drafts) or one global history?
6. **Tiles as depth editors.** A click on a tile swaps the view today. Is a drag that starts on a handle inside a tile
   acceptable, with clicks elsewhere still swapping?
7. **Thumb reach.** Tips will expose the short thumb all the time. Do we accept "out of reach" feedback, or revisit the
   thumb's proportions (the cross-cutting question in `docs/research/README.md`)?
8. **Left hand.** Methods edit the right-hand draft and left-hand sprites mirror it. Two-hand emotes may want to author
   the helper's hand directly. Is that the same editor with a hand selector?
9. **Camera for Capture.** Is a camera permission acceptable in the configurator, or must Capture work from an uploaded
   photo?
10. **A keyboard shortcut for the switch.** Which key, given the ones already taken?

## Sources

Hand synergies and coupling

- Santello, Flanders, Soechting, "Postural Hand Synergies for Tool Use", *J. Neurosci.* 18(23), 1998:
  https://pmc.ncbi.nlm.nih.gov/articles/PMC6793309
- Ciocarlie, Allen, "Hand Posture Subspaces for Dexterous Robotic Grasping", *IJRR*, 2009:
  https://journals.sagepub.com/doi/10.1177/0278364909105606 · IROS 2007 version:
  https://www.cs.columbia.edu/~allen/PAPERS/iros2007ciocarlie.pdf
- Rijpkema, Girard, "Computer Animation of Knowledge-Based Human Grasping", SIGGRAPH 1991:
  https://history.siggraph.org/?p=120603
- The DIP ≈ ⅔ PIP intra-finger constraint (Lin, Wu & Huang, "Modeling the constraints of human hand motion", 2000, as
  used in later hand-pose estimation models), e.g. the ICCV 2015 supplementary:
  https://engineering.purdue.edu/cdesign/wp/wp-content/uploads/2015/08/iccv_2015_hand_pose_estimation_supp.pdf
- A measured DIP/PIP coupling ratio that changes with object size: https://pmc.ncbi.nlm.nih.gov/articles/PMC6339738
- van Zwieten et al. 2018, lateral extensor slips gliding during PIP flexion (the mechanism of the coupling):
  https://documentserver.uhasselt.be/handle/1942/25976
- Häger-Ross, Schieber, "Quantifying the Independence of Human Finger Movements", *J. Neurosci.* 20(22), 2000:
  https://www.jneurosci.org/content/jneuro/20/22/8542.full.pdf

Inverse kinematics

- Aristidou, Lasenby, "FABRIK: A fast, iterative solver for the Inverse Kinematics problem", *Graphical Models* 73(5),
  2011: https://www.andreasaristidou.com/FABRIK · "Extending FABRIK with model constraints", *CAVW* 27(1), 2016:
  https://gnosis.library.ucy.ac.cy/handle/7/53579 · Hand tracking with physiological constraints:
  https://andreasaristidou.com/handTracking
- Kenwright, "Inverse Kinematics – Cyclic Coordinate Descent (CCD)", *J. Graphics Tools* 16(4), 2012:
  https://ftp.math.utah.edu/pub/tex/bib/idx/jgraphtools/16/4/177-217.html
- three.js `CCDIKSolver` addon: https://threejs.org/docs/pages/CCDIKSolver.html
- Buss, "Introduction to Inverse Kinematics with Jacobian Transpose, Pseudoinverse and Damped Least Squares methods":
  https://mathweb.ucsd.edu/~sbuss/ResearchWeb/ikmethods/iksurvey.pdf · Buss & Kim, selectively damped least squares:
  https://mathweb.ucsd.edu/~sbuss/ResearchWeb/ikmethods/SdlsPaper.pdf

Tendons and muscles

- Sueda, Kaufman, Pai, "Musculotendon Simulation for Hand Animation", SIGGRAPH 2008:
  https://www.cs.ubc.ca/labs/sensorimotor/projects/hands_sig08
- Tsang, Singh, Fiume, "Helping Hand: An Anatomically Accurate Inverse Dynamics Solution for Unconstrained Hand Motion",
  SCA 2005: https://diglib.eg.org/handle/10.2312/SCA.SCA05.319-328
- Valero-Cuevas et al., "The tendon network of the fingers performs anatomical computation at a macroscopic scale",
  *IEEE TBME*, 2007: https://pubmed.ncbi.nlm.nih.gov/17549909
- Lumbricals (MCP flexion with IP extension): https://en.wikipedia.org/wiki/Lumbricals_of_the_hand

Blending, physics, input

- Rose, Cohen, Bodenheimer, "Verbs and Adverbs: Multidimensional Motion Interpolation", *IEEE CG&A* 18(5), 1998:
  https://eecs.vuse.vanderbilt.edu/People/bobbyb/pubs/VandAdv98.pdf
- Unity 2D blending (freeform cartesian / directional): https://docs.unity3d.com/Manual/BlendTree-2DBlending.html ·
  Johansen's thesis (gradient band interpolation): http://runevision.com/thesis/
- Müller et al., "Position Based Dynamics": https://alecjacobson.com/seminar/mueller-et-al-2007.pdf · Macklin, Müller,
  Chentanez, "XPBD", MIG 2016 (as summarised in DiffXPBD: https://arxiv.org/pdf/2301.01396)
- Shoemake, "ARCBALL", Graphics Interface 1992: https://graphicsinterface.org/wp-content/uploads/gi1992-18.pdf
- Casiez, Roussel, Vogel, "1€ Filter", CHI 2012: https://hal.archives-ouvertes.fr/hal-00670496

Tools and precedents

- MediaPipe Hand Landmarker for the web:
  https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js
- WebXR Hand Input Module: https://www.w3.org/TR/webxr-hand-input/
- Kalidokit (landmarks → rig rotations): https://npmjs.com/package/kalidokit
- SteamVR skeletal summary (finger curl and splay):
  https://javadoc.lwjgl.org/org/lwjgl/openvr/VRSkeletalSummaryData.html
- Meta Interaction SDK hand pose detection (curl, flexion, abduction, opposition):
  https://developer.oculus.com/documentation/unity/unity-isdk-hand-pose-detection
- Clip Studio Paint hand controller and Lock finger: https://tips.clip-studio.com/q/articles/7618 · 3D hand models:
  https://help.clip-studio.com/en-us/manual_en/660_3d/3D_Hand_Models.htm
- Blender Rigify finger rigs (master control bends through scale):
  https://docs.blender.org/manual/en/dev/addons/rigify/rig_types/limbs.html
- Cascadeur AutoPosing (a few controllers drive the whole pose): https://cascadeur.com/help/tools/animation_tools/autoposing
  · https://80.lv/articles/autoposing-in-cascadeur-neural-network-nesting
