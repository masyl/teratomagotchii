# Emoji collection: analysis and design

Status: research, 2026-10-23. Scope: every Unicode hand emoji through **Emoji 18.0** (the current release), posed with the
Bye Bye Hands rig. Every pose number here is a **draft and unverified**. They were only rough-checked on the rigid capsule
rig (`shots/research-emojis/drafts-capsule.png`; review re-checks in `shots/research-emojis-review/`). Read alongside
`docs/ARCHITECTURE.md`. Fact-checked and edited on 2026-10-23 (see "Review notes" at the end). `spec.js` changed during the
review (the skinned-rig work moved the thumb and widened the thumb_cmc spread limit to ±60); numbers marked "current
spec" were measured on that version.

## Summary

- **Inventory: 47 emoji.** That is 45 in the six Unicode hand subgroups plus 💪 and 🦾 from `body-parts`. Of the 45 hand
  emoji, 38 need one hand and 7 need two. 🫹 and 🫺 are new in Emoji 18.0, approved September 2026
  ([emoji-test.txt v18.0](https://unicode.org/Public/emoji/latest/emoji-test.txt), [v18.0 chart](https://www.unicode.org/emoji/charts-18.0/emoji-released.html)).
- **31 of the 35 one-hand emoji without props work with today's rig and joint limits; 👌 🤏 🫰 🤞 are gated on thumb
  reach (R10).** Of the 35, 5 only read correctly as a **mirrored left-hand instance** (👈 🫸 🤜 🫹 🫳), because vendors draw them as literal mirror images of their partners.
  💅 (a prop emoji) reads as a left hand too. A left hand is just the right-hand rig with `scale.x = −1` and the facing mirrored.
- **The 8 launch poses already match the vendor consensus** for ✌️ ✊ 🖕 ✋ 👆 🤙 🤘 🤌 in facing and finger states. They
  become aliases with no new pose work, but ✌️ ✊ 🤘 need the thumb laid across the curled fingers, which the first-pass
  thumb preset did not do (§5).
- **The binding constraint is the thumb, not the joint limits.** The rig's thumb is short (as in the brand icon), so
  👌 🤏 🫰 🤞 need the thumb to reach the index. On the current spec the thumb tip also reaches, at best, the ring
  finger's inner edge in front of the palm, never the pinky. So ✌️ and 🤞 cannot show the vendors' "thumb over ring
  and pinky". This should be checked on the skinned rig before those poses are authored.
- **Skin tones.** With no modifier, the hand is the white glove. This is the brand's version of the "generic, non-realistic
  skin tone" that [UTS #51 §2.4](https://www.unicode.org/reports/tr51/) asks for. A modifier replaces the fill with a tone
  token, and the ink outline never changes. Tone 6 needs a lift to keep internal lines at 3:1 on the flat fill. In shaded
  areas it still drops to 2.6:1 unless shading is turned almost off for that tone (§7).
- **Recommendation.** Ship in four steps:
  - Phase 0: the contracts, mirroring and aliases (8 emoji live).
  - Phase 1: 27 one-hand poses (35 of 45 live).
  - Phase 2: two hands, tones and accents.
  - Phase 3: props (✍️ 💅 🤳) and interlocked pairs (🫶 🤝).

  💪 and 🦾 need an arm, so they stay out of scope.

## 1. Coverage at a glance

| Unicode subgroup | Count | One hand, no props | Mirror needed | Two hands | Prop | Out of scope |
|---|---:|---:|---:|---:|---:|---:|
| hand-fingers-open | 11 | 11 | 2 (🫳 🫸) | – | – | – |
| hand-fingers-partial | 9 | 9 | – | – | – | – |
| hand-single-finger | 7 | 7 | 1 (👈) | – | – | – |
| hand-fingers-closed | 8 | 8 | 2 (🤜 🫹) | – | – | – |
| hands | 7 | – | – | 7 | – | – |
| hand-prop | 3 | – | 1 (💅) | – | 3 | – |
| body-parts (💪 🦾 only) | 2 | – | – | – | – | 2 |
| **Total** | **47** | **35** | **6** | **7** | **3** | **2** |

Skin tones: all of these except 🦾 are `Emoji_Modifier_Base`
([emoji-data.txt 18.0](https://www.unicode.org/Public/18.0.0/ucd/emoji/emoji-data.txt)). That gives 46 × 5 = 230
single-tone sequences, plus 20 mixed-tone handshakes (🫱🏻‍🫲🏿 and so on).

Related emoji, not in this collection:

- People with gestures, which need a body: 🙋 🙅 🙆 💁 🤷 🤦 🧏 🙇.
- People holding hands, which need bodies too: 🧑‍🤝‍🧑 👫 👭 👬.
- Faces with hands (subgroup `face-hand`): 🫡 🤗 🤭 🫢 🫣 🤔 🤫.
- The text-style pointing hands ☚ ☛ ☜ ☞ ☟ (U+261A–261C, U+261E–261F; U+261D in between is ☝️, which is an emoji). These
  are not RGI emoji.
- Non-emoji hand pictographs (Wingdings set, U+1F58E–1F5A3): 🖎 left writing hand, 🖏 turned OK hand, 🖑 🖒 🖓 🖔 reversed
  splayed hand, thumbs up, thumbs down and victory, and thirteen pointing indexes (U+1F597–1F5A3). They are not RGI emoji,
  but they are useful mirror references ([UnicodeData.txt](https://www.unicode.org/Public/UCD/latest/ucd/UnicodeData.txt)).
- 🧤 gloves (U+1F9E4, clothing) and 🥊 boxing glove (U+1F94A, E3.0). They are brand-native but take no pose work, so they
  are easter-egg candidates.
- 🪬 hamsa (U+1FAAC, E14.0, `other-object`). It is an open-hand amulet, so it belongs to the cultural collection, not here.
- 🫆 fingerprint (E16.0). It could become a pad decal some day.

## 2. How to read the tables

**Vendor sample.** Apple, Google (Noto, Emoji 18), Microsoft Fluent 3D, Samsung and Twemoji, compared side by side from
Emojipedia's current image sets on 2026-10-23. Only Google has a design for 🫹 and 🫺 so far: Emojipedia's image set
`google/481` uses the same Noto-style art as the sample in Unicode's v18.0 chart. The Emojipedia page lists no shipping
platform and expects them during 2027 ([emojipedia.org/leftwards-thumb-sign](https://emojipedia.org/leftwards-thumb-sign);
on the Noto-style samples, see [Emojipedia's draft list](https://blog.emojipedia.org/draft-emoji-list-for-2026-2027/)).

**What "matches" means.** On a white glove, the palm and the back of the hand look the same. A viewer can only tell them
apart from three cues: which side the thumb is on, the order of the fingers, and the overlap lines that curled fingers
draw across the palm (seen from the palm) versus the knuckle bumps they make on the outline (seen from the back). So the
canonical facing we adopt copies the **vendor silhouette and thumb side**, not their shading. Twemoji (flat fill plus
crease lines) is the closest vendor to our visual language.

**Handedness.** For ✋ 🖐 👋 ✌️ ☝️ ✊, vendors draw a **right hand seen from the palm**, with the thumb on the right of the
screen. For 👆 👇 🖕 🤚 🫱, they draw a right hand seen from the back. Our rig already uses both views: yaw 180 for the
palm, bind for the back.

**Finger notation, read thumb · index · middle · ring · pinky:**

| Code | Meaning |
|---|---|
| E | extended (default fan from bind) |
| E= | extended and pressed together |
| E+ / E− | fanned more toward the thumb / toward the pinky |
| C | tight curl |
| c | soft or half curl |
| B | bent mostly at the MCP |
| X | crossed |
| A | thumb out (abducted) |
| L | thumb alongside the index |
| F | thumb folded across the curled fingers |
| O | thumb opposed, touching a fingertip |

**Feasibility codes:**

| Code | Meaning |
|---|---|
| ✅ | works today with one right hand |
| ✅ mirror | needs a left-hand instance (§6.1) |
| ⚠️ | depends on thumb reach or crossing depth (§9, R10) |
| 2H | needs the second hand |
| prop | needs a prop |
| out | needs a body part other than the hand |

`*` marks a marker that does not exist yet (§9, R5).

**Phases:** 0 = alias of a launch pose, 1a and 1b = one-hand poses, 2 and 3 = see §11.

## 3. Inventory

### 3.1 hand-fingers-open

| # | Emoji | Code point | CLDR name | Since | Hands | Motion | Vendors (consensus; exceptions) | Our facing | Fingers T·I·M·R·P | Hotspot | Feasible | Ph |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 👋 | 1F44B | waving hand | E0.6 | 1 | wave | Palm, thumb on the right, fingers fanned, rolled ~25° counter-clockwise (fingers up-left). Motion marks on both sides in all five. | Palm, roll +25, plus the wave-arcs accent | A·E·E·E·E | palm_center | ✅ | 1a |
| 2 | 🤚 | 1F91A | raised back of hand | E3.0 | 1 | – | Back, fingers together, thumb on the left | Back (bind) | L·E=·E=·E=·E= | middle_tip | ✅ | 1a |
| 3 | 🖐️ | 1F590 FE0F | hand with fingers splayed | E0.7 | 1 | – | Palm, thumb on the right, wide fan | Palm | A·E+·E·E−·E− | middle_tip | ✅ | 1a |
| 4 | ✋ | 270B | raised hand | E0.6 | 1 | – | Palm, fingers together, thumb on the right, slightly out | Palm (= `stop`) | L·E=·E=·E=·E= | middle_tip | ✅ | 0 |
| 5 | 🖖 | 1F596 | vulcan salute | E1.0 | 1 | – | Palm, index+middle and ring+pinky paired with a V gap between them, thumb out on the right | Palm | A·E·E·E·E (paired) | middle_tip | ✅ | 1a |
| 6 | 🫱 | 1FAF1 | rightwards hand | E14.0 | 1 | – | Fingers pointing right, thumb up, back (Twemoji draws no crease) | Back, roll −90 | L·E=·E=·E=·E= | middle_tip | ✅ | 1a |
| 7 | 🫲 | 1FAF2 | leftwards hand | E14.0 | 1 | – | Fingers pointing left, thumb up, palm (Twemoji draws a crease) | Palm, roll +90; still a right hand | L·E=·E=·E=·E= | middle_tip | ✅ | 1a |
| 8 | 🫳 | 1FAF3 | palm down hand | E14.0 | 1 | drop, dismiss | Profile, fingers right and drooping, thumb hanging on the near side. Google: seen from above, thumb hanging down-left. Fluent: a curled "C" seen from the front. | Left-hand instance, profile | c (hanging)·c·c·c·c | palm_center | ✅ mirror | 1a |
| 9 | 🫴 | 1FAF4 | palm up hand | E14.0 | 1 | offer, beckon | Profile, palm up, fingers right, thumb raised on the near side. Fluent: a "C" from the front. | Right hand, profile | A·c·c·c·c (soft) | palm_center | ✅ | 1a |
| 10 | 🫷 | 1FAF7 | leftwards pushing hand | E15.0 | 1 | push | Profile, palm facing left, thumb near, forearm bent out to the right. Fluent: palm from the front plus a sleeve. | Profile, no forearm | L·E=·E=·E=·E= | palm_center | ✅ | 1a |
| 11 | 🫸 | 1FAF8 | rightwards pushing hand | E15.0 | 1 | push | Mirror image of 🫷 | Mirror of 🫷 | same as 🫷 | palm_center | ✅ mirror | 1a |

### 3.2 hand-fingers-partial

| # | Emoji | Code point | CLDR name | Since | Hands | Motion | Vendors | Our facing | Fingers T·I·M·R·P | Hotspot | Feasible | Ph |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 12 | 👌 | 1F44C | OK hand | E0.6 | 1 | – | Thumb and index make a ring on the left of the screen; middle, ring and pinky fan up-right. A 3/4 view from the thumb side. | 3/4 from the thumb side, yaw 65 | O·(ring)·E·E·E | ok_ring\* | ⚠️ | 1b |
| 13 | 🤌 | 1F90C | pinched fingers | E13.0 | 1 | shake | Profile, all five fingertips together, pointing up | `pinched` | O·B·B·B·B | thumb_tip | ✅ | 0 |
| 14 | 🤏 | 1F90F | pinching hand | E12.0 | 1 | – | Apple, Samsung: profile, index and thumb pointing left with a gap. Google: a fist face with the pinch on top, pointing left. Twemoji, Fluent: a palm-side fist with the pinch pointing **right**. | Profile, pointing left | O·c·C·C·C | pinch_point\* | ⚠️ | 1b |
| 15 | ✌️ | 270C FE0F | victory hand | E0.6 | 1 | – | Palm, a V, thumb over ring and pinky from the right | `peace` | F·E+·E−·C·C | index_tip | ✅ (thumb reaches the ring only, R10) | 0 |
| 16 | 🤞 | 1F91E | crossed fingers | E3.0 | 1 | – | Palm, middle crossed over the back of the index (the index is in front from the palm side), thumb over ring and pinky, small clockwise tilt | Palm | F·X·X·C·C | middle_tip | ⚠️ | 1b |
| 17 | 🫰 | 1FAF0 | hand with index finger and thumb crossed | E14.0 | 1 | snap, rub | Back of the hand turned 3/4 toward the thumb, rolled clockwise so the fingers point up-right. The thumb tip pokes past the index near its tip; middle, ring and pinky curl as stepped backs (Google adds knuckle marks). The Korean "finger heart", or money. | Back 3/4 (yaw 30), roll −30 | X·c·c·c·c | thumb_tip | ⚠️ | 1b |
| 18 | 🤟 | 1F91F | love-you gesture | E5.0 | 1 | – | Palm, index and pinky up, thumb out on the right | Palm | A·E·C·C·E | index_tip | ✅ | 1a |
| 19 | 🤘 | 1F918 | sign of the horns | E1.0 | 1 | – | Palm, index and pinky up, thumb holding middle and ring | `horns` | F·E·C·C·E | index_tip | ✅ | 0 |
| 20 | 🤙 | 1F919 | call me hand | E3.0 | 1 | shake | Horizontal, wrist on the left, thumb up, pinky down-right, knuckles visible | `call-me` | A·C·C·C·E | thumb_tip | ✅ | 0 |

### 3.3 hand-single-finger

| # | Emoji | Code point | CLDR name | Since | Hands | Motion | Vendors | Our facing | Fingers T·I·M·R·P | Hotspot | Feasible | Ph |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 21 | 👈 | 1F448 | backhand index pointing left | E0.6 | 1 | – | Back, index pointing left, thumb on top, which makes it a **left** hand | Mirror of 👉 | A·E·C·C·C | index_tip | ✅ mirror | 1a |
| 22 | 👉 | 1F449 | backhand index pointing right | E0.6 | 1 | – | Back, index pointing right, thumb on top | Back, roll −90 | A·E·C·C·C | index_tip | ✅ | 1a |
| 23 | 👆 | 1F446 | backhand index pointing up | E0.6 | 1 | – | Back, index up, thumb on the left, knuckle bumps on the right | `pointer` (the brand's canonical hand) | A·E·C·C·C | index_tip | ✅ | 0 |
| 24 | 🖕 | 1F595 | middle finger | E1.0 | 1 | – | Back | `fuck-you` | F·C·E·C·C | middle_tip | ✅ | 0 |
| 25 | 👇 | 1F447 | backhand index pointing down | E0.6 | 1 | – | Back, index down, thumb on the right | Back, roll 180 | A·E·C·C·C | index_tip | ✅ | 1a |
| 26 | ☝️ | 261D FE0F | index pointing up | E0.6 | 1 | – | Palm, thumb across the curled fingers from the right | Palm | F·E·C·C·C | index_tip | ✅ | 1a |
| 27 | 🫵 | 1FAF5 | index pointing at the viewer | E14.0 | 1 | jab | 3/4 front view; the index is foreshortened and the tip drawn oversized (perspective) | 3/4 front; reads weaker with our orthographic camera | F·E·C·C·C | index_tip | ✅ (weak read) | 1a |

### 3.4 hand-fingers-closed

| # | Emoji | Code point | CLDR name | Since | Hands | Motion | Vendors | Our facing | Fingers T·I·M·R·P | Hotspot | Feasible | Ph |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 28 | 👍 | 1F44D | thumbs up | E0.6 | 1 | – | Thumb up, wrist on the left, curled fingers stacked as bars on the right (a 3/4 mix of the back and the fist face). Same as the brand's "Thumb" pose. | 3/4 | A·C·C·C·C | thumb_tip | ✅ | 1a |
| 29 | 👎 | 1F44E | thumbs down | E0.6 | 1 | – | 👍 flipped vertically (palm side and fist face) | 3/4 | A·C·C·C·C | thumb_tip | ✅ | 1a |
| 30 | 🫹 | 1FAF9 | leftwards thumb sign | **E18.0** | 1 | hitchhike, "that one" | Google only: upright fist, curled fingers toward the viewer, thumb pointing left (a left hand) | Mirror of 🫺 | A·C·C·C·C | thumb_tip | ✅ mirror | 1a |
| 31 | 🫺 | 1FAFA | rightwards thumb sign | **E18.0** | 1 | hitchhike, "that one" | Google only: the same with the thumb pointing right | Palm | A·C·C·C·C | thumb_tip | ✅ | 1a |
| 32 | ✊ | 270A | raised fist | E0.6 | 1 | – | Palm, thumb across from the right | `fist` | F·C·C·C·C | index_knuckle | ✅ | 0 |
| 33 | 👊 | 1F44A | oncoming fist | E0.6 | 1 | punch | Punching face toward the viewer: four finger bars, thumb low on the right | Fist face toward the camera | F·C·C·C·C | middle_knuckle | ✅ | 1a |
| 34 | 🤛 | 1F91B | left-facing fist | E3.0 | 1 | fist bump | Profile pointing left, palm down, thumb near and low | 3/4 profile | F·C·C·C·C | index_knuckle | ✅ | 1a |
| 35 | 🤜 | 1F91C | right-facing fist | E3.0 | 1 | fist bump | Mirror image of 🤛 | Mirror of 🤛 | F·C·C·C·C | index_knuckle | ✅ mirror | 1a |

### 3.5 hands (two hands)

| # | Emoji | Code point | CLDR name | Since | Motion | Vendors | Composition (§6.3) | Feasible | Ph |
|---|---|---|---|---|---|---|---|---|---|
| 36 | 👏 | 1F44F | clapping hands | E0.6 | clap | Two hands overlapped on a diagonal; the front hand shows its back and thumb side; burst marks | Right hand in front, left behind, plus a burst accent | 2H | 2 |
| 37 | 🙌 | 1F64C | raising hands | E0.6 | celebrate | Two palms, thumbs on the inner sides, rays above | Pair with no contact, plus rays | 2H | 2 |
| 38 | 🫶 | 1FAF6 | heart hands | E14.0 | – | Curled fingers make the two lobes, the thumbs meet at the point | Pair with two contact points | 2H | 3 |
| 39 | 👐 | 1F450 | open hands | E0.6 | – | Two splayed palms tilted outward, wrists close, thumbs inner | Pair with no contact | 2H | 2 |
| 40 | 🤲 | 1F932 | palms up together | E5.0 | – | Two palms, fingers up, pinky edges touching, thumbs on the outer sides (the owner's view) | Pair touching at the pinky edges | 2H | 2 |
| 41 | 🤝 | 1F91D | handshake | E3.0 | shake | We see the back of the front hand with the other hand's fingertips wrapped over it | **Two right hands** (🫱 + 🫲), not a mirrored pair | 2H | 3 |
| 42 | 🙏 | 1F64F | folded hands | E0.6 | – | Two palms pressed together, fingers up, sleeves at the bottom corners | Pair touching palm to palm, no sleeves | 2H | 2 |

### 3.6 hand-prop and body-parts

| # | Emoji | Code point | CLDR name | Since | Motion | Vendors | Our design | Fingers T·I·M·R·P | Hotspot | Feasible | Ph |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 43 | ✍️ | 270D FE0F | writing hand | E0.7 | write | Right hand, three-finger grip, pen pointing down-left, wrist on the right | Thumb-side view plus a pen prop | O·c·c·C·C | pen.tip\* | prop | 3 |
| 44 | 💅 | 1F485 | nail polish | E0.6 | – | Apple, Google: back of the fingers, pointing up-right, painted nails, brush on the right. Twemoji: four upright fingertips, close up. No vendor shows the thumb, so handedness is a reading, not a fact: the brush comes from the right, so the painted hand reads as the **left** one. | Left-hand instance, nail decals and a brush | L·B·B·B·B (20°) | index_tip | prop + mirror | 3 |
| 45 | 🤳 | 1F933 | selfie | E3.0 | – | Forearm and hand holding a phone up | Hand and phone; the arm is dropped | F·c·c·c·c | phone.center\* | prop (no arm) | 3 |
| 46 | 💪 | 1F4AA | flexed biceps | E0.6 | flex | Upper arm, forearm and fist | – | – | – | out | – |
| 47 | 🦾 | 1F9BE | mechanical arm | E12.0 | – | The same, in metal; takes no skin tone | – | – | – | out | – |

**Normalisation.** Four emoji also appear without the variation selector FE0F: 🖐 ☝ ✌ ✍. A lookup must strip FE0F and
FE0E, strip the skin-tone modifier, and then map the result to a pose (§10).

## 4. Launch poses mapped to emoji

| Launch id | Emoji | Code point | Facing in the brief | Vendor consensus | Verdict |
|---|---|---|---|---|---|
| `peace` | ✌️ | 270C FE0F | palm | palm, thumb over ring and pinky | match → `emoji/victory-hand` alias; the thumb reaches the ring only (`thumbAcross`, R10) |
| `fist` | ✊ | 270A | palm, slight 3/4 | palm, thumb across | match → `emoji/raised-fist`; use the re-tuned `thumbFist` |
| `fuck-you` | 🖕 | 1F595 | back | back | match → `emoji/middle-finger` |
| `stop` | ✋ | 270B | palm | palm | match → `emoji/raised-hand` |
| `pointer` | 👆 | 1F446 | back | back, thumb on the left | match → `emoji/backhand-index-pointing-up` |
| `call-me` | 🤙 | 1F919 | back, rolled | horizontal, thumb up, pinky down-right | match → `emoji/call-me-hand`; roll about −90 so the pinky points down |
| `horns` | 🤘 | 1F918 | palm | palm | match → `emoji/sign-of-the-horns` |
| `pinched` | 🤌 | 1F90C | 3/4 side | profile, tips up | match → `emoji/pinched-fingers` |
| `rest` (not listed) | 🖐 glyph | 1F590 | back | vendors draw 🖐 **from the palm** | Glyph mismatch. The back view with the fingers fanned is closer to 🤚. Change the glyph or leave it, since rest is not listed. |

Brand verbs from the pose library compared with emoji:

| Brand verb | Emoji | Note |
|---|---|---|
| Point | 👆 | Same pose. |
| Tap | 👆 plus rings | No emoji for it. |
| Open | ✋ / 🖐 | The brand SVG puts the thumb on the left of the screen. For a right hand seen from the palm, vendors put it on the right (open question 1). |
| Wave | 👋 | The same thumb-side question. |
| Thumb | 👍 | Exact match. |
| Grab | ✊ seen from the back | No exact emoji. |
| Walk | – | No emoji. |
| Crawl | – | No emoji. |

## 5. Draft poses for every one-hand emoji

**Draft, unverified.** All of these load and render on the capsule rig; see `shots/research-emojis/drafts-capsule.png`,
which shows the 38 drafts with the mirrored ones rendered through §6.1.

The angles are a first pass for the pose editor. All of them stay within the current `JOINT_LIMITS`. `thumbAcross`
needs thumb_cmc spread −50, which only fits the widened ±60 limit; the earlier −40 limit would clamp it.

Sign conventions were re-derived from `skeleton.js` in review, and they hold. Flex + is palmar and spread + is radial (for
the thumb, away from the index). Yaw 180 shows the palm with the thumb on screen-right, and roll + turns
counter-clockwise. Every root, mirrored ones included, was checked numerically for finger direction, palm normal and
thumb side against the "Our facing" column.

Root triples come from a facing solver. Equivalent Euler triples exist, so the editor may export different numbers for
the same orientation (for example [−95, 180, 0] and [85, 0, 180]).

```js
// src/poses/_presets.js (proposed; shared with the other collections)
export const CLOSE = { index: -8, middle: -2, ring: 5, pinky: 12 };   // spread that makes the fingers parallel
const F = ['index', 'middle', 'ring', 'pinky'];
export const E  = (f, s = 0) => ({ [`${f}_mcp`]: [0, s, 0] });                          // extended (+ extra fan)
export const EC = (f) => ({ [`${f}_mcp`]: [0, CLOSE[f], 0] });                          // extended, pressed together
export const C  = (f) => ({ [`${f}_mcp`]: [90, CLOSE[f], 0], [`${f}_pip`]: [100, 0, 0], [`${f}_dip`]: [60, 0, 0] }); // tight curl
export const seg = (f, mcp, pip, dip) => ({ [`${f}_mcp`]: mcp, [`${f}_pip`]: [pip, 0, 0], [`${f}_dip`]: [dip, 0, 0] });
export const J = (...parts) => Object.assign({}, ...parts);
export const allEC = J(...F.map(EC)), allC = J(...F.map(C));
// Thumb presets re-tuned in review on the current spec. The first pass ([40,-10,-45], 35, 30) left the thumb tip over
// the index line, 6–9 u off the curled index and middle, so it never crossed the fist.
export const thumbFist   = { thumb_cmc: [33, -35, -51], thumb_mcp: [16, 0, 0], thumb_ip: [60, 0, 0] }; // on index+middle middle phalanges (≈ −0.5 u)
export const thumbAcross = { thumb_cmc: [28, -50, -58], thumb_mcp: [28, 0, 0], thumb_ip: [17, 0, 0] }; // furthest natural reach: tip over the ring's inner edge; the pinky is out of reach
export const thumbOut = (a) => ({ thumb_cmc: [0, a, 0] });                                // a > 0 out, a < 0 alongside
```

```js
// Draft, unverified. root = [pitch, yaw, roll]; side 'left' renders the mirror image (§6.1).
const DRAFTS = {
  'waving-hand':               { root: [0, 180, 25],  joints: J(E('index', 2), E('ring', -2), E('pinky', -4), thumbOut(15)) },
  'raised-back-of-hand':       { root: [0, 0, 0],     joints: J(allEC, thumbOut(-8)) },
  'hand-with-fingers-splayed': { root: [0, 180, 0],   joints: J(E('index', 4), E('ring', -3), E('pinky', -6), thumbOut(10)) },
  'raised-hand':               { alias: 'stop' },     // brief-equivalent draft: root [0,180,0], J(allEC, { thumb_cmc: [5,-15,0] })
  'vulcan-salute':             { root: [0, 180, 0],   joints: J(E('index', 2), E('middle', 8), E('ring', -7), thumbOut(25)) },
  'rightwards-hand':           { root: [0, 0, -90],   joints: J(allEC, { thumb_cmc: [10, 5, 0] }) },
  'leftwards-hand':            { root: [0, 180, 90],  joints: J(allEC, { thumb_cmc: [10, 5, 0] }) },
  'palm-down-hand':            { side: 'left', root: [0, 65, 104],   // right-hand alternative: [0,-65,-104] (thumb hidden)
                                 joints: J(seg('index', [20, -6, 0], 15, 0), seg('middle', [22, -1, 0], 15, 0),
                                           seg('ring', [25, 3, 0], 18, 0), seg('pinky', [28, 8, 0], 20, 0),
                                           { thumb_cmc: [45, -10, 0], thumb_mcp: [10, 0, 0] }) },
  'palm-up-hand':              { root: [0, 71, -84],  joints: J(seg('index', [10, -4, 0], 10, 0), seg('middle', [12, -1, 0], 10, 0),
                                                                seg('ring', [15, 3, 0], 12, 0), seg('pinky', [18, 7, 0], 12, 0),
                                                                { thumb_cmc: [20, 25, 0] }) },
  'leftwards-pushing-hand':    { root: [0, 76, 0],    joints: J(allEC, thumbOut(-8)) },
  'rightwards-pushing-hand':   { mirrorOf: 'leftwards-pushing-hand' },  // right-hand alternative: [0,-104,0], thumb hidden
  'ok-hand':                   { root: [0, 65, -10],  joints: J(seg('index', [70, -4, 0], 90, 20), E('ring', -4), E('pinky', -8),
                                                                { thumb_cmc: [38, -27, -20], thumb_mcp: [15, 0, 0], thumb_ip: [15, 0, 0] }) },
  'pinched-fingers':           { alias: 'pinched' },  // draft: root [75,60,0], MCP 72/75/78/80 with spread -12/-2/8/18,
                                                      // PIP 30, DIP 10, thumb_cmc [40,-30,-20], thumb_mcp [5,0,0]
  'pinching-hand':             { root: [0, 75, 80],   joints: J(C('middle'), C('ring'), C('pinky'), seg('index', [55, -6, 0], 45, 10),
                                                                { thumb_cmc: [40, -25, -15], thumb_mcp: [5, 0, 0] }) },
  'victory-hand':              { alias: 'peace' },    // draft: root [0,180,-5], J(E('index',8), E('middle',-10), C('ring'), C('pinky'), thumbAcross)
  'crossed-fingers':           { root: [0, 180, -8],  joints: J(C('ring'), C('pinky'), thumbAcross,
                                                                { index_mcp: [12, -22, 0], index_pip: [5, 0, 0], middle_mcp: [-5, 15, 0] }) },
  'hand-with-index-finger-and-thumb-crossed':         // review: back 3/4 like the vendors (was [0,75,-20], a thumb-side view)
                               { root: [0, 30, -30],  joints: J(seg('middle', [50, -2, 0], 95, 40), seg('ring', [55, 5, 0], 95, 40),
                                                                seg('pinky', [60, 12, 0], 95, 40), seg('index', [55, -6, 0], 50, 15),
                                                                { thumb_cmc: [30, -32, -10] }) },   // thumb tip 2.3 u off the index tip; no real cross yet
  'love-you-gesture':          { root: [0, 180, 0],   joints: J(C('middle'), C('ring'), E('pinky', -4), thumbOut(35)) },
  'sign-of-the-horns':         { alias: 'horns' },    // draft: root [0,180,0], J(C('middle'), C('ring'), thumbFist)
  'call-me-hand':              { alias: 'call-me' },  // draft: root [0,0,-90], J(C('index'), C('middle'), C('ring'), E('pinky',-12), thumbOut(40))
                                                      // (roll -70 leaves the pinky level; -90 points it ~24° down-right like the vendors)
  'backhand-index-pointing-left':  { mirrorOf: 'backhand-index-pointing-right' }, // right-hand alt: [0,180,90] (palm side)
  'backhand-index-pointing-right': { root: [0, 0, -90], joints: J(E('index', -8), C('middle'), C('ring'), C('pinky'), thumbOut(15)) },
  'backhand-index-pointing-up':    { alias: 'pointer' }, // draft: root [0,0,0], same joints as -right
  'middle-finger':                 { alias: 'fuck-you' },// draft: root [0,0,0], J(C('index'), E('middle',-2), C('ring'), C('pinky'), thumbFist)
  'backhand-index-pointing-down':  { root: [0, 0, 180], joints: J(E('index', -8), C('middle'), C('ring'), C('pinky'), thumbOut(15)) },
  'index-pointing-up':             { root: [0, 180, 0], joints: J(E('index', -8), C('middle'), C('ring'), C('pinky'), thumbFist) },
  'index-pointing-at-the-viewer':  { root: [-70, 165, -10], joints: J(E('index', -8), C('middle'), C('ring'), C('pinky'), thumbFist) },
  'thumbs-up':                 { root: [45, 0, -90],  joints: J(allC, thumbOut(30)) },
  'thumbs-down':               { root: [135, 0, 90],  joints: J(allC, thumbOut(30)) },
  'leftwards-thumb-sign':      { mirrorOf: 'rightwards-thumb-sign' },   // right-hand alt: root [0,0,0] (knuckles instead of finger bars)
  'rightwards-thumb-sign':     { root: [0, 180, 0],   joints: J(allC, { thumb_cmc: [10, 45, 0] }) },
  'raised-fist':               { alias: 'fist' },     // draft: root [0,165,0], J(allC, thumbFist)
  'oncoming-fist':             { root: [-95, 180, 0], joints: J(allC, thumbFist) },
  'left-facing-fist':          { root: [47, 67, 135], joints: J(allC, thumbFist) },
  'right-facing-fist':         { mirrorOf: 'left-facing-fist' },
  'writing-hand':              { root: [124, 76, -111], props: ['pen'],   // weakest draft: redo in the editor with the pen attached
                                 joints: J(seg('index', [50, -6, 0], 35, 10), seg('middle', [65, -2, 0], 60, 25), C('ring'), C('pinky'),
                                           { thumb_cmc: [40, -25, -20], thumb_mcp: [10, 0, 0], thumb_ip: [10, 0, 0] }) },
  'nail-polish':               { side: 'left', root: [0, 0, 40], props: ['nails', 'brush'],
                                 joints: J({ index_mcp: [20, -8, 0], middle_mcp: [20, -2, 0], ring_mcp: [20, 5, 0], pinky_mcp: [20, 12, 0] },
                                           { thumb_cmc: [35, -15, 0], thumb_mcp: [20, 0, 0] }) },
  'selfie':                    { root: [0, 15, 0], props: ['phone'],
                                 joints: J(seg('index', [35, -8, 0], 70, 30), seg('middle', [40, -2, 0], 70, 30),
                                           seg('ring', [45, 5, 0], 70, 30), seg('pinky', [50, 12, 0], 70, 30),
                                           { thumb_cmc: [40, 0, -20], thumb_mcp: [10, 0, 0] }) },
};
```

What the capsule check showed:

**Reads well:** 👋 🤚 🖐 🖖 🫱 🫲 🫴 🫷, the mirrored 🫸, 🤟 🤘 🤙 👉 👆 👇 ☝️ 👍 👎 🫺, the mirrored 🫹, 👊 🤛, and the mirrored 🤜.

**Reads roughly:** 🫳 👌 🤏 🤌 ✌️ 🤞 🫵 💅 🤳.

**Weak; redo in the editor:** 🫰 and ✍️. 🫰 was re-faced in review to the vendors' back 3/4 view, which is closer but
still weak (`shots/research-emojis-review/heart-c.png`). On the current spec the thumb cannot reach the index's middle
phalanx in this view: the closest gap is about 5 u.

Observations on the rig (measured in review on the current spec, as surface gaps between capsule segments):

- 👌: the index tip touches the thumb at its **IP joint** (−0.7 u), not its pad, so the ring is small and set low.
- 🤏: the thumb-to-index gap is 9.4 u. That is right at the 9 u blob threshold (§6.2), so aim for about 12 u.
- ✌️ 🤞 ☝️ 🤘 ✊: with the first-pass `thumbFist`, the thumb tip sat over the index line (x ≈ −16 u in the hand frame),
  21 u from the curled ring. The re-tuned presets cross the fist (`thumbFist`) or reach the ring's inner edge
  (`thumbAcross`, x ≈ +0.5 u). The furthest reach in front of the palm, at the very limits, is x ≈ +12 u (ring centre
  line ≈ +8, pinky ≈ +22). Renders: `fistNew.png`, `victoryNew.png`, `crossedNew.png` in `shots/research-emojis-review/`.
- `C` (MCP 90, PIP 100, DIP 60, from the `fist` brief) sinks the distal phalanges about 8–9 u into the palm box. MCP 90,
  PIP 90, DIP 20 rests on it instead. Recheck on the skinned rig, whose palm is shaped differently from the box.
- With an orthographic camera, 🫵 and 👊 cannot rely on perspective the way vendor art does, so they use 3/4 tilts.

## 6. Two-hand design

### 6.1 Mirrored instance (also used by the six one-hand mirror emoji)

- **Model.** A left hand is the right-hand rig mirrored. Set `rig.object.scale.x = -1`, and set the facing to
  **[pitch, −yaw, −roll]** of the authored root. The result is the exact mirror image of the authored right-hand pose. The
  joint angles do not change.
  - Why the facing changes: the object matrix is Q·S. To get M·R we need Q = M·R·M, and mirroring across X keeps
    pitch but negates yaw and roll.
  - This was checked on the capsule rig for 👈 🫸 🤜 🫹 🫳 💅.
- **Semantics.** `side: 'left'` means "render the mirror image of this data". `mirrorOf: X` copies X's root and joints and
  sets `side: 'left'`. So 👈, 🫸, 🤜 and 🫹 each cost one line.
- **Safe under mirroring, but check on the skinned rig.** CPU skinning works in the hand frame, so it is unaffected.
  Three.js flips front faces when the world matrix determinant is below zero. Normals go through `normalMatrix`, so
  G-buffer normals come out right. Markers go through the object matrix. Check the outline and creases on `HandRig`.

### 6.2 Layout rules

| Rule | Value |
|---|---|
| Who is which hand | For people facing the viewer (🙌 👐 🙏 🫶 👏), the person's **right** hand is on the **left** of the screen. 🤲 is drawn from the owner's view, so its right hand is on the right of the screen. 🤝 uses two right hands. |
| Gap or contact | Two hands either overlap by 1–2 u or are at least 9 u apart (1.5 × the 6 u stroke). A gap between 0 and 9 u fills with ink and makes a blob. |
| Contact line | Where the hands touch, the mesh surfaces interpenetrate slightly. The visible line is their intersection: one shared stroke, like touching fingers. |
| Depth order | Each hand gets an authored `offset[2]` (z, in u). The orthographic camera resolves overlap. |
| Centring | The PoseController centres the union of both world boxes. |
| Hotspot | `{ hand: 0 or 1, marker }`, or a derived marker between the two hands, for example the centre of 🫶. In cursor mode, that point is pinned. |
| Transitions | Both hands slerp together. Going from one hand to two, the second hand eases in from outside the frame on its own side; it does not pop in. |

### 6.3 Composition drafts (unverified; set offsets with the contact-snap helper, R11)

| Emoji | Hand 0 | Hand 1 | Contact / gap | Hotspot | Accent |
|---|---|---|---|---|---|
| 🙏 | right, [0,−70,0] (palm facing right, pinky toward the camera, 3/4), all fingers pressed together | mirror | palm to palm, 1 u overlap | H0 middle_tip | – |
| 🤲 | right on the right of the screen, [0,180,0], pressed together, MCP 10 (cupped) | mirror on the left | pinky edges, 1 u overlap | H0 palm_center | – |
| 🙌 | right on the left of the screen, [0,180,8], pressed together with a light fan | mirror on the right | gap ≥ 12 u | H0 middle_tip | rays (3–4 strokes) |
| 👐 | right on the left of the screen, [0,180,30], splayed (as 🖐) | mirror on the right | wrists 9 u or more apart | H0 palm_center | – |
| 👏 | right in front (z +12), [0,36,30] (back toward the camera, fingers up-left) | mirror behind (z −12), palm against H0's palm | overlap | H0 palm_center | burst (3 + 3 strokes) |
| 🫶 | right on the left of the screen, seen in profile, fingers pressed together and half-curled into a lobe, thumb opposed and pointing down | mirror | index_tip ↔ index_tip and thumb_tip ↔ thumb_tip | derived heart centre | – |
| 🤝 | right hand A = 🫱 pose, in front (z +10), fingers wrapping (MCP 20, PIP 60, DIP 30) | right hand B = 🫲 pose, behind (z −10), **not mirrored**, fingertips over A's back | palm to palm | A back_center | – |

## 7. Skin tones

**Rule.** No modifier means the white glove, because the brand's "generic, non-realistic" tone is the glove itself; we do
not use emoji yellow. With a modifier:

- the fill becomes a tone token;
- the ink outline and stroke width do not change;
- costume items (cuff, polish, props) still sit on top.

Precedence: `fill = costume.fill ?? (modifier ? TONE[modifier] : GLOVE)`.

Each surface also sets `respectSkinTone`:

| Surface | `respectSkinTone` | Effect |
|---|---|---|
| Emoji typed by a person (reactions, chat) | true | The hand takes the person's tone. |
| Agent avatars | false | Agents keep their costume fill. |

| Modifier | Code point | CLDR | Fitzpatrick | Fill (proposal) | Shade target | Ink vs fill | Ink vs shade at `shadow` 0.35 |
|---|---|---|---|---|---|---:|---:|
| none | – | – | – | `#FFFFFF` glove | existing cool tone | 18.3:1 | – |
| 🏻 | 1F3FB | light skin tone | 1–2 | `#F7DECE` | `#E0AA94` | 14.2:1 | 12.2:1 |
| 🏼 | 1F3FC | medium-light skin tone | 3 | `#F3D2A2` | `#D2A077` | 12.6:1 | 10.7:1 |
| 🏽 | 1F3FD | medium skin tone | 4 | `#D5AB88` | `#B78B60` | 8.7:1 | 7.7:1 |
| 🏾 | 1F3FE | medium-dark skin tone | 5 | `#AF7E57` | `#90603E` | 5.2:1 | 4.5:1 |
| 🏿 | 1F3FF | dark skin tone | 6 | **`#875B44`** (lifted from `#7C533E`) | `#583529` | 3.1:1 (2.75:1 unlifted) | 2.6:1 |

- **Where the colours come from.** The base and shade pairs are Twemoji's, read from
  `assets/svg/1f91a-1f3fb…1f3ff.svg` ([jdecked/twemoji](https://github.com/jdecked/twemoji)). Unicode merges Fitzpatrick
  types 1 and 2 into one modifier and leaves the exact shades to implementations
  ([UTS #51 §2.4](https://www.unicode.org/reports/tr51/)).
- **Contrast.** The silhouette stroke sits against the background, so it is safe in every case. The internal lines (curled
  fingers over the palm) are ink drawn on top of the fill. On tone 6 they drop below
  [WCAG 1.4.11's 3:1](https://www.w3.org/TR/WCAG22/#non-text-contrast) unless the fill is lifted. Shading on tones 5 and 6
  must stay as faint as on the glove; cap the shade blend at 0.35. Even with the lift, tone 6 shaded areas measure 2.6:1 at
  a 0.35 blend, so the table's goal is met only on the flat fill. The fixes:
  - cap tone 6 shading at about 0.05 (3.05:1);
  - or lift the fill to about `#9E6A4F` (3.0:1 shaded), which visibly lightens the tone;
  - or accept 2.6:1 in shadow.

  All values were recomputed in review with the WCAG formula against ink `#16141C`.
- **Mixed-tone handshakes.** 🫱🏽‍🫲🏿 is one sequence: the first modifier applies to hand A (🫱), the second to hand B
  (🫲). This needs a fill per instance (R6). UTS #51 §2.6.2 adds that when an input system gives one person in a
  multi-person sequence a tone, it should give one to all of them. For 🤝 this cannot come up: every RGI handshake
  sequence carries both tones (5 single-tone `🤝🏽` and 20 mixed).

## 8. Props and accents as wardrobe items

Wardrobe rule from the identity canvas: items sit **on top of** the closed outline and never cut it or replace it.

**Props:**

| Item | Emoji | Kind | How it attaches | Geometry (u) | Fill | Outline | Markers |
|---|---|---|---|---|---|---|---|
| pen | ✍️ | rigid prop | socket on `index_mcp`, in the gap between thumb_pad and index_pad | capsule, about 6 × 70, with a cone nib | cobalt body, ink nib | yes (part id 6) | `pen.tip` (hotspot) |
| nails | 💅 (and the "White glove" costume) | **decal** | the dorsal side of each distal cap | region from the SDF at polygonisation | polish `#FF4F9A` | **no**: the canvas nail has no stroke | – |
| brush | 💅 | free prop | anchored to `index_dip` with an offset; floats beside the hand | bottle cap plus a capsule stem | ink cap, polish tip | yes (part id 6) | `brush.tip` |
| phone | 🤳 | rigid prop | socket on `hand`, at palm_center; the fingers wrap it | rounded box, about 32 × 62 × 5 | ink body, cobalt screen | yes (part id 7) | `phone.center` (hotspot) |
| sleeve (later) | 💪 🤳 🫷 | wardrobe | – | – | – | – | Optional; adds the forearm that vendors draw. |

**Accents:** 2D ink strokes in u, using the same stroke width, with round caps.

| Accent | Used by | Source |
|---|---|---|
| wave-arcs | 👋 | the brand mark's own arcs: `M-4,70 Q-18,48 -6,24 M-20,80 Q-38,48 -22,14` on the left and `M104,34 Q116,20 112,2 M120,46 Q138,26 130,0` on the right (not a mirror pair: the right pair sits higher), from Main and Poses `.dc.html` |
| burst | 👏 | 3 + 3 short strokes |
| rays | 🙌 | 3–4 short strokes above |
| tap-rings | (Tap verb) | the pose library's cobalt rings |

Motion for 👋 👏 🤌 🤙 🫵 👊 🤛 🤜 🫳 🫴 🫷 🫸 🫰 ✍️ belongs to the parallel *emotes* research. The pose files here only set
`motion: '<emote id>'`.

## 9. Rig and renderer requirements

| # | Requirement | Owner | Phase |
|---|---|---|---|
| R1 | **`side` / mirroring**: `scale.x = −1` plus facing [p, −y, −r] (§6.1), in both `HandRig` and `CapsuleRig`; `computeWorldBox`, markers and centring must all respect it. | rig, PoseController | 0 |
| R2 | **Multiple instances**: up to 2 hand rigs in the scene; a composition-level controller drives both (one transition, one hotspot); `app.rigs[]`. | main, PoseController | 2 |
| R3 | **Instance id in the G-buffer**: encode `partId + 8 × instance` (part ids 0–5 for the hand, 6–7 for props), so touching hands, or a prop touching a hand, draw one shared line. Keep everything in one jump-flood pass so the strokes merge. | ToonOutlineRenderer | 2 |
| R4 | **Contact rule**: overlap of 1–2 u, or a gap of at least 1.5 × the stroke. A test checks the contact pairs of each composition (marker distance < 2 u). | poses, tests | 2 |
| R5 | **Derived and prop markers**: `{ mix: [a, b], t }`, for example `pinch_point = mix(thumb_tip, index_tip)` and `ok_ring = mix(index_pip_knuckle, thumb_knuckle)` (to tune); prop markers such as `pen.tip`. | spec.js, rig | 1b |
| R6 | **Fill per instance**: `fill` and `shade` tokens on the material (or a uniform per instance); tone palette (§7); shading cap for dark tones. Coordinate with the colour-options research. | materials | 2 |
| R7 | **Decal regions** (nails): a vertex attribute computed from the SDF at rest; colour only, so it is excluded from part ids and edge detection. | HandRig, materials | 3 |
| R8 | **Prop sockets**: rigid meshes parented to a bone with an offset; on `OUTLINE_LAYER`; own fill; drawn in the same pass. | rig, wardrobe | 3 |
| R9 | **Accent layer**: SVG-like ink paths in u, anchored to a marker or to the hand's screen box; width = `strokeWidth`; scales with zoom. | renderer or UI overlay | 2 |
| R10 | **Thumb reach check** on the skinned rig. Pose 👌 and measure the inner diameter of the ring at the 6 u stroke. Then pose ✌️ and 🤞 and check how far the thumb lies across the curled fingers. On the current spec (thumb `cmc` [−19, 10, −6], lengths [22, 10.5, 8.5]), the 👌 index tip lands on the thumb's IP joint, and the thumb tip reaches the ring's inner edge at best, never the pinky (§5). If that is not enough, lengthen the free phalanges (MCP→IP 10.5 and IP→tip 8.5) rather than the buried metacarpal. This is a global change that also moves the launch poses ✌️ ✊ 🤘, so decide before Phase 1b. | spec.js | 1b gate |
| R11 | **Editor**: a `side` toggle; a two-hand composition mode; a contact-snap helper (move hand B along an axis until two markers touch); export with `emoji` metadata. | UI editor | 2 |
| R12 | **Joint limits**: keep the widened thumb_cmc spread limit (now [−60, 60]; it was [−40, 60] when this doc was drafted). Every draft stays within the current `JOINT_LIMITS`. The tightest are thumb_cmc spread −50 and twist −58 in `thumbAcross` (✌️ 🤞), and 🤞 index spread −22 against ±30. | spec.js | 0 |

## 10. Naming and file layout

```
src/poses/
  index.js              launch order (unchanged) + COLLECTIONS registry
  _presets.js           CLOSE, E/EC/C/seg/J, thumb presets (§5), shared with sign-language/cultural
  emoji/
    index.js            EMOJI (Unicode order), BY_CODEPOINT Map, poseForEmoji(str)
    waving-hand.js      one file per emoji, file name = CLDR short name slug (= Emojipedia slug)
    raised-fist.js      { id: 'emoji/raised-fist', alias: 'fist', emoji: {…} }
    right-facing-fist.js{ id: 'emoji/right-facing-fist', mirrorOf: 'emoji/left-facing-fist', emoji: {…} }
    pairs/folded-hands.js  composition (kind: 'pair')
src/wardrobe/           pen.js, phone.js, brush.js, nails.js, accents.js   (shared with costumes)
```

The pose schema is extended in a backward-compatible way:

```js
{
  id: 'emoji/thumbs-up', label: 'Thumbs Up', glyph: '👍', collection: 'emoji', status: 'draft',
  emoji: { cp: '1F44D', cldr: 'thumbs up', since: 'E0.6', tone: true },
  side: 'right',                     // 'left' = render mirrored (§6.1)
  hotspot: 'thumb_tip', facing: 'side', brief: '…',
  root: [45, 0, -90], joints: { … },
  props: [], accents: [], motion: null,
}
// composition
{ id: 'emoji/folded-hands', kind: 'pair', emoji: {…},
  hands: [{ side: 'right', root, joints, offset: [x, y, z] }, { side: 'left', same: 0, offset: […] }],
  contacts: [['0:palm_center', '1:palm_center']], hotspot: { hand: 0, marker: 'middle_tip' }, accents: [] }
```

**Lookup.** `poseForEmoji('👍🏾')` returns `{ id: 'emoji/thumbs-up', tones: ['medium-dark'] }`. It strips FE0F and FE0E and
the modifiers (1F3FB–1F3FF), and splits on ZWJ for 🫱…🫲, which maps to `emoji/handshake` with one tone per hand.

**Ids** are prefixed with the collection, so they do not collide with launch ids or the other collections. Unknown ids must
not fall back to `pointer` silently for collections; that is fine for the UI, but in tests it should throw.

## 11. Phased plan

| Phase | Ships | Emoji live | Needs | Why this order |
|---|---|---:|---|---|
| **0: Contracts** | schema fields, `_presets.js`, R1 mirroring, emoji index and lookup, 8 aliases | 8 / 45 | nothing new in the renderer | Gets the plumbing and the lookup right on poses that already exist; mirroring is small and unblocks 5 emoji. |
| **1a: Easy one-hand (23)** | 👋 🤚 🖐 🖖 🫱 🫲 🫳 🫴 🫷 🫸 🤟 👈 👉 👇 ☝️ 🫵 👍 👎 🫹 🫺 👊 🤛 🤜 | 31 / 45 | the skinned rig landed; the editor | Only extended fingers, tight curls and simple thumb states; existing markers. |
| **1b: Thumb opposition (4)** | 👌 🤏 🫰 🤞 | 35 / 45 | R5, the R10 gate | All depend on the thumb's reach and the finger-crossing depth; one possible spec change is better before them than after. |
| **2: Two hands, tones, accents** | 🙌 👐 🤲 🙏 👏; all 5 tones; wave arcs, burst, rays | 40 / 45 (+230 tone sequences) | R2–R4, R6, R9, R11 | The flat-contact pairs exercise multiple instances without interlocking; tones need per-instance fill anyway. |
| **3: Props and interlocks** | ✍️ 💅 🤳 🫶 🤝 (+20 mixed handshakes) | 45 / 45 | R7, R8 | The same sockets and decals that the wardrobe costumes need; 🫶 and 🤝 have the hardest contacts. |
| Deferred | 💪 🦾, 🧤 easter egg | – | an arm or sleeve piece | Outside "the hand is the brand". |

## 12. Open questions

1. **Thumb side for open hands.** The brand's Open and Wave SVGs put the thumb on the left of the screen. Vendors put it on
   the right for ✋ 🖐 👋 (a right hand seen from the palm). Recommendation: the emoji collection follows the vendors and
   the brand-verb poses follow the mark. Is that acceptable?
2. **Left hands.** The brand's hands are right-handed cursors. Are 6 mirrored left-hand emoji acceptable? If not, the
   right-hand alternatives are in §5, and some read less clearly (👈 seen from the palm, 🫸 and 🤜 with the thumb hidden).
3. **Tones on agents.** Should a costumed agent ever take a skin tone, or only emoji typed by a person? The
   recommendation is people only.
4. **Tone palette.** Adopt the Twemoji-derived values with the tone-6 lift, or commission tones tuned to the brand? Does
   the white cuff stay on toned hands?
5. **Arms.** Vendor 💪 🤳 🫷 🫸 show forearms. Add a "sleeve" wardrobe piece, or keep the rule "ends at the wrist"?
6. **Accent renderer.** Should accents be an SVG overlay in screen space, or strokes inside the outline renderer? This
   affects how they composite with the jump-flood stroke (owner: renderer).
7. **Emoji 18 thumbs.** Only Google has designed 🫹 and 🫺 so far. Revisit the canonical facing when Apple ships them
   (expected 2027).
8. **Thumb spec.** If R10 fails, is a global thumb-length change acceptable this late? It shifts every launch pose
   slightly.
9. **Id scheme.** Use `emoji/<cldr-slug>` (long, but traceable to Unicode and Emojipedia), or short ids with the CLDR
   name kept in metadata?

## Sources

- Unicode emoji test data v18.0 (2026-04-30): https://unicode.org/Public/emoji/latest/emoji-test.txt
- Emoji properties, `Emoji_Modifier_Base` (18.0.0): https://www.unicode.org/Public/18.0.0/ucd/emoji/emoji-data.txt
- Emoji recently added, v18.0: https://www.unicode.org/emoji/charts-18.0/emoji-released.html
- UTS #51 Unicode Emoji v18.0 rev 31, §2.4 (modifiers, generic tone #FFCC22) and §2.6.2 (multi-person skin tones): https://www.unicode.org/reports/tr51/
- 🫹 meaning, approval, expected 2027 rollout: https://emojipedia.org/leftwards-thumb-sign
- Emoji 18.0 sample images are Noto-style: https://blog.emojipedia.org/draft-emoji-list-for-2026-2027/
- Vendor designs compared from Emojipedia's image CDN (`em-content.zobj.net/source/{apple/419, google/439 and google/481 (Emoji 18), microsoft-3D-fluent/406, samsung/411, twitter/408}/…`), 2026-10-23
- Twemoji tone colours: https://github.com/jdecked/twemoji (`assets/svg/1f91a-1f3fb.svg` … `-1f3ff.svg`)
- 🫷 🫸 skin-tone variants (E15.0, `Emoji_Modifier_Base`): emoji-data.txt and emoji-test.txt above
- Non-emoji hand pictographs U+1F58E–1F5A3 and U+261A–261F: https://www.unicode.org/Public/UCD/latest/ucd/UnicodeData.txt
- WCAG 2.2 non-text contrast 3:1: https://www.w3.org/TR/WCAG22/#non-text-contrast
- Brand identity canvas (Main, Poses, Wardrobe, Agents `.dc.html`), the pose and wardrobe rules quoted above

## Review notes

Independent fact-check, 2026-10-23. All counts and codepoints were checked against the primary Unicode files. Vendor claims
were checked against Emojipedia's image sets (Apple, Google, Twemoji, Samsung, Fluent). Every draft was run through
`skeleton.js` (facing vectors, limits, capsule-segment contact gaps) and spot-rendered on the capsule rig
(`shots/research-emojis-review/`).

**Verified, no change needed**

- The 47-emoji inventory. All six hand subgroups match emoji-test.txt v18.0 (2026-04-30) exactly. No other E17.0 or
  E18.0 hand emoji exists.
- Codepoints, CLDR names and "since" versions for all 47.
- 46 `Emoji_Modifier_Base` entries (all but 🦾), which gives 230 single-tone sequences and 20 mixed handshakes.
- The Twemoji tone colours and every contrast ratio in §7 (WCAG formula).
- The mirror maths in §6.1 (`[p, −y, −r]` with `scale.x = −1`), and the Euler equivalence example.
- Every handedness and thumb-side claim used for mirroring (👈 🫸 🤜 🫹 🫳), 🫲 as a palm-side right hand, the 🤞
  depth order (index in front from the palm side), and the brand Open, Wave and Thumb silhouettes.

**Corrected**

- 🤏 vendors: Twemoji and Fluent point the pinch **right**, from the palm side. Only Apple and Samsung show the left-pointing
  profile.
- 🫰 vendors draw the **back of the hand in 3/4**, not a thumb-side view. The facing and draft were changed to
  [0, 30, −30], with looser middle, ring and pinky curls.
- 🫹 🫺: "only Google ships" became "only Google has a design" (Emojipedia set `google/481`, Noto-style like Unicode's
  sample). Emojipedia lists no shipping platform yet.
- Non-RGI pointing hands: the range U+261A–261F included ☝️ (U+261D), so it is split now. Added 🪬 🥊, the
  holding-hands people and the U+1F58E–1F5A3 pictographs to the related list.
- `thumbFist` left the thumb 6–9 u off the fist and over the index line. It was re-tuned to make contact. The new
  `thumbAcross` is used for ✌️ and 🤞, and the summary, §3, §4, R10 and R12 now say that the pinky is out of reach.
- Summary: "35 feasible" became "31 feasible + 4 gated", and "38 one-hand / 7 two-hand" now says it counts the 45 hand
  emoji.
- R10 and R12 quoted the old thumb spec (cmc y 13, lengths [17, 12, 8], spread limit −40). Both were updated to the
  current `spec.js`.
- §7 claimed that tone 6 keeps 3:1 with the lift. In shaded areas it is 2.6:1, so options were added.
- The 🤙 alias draft at roll −70 leaves the pinky level; −90 matches the vendors' down-right pinky.
- The wave arcs on the right are their own path, not a mirror of the left ones.
- UTS #51 multi-person tones are in §2.6.2. The emojifyi source was replaced with the Unicode data files.
- 💅 handedness is now marked as an inference, since no vendor shows the thumb.

**Still uncertain**

- All angles were measured on capsule segments and a rounded-box palm. The skinned rig's SDF palm and blends will move
  every contact gap by a few u.
- `spec.js` was being edited during the review. Re-run the reach numbers if the thumb changes again.
- `C` (the fist brief's 90/100/60) buries the fingertips in the palm box. It is left as is because it comes from the launch
  brief; check it on the skinned rig.
- 🫰 and ✍️ remain weak. 🤞's index/middle crossing interpenetrates by about 7 u on capsules, which needs depth (twist or
  extra flex) in the editor.
- Vendor descriptions of the two-hand set (§3.5) were checked visually only for layout (thumb side, contact), not
  stroke for stroke.
- 🫹 and 🫺 have one design so far. The canonical facing may change when Apple and others ship them.
