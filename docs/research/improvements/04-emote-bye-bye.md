# 04 · "Bye bye" emote: 12 variations

> Future-improvement analysis. Designs against the shared emote baseline (below) and the contracts in
> `docs/ARCHITECTURE.md`; nothing here is implemented. Pose values were spot-checked on the capsule rig
> (§9). Every claim about a culture or a gesture has a link.

## Summary and recommendation

- **The signature is #3 "Bye Bye" (1.35 s).** The open hand dips, swings 2½ times at about 2.6 Hz
  about the wrist with the fingers trailing, freezes for 120 ms on the exact mark frame (open hand,
  roll +14°, both pairs of motion arcs drawn), then settles back. The logo becomes a frame of the
  animation. It is back-facing like the mark and the pointer, so it needs no 180° turn.
- **Reduced-motion fallback: "Still wave".** The hand cuts to the mark frame with no tween, the arcs
  fade in by opacity, it holds 0.9 s, then cuts back. Each variant also names its own still frame.
- **The 12 range from micro to expressive.** Tick (0.40 s) and Later (0.60 s) are UI micro-interactions.
  Bye Bye, Fold, Peace-out and See-ya fall between 0.85 and 1.35 s. Big Wave, Royal and Wave & Go run
  1.8 to 2.2 s.
- **Ship order.** First the back-facing, delta-only waves (Tick, Bye Bye, Flutter, Royal), which carry
  no cultural risk. Then the palm-facing gestures that hinge on facing (Fold, Peace-out). The exits that
  need new renderer features (scale and stroke scaling, opacity, behind-hand overlays) come last.
- **Cultural guardrails.** These turn into hard rules:
  - The open-close wave must be palm-facing and upright. Back-facing or palm-down, it reads as "come
    here".
  - The V must be palm-out the whole time it is formed.
  - The two-finger flick keeps its fingers together and the thumb tucked.
  - The Kiss is opt-in only.
- **The rig needs no new bones.** Facing already pivots at the wrist (the `rig.object` origin). The
  emote player needs four things: layout frozen during an emote, a named pivot (wrist, palm, virtual
  elbow, hotspot), a screen-space (camera-frame) rotation channel, and a finger follow-through
  modifier. The renderer needs an overlay layer drawn in u, both in front of and behind the hand, plus a
  per-frame stroke scale for the exit.

---

## 1. Research: how people wave goodbye

| Wave | Mechanics | Reads as | Caveats | Variant |
|---|---|---|---|---|
| Side-to-side wrist wave | Wrist radial/ulnar deviation plus a little forearm | Hello / goodbye; the default | Japan: a palm-out side-to-side wave near the face can signal confusion or "no". Nigeria: a palm thrust out in front of someone's face is offensive. Greece: a palm with fingers "fully stretched under tension" is an insult (moutza), while a relaxed palm is a greeting ([Waving](https://en.wikipedia.org/wiki/Waving)). | #1, #3, #12 |
| Whole-arm wave | Pivots at the elbow or shoulder; bigger, slower | Across-the-room bye; also "over here" | 👋 is used for hello, goodbye, come here and "hi there" ([Textcompare](https://www.textcompare.org/emojis/waving-hand)) | #5 |
| Wiggly / flutter | Fingers wiggle at shoulder height | Cute, childish | "Can look cute or flirtatious" ([Waving](https://en.wikipedia.org/wiki/Waving)) | #2 |
| Finger-fold (open-close) | Fingers fold repeatedly toward the palm at the big knuckles | Kids' "bye-bye"; ASL wave | ASL waves bend "at the large knuckles or at the wrist" ([Lifeprint](https://www.lifeprint.com/asl101/pages-signs/g/goodbye.htm)), and open-close means goodbye to a group ([Waving](https://en.wikipedia.org/wiki/Waving)). **Palm-down** finger sweeps mean "come here" in Japan (temaneki), which Westerners read as a goodbye wave ([Tokyo Weekender](https://www.tokyoweekender.com/2017/11/the-almost-complete-guide-to-japanese-gestures-body-language-and-their-meanings/), [SoraNews24](https://soranews24.com/2014/02/06/10-weird-funny-and-awesome-things-japanese-people-do/amp/)), and in Korea ([USC folklore](https://folklore.usc.edu/?p=35203)). **Palm-up or toward-self** curls are the US "come here" ([Beckoning sign](https://en.wikipedia.org/wiki/Beckoning_sign)). Italian sources disagree on palm-up vs palm-down beckoning ([Daily Italian Words](https://dailyitalianwords.com/italian-hand-gestures-and-their-meaning/)). | #4 (palm-facing only) |
| Royal / parade wave | Vertical, cupped hand with a slight twist from the wrist | Dignified, or parody | Described as "a vertical hand with a slight twist from the wrist" ([ABC News](https://abcnews.go.com/blogs/entertainment/2012/06/royal-wave-how-do-the-royals-do-it)); said to have started as a way to avoid wrist strain ([Marie Claire](https://www.marieclaire.co.uk/news/celebrity-news/why-royal-family-special-wave-699124)); also called the "Miss America" or pageant wave ([Waving](https://en.wikipedia.org/wiki/Waving)) | #6 |
| Salute | Flat hand to the brow, then away | Respect, "on it" | 🫡 U+1FAE1 (Unicode 14.0) means respect, acknowledged, "on it" ([codepoints](https://codepoints.net/U+1FAE1)). Veterans' groups frown on incorrect salutes. A straight arm with the palm down is the Roman salute, banned in Germany ([Salute](https://en.wikipedia.org/wiki/Salute)). | #7 |
| Two-finger salute | Index and middle together, others held by the thumb | Casual "later" | Same shape as the Polish military salute; a variant is used by Cub Scouts ([Salute](https://en.wikipedia.org/wiki/Salute)) | #8 |
| Peace-out ✌️ | V sign, palm out | Breezy goodbye | **Palm-in V is insulting in GB, IE, AU, NZ and ZA**, roughly like the finger ([V sign](https://en.wikipedia.org/wiki/V_sign)) | #9 |
| Blow a kiss 😘 | Fingertips to the lips, then released outward | Affection | Old ASL had a goodbye/thanks sign made like a blown kiss ([Handspeak](https://www.handspeak.com/learn/427/)). Kisses at work vary by culture and are best kept out of business settings ([ANZ BlueNotes](https://www.anz.com.au/bluenotes/2014/05/to-kiss-or-not-to-kiss/)). | #10 (opt-in) |
| See-ya point 🫵 | Index aimed at the person | "Catch you later" | Pointing at people is rude in Malaysia, Indonesia, Japan and China ([Reader's Digest](https://www.rd.com/?p=1475231), [GoTranscript](https://gotranscript.com/blog/social-customs-around-the-world)) | #11 (re-framed as a tap on the glass) |
| Exit (shrink / zip away) | Cartoon exit with anticipation then speed | "Gone" | Brand copy for Wave: "A job closes and the hand leaves" (Poses canvas) | #12 |
| Bow (KR/JP, to elders) | Not a hand gesture | Formal goodbye | Korea uses a bow, not a wave, for elders ([GlobalSecurity](https://www.globalsecurity.org/military/world/rok/etiquette.htm)) | Not chosen; see the open questions |

**Timing evidence used for the designs**

| Source | Number | Used for |
|---|---|---|
| Brand `bb-bob` (Agents canvas) | ±6°, 0.7 s per cycle, ease-in-out, pivot at the bottom (wrist), off under reduced motion | Floor for an "alive" sway; Royal-like pace |
| Brand `bb-ring` (Agents) / Tap card | Ring scales 0.5→1.5 with opacity 1→0 over 1.4 s ease-out; Tap rings r 14 and 22 u, cobalt, 3 u stroke | See-ya rings |
| Wave detection study | Small waves at 3–5 Hz ([Terabayashi et al.](https://www.mech.chuo-u.ac.jp/umedalab/publications/pdf/2012/201206_terabayashi_INSS2012.pdf)) | Signature at about 2.6 Hz, the readable cartoon end |
| Wrist range of motion | Radial deviation 15–20°, ulnar 30–45°; functional range 17° radial / 40° ulnar ([Mayo](https://mayoclinic.elsevierpure.com/en/publications/functional-ranges-of-motion-of-the-wrist-joint/), [ROM table](https://homepages.physik.uni-muenchen.de/~Klaus.Steinberger/budo/sfaq/stretching_8.html)) | Wrist swings stay within ±16°; anything larger pivots at the elbow (#5) |
| Material motion | About 300 ms is typical; above 400 ms feels slow for UI; exits shorter than entrances ([Material](https://m1.material.io/motion/duration-easing.html)) | Only the micro emotes (≤0.6 s) go on frequent UI events |
| Animation principles | Anticipation, follow-through / drag, slow in / slow out, arcs, timing ([12 principles](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation)) | Dip before the first swing, finger drag, sine extremes, rotation instead of translation, slower for bigger limbs (2.6 Hz wrist, 1.7 Hz arm, 1.1 Hz royal) |

---

## 2. Format: the baseline plus what this doc adds

**Baseline, used as-is.** An emote is a short timeline. It starts from the current base pose, animates
`facing` and each joint's `[flex, spread, twist]`, plus `root` = { offset (u), rotation about a pivot }.
It returns exactly to the base pose. It can carry ink overlays, hotspot events and a loop flag, it can be
interrupted, and it coexists with cursor mode.

**Proposed additions.** The emotes concept doc (03) decides on each one.

| # | Addition | Why the bye-bye set needs it |
|---|---|---|
| A1 | **Absolute values are blended by a weight track `w`** (0→1→0) instead of absolute keys at both ends. Evaluation: `pose(t) = deltas ⊕ slerp(base, absolute, w(t))`. | The base can change during the emote (hover, a new pose), and the emote still lands on it exactly. Handshape changes (pointer→open) need it. |
| A2 | **`root.rot` is a camera-frame rotation, pre-multiplied (`q = R · q_base`), about a named pivot.** `facing` deltas add to the pose's `[p,y,r]` numbers. | Facing pitch is applied before yaw, so under yaw 180 a +pitch tips the fingers *away* from the camera. A camera-frame `root.rot` means the same thing on screen at any facing, so screen motion uses `root.rot`. |
| A3 | **Rotation frame `hand`** (post-multiplied), only for twist about the forearm axis | Royal wave (pronation and supination) |
| A4 | **Named pivots** (hand frame of the base pose): `wrist` [0,0,0] (the `rig.object` origin, so free), `palm` [−1,30,0] (the mark's own pivot), `elbow` [0,−160,0] (virtual, forearm ≈ 1.36 × hand length), `hotspot` (marker) | Arm wave about the elbow; micro wag about the tip in cursor mode |
| A5 | **`follow` modifier** (finger drag): `spreadΔ_f(t) = k · s · (θ(t − lag_f) − θ(t))`, clamped to ±`max`. θ is the total screen roll, `s` = +1 when the back faces the camera and −1 when the palm does, `lag_f = lag + i·stagger` (i = 0 index … 3 pinky). Applied to the MCP spread of the four fingers. | Follow-through without hand-keying 4 fingers × every swing. At k 0.35 and lag 0.05 s the signature drags about ±4°. |
| A6 | **Per-finger `stagger`** on joint delta tracks | Flutter ripple, Fold |
| A7 | **`scale` channel** on `rig.object` (uniform) **and stroke width × scale** | Shrink exit (#12) and the Kiss squeeze. Without stroke scaling, the hand at 30% size is thinner than its own 6 u stroke and turns into an ink blob. |
| A8 | **`end: 'base' \| 'hidden'`**. `hidden` sets `visible = false` at the end and restores the base pose while invisible, so "returns to base" still holds. | Wave & Go |
| A9 | **Overlay `layer: 'front' \| 'behind'`**, anchored at the pivot, a marker, or screen. Anchored overlays follow the base layout (cursor moves) but not the emote's own rotation. | Tap rings must sit behind the finger (Tap card); arcs sit in front |
| A10 | **Event types `beat`, `ping`, `gone`**; bye emotes never emit `click` | `beat` lets the app sync the real action (panel closes on the beat). A goodbye must never click anything. |
| A11 | **Per-emote `cursor` policy**: `follow` (layout follows the pointer, motion rides on top), `pin` (the solver keeps a marker under the pointer, so motion pivots at the tip), `off` (fall back to another emote). Also `amp`, an amplitude multiplier for cursor mode. | Micro emotes must not disturb aim; big ones must not leave the pointer |
| A12 | **`still`**: the reduced-motion key frame (a time on the timeline) | Fallback per variant |
| A13 | **`loop: { from, to }`** instead of a bare flag | "Waving while waiting" loops only the swing cycle, not the entry and exit |

**Table notation.** Keys are listed in dope-sheet style. One row is one time. A blank (`·`) cell means
that channel has no key at that time and interpolates between its own keys. `ease` is the curve *into*
the row's key.

- `sine` = sineInOut, `qOut` = quadOut, `cOut` = cubicOut, `cIn` = cubicIn, `cIO` = cubicInOut,
  `back(s)` = backOut with overshoot s, `expIn` = expoIn, `hold` = step.
- `rot` = `root.rot` Δ in degrees (camera frame) about the pivot. For example `r+14` is roll +14,
  counter-clockwise on screen; `p+30` is pitch +30, tip toward the camera.
- `off` = `root.offset` Δ in u (screen x right, y up).
- `facing` = absolute `[pitch, yaw, roll]`, blended by `w`.
- `hand` = absolute handshape preset at weight `w`.
- Joint columns are deltas added on top.

### Handshape presets (absolute joints; omitted joints go to bind)

| Preset | Joints | Notes |
|---|---|---|
| `open` (brand Open/Wave) | `index_mcp [0,−8,0]`, `middle_mcp [0,−2,0]`, `ring_mcp [0,5,0]`, `pinky_mcp [0,12,0]`; thumb at bind | Closes the bind fan so the fingers touch and share one stroke, as in the mark. The bind thumb already matches the mark's thumb (tip ≈ (−45, 45) u, the same as the SVG). Checked (§9, 01). |
| `fan` (cheerful open) | `*_mcp` flex 5 with spread index +6, middle 0, ring −4, pinky −8; `*_pip [8,0,0]`; `thumb_cmc [−5,15,0]` | Soft PIP, so it never looks like a tense moutza palm. Checked (09). |
| `cup` (royal) | Four fingers `mcp [20, closing spread]`, `pip [18,0,0]`, `dip [10,0,0]`; `thumb_cmc [25,−15,20]`, `thumb_mcp [10,0,0]`, `thumb_ip [10,0,0]`; suggested palm arch `ring_cmc [8,0,0]`, `pinky_cmc [12,0,0]` | Checked without the arch (04) |
| `brim` (two-finger) | `index_mcp [0,−6,0]` (parallel to middle); ring and pinky `mcp [90,·]`, `pip [100]`, `dip [60]`; thumb tucked over them | Take the thumb tuck from the authored `peace` / `fuck-you` pose. Checked (07). |
| `v` | Joints of the `peace` launch pose | Reuse it; the rough thumb values in shot 06 do not cross the palm |
| `pinch` | Joints of the `pinched` launch pose | Reuse it |
| `point` | Joints of the `pointer` launch pose | Reuse it |

A preset may name a pose id (`hand: 'peace'`). The emote then takes that pose's **joints only**, never
its facing.

### Example module (signature, #3)

```js
// src/emotes/bye-bye.js (proposed)
export default {
  id: 'bye-bye', label: 'Bye bye', glyph: '👋',
  duration: 1.35, end: 'base',
  loop: { from: 0.28, to: 0.66 },               // "waving while waiting"
  pivot: 'wrist',
  cursor: { mode: 'follow', amp: 0.6 },
  still: 1.0,                                   // reduced motion: the mark frame
  hand: [{ t: 0, w: 0 }, { t: 0.12, w: 0.7, ease: 'qOut', shape: 'open' }, { t: 0.28, w: 1, ease: 'cOut' },
         { t: 1.12, w: 1 }, { t: 1.35, w: 0, ease: 'cIO' }],
  rot: [{ t: 0, v: [0, 0, 0] }, { t: 0.12, v: [0, 0, -6], ease: 'qOut' }, { t: 0.28, v: [0, 0, 16], ease: 'cOut' },
        { t: 0.47, v: [0, 0, -12], ease: 'sine' }, { t: 0.66, v: [0, 0, 16], ease: 'sine' },
        { t: 0.85, v: [0, 0, -10], ease: 'sine' }, { t: 1.00, v: [0, 0, 14], ease: 'sine' },
        { t: 1.12, v: [0, 0, 14], ease: 'hold' }, { t: 1.35, v: [0, 0, 0], ease: 'cIO' }],
  offset: [{ t: 0, v: [0, 0, 0] }, { t: 0.12, v: [0, -3, 0], ease: 'qOut' }, { t: 0.28, v: [0, 0, 0], ease: 'cOut' }],
  follow: { k: 0.35, lag: 0.05, stagger: 0.012, max: 8 },
  overlays: [
    { type: 'arcs', set: 'mark', side: 'thumb', in: [0.26, 0.08], out: [1.12, 0.12], layer: 'front', anchor: 'pivot' },
    { type: 'arcs', set: 'mark', side: 'pinky', in: [0.45, 0.08], out: [1.12, 0.12], layer: 'front', anchor: 'pivot' },
  ],
  events: [{ t: 1.0, type: 'beat' }],
};
```

---

## 3. The twelve at a glance

Risk is the cultural or reading risk once the guardrails are applied. Phase is from §8.

| # | Name | Register | Dur. (s) | Hand / facing | Pivot | Loop | Cursor | Overlays | Product use | Risk | Phase |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Tick** | micro | 0.40 | any base, deltas only | wrist | no | `pin` hotspot | 1 mark arc | Toast or panel dismissed, "ok, bye" | low | 1 |
| 2 | **Flutter** | micro | 0.60 | `open`, base facing | wrist | yes | `follow` | none | Chat / helper bubble closes | low–med | 1 |
| 3 | **Bye Bye** ★ | signature | 1.35 | `open`, base facing (back = mark) | wrist | yes | `follow`, amp 0.6 | mark arcs ×2 pairs | Job done, sign-out, agent signs off | low | 1 |
| 4 | **Fold** | mid | 0.95 | `open` + fold, **palm `[0,180,0]`** | wrist | yes | `follow` | none | Friendly close; kids / education tone | med (guarded) | 2 |
| 5 | **Big Wave** | expressive | 1.90 | `fan`, base facing | **elbow** | yes | `follow`, amp 0.35 | swing arcs | End of onboarding, logout splash, empty state | low | 3 |
| 6 | **Royal** | expressive | 1.80 | `cup`, base facing | wrist (hand-frame twist) | yes | `follow` | none | Playful close of a long job | low–med (tone) | 1 |
| 7 | **Salute** | mid | 0.95 | `open` + tucked thumb, `[−15,0,65]` | wrist | no | `follow` | burst ticks | "On it": task accepted, agent leaves to do it | med (readability) | 2 |
| 8 | **Later** (two-finger flick) | micro | 0.60 | `brim`, `[−10,0,55]` | wrist | no | `follow` | 1 mark arc | Casual close, quick dismiss | med (guarded) | 2 |
| 9 | **Peace-out** | mid | 0.90 | `v`, **palm `[0,180,−10]`** | wrist | no | `follow` | burst ticks | Night shift over, "off for today" | high if palm-in (guarded) | 2 |
| 10 | **Kiss** | expressive | 1.40 | `pinch` → `fan`, side → palm | wrist | no | `follow` | heart (extension) | Opt-in: holidays, farewell to a long-time user | high (context) | 3 |
| 11 | **See-ya** (tap-tap) | mid | 0.85 | `point`, tip toward camera | wrist | no | `pin` index_tip | Tap rings (behind) | Session ends in cursor mode | med (pointing) | 2 |
| 12 | **Wave & Go** | expressive exit | 2.20 | `open`, base facing; ends **hidden** | wrist | no | `off` → #3 | mark arcs + puff | Agent unmounts: "a job closes and the hand leaves" | low | 3 |

**Rules for every variant**

- The hotspot dot fades out (80 ms) whenever `w > 0`, because the handshape replaces the marker. It
  stays for delta-only emotes (#1) and for `pin` emotes (#11).
- Hit-testing always uses the pointer (the base hotspot), never the animated marker.
- Turns of 150° or more go through yaw +90 (the thumb comes toward the camera first). Slerp is
  ambiguous at 180°.

---

## 4. Variant specs

Unless a variant says otherwise, every row is relative to the base pose, the pivot is `wrist`, and the
values come from §2.

### #1 Tick: a micro nod (0.40 s)

*Use:* a dismissed toast, a closed panel, an acknowledged notification. *Feel:* "k, bye". One brisk nod
of the hand: snappy in, soft out.

| t | ease | rot | notes |
|---|---|---|---|
| 0.00 | · | r 0 | base |
| 0.10 | qOut | r+12 | `beat` (the panel closes now) |
| 0.24 | sine | r−5 | overshoot back |
| 0.40 | sine | r 0 | |

- **Follow:** k 0.3, lag 0.04, stagger 0.01.
- **Overlays:** the mark's inner thumb-side arc only, at ×0.9. It draws on 0.08–0.14 and erases
  0.20–0.32.
- **Hotspot:** cursor `pin` (tip stays under the pointer, wrist wags); dot stays visible.
- **Still (reduced motion):** no pose change; the arc fades in and out (0.15 s each).
- **Caveats:** none. There is no handshape change and the amplitude is tiny.

### #2 Flutter: kids' finger ripple (0.60 s)

*Use:* a chat or helper bubble closes; onboarding tooltips. *Feel:* a quick piano-key ripple from pinky
to index. The wrist barely moves.

| t | ease | hand (w) | joints Δ (each finger MCP flex; PIP +12 at peaks) | rot |
|---|---|---|---|---|
| 0.00 | · | open 0 | · | r 0 |
| 0.08 | qOut | open 1 | ripple starts: pinky 0.08, ring 0.11, middle 0.14, index 0.17 | · |
| per finger | sine | · | 0 → **+40** (+0.08) → 0 (+0.16) → **+40** (+0.24) → 0 (+0.32) | r ±3 at 0.20 / 0.32 |
| 0.49 | · | · | index back to 0 | r 0 |
| 0.60 | cOut | open 0 | · | · |

- **Loop:** 0.08–0.40 (period 0.32 s).
- **Overlays:** none; the fingers are the motion.
- **Hotspot:** `follow`; dot hidden.
- **Still:** the `open` frame for 0.5 s.
- **Caveats:** a wiggly wave "can look cute or flirtatious"
  ([Waving](https://en.wikipedia.org/wiki/Waving)), so avoid it in formal, billing or legal contexts.
  Keep the fingertips up with pitch within ±10°. A palm-down sweep is the Japanese and Korean "come
  here".

### #3 Bye Bye: the signature mark wave (1.35 s) ★

*Use:* job finished, sign-out, an agent going off duty. *Feel:* the logo comes alive. A quick dip, two
and a half lively swings with the fingers trailing like a glove flap, then a freeze on the exact mark
with both arc pairs, like a logo sting, and a soft settle.

| t | ease | rot | off | hand (w) | notes |
|---|---|---|---|---|---|
| 0.00 | · | r 0 | 0 | open 0 | base (e.g. pointer `[0,0,0]`) |
| 0.12 | qOut | r−6 | y−3 | open 0.7 | anticipation: dip against the swing, fingers start opening |
| 0.28 | cOut | **r+16** | y 0 | open 1 | first swing, just past the mark; thumb-side arcs draw on (0.26) |
| 0.47 | sine | r−12 | · | · | pinky-side arcs draw on (0.45) |
| 0.66 | sine | r+16 | · | · | |
| 0.85 | sine | r−10 | · | · | amplitude decays |
| 1.00 | sine | **r+14** | · | · | **mark frame**; `beat` |
| 1.12 | hold | r+14 | · | open 1 | hold: the frame is the logo |
| 1.35 | cIO | r 0 | 0 | open 0 | back to base; arcs erase 1.12–1.24 |

- **Swing:** half-period 0.19 s, a 2.6 Hz cycle. Amplitude 28° → 28° → 26° → 24° peak to peak, inside
  the wrist's comfortable range.
- **Follow:** k 0.35, lag 0.05, stagger 0.012 (index leads, pinky last). That gives about ±4° of spread
  at mid-swing and overshoot toward the thumb at each counter-clockwise extreme.
- **Overlays:** the mark arcs, exact geometry in §5. The thumb-side pair is drawn on screen-left for a
  back-facing hand and mirrored for a palm-facing base.
- **Hotspot:** `follow`, amp 0.6 in cursor mode; dot hidden 0–1.25.
- **Loop:** 0.28–0.66 (one full cycle) for an agent "waving while waiting".
- **Still:** t = 1.00 (the mark frame with both arc pairs).
- **Caveats:** low. It is back-facing, so no palm is pushed at the viewer (the Nigeria, Japan and
  Greece notes all concern palms). The `open` fingers are relaxed and closed. On a palm-facing base it
  plays mirrored, which is still a normal relaxed wave.

### #4 Fold: open-close "bye-bye" (ASL-like) (0.95 s)

*Use:* friendly close, education or kids' tone, a softer alternative to #3. *Feel:* a toddler's
bye-bye. The fingers fold as one paddle at the big knuckles, soft and even, while the wrist stays still.

| t | ease | facing (w) | hand (w) | joints Δ, 4 fingers (stagger: pinky leads by 0.015) |
|---|---|---|---|---|
| 0.00 | · | base | open 0 | 0 |
| 0.10 | cIn | `[0,90,0]` mid-key, only if the base is back-facing | open 0.5 | MCP +20 (no flat edge-on frame) |
| 0.22 | cOut | **`[0,180,0]`** w 1 | open 1 | 0 |
| 0.36 | sine | · | · | **MCP +65, PIP +22, DIP +8**; `thumb_cmc` flex +10 |
| 0.50 | sine | · | · | 0 |
| 0.64 | sine | · | · | MCP +65, PIP +22, DIP +8 |
| 0.78 | sine | · | · | 0 |
| 0.95 | cIO | base (w 0) | open 0 | 0 |

- **Loop:** 0.22–0.50.
- **Overlays:** none.
- **Hotspot:** `follow`; dot hidden.
- **Still:** the palm-facing `open` frame.
- **Caveats (hard rules):**
  1. **Palm toward the camera only.** Seen from the back, the fold reads as a fist/grab (shot 11) or as
     a palm-toward-self curl, which is the US "come here"
     ([Beckoning sign](https://en.wikipedia.org/wiki/Beckoning_sign)).
  2. **Pitch stays within ±10°, fingers up.** A palm-down finger sweep is "come here" in Japan and
     Korea ([Tokyo Weekender](https://www.tokyoweekender.com/2017/11/the-almost-complete-guide-to-japanese-gestures-body-language-and-their-meanings/),
     [USC folklore](https://folklore.usc.edu/?p=35203)).
  3. Fold at the MCP rather than as a "scratching" curl toward the wrist.

  ASL: this matches a wave bent "at the large knuckles"
  ([Lifeprint](https://www.lifeprint.com/asl101/pages-signs/g/goodbye.htm)). Coordinate with the Sign
  Language collection so it is not filed as the ASL sign BYE.

### #5 Big Wave: the arm wave from the elbow (1.90 s)

*Use:* end of onboarding, logout splash, empty state, a celebratory close. *Feel:* whole-arm
enthusiasm. At each turn the hand whips slightly behind the virtual forearm and the fingers flap.

Pivot is `elbow` = hand-frame [0, −160, 0] (virtual; no forearm mesh). The wrist channel is derived:
`facing roll Δ(t) = −0.5 · elbowRoll(t − 0.06)` (whip).

| t | ease | rot (about the elbow) | off | hand (w) |
|---|---|---|---|---|
| 0.00 | · | r 0 | 0 | fan 0 |
| 0.18 | qOut | r−6 (wind-up) | y−4 | fan 0.8 |
| 0.42 | cOut | **r+16** | y 0 | fan 1 |
| 0.72 | sine | r−16 | · | · |
| 1.02 | sine | r+16 | · | · |
| 1.32 | sine | r−14 | · | · |
| 1.58 | sine | r+6 | · | fan 1 |
| 1.90 | cIO | r 0 | 0 | fan 0 |

- **Travel:** reach from the elbow ≈ 278 u, so ±16° moves the tip about ±77 u and the wrist about
  ±44 u. Half-period 0.30 s (1.7 Hz): a bigger limb, so slower.
- **Follow:** k 0.45, lag 0.06.
- **Overlays:** swing arcs (§5) at each extreme. Each draws on in 0.07 s and erases 0.18 s later, as a
  trailing echo.
- **Hotspot:** `follow`, amp 0.35 in cursor mode (or `off` → #3); dot hidden.
- **Loop:** 0.42–1.02.
- **Still:** `fan` at r+10 with both arc pairs.
- **Caveats:** the same as #3. A big lateral wave also reads as "hello / over here", which is fine
  because 👋 covers both.
- **Layout:** the hand's container must allow about ±120 u horizontally.

### #6 Royal: the parade wave (1.80 s)

*Use:* tongue-in-cheek dignified close, the end of a long job, "the meeting has ended". *Feel:* slow,
weightless, deliberate. The hand barely travels; the twist is everything. No finger flap, since the
fingers stay locked in the cup.

| t | ease | rot, **hand frame** twist about Y (forearm axis) | facing roll Δ | hand (w) |
|---|---|---|---|---|
| 0.00 | · | 0 | 0 | cup 0 |
| 0.30 | sine | +22 | +4 | cup 1 |
| 0.75 | sine | −22 | −4 | · |
| 1.20 | sine | +22 | +4 | · |
| 1.55 | sine | 0 | 0 | cup 1 |
| 1.80 | sine | 0 | 0 | cup 0 |

- **Loop:** 0.30–1.20 (1.1 Hz).
- **Follow:** none.
- **Overlays:** none, for restraint.
- **Hotspot:** `follow`; dot hidden.
- **Still:** `cup` with twist +15.
- **Caveats:** a parody of royalty or pageants ([Waving](https://en.wikipedia.org/wiki/Waving)). It can
  read as smug, so never use it on errors, cancellations, billing or failed runs.
- **Rendering risk:** under the orthographic camera, twist reads weakly: the palm only narrows by
  cos 22° = 0.93. That is why roll ±4 is layered on. Check on the skinned rig with shading.

### #7 Salute: a brim salute snapped off (0.95 s)

*Use:* "on it". A task is accepted and the agent heads off to do it (Agents canvas). *Feel:* crisp. A
quick rise, one beat of stillness, then a flick away with overshoot.

| t | ease | facing (w) | off | hand (w) | notes |
|---|---|---|---|---|---|
| 0.00 | · | base | 0 | open+tuck 0 | `open` + `thumb_cmc [5,−25,0]` |
| 0.22 | cOut | **`[−15,0,65]`** w 1 | (−6, +10) | 1 | touches the "brim"; `beat` |
| 0.40 | hold | · | · | · | the salute is the hold |
| 0.54 | back(1.4) | `[−5,0,30]` | (+18, +16) | · | snap off; burst ticks at the fingertips |
| 0.95 | cIO | base (w 0) | 0 | 0 | |

- **Overlays:** 3 burst ticks (§5) on the fingertip side at 0.54, gone by 0.75.
- **Hotspot:** `follow`; dot hidden.
- **Still:** the salute frame.
- **Caveats:**
  - 🫡 means "respect / acknowledged / on it" ([codepoints](https://codepoints.net/U+1FAE1)), so it
    reads more as "on it" than as "bye". Use it accordingly.
  - Never turn the snap into a straight forward-and-up thrust with the palm down, which recalls the
    Roman salute, banned in Germany ([Salute](https://en.wikipedia.org/wiki/Salute)). Keep it
    rotational, with a short path.
- **Readability:** medium. With no head, frame 05 reads as a flat tilted hand. It works best next to a
  title bar or avatar that acts as the "brim".

### #8 Later: the two-finger flick (0.60 s)

*Use:* casual close, quick dismiss (a cooler alternative to #1). *Feel:* casual, cocky-cool, one beat.

| t | ease | facing (w) | off | hand (w) |
|---|---|---|---|---|
| 0.00 | · | base | 0 | brim 0 |
| 0.14 | cOut | **`[−10,0,55]`** w 1 | (−4, +8) | brim 1 |
| 0.22 | hold | · | · | · |
| 0.36 | back(1.6) | `[0,0,20]` | (+14, +14) | · |
| 0.60 | cOut | base (w 0) | 0 | brim 0 |

- **Overlays:** the mark's inner pinky-side arc at ×0.7, beyond the fingertips, at 0.34; erased by
  0.52.
- **Hotspot:** `follow`; dot hidden.
- **Still:** the brim frame.
- **Caveats (hard rules):**
  - Index and middle **stay touching**. A gap turns it into a V, and the back-of-hand V is an insult in
    GB, IE, AU, NZ and ZA ([V sign](https://en.wikipedia.org/wiki/V_sign)).
  - The **thumb stays tucked**. Thumb up plus two fingers reads as a finger gun.
  - The shape matches the Polish two-finger salute ([Salute](https://en.wikipedia.org/wiki/Salute)),
    which is respectful.

### #9 Peace-out ✌️ (0.90 s)

*Use:* night shift over, "off for today", a light end of day. *Feel:* breezy and confident. A pop, a
tiny shake, a small toss back.

| t | ease | facing (w) | hand (w) | off | rot |
|---|---|---|---|---|---|
| 0.00 | · | base | v 0 | 0 | r 0 |
| 0.10 | cIn | `[0,90,0]` mid-key (if the base is back-facing) | v 0 | · | · |
| 0.22 | cOut | **`[0,180,−10]`** w 1 | **v 1** (ramp 0.12→0.22, only once yaw ≥ 120°) | (0, −4) | · |
| 0.34 | back(2) | · | · | (0, +10) | r+8; burst ticks around the V tips |
| 0.48 | sine | `[15,180,−10]` (at yaw 180, +pitch tips the fingers away: a toss back) | · | (+6, +12) | r−4 |
| 0.60 | sine | · | v 1 | · | r+3 |
| 0.72 | cIn | `[0,180,0]` | **v 0** (V released before turning back) | · | · |
| 0.90 | cOut | base (w 0) | · | 0 | r 0 |

- **Hotspot:** `follow`; dot hidden.
- **Still:** the palm-out V frame (shot 06).
- **Caveats (hard rule):** the V exists only while the palm faces the camera (yaw ≥ 120°). On
  interrupt, release `v` before turning back. A palm-in V is offensive in GB, IE, AU, NZ and ZA
  ([V sign](https://en.wikipedia.org/wiki/V_sign)).

### #10 Kiss 😘 (1.40 s, opt-in)

*Use:* playful brand moments only: holidays, a farewell to a long-time user, a festive sign-out. *Feel:*
tender, then airy. A small squeeze at the "lips", a soft release, and the hand floats up.

| t | ease | facing (w) | hand | off | scale |
|---|---|---|---|---|---|
| 0.00 | · | base | 0 | 0 | 1 |
| 0.26 | cOut | `[0,60,0]` w 1 (3/4 side) | **pinch** 1 | (−6, +6) | 1 |
| 0.42 | sine | · | · | · | 0.97 (squeeze) |
| 0.60 | back(1.5) | **`[0,180,10]`** | **fan** 1 (per-joint slerp pinch→fan) | (+10, +18) | 1.0 |
| 0.85 | sine | `[0,180,6]` | · | (+12, +22) | · |
| 1.10 | cIn | `[0,180,0]` w 0.5 | w 0.5 | · | · |
| 1.40 | cOut | base (w 0) | 0 | 0 | 1 |

- **Overlays:** a heart (extension: polish fill, 4 u ink outline, 16 u wide). It spawns at the pinch
  point at 0.58, rises 30 u and fades by 1.20. Brand-only alternative: one cobalt ring at the release.
- **Hotspot:** `follow`; dot hidden.
- **Still:** the bloom frame plus the heart (opacity only).
- **Caveats:**
  - Kisses read as intimate or flirtatious and are best kept out of business settings
    ([ANZ BlueNotes](https://www.anz.com.au/bluenotes/2014/05/to-kiss-or-not-to-kiss/)). Never use it
    on transactional, error or B2B moments.
  - The bloom stays soft (`fan` with PIP flex) and moves **up and away**, never thrust at the viewer.
    A tense palm pushed at someone recalls the moutza; a palm in front of the face is offensive in
    Nigeria ([Waving](https://en.wikipedia.org/wiki/Waving)).
  - The squeeze needs the scale channel (Phase 3). Without it, drop the squeeze.

### #11 See-ya: tap-tap on the glass (0.85 s)

*Use:* a cursor-mode session ends; "catch you later". *Feel:* a knock-knock on the screen glass from
inside. Two crisp taps with rings.

| t | ease | rot (camera pitch; + = tip toward the camera at any facing) | hand (w) | event / overlay |
|---|---|---|---|---|
| 0.00 | · | p 0 | point 0 | |
| 0.16 | cOut | p+30 | point 1 | |
| 0.26 | cIn | **p+45** | · | `ping`, Tap rings at `index_tip` |
| 0.36 | cOut | p+30 | · | |
| 0.46 | cIn | **p+45** | · | `ping`, Tap rings |
| 0.58 | cOut | p+28 | · | |
| 0.85 | cIO | p 0 | point 0 | |

- **Overlays:** Tap rings, cobalt 3 u, r 14 and 22 (Tap card), **behind** the hand. Each scales
  0.6→1.1 while opacity goes 1→0, over 0.32 s cOut, anchored at the tip's screen position at ping time.
- **Hotspot:** cursor `pin` on `index_tip`, so the taps land exactly at the pointer. The dot stays
  visible; it is the tapping point. `ping` is visual only and never a `click`.
- **Still:** the point frame at p+30 with both rings static at full radius, faded in.
- **Caveats:**
  - Pointing at people is rude in Malaysia, Indonesia, Japan and China
    ([Reader's Digest](https://www.rd.com/?p=1475231)). The tap framing and foreshortening soften
    this; an alternative is to aim the taps at the UI element being closed.
  - The thumb stays down (no finger gun).
- **Readability:** shot 10 shows that at p+45 the index foreshortens and the curled knuckles bunch.
  Hold at p+30 and use +45 only at the tap peak.

### #12 Wave & Go: the exit (2.20 s, ends hidden)

*Use:* an agent unmounts, a job closes and the hand leaves (brand copy for Wave). *Feel:* a confident
wave, a tiny crouch, then a cartoon zip-off. Strong anticipation, then speed.

| t | ease | rot | off | scale | hand (w) | notes |
|---|---|---|---|---|---|---|
| 0.00 | · | r 0 | 0 | 1 | open 0 | |
| 0.12 | qOut | r−6 | (0, −3) | · | open 0.7 | |
| 0.28 | cOut | r+16 | (0, 0) | · | open 1 | thumb-side arcs in |
| 0.47 | sine | r−12 | · | · | · | pinky-side arcs in |
| 0.66 | sine | r+16 | · | · | · | |
| 0.84 | sine | **r+14** | · | · | · | mark frame |
| 1.05 | hold | r+14 | · | 1 | · | arcs erase 1.05–1.17 |
| 1.28 | qOut | r+8 | (−6, −8) | 0.92 | · | crouch (anticipation) |
| 1.70 | expIn | r−20 | **(+70, +110)** | 0.15 | · | zip up-right (or toward an `exitDir` the app passes) |
| 1.74 | · | · | · | 0 | · | `visible = false`, `gone`; ink puff (5 ticks) at the last tip position |
| 2.20 | · | · | · | · | · | puff done; base restored while invisible (`end: 'hidden'`) |

- **Hotspot:** cursor `off`. In cursor mode #3 plays instead, since the pointer must never vanish.
- **Still:** the mark frame plus arcs fade in (0.15 s), then the hand and arcs fade out (0.3 s, opacity)
  and it ends hidden. Without composite opacity, cut to hidden.
- **Caveats:** the same as #3.
- **Renderer:** the stroke must scale with `scale` (requirement R6). Otherwise, stop the shrink at 0.6
  and cover the cut with the puff.

---

## 5. Ink overlays (brand stroke)

| Type | Look | Source | Motion |
|---|---|---|---|
| `arcs` / `mark` | Four quadratic strokes, ink `#16141C`, **6 u**, round caps | Main canvas mark, verbatim | Draw on with a dash offset (0.08 s cOut); erase from the start to the end (0.12 s) |
| `arcs` / `swing` | Two concentric arcs about the pivot at r = reach + 18 and reach + 34 u, 26° span, starting 4° beyond the swing extreme; ink 6 u | Generalises the mark to any pivot (#5) | Pop at an extreme (0.07 s) and erase 0.18 s later |
| `rings` | Cobalt `#3D5AFE`, 3 u, r 14 and 22 u, **behind** the hand | Poses: Tap card | Scale 0.6→1.1, opacity 1→0, 0.32 s cOut |
| `ticks` (extension) | 3–5 radial ink strokes, 5 u, 8 u long, 18–26 u from the anchor | Not on the canvas; a proposed extension | Pop 0.06 s, retract 0.12 s |
| `heart` (extension) | Polish `#FF4F9A` fill, 4 u ink outline, 16 u wide | Not on the canvas; a proposed extension | Rise 30 u, fade |

**Mark arc geometry**, converted from `Main.dc.html`. The SVG rotates the hand −14° about (60,100),
which is the palm centre, so the wrist lands at SVG (68.35, 127.29). The points below are relative to
that wrist, in u, with x right and y up, so they anchor to the `wrist` pivot. Scale them ×1.06 about the
wrist, because the rig's fingertip reach is 118 u against 111 u in the SVG. Mirror x when the base is
palm-facing.

| Arc | Start | Control | End |
|---|---|---|---|
| Thumb side, inner | (−72.5, 57.5) | (−86.5, 79.5) | (−74.5, 103.5) |
| Thumb side, outer | (−88.5, 47.5) | (−106.5, 79.5) | (−90.5, 113.5) |
| Pinky side, inner | (35.5, 93.5) | (47.5, 107.5) | (43.5, 125.5) |
| Pinky side, outer | (51.5, 81.5) | (69.5, 101.5) | (61.5, 127.5) |

Cross-check at the mark frame on the rig: the index edge sits near x −55 and the pinky tip near
(−3, 98). The inner thumb-side arc clears the index by about 17–31 u and the pinky-side pair sits about
38–72 u right of the tip, matching the SVG.

**Layering.** Arcs, ticks and hearts sit in front, outside the silhouette. Rings must sit **behind** the
glove: drawn in front, they would cross the finger, and the canvas forbids cutting the outline. Overlay
stroke widths are in u and scale with zoom, like the outline.

---

## 6. Hotspot, cursor mode, interruption

| Topic | Rule |
|---|---|
| Layout | Freeze the base layout's centring offset for the whole emote. The stub `PoseController` re-centres by world box, which would cancel any pivot motion and make it swim. |
| Cursor `follow` | The base layout keeps following the pointer and the emote is added on top. The tip may leave the pointer by up to `amp` × the emote's travel. |
| Cursor `pin` | Each frame, translate so a chosen marker stays under the pointer. Used by #1 (base hotspot) and #11 (`index_tip`). |
| Cursor `off` | The emote is not allowed in cursor mode; its `fallback` plays (#12 → #3; #5 → #3 if `amp` is too small). |
| Hit-testing | Always the pointer position, never the animated marker. Emotes never emit `click`. |
| Hotspot dot | Fade out 80 ms when `w > 0`; fade back in on the final key. It stays for delta-only and `pin` emotes. |
| New pose during an emote | The emote layer's weight decays to 0 over 0.12 s (cOut) while the base transitions underneath. Additive layering makes this clean. Overlays erase in 0.10 s. |
| New emote during an emote | The old layer decays over 0.12 s while the new one ramps in; at most 2 layers at once. |
| Palm-only handshapes on interrupt | Release `v` (#9) before any turn back past yaw 120° (§4 #9). |

---

## 7. Reduced motion

`prefers-reduced-motion: reduce` signals that the user has asked the system to minimise non-essential
motion ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)). WCAG
2.3.3 (AAA) asks that interaction-triggered motion can be turned off unless it is essential, and counts
in-between steps that create the illusion of movement as motion. Its understanding document does not
count opacity changes as motion
([W3C](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)). The brand canvas
already turns its CSS animations off under this query.

| Rule | Detail |
|---|---|
| Trigger | `matchMedia('(prefers-reduced-motion: reduce)')`, plus an app setting that can override it |
| Behaviour | No tweens on rot, offset, scale, facing or joints. Cut to the variant's `still` frame, fade overlays by opacity only (0.15 s), hold 0.6–0.9 s, cut back. |
| Default fallback | **"Still wave"** = #3 `still` (mark frame plus both arc pairs) for every bye event |
| Exits (#12) | Fade the hand and arcs by opacity (needs R7), otherwise cut to hidden |
| Loops | Never loop; show the still frame for the whole wait |
| Events | `beat`, `ping` and `gone` still fire at their times, so the app's real actions keep their sync |

---

## 8. Rig, renderer and player requirements

| ID | Owner | Requirement | Needed by |
|---|---|---|---|
| R1 | PoseController | Emote layer: additive deltas plus weighted absolutes (A1); evaluation order: base → `slerp(abs, w)` → joint deltas → follow (A5) → `root.rot` about the pivot (camera frame, pre-multiplied) → offset → scale | all |
| R2 | PoseController | Freeze the centring/layout during an emote. Pivot compensation: `pos = pivotW + R·(pos₀ − pivotW) + offset`. Pivots: `wrist` (= `rig.object` origin, free), `palm`, `elbow` (virtual [0,−160,0] in the base hand frame), `hotspot`/marker. | all; elbow for #5 |
| R3 | PoseController | `rotFrame: 'hand'` (post-multiply) for forearm twist | #6 |
| R4 | PoseController | Cursor policies `follow` / `pin` / `off` with `amp`; hit-testing on the pointer | all |
| R5 | PoseController | Turns of 150° or more go through yaw +90 (thumb leads) | #4, #9, #10 |
| R6 | Renderer | Per-frame **stroke scale** (effective stroke = `settings.strokeWidth × scale` while the hand is the only outlined object, or a per-object stroke scale in the G-buffer) | #12, #10 |
| R7 | Renderer | Hand **opacity** in the composite (glove and ink together) | Reduced-motion exits; optional fades |
| R8 | Renderer | **Overlay layer** in u at the camera's px/u (orthographic, so exact): `front` (an SVG over the canvas is enough) and `behind` (composited between the background and the glove in the outline pass) | Arcs (front): Phase 1; rings (behind): Phase 2 |
| R9 | Rig | Nothing new for the wrist: facing already pivots at the wrist centre. Optional: CMC arch for `cup`; a cuff (Wardrobe) to dress the wrist cut-off during the arm wave. No forearm mesh needed, since floating gloves are a cartoon convention. | #6, #5 |
| R10 | Rig (skinned) | DQ skinning must hold MCP +65 with PIP +22 (Fold) and the pinch → fan per-joint slerp without collapse; check knuckle bumps on the outline | #4, #10 |
| R11 | Poses | `peace`, `pinched` and `pointer` authored first; emotes reuse their joints (`hand: '<pose id>'`) | #9, #10, #11 |
| R12 | app API | `app.playEmote(id, opts) → Promise` (resolves on end or interrupt); `opts.exitDir`, `opts.loop`; events `emote:beat`, `emote:ping`, `emote:gone`; `app.stopEmote()` | all |
| R13 | Perf | During an emote the full G-buffer → JFA → composite runs every frame. Budget it for 2.5 s at 60 fps on target hardware; micro emotes in cursor mode run often. | all |

---

## 9. Validation on the placeholder rig

Rendered with `scripts/shot.mjs --query "rig=capsule"` through `app.poseController.setPose(...)` (rigid
capsules, plain shading; rough angle checks only). Files are in
`/Users/mathieu/dev/byebye/hands/shots/research-04-emote-bye-bye/`.

| Shot | Frame | Result |
|---|---|---|
| `01-mark.png` | `open`, `[0,0,14]` | ✅ Matches the mark: fingers lean left, thumb low-left, closed fan. This is the signature's hold frame. |
| `02-wave-cw-extreme.png` | `open` with drag spread, `[0,0,−12]` | ✅ Reads as mid-wave; a −5° spread drag is visible but not broken |
| `03-fold-closed-palm.png` | Fold peak, `[0,180,0]` | ✅ Fingers fold toward the viewer, so it reads as a closing "bye-bye". A softer peak (65 instead of 70) keeps fingertip stubs visible. |
| `11-fold-closed-back.png` | Fold peak, `[0,0,0]` | ⚠️ Reads as a fist or grab, which confirms the palm-only rule for #4 |
| `04-royal-cup.png` | `cup`, `[0,20,6]` | ✅ Relaxed, gently cupped |
| `05-salute.png` | `[−15,0,65]`, thumb tucked | ⚠️ A flat tilted hand: without a "brim" it is ambiguous (readability flagged in #7) |
| `06-peace-out.png` | `[0,180,−10]`, rough V | ✅ The V reads palm-out. ⚠️ My rough thumb does not cross to the curled fingers, so reuse the authored `peace` joints. |
| `07-two-finger-brim.png` | `brim`, `[−10,0,55]` | ✅ Fingers together, thumb hidden; reads as a casual two-finger salute |
| `08-kiss-gather.png` | Rough pinch, `[0,60,0]` | ⚠️ Rough; reuse `pinched` |
| `09-kiss-bloom.png` | `fan`, `[0,180,10]` | ✅ An open, friendly palm that is soft rather than tense |
| `10-seeya-point.png` | Pointer, pitch +45 | ⚠️ The index foreshortens as intended, but the curled knuckles bunch, so hold at +30 |

Still to validate once the skinned rig and outline exist: the outline at the mark frame (the shared
stroke between touching fingers), the follow-through drag at 2.6 Hz (no shimmer in the JFA edges), the
twist readability for Royal, and the edge-on frame during the 180° turns.

---

## 10. Phased plan

| Phase | Ships | Requires | Why this order |
|---|---|---|---|
| **1: Signature** | #3 Bye Bye (with arcs), #1 Tick, #2 Flutter, #6 Royal; reduced-motion "Still wave" | R1–R4, R8 front (an SVG overlay), R12; `open` and `cup` presets | Brand-defining and back-facing, so no turns. Delta and weight only, with no cultural hazards. The arcs are the mark itself. |
| **2: Gestures** | #4 Fold, #9 Peace-out, #8 Later, #7 Salute, #11 See-ya | R5 (turns), R8 behind (rings), R11 (authored `peace`, `pointer`, `pinched`) | These hinge on facing and handshape correctness; ship each with its guardrail rule as a unit test (e.g. "V weight is 0 whenever yaw < 120"). |
| **3: Exits and big moves** | #12 Wave & Go, #5 Big Wave, #10 Kiss (opt-in) | R6 stroke scale, R7 opacity, elbow pivot; heart and tick extensions approved by the designer | Need renderer work; rare, expressive moments |

---

## 11. Open questions

1. **Facing of the wave.**
   - Back-facing (the mark exactly, thumb on screen-left; recommended) or palm-out (the Poses card
     copy says "Palm out", but a right-hand palm-out shows the thumb on screen-right, mirroring the
     mark)?
   - The flat open glove reads nearly the same either way, and back-facing needs no turn from the
     pointer.
2. **Exact mark frame.** Lock the hold at absolute roll 14°, or keep it relative to the base roll?
   Relative is what is specified; absolute guarantees the logo pose.
3. **Arc colour on busy UI.** Ink 6 u, as in the mark, or a lighter variant over content? The Agents
   header already uses white 9 u arcs on ink.
4. **Extensions.** Are `ticks` and the polish `heart` acceptable additions to the brand's overlay set,
   or should the set stay arcs and rings only?
5. **The Kiss.** Should it exist at all, and if so, which surfaces may use it?
6. **Exit ownership.** After `gone`, does the app own re-showing the hand, or should the player fade
   the base pose back in after a delay?
7. **Formal goodbye.** Is a "hand bow" variant (a slow nod toward the camera) wanted for formal
   contexts or the KR/JP locales, where bowing rather than waving is the norm with elders?
8. **Locale switching.** Should emote choice be locale-aware (e.g. no Fold in JP/KR, no Later or
   Peace-out in GB/IE/AU/NZ/ZA), or are the guardrails enough?
9. **Elbow distance.** Is the virtual forearm of 160 u right? And should the Big Wave get a cuff (the
   White glove wardrobe) so the wrist cut-off reads as a costume rather than as a missing arm?
