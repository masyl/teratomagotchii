# Sign language collection: analysis and design

> Research note for the Bye Bye Hands rig. Status: **analysis + drafts**. Every joint value in this file is a
> **draft, unverified**: checked only on the rigid capsule rig (`?rig=capsule`) and with a scratch geometry
> checker. None of it has been reviewed by a Deaf signer.
>
> **Spec note (review, 2026-10-23):** the drafts were first tuned on `spec.js` as it stood before the 15:01 rig pass.
> That pass changed the palm (now 60 × 62 × 21 u), the finger lengths, the thumb (CMC (−19, 10, −6), lengths
> [22, 10.5, 8.5]) and the `thumb_cmc` spread limit (now [−60, 60]). Every figure below was re-measured on that spec
> (md5 `28afdde0…`), and the fist preset, W/6, K/P and bent-V were re-solved. See the Review notes at the end.

## Summary and recommendation

- **Scope:** ASL first: A–Z, 0–10 and the core handshapes. Then LSQ as a thin variant layer. On the 2004 IRD chart its
  one-handed alphabet matches ASL's except for M and N and an X drawn with a movement. M and N have the fingers hanging
  down over the thumb, which is HKNC's "open M/N" handshape in a drooping orientation; LSF points them sideways
  instead. A hearing LSQ interpreter's photo series labels its number photos "LSQ et ASL" (1, 3, 6, 9 and 10 checked),
  but no Deaf source has confirmed that yet. The two-handed BSL/Auslan/NZSL alphabets are out of scope.
- **Convention: viewer's view.** The glove signs to the user, so palm-forward letters face the camera with the thumb on
  screen-right. The signer's view is a camera orbit, not data. Motion is authored in the signer's space, so J and Z read
  mirrored to the viewer, as on real charts.
- **Feasibility:** of 55 drafted entries, **37 read correctly on the current spec**, 12 read with one wrong detail and
  6 are blocked. Most of the misses come down to **one gap: the thumb can't reach across the fist.** It now reaches
  48.3 u from a CMC at y = 10, so even pointing straight up its tip stops at y ≈ 58, level with the knuckle row
  (y 57.5–60). It can't lie across the front of the curled fingers (S), under the fingertips (E) or tuck under a
  chosen pair (M, N). The rig pass's −60° spread already fixed W/6 and brought K's thumb within 5 u of the middle
  finger.
- **Recommendation:**
  - **Phase 0:** keep the rig pass's thumb (−60° spread, 22 u metacarpal). Port the contact validator and re-solve the
    contact entries on every `spec.js` change. Trial more thumb length only for S, E, M and N, with the designer.
  - **Phase 1:** the 35 ASL shapes that read today, after Deaf review.
  - **Then:** the fist letters, motion (emotes) and the LSQ layer.
- **Framing:** call it "handshapes and fingerspelling glyphs", never "sign language". Every entry carries a Deaf
  consultant's review status.

---

## 1. Which sign languages

| Language | Manual alphabet | Relation to this rig | Decision |
|---|---|---|---|
| **ASL** (ISO 639-3 `ase`) | One-handed. The 26 letters belong to the French-origin family ([Fingerspelling](https://en.wikipedia.org/wiki/Fingerspelling)). | Fits a single right hand. Best documented, and it sets the handshape vocabulary everyone uses (A, B, C, 5, flat-O, claw…). | **Phase 1–3: the reference set.** |
| **LSQ** (`fcs`), Québec, plus parts of Ontario and New Brunswick | One-handed and largely the same as ASL. In the Institut Raymond-Dewar chart (2004), **M and N point down over the thumb**, and **X carries a movement arrow** ([chart PDF](https://campsquebec.com/upload/tools/outils-integration-reussie/Alphabet-LSQ.pdf)). A 2006 Commons series by a hearing French/LSQ interpreter shows the same drooping M and N. The series covers a–z, 1–23 and the tens to 100. Every photo checked (M, X, 1, 3, 6, 9, 10) is labelled "LSQ et ALS" or "LSQ et ASL" ([LSQ m](https://commons.wikimedia.org/wiki/File:LSQ_m.jpg), [LSQ 1](https://commons.wikimedia.org/wiki/File:LSQ_1.jpg), [LSQ 6](https://commons.wikimedia.org/wiki/File:LSQ_6.jpg), [LSQ 10](https://commons.wikimedia.org/wiki/File:LSQ_10.jpg)). That is one interpreter's labelling, not a Deaf or institutional source. | Same rig. The variant layer is about 3 letters. Its vocabulary is a different language: it comes from LSF–ASL contact around 1850 ([Quebec Sign Language](https://en.wikipedia.org/wiki/Quebec_Sign_Language)). | **Phase 4.** It matters for the brand (bye-bye.ca), but needs its own consultant. |
| **LSF** (`fsl`) | One-handed. Mostly like ASL, but the G, M and N orientations differ (G points up; M and N point **sideways**, not down), and H, J, X and T are "radically different" ([French manual alphabet](https://en.wikipedia.org/wiki/French_manual_alphabet)). | Same rig. | Later, as a variant layer only if there is demand. |
| **BSL / Auslan / NZSL** (BANZSL) | **Two-handed**, mostly contact between the two hands ([Fingerspelling](https://en.wikipedia.org/wiki/Fingerspelling)). | Needs a second, mirrored hand, contact between the hands and a shared signing-space frame. | **Out of scope** until there is a two-hand design (see §5, gap 12). |

Context: Canada's 2019 federal accessibility law (Bill C-81) recognises ASL, LSQ and Indigenous sign languages as the
primary languages Deaf people in Canada use to communicate
([Accessible Canada Act, s. 5.1(2)](https://laws-lois.justice.gc.ca/eng/acts/a-0.6/FullText.html)). LSQ has no official
status in Québec: the bills so far have not passed
([Quebec Sign Language](https://en.wikipedia.org/wiki/Quebec_Sign_Language)). Speaker counts are uncertain. The 2021
census lists 990 native signers and 6,195 L2 signers (same source), while a 2016 *Le Devoir* estimate cited by
French Wikipedia gives 5,000–6,000
([LSQ, fr.wikipedia](https://fr.wikipedia.org/wiki/Langue_des_signes_qu%C3%A9b%C3%A9coise)).

## 2. View convention (decision: viewer's view)

| Option | What the camera sees | Verdict |
|---|---|---|
| **Viewer's view** (the receiver) | The signer's right hand from the front. Palm-forward letters show the palm, with the thumb on **screen-right**. | **Chosen.** The glove is an agent signing *to* the user, as in the emoji and the brand's "Open" pose ("palm out, saying hi"). Most charts use this view, including the IRD chart. |
| Signer's view (looking at your own hand) | The back of the hand, thumb on screen-left. This is the rig's **bind facing**. | Not stored. It is the same pose with the camera at azimuth 180. Offer it as a "learner" camera preset. |
| Mirror ("selfie") view | A left hand facing the viewer | Not stored. It is the `handedness: 'left'` render of the same data (§6). |

Rules that follow from the decision:

1. **Facing presets** (rig convention `root: [pitch, yaw, roll]`):

   | Name | Root | Meaning |
   |---|---|---|
   | `palm` | `[0, 180, 0]` | Palm to the viewer, thumb on screen-right. Fingerspelling and numbers 6–9. |
   | `back` | `[0, 0, 0]` | Palm toward the signer. ASL numbers 1–5 in isolation ([Lifeprint numbers](https://lifeprint.com/asl101/pages-layout/numbersdiscussion.htm)). |
   | `side` | `[0, -100…-125, 0]` | Palm toward the signer's left: you see the pinky edge, and a C or O opening faces screen-right. Used for C, O, X, flat-O, bent-B, open-M, open-N. |
   | `point-across` | `[0, 0, -90]` | Fingers point to the viewer's right with the back of the hand visible. Used for G and H. |
   | `point-down` | `[0, 0, 180]` / `[60, 0, 180]` | Used for Q and P. |

2. **Natural angle.** Real fingerspelling is held "palm out, near the shoulder"
   ([Lifeprint / Costello](https://lifeprint.com/asl101/pages-layout/bookreview5.htm)); the source gives no angle. As a
   design choice, a collection-level `presentationYaw` of +15° to +20° (yaw 195–200) reads more 3D. The drafts use a
   flat 180 so they are easy to compare.
3. **Don't point a finger at the camera.** The orthographic camera collapses a finger aimed within about 30° of the
   view axis into a dot. P, Q, K and X need a 3/4 yaw, as illustrators do on charts. Handspeak even labels P, Q and X
   "signer's perspective" ([Handspeak](https://www.handspeak.com/topic/408/)).
4. **Motion is authored in signer space.** The viewer then sees the mirror image, as on the IRD chart: Z reads "Ƨ" and
   the hook of J curves to the viewer's right. Never "fix" a path so it reads like a printed letter.

## 3. Inventories with drafted poses

Notation used in the tables:

- Fingers are I·M·R·P (index, middle, ring, pinky). Finger states are `[mcp, pip, dip]` flex. Unless a cell says
  otherwise, spread closes the bind fan (−8/−2/+5/+12). "fanned" means bind spread.
- Thumb states are named presets: `thumb_cmc [flex, spread, twist]` / `thumb_mcp` flex / `thumb_ip` flex.
- Contact figures are the **surface gap** between the two touching digits' distal capsules, measured on the current
  spec. Negative means overlap. ≤ 3 u counts as a touch (§5 gap 5); confirm on the skinned rig. The author's first
  figures were tip-marker distances on the pre-15:01 spec, and they no longer apply.

**Feasibility today:** **Yes** = reads correctly on the capsule rig. **Partial** = reads, but a detail is wrong.
**Needs X** = blocked by the gap named in §5.

Every root and joint below is a **draft, unverified**. The expanded per-joint data is in Appendix B. The capsule
render of the corrected set on the current spec is `shots/research-sign-language-review/fixed/sheet.png`; the
author's original render on the old spec is `shots/research-sign-language/drafts-capsule-sheet.png`.

### 3a. ASL manual alphabet A–Z (viewer's view)

| L | Fingers I·M·R·P | Thumb | Palm, as the viewer sees it | Root | Motion | Hotspot | Today |
|---|---|---|---|---|---|---|---|
| A | fist ×4 | `side`: up along the radial side of the index | palm | `[0,180,0]` | static | `thumb_tip` | **Partial.** The tip stops at y ≈ 43, well below the index PIP knuckle at y ≈ 60 (reach). |
| B | ext ×4, closed | `palm`: folded across the palm | palm | `[0,180,0]` | static | `middle_tip` | **Yes.** The thumb sits low in the tall palm. |
| C | `[35,55,30]` ×4 | opposed below: `[37,-39,-29]`/−6/0 | pinky edge, 3/4. The opening faces screen-right, so it reads as "C". | `[0,-110,0]` | static | `index_tip` | **Yes** |
| D | I ext · M `[75,64,33]` touches the thumb · R P `[45,65,35]` | `[50,-34,-58]`/16/19 | palm | `[0,180,0]` | static | `index_tip` | **Yes** (gap 0.1 u) |
| E | hook `[35,100,70]` ×4 | `palm`, under the fingertips | palm | `[0,180,0]` | static | `index_pip_knuckle` | **Partial.** Head-on it reads as a fist; the hook only shows from the side. The `palm` thumb sits 27–30 u below the fingertips. A re-solved thumb gets within 5 u, but it then runs up the palm instead of lying across under the nails (reach). |
| F | I `[61,58,47]` touches the thumb · M R P ext, fanned | `[35,-23,-44]`/10/16 | palm | `[0,180,0]` | static | `thumb_tip` | **Yes** (−0.4 u) |
| G | I ext · M R P fist | `parallel` `[20,-5,0]` | back of the hand; the index points screen-right with the thumb above it | `[0,0,-90]` | static | `index_tip` | **Yes.** The thumb is about 30° off parallel. A truly parallel thumb is now reachable, but in this view it hides behind the index, so the draft keeps the angle. |
| H | I M ext, together · R P fist | `across` | back; fingers point screen-right | `[0,0,-90]` | static | `middle_tip` | **Yes** |
| I | P ext (spread +4) · rest fist | `across` | palm | `[0,180,0]` | static | `pinky_tip` | **Yes** |
| J | = I | = I | palm, then turns toward the signer | `[0,180,0]` → about `[0,240,0]` | **The pinky traces a J** (signer space) | `pinky_tip` | **Needs motion** (emote) |
| K | I ext (−6) · M `[45,0,0]` forward (−6) · R P fist | `[23,-55,-13]`/−9/−24: tip against the side of M, between I and M | palm, 3/4 | `[0,150,0]` | static | `index_tip` | **Partial.** The thumb tip stops 4.9 u from the middle finger (32 u with the first draft's thumb). HKNC bends M to a right angle; 45° is kept so it doesn't point at the camera. |
| L | I ext · rest fist | `out` `[0,40,0]` | palm (reads as a correct "L") | `[0,180,0]` | static | `index_tip` | **Yes** |
| M | I M R draped `[80,85,20]` · P fist | `palm` | palm | `[0,180,0]` | static | `index_pip_knuckle` | **Needs a tuck.** The thumb tip must show between R and P, but on the current spec it can't get within about 29 u of that gap (N: 22 u). Today M looks like N and S. |
| N | I M draped · R P fist | `palm` | palm | `[0,180,0]` | static | `index_pip_knuckle` | **Needs a tuck** (tip between M and R) |
| O | I `[62,69,36]` · M `[57,78,40]` · R P `[45,65,35]` | `[36,-30,-48]`/4/20 | pinky edge, so the hole reads | `[0,-100,0]` | static | `thumb_tip` | **Yes** (−2.4 u index, 2.0 u middle) |
| P | = K | = K | back up; fingers down and toward the viewer | `[60,0,180]` | static | `index_tip` | **Partial.** Foreshortened, and it inherits K's thumb gap. Wants a 3/4 camera. |
| Q | = G | = G | back; fingers down | `[0,0,180]` | static | `index_tip` | **Partial.** The thumb is mostly hidden; it needs a 3/4 view and a parallel thumb. |
| R | I `[18,-22,0]` (palmar) crossed with M `[-18,16,0]` (dorsal) · R P fist | `across` | palm | `[0,180,0]` | static | `middle_tip` | **Partial.** The cross reads, but the proximal segments overlap by 3.4 u (gap 4). |
| S | fist ×4 | `across` `[60,-40,-50]`/30/20 | palm | `[0,180,0]` | static | `index_pip_knuckle` | **Needs reach.** The thumb can't cross the curled fingers. A solver on the current spec only touches the index and middle middle phalanges from the side, which reads as A. |
| T | I draped · M R P fist | `tuck` `[45,-40,-30]`/20/10: the tip pokes up between I and M | palm | `[0,180,0]` | static | `thumb_tip` | **Yes.** The most readable of the fist letters. |
| U | I M ext, together · R P fist | `across` | palm | `[0,180,0]` | static | `middle_tip` | **Yes** |
| V | I ext (+6) · M ext (−10) · R P fist | `across` | palm | `[0,180,0]` | static | `index_tip` | **Yes** |
| W | I M R ext, fanned · P `[100,55,11]` touches the thumb | `[15,-60,-70]`/56/7 | palm | `[0,180,0]` | static | `middle_tip` | **Yes** (0.1 u). This needs the −60° spread now in `spec.js`; the first draft at −40° left a 9.4 u gap. Same handshape as 6. |
| X | I hook `[15,95,65]` · rest fist | `across` | pinky edge | `[0,-110,0]` | static | `index_pip_knuckle` | **Yes** (from the side) |
| Y | P ext (−18, flared) · rest fist | `out` | palm | `[0,180,0]` | static | `pinky_tip` | **Yes** |
| Z | = 1 (I ext) | `across` | palm | `[0,180,0]` | **The index traces a Z** in signer space; the viewer sees "Ƨ" | `index_tip` | **Needs motion** |

Commonly confused groups to test for legibility: **A/S/T/M/N/E** (only the thumb differs), **D/F/9/O**, **K/V/2/P**,
**G/Q/H/U**, **I/J**, **6/W**. [Handspeak](https://www.handspeak.com/topic/408/) warns about D/F, A/S, M/N and T's
thumb in particular, and notes that K and P differ by upward or downward palm orientation.

### 3b. LSQ: where it differs from 3a

This comes from the IRD 2004 chart (photos taken from the viewer's side), cross-checked against the 2006 Commons
series. **A Deaf LSQ consultant has to confirm it.**

| Letter | LSQ (IRD chart) | Draft | Today |
|---|---|---|---|
| M | The hand bends forward over the wrist (the forearm comes up from below). The viewer sees the knuckles on top and the **backs of index, middle and ring hanging straight down** over a hidden thumb; the pinky is curled. The Commons "LSQ m" photo shows the same form, labelled "LSQ et ALS". It is HKNC's "open M" in a drooping orientation, not LSF's sideways M. | `lsq-letter-m`: root `[-60,180,0]`, I M R `[90,0,0]`, P fist, thumb `across` | **Yes.** Matches the photo. Yaw 180, not the first draft's 160, keeps the fingers vertical on screen and follows the flat-180 rule (§2). |
| N | Same, with **index and middle** hanging down (HKNC "open N") | `lsq-letter-n`: root `[-60,180,0]`, I M `[90,0,0]`, R P fist | **Yes** |
| X | Hooked index with a **curved arrow down**. The movement isn't in the ASL citation form. | ASL X handshape plus an emote | **Needs motion.** Confirm what the arrow means. |
| T, E, G, H, J, P, Q | Look like ASL in the chart, unlike LSF, where H, J, X and T differ | reuse the ASL drafts | Same as ASL |
| É, È, Ç, À… | Not on the chart; unknown | — | Open question (§9) |
| 0–10 | Probably the same as ASL. Only source: the Commons series by a hearing French/LSQ interpreter, labelled "LSQ et ALS/ASL". There is no Deaf or institutional source yet; [AppAL's LSQ page](https://appal.ca/nos-ressources/langue-des-signes-quebecoise-lsq/) has a signed 1–10 sequence that the consultant can check against | reuse `asl-number-*` | Same as ASL, pending review |

### 3c. ASL numbers 0–10

1–5 are palm-back in isolation and palm-forward in a series, such as a phone number. 6–9 are palm-forward
([Lifeprint](https://lifeprint.com/asl101/pages-layout/numbersdiscussion.htm)).

| N | Shape | Root (citation) | Variant | Motion | Hotspot | Today |
|---|---|---|---|---|---|---|
| 0 | = O (a tighter O is common) | `[0,-100,0]` | — | static | `thumb_tip` | **Yes** |
| 1 | I ext (−6) · rest fist · thumb `across` | `[0,0,0]` back | palm-forward `[0,180,0]` | static | `index_tip` | **Yes** |
| 2 | = V | `[0,0,0]` | palm-forward | static | `index_tip` | **Yes** |
| 3 | **thumb `open`** + I M as in V · R P fist (the thumb is part of the 3) | `[0,0,0]` | palm-forward | static | `middle_tip` | **Yes** |
| 4 | ext ×4, fanned · thumb `palm` | `[0,0,0]` | palm-forward | static | `middle_tip` | **Yes** |
| 5 | ext ×4, fanned · thumb `open` (close to bind) | `[0,0,0]` | palm-forward | static | `middle_tip` | **Yes** |
| 6 | = W (thumb touches the pinky) | `[0,180,0]` | — | an optional tap tells it apart from W | `thumb_tip` | **Yes** (0.1 u, re-solved thumb as in W) |
| 7 | I M P ext · R `[74,66,41]` touches the thumb `[41,-40,-70]`/36/20 | `[0,180,0]` | — | static | `thumb_tip` | **Yes** (3.3 u, right at the tolerance) |
| 8 | I R P ext · M `[69,70,36]` touches the thumb `[45,-30,-60]`/24/20 | `[0,180,0]` | — | static | `thumb_tip` | **Yes** (0.0 u) |
| 9 | = F | `[0,180,0]` | — | an optional tap of the index tip on the thumb tells it apart from F | `thumb_tip` | **Yes** |
| 10 | fist + thumb `out`, rolled so the thumb points up | `[0,180,90]` | — | **shake / twist** | `thumb_tip` | **Partial.** Reads as 👍, but the citation form (fist upright, thumb straight up) needs reach and an emote. |

### 3d. Core ASL handshape inventory (beyond letters and numbers)

Names follow the HKNC descriptions ([Helen Keller National Center](https://www.helenkeller.org/asl-handshapes-described/)).
With flat-9, open-M and open-N added in review, this inventory covers all 44 handshapes on that page. SLP-AA lists 132
predefined handshapes, so a full inventory is a later project
([SLP-AA](https://slp-aa.readthedocs.io/en/stable/predefined_handshapes.html)).

| Handshape | Alias of | Draft (fingers / thumb) | Root | Today |
|---|---|---|---|---|
| A, S, C, O, 1, 3, 5, V, X, Y, L | letters and numbers above | — | — | see above |
| open-A | — | fist / `[10,-15,0]` (thumb free alongside, "out on the plane of the palm" per HKNC) | `[0,180,0]` | **Partial.** Can't rise above the fist (reach), and the thumb sinks 2.7 u into the palm side. |
| 10 | number 10 | — | — | see 3c |
| flat-B | — | ext ×4, closed / `flat` `[20,-12,0]` | `[0,180,0]` | **Yes** |
| open-B | launch pose **Stop** ✋ | ext ×4, closed / `open` | `[0,180,0]` | **Yes** |
| bent-B | — | `[90,0,0]` ×4 / `flat` | `[0,-110,0]` | **Yes** |
| flat-O | close to launch pose **Pinched** 🤌 | I M `[95,21,6]` · R P `[70/65,10,5]` / `[41,-21,-39]`/5/12 | `[0,-100,0]` | **Partial.** The pads are 12.6 u (index) and 14.8 u (middle) apart. The thumb's distal segment cuts 5 u into the index instead (reach). |
| small-O (baby-O) | — | I `[63,59,42]` touches the thumb · rest fist / `[37,-23,-41]`/9/14 | `[0,-100,0]` | **Yes** (−0.4 u) |
| flat-C | — | `[50,0,0]` ×4 / `[40,-30,-50]` | `[0,-110,0]` | **Needs reach.** The thumb can't come round parallel to the fingers. A re-solve on the current spec gets close numerically but doesn't read any better. |
| bent-5 / claw | — | `[20,50,40]` ×4, fanned / `[30,10,-20]`/20/30 | `[0,180,0]` | **Yes.** Head-on flattens the bend, so prefer a 3/4 view. |
| bent-V | — | I M `[0,90,60]` as in V (base joints extended, per HKNC) · R P fist / `across` | `[0,180,0]` | **Yes** |
| bent-3 | — | I M `[0,90,60]` as in V / `open` | `[0,180,0]` | **Yes** |
| open-X | — | I `[15,95,65]` · rest fist / `out` | `[0,-110,0]` | **Yes** |
| ILY 🤟 | U+1F91F I LOVE YOU HAND SIGN, Unicode 10.0 (2017); CLDR short name "love-you gesture" ([codepoints.net](https://codepoints.net/U+1F91F)) | I ext (0) · P ext (−12) · M R fist / `out` | `[0,180,0]` | **Yes** |
| open-8 | — | fanned ext · M `[60,0,0]` / `open` | `[0,150,0]` | **Yes** |
| flat-9 | (added in review) | I `[86,32,12]` pad to the thumb pad, "a long tear-drop" (HKNC) · M R P ext, fanned / `[32,-40,-70]`/−25/−25 | `[0,180,0]` | **Partial.** The pads meet (0.6 u), but head-on it reads as F/9. The teardrop needs a 3/4 view. |
| open-M | (added in review) | I M R `[100,45,15]` angled at the knuckle, tips on the thumb · P fist / `[16,-52,-70]`/27/53 | `[0,-110,0]` | **Partial.** The tips touch the thumb (−2.1 to 2.4 u), but the thumb doesn't cover the pinky (11 u short), and from the side the M/N count doesn't read. |
| open-N | (added in review) | I M `[99,31,10]` tips on the thumb · R P fist / `[16,-39,-70]`/26/66 | `[0,-110,0]` | **Partial.** Contacts OK (≤ 2 u), but from the side it reads as a generic bent hand. The LSQ N (3b) is the same shape, drooping. |
| corna (horns) | launch pose **Horns** 🤘 (U+1F918 SIGN OF THE HORNS, Unicode 8.0) | thumb holds M and R. **This is not ILY**: ILY has the thumb out. | — | **Yes** |

How the launch and brand poses map to the same vocabulary. **Share the handshape presets; never share entries.**

| Brand / launch pose | Nearest ASL handshape | Difference that matters |
|---|---|---|
| Peace ✌️ | V / 2 | 2 is palm-back in its citation form |
| Fist ✊ | S (thumb across) or A (thumb at the side) | The fist brief's thumb is an S thumb, so it inherits the reach gap |
| Stop ✋ | open-B | — |
| Pointer 👆 | 1 | Pointer has the thumb **out**; ASL 1 has it closed over the fingers |
| Call Me 🤙 | Y | Orientation only |
| Horns 🤘 | corna | Easy to mislabel as ILY 🤟 |
| Pinched 🤌 | flat-O-ish | 🤌 points up with all five tips together |
| Walk (brand) | V, as the "legs" classifier CL:V ([Lifeprint CL:V](https://www.lifeprint.com/asl101/pages-signs/c/clv.htm)) | — |
| Wave / "bye bye" mark | close to ASL BYE (open hand waving; [Lifeprint BYE](https://www.lifeprint.com/asl101/pages-signs/b/bye.htm), video only) | A candidate for the emote research. Needs consultant review before anyone calls it a sign. |

### 3e. Hotspot rules for sign entries

1. Fingers held together as one unit (B, H, U, W, R, 3, 4, 5, flat-B, open-B, open-M, open-N, LSQ M and N) →
   `middle_tip`, the centre of the group.
2. Otherwise, if the index is extended → `index_tip` (D, G, K, L, P, Q, V, Z, 1, 2, ILY).
3. Otherwise, the single extended digit → its tip (pinky for I, J and Y).
4. Contact shapes (O, F, 0, 6–9, small-O, flat-9) → `thumb_tip`. Proposed: a virtual `contact` marker at the midpoint of the
   two touching surfaces.
5. Closed fists and hooked shapes (S, E, M, N, X, open-X, bent-V, bent-3) → `index_pip_knuckle`, the top front of the
   hand. When the thumb is the distinguishing part (A, T, 10, open-A), use `thumb_tip`.
6. For fingerspelling playback and cursor mode, use a **fixed anchor** (`palm_center`) for the whole word, so the hand
   doesn't jump as the per-letter hotspot changes.

## 4. Presets used by the drafts (draft, unverified)

```js
// Fingers: [mcp, pip, dip] flex. Spread closes the bind fan (index -8, middle -2, ring +5, pinky +12)
// unless the entry says "fanned" (spread 0 = bind fan).
const FINGERS = {
  ext:    [0, 0, 0],
  // Re-tuned in review for spec md5 28afdde0 (was index pip 95, middle dip 40, pinky dip 25): the tips sink at most
  // 1.9 u into the palm. The old values sank up to 4.2 u on the current spec.
  fist:   { index: [85, 85, 35], middle: [85, 95, 35], ring: [85, 95, 30], pinky: [80, 90, 20] },
  hook:   [35, 100, 70],   // E (pinky [30, 100, 70])
  draped: [80, 85, 20],    // M, N, T: folded over a tucked thumb
  xhook:  [15, 95, 65],    // X, open-X
  claw:   [20, 50, 40],    // bent-5
  curveC: [35, 55, 30],    // C
  bent:   [90, 0, 0],      // bent-B
};
// Thumb: thumb_cmc [flex, spread, twist] / thumb_mcp flex / thumb_ip flex.
// cmc flex + = out of the palm plane (palmar); spread - = toward the index; twist - = pad turns toward the fingers.
const THUMB = {
  side:     [[30, -5, 20], 0, 10],    // A
  across:   [[60, -40, -50], 30, 20], // S; holds curled fingers (falls short today)
  tuck:     [[45, -40, -30], 20, 10], // T
  palm:     [[70, -30, -70], 60, 40], // B, 4, E, M, N
  oppose6:  [[15, -60, -70], 56, 7],  // W, 6: thumb tip to the pinky tip (needs spread -60)
  out:      [[0, 40, 0], 0, 0],       // L, Y, ILY, 10, open-X
  open:     [[0, 10, 0], 0, 0],       // 3, 5, open-B, bent-3, open-8
  flat:     [[20, -12, 0], 0, 0],     // flat-B, bent-B
  parallel: [[20, -5, 0], 0, 0],      // G, Q
};
```

**Opposition, in this rig's terms:** `thumb_cmc` flex + (out of the palm) **and** spread − (toward the index side)
**and** twist − (pad toward the fingers), then `thumb_mcp` / `thumb_ip` flex to curl across. The editor should offer it
as one "oppose" slider.

## 5. Rig gaps and requirements

| # | Gap | Entries blocked or degraded | Evidence (spec.js, scratch checker) | Requirement | Priority |
|---|---|---|---|---|---|
| 1 | **Thumb reach across the fist.** The CMC sits low, so the thumb barely reaches the knuckle row. | A, S, E, M, N, P, Q (parallel thumb hidden), 10, open-A, flat-O, flat-C; K partly | Current spec: from CMC (−19, 10, −6) the thumb reaches **48.3 u** (22 + 10.5 + 8.5 + 7.3 cap). Pointing straight up, its tip stops at y ≈ 58. The index MCP is at y = 57.5, and the fronts of the curled fingers' middle phalanges span y 46–60 at z ≈ −30. A solver can make the thumb touch the index and middle phalanges, but only from the side (reads as A, not S). E's best tip-to-thumb gap is 5 u, with the thumb running the wrong way. M and N's tuck targets stay 29 u and 22 u out of reach. flat-O's pads stay 12.6 u apart. (Before the rig pass the reach was 44 u from CMC (−15, 13, −3).) | The rig pass already lengthened the metacarpal (17 → 22 u) and moved the CMC. The author's trial of lengths `[26, 13, 8.5]` with CMC y = 15 ran on the old spec, so it **has to be re-run on the current one**. If the gain is only S, E, M and N, consider a contact-aware solve (gap 3) before another length change. **The designer has to sign off any length change against the 120 × 140 grid.** | **P0** (decision), P1 (work) |
| 2 | **Thumb CMC spread limit** | 6, W, 7, M, N, B, E | **Done in the rig pass:** `thumb_cmc` spread is now `[-60, 60]` (was −40). With it, W/6 touch (0.1 u, solve at −60) and K's gap drops 32 → 4.9 u (solve at −55). The −70 the author asked for has no client yet. | Keep −60. Widen to −70 only if the M/N tuck solve hits −60. Re-check `thumb_mcp` flex max 80 → 90 and finger `mcp` max 100 → 110 (the W pinky and open-M sit on 100) once the validator exists. | Done / P2 |
| 3 | **Thumb tucked between fingers** | M, N, T | The fingers have to drape over the thumb, and the thumb tip has to come out between a *specific* pair of fingers. Today the thumb lies under all four and M, N and S look the same. | Either a contact-aware flex (each finger stops on the thumb capsule) or authored values once gap 1 is fixed. The outline must draw a part-id edge around the protruding tip; the renderer contract already has part-id edges. | P1 |
| 4 | **Finger crossing** | R (and 🤞 in a future emoji set) | The middle finger has to pass dorsal to the index with about 15 u of depth separation. Draft: index flex +18 / spread −22, middle −18 / +16 (within limits). The proximal capsules still overlap by 3.4 u. | Allow a controlled overlap near the MCPs. Keep the **hard union between fingers** in the SDF so they never web together. Keep the depth order index-in-front when the palm faces the camera. Test that a stroke appears where the middle passes behind. | P2 |
| 5 | **Contact and interpenetration** | every fist letter; the launch Fist | On the current spec the launch fist brief (MCP 90 / PIP 100 / DIP 60) sinks the fingertips **7.7–9.4 u** into the 21 u palm. The pinky is worst. The author's fist preset, tuned on the old spec, sank up to 4.2 u after the rig pass. Contact values go stale whenever `spec.js` changes. | Use per-finger fist presets (re-tuned in §4: index PIP 85, DIPs 20–35, pinky MCP 80). Add a **validator script** that checks capsule/SDF penetration and the distance between named contact pairs, so the pose editor and CI can run it. **Contact tolerance: surface gap ≤ 3 u**, half the 6 u stroke, so a touch closes into one shared line, per the brand rule that touching fingers share one stroke. | **P0** (tooling) |
| 6 | **Wrist and forearm orientation** | G, H, P, Q, LSQ M/N, J | The rig has no forearm; root rotation covers orientation. Without an arm, "fingers down" (P, Q, LSQ M/N) loses the cue that the hand is drooping from the wrist. The IRD photos depend on that cue. | Keep the orientation in `root`. Add an optional forearm/cuff stub, which can be the Wardrobe "cuff", parented to the root so drooping poses read. J needs the root to rotate over time (an emote). | P2 |
| 7 | **DIP independence** | X, E, bent-V, bent-3, claw | The rig already has an independent DIP; real hands couple it at roughly DIP ≈ ⅔ PIP. | Editor: a "couple DIP to PIP" toggle, on by default, with an override for the X hook and E. No rig change. | P2 |
| 8 | **Palm proportions** | the fist family, C, O, claw | The palm is 62 u tall (current spec). In palm-forward fists the curled fingers cover only the top ~40%, so A, S, E, M, N and T are all "box + bumps". | Use the existing `<f>_cmc` flex (0–30) on ring and pinky to cup the palm for C, O and claw. Accept the boxy fist as brand style. Don't stretch the fingers. | P3 |
| 9 | **Legibility at small sizes** | A/S/T/M/N/E, D/F/9 | The distinctions live in about 10 u of thumb placement, and the 6 u stroke absorbs them at small sizes. | Set a minimum display size for fingerspelling (start with a 96 px hand height and test it). Interior thumb-over-finger edges are mandatory. Never use these entries as 24–32 px cursors. | P1 |
| 10 | **Markers** | S, A, K, contact shapes | No marker on the middle phalanx (the target for the S and K thumbs), and no contact marker. | Add `<f>_mid_pad` (palmar middle phalanx), `thumb_side` (radial thumb), and virtual `contact:<a>+<b>` midpoints. | P2 |
| 11 | **Left hand and mirroring** | every entry (left-handed signers) | — | `handedness: 'left'` = negative X scale on `rig.object`, with root `[p, -y, -r]` and motion paths mirrored. Check the triangle winding, G-buffer normals and the hotspot under negative scale. | P3 |
| 12 | **Two hands** | BANZSL alphabets, most real signs | — | Out of scope. It would need a second rig, a shared signing-space frame, and contact solving between the hands. | Later |
| 13 | **Motion** | J, Z, 10, the 6–9 tap, double letters, LSQ X | Static poses can't express these. | Emote tracks: keyframes of pose + root rotation + a **root translation path in signer space** (in u), with timing and easing. Double letters are usually slid a short way (about one letter-width) toward the dominant side, bounced slightly (LL, about 2 cm) or re-formed in place (AA, DD, OO). Lifeprint presents these as tendencies, not rules ([Lifeprint](https://lifeprint.com/asl101/topics/fingerspelling-double-letters.htm)). For static charts, an optional **ink motion path** (6 u, round caps, arrowhead) ties in with the motion arcs on the brand mark. | P1 (with emotes) |

Renderer requirements in short: part-id edges must draw the thumb over curled fingers, the tip poking between fingers,
and the crossing in R. Touching parts must merge into one stroke within the 3 u tolerance. The motion-path overlay is
optional. Camera presets are needed for `learner` (azimuth 180) and a 3/4 view per entry.

## 6. Collection data model

Design goal: an entry resolves to the existing pose object (`{id, label, glyph, hotspot, facing, brief, root, joints}`),
so PoseController, the editor and `shot.mjs` work unchanged. Handshapes are stored once, without a root; letters and
numbers reference them with an orientation. That way V/2, W/6, F/9 and O/0 share data.

```js
// src/collections/sign/asl/alphabet.js (shape only, illustrative)
export default {
  id: 'asl-alphabet',
  label: { en: 'ASL fingerspelling', fr: 'Alphabet ASL' },
  language: 'ase',                 // ISO 639-3; LSQ = 'fcs'
  extends: null,                   // the LSQ alphabet: extends 'asl-alphabet', overrides m, n, x
  view: 'viewer',                  // fixed by §2
  handedness: 'right',             // 'left' = mirrored render, never separate data
  presentationYaw: 15,             // added to every root's yaw at render time
  anchor: 'palm_center',           // for playback and cursor mode (§3e rule 6)
  disclaimer: 'sign-disclaimer',   // key into the shared EN/FR strings (§8)
  review: { status: 'draft', reviewers: [], rigSpecHash: null },
  entries: [
    {
      id: 'asl-letter-k',          // never a bare number: JS reorders integer-like keys
      kind: 'letter',              // letter | number | handshape
      glyph: 'K',
      handshape: 'k',              // → sign/handshapes.js (fingers + thumb, no root)
      root: [0, 150, 0],
      hotspot: 'index_tip',
      motion: null,                // or { emote: 'asl-j-trace', space: 'signer' }
      variants: [],                // e.g. { id: 'palm-forward', root: [0, 180, 0] } for 1-5
      confusables: ['asl-letter-v', 'asl-letter-p', 'asl-number-2'],
      tags: ['fingerspelling', 'static', 'needs-thumb-reach'],
      sources: ['https://www.helenkeller.org/asl-handshapes-described/'],
      review: { status: 'draft', by: null, date: null, notes: '' },  // draft | consultant-ok | changes-requested
      // also store the spec hash the joints were solved on: contacts go stale when spec.js changes (§5 gap 5)
      brief: 'Index up, middle angled forward, thumb tip against the side of the middle finger, between index and middle.',
    },
  ],
};
```

Proposed file layout and naming:

```
src/collections/index.js                 registry: collections → entries → pose objects
src/collections/sign/handshapes.js       shared handshape library (ASL names; no root)
src/collections/sign/asl/alphabet.js     A–Z
src/collections/sign/asl/numbers.js      0–10 (1–5 with a palm-forward variant)
src/collections/sign/asl/handshapes.js   inventory in citation orientation
src/collections/sign/lsq/alphabet.js     extends asl-alphabet; overrides m, n, x (+ fr labels)
src/collections/sign/lsq/numbers.js      extends asl-numbers (no overrides yet)
src/emotes/sign/*.js                     j-trace, z-trace, ten-shake, tap, double-letter slide
```

Ids follow `<lang>-<kind>-<name>`: `asl-letter-a`, `asl-number-6`, `asl-hs-flat-o`, `lsq-letter-m`. Launch poses keep
their ids. A sign entry never reuses a brand pose id.

## 7. Validating accuracy

| Layer | What | When |
|---|---|---|
| Geometry (automated) | Joint limits; penetration ≤ 2 u except where tagged (R); named contact pairs ≤ 3 u surface gap; hotspot marker exists | On every save in the editor and in CI |
| Legibility (automated + eyes) | A contact sheet per collection at the target size (`shot.mjs --sheet`). Silhouette/IoU difference between members of each confusable group must exceed a threshold. | Every rig or renderer change |
| **Deaf review (human, required)** | Paid **Deaf native signers**, one per language (ASL and LSQ are separate jobs; hearing interpreters alone aren't enough). They review handshape, orientation, legibility at size and motion, and fill in the `review` field. Leads for LSQ: SCQS (Société culturelle québécoise des Sourds) and CQDA (Centre québécois de la déficience auditive), the Deaf organisations the OPHQ consulted on LSQ recognition ([OPHQ report](https://www.ophq.gouv.qc.ca/fileadmin/centre_documentaire/Etudes__analyses_et_rapports/OPHQ_Rapport_LSQ.pdf); this link returned a 404 on 2026-10-23, so find the report through BAnQ), and LSQ resources such as [AppAL's number videos](https://appal.ca/nos-ressources/langue-des-signes-quebecoise-lsq/). Leads for ASL: the Canadian Association of the Deaf (CAD-ASC) and Deaf ASL instructors. | Before anything ships, and again after any change to the rig spec (store `rigSpecHash` with the review) |

## 8. Respectful use

- **Fingerspelling and a handshape list are not "the language".** ASL and LSQ have their own grammar, use of space,
  movement and facial grammar. The glove has no face. Fingerspelling is mainly for words that have no sign equivalent
  (many proper names among them), and also for emphasis and clarification
  ([Fingerspelling](https://en.wikipedia.org/wiki/Fingerspelling)).
- **Never present the hands as accessibility or translation.** WFD and WASLI warn that signing avatars don't replace
  qualified human interpreters and that word-for-sign translation isn't possible
  ([WFD/WASLI statement, 2018](https://wfdeaf.org/?p=7496)). Don't fingerspell UI messages as an "ASL version".
- **Keep brand gestures and sign entries apart.** Label them clearly: Horns 🤘 is not ILY 🤟, and "Fuck You" has no
  place in a sign collection. Don't "cute up" a handshape in a way that changes its meaning.
- **Credit and pay** the Deaf consultants, and show their review status in the UI ("reviewed by …" or "draft").
- Suggested disclaimer. Each collection needs both languages, and the FR string must name the same language as the
  EN one (the first draft paired an ASL EN string with an LSQ FR string):
  - ASL, EN: "Handshapes from American Sign Language (ASL), drawn for illustration. Fingerspelling is one small part of
    a full language; learn ASL from Deaf teachers."
  - ASL, FR: « Configurations manuelles de la langue des signes américaine (ASL), dessinées à titre d'illustration.
    L'alphabet n'est qu'une petite partie d'une langue complète ; apprenez l'ASL auprès de personnes sourdes. »
  - LSQ, FR: « Configurations manuelles de la langue des signes québécoise (LSQ), dessinées à titre d'illustration.
    L'alphabet n'est qu'une petite partie d'une langue complète ; apprenez la LSQ auprès de personnes sourdes. »
  - LSQ, EN: "Handshapes from Quebec Sign Language (LSQ), drawn for illustration. Fingerspelling is one small part of
    a full language; learn LSQ from Deaf teachers."

## 9. Phased plan

| Phase | Scope | Why first | Exit criteria |
|---|---|---|---|
| **0. Rig prerequisites** (small) | Spread limit: done in the rig pass (gap 2). Port the validator and contact checks into `scripts/`, then re-solve every contact entry against the current `spec.js` hash. Re-run the thumb-length trial on the current spec (gap 1) with designer sign-off. Add markers (gap 10). Collection registry plus the data model (§6). | The rig pass changed every contact once already; the validator makes that a re-run, not a re-draft. The thumb decision gates about 13 Phase 2 entries. | Validator passes on the launch poses and on Phase 1; thumb decision recorded |
| **1. ASL handshapes that read today** | B, C, D, F, G, H, I, L, O, T, U, V, W, X, Y; 0–9; flat-B, open-B, bent-B, small-O, claw, bent-V, bent-3, open-X, ILY, open-8 (35 entries) | They work on the current rig and cover most of the brand overlap (V, Y, B, ILY). | Deaf ASL review = `consultant-ok`; legibility sheet at the target size |
| **2. Thumb-critical shapes** | A, S, E, M, N, K, P, Q, R, 10, open-A, flat-O, flat-C, flat-9, open-M, open-N | Needs Phase 0 gaps 1, 3 and 5, and 3/4 cameras for flat-9 and open-M/N | Confusable groups pass the silhouette test; review OK |
| **3. Motion** | J, Z, the 10 shake, the 6–9 tap, double letters, an optional ink motion path. Fingerspelled names only if a product need appears. | Shares the emote engine and PoseController transitions | J and Z read in viewer space (mirrored); review OK |
| **4. LSQ layer** | `lsq-alphabet` (M, N, X overrides plus French labels), `lsq-numbers` | It's the brand's home market, and it is cheap once ASL exists | Deaf LSQ review; accented letters resolved |
| Later / out | BANZSL two-handed alphabets, LSF variants, lexical signs (BYE, THANK-YOU) | Need two hands, a body or face, and a lot more review | — |

**Status (2026-10-24).** Built as pose files (`src/poses/asl-*.js`, `lsq-*.js`), each with `review: { status:
'unreviewed', note }`: the ASL alphabet A–Z (J and Z trace their letter as a hidden emote), ASL numbers 0–10, LSQ M, N
and X, and nine one-handed ASL words (the Sign words set). The details overlay shows each one's review status ("DRAFT
not reviewed by a Deaf signer") and the sign sets' tooltips carry the §8 note. No entry has had a Deaf review yet.

Follow-up, not built:

- **Phase 1's core handshapes (§3d)**, as their own set: flat-B, open-B, bent-B, small-O, claw (bent-5), bent-V,
  bent-3, open-X, ILY and open-8. Open-B and ILY exist only as the brand poses Stop and Love you, which stay separate
  entries (§8: never share entries).
- **Phase 2's other handshapes:** open-A, flat-O, flat-C, flat-9, open-M and open-N.
- **The §6 data model** (handshapes stored once, entries that reference them, ids like `asl-letter-a`): the entries
  are plain pose files for now.

## 10. Open questions

1. **Thumb length:** can the brand glove take a thumb about 10 u longer, given that the thenar is mostly hidden in the
   palm union? If not, Phase 2 letters ship as stylised approximations, and that has to be said in the UI.
2. **Purpose:** decoration and stickers, agent states, or teaching? That decides the accuracy bar and whether motion
   (Phase 3) is ever needed.
3. **Default orientation for 1–5:** palm-back citation form (recommended) or palm-forward, which is friendlier for
   counting UI?
4. **LSQ specifics** for the consultant: what the X arrow on the IRD chart means; how accented letters (É, È, Ç) are
   fingerspelled, if they are; whether LSQ has other regional variants of M and N. Also whether the drooping M and N
   are LSQ-specific or a variant shared with ASL, since the 2006 Commons series labels them "LSQ et ALS". If shared, the
   ASL set could offer them as variants too.
5. **Who reviews, and the budget:** one ASL and one LSQ Deaf consultant, plus a re-review policy for rig changes.
6. **Motion-path overlay:** should a static J or Z show an ink arrow, chart-style, consistent with the arcs on the mark?
7. **Left hand:** ship mirroring for left-handed signers in Phase 1, or later?
8. **Spec churn:** who re-runs the contact solve when `spec.js` changes (the rig pass already moved D, F, O, W and the
   fist)? This is part of the rig owner's job, or a CI check that blocks the merge.

---

## Appendix A. Method and limits of the drafts

- Facing presets and conventions were taken from `docs/ARCHITECTURE.md` and `src/rig/skeleton.js`. The thumb sign
  rules in §4 were derived from `anglesToQuaternion` and confirmed visually.
- Contacts (D, F, O, 6–9, small-O, flat-O, C) were solved numerically against the tip markers. Fist curls were tuned
  so the fingertips just reach the rounded-box palm, within about 2 u. Penetration was measured with capsules from the
  bind segments against the palm SDF.
- All 52 entries were rendered on `?rig=capsule` (front view, zoom 1.45):
  `shots/research-sign-language/drafts-capsule-sheet.png`. The capsule rig has no skin union, so the real HandRig will
  differ around the knuckles and the thenar.
- Review re-check, on the spec after the 15:01 rig pass (md5 `28afdde0…`): limits, penetration and surface gaps were
  measured with a capsule-vs-SDF script, and contacts were re-solved by a random search over the thumb joints (and
  the touching finger for flat-9, open-M and open-N). All 55 entries were re-rendered on the capsule rig with the
  outline: `shots/research-sign-language-review/fixed/sheet.png` (53 static entries; J and Z use their start poses).
  The LSQ M check on the skinned rig is in `shots/research-sign-language-review/lsqm-*-skinned.png`.
- Nothing here was checked by a signer. The ASL descriptions come from HKNC, Lifeprint and Handspeak; the LSQ ones from
  the IRD chart and Commons.

## Appendix B. Expanded draft poses (draft, unverified)

Paste-ready for the pose editor. Omitted joints stay at bind. The roots are the viewer's-view citation orientations
from §3, without `presentationYaw`. J and Z are omitted: their start poses are `asl-letter-i` and `asl-number-1` with
`root: [0, 180, 0]`. The values were corrected in review for spec md5 `28afdde0…`: the fist triples, W/6, K/P, bent-V
and the LSQ M/N yaw, plus the new flat-9, open-M and open-N. All values are within `JOINT_LIMITS`, fingertips sink
≤ 1.9 u into the palm, and the thumb sinks ≤ 2.1 u.

<details>
<summary>53 static entries (click to expand)</summary>

```js
{ id: 'asl-letter-a', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [30, -5, 20], thumb_ip: [10, 0, 0], index_mcp: [85, -8, 0], index_pip: [85, 0, 0], index_dip: [35, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-b', hotspot: 'middle_tip', root: [0, 180, 0], joints: { thumb_cmc: [70, -30, -70], thumb_mcp: [60, 0, 0], thumb_ip: [40, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [0, -2, 0], ring_mcp: [0, 5, 0], pinky_mcp: [0, 12, 0] } },
{ id: 'asl-letter-c', hotspot: 'index_tip', root: [0, -110, 0], joints: { thumb_cmc: [37, -39, -29], thumb_mcp: [-6, 0, 0], index_mcp: [35, -8, 0], index_pip: [55, 0, 0], index_dip: [30, 0, 0], middle_mcp: [35, -2, 0], middle_pip: [55, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [35, 5, 0], ring_pip: [55, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [35, 12, 0], pinky_pip: [55, 0, 0], pinky_dip: [30, 0, 0] } },
{ id: 'asl-letter-d', hotspot: 'index_tip', root: [0, 180, 0], joints: { thumb_cmc: [50, -34, -58], thumb_mcp: [16, 0, 0], thumb_ip: [19, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [75, -2, 0], middle_pip: [64, 0, 0], middle_dip: [33, 0, 0], ring_mcp: [45, 5, 0], ring_pip: [65, 0, 0], ring_dip: [35, 0, 0], pinky_mcp: [45, 12, 0], pinky_pip: [65, 0, 0], pinky_dip: [35, 0, 0] } },
{ id: 'asl-letter-e', hotspot: 'index_pip_knuckle', root: [0, 180, 0], joints: { thumb_cmc: [70, -30, -70], thumb_mcp: [60, 0, 0], thumb_ip: [40, 0, 0], index_mcp: [35, -8, 0], index_pip: [100, 0, 0], index_dip: [70, 0, 0], middle_mcp: [35, -2, 0], middle_pip: [100, 0, 0], middle_dip: [70, 0, 0], ring_mcp: [35, 5, 0], ring_pip: [100, 0, 0], ring_dip: [70, 0, 0], pinky_mcp: [30, 12, 0], pinky_pip: [100, 0, 0], pinky_dip: [70, 0, 0] } },
{ id: 'asl-letter-f', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [35, -23, -44], thumb_mcp: [10, 0, 0], thumb_ip: [16, 0, 0], index_mcp: [61, 0, 0], index_pip: [58, 0, 0], index_dip: [47, 0, 0] } },
{ id: 'asl-letter-g', hotspot: 'index_tip', root: [0, 0, -90], joints: { thumb_cmc: [20, -5, 0], index_mcp: [0, -8, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-h', hotspot: 'middle_tip', root: [0, 0, -90], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [0, -2, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-i', hotspot: 'pinky_tip', root: [0, 180, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [85, -8, 0], index_pip: [85, 0, 0], index_dip: [35, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [0, 4, 0] } },
{ id: 'asl-letter-k', hotspot: 'index_tip', root: [0, 150, 0], joints: { thumb_cmc: [23, -55, -13], index_mcp: [0, -6, 0], middle_mcp: [45, -6, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0], thumb_mcp: [-9, 0, 0], thumb_ip: [-24, 0, 0] } },
{ id: 'asl-letter-l', hotspot: 'index_tip', root: [0, 180, 0], joints: { thumb_cmc: [0, 40, 0], index_mcp: [0, -8, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-m', hotspot: 'index_pip_knuckle', root: [0, 180, 0], joints: { thumb_cmc: [70, -30, -70], thumb_mcp: [60, 0, 0], thumb_ip: [40, 0, 0], index_mcp: [80, -8, 0], index_pip: [85, 0, 0], index_dip: [20, 0, 0], middle_mcp: [80, -2, 0], middle_pip: [85, 0, 0], middle_dip: [20, 0, 0], ring_mcp: [80, 5, 0], ring_pip: [85, 0, 0], ring_dip: [20, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-n', hotspot: 'index_pip_knuckle', root: [0, 180, 0], joints: { thumb_cmc: [70, -30, -70], thumb_mcp: [60, 0, 0], thumb_ip: [40, 0, 0], index_mcp: [80, -8, 0], index_pip: [85, 0, 0], index_dip: [20, 0, 0], middle_mcp: [80, -2, 0], middle_pip: [85, 0, 0], middle_dip: [20, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-o', hotspot: 'thumb_tip', root: [0, -100, 0], joints: { thumb_cmc: [36, -30, -48], thumb_mcp: [4, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [62, -8, 0], index_pip: [69, 0, 0], index_dip: [36, 0, 0], middle_mcp: [57, -2, 0], middle_pip: [78, 0, 0], middle_dip: [40, 0, 0], ring_mcp: [45, 5, 0], ring_pip: [65, 0, 0], ring_dip: [35, 0, 0], pinky_mcp: [45, 12, 0], pinky_pip: [65, 0, 0], pinky_dip: [35, 0, 0] } },
{ id: 'asl-letter-p', hotspot: 'index_tip', root: [60, 0, 180], joints: { thumb_cmc: [23, -55, -13], index_mcp: [0, -6, 0], middle_mcp: [45, -6, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0], thumb_mcp: [-9, 0, 0], thumb_ip: [-24, 0, 0] } },
{ id: 'asl-letter-q', hotspot: 'index_tip', root: [0, 0, 180], joints: { thumb_cmc: [20, -5, 0], index_mcp: [0, -8, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-r', hotspot: 'middle_tip', root: [0, 180, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [18, -22, 0], middle_mcp: [-18, 16, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-s', hotspot: 'index_pip_knuckle', root: [0, 180, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [85, -8, 0], index_pip: [85, 0, 0], index_dip: [35, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-t', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [45, -40, -30], thumb_mcp: [20, 0, 0], thumb_ip: [10, 0, 0], index_mcp: [80, -8, 0], index_pip: [85, 0, 0], index_dip: [20, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-u', hotspot: 'middle_tip', root: [0, 180, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [0, -2, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-v', hotspot: 'index_tip', root: [0, 180, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [0, 6, 0], middle_mcp: [0, -10, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-w', hotspot: 'middle_tip', root: [0, 180, 0], joints: { thumb_cmc: [15, -60, -70], thumb_mcp: [56, 0, 0], thumb_ip: [7, 0, 0], pinky_mcp: [100, 0, 0], pinky_pip: [55, 0, 0], pinky_dip: [11, 0, 0] } },
{ id: 'asl-letter-x', hotspot: 'index_pip_knuckle', root: [0, -110, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [15, -8, 0], index_pip: [95, 0, 0], index_dip: [65, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-letter-y', hotspot: 'pinky_tip', root: [0, 180, 0], joints: { thumb_cmc: [0, 40, 0], index_mcp: [85, -8, 0], index_pip: [85, 0, 0], index_dip: [35, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [0, -18, 0] } },
{ id: 'asl-number-0', hotspot: 'thumb_tip', root: [0, -100, 0], joints: { thumb_cmc: [36, -30, -48], thumb_mcp: [4, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [62, -8, 0], index_pip: [69, 0, 0], index_dip: [36, 0, 0], middle_mcp: [57, -2, 0], middle_pip: [78, 0, 0], middle_dip: [40, 0, 0], ring_mcp: [45, 5, 0], ring_pip: [65, 0, 0], ring_dip: [35, 0, 0], pinky_mcp: [45, 12, 0], pinky_pip: [65, 0, 0], pinky_dip: [35, 0, 0] } },
{ id: 'asl-number-1', hotspot: 'index_tip', root: [0, 0, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [0, -6, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-number-2', hotspot: 'index_tip', root: [0, 0, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [0, 6, 0], middle_mcp: [0, -10, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-number-3', hotspot: 'middle_tip', root: [0, 0, 0], joints: { thumb_cmc: [0, 10, 0], index_mcp: [0, 6, 0], middle_mcp: [0, -10, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-number-4', hotspot: 'middle_tip', root: [0, 0, 0], joints: { thumb_cmc: [70, -30, -70], thumb_mcp: [60, 0, 0], thumb_ip: [40, 0, 0] } },
{ id: 'asl-number-5', hotspot: 'middle_tip', root: [0, 0, 0], joints: { thumb_cmc: [0, 10, 0] } },
{ id: 'asl-number-6', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [15, -60, -70], thumb_mcp: [56, 0, 0], thumb_ip: [7, 0, 0], pinky_mcp: [100, 0, 0], pinky_pip: [55, 0, 0], pinky_dip: [11, 0, 0] } },
{ id: 'asl-number-7', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [41, -40, -70], thumb_mcp: [36, 0, 0], thumb_ip: [20, 0, 0], ring_mcp: [74, 0, 0], ring_pip: [66, 0, 0], ring_dip: [41, 0, 0] } },
{ id: 'asl-number-8', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [45, -30, -60], thumb_mcp: [24, 0, 0], thumb_ip: [20, 0, 0], middle_mcp: [69, 0, 0], middle_pip: [70, 0, 0], middle_dip: [36, 0, 0] } },
{ id: 'asl-number-9', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [35, -23, -44], thumb_mcp: [10, 0, 0], thumb_ip: [16, 0, 0], index_mcp: [61, 0, 0], index_pip: [58, 0, 0], index_dip: [47, 0, 0] } },
{ id: 'asl-number-10', hotspot: 'thumb_tip', root: [0, 180, 90], joints: { thumb_cmc: [0, 40, 0], index_mcp: [85, -8, 0], index_pip: [85, 0, 0], index_dip: [35, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-hs-open-a', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [10, -15, 0], index_mcp: [85, -8, 0], index_pip: [85, 0, 0], index_dip: [35, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-hs-flat-b', hotspot: 'middle_tip', root: [0, 180, 0], joints: { thumb_cmc: [20, -12, 0], index_mcp: [0, -8, 0], middle_mcp: [0, -2, 0], ring_mcp: [0, 5, 0], pinky_mcp: [0, 12, 0] } },
{ id: 'asl-hs-open-b', hotspot: 'middle_tip', root: [0, 180, 0], joints: { thumb_cmc: [0, 10, 0], index_mcp: [0, -8, 0], middle_mcp: [0, -2, 0], ring_mcp: [0, 5, 0], pinky_mcp: [0, 12, 0] } },
{ id: 'asl-hs-bent-b', hotspot: 'middle_tip', root: [0, -110, 0], joints: { thumb_cmc: [20, -12, 0], index_mcp: [90, -8, 0], middle_mcp: [90, -2, 0], ring_mcp: [90, 5, 0], pinky_mcp: [90, 12, 0] } },
{ id: 'asl-hs-flat-o', hotspot: 'index_tip', root: [0, -100, 0], joints: { thumb_cmc: [41, -21, -39], thumb_mcp: [5, 0, 0], thumb_ip: [12, 0, 0], index_mcp: [95, -8, 0], index_pip: [21, 0, 0], index_dip: [6, 0, 0], middle_mcp: [96, -2, 0], middle_pip: [21, 0, 0], middle_dip: [7, 0, 0], ring_mcp: [70, 5, 0], ring_pip: [10, 0, 0], ring_dip: [5, 0, 0], pinky_mcp: [65, 12, 0], pinky_pip: [10, 0, 0], pinky_dip: [5, 0, 0] } },
{ id: 'asl-hs-small-o', hotspot: 'thumb_tip', root: [0, -100, 0], joints: { thumb_cmc: [37, -23, -41], thumb_mcp: [9, 0, 0], thumb_ip: [14, 0, 0], index_mcp: [63, -8, 0], index_pip: [59, 0, 0], index_dip: [42, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-hs-flat-c', hotspot: 'index_tip', root: [0, -110, 0], joints: { thumb_cmc: [40, -30, -50], index_mcp: [50, -8, 0], middle_mcp: [50, -2, 0], ring_mcp: [50, 5, 0], pinky_mcp: [50, 12, 0] } },
{ id: 'asl-hs-bent-5', hotspot: 'middle_tip', root: [0, 180, 0], joints: { thumb_cmc: [30, 10, -20], thumb_mcp: [20, 0, 0], thumb_ip: [30, 0, 0], index_mcp: [20, 0, 0], index_pip: [50, 0, 0], index_dip: [40, 0, 0], middle_mcp: [20, 0, 0], middle_pip: [50, 0, 0], middle_dip: [40, 0, 0], ring_mcp: [20, 0, 0], ring_pip: [50, 0, 0], ring_dip: [40, 0, 0], pinky_mcp: [20, 0, 0], pinky_pip: [50, 0, 0], pinky_dip: [40, 0, 0] } },
{ id: 'asl-hs-bent-v', hotspot: 'index_pip_knuckle', root: [0, 180, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [0, 6, 0], index_pip: [90, 0, 0], index_dip: [60, 0, 0], middle_mcp: [0, -10, 0], middle_pip: [90, 0, 0], middle_dip: [60, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-hs-bent-3', hotspot: 'index_pip_knuckle', root: [0, 180, 0], joints: { thumb_cmc: [0, 10, 0], index_mcp: [0, 6, 0], index_pip: [90, 0, 0], index_dip: [60, 0, 0], middle_mcp: [0, -10, 0], middle_pip: [90, 0, 0], middle_dip: [60, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-hs-ily', hotspot: 'index_tip', root: [0, 180, 0], joints: { thumb_cmc: [0, 40, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [0, -12, 0] } },
{ id: 'asl-hs-open-8', hotspot: 'middle_tip', root: [0, 150, 0], joints: { thumb_cmc: [0, 10, 0], middle_mcp: [60, 0, 0] } },
{ id: 'asl-hs-open-x', hotspot: 'index_pip_knuckle', root: [0, -110, 0], joints: { thumb_cmc: [0, 40, 0], index_mcp: [15, -8, 0], index_pip: [95, 0, 0], index_dip: [65, 0, 0], middle_mcp: [85, -2, 0], middle_pip: [95, 0, 0], middle_dip: [35, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-hs-flat-9', hotspot: 'thumb_tip', root: [0, 180, 0], joints: { thumb_cmc: [32, -40, -70], thumb_mcp: [-25, 0, 0], thumb_ip: [-25, 0, 0], index_mcp: [86, 0, 0], index_pip: [32, 0, 0], index_dip: [12, 0, 0] } },
{ id: 'asl-hs-open-m', hotspot: 'middle_tip', root: [0, -110, 0], joints: { thumb_cmc: [16, -52, -70], thumb_mcp: [27, 0, 0], thumb_ip: [53, 0, 0], index_mcp: [100, -8, 0], index_pip: [45, 0, 0], index_dip: [15, 0, 0], middle_mcp: [100, -2, 0], middle_pip: [45, 0, 0], middle_dip: [15, 0, 0], ring_mcp: [100, 5, 0], ring_pip: [45, 0, 0], ring_dip: [15, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'asl-hs-open-n', hotspot: 'middle_tip', root: [0, -110, 0], joints: { thumb_cmc: [16, -39, -70], thumb_mcp: [26, 0, 0], thumb_ip: [66, 0, 0], index_mcp: [99, -8, 0], index_pip: [31, 0, 0], index_dip: [10, 0, 0], middle_mcp: [99, -2, 0], middle_pip: [31, 0, 0], middle_dip: [10, 0, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'lsq-letter-m', hotspot: 'middle_tip', root: [-60, 180, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [90, -8, 0], middle_mcp: [90, -2, 0], ring_mcp: [90, 5, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
{ id: 'lsq-letter-n', hotspot: 'middle_tip', root: [-60, 180, 0], joints: { thumb_cmc: [60, -40, -50], thumb_mcp: [30, 0, 0], thumb_ip: [20, 0, 0], index_mcp: [90, -8, 0], middle_mcp: [90, -2, 0], ring_mcp: [85, 5, 0], ring_pip: [95, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [80, 12, 0], pinky_pip: [90, 0, 0], pinky_dip: [20, 0, 0] } },
```

</details>

---

## Review notes

Independent fact-check and edit, 2026-10-23. Sources were re-fetched; poses were re-measured with a capsule-vs-SDF
script and re-rendered on `?rig=capsule` (`shots/research-sign-language-review/`).

**Corrected**

| What | Was | Now | Evidence |
|---|---|---|---|
| Spec drift | Every number was measured on the pre-15:01 `spec.js` | Re-measured on md5 `28afdde0…`: thumb reach 44 → 48.3 u, spread limit −40 → −60 (already done), palm 65 → 62 u tall, fist brief sinks 7.7–9.4 u, R overlap 3.4 u | `src/rig/spec.js` changed mid-review |
| Contact metric | Tip-marker distances (D 4.0, F 4.3, O 5.4 …) | Surface gap between the distal capsules, re-measured; the old figures no longer held (D's marker distance is now 12.6 u, while its surface gap is 0.1 u) | checker script |
| Fist preset | Sank up to 4.2 u into the palm on the current spec | index PIP 95 → 85, middle DIP 40 → 35, pinky DIP 25 → 20; ≤ 1.9 u, applied to every fist entry | checker script |
| W / 6 | Partial, thumb at the −40 limit (9.4 u gap now) | Re-solved thumb `[15,-60,-70]/56/7`: **Yes**, 0.1 u. Phase 1 grows from 33 to 35 entries | checker + render |
| K / P thumb | 32 u from the middle finger | `[23,-55,-13]/-9/-24`: 4.9 u. Still Partial | checker + render |
| bent-V | MCP 30 | MCP 0. HKNC: "extending the proximal/base joints" | [HKNC](https://www.helenkeller.org/asl-handshapes-described/) |
| LSQ M/N | "as in LSF"; root yaw 160 | LSF M/N point **sideways**; the drooping form is HKNC open-M/N, and the Commons "LSQ m/n" photos label it "LSQ et ALS". Yaw 180, per the flat-180 rule | [French manual alphabet](https://en.wikipedia.org/wiki/French_manual_alphabet), IRD chart, [LSQ m](https://commons.wikimedia.org/wiki/File:LSQ_m.jpg) |
| LSQ numbers | "numbers 1–10 match" | One hearing interpreter's labels (some read "ALS"); pending Deaf review | Commons file pages |
| U+1F91F | "love-you gesture" given as the Unicode name | Unicode name I LOVE YOU HAND SIGN (10.0); "love-you gesture" is the CLDR short name. Added U+1F918 | [codepoints.net](https://codepoints.net/U+1F91F) |
| Costello | "slightly angled" | The source says only "palm out, near the shoulder"; the yaw offset is a design choice | Lifeprint |
| Double letters | "slide about 2 inches" | Slide about one letter-width, bounce (LL, ~2 cm) or re-form; tendencies, not rules | Lifeprint |
| Fingerspelling use | "mainly for names" | Words with no sign equivalent, emphasis, clarification | Wikipedia |
| K brief | "thumb tip at the middle finger base" | Thumb against the side of the middle finger (HKNC); HKNC's middle finger is at a right angle | HKNC |
| Completeness | 52 entries; flat-9, open-M, open-N missing from the HKNC set | Added as drafts (Partial); the inventory now covers all 44 HKNC handshapes; 55 entries | HKNC |
| Sources | Google-slides classifier PDF; dead OPHQ link; no statute link | Lifeprint CL:V and BYE; OPHQ link flagged as a 404; Accessible Canada Act s. 5.1(2); L2 count; *Le Devoir* attribution | linked inline |
| Disclaimer | An ASL EN string paired with an LSQ FR string | EN and FR per collection; French spacing before ";" | — |

**Checked and correct (no change):** every flex/spread/twist sign, including the thumb opposition rule; every value is
within `JOINT_LIMITS`; yaw 180 = palm to the camera, roll + = counter-clockwise; G/H at roll −90 put the thumb above;
C/O/X at yaw −100…−110 show the pinky edge; J's yaw increasing from 180 is right-hand supination; the IRD chart's "Ƨ"
and the J hook to the viewer's right; the left-hand mirror `[p, −y, −r]` holds for three.js T·R·S with `scale.x = −1`.
Also correct: ISO codes, the IRD chart content and date, LSF's four "radically different" letters, BANZSL,
Bill C-81, the 990 (2021) count, Handspeak's labels and warnings, Lifeprint's number orientation and the 6/9 taps,
SLP-AA's 132, and the WFD/WASLI statement (14 March 2018).

**Still uncertain**

- `spec.js` is still moving. Every contact holds only for md5 `28afdde0…`. Until the validator exists, re-run the
  checks after each rig change.
- The re-solves were checked on the capsule rig only (LSQ M also on the skinned rig). The skinned rig's smooth union
  will shift contacts by a few u.
- The flat-9, open-M and open-N joints are solver output with values at the limits (flat-9 thumb −25/−25, open-M
  MCP 100). Hand-tune them in the editor. Number 7 sits at 3.3 u, just over the 3 u tolerance.
- These need a consultant: HKNC puts the I thumb "closed against the index" where the draft uses `across`; HKNC has
  the 6/7/8 thumb pressing the nail, while the drafts use tip contact; whether the drooping M/N are LSQ-only; what the
  IRD X arrow means; and whether LSQ numbers truly match ASL.
- Not verified: LSQ use in "parts of Ontario and New Brunswick"; SCQS/CQDA's role (search snippets only, because the
  OPHQ PDF returns a 404).
