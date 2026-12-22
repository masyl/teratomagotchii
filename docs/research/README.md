# Research and design

Analyses written while the first build was in progress. Each document opens with its summary and its
recommendation, and ends with open questions for the project owner.

| Doc | What it decides |
| --- | --- |
| [Sign language](collections/sign-language.md) | Covers ASL first (A–Z, 0–10, core handshapes), with LSQ added later as a small layer of differences. Shapes are shown from the viewer's side. Movement letters (J, Z) wait for emotes. The set is presented as handshapes, not "the language", and Deaf consultants review every entry. |
| [Emojis](collections/emojis.md) | Lists all 47 hand emoji (checked against Emoji 18.0). All 35 one-hand emoji without props work with today's rig. Two-hand emoji use a mirrored left hand. Skin tones are glove fills. Props (✍️ 💅 🤳) are treated as wardrobe items. |
| [Cultural](collections/cultural.md) | Lists 68 gestures. Each catalog entry is one hand shape with several readings by region, facing and motion. Regional insults sit in a "Rude" tier. Sacred gestures can be viewed for reference but are never playable. A watchlist of hate-symbol lookalikes is never shipped. |
| [Color](improvements/01-color-options.md) | The fill is the costume, set per hand. The outline colour is set once per surface. Shading is a darker shade of the fill, not grey. Parts can be coloured separately from the existing `partId`. Includes a contrast table. |
| [Outline thickness](improvements/02-outline-thickness.md) | One function decides stroke width, in three modes: world, screen and auto (the default). Auto matches the SVGs at stage sizes and thickens below about 104 px. Named weights are 4, 6, 8 and 10 u. Exports use a fixed scale for a whole set. |
| [Emotes](improvements/03-emotes.md) | An emote is a short motion added on top of the live pose, starting and ending at zero, so the hand always returns to its pose. It adds a wrist joint and a root pivot. Ink overlays (arcs, rings, bursts) are drawn into the outline pass. Reduced-motion users get still frames. |
| [Bye bye emote](improvements/04-emote-bye-bye.md) | 12 variations. The signature is "Bye Bye" (1.35 s), which ends on a hold of the exact brand mark with its motion arcs. "Still wave" is the reduced-motion version. |
| [Snap emote](improvements/05-emote-snap.md) | 12 variations. A snap is a cut from one frame to the next, not a smooth blend, with burst ticks on the strike frame. It reads only in profile. The default is "Crisp" on the Pointer pose, 0.8 s. |
| [Hand tracking](improvements/07-hand-tracking.md) | MediaPipe's `HandLandmarker` runs in the page, loaded only when "Use my camera" is pressed, and frames never leave the device. Landmarks are retargeted by bone directions, not positions. A capture averages 0.4 s into a draft that opens in the pose editor and can be saved to a local "Mine" set. MediaPipe cannot see the white glove, so tests use landmarks made from the rig. A Phase 1 prototype is built (the Capture panel). |
| [Control methods](improvements/08-control-methods.md) | Joints (sliders and rings) stays the exact layer, and pose files stay angles. The other methods sit beside it as lenses on one draft, each writing joint angles as deltas from the grab: Shape (curl, tuck, knuckle, fan, cup, grasp, thumb) first, Tips (fingertip IK) second, Blend (a pad between four poses) third; Puppet, Capture and Strings later. CCD, FABRIK and PCA sliders are rejected. Shape, Tips and Blend are built as a prototype. |
| [Walking](improvements/09-walking.md) | Walking is its own looping system, not an emote: a walk layer fed by a gait engine, fingertip IK with feet locked to the ground, and a path controller that owns a sprite's pin. Four styles: Two legged (the brand's Walk, index and middle, seen from the back), Two legged wide, The Thing and Spider. Edge world (standing on page elements) comes before glass world (crawling on the screen). Motion is procedural, with physics only for moments such as a fall. Nothing is built. |

## Questions that cut across documents

- **Thumb reach.** Still the rig's tightest limit, and shipped poses now show it. The rig pass lengthened
  the thumb metacarpal (17 → 22 u), moved its base toward the heel and widened `thumb_cmc` spread to −60°,
  yet the tip reaches only about 48 u from the CMC. ASL A, E, K, M, N, Q, S and T are approximations whose
  review notes say where the thumb stops short, and O and 0 are shown from the thumb side. In 👌, 🤏 and
  🫰 the thumb gets to the index only once it is curled down, folded square at the knuckle or cupped at
  its CMC, and Pinched (🤌) cannot bunch all five tips: the thumb meets the index below its last joint.
  Pinch & drag's loop is about 6 u across, the most this thumb allows. The talking duck beak works only
  because the fingers bend square to meet the thumb. Capture (07) and Tips (08) will show it on every
  pinch, and The Thing (09) walks on 26 u of free thumb. The next step is still a designer's call: how
  much more thumb the glove can take. Re-measure the library after any change.
- **The left hand.** It exists now, as mirrored sprites: a `HandSprite` with `handedness: 'left'` hangs
  the rig under a holder with `scale.x = −1`, and the outline, shading and creases come out right with
  the flipped winding. The helping hand and the left hand of every two-hand emote use it (`mirrorHand()`
  gives a symmetric partner). The main model, the pose files and the editor stay right-handed, so the 5
  emoji that vendors draw as a left hand (👈 🫸 🤜 🫹 🫳) ship as a right hand showing its other side, and
  a captured left hand is mirrored onto the right glove. Open: may a pose ask for the left hand, and how
  is one authored directly (08 question 8), for two-hand capture (07 phase 4) and two-hand walkers (09
  question 7)?
- **Contacts.** The contact validator proposed by the sign-language, emoji and cultural docs is not built.
  It would check surface gaps between named contact pairs, counting a gap of 3 u or less as touching (half
  the stroke), and flag interpenetration, in the editor and in CI. Today contacts are measured by hand
  where they matter (the claps' `CLAP_CONTACT`, Pinch & drag's tips pressing about 0.3 u into each
  other). Capture's contact IK (07) needs the same measure. It and the walkers' legs (09) should reuse
  the fingertip solver that now exists (`src/control/ik.js`, Tips) rather than add their own.
- **Emote baseline.** The shared emote format has shipped (`docs/ARCHITECTURE.md`, "Motion layers and
  emotes"). Docs 04 and 05 propose additions to it (A1–A13 in 04): check them against the code, not
  against doc 03, and close the ones it covers. Clips still cannot loop; walking (09) asks for a looping
  layer of its own rather than looping emotes. Overlay ink already takes the hand's stroke width (6 u by
  default).
- **Color and thickness inside the renderer.** The renderer has landed. Per-hand fills exist
  (`setHandFill`, `shadeOf`: the helping hand's costumes, shaded with a darker shade of the fill as doc 01
  asks). The ink is still one fixed colour (`PALETTE.ink`), and the stroke one width in u that scales with
  zoom (thumbnails use a fixed 7 u). Still open: doc 01's per-surface outline colour and per-part colours,
  and doc 02's single stroke function with its screen and auto modes.
- **Deaf review.** All 49 ASL, LSQ and sign-word poses ship with `review: { status: 'unreviewed' }`, and
  the panel does not show it. The sign-language doc asks for Deaf consultants on every entry, and the
  hand-tracking doc (07 question 9) repeats the rule for captured signs. Who reviews, and should
  unreviewed signs be labelled in the UI until then?
