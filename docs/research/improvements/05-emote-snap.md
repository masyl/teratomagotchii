# 05 · "Snap" emote: 12 variations

> Future-improvement analysis. It is designed against the shared emote baseline and the contracts in
> `docs/ARCHITECTURE.md`; nothing here is implemented. Every handshape below was solved and then
> collision-checked against the `spec.js` geometry (segment radii, palm rounded box). They were
> rendered on the capsule rig in `shots/research-snap/` (§9). Notation follows 04 (bye-bye) so the
> emote docs line up.

## Summary and recommendation

- **A snap is a cut, not a tween.** The real release takes **7.1 ± 3.4 ms**, less than half of one
  60 fps frame (16.7 ms) ([Acharya et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8596009)).
  Draw it the same way: one frame LOADED, the next frame STRUCK, with ink burst ticks on the strike
  frame. Do not smear. The 3D outline has no temporal term, so overlays carry the speed.
- **Measured on the rig: joint slerp between LOADED and STRUCK drives the thumb through the middle
  fingertip by 2.8 u.** The strike key must be a `hold` (step), with the pre-strike frame guaranteed
  on screen. Every other segment was checked and stays within contact tolerance (§4). So the
  PoseController's slerp works as the per-segment interpolator. Its single eased transition is not
  enough on its own.
- **Stage it in profile.** From the back (pointer facing, yaw 0, and up to yaw 45), the thumb–middle
  loop is hidden behind the palm. It starts to read at yaw 60 and is clearest from 75 to 105. The
  stage facing is `[0, 100, 12]`.
- **Default: #1 "Crisp" on the Pointer base, 0.80 s, strike at 0.333 s (frame 20 at 60 fps).** It
  turns to profile, cocks, holds the squeeze for 4 frames, pops, follows through and returns. It draws
  5 burst ticks and no ring. Rings mean "something happened at the hotspot" (Tap semantics), so they
  are reserved for emotes that fire an event.
- **Ship first:** #1 Crisp, #11 Snap-click (the snap *is* the click in cursor mode) and #2 Double.
  These three test everything the other nine need: step keys, frame-exact events, the contact
  anchor, the burst overlay and cursor `pin`.
- **The rig needs no new bones.** It does need these: snap handshapes authored as pose JSON (8
  shapes, §3), a pose-path linter in the editor, an index rule, an UNWRAP entry for wrapped-thumb
  bases, and a `contact` overlay anchor. Contact needs a deep middle hook (MCP 86°) because the rig's
  thumb tip reaches only y ≈ 57 u, below the middle MCP line at 61 u.

---

## 1. Research: what a snap is

**Mechanics.** Sources: [Acharya, Challita, Ilton, Bhamla, *J. R. Soc. Interface* 2021, doi
10.1098/rsif.2021.0672](https://pmc.ncbi.nlm.nih.gov/articles/PMC8596009),
[Georgia Tech](https://chbe.gatech.edu/news/2021/11/oh-snap-record-breaking-motion-our-fingertips),
[Science News](https://www.sciencenews.org/article/finger-snap-physics-new-high-speed-video-thanos)
and [WSU Ask Dr. Universe](https://askdruniverse.wsu.edu/2021/06/11/make-noise-snap-fingers/).

| Phase | Real hand (measured) | What we draw | Rig key |
|---|---|---|---|
| Load | Middle pad pressed on thumb pad; energy stored "in the deformation of elastic components of the hand and forearm"; peak contact force **75 ± 6 N** | Thumb IP pushed back (−25°), middle DIP pushed back (−10°), wrist cocked away from the palm | COCK → LOADED |
| Latch | Skin friction is the latch, and it has to be tuned: lubricated pads or metal thimbles snap far worse (thimbles cut force about 3.8×) | A hold of at least 4 frames, with an optional 1° tremble on long holds | LOADED hold |
| Unlatch | **1.9 ± 0.2 ms**; it "begins with the thumb moving laterally" and the middle "quickly sliding past the thumb" | Nothing at normal speed. In slow-mo, the thumb slides out first | SLIDE → SLIP (slow-mo only) |
| Strike | The middle sweeps **53.5 ± 6.7°** in **7.1 ± 3.4 ms**; peak 7,800 °/s and 1.6 × 10⁶ °/s², the fastest human angular acceleration measured | One-frame cut | LOADED ─hold→ STRUCK |
| Sound | The impact on the palm "generates weak shock waves", like a clap; the sound happens "when the middle finger hits the palm area at the base of the thumb" (WSU) | Burst ticks. For readability they anchor at the thumb–middle **contact**, not at the hidden palm impact | `strike` event |
| Stop | Deceleration 1.8 × 10⁶ °/s², an instant stop | Tiny rebound: middle PIP −5°, thumb overshoots outward | STRUCK → ST+ |

**Cartoon staging.** Long anticipation and then an instant release is what makes an action "snap"
([AWN Toon Institute, anticipation](https://www.awn.com/tooninstitute/lessonplan/anticipation.htm)).
Smears are the classic way to show speed between keys ([Smear frame](https://en.wikipedia.org/wiki/Smear_frame)).
A 3D mesh with a jump-flood outline cannot smear without a dedicated deformer, so the speed goes
into comic marks: radial "emanata" and "agitrons" for vibration
([Lexicon of Comicana](https://en.wikipedia.org/wiki/The_Lexicon_of_Comicana)). In the brand's terms
that means burst ticks, motion arcs like the mark's, and cobalt rings like the Tap card.

**Culture.** Sources: [Finger snapping](https://en.wikipedia.org/wiki/Finger_snapping),
[OUP on West Side Story](https://blog.oup.com/2009/11/west-side-story/),
[The National, "The new etiquette"](https://www.thenationalnews.com/the-new-etiquette-1.439663),
[Emojipedia 🫰](https://emojipedia.org/hand-with-index-finger-and-thumb-crossed) and
[Unicode L2/19-327](https://www.unicode.org/L2/L2019/19327-thumb-index-crossed.pdf).

| Use | Reads as | Risk | Variant |
|---|---|---|---|
| Rhythm (Greek dance; jazz; the Jets in *West Side Story*, where Robbins had them snap thumb against index) | Cool, on the beat | low | #8 Beat |
| Applause substitute (poetry slams, conferences: "less disruptive than clapping") | Agreement, "yes!" | low | #1, #2 |
| "Got it / you got it" | Confident acknowledgement | low; the finger-gun follow-up can read as a gun | #3 |
| Summoning a person (waiter, staff) | Rude beckoning in most Western and Gulf settings (The National); a single Tanzanian anecdote says otherwise | **high if aimed at the user** | #5 is aimed only at machines and jobs |
| "Sassy" diva snaps, often in rapid succession | Attitude; rooted in Black American gay subcultures | med (appropriation if used for comedy) | Not designed; avoid "Z-snap" choreography |
| Pop culture: Thanos, Roy Mustang (*Fullmetal Alchemist*) | Power: things vanish or ignite | IP; keep the homage generic | #7 |
| Persian *beshkan* (two-handed, louder) | Celebration, dance | Needs a second hand | Later (§10) |
| Emoji | There is **no snap emoji**. 🫰 U+1FAF0 (Unicode 14.0) was proposed for money and love, and CLDR later added the search keyword "snap" | n/a | Glyph `🫰` for the emote menu |

---

## 2. Format: the baseline plus what this doc adds

**Baseline, used as-is.** An emote starts from the current base pose. It animates `facing` and every
joint `[flex, spread, twist]`, plus `root` (offset in u, plus rotation about a pivot, here the `wrist`
at the hand-frame origin). It returns exactly to the base pose and can carry ink overlays, hotspot
events and a loop flag. It is interruptible and coexists with cursor mode.

**Additions shared with 04** (the concept doc, 03, decides on them): A1 absolute shapes blended by a
weight `w`, A2 camera-frame `root.rot`, A4 named pivots, A7 `scale` channel, A9 overlay `layer:
front|behind`, A11 cursor policy (`pin` for snaps), A12 `still` frame, A13 `loop: {from, to}`.

**Additions the snap needs on top of those:**

| # | Addition | Why (evidence) |
|---|---|---|
| S1 | **`hold` keys** (a step: the value jumps at the key time) on hand, rot and offset tracks. 04 already lists `hold`; snaps make it mandatory. | LOADED→STRUCK slerp passes the thumb 2.8 u through the middle tip at t 0.45; LOADED→SLIP passes 1.7 u through (§4) |
| S2 | **`mustShow: true`** on the pre-strike key: the player renders at least one frame of it before any later `hold` key fires, even after a dropped frame or at 30 fps. That can delay the strike by one frame. | Without the loaded frame there is no cause, only an effect |
| S3 | **Events fire on crossing**: once, at the first rendered frame with `t ≥ t_event`, even when frames are skipped. An interrupt **before** `t_strike − 0.05 s` cancels and fires nothing. After that the strike is **atomic**: render STRUCK and fire, then decay. | A click must never double-fire or vanish. A strike cancelled mid-squeeze would read as a fizzle. |
| S4 | **`'base'` token per joint or facing** inside a shape ("keep the base pose's value"). | The index stays at base, so Pointer's hotspot never drifts. With a relaxed index it drifts 15 u, which in profile view becomes 15 u on screen (§3). |
| S5 | **Overlay anchor `contact: [markerA, markerB], at: t`**: the midpoint of two markers sampled at time `t`, then frozen in screen space (it follows the base layout, as in 04 A9). | At the strike frame the contact no longer exists, so sample at the last LOADED frame |
| S6 | **Pose-path linter** in the pose editor and in CI. For each segment, slerp at ≥ 20 steps and measure round-cone distances from `spec.js`. Flag thumb↔finger overlap > 1.5 u unless the segment is a `hold`. | It found every collision in §4. The check is about 60 lines, and the method is in §9. |
| S7 | **Joints never use back/elastic easing**; overshoot is an explicit key (ST+). `back(s)` is allowed only on `rot`, `off` and `scale`. | Back-eased thumb overshoot toward the index collides (−2.0 u); the outward overshoot is clean (+0.8 u) |
| S8 | **`end: 'base'` with hidden swaps**: while `scale = 0` (A7), joints and facing may jump freely. | Teleport (#9) switches handshape while invisible, so there is no path to check |

**Table notation (as in 04).** One row is one key time. `·` means no key on that channel. `ease` is
the curve *into* the row: `sine` sineInOut, `qOut` quadOut, `cIO` cubicInOut, `qIn` quadIn, `lin`,
`back(s)` backOut (root channels only), `hold` step. `f60` is the frame index at 60 fps.
`hand` is an absolute shape (§3) at `w = 1`; the first and last rows are the base (`B`, `w = 0`).
`rot` is `root.rot` Δ about the **wrist** pivot, in degrees on camera axes: `r` is roll, + is
counter-clockwise on screen. `off` is `root.offset` Δ [x, y] in u, screen axes. `facing` is absolute:

| Facing | `[pitch, yaw, roll]` | Why |
|---|---|---|
| `Fs` stage | `[0, 100, 12]` | Radial side to the camera with a sliver of palm; the thumb–middle loop is in silhouette; tilted counter-clockwise like the mark (−14° in SVG) |
| `Fc` cursor | `[0, 80, 8]` | Smallest turn that still shows the loop (yaw 45 hides it); index stays upright |
| `Fl` lazy | `[0, 70, 20]` | Less turn, more slouch |
| `Fg` gun → right | `[0, 0, −80]` | Back to the camera, index aims screen-right, thumb up (rendered: k7) |
| `Fg′` gun → left | `[0, 180, 80]` | Palm to the camera, index aims screen-left, thumb up |
| `Fb` | the base pose's own facing | |

In stage view the palm faces screen-left. So **`r−` cocks the wrist back (extension)** and **`r+` whips
toward the palm (flexion)**: anticipation runs opposite to the action.

---

## 3. Snap handshapes (absolute joints, validated)

Author these as ordinary pose JSON in the pose editor (ids `snap.*`, `root` omitted) so the emote
references them by id. Shared by every shape except UNWRAP: `ring_mcp [78,4,0]`, `ring_pip [95,0,0]`,
`ring_dip [40,0,0]`, `pinky_mcp [78,10,0]`, `pinky_pip [95,0,0]`, `pinky_dip [40,0,0]`. Once the launch
`fist` is authored, reuse its ring and pinky curl.

| Shape | `thumb_cmc` | `thumb_mcp` | `thumb_ip` | `middle_mcp` | `middle_pip` | `middle_dip` | `index_*` |
|---|---|---|---|---|---|---|---|
| **COCK** (set) | [50,−30,−50] | [0,−15,−18] | [−10,−10,−13] | [50,−3,0] | [40,−3,5] | [0,3,5] | base |
| **LOADED** | [50,−30,−50] | [0,−15,−18] | **[−25,−10,−13]** | **[86,−5,0]** | [75,−5,10] | **[−10,5,10]** | base |
| **SLIDE** (slow-mo) | [50,−18,−45] | [0,−10,−14] | [−18,−5,−8] | [86,−5,0] | [78,−5,10] | [0,5,10] | base |
| **SLIP** (optional, 1 frame) | [45,−10,−40] | [0,−5,−10] | [−10,0,0] | [86,−4,0] | [95,−3,6] | [30,3,6] | base |
| **STRUCK** | [20,−25,−20] | [10,0,0] | [5,0,0] | [80,−2,0] | [100,0,0] | [50,0,0] | base |
| **ST+** (overshoot) | [15,−18,−20] | [5,0,0] | [0,0,0] | [80,−2,0] | [95,0,0] | [50,0,0] | base |
| **GUN** | [5,25,0] | [0,0,0] | [0,0,0] | [80,−2,0] | [100,0,0] | [50,0,0] | mcp [0,−4,0], pip/dip 0 |
| **FLOP** (fizzle) | [45,−12,−35] | [0,−5,−5] | [−5,0,0] | [70,−3,0] | [75,−3,5] | [25,3,5] | base |
| **UNWRAP** (entry helper) | [30,10,−20] | [0,0,0] | [0,0,0] | base | base | base | base (all fingers base) |

**Measured on the spec geometry** (hand frame, u; a negative gap is an overlap):

| Shape | thumb_pad ↔ middle_pad | Worst thumb ↔ finger gap | middle_tip ↔ palm | Note |
|---|---|---|---|---|
| COCK | 34 | +12.1 | 46 | Middle lifted clear, thumb already opposed |
| LOADED | **1.0** (pad normals · −0.69) | **−0.4** (thumb_ip ~ middle_dip) | 28 | Contact ≈ (−12, 40, −26): mid-palm height, 26 u in front of the palm |
| SLIDE | 8.8 | +1.2 | 23 | Pads sliding apart; the surfaces still almost touch |
| SLIP | 22 | +2.8 | 4.8 | Thumb out laterally, middle tip nearly on the palm |
| STRUCK | — | +0.8 | **0.1** (tip on palm) | Middle tip lands at (−7.5, 38.8, −10.1) |
| ST+ | — | +5.2 | 2.4 | Rebound off the palm |
| GUN | — | +16.6 | 0.1 | Rendered k7 / k8 |
| FLOP | — | +8.1 | 24 | Middle sags, never reaches the palm |

**Rules that came out of the solve**

- **Thumb reach.** The adducted thumb tip tops out at y ≈ 57 u (CMC at y 13, chain 44 u), and the
  middle MCP sits at y 61. Pad-to-pad contact is only reachable with a deep middle hook (MCP 86°),
  meeting at mid-palm height. LOADED also sits on two advisory limits (`thumb_ip` flex −25,
  `thumb_mcp` spread −15). These are the tension tells, and they are still authorable in the clamped
  editor.
- **Index rule.** Keep the index at `base` when the base `index_mcp` flex is ≤ 45°. A curled index
  (fist) collides with the thumb: −4.0 u at LOADED and −11.4 u at STRUCK. Otherwise override it with
  RELAXED `index_mcp [10,−6,0]`, `index_pip [10,0,0]`, `index_dip [5,0,0]` (a half curl `[45,−6,0]
  [45,0,0] [20,0,0]` also clears, at ≥ 9.4 u).
- **Spread inverts on a curled finger.** On the middle at STRUCK, spread +8 (toward the thumb) moved
  the *tip* 5 u toward the pinky, because the tip sits below the MCP. To move a curled tip toward the
  thenar, use negative spread. The pose editor should show this.
- **Contact tolerance.** Overlaps up to about 1.5 u at a part boundary read as pad compression under
  the 6 u ink line, which is centred on the seam. Past about 3 u (half the stroke), the tip visibly
  sinks into the other part.

---

## 4. Interpolation safety (why slerp is not enough)

Every joint was slerped A→B, 21 samples, measuring the worst thumb↔index/middle round-cone gap.
Pointer, Stop and Fist are stand-ins for the unauthored stubs (§9).

| Segment | Worst gap (u) | Verdict |
|---|---|---|
| Pointer → COCK | +16.6 | free |
| Pointer → LOADED | −0.4 (the end contact) | free |
| Stop → COCK | 0.0 | free |
| COCK → LOADED | −0.4 (the end contact) | free |
| **LOADED → STRUCK** | **−2.8 at t 0.45** | **`hold` only** |
| **LOADED → SLIP** | **−1.7 at t 0.40** | **`hold` only** |
| LOADED → SLIDE → SLIP → STRUCK | −0.4 / +0.3 / +0.8 | free: the slow-mo path |
| STRUCK → ST+ → STRUCK | +0.8 | free |
| **STRUCK → LOADED** (direct reload) | **−2.8 at t 0.55** | forbidden: reload via COCK |
| STRUCK → COCK → LOADED | +0.4 / −0.4 | free: the reload path |
| STRUCK → Pointer / → GUN | +0.8 / +0.8 | free |
| SLIDE → FLOP | +1.2 | free |
| **Fist → LOADED** / Fist → COCK | **−9.5** / −5.1 | forbidden |
| Fist → UNWRAP → COCK | +1.5 / +8.2 | free: the entry for wrapped-thumb bases (fist, fuck-you, horns, peace) |

**Verdict on the PoseController.** Per-joint quaternion slerp is the right interpolator inside a
segment, but the controller's single eased transition cannot express a snap. A snap needs
multi-key timelines with per-segment easing, `hold` keys (S1), a must-show frame (S2), frame-exact
atomic events (S3), a weight layer over a base that may itself be mid-transition (A1), and a layout
frozen at the base (04 §6). Build an EmotePlayer layer that calls the same `anglesToQuaternion` and
`facingToQuaternion`, never Euler lerps.

---

## 5. The twelve at a glance

| # | Name | Intent → product use | Base | Dur (s) | Strike (s / f60) | Overlays | Hotspot / events | Loop | Phase |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Crisp** ★ | "Done / got it" → task complete, approve | any (Pointer) | 0.80 | 0.333 / f20 | ticks ×5 | base; `strike` | no | 1 |
| 2 | **Double** | "Let's go!", applause → success, confetti-less celebration | any | 1.10 | 0.333 / f20, 0.583 / f35 | ticks ×3, ×5 | base; `strike` ×2 | no | 1 |
| 3 | **Snap & point** | "You got it / over to you" → hand-off, "this one" | Pointer | 1.25 | 0.333 / f20 | ticks ×5 | index_tip; `point` at 0.600 | no | 2 |
| 4 | **Attention** | "Ready, your turn" → agent waiting on the user | any | 1.00 | 0.300 / f18 | ticks ×5, emanata ×3 | base; `strike` | no | 2 |
| 5 | **Chop-chop** | "Hurry up" → aimed at a slow job or progress bar, **never at the user** | any | 1.05 | 0.300 / 0.500 / 0.700 (f18/30/42) | ticks ×3, ×3, ×5 | base; `strike` ×3 | no | 3 |
| 6 | **Slow-mo** | Drama → launch, big reveal, onboarding hero | any | 2.45 | 1.700 / f102 | agitrons, swing arc, ticks ×7 | base; `strike` | no | 3 |
| 7 | **Snap & dust** | "Gone" (Thanos homage) → clear all, dismiss, bulk delete | any | 2.20 | 0.967 / f58 | ticks ×3, dust ×12 at target | base; `dismiss` at 1.067 | no | 3 |
| 8 | **Beat** | Keeping time → idle while waiting, media, "thinking" | any | intro 0.25 + P (0.70) | each loop start | ticks ×3 (alternating) | base; `strike` per beat | **yes** `{from: 0.25, to: 0.95}` | 3 |
| 9 | **Teleport** | "Poof, here" → summon an agent, enter cursor mode | any | 0.70 | 0.333 / f20 | ticks ×5 + ring at A; ring at B | base; `teleport` at 0.333 | no | 3 |
| 10 | **Nonchalant** | "Easy, no big deal" → small chores done ("Tidy") | any | 0.70 | 0.267 / f16 | ticks ×3 short | base; `strike` | no | 2 |
| 11 | **Snap-click** | The snap *is* the click → remote press in cursor mode ("Clicker") | Pointer (tip hotspot) | 0.55 | 0.250 / f15 | Tap rings at hotspot (behind), ticks ×3 | **pin** hotspot; `click` at 0.250 | no | 1 |
| 12 | **Fizzle** | Comic miss → failed attempt, retrying ("Ouch") | any | 1.45 | none (soft fail at 0.700) | puff (2 dots + droop arc) | base; `fizzle` at 0.700 | no | 2 |

**Rules for every variant**

- Entry: `B → COCK → LOADED`. When the base thumb wraps the fingers (fist, fuck-you, horns, peace),
  prepend `UNWRAP` (+0.08 s). When the base index is curled past 45°, apply RELAXED index (§3).
- The strike row is always `hold`, and the row before it is `mustShow`. Never put an eased key
  between LOADED and STRUCK (§4).
- Hotspot: the base pose's marker during and after (S4 keeps the index at base). Cursor policy is
  `pin` for tip hotspots (Pointer, Peace, Horns: index_tip). For bases whose hotspot moves with the
  snap (Stop and Fuck-you: middle_tip; Call-me and Pinched: thumb_tip), use `follow` and fade the
  dot (04 §6). Hit-testing always uses the pointer.
- Root offsets must be 0 on any frame that fires a hotspot event (#11).
- Rings appear only when an event acts at a location (click, teleport, dismiss). Ticks are the sound.

---

## 6. Variant specs

### #1 Crisp: the default (0.80 s) ★

Turn to profile, cock, squeeze, pop, follow through, return. Still frame: 0.333.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0 | 0 | — | B | Fb | 0 | 0 | |
| 0.150 | 9 | cIO | COCK | · | r−3 | · | |
| 0.250 | 15 | qOut | LOADED | Fs (cIO from 0) | r−6 | [0,−2] | |
| 0.317 | 19 | hold, **mustShow** | LOADED | · | r−6 | [0,−2] | |
| **0.333** | **20** | **hold** | **STRUCK** | Fs | **r+5** | **[0,+2]** | **`strike`**; ticks ×5 @contact, behind |
| 0.400 | 24 | qOut | ST+ | · | r+2 | [0,+1] | ticks retract |
| 0.500 | 30 | sine | STRUCK | Fs | 0 | 0 | |
| 0.800 | 48 | cIO | B | Fb | 0 | 0 | end |

### #2 Double (1.10 s)

Two pops 0.25 s apart, and the second is bigger (a crescendo). Still frame: 0.583.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0.150 | 9 | cIO | COCK | · | r−3 | · | |
| 0.250 | 15 | qOut | LOADED | Fs | r−6 | [0,−2] | |
| 0.317 | 19 | hold, mustShow | LOADED | · | · | · | |
| **0.333** | **20** | hold | STRUCK | · | r+4 | [0,+1] | `strike`; ticks ×3, fan −15° |
| 0.383 | 23 | qOut | ST+ | · | r+1 | 0 | |
| 0.450 | 27 | qOut | COCK | · | r−2 | · | reload (§4) |
| 0.517 | 31 | qOut | LOADED | · | r−5 | [0,−2] | |
| 0.567 | 34 | hold, mustShow | LOADED | · | · | · | |
| **0.583** | **35** | hold | STRUCK | · | r+6 | [0,+3] | `strike`; ticks ×5, fan +15° |
| 0.650 | 39 | qOut | ST+ | · | r+2 | [0,+1] | |
| 0.780 | 47 | sine | STRUCK | Fs | 0 | 0 | |
| 1.100 | 66 | cIO | B | Fb | 0 | 0 | end |

### #3 Snap & point: "you got it" (1.25 s)

Snap, then swing into a finger-gun aim at the target, hold, return. The aim side is a parameter
(`Fg` right, `Fg′` left). Recoil is **off by default** (see open questions). Still frame: 0.600.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0–0.333 | 0–20 | | as #1 | | | | `strike`; ticks ×5 |
| 0.383 | 23 | qOut | ST+ | Fs | r+2 | [0,+1] | |
| **0.600** | **36** | cIO (joints), back(1.4) (root) | GUN | Fg | 0 | [+6,+2] | **`point`** @index_tip |
| 0.680 | 41 | qOut | GUN | · | (r+6 recoil, optional) | [+4,+3] | |
| 0.950 | 57 | sine | GUN | Fg | 0 | [+6,+2] | hold the aim |
| 1.250 | 75 | cIO | B | Fb | 0 | 0 | end |

### #4 Attention: "ready" (1.00 s)

On the strike the hand pops up, squares back to its base facing and stands still, with surprise
lines above. Still frame: 0.40.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0.120 | 7 | cIO | COCK | · | r−3 | · | |
| 0.217 | 13 | qOut | LOADED | Fs | r−6 | [0,−3] | |
| 0.283 | 17 | hold, mustShow | LOADED | · | · | · | |
| **0.300** | **18** | hold | STRUCK | · | r+3 | [0,+3] | `strike`; ticks ×5 |
| 0.400 | 24 | qOut (joints), back(1.6) (root) | ST+ | Fb | 0 | [0,+9] | emanata ×3 above the hand top (0.40–0.75) |
| 0.750 | 45 | sine | STRUCK | Fb | 0 | [0,+9] | |
| 1.000 | 60 | cIO | B | Fb | 0 | 0 | end |

### #5 Chop-chop: "hurry up" (1.05 s)

Three snaps on a 0.2 s cadence, each with a jab toward the target. Use it only toward a job or a
progress bar (§1 culture). Still frame: 0.70.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0.120 | 7 | cIO | COCK | · | r−3 | · | |
| 0.217 | 13 | qOut | LOADED | Fs | r−5 | · | |
| 0.283 | 17 | hold, mustShow | LOADED | · | · | · | |
| **0.300** | **18** | hold | STRUCK | · | r+4 | [+3,0] | `strike`; ticks ×3 |
| 0.333 | 20 | qOut | STRUCK | · | r+1 | [+1,0] | |
| 0.400 | 24 | qOut | COCK | · | r−3 | 0 | |
| 0.467 | 28 | qOut | LOADED | · | r−5 | · | |
| 0.483 | 29 | hold, mustShow | LOADED | · | · | · | |
| **0.500** | **30** | hold | STRUCK | · | r+4 | [+3,0] | `strike`; ticks ×3, fan +20° |
| 0.533 / 0.600 / 0.667 / 0.683 | 32/36/40/41 | as above | STRUCK / COCK / LOADED / LOADED (mustShow) | · | | | |
| **0.700** | **42** | hold | STRUCK | · | r+6 | [+4,+1] | `strike`; ticks ×5 |
| 0.767 | 46 | qOut | ST+ | · | r+2 | · | |
| 1.050 | 63 | cIO | B | Fb | 0 | 0 | end |

### #6 Slow-mo: the dramatic snap (2.45 s)

Bullet time. The only variant that interpolates the release, and it uses the collision-free path
LOADED → SLIDE → SLIP → STRUCK (§4). Still frame: 1.70.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0.40 | 24 | sine | COCK | Fs (sine) | r−2 | [0,+4] | |
| 0.80 | 48 | sine | LOADED | · | r−8 | [0,+2] | |
| 1.20 | 72 | hold | LOADED + tremble (±1° on thumb_ip and middle_dip flex at 12 Hz) | · | · | · | agitrons ×2 pairs @contact (0.80–1.20) |
| 1.45 | 87 | qIn | SLIDE | · | r−6 | · | swing arc starts drawing |
| 1.60 | 96 | lin | SLIP | · | r−2 | · | |
| **1.70** | **102** | qIn | **STRUCK** | · | r+8 | [0,+4] | `strike`; ticks ×7 at 1.4× length; arc complete |
| 1.90 | 114 | qOut | ST+ | · | r+3 | [0,+2] | |
| 2.10 | 126 | sine | STRUCK | Fs | 0 | 0 | |
| 2.45 | 147 | cIO | B | Fb | 0 | 0 | end |

### #7 Snap & dust: "gone" (2.20 s)

A heavy raise, a long squeeze, a quiet snap, then stillness while the *target* turns to dust. The
outline is never cut (Wardrobe), so the hand never dissolves; the app removes the target on
`dismiss`. Internal name only; no Marvel references in the UI. Still frame: 1.20.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0.35 | 21 | cIO | COCK | Fs (cIO) | · | [0,+6] | |
| 0.60 | 36 | cIO | LOADED | · | r−4 | [0,+6] | |
| 0.95 | 57 | hold, mustShow | LOADED + slow tremble | · | · | · | |
| **0.967** | **58** | hold | STRUCK | · | r+3 | [0,+6] | `strike`; ticks ×3 (quiet) |
| 1.067 | 64 | — | · | · | · | · | **`dismiss`** → dust ×12 from the target's box |
| 1.80 | 108 | hold | STRUCK | Fs | 0 | [0,+6] | long, still beat |
| 2.20 | 132 | cIO | B | Fb | 0 | 0 | end |

### #8 Beat: keeping time (loop)

Intro 0.25 s, then a loop of period P. The default P = 0.70 s matches the brand `bb-bob` cycle
(Agents canvas). Alternatively, P = 120/BPM so the snaps fall on beats 2 and 4. The strike is the
loop's first frame, and it lands on the beat.

| t (loop-local τ) | ease | hand | rot | off | overlay / event |
|---|---|---|---|---|---|
| intro 0.150 / 0.233 / 0.250 | cIO / qOut / hold (mustShow) | COCK / LOADED / LOADED | r−3 / r−5 | · / [0,−2] | facing → Fs over the intro |
| **τ 0** | hold | STRUCK | r+4 | [0,+2] | `strike`; ticks ×3, fan alternating ±15° |
| τ 0.067 | qOut | ST+ | r+1 | · | |
| τ 0.20 | sine | STRUCK | 0 | sine bob ±1.5 | |
| τ P−0.20 | qOut | COCK | r−2 | · | |
| τ P−0.067 | qOut | LOADED | r−5 | [0,−2] | |
| τ P−0.017 | hold, mustShow | LOADED | · | · | loop (`{from: 0.25, to: 0.25 + P}`) |

Outro on stop: if the stop arrives during the LOADED hold, strike first (S3), then return in 0.3 s
(cIO).

### #9 Teleport: "poof, here" (0.70 s + travel)

Snap, vanish at A, reappear at B already in the base pose (S8). In cursor mode B is the pointer, so
this doubles as the "enter cursor mode" transition. Needs A7 `scale`. Still frame: 0.333.

| t | f60 | ease | hand | facing | rot | off | scale | overlay / event |
|---|---|---|---|---|---|---|---|---|
| 0–0.333 | 0–20 | | as #1 | | | | 1 | `strike`; ticks ×5 + ring @hotspot A; **`teleport`** |
| 0.383 | 23 | qIn | STRUCK | Fs | r+5 | [0,+3] | 0 | dust ×6 at A |
| hidden | | jump | B | Fb | 0 | 0 | 0 | layout moves to B (no tween) |
| 0.450 | 27 | — | B | Fb | 0 | 0 | 0 | ring @hotspot B; `pin` resumes |
| 0.583 | 35 | back(1.6) | B | Fb | 0 | 0 | 1.12 | |
| 0.700 | 42 | qOut | B | Fb | 0 | 0 | 1 | end |

### #10 Nonchalant: "easy" (0.70 s)

Less turn and no wrist cock; a small pop, then the hand flops. Still frame: 0.267.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0.150 | 9 | sine | COCK | Fl (sine) | · | [0,−2] | |
| 0.233 | 14 | qOut | LOADED | · | · | · | |
| 0.250 | 15 | hold, mustShow | LOADED | · | · | · | |
| **0.267** | **16** | hold | STRUCK | · | r+2 | · | `strike`; ticks ×3 at 0.6× length |
| 0.400 | 24 | qOut | STRUCK | Fl | r+8 | [0,−4] | flop |
| 0.700 | 42 | sine | B | Fb | 0 | 0 | end |

### #11 Snap-click: the snap is the click (0.55 s)

For cursor mode. The index stays at base, and the hotspot (`index_tip`) is pinned under the pointer
for the whole emote, so the facing turn pivots at the tip. The root offset is 0 at the click.
Reduced motion: no turn; STRUCK cuts in, the rings play, and the click still fires. Still frame: 0.250.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0.117 | 7 | cIO | COCK | Fc (cIO) | · | 0 | |
| 0.200 | 12 | qOut | LOADED | · | r−4 | 0 | |
| 0.233 | 14 | hold, mustShow | LOADED | · | · | 0 | |
| **0.250** | **15** | hold | STRUCK | Fc | 0 | **0** | **`click`** @hotspot; Tap rings (behind) @hotspot; ticks ×3 @contact |
| 0.317 | 19 | qOut | ST+ | · | r+2 | 0 | |
| 0.550 | 33 | cIO | B | Fb | 0 | 0 | end |

### #12 Fizzle: the comic miss (1.45 s)

The squeeze looks right, then the middle slides off with no strike: a sag, a deflated droop, a
shake-off. It can be chained into #1 for "second try". Still frame: 0.90.

| t | f60 | ease | hand | facing | rot | off | overlay / event |
|---|---|---|---|---|---|---|---|
| 0.150 | 9 | cIO | COCK | · | r−3 | · | |
| 0.250 | 15 | qOut | LOADED | Fs | r−6 | [0,−2] | |
| 0.400 | 24 | hold | LOADED + tremble | · | · | · | |
| 0.550 | 33 | sine | SLIDE | · | r−3 | · | |
| **0.700** | **42** | qOut | **FLOP** | · | r+4 | [0,−3] | **`fizzle`**; puff @contact |
| 0.900 | 54 | sine | FLOP | · | r+6 | [0,−4] | |
| 0.967 / 1.033 / 1.100 | 58/62/66 | sine | FLOP | · | r−3 / r+3 / 0 | · | shake-off (optional agitrons) |
| 1.450 | 87 | cIO | B | Fb | 0 | 0 | end |

### Example module (#1)

```js
// src/emotes/snap.js (proposed) — #1 Crisp
export default {
  id: 'snap', label: 'Snap', glyph: '🫰',
  duration: 0.80, end: 'base', pivot: 'wrist',
  cursor: { mode: 'pin' },                 // 04 A11; 'follow' when the base hotspot moves with the snap
  still: 0.333,                            // reduced motion: STRUCK + static ticks
  entry: { unwrapIfThumbWrapped: true, indexRule: { maxMcpFlex: 45, else: 'snap.index-relaxed' } },
  hand: [                                  // joints absolute (shape ids), blended by w (04 A1)
    { t: 0,     w: 0 },
    { t: 0.150, w: 1, ease: 'cIO',  shape: 'snap.cock' },
    { t: 0.250, w: 1, ease: 'qOut', shape: 'snap.loaded' },
    { t: 0.317, w: 1, ease: 'hold', shape: 'snap.loaded', mustShow: true },   // S2
    { t: 0.333, w: 1, ease: 'hold', shape: 'snap.struck' },                   // S1: never tween into the strike
    { t: 0.400, w: 1, ease: 'qOut', shape: 'snap.struck-os' },
    { t: 0.500, w: 1, ease: 'sine', shape: 'snap.struck' },
    { t: 0.800, w: 0, ease: 'cIO' },
  ],
  facing: [{ t: 0, v: 'base' }, { t: 0.250, v: [0, 100, 12], ease: 'cIO' },
           { t: 0.500, v: [0, 100, 12] }, { t: 0.800, v: 'base', ease: 'cIO' }],          // absolute
  rot: [{ t: 0, v: [0, 0, 0] }, { t: 0.150, v: [0, 0, -3], ease: 'qOut' }, { t: 0.250, v: [0, 0, -6], ease: 'qOut' },
        { t: 0.333, v: [0, 0, 5], ease: 'hold' }, { t: 0.400, v: [0, 0, 2], ease: 'qOut' },
        { t: 0.500, v: [0, 0, 0], ease: 'sine' }],                                          // delta, camera frame
  offset: [{ t: 0, v: [0, 0, 0] }, { t: 0.250, v: [0, -2, 0], ease: 'qOut' }, { t: 0.333, v: [0, 2, 0], ease: 'hold' },
           { t: 0.400, v: [0, 1, 0], ease: 'qOut' }, { t: 0.500, v: [0, 0, 0], ease: 'sine' }], // delta, u
  events: [{ t: 0.333, type: 'strike', atomicAfter: 0.283 }],                               // S3
  overlays: [{ t: 0.333, type: 'ticks', count: 5, layer: 'behind',
               anchor: { contact: ['thumb_pad', 'middle_pad'], at: 0.317 } }],              // S5
};
```

---

## 7. Ink overlays

Stroke widths are in u and scale with zoom like the outline. Ink overlays use `settings.strokeWidth`.
Rings use half of it, as on the Tap card. Colours come from the palette: ink `#16141C` and cobalt
`#3D5AFE`, and they follow the colour option for the outline from doc 01.

| Overlay | Geometry | Timing | Anchor / layer | Used by |
|---|---|---|---|---|
| `ticks` (burst; same type as 04 §5) | N radial strokes, round caps, 9 u long, starting 16 u from the anchor, spread over a 140° fan centred on the screen direction (hand centroid → anchor) | Full length on the strike frame (no grow-in); hold 3 frames; then over 0.13 s (qOut) the start moves out to 22 u and the length shrinks to 0 | `contact` (S5), `behind` (they may overlap the loop; the glove hides them, so the outline is never cut) | all but #12 |
| `rings` (Tap) | 2 circles, r 14 and 22 u, cobalt, ½ stroke | Scale 0.6→1.1, opacity 1→0, 0.32 s cOut (the 04 values; `bb-ring` is the slower ambient version) | hotspot, `behind` | #9, #11 |
| `arc` (swing) | One circular arc about the middle MCP, r = MCP→tip + 10 u, from the LOADED tip angle to the STRUCK tip angle; ink 6 u | Slow-mo: drawn on with the tip from 1.45 to 1.70, then erased from the tail over 0.08 s. Optional on #1 at hero sizes only, where it lasts 3 frames | middle MCP, `front` | #6 (#1 optional) |
| `agitrons` | 2 pairs of short concentric arcs, r 10 and 16 u, 50° span, either side of the contact; ink 6 u | Jitter ±1 u at 12 Hz during the tension hold; cut on the strike | `contact`, `front` | #6, #12 |
| `emanata` | 3 radial ticks above the hand's top, 8 u long, 10 u above the box | Pop at the key, hold, retract 0.12 s | hand box top, `front` | #4 |
| `dust` | 6–12 ink dots (diameter = stroke) drifting 20–40 u up and away, shrinking to 0 | 0.8 s, qOut, staggered 30 ms | target box (#7) or hotspot A (#9) | #7, #9 |
| `puff` | 2 dots + one 12 u droopy arc falling 6 u | 0.4 s | `contact`, `front` | #12 |

**Level of detail.** When the hand is under 64 px tall (cursor sizes), use at most 3 ticks and drop
the arc, the agitrons and the emanata. Rings are kept because they carry the click.

---

## 8. Rig, renderer and player requirements

| Requirement | Owner | Why / evidence | Phase |
|---|---|---|---|
| Author the 8 snap shapes as pose JSON (`snap.*`) plus `snap.index-relaxed` | poses | §3 values are solved and collision-checked on the spec geometry; re-check on HandRig (SDF smooth unions add ~1 u at the roots) | 1 |
| EmotePlayer with weight layer, `hold` keys, `mustShow`, crossing events, atomic strike (A1, S1–S3) | anim | §4: slerp alone is −2.8 u through the finger | 1 |
| Freeze layout centring at the base for the emote's duration (04 §6) | anim | The stub re-centres by world box every `setPose`; mid-emote it would make the hand swim | 1 |
| Cursor `pin` evaluates the **base pose's hotspot marker**, transformed by the live facing and root; root offsets are applied after the pin (and kept at 0 on event frames) | anim | Pointer index drifts 0 u with S4, but bases with middle/thumb hotspots would drag the hand | 1 |
| Overlay layer in u (SVG over the canvas is fine for `front`; `behind` needs the glove coverage mask from the outline pass or a composite slot under the glove) | render | The ticks sit on the loop; the Wardrobe rule forbids cutting the outline | 1 (front-only fallback: start ticks at 20 u) |
| `contact` anchor (S5) and an optional `thenar` marker `{ bone: 'thumb_cmc', offset: [0, 8, −10] }` for a physics-true impact anchor | rig | Contact is between two markers; the palm impact is hidden in profile | 1 / later |
| Pose-path linter (S6) in the editor and CI | ui / tooling | Catches Fist→LOADED −9.5 u and similar cases before they ship | 2 |
| Optional: widen `thumb_ip` flex min to −30 and `thumb_mcp` spread to ±20 | rig | LOADED sits on both limits today; a little headroom adds cartoon tension | 2 |
| Optional: thumb +4 u, or the thumb CMC 4 u higher, in the skinned rig | rig | Reach caps at y ≈ 57; contact needs a middle MCP of 86°. A longer thumb allows a shallower, more human hook (about 70°) | discuss |
| `scale` channel + hidden swaps (A7, S8) and a layout `teleport` handshake | anim + app | #9 only | 3 |
| Loop region (A13) with a stop policy that strikes first | anim | #8 only | 3 |
| Reduced motion: no facing turn, cut to the `still` frame, static overlays for 300 ms, events still fire | anim + ui | `prefers-reduced-motion` already disables the canvas animations (Agents) | 1 |
| Audio hook (optional): schedule a sample on the AudioContext at the `strike` time | app | The sound is the strike (§1); visual and audio share one event | later |

**Fast motion and the 3D outline.** The ToonOutlineRenderer rebuilds edges and the jump-flood
field every frame, with no temporal history. A one-frame pose cut therefore leaves no ghost and no
smear: the outline simply re-forms around STRUCK. No extra renderer work is needed for the pop
itself. Readability comes from the hold before it, the overlays on it, and the root kick (`r+5`, `off
+2`), which moves the whole silhouette and not just one finger.

---

## 9. Validation on the placeholder rig

Method: a Node script imports `spec.js` and `HandSkeleton`, applies the angles, and measures marker
distances, the palm rounded-box SDF and round-cone segment gaps. LOADED and STRUCK were found by
penalised coordinate search (contact, opposed pad normals, no overlap), then rounded. Paths are
21-sample per-joint slerps. Renders are capsule-rig shots
(`node scripts/shot.mjs --pose rest --query "rig=capsule" --eval "app.rig.applyPose({...})"`).
Stand-in base poses for the unauthored stubs:

- Pointer: index `[0,−4,0]`; middle `[80,−2,0] [100,0,0] [50,0,0]`; ring and pinky curled;
  `thumb_cmc [5,15,0]`.
- Stop: fingers straight and closed; `thumb_cmc [0,−20,0]`.
- Fist: fingers `[90/100/60]`; `thumb_cmc [45,−40,−40]`, `thumb_mcp [30,0,0]`, `thumb_ip [30,0,0]`.

| Shot (`shots/research-snap/`) | Shows |
|---|---|
| `loaded-y0.png`, `k5.png`, `k6.png` (yaw 0 / 45) | Snap hidden behind the palm; LOADED and STRUCK look the same from the back |
| `loaded-0_60_0.png` … `loaded-0_105_0.png`, `loaded-y90.png` | Loop readable from yaw 60–105 |
| `L-0_100_10.png` / `S-0_100_10.png` | LOADED vs STRUCK at the stage facing: open "O" loop, then a compact tuck with the thumb up |
| `k1`–`k4.png` | COCK, LOADED, SLIP, STRUCK at `Fs` |
| `k7.png`, `k8.png`, `k9-gun-left.png` | GUN at `[0,0,−80]` / `[0,25,−80]` (thumb up, index right) and at `[0,180,80]` (thumb up, index left, curled fingers toward the camera) |

Limits of this check: rigid capsules, no outline (the stub renderer), and stand-in bases. Re-run the
same script against HandRig and the authored launch poses once they merge.

---

## 10. Phased plan

| Phase | Ships | Why first |
|---|---|---|
| 1 | Shapes COCK, LOADED, STRUCK, ST+ (+ UNWRAP, index-relaxed); EmotePlayer core (weight, `hold`, `mustShow`, events, layout freeze, `pin`); `ticks` + `rings` overlays; **#1 Crisp, #11 Snap-click, #2 Double**; reduced-motion stills | The smallest set that proves the cut, the anchor, the overlay layer and cursor-mode coexistence. #11 is the product hook (a remote click) |
| 2 | Linter (S6); GUN, FLOP, SLIDE shapes; #3 Snap & point, #4 Attention, #10 Nonchalant, #12 Fizzle; `emanata`, `puff` | Same machinery, more facings and moods; the linter guards new base poses |
| 3 | #6 Slow-mo (interpolated release path), #8 Beat (loop region), #5 Chop-chop, #7 Snap & dust (target dust + `dismiss`), #9 Teleport (`scale`, hidden swaps, layout handshake) | Each needs one extra system (loop, particles, scale, app handshake) |
| Later | Two-hand snap and *beshkan*; audio | Needs a mirrored left-hand rig and a sound policy |

---

## 11. Open questions

1. **The turn.** Is a 100° yaw swing in 0.25 s acceptable for the default, given that in cursor mode
   the hand swings around the pinned index tip? The fallback is `Fc` (80°) everywhere, which reads
   slightly less clearly.
2. **Finger gun.** Keep #3's recoil (`r+6`) or ship "point & wink" without it? It is off by default.
3. **Chop-chop.** Ship it at all? It is rude when aimed at people. As drafted it may target only jobs
   and progress bars.
4. **Thumb length.** Lengthen the skinned rig's thumb by about 4 u so LOADED can use a shallower,
   more human middle hook (MCP about 70° instead of 86°)? It changes every thumb pose, so decide it
   with the pose pass.
5. **Burst anchor.** Contact (readable) or the palm impact (true sound source, hidden in profile)?
   This doc chooses contact.
6. **Tick stroke.** 04 drafts `ticks` at 5 u; this doc uses the brand 6 u. The concept doc (03)
   should pick one.
7. **Sound.** Will emotes ever carry audio? The `strike` event is ready either way.
8. **Event policy.** 04 says bye emotes never emit `click`; #11 exists to emit one. Confirm that
   `click` is allowed per emote (opt-in), not globally banned.
9. **Agent mapping.** Which crew states get which snap? Proposed: Clicker → #11, Helper "waiting on
   you" → #4 (never #5), Tidy "done" → #10, failed run → #12.
