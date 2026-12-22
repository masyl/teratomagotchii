# 09 · Walking: four ways for the hand to walk, and how to make it walk on the page

Status: research and design only. Nothing is implemented. Written against `docs/ARCHITECTURE.md` as it stands
(HandRig, MotionLayers, Ragdoll, HandSprite, HandCursor, HelpingHand), `src/rig/spec.js`, and the earlier docs:
[03 emotes](03-emotes.md) (the Agents canvas states, `bob` and `scan`, the `line` overlay, open question 8 on
locomotion), [02 thickness](02-outline-thickness.md) (the walker on the progress bar), the
[sign-language](../collections/sign-language.md) collection (Walk = the CL:V "legs" classifier) and the
[cultural](../collections/cultural.md) collection (horns pointing down). The numbers in §4 were measured on the rig:
a planar IK scan over `FINGER_SPECS` and `JOINT_LIMITS`, and 15 key poses rendered with `scripts/shot.mjs --eval`
(method in Appendix A). Those renders were not kept and their leg angles were not recorded, so the readability verdicts
built on them (§3, §4.3) are **unverified** until P0 re-renders them from recorded values. The fingertip IK prototype that runs in parallel is treated as a dependency: this doc only
says what walking needs from it.

## Summary and recommendation

- **Walking is a separate system, not an emote.** Emotes are one-shot additive clips with no loops. Walking needs
  a looping clock, feet held still on the ground while the body moves, and a body that travels across the page.
  That answers doc 03's open question 8. The proposal is a `WalkLayer` (a new motion layer under the emotes) fed by
  a gait engine, a fingertip IK and a path controller that owns a HandSprite's pin.
- **There are two "worlds", and each style lives mainly in one of them.**
  - **Edge world** (side view, gravity points down the screen): the hand stands on the top edges of UI elements.
    The brand's Walk walker on the progress bar lives here.
  - **Glass world** (top view, the page is the floor): the hand crawls anywhere on the screen, like a spider on the
    glass. The brand's Crawl, whose `scan` loop runs down the page, probably lives here.
  - **Build edge world first.**
- **The view chosen for each style, from the renders** (unverified: see §4.3):

  | Style | Default view | Legs | Why |
  |---|---|---|---|
  | **Two legged** | **Back view, fingers down ("pictogram")** | index + middle | Clean rounded body. Spread swings the legs in the screen plane and flex lifts them by foreshortening. Matches the brand's bob (roll ±6°, lift 7.5 u per 0.7 s). The side view needs a 40–50° lean and reads as a plank. |
  | **Two legged wide** | Back view, from the Horns down pose (`corna-down`) | index + pinky | A stout body on wide legs. Gaits are a waddle and a sidestep shuffle along the edge. |
  | **The Thing** | **Front view from above, 40°** (fingers toward the camera); side view for runs | 4 fingers + the thumb as the hind leg | A dome body on short legs reads as a creature. The pure side view merges the digits into one ink mass. |
  | **Spider** | Same front-high view in edge world, walking sideways like a crab (it never has to turn); top view in glass world | 5 digits, arched | Can climb walls and the undersides of elements, and drop on an ink thread. From the top view alone it reads as a hand pressed on the glass, not a spider. |

- **Algorithm: hybrid procedural.**
  - A phase clock with per-leg offsets and a duty factor that depends on the speed band.
  - Raibert-style foot placement, feet locked to page anchors, and eased swing arcs.
  - Fingertip IK (MCP, PIP, with the DIP coupled to the PIP) for every leg in stance and swing.
  - A spring-damped body controller (height, bob, lean, roll, heading).
  - Small authored "style overlays" for character: the thumb swinging as an arm, idles, contact ink.
  - Keyframed cycles only for the P0 spike and for posters and thumbnails.
  - **No physics-based locomotion.** Physics appears only in "moments" (picked up, dropped, falling off an edge),
    using the existing Ragdoll springs.
- **Root motion:** the path controller moves the body at a planned speed and owns the sprite's pin. The legs follow,
  with locked feet. Root motion is read from authored clips only for discrete moves: hop up, drop, climb over.
- **What the rig decides:**
  - The finger "knee" (PIP) bends toward the palm, and MCP hyperextension stops at −25°. So a side-view finger biped
    must lean back (wrist up and behind) to put a foot in front of its hip: 45–50° for a 34–50 u foot sweep with
    bent knees, or about 40° with the hip raised and stiffer knees (§4.2).
  - The middle finger is 24 % longer than the index and the pinky 16 % shorter. IK absorbs the difference, and the
    back view hides it: foreshortening makes the legs look equal.
  - Measured maximum strides are in §4.
- **On the page:**
  - Walkable surfaces come from element rects, opt-in.
  - A surface graph links them with hop, drop, climb and thread moves.
  - Feet are anchored to elements, so scrolling carries the walker.
  - Rects are read in one batch per frame at most. Walkers never take pointer events.
- **Flags:**
  - The wide walker is the horns-down handshape: a "context" reading, and agent states may never be rude,
    political or reference.
  - The V walker must never flip upright with its back to the viewer, which is an insult in the UK, Ireland and
    Australia. So no cartwheels for the V.
  - Reduced motion: no leg cycling. The walker glides in its poster pose, or fades to its destination.
- **Ship order:**
  - P0: in-place treadmill spike, readability go/no-go.
  - P1: IK and foot lock in place.
  - P2: a sprite walking the viewport floor to a goal.
  - P3: DOM ground and agent demos.
  - P4: Thing, Spider and Wide gaits.
  - P5: physics moments, ink and idles.

---

## 0. What the brand and the code already give

| Input | What it says | Consequence for walking |
|---|---|---|
| Brand Walk icon (identity canvas, via doc 03 and the sign-language doc) | Index and middle are the legs: the ASL "legs" classifier CL:V ([Lifeprint CL:V](https://www.lifeprint.com/asl101/pages-signs/c/clv.htm)) | Two legged is the brand's own walker |
| Agents canvas: "walking · 62%" | A walker on a progress bar, 64 × 75 px, stroke 7 u (doc 02 §1) | The first use case is edge world, on a UI element |
| `bb-bob` | 0.7 s loop, roll ±6° about the wrist plus a 7.5 u lift (doc 03 §13) | The brand walk cycle is 0.7 s (2.86 steps/s). A roll that alternates per step reads as a front or back view rocking from leg to leg (inferred) |
| Walk/Crawl ground line | Dotted, 3 u, dash 1/7 (doc 03 §6, `line` overlay) | The ground is drawn in the stroke system. The foot ink should merge with it, sharing one stroke |
| Crawl, `bb-scan` | "Crawling (scanning logs)": down 63 u and back over 3 s | Crawl travels vertically, so it lives in glass world (or on a wall). The geometry is not checked: the canvas file is not in the repo |
| Agent poses rule (cultural doc) | Point, Tap, Open, Wave, Grab, Thumb, Walk and Crawl can never be `rude`, `political` or `reference` | Walker handshapes go through the cultural check (§6.7) |
| `HandSprite` | A hand on its own canvas pinned at a page point. Moving the pin only translates the canvas. Its own PoseController and MotionLayers | The walker is a sprite whose pin is its body. Walking redraws every frame (§6.6) |
| `MotionLayers` / `DeltaFrame` | Each layer adds joint deltas, a rotation about the wrist and a wrist offset. Soft clamp to `JOINT_LIMITS` ± 10°. One write per frame | A WalkLayer fits as is: Δ = IK angles − base angles, with body bob and lean in `q` and `p` |
| `Ragdoll` | Damped springs per joint at 240 Hz, driven by the pointer's acceleration | Reused for the body's secondary motion and for "physics moments" |
| `HelpingHand` | A left-hand sprite that floats beside the cursor on a critically damped spring | The first walker candidate: a "grounded" mode that walks instead of floating |
| `EmoteController` | One-shot clips, `timeScale`, `seek`, ink overlays (`arcs`, `ticks`, `ring`, `cross`, `drops`) | Walk ink (contact ticks, run arcs) reuses the overlays. Loops are not implemented (doc 03 plans a loop region), and even a looped clip cannot lock feet or travel, so walking is not an emote |

## 1. Vocabulary

| Term | Meaning here |
|---|---|
| **Leg** | A digit used as a leg: its MCP is the hip, its PIP the knee, its tip cap the foot. The thumb's hip is its MCP; its CMC lies inside the palm |
| **Body** | The palm. The wrist end is the "tail" (the Thing) or the "head" (bipeds, where the glove's cuff is uppermost) |
| **Stance / swing** | Foot planted and held still on the ground / foot in the air moving to its next spot |
| **Cycle, cadence** | One full period of every leg (s) / steps per second (a biped makes 2 steps per cycle) |
| **Step length / stride** | Distance between successive footfalls of opposite feet / distance one foot advances per cycle (2 steps for a biped) |
| **Duty factor β** | The fraction of the cycle a foot is in stance. Walks have β > 0.5 (a foot of each pair always down) and runs β < 0.5, usually with a flight phase ([Gait, Wikipedia](https://en.wikipedia.org/wiki/Gait); [Usherwood & Self Davies, eLife 2017](https://elifesciences.org/articles/29495)) |
| **Phase offset** | When a leg's cycle starts, as a fraction of the cycle (biped: 0 and 0.5) |
| **Foot lock** | A planted foot keeps its page position while the body moves. Breaking it is "foot sliding" |
| **Anchor** | A planted foot's position stored relative to the element it stands on, so scrolling or layout changes carry it |
| **Edge world / glass world** | Side view on element top edges, gravity down the screen / top view, the page as the floor (§2) |
| **Hips point** | The body point the path controller drives and the sprite pins: a derived marker between the leg knuckles |
| **Cap centre** | The centre of a fingertip's half-round cap. The foot target in IK; the ground contact is one cap radius below it |

## 2. Two worlds: where the ground is

| | **Edge world** (side view) | **Glass world** (top view) |
|---|---|---|
| Camera to hand | Profile, back view or front-high view of a standing hand | Looking down on the back of the hand (bind facing), or a slight tilt |
| Gravity | Down the screen | Into the screen (nothing falls) |
| Ground | Top edges of element boxes, the viewport floor, text lines. Walls (box sides) and ceilings (box bottoms) for climbers | The whole page plane. Obstacles are optional |
| Path | A graph of surfaces with hop, drop, climb and thread links (§6.2) | Free 2D steering: seek, arrive, avoid, wander ([Reynolds](https://www.red3d.com/cwr/steer/)) |
| Visible lift | Clear: a foot leaves the line | Weak: only foreshortening shows it (a lifted finger looks shorter). Contact ticks or dots are needed |
| Styles | Two legged, Two legged wide, The Thing, Spider (crab) | Spider, The Thing (crawl), Wide (compass walk) |
| Brand tie | Walk on the progress bar, the dotted ground line | Crawl and `scan` (inferred) |
| Precedents | Shimeji desktop mascots wander the screen and interact with windows ([shimeji-ee](https://github.com/gil/shimeji-ee)); the Shimeji browser extension's mascots walk, crawl, climb and jump on the page and its elements ([Chrome Web Store](https://chromewebstore.google.com/detail/shimeji-browser-extension/gohjpllcolmccldfdggmamodembldgpc)) | oneko chases the pointer over the page ([oneko.js](https://github.com/adryd325/oneko.js)) |

Edge world is the brand's own use and has a clear "standing on" story, so it comes first. Glass world is cheaper (no
DOM ground) but needs contact cues to show stepping.

---

## 3. The four styles

### 3.0 At a glance

| | Two legged | Two legged wide | The Thing | Spider |
|---|---|---|---|---|
| Legs | index (near), middle | index, pinky | index, middle, ring, pinky plus thumb (hind leg) | all five digits |
| Passengers | ring and pinky curled, thumb across them (as in Peace); the thumb can swing as an arm | middle and ring curled under the thumb (as in Horns down) | none | none |
| Character | Jaunty, the classic "walking fingers" of the Yellow Pages logo ([Henry Alexander, 1962](https://en.wikipedia.org/wiki/Yellow_pages)) and finger-leg puppets ([craft example](https://picklebums.com/finger-leg-puppets/)) | Heavy and swaggering: cowboy, sumo, penguin waddle | Eager, nimble, a bit of a show-off: the films' Thing runs on its fingertips like a spider ([Wikipedia](https://en.wikipedia.org/wiki/Thing_(The_Addams_Family))) | Skittering, creepy-cute, many legs at once |
| Default view | Back view, fingers down | Back view | Front-high (40° from above) | Front-high crab (edge world); top view (glass world) |
| Gaits | stroll, walk, brisk, run, sprint | waddle, stomp, sidestep shuffle, compass (glass) | creep and walk (wave), trot, gallop, scuttle | wave, alternating 2/3, scuttle |
| Speed (u/s) | 50–370 | 40–140 | 25–240 | 24–175 |
| Climbs walls | No | No | Short ledges (hop) | Yes, plus ceilings and an ink thread |
| Turns | None needed in the back view; an about-face in the 3/4 view | None (sidestep) or a 3/4 flip | Pirouette on its tips | None in edge world (a crab walks both ways); turns on the spot in glass world |

Gait diagrams use ■ for stance and · for swing. The columns are twelfths of the cycle unless marked.

### 3.1 Two legged (index and middle)

**Look and character.** This is the brand's Walk. The body is the back of the glove, the two legs hang under it, the
curled ring and pinky are the belly, and the thumb lies across them. Two readings are possible:

- **Pictogram (back view, recommended).** Back of the hand to the viewer, fingers down (`root ≈ [0, 0, 180]`,
  rolled a few degrees into the direction of travel).
  - The legs scissor in the screen plane through `spread`.
  - A swing leg lifts by flexing, which moves it away from the camera and shortens it on screen. It shows as a stub
    with a knuckle bump: render `v-scissor-back` (Appendix A) reads as a step.
  - The swing leg passes **behind** the stance leg (flex is palmar, away from the camera). The outline draws the
    overlap as one line.
  - The flat, icon-like gait matches `bb-bob`: the body rocks ±6° onto each stance leg and rises 7.5 u at passing.
- **True side view (later, 3/4).** Thumb side to the viewer, back of the hand leading. The knee then points forward,
  like a human knee.
  - The rig forces a 40–50° backward lean (wrist up and behind, §4.2). The pure profile reads as a long diagonal plank with
    the legs tangled into the curled fingers (render `v-contact-profile`).
  - Turned 30° toward the viewer (`[47, 60, 180]`) it reads but stays busy. Keep it for a "realistic" variant.
  - With the palm leading instead, the knee bends backwards like a bird's and the lean flips. That is an option for a
    "creepy" variant, not the default.

**Hips 15.7 u apart in the back view.** The index hip is on the thumb side. So in alternate halves of the cycle the
legs make an inverted V (index forward) and an X (index crossing behind the middle). The walk has a slight
"catwalk" cross-over. Turning the hand 10–20° in yaw reduces it; the cross-over can also be kept as character.

**Gait diagram, walk (β = 7/12 ≈ 0.58, offsets 0 / 0.5)**

| Leg | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Index | ■ | ■ | ■ | ■ | ■ | ■ | ■ | · | · | · | · | · |
| Middle | ■ | · | · | · | · | · | ■ | ■ | ■ | ■ | ■ | ■ |
| Key pose (Williams' contact method, *The Animator's Survival Kit*; [walk-through](https://animation.monmouth.edu/instruct/?p=351)) | contact | down | · | passing | up | · | contact | down | · | passing | up | · |
| Body | low | lowest | · | high | highest | · | low | lowest | · | high | highest | · |
| Roll (back view) | → index | | | index peak | | | → middle | | | middle peak | | |

**Gait diagram, run (β = 4/12 ≈ 0.33, with flight)**

| Leg | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Index | ■ | ■ | ■ | ■ | · | · | · | · | · | · | · | · |
| Middle | · | · | · | · | · | · | ■ | ■ | ■ | ■ | · | · |
| Body | stance | | | push | flight | flight | stance | | | push | flight | flight |

**Speed bands.** px/s is for the 75 px Agents walker: 140 u = 75 px, so 0.54 px/u.

| Band | Cycle (s) | Steps/s | Step (u) | Speed (u/s) | px/s @75 | β | What changes |
|---|---|---|---|---|---|---|---|
| Stroll | 1.0 | 2.0 | 26 | 52 | 28 | 0.65 | Upright, small steps, little bob (3 u), the thumb still |
| **Walk (brand)** | **0.7** | **2.86** | 34 | 97 | 52 | 0.60 | `bb-bob`: roll ±6°, lift 7.5 u. The thumb swings opposite the near leg |
| Brisk | 0.6 | 3.33 | 42 | 140 | 75 | 0.55 | Leans into the motion (roll 4° in the back view, pitch in 3/4), higher swing lift |
| Run | 0.44 | 4.5 | 50 | 225 | 121 | 0.35 | Flight phase, knees high (PIP 90+ in swing), the thumb pumping |
| Sprint (cartoon) | 0.3 | 6.7 | 56 | 373 | 200 | 0.25 | "Wheel" legs, ink motion arcs behind. No smear or stretch (doc 03 forbids scale) |

Reach check: a foot sweeps 2β × step under the hip during stance: 34 u (stroll), 41 u (walk), 46 u (brisk), 35 u
(run), 28 u (sprint). In the back view the index sweeps only 31 u at ±25° and 37 u at its ±30° limit (§4.2). So the
walk and brisk bands need the soft overshoot (±35° gives 42 u) and help from the body roll, or steps of about 28 u.
P1 tunes this.

**Starts, stops, turns.**

- Start: anticipation (the body dips 3 u and rocks against the direction for 0.12 s), then the leg on the travel
  side swings first.
- Stop: a short last step brings the feet together under the hips, the body overshoots by 2° and settles (a spring,
  ζ ≈ 0.5).
- Turn: none is needed in the back view. Reversing is one in-place stutter step and the roll flips. In the 3/4
  variant, an about-face through the back view: yaw 60 → 120 over one in-place step, 0.25 s.

**Idle.**

- Weight shift: ±2° over 3 s.
- Toe tap: the index taps three times at 4 Hz after 4 s still.
- Cross legs: the index flexes behind the middle.
- Sit on the edge: the hips on the element's corner, the legs dangling over it. The best idle in edge world.
- Look around: a ±20° yaw in the 3/4 variant.

### 3.2 Two legged wide (index and pinky)

**Look and character.** The handshape is the Horns down pose (`src/poses/corna-down.js`, `root [35, −12, 180]`):
middle and ring curled under the thumb, index and pinky as legs 45 u apart. It reads as a stout, bow-legged body
(render `wide-stand-back`): a cowboy, a sumo wrestler, a penguin, a heavy robot. The movement language is weight
transfer: the body rolls over the stance leg.

**Leg mismatch.**

- The pinky is 6 u shorter than the index, and its hip sits 4.5 u nearer the wrist. Standing straight, the index
  foot hangs about 10 u lower (visible in the render).
- Two fixes:
  - Roll the body about 13° toward the pinky: a permanent swagger tilt, which suits the character.
  - Flex the index MCP about 45° into the screen: foreshortened, it shows ~10 u shorter. This keeps the body level.
- Choose per costume. The default is half of each: an 8° roll plus 25° of index flex.

**Gaits.**

- **Waddle** (3/4 or back view): alternate legs, β ≈ 0.67, a big roll (±10–14°) peaking at mid-stance, little
  knee, a short step. In the back view the advance comes from the roll and the spread. In 3/4 it reads as a penguin.
- **Stomp**: a slow waddle (1.4 s cycle). At each contact the body squashes by knee bend (a 4 u drop) and ink ticks
  fly at the foot. Reads as heavy or angry.
- **Sidestep shuffle** (back view, edge world). The wide stance lies along the direction of travel, so the hand
  steps sideways without turning:
  - The lead leg opens, then the trail leg closes.
  - The span runs from ≈ 22 u (both legs in: index spread −22°, pinky +18° relative to the hand axis) to ≈ 88 u (both
    out, ±38–42°). That allows up to ~60 u of advance per cycle.
- **Compass** (glass world only): the hand pivots 180° in the page plane about one planted tip, then about the
  other, like walking dividers across a chart. A gimmick for fast travel. Not in edge world: there it becomes a
  cartwheel, which passes through fingers-up facings (§6.7).

**Gait diagram, waddle (β = 8/12, offsets 0 / 0.5)**

| Leg | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Index | ■ | ■ | ■ | ■ | ■ | ■ | ■ | ■ | · | · | · | · |
| Pinky | ■ | ■ | · | · | · | · | ■ | ■ | ■ | ■ | ■ | ■ |
| Roll | | → index | | index peak | | | | → pinky | | pinky peak | | |

**Gait diagram, sidestep shuffle toward the index side (step-close)**

| Leg | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Index (lead) | · | · | · | ■ | ■ | ■ | ■ | ■ | ■ | ■ | ■ | ■ |
| Pinky (trail) | ■ | ■ | ■ | ■ | ■ | ■ | · | · | · | ■ | ■ | ■ |
| Span | opening | | | wide | | | closing | | | narrow | | |

**Speed bands (u/s):** stomp 40 (1.4 s), waddle 44 (1.1 s, 24 u steps), shuffle 62 (0.8 s, ~50 u per cycle),
compass 140 (0.5 s per half-turn, ~70 u span).

**Starts, stops, turns.**

- Start: the body rolls onto the far leg before the first step (anticipation).
- Stop: feet planted at shoulder width, a roll overshoot of 3° that settles.
- Turn: none for the shuffle. The waddle flips the 3/4 yaw through the back view.

**Idle.** Sway (±3° over 2.5 s), a squat (both knees bend and the body drops 4 u), a single stomp. Avoid any
"horns" flourish or lifting the hand upright (§6.7).

### 3.3 The Thing (four fingers and the thumb)

**Look and character.**

- The source:
  - Thing in the Addams Family. In the 1964 series Ted Cassidy mostly appeared from boxes.
  - In the 1991 and 1993 films, Christopher Hart's hand could, thanks to the effects, run on its fingertips like a
    spider ([Wikipedia](https://en.wikipedia.org/wiki/Thing_(The_Addams_Family))). Hart lay face down on a
    mechanic's dolly with a prosthetic wrist, and his body was rotoscoped out. VFX supervisor Alan Munro wanted Thing
    to move like Fred Astaire ([befores & afters](https://beforesandafters.com/2019/10/07/you-might-be-surprised-how-thing-was-made-for-the-addams-family)).
  - In *Wednesday* (2022), Victor Dorobanțu performed in a blue suit. Makeup added the stitches, and the skin over
    the wrist was added digitally.
- So: palm down, fingers forward, the wrist end held high at the back.
- The fingers are the front legs. The **thumb is the hind leg**: its base is near the wrist, so it is the only digit
  that can hold up the heel. Without it the body is cantilevered off the knuckles.
- The gait idea that makes it Thing: **finger drumming as locomotion**. The impatient pinky-to-index drum roll is a
  metachronal wave, and Thing's walk is that roll travelling.

**Views.**

- Front-high (fingers toward the camera, seen from 40° above, `[50, 0, 180]`). Reads as a creature: a dome body on
  four short legs (render `thing-high`).
- Thumb-side profile (`[−58, 90, 58]`). Shows the raised wrist and the scuttle, but the four fingers merge into one
  ink mass (render `thing-profile`). Use it for runs, where speed carries the read.
- The top view is "a hand on the glass": that is the crawl.

**Rig fit.** With the finger axis tipped down 20–30° and the knuckles 28–34 u above the ground, the index, middle
and ring reach at least 26 u ahead of their knuckles and 24 u behind them within limits. The pinky is the short leg:
it reaches 15–22 u ahead and behind, enough for the ±12 u sweep of the walk band. Under the knuckle the fingers arch
with PIP 30–97° (the pinky least, the middle most; planar scan, Appendix A). The thumb is short (26 u free), so as the
hind leg it plants close under the heel. That is fine for a cartoon.

**Gait diagram, walk = wave gait (β = 0.8; columns are tenths; one digit swings at a time, back to front)**

| Leg | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Thumb (hind) | · | · | ■ | ■ | ■ | ■ | ■ | ■ | ■ | ■ |
| Pinky | ■ | ■ | · | · | ■ | ■ | ■ | ■ | ■ | ■ |
| Ring | ■ | ■ | ■ | ■ | · | · | ■ | ■ | ■ | ■ |
| Middle | ■ | ■ | ■ | ■ | ■ | ■ | · | · | ■ | ■ |
| Index | ■ | ■ | ■ | ■ | ■ | ■ | ■ | ■ | · | · |

**Gait diagram, trot (β = 0.5): two alternating groups, each spanning both sides**

| Group | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A: index + ring | ■ | ■ | ■ | ■ | ■ | ■ | · | · | · | · | · | · |
| B: middle + pinky + thumb | · | · | · | · | · | · | ■ | ■ | ■ | ■ | ■ | ■ |

**Gait diagram, gallop: a "drum-roll landing" (the thumb pushes off; the fingers land pinky to index)**

| Leg | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Thumb | ■ | ■ | ■ | · | · | · | · | · | · | · | · | · |
| Pinky | · | · | · | · | ■ | ■ | ■ | · | · | · | · | · |
| Ring | · | · | · | · | · | ■ | ■ | ■ | · | · | · | · |
| Middle | · | · | · | · | · | · | ■ | ■ | ■ | · | · | · |
| Index | · | · | · | · | · | · | · | ■ | ■ | ■ | · | · |
| Body | push | | | flight | land | | | | | push-off | flight | flight |

**Speed bands.**

| Band | Cycle (s) | Stride per cycle (u) | Speed (u/s) | β | What changes |
|---|---|---|---|---|---|
| Creep | 1.2 | 30 | 25 | 0.8 | Wave gait, the body low, the wrist barely up |
| Walk | 0.6 | 30 | 50 | 0.8 | Wave gait. The body rises; the drum roll is audible-looking |
| Trot | 0.36 | 36 | 100 | 0.5 | Two beats, the wrist higher, a small bob per beat |
| Gallop | 0.25 | 60 | 240 | ~0.25 | A flight phase, the body pitching nose-down on landing |
| Scuttle (cartoon) | 0.12 | 24 | 200 | 0.5 | Short, very fast trot (about 8 Hz): the "spider" run of the films |

**Starts, stops, turns.**

- Start: it rises onto its tips (PIP flex releases, the body lifts 6 u), then goes.
- Stop: skids, all digits planted, the wrist dips then lifts (a spring).
- Turn: a pirouette. The fingers step around the body centre with the wave order; yaw is limited to about 45° per
  cycle. In the profile view it flips through the front-high view.

**Idle.**

- Drumming: the pinky-to-index roll at 8–10 Hz, three rolls, a pause.
- Tiptoe rise.
- Standing on four digits while the index points or taps, or the hand plays an emote that uses only the free digit
  (needs joint masks, §7 W2).
- A thumbs up (the Thumbs up emote exists), or a snap once doc 05's Snap emote is built.

### 3.4 Spider (all five digits)

**Look and character.** Classic hand play: the hand-spider, Itsy Bitsy Spider. Legs arch (knees above the body) and
the body is a dome. A spider with five legs is believable: spiders that lose legs walk on fine. Wolf spiders missing
two legs mostly switch to a tripod-like gait that is more statically stable, or keep their gait and change its
timing ([Wilshin et al., JEB 2018](https://journals.biologists.com/jeb/article-split/221/18/jeb174268/260/Limping-following-limb-loss-increases-locomotor)).

**Views.**

- **Edge world, front-high crab** (fingers toward the camera, 25–40° from above, `[50, 0, 180]` to `[65, 0, 180]`).
  - The legs arch down on both sides of a dome body (renders `spider-front-25` and `spider-front-40`), with the thumb
    as the far-right leg.
  - It walks sideways like a crab spider (Thomisidae walk sideways), so it never turns to reverse: the wave just
    runs the other way.
  - Limit: MCP spread is only ±30°, so the legs bunch near the centre instead of radiating. Add the soft 10°
    overshoot on the outer legs and splay the thumb wide.
- **Glass world, top view** (bind facing).
  - Shallow arches (MCP 30°, PIP 35–40°) keep the legs long on screen. Deep arches foreshorten them into stubs
    (render `spider-top`).
  - Statically it reads as a splayed hand pressed on the glass (render `spider-top-long`). Motion does the reading,
    plus contact ticks or dots.
  - This is "a spider on your screen".

**Gait diagram, walk = metachronal wave (β = 0.8; columns are tenths; walking toward the thumb side)**

| Leg | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Pinky (trailing) | · | · | ■ | ■ | ■ | ■ | ■ | ■ | ■ | ■ |
| Ring | ■ | ■ | · | · | ■ | ■ | ■ | ■ | ■ | ■ |
| Middle | ■ | ■ | ■ | ■ | · | · | ■ | ■ | ■ | ■ |
| Index | ■ | ■ | ■ | ■ | ■ | ■ | · | · | ■ | ■ |
| Thumb (leading) | ■ | ■ | ■ | ■ | ■ | ■ | ■ | ■ | · | · |

**Gait diagram, trot = alternating 2/3 (β ≈ 0.58)**

This is the five-leg analogue of the spider's alternating tetrapod (L1 R2 L3 R4 against R1 L2 R3 L4). Walking spiders
hold β ≈ 0.63–0.68 (*G. rosea*, [Hao et al. 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6935789/)), and β drops as
they speed up toward aerial phases ([Spagna et al. 2011](https://doi.org/10.1636/b10-45.1)).

| Group | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A: index + ring | ■ | ■ | ■ | ■ | ■ | ■ | ■ | · | · | · | · | · |
| B: thumb + middle + pinky | ■ | · | · | · | · | · | ■ | ■ | ■ | ■ | ■ | ■ |

**From wave to trot as speed rises.** Wilson described insect gaits as one continuum, from slow wave gaits through
tetrapod to tripod as stance shortens ([Wilson 1966](https://doi.org/10.1146/annurev.en.11.010166.000535)). A static
stability model of *Drosophila* predicts the same speed-dependent continuum, tetrapod-like when slow and tripod when
fast, rather than discrete gaits ([Szczecinski et al., JEB 2018](https://cob.silverchair.com/jeb/article/221/22/jeb189142/20759/Static-stability-predicts-the-continuum-of)).
So the spider should interpolate phase offsets with speed, not cut between tables (§5.2).

**Speed bands (u/s):** creep 24 (1.0 s), walk 56 (0.5 s), trot 114 (0.28 s), scuttle 175 (0.16 s, body low, β 0.4).

**Starts, stops, turns.**

- Start: a freeze (0.2 s), then a burst. Spiders accelerate abruptly, and the stutter is the character.
- Stop: an instant halt, the legs settling one by one.
- Turn (glass world): on the spot, each foot's target rotating about the body centre and stepping in wave order.

**Idle.**

- A single leg lifts and resettles every 2–5 s.
- The body "breathes": ±1 u.
- Two front legs groom.
- **Startle**: when the pointer comes within ~80 px, all legs curl into a fist (the Fist pose) and uncurl after
  1.5 s.
- **Thread** (edge world): it drops from an element's underside on an ink line (the `line` overlay), dangles and
  climbs back.

### 3.5 The brand's Crawl (note)

Crawl is not one of the four requested styles. But the brand has it, and it is the glass-world sibling of the Thing.
In a crawl the palm stays on the page. The fingertips reach forward (MCP flex releasing, the legs lengthening on
screen) and pull back (flexing), dragging the heel: an army crawl, like the severed-hand crawlers of horror films.
From the top view the fingers "telescope", which reads clearly. The gait is the same wave engine with β ≈ 0.9 and the
body in contact. A crawl that runs down the page, scanning, is the `scan` loop made literal.

---

## 4. Rig fit (measured)

### 4.1 Legs

| Digit | Hip (MCP) in hand frame (u) | Hip → cap centre (u) | + cap to tip (u) | Cap radius | vs index |
|---|---|---|---|---|---|
| Index | (−23.2, 57.5) | 36.6 | 43.9 | 7.3 | 1.00 |
| Middle | (−7.5, 58.0) | 45.5 | 53.0 | 7.5 | **1.24** |
| Ring | (7.9, 56.5) | 41.3 | 48.2 | 6.9 | 1.13 |
| Pinky | (22.0, 53.0) | 30.6 | 36.8 | 6.2 | **0.84** |
| Thumb (MCP → tip, free part) | — | 19.0 | 26.3 | 7.3 | 0.52 |

- Hip spacing: index–middle 15.7 u; index–pinky 45.4 u, with the pinky hip 4.5 u nearer the wrist.
- The body (palm, 60 × 62 × 21 u) is bigger than any leg is long. Every walker is "big body, short legs": cute, and
  it sets the stride (≈ 1 leg length).
- **The foot is the cap.** A half-round cap's silhouette is the same at every rotation. So locking the cap centre
  at a cap radius above the ground looks perfectly planted, even though the true contact point rolls. Put the cap's
  lowest surface point on the ground line's centre: the foot's 6 u ink and the line's ink then overlap into one
  stroke (the shared-stroke rule).

### 4.2 Knee direction and lean (side view)

The PIP flexes toward the palm.

- With the **back of the hand leading**, the knee points forward like a human's. But putting a foot ahead of the hip
  needs MCP hyperextension, which is limited to −25° (−35° with MotionLayers' soft overshoot).
- So the hand must lean back. Planar IK scan: cap centres one cap radius above the ground, contacts at ±S/2 under
  the index hip, mid-swing clearance 6 u (5 for the pinky), DIP = 2/3 PIP. S is the span between a foot's front and
  back contacts (its stance sweep; the stride of §1 is S/β). Each cell is the largest S and the hip height above the
  ground (u) where it is reached:

| Lean (wrist up and back) | V walker (index + middle), hip ≤ 36 u | V walker, hip ≤ 50 u | V with soft overshoot (MCP ≥ −35), hip ≤ 36 u | Wide (index + pinky), level body |
|---|---|---|---|---|
| 30° | 10 u @ 36 | 28 u @ 42 | 22 u @ 36 | 14 u @ 32 |
| 35° | 16 u @ 36 | 32 u @ 41 | 32 u @ 36 | 16 u @ 31 |
| 40° | 22 u @ 36 | 40 u @ 39 | 50 u @ 35 | 22 u @ 31 |
| **45°** | **34 u @ 36** | 46 u @ 37 | 54 u @ 33 | 26 u @ 30 |
| **50°** | **50 u @ 35** | 50 u @ 35 | 58 u @ 31 | 28 u @ 28 |
| 55° | 54 u @ 33 | 54 u @ 33 | 60 u @ 28 | 34 u @ 27 |

- The middle finger is the limiting leg of the V walker. Alone, the index reaches the scan's 60 u cap at any lean
  ≥ 30°; the middle needs ≥ 45° to reach it with the hip at 36 u or lower.
- A higher hip trades knee bend for stride: at 40° the V walker gets 40 u with the hip at 39 u, but the index then
  bends only ≈ 40° at the PIP under the hip (≈ 55° at 45° and a 36 u hip), so the walk reads stiffer.
- The pinky limits the Wide walker: it is 6 u shorter than the index and its hip sits 4.5 u nearer the wrist (3–4 u
  higher here). With a level body it gets only 14–34 u. Rolling the body toward the pinky (the swagger tilt, §3.2)
  lets each leg stand at its own hip height, which raises the stride to ≈ 52–56 u, pinky-limited.
- With the **palm leading**, the problem mirrors: the back contact fails instead. Lean the other way, and the knee
  bends backwards like a bird's.
- **Back view:** none of this applies. The stride comes from spread (±30° plus the bind splay): 2 · L · sin 25° ≈ 31–38 u.
  Lift comes from flex foreshortening. A leg longer by 9 u can be shortened on screen by flexing it ~36°.

### 4.3 Render check (key poses, 520 px, front camera)

**Unverified.** These verdicts were made on renders that were not kept, and only their facings were written down,
not the leg and passenger angles, so nobody can look at them again or re-make them exactly. Treat each verdict as a
working assumption. P0 re-renders every key pose with the recipe in Appendix A, writes each render's root and joints
into the table there (so `shot.mjs` re-makes it exactly), and confirms or corrects the verdicts before the default
views are fixed.

| Render | Facing | Reads as | Verdict (unverified) |
|---|---|---|---|
| `v-contact-profile` | `[−66, 90, 67]`, lean 47° | A diagonal plank. The legs tangle into the curled ring and pinky | No |
| `v-contact-34`, `v-passing-34` | `[47, 60, 180]` | A leaning body with the legs readable, but busy | Later variant |
| `v-scissor-back` | `[0, 0, 180]` | A clean rounded body, one leg planted on a diagonal, the other a lifted stub | **Yes** |
| `wide-stand-back` | `[0, 0, 172]` | A stout body on two wide legs. The index foot is ~10 u lower | **Yes**, with compensation |
| `wide-step-34` | `[0, 35, 172]` | One-legged stand, the pinky lifted | Yes |
| `thing-profile` | `[−58, 90, 58]` | A crouched creature; the four fingers merge into one ink mass | Runs only |
| `thing-high` | `[50, 0, 180]` | A dome body on four short legs | **Yes** |
| `spider-top` (deep arch) | `[0, 0, 0]` | A hand with stubby fingers | No |
| `spider-top-long` | `[0, 0, 0]` | A splayed hand on the glass | Glass world only, with motion |
| `spider-front-25`, `-40`, `-step` | `[65, 0, 180]`, `[50, 0, 180]` | A dome body with arching legs; the legs bunch toward the centre | **Yes** |

---

## 5. Algorithms

### 5.1 Options

| Approach | How it works | Pros | Cons | Fit here |
|---|---|---|---|---|
| **Keyframed cycles** | Authored loops (contact, down, passing, up), played in place; speed matched to stride | Full art control, poster frames, cheap | Feet slide unless speed equals stride over cycle time. No terrain, no turns. One clip per style per band. Transitions are hard | P0 spike, posters, thumbnails |
| **Procedural, phase-driven** | A clock per leg (offset, β by speed); swing from lift-off to a predicted landing; IK | Speed-continuous, foot-locked, terrain-aware, small data | Needs IK and tuning. Can look mechanical without overlays | **Core** |
| **Procedural, trigger-driven** | A leg steps when its foot is farther than a threshold from where it should land. Legs step in alternating groups, so neighbours never swing together ([Godot spider](https://80.lv/articles/ik-driven-procedural-spider-locomotion-in-godot-4-5): diagonal pairs) | Emergent coordination, great for many legs and irregular ground, reacts to shoves | Rhythm is irregular, bipeds look drunk | **Spider and Thing on rough ground**, gated by the clock |
| **Hybrid** | The clock sets the rhythm, triggers allow early or late steps, IK places the feet, overlays add character ([Rosen, GDC 2014](https://www.gamedeveloper.com/design/video-an-indie-approach-to-procedural-animation): very few keyframes plus code; [Rain World](https://unity.com/blog/exploring-procedural-design-rain-world): limbs drawn over a simple body and animated in code) | The best of both | More moving parts | **Recommended** |
| Learned (motion matching, phase networks) | Pose databases or networks driven by phase | Natural motion | No data of hands walking as creatures: finger-walking research maps two walking fingers onto human motion, the reverse problem ([Lockwood & Singh 2012](https://www.dgp.toronto.edu/~lockwood/FingerWalking), [FingerPuppet 2024](https://doi.org/10.1145/3613905.3650840), [TouchWalker 2025](https://arxiv.org/abs/2511.07860)). Heavy, off-brand | No (but a two-finger trackpad "walk the hand" input is a later idea from that work) |
| **Physics-based** | Torque-driven joints with balance feedback ([SIMBICON](https://www.cs.ubc.ca/~van/papers/Simbicon.htm)), an active ragdoll in a WASM engine ([Rapier](https://rapier.rs/), [three + Rapier](https://sbcode.net/threejs/physics-rapier/)), or reinforcement learning | Real reactions to pushes and edges | Wobbly and hard to art-direct. Not deterministic (shots, strips). A WASM dependency. A rig with no colliders. Weeks of tuning | **No for walking**; physics "moments" only (§5.8) |

### 5.2 Gait clock and speed bands

- One phase `φ ∈ [0, 1)` per walker, advanced by `dφ = dt / T(v)`. Leg *i* is in stance while
  `(φ − offsetᵢ) mod 1 < β(v)`.
- `T(v)`, `β(v)`, the offsets, lift height, lean and bob are **interpolated between speed bands** (§3), not
  switched. For the spider and the Thing, the offsets themselves blend from wave to trot, which is Wilson's continuum.
- Run/walk changes with hysteresis (run above `v₁`, back to walk below `0.9 v₁`). A flight phase appears when
  β < 0.5.
- **Size scaling (dynamic similarity).** At the same Froude number `v² / (g L)`, animals of different sizes move
  alike. Humans switch to running near Fr ≈ 0.5
  ([walk-run transition](https://en.wikipedia.org/wiki/Transition_from_walking_to_running)).
  - So when a walker is drawn larger, slow its cadence by `√(H₀ / H)` and raise its px speed by `√(H / H₀)`.
  - A 48 px cursor-sized walker steps faster than a 128 px one, and both look like the same creature.
  - The bands above are for H₀ = 75 px.

### 5.3 Foot placement, swing and lock

- **Landing point** (re-evaluated during swing):
  `x_land = hip_proj(t_land) + v · β · T / 2 + k · (v − v_goal) + rest_offset`.
  This is Raibert's neutral point plus a correction: landing ahead of it slows the body and behind it speeds it up
  (Raibert, *Legged Robots That Balance*, MIT Press 1986; the same formula, `t_stance / 2 · v + k (v − v_ref)`, as
  used on a quadruped robot: [Yang et al. 2020, eq. 17](https://arxiv.org/abs/2008.00191)). `rest_offset` is the leg's
  natural splay.
  - In edge world, `x_land` is snapped onto the surface under it.
  - If there is none (an edge), the step shortens, or the navigator plans a hop or a drop.
- **Swing arc.** Horizontal progress is an eased curve (smoothstep). Vertical is a fast lift (apex at 35–40 % of
  swing) and a slower set-down. A leg that crosses behind another (back view) adds flex for depth.
- **Lock.** At touchdown the foot's anchor is recorded (§6.3). During stance the IK target is the anchor turned into
  rig space every frame (the sprite's mirrored holder included).
- **Measures.**
  - Slip: a planted cap centre's drift in page px per frame. Target < 0.25 px.
  - Residual: IK error at touchdown. A residual above 1 u shortens the next steps.

### 5.4 Coordination rules (multi-leg)

Simplified rules from insect coordination (Wilson, Cruse), on top of the clock:

1. A leg may not lift while either neighbour is in swing. Neighbours: index–middle–ring–pinky in a row, and the
   thumb next to the index.
2. A leg past its rear comfort limit is "urgent" and lifts as soon as rule 1 allows, even early in its phase.
3. A leg that touches down nudges the next leg in the wave to lift (it advances that leg's phase by up to 0.1).
4. Bipeds use the clock only (rules 1–3 off), so their rhythm stays regular.

### 5.5 Body controller

| Channel | Source | Notes |
|---|---|---|
| Position (the pin) | Path controller: speed profile (accel 600 u/s², decel 900 u/s²), arrive radius | Root motion (§5.7) |
| Height | Average stance-foot ground height + style height + bob | Bipeds: lowest just after contact (the "down" pose), rising through passing to the "up" pose (§3.1) |
| Lean (pitch in side views, roll in the back view) | `lean(v)` plus acceleration × gain | Into acceleration, back on braking, through a spring (ζ ≈ 0.6) |
| Sway (roll toward the stance leg) | Phase | Wide ±10–14°, Two legged ±6° (`bb-bob`) |
| Heading | Path tangent (glass world); facing side (edge world) | Turn rate limited to about 360°/s (spider) or 45° per cycle (Thing) |
| Secondary | Damped springs like Ragdoll's: thumb arm swing (Two legged), heel bob (Thing) | Reuse the Ragdoll spring and substep code, not the Ragdoll layer |

### 5.6 IK on finger chains: what walking needs from the parallel IK work

| # | Need | Why |
|---|---|---|
| K1 | `solveDigit(digit, target, opts)`. The target is the **cap centre** in hand space (the rig parent's space for mirrored sprites) | The ground contact is a cap radius below it (§4.1) |
| K2 | The knee always bends palmar (no flip). DIP coupled to the PIP (≈ 2/3) by default; uncoupled on request | Walking legs never hyperextend the knee. Coupling makes MCP + PIP a 2-DOF planar solve: exact and fast |
| K3 | MCP spread solved from the target's lateral component | The back view's stride is spread |
| K4 | Limits per call. The walker may allow MCP −35° (the soft overshoot) | §4.2: lean versus limits |
| K5 | Returns the angles **and the residual** (reach error) | The gait shortens steps that cannot be reached |
| K6 | Thumb: CMC (3 DOF) + MCP + IP with a fixed CMC twist per style, or CCD/FABRIK ([FABRIK](https://www.andreasaristidou.com/FABRIK), [three CCDIKSolver](https://threejs.org/docs/pages/CCDIKSolver.html), [foot placement walk-through](https://docs.vulkan.org/tutorial/latest/Advanced_glTF/Procedural_Animation_IK/04_foot_placement.html)) | The Thing's hind leg and the spider's fifth leg |
| K7 | ≤ 0.02 ms per leg; deterministic | Five legs per walker and several walkers per frame |
| K8 | Writes nothing to the rig: angles only | WalkLayer turns them into deltas over the base |

A dedicated analytic solver is enough for the four fingers. The PIP is found by bisection on the hip-to-target
distance (the coupled leg's length shrinks monotonically with PIP flex). Then the MCP flex comes from the angle to
the target, and the spread from the lateral offset.

### 5.7 Root motion versus in place

| Mode | Who moves the body | Feet | Use |
|---|---|---|---|
| **In place (treadmill)** | Nobody: the pin stays still and a virtual ground scrolls at −v | Locked to the scrolling ground | P0 and P1, the main stage, the cursor (if ever) |
| **Path-driven (recommended)** | The path controller moves the sprite pin at `v(t)` | Locked to page anchors; the legs follow | Every walker on the page |
| **Clip root motion** | An authored clip carries a root track (hop up, drop, climb over, a cartwheel in glass world); the controller reads its delta | Clip contacts mark lock times | Discrete moves between surfaces |

The pin is the **hips point**, a derived marker such as `{ between: ['index_knuckle', 'middle_knuckle'] }`, so the
body's path is smooth. The layer's bob and lean are `DeltaFrame.p` and `q` around it. MotionLayers' float hotspot
already keeps the pinned base point fixed while layers move the hand around it.

### 5.8 Physics, only as moments

| Moment | How |
|---|---|
| Picked up by the user (pinch-drag on the walker) | WalkLayer off. Ragdoll on, driven by the pointer (it exists). The legs dangle |
| Dropped or walking off an edge | Ballistic fall of the pin (a cartoon gravity of about 2400 u/s², turned into px by the sprite's size), Ragdoll on, landing on the first surface below |
| Landing and recovering | A "get up" clip (0.4 s): squash by knee bend, Ragdoll blended out, WalkLayer in, the gait restarting at stance |
| Shoved by the pointer | Trigger rule 2 (urgent steps) plus a body spring impulse: steps to catch itself, no physics engine |

### 5.9 Locomotion state machine

```
          ┌──────── idle (fidgets) ◄──────────────┐
          │            │ goal set                 │ arrived
          ▼            ▼                          │
     startle ◄──── start (anticipation) ──► walk/run (bands) ──► stop (settle step)
   (spider)            ▲                     │      ▲
                       │                     ▼      │
                       └── turn (style rule) ◄─ action (hop, drop, climb, thread: clip root motion)
   any state ──(user drags)──► held (Ragdoll) ──(release)──► fall ──► land ──► idle
```

---

## 6. Walking on the page

### 6.1 Ground sources (edge world)

| Source | How | Notes |
|---|---|---|
| Opt-in elements | `[data-walk]` (or a selector list: buttons, inputs, cards, progress bars, the panel's sections) → `getBoundingClientRect()` top edge | Opt-in by default: a heuristic over the whole DOM walks on invisible wrappers |
| Text lines | `Range.getClientRects()` over a text node: one rect per line box ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Range/getClientRects)) | Walking on the words. A helper could walk along the line it is reading. Ground is the line's top, or its baseline |
| Viewport floor | The window's bottom edge (and sides as walls) | Always there: the fallback ground, like Shimeji's |
| Walls and ceilings | The sides and bottoms of the same rects | Spider and Thing (short hops) only |
| Exclusions | `[data-walk=none]`, the stage canvas, elements under the pointer, focused inputs | Never stand on what the user is using |

A surface is `{ el, edge: 'top' | 'left' | 'right' | 'bottom', x0, x1, y }` in client px, kept as element-relative
offsets and turned into client coordinates at read time.

### 6.2 Surface graph and moves

| Link | Rule (body height *h* ≈ the walker's 140 u in px) | Cost | Who |
|---|---|---|---|
| Walk | The same surface, x between `x0 + foot` and `x1 − foot` | distance / v | all |
| Drop | Off an end, onto a surface below within 6 h whose span covers the landing x | 1 + fall time | all |
| Hop up | Onto a surface ≤ 1.2 h above, horizontal gap ≤ 1 h | 2 | Two legged, Thing |
| Gap jump | The same height ±0.3 h, gap ≤ 1.5 h | 2 | Two legged (run), Thing (gallop) |
| Climb | Up or down a wall to the top of the box or to a ceiling | 1.5 × length | Spider; the Thing ≤ 0.5 h |
| Thread | From a bottom edge straight down to a surface below; an ink `line` overlay | 1 + length / v | Spider |
| Float | No ground route within a distance budget: lift off and glide (today's helping hand) | 5 | all (the fallback) |

The search is A* over surfaces, with the moves as edges, rebuilt lazily when the ground changes (§6.3). Glass world
uses steering (seek, arrive, avoid regions such as the text being read or a 60 px disc around the pointer, wander
for idle) and needs no graph.

### 6.3 Anchors, scroll and layout changes

- **Feet are anchored to the element they stand on** (element plus offset, read back as a client point every frame).
  - Scroll, a layout shift or an element animating then carries the planted feet.
  - The body follows through the IK and the controller: the walker rides the page.
- A ResizeObserver and an IntersectionObserver on ground elements, plus `scroll` and `resize` listeners, mark the
  graph dirty ([ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver)).
- An element that disappears under a foot triggers a fall (§5.8).
- **Rect reads:** at most once per animation frame, all in one batch, before any write. Walkers write only
  `transform` on their own canvases, so there is no layout thrash.

### 6.4 Agent behaviours ("hands as agents")

| Agents state or need | Walker behaviour |
|---|---|
| "walking · 62%" (progress) | Walks the progress bar's top edge. x follows progress, speed follows its rate. It idles (toe tap) when progress stalls and sits on the end at 100 % |
| Go to a control and press it (Clicker) | Walks to the control's top edge or beside it, then: Two legged **stomps** it with a foot (the cap is the click point), the Thing presses with its index while standing on four, the Spider taps with a front leg. A `click` event at contact (doc 03 §7) |
| "Crawling (scanning logs)" | Glass-world crawl down the log list, line by line. Pauses on a match |
| Waiting on you | Sits on the edge of the element that needs input. Knocks on it (doc 03's planned `knock` emote; not built yet) |
| Follow the user (helping hand, grounded mode) | Walks along the surface under the cursor's x. Floats (today's spring) when the cursor is far above any ground or the route is long |
| Done | A thumbs up while standing (needs joint masks), then walks off-screen (the "a job closes and the hand leaves" exit) |

The **cursor hand never walks**: it is the pointer and must stay pinned to it. Walking is for sprites with goals of
their own: the helping hand and any crew hands.

### 6.5 Mapping onto the sprites

| Piece | Today | For walking |
|---|---|---|
| HandSprite pin | A marker or the hotspot pinned at a client point; the canvas follows by transform | Pin the **hips point**. The path controller calls `setPin` each frame |
| Canvas fit | Grows in 16 px steps, shrinks only with 48 px of slack | Settles after one cycle. Better: a fixed canvas for the gait's envelope, to avoid any refit mid-walk |
| Drawing | Only when something moved | Every frame while walking (~0.3 ms draw, ~0.8 ms with skinning, per the architecture's numbers). Budget about 3 walkers at 60 fps on a laptop; crews need §6.6 |
| MotionLayers | `[emotes, ragdoll]` (the helping hand puts its attention and talk layers first) | `[walk, emotes, ragdoll]` (helping hand: `[walk, attention, talk, emotes, ragdoll]`): walk first, so the others play on top, with joint masks |
| Helping hand | A critically damped spring to a floating goal | Adds a grounded mode (§6.4). Talk and reactions pause the gait (idle stance) |

### 6.6 Performance

- **Stepped cadence for crews.** Pose the walker at 12–15 fps, but then **step the pin at the same instants**.
  Otherwise the planted feet slide with the smoothly moving canvas between pose updates (up to v / 12 px). The result
  is a stop-motion look, which suits the hand-drawn brand. It is doc 03's open question 5 ("on twos").
- Lower the rig resolution for walkers under 48 px. Skip skinning on frames that only translate.

### 6.7 Accessibility, reduced motion and culture

| Topic | Rule |
|---|---|
| Decorative | Walkers are `aria-hidden` and `pointer-events: none`, and never cover the text being read or the focused control. Agent status is also given in words (the Agents canvas does) |
| Moving content | Anything that moves for more than 5 s must be possible to pause, stop or hide ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)). Walkers idle when not on a task and have a switch |
| Reduced motion | No leg cycling and no bob. The walker glides at most 0.3 s in its poster pose (contact), or fades out and in at the destination. Contact ink is drawn complete |
| V walker | Never upright with the back of the hand to the viewer (the V insult in the UK, Ireland, Australia, New Zealand and South Africa; cultural doc, summary). So no cartwheel, no "lying on its back, legs up" |
| Wide walker | It is the horns-down shape (cultural F2): it wards off bad luck in Italy, and it is the "Horns Down" taunt in US college sports. Agent states may never be `rude`, `political` or `reference`; horns down is `context`. Needs the cultural reviewer (Q9) |
| Spider | Arachnophobia: an option to turn creepy styles off, and the startle never moves toward the pointer |

---

## 7. Recommended architecture

```
 page ──► Ground ───────────────┐            (edge: surfaces + anchors; glass: plane + avoid regions)
                                ▼
 goal ──► Navigator ──► path + moves ──► Locomotor ──► sprite.setPin(hips)     (root motion)
                                              │  v, heading, body height/lean/roll (springs)
                                              ▼
                                         GaitEngine ◄── gait data (src/gaits/<id>.js)
                                              │  per-leg phase, stance/swing, landing points, anchors
                                              ▼
                                           LegIK (shared with the fingertip IK work)
                                              │  joint angles, residuals
                                              ▼
                     WalkLayer (a MotionLayer): Δ = IK − base, q = lean/roll/yaw, p = bob
                                              ▼
                                  MotionLayers [walk, emotes(masked), ragdoll] ──► rig (one write)
```

| Module (proposed) | Owns | Talks to |
|---|---|---|
| `src/walk/Ground.js` | Surfaces from the DOM, anchors, invalidation, batched rect reads | Navigator, GaitEngine (ground height under a foot) |
| `src/walk/Navigator.js` | A* over surfaces (edge), steering (glass), moves | Locomotor |
| `src/walk/Locomotor.js` | Speed profile, the pin, heading, body springs, the state machine (§5.9), actions with clip root motion | GaitEngine, HandSprite |
| `src/walk/GaitEngine.js` | Clock, bands, offsets, coordination rules, landing points, swing arcs, lock | LegIK, WalkLayer |
| `src/walk/LegIK.js` | Or an import from the IK work: K1–K8 | — |
| `src/anim/WalkLayer.js` | Composes the DeltaFrame; style overlays (thumb arm, idles); ink (contact ticks, run arcs, ground line) | MotionLayers |
| `src/gaits/*.js` + `index.js` | One file per style, data only (like poses and emotes) | GaitEngine |
| `src/ui/WalkPanel.js` (later) | Style, speed, "walk to…", show the ground | app |

**Gait data sketch** (illustrative, not final):

```js
export default {
  id: 'two-legged',
  label: 'Two legged',
  worlds: ['edge'],
  stance: { facing: [0, 0, 180], joints: { /* ring, pinky curled; thumb across (as in Peace) */ } },
  hips: { between: ['index_knuckle', 'middle_knuckle'] },
  legs: { index: { offset: 0 }, middle: { offset: 0.5 } },
  passengers: { thumb: { swing: 'arm', gain: 0.6 } },
  bands: [
    { id: 'stroll', speed: 52, cycle: 1.0, duty: 0.65, lift: 5, bob: 3, roll: 3 },
    { id: 'walk', speed: 97, cycle: 0.7, duty: 0.6, lift: 8, bob: 7.5, roll: 6 },   // bb-bob
    { id: 'run', speed: 225, cycle: 0.44, duty: 0.35, lift: 14, bob: 10, lean: 8 },
  ],
  moves: ['hop', 'drop', 'gap'],
  idles: [{ id: 'toe-tap', after: 4 }, { id: 'sit-edge', after: 8 }, { id: 'weight-shift' }],
  ink: { contact: { type: 'ticks', from: 'run' }, run: { type: 'arcs', from: 'sprint' } },
};
```

**Requirements on shared modules**

| # | Module | Requirement | Phase |
|---|---|---|---|
| W1 | MotionLayers | Accept a WalkLayer first in `layers` (it already composes deltas; no change to the contract) | P0 |
| W2 | MotionLayers / EmoteController | **Joint masks**: an emote played over a walker touches only the joints it is allowed (the free digits, the wrist) | P3 |
| W3 | spec.js | A derived `hips` marker per style (`{ between: […] }`, as `pinch` already is) | P1 |
| W4 | HandSprite | `fixedSize` (a canvas for the gait's envelope). `setPin` already only moves the canvas; the walker must not change `marker` mid-walk, which glides | P2 |
| W5 | LegIK | K1–K8 (§5.6) | P1 |
| W6 | WalkLayer | `timeScale` and `seek(φ)` like the emotes, for frame strips | P0 |
| W7 | Ground | `surfaces()`, `groundAt(x, below)`, `anchor(el, point)` → a live client point | P3 |
| W8 | app / URL | `walk=<style>`, `walkSpeed=`, `walkWorld=edge` or `glass`, `walkView=` for shots | P0 |

---

## 8. Prototype plan

| Phase | Ships | Exit criteria | Depends on | Size |
|---|---|---|---|---|
| **P0 · Treadmill spike** | WalkLayer with analytic leg curves (no IK) on the main stage: Two legged (back view and 3/4), Wide (back), Thing (front-high), Spider (front-high, top). A scrolling dotted ground line. `?walk=` | Frame strips of one cycle per style at walk speed, at 48, 75 and 128 px. The §4.3 key poses re-rendered, their joints recorded in Appendix A. A readability verdict per style and view (owner review). No console errors | — | S |
| **P1 · IK and foot lock** | GaitEngine (clock, bands, swing, lock against the treadmill ground), LegIK (or the parallel one), body springs, `hips` marker | Foot slip < 0.25 px per frame on the treadmill. No joint beyond limit + 10°. Speed slider continuous with no pops between bands | Fingertip IK | M |
| **P2 · A sprite that walks** | Locomotor plus a walker HandSprite walking the viewport floor to the pointer's x (oneko-style), with starts, stops and turns. Fixed canvas | Real-mouse sequences (`pointer.mjs`): reaches its goal, never under the pointer. Draw cost logged (`sprite.stats`) | P1, W4 | M |
| **P3 · The page as ground** | Ground (opt-in surfaces, text lines), Navigator (A*, hop, drop), anchors (scroll and layout), agent demos: the helping hand's grounded mode, "walk to Say it and stomp it", the progress walker | Survives scroll, resize and element removal (falls). Rect reads ≤ 1 batch per frame. Reduced-motion path | P2, W2, W7 | L |
| **P4 · Styles** | Thing (wave, trot, gallop, drumming idle), Spider (wave to 2/3 continuum, walls and ceilings, thread, startle), Wide (waddle, shuffle, glass compass), Crawl (glass) | Strips per style × band. The cultural reviewer signs off on the Wide walker. A creepy-styles switch | P3 | L |
| **P5 · Moments and polish** | Pick up, drop and get up; contact ticks and run arcs; idles library; an optional stepped cadence for crews | Six walkers at 60 fps on a laptop (or on twos without foot slip) | P4 | M |

**Tooling to add along the way:**

- `scripts/walk-strip.mjs`: seeks the gait clock and renders a strip per style and band, with the foot-slip metric
  per frame.
- A treadmill shot mode for `shot.mjs`.
- A `check:walk` self-test (limits, slip, residuals over a scripted path).

---

## 9. Open questions

1. **View per style.** Is the back-view "pictogram" walk (§3.1) the brand's Walk? The identity canvas file is not in
   the repo. What exactly does the Walk icon show: a back view or a side view, a lean?
2. **Crawl:** top view on the glass, or a climber on a wall? It decides whether glass world ships with P3 or P4.
3. **Cartoon limits.** May walkers bend the MCP past −25° (to −35° or −40°)? That buys the side-view walker an
   upright posture (§4.2).
4. **Leg mismatch style.** Should the Wide walker swagger (13° tilt) or stand level (index foreshortened)? Should the
   V walker's longer middle show as a "jaunty" bent leg in 3/4?
5. **Which elements are walkable?** Opt-in only, or a curated selector list? Should walkers ever stand on body text?
6. **Should the cursor hand ever walk?** For example, legs that cycle while a long drag moves it. This doc says no.
7. **Two-hand spider.** Should the helping hand and a second sprite combine into an eight-legged spider
   (Itsy Bitsy Spider with two hands)?
8. **The Thing's stump.** The wrist end is the glove's cuff. Should a stitched-stump wardrobe item (Wardrobe "cuffs")
   exist, or does that read as gore?
9. **Wide walker = horns down.** Is it acceptable as an agent state (context tier), or should the wide walker use
   middle and ring tucked *without* the horns read? Every two-finger wide stance with the others curled is that shape.
10. **Crew budget.** How many walkers at once? This decides whether the stepped cadence (on twos) is a feature or a
    fallback.
11. **Sound.** Footstep and drum-roll cues on `contact` events? Doc 03 open question 4.
12. **Creepy styles** (Spider, Thing): on by default, or opt-in for arachnophobic users?

## Appendix A · How the numbers and renders were made

- **Leg scan.** A planar model of each finger in its flex plane, with lengths and cap radii from `FINGER_SPECS`.
  - DIP = 2/3 PIP; MCP flex in `JOINT_LIMITS.mcp` (−25…100), or −35 with the soft overshoot; PIP 0…115.
  - Brute-force IK on a 1° grid, a target counting as reached within 1 u. Cap centres one cap radius above the
    contact line; contacts at ±S/2 under the index hip (the other leg's hip offset along the hand axis included);
    mid-swing clearance 6 u (5 u for the pinky).
  - For each lean, the longest S (2 u steps) that both legs reach at one hip height (1 u steps, 18–36 u, or up to
    50 u in the second column; 10–50 u for the Wide walker).
  - The Thing's reach was checked the same way with the finger axis tipped 20–30° below horizontal and the knuckles
    28–34 u above the ground.
  - The table was re-run by an independent check. The first scan matched the V columns within 4 u, but its Wide
    column (36–52 u) could not be reproduced with a rigid, level body (14–34 u). With the body rolled so each leg
    stands at its own hip height, the Wide walker gets 52–56 u. §4.2 now gives both, and the hip cap of 36 u turned
    out to bind the V walker, hence the "hip ≤ 50 u" column.
- **Facings.** Computed from target hand axes with `quaternionToFacing` (the round trip checked with
  `facingToQuaternion`).
  - V side view, travelling left, thumb side to the viewer, lean 47°: `[−66, 90, 67]`.
  - The same turned 30°: `[47, 60, 180]`.
  - Back view, fingers down: `[0, 0, 180]`.
  - Thing side view: `[−58, 90, 58]`.
  - Front-high: `[50, 0, 180]` (seen from 40° above) and `[65, 0, 180]` (25°).
- **Renders.** `node scripts/shot.mjs --pose pointer --size 520x520 --query "tiles=0&details=0" --eval
  "app.setPose({ id, label, hotspot: 'back_center', root, joints }, { animate: false })"`.
  - Joints: legs as `[mcp, spread, 0]`, `[pip, 0, 0]`, `[round(2/3 pip), 0, 0]`. Passengers from Peace (V), Horns
    down (Wide) or free (Thing, Spider).
  - All runs exited 0 with no page errors. The PNGs were kept out of the repo, and the leg and passenger angles of
    each render were not recorded: the §4.3 verdicts cannot be checked as they stand (unverified).
- **Re-making them (P0).** For each render below, pick the leg angles that show the stated key pose, run the command
  above with the row's root, and write the joints into the row. Passengers are copied from the pose files: Peace's
  `ring_*`, `pinky_*` and `thumb_*` joints (`src/poses/peace.js`) for the V walker, Horns down's `middle_*`,
  `ring_*`, `pinky_cmc` and `thumb_*` (`src/poses/corna-down.js`) for the Wide walker. Keep the PNGs (with a contact
  sheet, `--sheet`) under `shots/research-walking/`, as docs 03–05 keep theirs, and re-judge each verdict on them.

  | Render | Root | Key pose to show | Joints |
  |---|---|---|---|
  | `v-contact-profile` | `[−66, 90, 67]` | V walker at contact: index ahead, middle behind, lean 47° | not recorded |
  | `v-contact-34` | `[47, 60, 180]` | the same contact, turned 30° to the viewer | not recorded |
  | `v-passing-34` | `[47, 60, 180]` | passing: the stance leg under the hip, the swing leg flexed high | not recorded |
  | `v-scissor-back` | `[0, 0, 180]` | one leg planted on a diagonal (spread), the other lifted by flex | not recorded |
  | `wide-stand-back` | `[0, 0, 172]` | index and pinky straight, spread apart, Horns down's passengers | not recorded |
  | `wide-step-34` | `[0, 35, 172]` | as above with the pinky lifted | not recorded |
  | `thing-profile` | `[−58, 90, 58]` | four fingers arched under the knuckles (PIP 30–97°), the thumb as the hind leg | not recorded |
  | `thing-high` | `[50, 0, 180]` | the same, seen from 40° above | not recorded |
  | `spider-top` | `[0, 0, 0]` | all five digits in a deep arch | not recorded |
  | `spider-top-long` | `[0, 0, 0]` | shallow arches: MCP 30°, PIP 35–40° | not recorded |
  | `spider-front-25`, `-40` | `[65, 0, 180]`, `[50, 0, 180]` | legs arching down either side, the thumb splayed wide as the far-right leg | not recorded |
  | `spider-front-step` | `[50, 0, 180]` | as `-40` with one leg lifted | not recorded |

## Sources

**Gait science:**

- [Gait (duty factor: walk above 0.5, run below)](https://en.wikipedia.org/wiki/Gait)
- [Usherwood & Self Davies 2017, footfall phasing in slow quadrupedal gaits (duty factor)](https://elifesciences.org/articles/29495)
- [Transition from walking to running (Froude number ≈ 0.5 in humans)](https://en.wikipedia.org/wiki/Transition_from_walking_to_running)
- [Hao et al. 2019, spider joint kinematics: G. rosea alternating tetrapod and β](https://pmc.ncbi.nlm.nih.gov/articles/PMC6935789/)
- [Spagna et al. 2011, fast-running Hololena](https://doi.org/10.1636/b10-45.1)
- [Wilshin et al. 2018, limping after limb loss](https://journals.biologists.com/jeb/article-split/221/18/jeb174268/260/Limping-following-limb-loss-increases-locomotor)
- [Wilson 1966, Insect walking (the gait continuum)](https://doi.org/10.1146/annurev.en.11.010166.000535)
- [Szczecinski et al. 2018, static stability predicts the continuum of interleg coordination](https://cob.silverchair.com/jeb/article/221/22/jeb189142/20759/Static-stability-predicts-the-continuum-of)
- Raibert 1986, *Legged Robots That Balance* (MIT Press): the neutral point and foot-placement speed control
- [Yang et al. 2020, the Raibert foot-placement heuristic as an equation (eq. 17)](https://arxiv.org/abs/2008.00191)

**Finger walking and puppetry:**

- [Lockwood & Singh, Finger Walking (SCA 2012)](https://www.dgp.toronto.edu/~lockwood/FingerWalking)
- [FingerPuppet (CHI 2024 EA)](https://doi.org/10.1145/3613905.3650840)
- [TouchWalker (ISMAR 2025)](https://arxiv.org/abs/2511.07860)
- [Finger-leg puppets](https://picklebums.com/finger-leg-puppets/)
- [Lifeprint CL:V](https://www.lifeprint.com/asl101/pages-signs/c/clv.htm)
- [Yellow Pages "Walking Fingers"](https://en.wikipedia.org/wiki/Yellow_pages)

**The Thing:**

- [Thing (The Addams Family)](https://en.wikipedia.org/wiki/Thing_(The_Addams_Family))
- [How Thing was made (befores & afters)](https://beforesandafters.com/2019/10/07/you-might-be-surprised-how-thing-was-made-for-the-addams-family)

**Animation and procedural:**

- Williams 2001, *The Animator's Survival Kit*: the contact, down, passing, up walk layout
- [Koning, Movement: Walk Cycle (contact, passing, down, push-off)](https://animation.monmouth.edu/instruct/?p=351)
- [Rosen, An Indie Approach to Procedural Animation (GDC 2014)](https://www.gamedeveloper.com/design/video-an-indie-approach-to-procedural-animation)
- [Rain World procedural design](https://unity.com/blog/exploring-procedural-design-rain-world)
- [IK-driven procedural spider (Godot)](https://80.lv/articles/ik-driven-procedural-spider-locomotion-in-godot-4-5)
- [Foot placement](https://docs.vulkan.org/tutorial/latest/Advanced_glTF/Procedural_Animation_IK/04_foot_placement.html)
- [FABRIK](https://www.andreasaristidou.com/FABRIK)
- [three.js CCDIKSolver](https://threejs.org/docs/pages/CCDIKSolver.html)
- [Reynolds, steering behaviours](https://www.red3d.com/cwr/steer/)

**Physics:**

- [SIMBICON](https://www.cs.ubc.ca/~van/papers/Simbicon.htm)
- [Rapier](https://rapier.rs/)
- [three.js + Rapier](https://sbcode.net/threejs/physics-rapier/)

**Page companions:**

- [shimeji-ee](https://github.com/gil/shimeji-ee)
- [Shimeji Browser Extension](https://chromewebstore.google.com/detail/shimeji-browser-extension/gohjpllcolmccldfdggmamodembldgpc)
- [oneko.js](https://github.com/adryd325/oneko.js)

**Web platform:**

- [Range.getClientRects](https://developer.mozilla.org/en-US/docs/Web/API/Range/getClientRects)
- [ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver)
- [WCAG 2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)

**In this repo:**

- `docs/ARCHITECTURE.md`
- [03 emotes](03-emotes.md)
- [02 thickness](02-outline-thickness.md)
- [01 colour](01-color-options.md)
- [sign language](../collections/sign-language.md)
- [cultural](../collections/cultural.md)
- `src/rig/spec.js`
- `src/poses/corna-down.js`
- `src/poses/peace.js`
