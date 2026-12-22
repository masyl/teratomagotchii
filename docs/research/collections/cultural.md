# Cultural collection: analysis and design

Bye Bye Hands · research delivery · 2026-10-23 · status: proposal. Pose data in this file is **draft, unverified**.

## Summary and recommendation

- A cultural gesture is defined by **shape, facing, motion and region together**, not by shape alone. A V with the palm out means peace. The same V with the back of the hand out is an insult in the UK, Ireland, Australia, New Zealand and South Africa. Horns aimed at someone are an insult in Italy; pointed down, they ward off bad luck. The data model and the UI therefore have to read the live facing, not only the pose id.
- The 80 entries inventoried here (68 drafted, 12 added in review) fall into **10 one-hand shape families**, plus a two-hand group and a face group. Most families mix a neutral reading with a sacred, political or extremist one (thumb+index+middle can mean German "3", the Serbian salute, a Latin blessing, or look like the neo-Nazi Kühnengruß). **Recommendation: one catalog entry per shape, carrying several readings, plus a never-shipped watchlist that a lookalike detector checks.**
- **Ship now, with no rig change:** 16 one-hand static poses (15 read on the capsule rig, 1 partial: crossed fingers), plus culture metadata for the 8 launch poses. Two launch poses (Peace, Horns) and the brand's Thumb verb already carry regional risks.
- **The rig blocker is thumb reach.** From its CMC the thumb reaches 44 u. Closing a round, open OK ring needs 51–58 u, and laying the thumb over the curled fingers needs ~48–59 u. As a result the Scout/three-finger salute, fig, finger heart and Chinese 7 cannot close, OK closes only as a tiny ring with an over-curled index, and fist/peace thumbs land low on the fingertips. In a test with a longer thumb and wider CMC limits, the round-OK miss dropped from 14 u to 1.4 u. Thumb proportions are a brand call, so this is open question 1.
- About half of the "most cultural" gestures need **motion** (beckoning, moutza thrust, 🤌 shake), **two hands** (namaste, wai), or **the face** (chin flick). These depend on the emote system, a mirrored left hand, and a face prop, so they ship in later phases. One motion is a safety signal, not a gesture to play: the **Signal for Help** (open palm, thumb tucked, fingers fold over it) must never be produced by an emote (I8, R9).
- Rules: regional insults ship with a **Rude** label. Sacred gestures (mudras, tawhid, priestly blessings) are **reference-only**: they power lookalike notes and are never playable, costumed or animated. Extremist signs are **never authored**.

## 1. Key findings

| # | Finding | Consequence |
|---|---|---|
| F1 | Meaning depends on facing and motion: V palm-in vs palm-out; corna up vs down; beckoning palm-up (rude in PH and KR, reported in JP) vs palm-down (the local "come here" in parts of Asia); a static open palm is "five", but thrust at someone it is the moutza. | Readings carry `when` conditions (facing, direction, motion). The meaning card is re-evaluated whenever facing changes. |
| F2 | Shape families collide (§4). Examples: ring = OK / zero (FR, TN) / money (JP) / three (CN) / vulgar insult (TR, BR, GR…) / vitarka mudra / "white power" co-option. Index+pinky = metal / cuckold (IT) / apotropaic / karana mudra, and sits next to the wolf salute, whose shape is also the benign "silent fox" and Japanese fox sign (F6). | Catalog by shape, list every reading, and add a lookalike detector for custom poses (R5). |
| F3 | The brand's own verbs are affected. **Thumb** ("done · approved") is an insult in IR (and reportedly AF, IQ, GR, Sardinia, parts of West Africa). **Open/Wave** can read as the moutza in Greece if pushed toward someone. **Pointer** has the same shape as the Islamic tawhid finger. | Keep them (they are global UI conventions) but document this. Add an optional per-locale pose override hook for agent states (Q5). |
| F4 | Thumb reach. The thumb CMC is at (−15, 13, −3) and the thumb is 44.2 u long including the cap, with the pad at ~35 u. Targets: index pad of a round OK 51–58 u (index ~45/60/30; the draft's over-curled 70/80/40 brings the pad to 42 u, which closes but shrinks the ring), outer face of the curled middle phalanges ~48–59 u (index/middle at the low end, review re-measure), curled pinky pad 47–51 u. A solver with collision penalties leaves gaps of 14 u (round OK), 13 u (thumb over fist), 17 u (peace), 18 u (Scout). | R1. Test with CMC (−17, 16, −4), lengths 24/14/9 and `thumb_cmc` limits spread −60 / twist ±90: gaps 1.4 / 4.8 / 4.8 / 7 u. **Wider limits alone change nothing** (14.3 / 13.1 / 14.5 / 14.2 u). |
| F5 | The fist brief's curl (MCP 90 / PIP 100 / DIP 60) puts the fingertip cap ~6 u inside the palm (tip z −3.7 vs palm surface −10). 90/90/30 rests the tip on the palm. | Use 90/90/30 as the "curled tight" preset (R7). The pose pass should re-check this on the skinned mesh. |
| F6 | The orthographic camera flattens gestures aimed at the camera (🫵, fist bump): the finger collapses into a disc. | Those gestures need 3/4 facings (R11). |
| F7 | 22 one-hand static drafts below. Capsule checks: 15 read (thumb-point, first inferred, was rendered in review and reads), 5 partial, 2 poor (fig, point-at-you). | Phase 1 can ship without rig work (§9). |

Capsule check sheets (rigid capsules, no outline): `shots/research-cultural/b1/sheet.png` to `b4/sheet.png`.

## 2. Cultural notes for the 8 launch poses

| Pose | Primary reading | Elsewhere / lookalikes | Sens. | Action |
|---|---|---|---|---|
| Peace ✌️ (palm) | Peace / victory: "V for Victory" campaign from Jan 1941, BBC ([V sign](https://en.wikipedia.org/wiki/V_sign)); the East Asian photo pose; counting 2 | **Palm-in = insult** in UK, IE, AU, NZ, ZA ([V sign](https://en.wikipedia.org/wiki/V_sign)) and the Indian subcontinent ([Wikivoyage](https://en.wikivoyage.org/wiki/Gestures)). A sideways V is the ADL-listed Klan "K" sign ([ADL](https://www.adl.org/resources/hate-symbol/ku-klux-klan-hand-sign)) | neutral | Keep the palm out. Warn when the editor or orbit shows the back of the hand (draft `v-palm-in`). |
| Fist ✊ | Raised fist: solidarity and resistance (IWW from 1913, Spanish Civil War, 1968 Olympics, Black Panthers, BLM) ([Raised fist](https://en.wikipedia.org/wiki/Raised_fist)); also "power" or cheering | Counting 0 (northern CN) or 10 in China ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)) | context (political) | Add the political reading. No change to the pose. |
| Fuck You 🖕 | Obscene almost everywhere | Some Israelis point with the middle finger ([Wikivoyage](https://en.wikivoyage.org/wiki/Gestures)) | offensive | Tier `rude` (hidden when the Rude filter is off). |
| Stop ✋ | Stop / hello / "talk to the hand" (US 1990s) | Same shape as the **abhaya mudra** (sacred) ([Lion's Roar](https://lionsroar.com/a-guide-to-buddhist-mudras/)). With spread fingers pushed at someone: moutza (GR), *bunda* (Sindh), similar insults in AM, IQ, Punjab and among some Hausa speakers (NG) ([Mountza](https://en.wikipedia.org/wiki/Mountza)). Thumb tucked + fingers folding over it = Signal for Help (I8) | neutral | Keep the fingers together (as briefed) and never give it a thrust emote or a fold-to-fist exit. |
| Pointer 👆 | The cursor | Raised index = **tawhid** (oneness of God, used in prayer) ([Index finger](https://en.wikipedia.org/wiki/Index_finger)), which ISIS co-opted ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures); the ADL glossary entry, [old link](https://extremismterms.adl.org/glossary/tawhid-emoji), now redirects to a page without it). Calling it an "IS salute" is wrong: the BBC removed that label ([iMediaEthics](https://www.imediaethics.org/bbc-called-muslim-gesture-an-isis-salute/)). Pointing at people is rude among Malays and Javanese ([Index finger](https://en.wikipedia.org/wiki/Index_finger)) | neutral (as a cursor) | No change. A cursor is not a gesture. Show the readings only in the meaning card. |
| Call Me 🤙 | Phone ("call me") | **Shaka** in Hawaii: aloha, thanks, hang loose. Origin lore credits Hamana Kalili (Kahuku sugar mill); "Lippy" Espinda popularized it in 1960s TV ads; where the word "shaka" comes from is uncertain ([Hawaii Magazine](https://www.hawaiimagazine.com/the-origin-stories-behind-hawaiis-iconic-shaka/), [Shaka sign](https://en.wikipedia.org/wiki/Shaka_sign)). Also Chinese 6 and ASL Y. **NZ: also a Mongrel Mob gang salute** (and a friendly "chur"); AU: drinking ([Shaka sign](https://en.wikipedia.org/wiki/Shaka_sign)) | neutral (gang reading in NZ) | Add a `shaka` facing variant: back of the hand out, upright, wrist-shake emote later. |
| Horns 🤘 | Metal (Dio), "Hook 'em" (UT Austin) | **Cuckold insult** when aimed at someone, e.g. in IT, ES, PT, GR, CO, MX ([Sign of the horns](https://en.wikipedia.org/wiki/Sign_of_the_horns)) and BR ([Matador](https://matadornetwork.com/read/hand-signs-meaning/)). **Wards off bad luck** when pointed down; upside down it is also the "Horns Down" taunt aimed at UT Austin ([Sign of the horns](https://en.wikipedia.org/wiki/Sign_of_the_horns)). Same shape as the karana mudra (sacred). ILY differs only by the thumb. **Wolf salute** if the thumb touches the middle and ring tips | context | Keep the thumb clamping the *backs* of the middle and ring fingers, never their tips (watchlist entry F5 in §4). |
| Pinched 🤌 | IT: "ma che vuoi?", "what are you saying?", usually with an up-down shake ([Che vuoi?](https://en.wikipedia.org/wiki/Che_vuoi%3F)) | Arab world and Israel: "wait, patience" ([Che vuoi?](https://en.wikipedia.org/wiki/Che_vuoi%3F)); online also a sexual slang reading ([Emojipedia](https://emojipedia.org/pinched-fingers)). Northern Chinese 7 is all five tips together, or (more common) thumb + index + middle (E3). U+1F90C, Emoji 13.0, 2020 ([proposal L2/19-159](https://www.unicode.org/L2/L2019/19159-pinched-fingers-emoji.pdf)) | context | Static pose is fine; the shake is an emote. This pose also hits thumb reach (R1). |

## 3. Legend

- **Sens.** (sensitivity): `neutral` · `context` (fine in most places, a problem in some regions or framings) · `offensive` (an insult somewhere) · `sacred` (religious practice or iconography). Flags in the same column: **political**, **hate** (extremist sign or co-option), **legal** (banned or prosecuted somewhere). `safety signal` (I8) is its own class: a real distress signal that the product must never perform casually.
- **Form**: `S` static · `M` motion · `1H` / `2H` · `+face` / `+body` / `+ground` / `+person`.
- **Finger states**: `T` thumb, `I M R P` fingers. Finger codes: `x` extended (bind fan) · `t` extended together · `s` extra spread · `c` curled tight · `h` half curl · `k` hook (straight MCP, bent PIP/DIP) · `o` rounded to the thumb · `×` crossed. Thumb codes: `out` · `up` (perpendicular to the fingers) · `over(..)` folded over curled fingers · `in` (across the palm) · `hold(P)` · `touch(I)` · `between(I,M)`.
- **Rig**: `yes` reads on the capsule rig · `partial` · `blocked(R#)` · `needs(R#)`.
- **Tier**: `everyday` · `rude` · `political` · `greeting` · `reference` (sacred, not playable) · `watchlist` (never authored) · `not authored` (benign lookalike already caught by a watchlist signature) · `later` (motion, 2H or face).

## 4. Inventory (by shape family)

### A. Thumb

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| A1 | Thumbs up | 👍 | Global and Unicode: approval, "done" (brand **Thumb**). DE/FR/HU: "one". **IR: insult** ([Thumb signal](https://en.wikipedia.org/wiki/Thumb_signal)). AF, IQ, GR, Sardinia, parts of W. Africa: "up yours" (travel sources: [SmarterTravel](https://www.smartertravel.com/10-innocent-gestures-you-shouldnt-use-overseas/), [BI](https://www.businessinsider.nl/hand-gestures-offensive-different-countries-2018-6/)). JP: "man, boyfriend, husband" ([Tokyo Weekender](https://www.tokyoweekender.com/2017/11/the-almost-complete-guide-to-japanese-gestures-body-language-and-their-meanings/), [Fun Japan](https://www.fun-japan.jp/en/articles/13778)). Scuba: "ascend" ([Thumb signal](https://en.wikipedia.org/wiki/Thumb_signal)) | context | S 1H | palm 3/4, thumb up · T:up IMRP:c | thumb_tip | yes | everyday |
| A2 | Thumbs down | 👎 | Disapproval, "no" | neutral | S 1H | palm 3/4 · T:up IMRP:c | thumb_tip | yes | everyday |
| A3 | Thumb point | | Malays and Javanese (MY, ID): the polite way to point; pointing with the index is rude ([Index finger](https://en.wikipedia.org/wiki/Index_finger)) | neutral | S 1H | palm 3/4, thumb pointing sideways · T:up IMRP:c | thumb_tip | yes (same joints as A1) | everyday |
| A4 | Hitchhike | | US/EU: asking for a ride. Arm motion; same risk as A1 | context | M 1H | side | thumb_tip | needs(R9) | later |
| A5 | Fig (mano fico, figa, dulya, kukish) | | BR, PT: lucky charm against the evil eye; ES (Galicia, Asturias): *higa* amulets. **TR: obscene, the equivalent of the middle finger.** RU/UA/BY: rude refusal ("you get nothing"). ID and JP: sex. IT: formerly very rude, now out of use. Spanish-speaking Latin America: offensive. US/UK: kids' "got your nose" game ([Fig sign](https://en.wikipedia.org/wiki/Fig_sign), [Wikivoyage](https://en.wikivoyage.org/wiki/Gestures)) | offensive | S 1H | palm 3/4 · T:between(I,M) IMRP:c | thumb_tip | blocked(R1); the tip hides under the fist | rude (P2) |
| A6 | Pressed thumbs (*Daumen drücken*) | | DE-speaking countries, SE, LV, PL, CZ, SK, BG, ex-YU: "good luck" (in DE-speaking countries, SE and LV, 🤞 signals a lie instead) ([Crossed fingers](https://en.wikipedia.org/wiki/Crossed_fingers)) | neutral | S 1H | palm 3/4 · T:in IMRP:c (fingers close over the thumb) | index_knuckle | partial: the 90/90/30 curl rests on the palm surface, so a thumb tucked under it interpenetrates; needs a looser curl (added in review, not drafted) | everyday (P2) |

### B. Index

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| B1 | Raised index | ☝️ | "One", "wait", attention. Islam: **tawhid** finger (sacred) ([Index finger](https://en.wikipedia.org/wiki/Index_finger)), co-opted by ISIS ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | context · sacred reading · hate co-option | S 1H | palm or back · T:over I:t MRP:c | index_tip | yes (= Pointer) | everyday (readings only) |
| B2 | Point at viewer | 🫵 | Pointing at people is rude in many cultures ([Wikivoyage](https://en.wikivoyage.org/wiki/Gestures)); with the index, specifically among Malays and Javanese (A3). U+1FAF5, Emoji 14.0 | context | S 1H | fingers to camera · as B1 | index_tip | partial (F6) | everyday, 3/4 only |
| B3 | Beckon, index curl (palm up) | | US/UK/EU: "come here". **PH: how you call dogs, insulting to people**; KR: palm-up beckoning is disrespectful ([RD](https://www.readersdigest.com.au/culture/9-common-hand-gestures-that-are-considered-rude-around-the-world)). JP: reported as an insult (signals a dog) ([Beckoning sign](https://en.wikipedia.org/wiki/Beckoning_sign), one book source) | offensive | M 1H | palm up · I: x↔k, MRP:c | index_tip | needs(R9) | rude (P3) |
| B4 | Beckon, palm down (scoop) | | Parts of Asia and Europe: the usual "come here" (scratching motion, palm down) ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)); JP: at head level, fingers toward the ground ([Beckoning sign](https://en.wikipedia.org/wiki/Beckoning_sign)). North Americans may misread it as "go away" (anecdotal) | neutral | M 1H | palm down · IMRP: t↔h | middle_tip | needs(R9) | everyday (P3) |
| B5 | Finger wag | | No / scolding (widespread) | neutral | M 1H | palm · I:t | index_tip | needs(R9) | everyday (P3) |
| B6 | Hooked index | | Mainland CN: number 9; Taiwan uses T+I+M+R for 9 instead ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)). A bent index is also listed as "dead" in Chinese culture (single thin source, [List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | neutral | S 1H | side · T:over I:k MRP:c | index_pip_knuckle | yes | everyday (counting) |
| B7 | Middle finger | 🖕 | Launch pose, see §2 | offensive | S 1H | | middle_tip | (launch) | rude |

### C. L and gun

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| C1 | L ("loser") | | US: mocking "loser", 1990s (Ace Ventura), often held to the forehead ([Loser](https://en.wikipedia.org/wiki/Loser_(hand_gesture))). Northern CN: **8**, palm toward the observer ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)). ASL L | context | S 1H (+face optional) | palm · T:up I:t MRP:c | index_tip | yes | everyday |
| C2 | Finger gun | | US/UK: "you got it", friendly acknowledgment; at one's own head: boredom or awkwardness. Aimed at others it can read as a threat, at school or after violence ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | context | S/M 1H | back 3/4 · T:up I:t MRP:c | index_tip | yes | everyday + note |
| C3 | Southern CN 7 | | Coastal southern CN: 7, with the index pointing down and the thumb out ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)) | neutral | S 1H | back, rolled · like C1 | index_tip | yes (C1 joints, new root) | everyday (counting) |

### D. Two fingers

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| D1 | V, palm out | ✌️ | Launch Peace, see §2 | neutral | S 1H | palm | index_tip | (launch) | everyday |
| D2 | V, palm in (two-finger salute) | | **UK, IE, AU, NZ, ZA: insult / defiance** ([V sign](https://en.wikipedia.org/wiki/V_sign)) | offensive | S 1H | **back** · T:over I:x M:x RP:c | index_tip | yes | rude, and a facing warning on Peace |
| D3 | Vulcan salute | 🖖 | Pop culture: "live long and prosper". Nimoy adapted it from the Kohanim **priestly blessing** (two hands, the letter shin) ([StarTrek.com](https://www.startrek.com/news/live-long-and-prosper-jewish-history-month)) | neutral (sacred origin) | S 1H | palm · T:out I+M · R+P | middle_tip | yes | everyday |
| D4 | Crossed fingers | 🤞 | US/UK: hoping for luck, or lying when hidden. DE-speaking countries, SE, LV: mainly lying (luck is A6) ([Crossed fingers](https://en.wikipedia.org/wiki/Crossed_fingers)). **VN: rude, obscene when aimed at someone** ([Crossed fingers](https://en.wikipedia.org/wiki/Crossed_fingers), [Matador](https://matadornetwork.com/read/hand-signs-meaning/)). CN: one-hand **10** ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)) | context | S 1H | back 3/4 · T:over I:x M:× RP:c | middle_tip | partial | everyday + VN note |
| D5 | Finger heart | 🫰 | KR: love; around since the 1990s, spread through K-pop from 2011. Elsewhere also read as money or a snap. U+1FAF0, Emoji 14.0 ([Finger heart](https://en.wikipedia.org/wiki/Finger_heart), [Emojipedia](https://emojipedia.org/%F0%9F%AB%B0)) | neutral | S 1H | side 3/4 · T:touch(I mid) I:h MRP:c | thumb_tip | blocked(R1); 26 u short | everyday (P2) |
| D6 | Klan "K" (V held sideways) | | US: KKK hand sign, "index and middle fingers held out sideways" ([ADL](https://www.adl.org/resources/hate-symbol/ku-klux-klan-hand-sign)) | hate | S 1H | | | | watchlist |
| D7 | Two fingers together | | At the brow: the Polish Armed Forces two-finger salute ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)). Some Cub Scout sections salute with two fingers, "the two ears of the Wolf" (held apart in some associations, which is the D1 shape) ([Scout sign](https://en.wikipedia.org/wiki/Scout_sign_and_salute)) | neutral | S 1H (+face for the salute) | palm · T:hold(R,P) I:t M:t | middle_tip | partial (thumb reach, R1; added in review, not drafted) | everyday (P2) |

### E. Three

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| E1 | Three up, thumb holding the pinky | | **Scout sign** (worldwide since 1908; the Scout promise) ([Scout sign](https://en.wikipedia.org/wiki/Scout_sign_and_salute)). **Three-finger salute** from The Hunger Games, a pro-democracy sign in TH (2014, 2020), MM (2021) and HK (2014). Junta bans in TH; arrests ordered in MM ([wiki](https://en.wikipedia.org/wiki/Three-finger_salute_(pro-democracy)), [LMU](https://asiamedia.lmu.edu/2021/03/05/asia-how-the-hunger-games-salute-became-a-symbol-of-solidarity-across-recent-protests/)). US counting 3; ASL W | context · political · legal | S 1H | palm · T:hold(P) IMR:t P:c | middle_tip | partial (thumb 16 u short of the pinky) | political (owner call, Q3) |
| E2 | Thumb + index + middle | | DE/FR/IT: counting **3** (thumb first). Coastal southern CN: 8; northern CN: one form of 7 (I+M pointing outward, thumb up) ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)). Latin blessing (sacred). **Serbian salute**: from the Orthodox Trinity, now a national and nationalist sign, provocative to Croats, Bosniaks and Kosovar Albanians after its use in the war ([wiki](https://en.wikipedia.org/wiki/Three-finger_salute_(Serbian))). Arm-extended version with the three digits spread = **Kühnengruß** (E4): Saxony prosecutors treat showing it at an assembly as a criminal offence ([L-IZ](https://www.l-iz.de/leben/gesellschaft/2016/04/staatsschutz-will-wegen-kuehnengruss-ermitteln-133300)), though its status under §86a StGB is disputed ([de.wikipedia](https://de.wikipedia.org/wiki/K%C3%BChnengru%C3%9F)) | context · political · hate lookalike | S 1H | palm · T:out I:t M:t RP:c | index_tip | yes | everyday as "Three (DE)" with all readings shown |
| E3 | Three tips together | | Northern CN: 7, the most common form; touching all five tips also means 7 (= 🤌) ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)) | neutral | S 1H | side · T:touch(I,M) RP:c | thumb_tip | blocked(R1); 29 u short | everyday (P2) |
| E4 | Kühnengruß | | DE: neo-Nazi substitute for the Hitler salute: right arm extended, thumb, index and middle spread as a "W" (*Widerstand*). From the 1970s; named after Michael Kühnen in 1992 ([de.wikipedia](https://de.wikipedia.org/wiki/K%C3%BChnengru%C3%9F)) | hate · legal | S arm | | | | watchlist |

### F. Index + pinky

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| F1 | Horns | 🤘 | Launch Horns, see §2 | context | S 1H | palm | index_tip | (launch) | everyday |
| F2 | Horns pointing down | | IT and the Mediterranean: wards off bad luck or the evil eye ("tiè"), like knocking on wood. US college sports: "Horns Down", a taunt aimed at UT Austin ([Sign of the horns](https://en.wikipedia.org/wiki/Sign_of_the_horns)) | context | S 1H | back, fingers down · T:over(M,R) I:t MR:c P:t | index_tip | yes | everyday |
| F3 | ILY | 🤟 | ASL / US Deaf community: "I love you" (I+L+Y). Often confused with the horns, which tuck the thumb ([Lifeprint](https://lifeprint.com/asl101/topics/ily.htm)) | neutral | S 1H | palm · T:out I:t MR:c P:x | index_tip | yes | everyday (shared with Sign) |
| F4 | Karana mudra | | Buddhism, Hinduism: wards off obstacles and negativity ([Lion's Roar](https://lionsroar.com/a-guide-to-buddhist-mudras/)); apotropaic, "expel demons" ([Sign of the horns](https://en.wikipedia.org/wiki/Sign_of_the_horns)) | sacred | S 1H | palm · = horns | | yes | reference |
| F5 | Wolf salute (Bozkurt) | | TR: Grey Wolves / MHP ultranationalists; also a Gagauz salutation ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)). Banned in AT (2019); UEFA banned Demiral for 2 matches (Euro 2024) ([wiki](https://en.wikipedia.org/wiki/Wolf_salute)); FR followed AT per [Euronews](https://www.euronews.com/culture/2024/07/19/german-city-of-bremen-bans-the-silent-fox-gesture-over-links-with-far-right-turkish-group) | hate · legal | S 1H | thumb tip on the M+R tips (snout), I+P up | | | watchlist |
| F6 | Silent fox / Japanese fox sign | | Same shape as F5. Europe and North America: teachers' "quiet" signal; Bremen is phasing it out of day cares and schools because of the lookalike (2024) ([Euronews](https://www.euronews.com/culture/2024/07/19/german-city-of-bremen-bans-the-silent-fox-gesture-over-links-with-far-right-turkish-group), [Wolf salute](https://en.wikipedia.org/wiki/Wolf_salute)). JP: *kitsune* sign; BABYMETAL fans use it instead of the horns ([Boing Boing](https://boingboing.net/2015/09/23/babymetal-rock-band.html), [JWA](https://www.japanesewithanime.com/2021/05/fox-sign.html)) | context (hate lookalike) | S 1H | = F5 | | | not authored: the watchlist signature already covers it; the meaning card names both readings (added in review) |

### G. Thumb + pinky

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| G1 | Shaka / call me | 🤙 | Launch Call Me (§2). Also CN **6**, sometimes palm toward the signer ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)). NZ: also a Mongrel Mob gang salute ([Shaka sign](https://en.wikipedia.org/wiki/Shaka_sign)) | neutral (NZ gang reading) | S/M 1H | back (shaka) · T:out IMR:c P:t | pinky_tip | yes (`shaka` draft) | everyday |
| G2 | Pinky up | | JP: girlfriend, wife, mistress (the thumb means "man"); teasing, implies an affair if the other person is married ([Tokyo Weekender](https://www.tokyoweekender.com/2017/11/the-almost-complete-guide-to-japanese-gestures-body-language-and-their-meanings/), [L&L](https://www.listenandlearnusa.com/blog/japanese-hand-gestures/)). Base of the pinky promise (2 people) | neutral (mildly suggestive in JP) | S 1H | back · T:over IMR:c P:t | pinky_tip | yes | everyday |

### H. Ring and pinch

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| H1 | OK ring | 👌 | US/UK and most places: OK. Scuba: "I'm OK". FR (mostly the south) and TN: zero, worthless. JP: money, coin, bribe (palm up). IT: "the ring", precision while speaking ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)). CN: **3** (one of two forms) ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)). **TR, TN, GR, Middle East, parts of DE, much of Latin America (BR): vulgar insult**. KW: evil-eye curse (cited source) ([OK gesture](https://en.wikipedia.org/wiki/OK_gesture)). **"White power" co-option**: a 4chan hoax in Feb 2017, then some sincere use. ADL listed it in Sept 2019 and says most uses are innocent ([ADL](https://www.adl.org/resources/hate-symbol/okay-hand-gesture)). Vitarka / jnana mudra lookalike | context · hate co-option | S 1H | thumb side 3/4 · T:touch(I) I:o MRP:x | thumb_tip → `ring_center` (R3) | partial: tip-to-pad contact found, but the ring hole is too small to survive the stroke (R1, R6) | everyday (P2) |
| H2 | Vitarka mudra | | Buddhism: teaching or discussion. Right hand raised, palm out, thumb-index circle ([Lion's Roar](https://lionsroar.com/a-guide-to-buddhist-mudras/), [Tricycle](https://tricycle.org/magazine/mudra/)) | sacred | S 1H | palm · = OK | | partial | reference |
| H3 | Jnana / chin mudra | | Hindu / yoga: knowledge. Hand on the knee, palm up (jnana) or down (chin); conventions vary ([Mudra](https://en.wikipedia.org/wiki/Mudra)) | sacred | S 1H +body | palm up/down | | partial | reference |
| H4 | Small amount | 🤏 | "A little bit" | neutral | S 1H | side · T:near(I) I:h MRP:c | thumb_tip → `pinch_point` | partial | everyday (P2) |
| H5 | Pinched | 🤌 | Launch Pinched, see §2 | context | S/M 1H | side | thumb_tip | (launch) | everyday |
| H6 | Money rub | | Money or cost (worldwide); "money" is in de Jorio's 1832 Neapolitan list ([Marginalian](https://www.themarginalian.org/2012/12/13/bruno-munari-speak-italian-gestures/)) | neutral | M 1H | side · T rubs I/M pads | thumb_tip | needs(R1, R2, R9) | everyday (P3) |
| H7 | Snap | | "Got it" / hurry. Rude when used to summon people | context | M 1H | side | thumb_tip | needs(R9) | separate Snap delivery |

### I. Open hand

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| I1 | Stop / talk to the hand | ✋ | Launch Stop, see §2 | neutral | S 1H | palm | middle_tip | (launch) | everyday |
| I2 | Open five / moutza | 🖐️ | Everywhere: "five", hello, high five. **GR: moutza**, an insult that gets stronger the closer it is to the face (Byzantine origin) ([Mountza](https://en.wikipedia.org/wiki/Mountza)). Similar in Armenia, Iraq and Punjab; some Hausa speakers (NG) ([Mountza](https://en.wikipedia.org/wiki/Mountza)). Sindh: *bunda* ([Wikivoyage](https://en.wikivoyage.org/wiki/Gestures)). MX, PA: moved repeatedly toward someone, "you'll see"; BR: "wait"; ES football: mocks a 5–0 (*mano*) ([Mountza](https://en.wikipedia.org/wiki/Mountza)). HK 2019–20: "five demands, not one less" ([wiki](https://en.wikipedia.org/wiki/Five_Demands,_Not_One_Less)) | context (offensive when thrust) · political (HK) | S (thrust = M) 1H | palm · T:out IMRP:s | palm_center | yes | everyday (static); rude (thrust emote) |
| I3 | Wave | 👋 | Hello, bye (the brand mark). ES: palm-toward-self wave = "come back". Rural MY: "come over" ([Wikivoyage](https://en.wikivoyage.org/wiki/Gestures)). GR: don't push the palm toward people ([Islands](https://www.islands.com/1585060/raising-hand-wave-hello-offensive-greece-greek-local-dirty-look/)) | neutral | M 1H | palm | middle_tip | needs(R9) | emote deliveries |
| I4 | Hamsa | 🪬 | Middle East, North Africa, Jewish and Muslim communities: protective amulet against the evil eye; Hand of Fatima / Miriam ([MyJewishLearning](https://www.myjewishlearning.com/article/hamsa/)). U+1FAAC, Emoji 14.0 ([codepoints](https://codepoints.net/U+1FAAC)) | sacred (folk amulet) | symbol, not a gesture | palm · IMR:t, T and P splayed symmetrically | palm_center | partial (the thumb cannot mirror the pinky) | reference or symbol (Q7) |
| I5 | Abhaya mudra | | Fearlessness, protection. Right hand raised, palm out ([Lion's Roar](https://lionsroar.com/a-guide-to-buddhist-mudras/)) | sacred | S 1H | palm · = Stop | | yes | reference |
| I6 | Varada mudra | | Giving, compassion. Palm out, fingers down | sacred | S 1H | palm, fingers down | | yes | reference |
| I7 | Four, thumb folded | | Counting 4; ASL B. **EG: Rabia sign** (the Aug 2013 Rabaa sit-in killings; banned by a Jan 2016 cabinet decision, up to 5 years in prison) ([New Arab](https://www.newarab.com/news/muslim-brotherhoods-rabaa-sign-now-illegal-egypt)). First step of the Signal for Help (I8) | context · political · legal (EG) | S 1H | palm · T:in IMRP:t | middle_tip | yes | everyday as "Four" (Rabia shown as a reading) |
| I8 | Signal for Help | | Canadian Women's Foundation, Apr 2020: palm to the camera, tuck the thumb, fold the fingers over it, as one movement. Means "I feel threatened, reach out to me safely" ([Signal for Help](https://en.wikipedia.org/wiki/Signal_for_Help)) | safety signal | M 1H | palm · I7 → fist over the thumb | | needs(R9) | **reference: never an emote, transition or loading loop** (added in review) |
| I9 | So-so | | Widespread: "so-so", "maybe", mild dissatisfaction; palm down, the hand rocks about the forearm ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | neutral | M 1H | palm down · IMRP:x | middle_tip | needs(R9) | everyday (P3; added in review) |

### J. Fist

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Facing · states | Hotspot | Rig | Tier |
|---|---|---|---|---|---|---|---|---|---|
| J1 | Raised fist | ✊ | Launch Fist, see §2 | context · political | S 1H | palm | index_knuckle | (launch) | everyday |
| J2 | Fist bump | 👊 | Greeting (normally 2 people; one hand reads) | neutral | S/M 1H | fist toward camera | index_knuckle | partial (F6) | everyday, 3/4 |
| J3 | Wanker gesture | | UK: insult, a loose fist shaken up and down ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | offensive (sexual mime) | M 1H | side · loose fist | | needs(R9) | rude (P3), owner call (Q2); added in review |

### K. Two hands (Phase 4: needs a mirrored left hand, R8)

| # | Gesture | Glyph | Regions → meanings | Sens. | Form | Notes | Tier |
|---|---|---|---|---|---|---|---|
| K1 | Namaste / añjali | 🙏 | South Asia and the diaspora: greeting ([Wikivoyage](https://en.wikivoyage.org/wiki/Gestures)). 🙏 also means please or thanks (JP) | context (religious roots) | S 2H | palms in contact → one shared stroke | greeting |
| K2 | Wai | | TH: the higher the hands (and the lower the bow), the more respect; don't wai someone younger except in return, so the junior person usually initiates. KH: *sampeah* is the equivalent ([Wai](https://en.wikipedia.org/wiki/Wai_(gesture))) | context | S 2H +face | Height is meaningful (chest / chin / nose / brow), so it needs a face anchor or abstract levels | greeting |
| K3 | Gassho | | JP Buddhist greeting and prayer | sacred/context | S 2H | | reference |
| K4 | Baoquan (fist-in-palm salute) | | CN: martial arts, New Year greeting | neutral | S 2H | | greeting |
| K5 | Heart hands | 🫶 | Love (global) | neutral | S 2H | | everyday |
| K6 | Dhyana mudra | | Meditation (hands in the lap) | sacred | S 2H +body | | reference |
| K7 | Dharmachakra mudra | | The wheel of dharma (teaching) | sacred | S 2H | | reference |
| K8 | Priestly blessing (Birkat Kohanim) | | Jewish liturgy: two hands forming shin | sacred | S 2H | Mentioned only in the Vulcan note | reference |
| K9 | CN 10 | | Crossed index fingers ([CN numbers](https://en.wikipedia.org/wiki/Chinese_number_gestures)) | neutral | S 2H | | everyday (counting) |
| K10 | Air quotes | | "So-called" | neutral | M 2H | | later |
| K11 | Pinky promise | | Promise | neutral | S +person | Needs another person; out of scope | — |
| K12 | Merkel-Raute (diamond) | | DE: Angela Merkel's fingertip diamond, a political symbol ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | political | S 2H | Fingertip contacts on both hands (R2) | political (added in review) |
| K13 | "Whatever" (W) | | US: dismissive; thumbs and index fingers form a W ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | neutral (dismissive) | S 2H | Two L shapes (C1) touching at the thumbs | everyday (added in review) |
| K14 | Quenelle | | FR: Dieudonné's gesture, one arm pointed down, the other hand on the shoulder; read as an inverted Nazi salute; Anelka banned 5 matches (2014), a Swiss conviction upheld (2017) ([Quenelle](https://en.wikipedia.org/wiki/Quenelle_(gesture))) | hate · legal | S arm + body | Out of scope (arm), listed for the watchlist | watchlist (added in review) |

### L. Face- or body-anchored (Phase 5, optional: needs a face prop, R10)

| # | Gesture | Regions → meanings | Sens. | Form | Tier |
|---|---|---|---|---|---|
| L1 | Chin flick / chin rub | IT "me ne frego" ("I don't care"); in AR (Argentina) the same means "I don't know" ([Wikivoyage](https://en.wikivoyage.org/wiki/Gestures)) | offensive (dismissive) | M 1H +face | later |
| L2 | Cheek screw | IT: "buono", tasty. DE: "crazy" ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | context (DE) | M 1H +face | later |
| L3 | Eyelid pull ("occhio") | IT/ES/Latin America: watch out, "I'm not fooled". FR: "mon œil", disbelief. JP *akanbe* (often with the tongue out): childish taunt ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | neutral (JP: mild taunt) | S 1H +face | later |
| L4 | Nose thumb (cock a snook) | Europe: mockery | offensive (mild) | S/M 1H +face | later |
| L5 | L on the forehead | US: "loser" (C1 + face) | context | S 1H +face | later |
| L6 | Shush | Quiet | neutral | S 1H +face | later |
| L7 | Hand on heart | Sincerity, thanks | neutral | S 1H +body | later |
| L8 | Bhumisparsha mudra | Buddhism: calling the earth to witness (the hand reaches to the ground) | sacred | S +ground | reference |
| L9 | "Me": finger to the nose | JP points at the nose for "me" (the West uses the chest) ([L&L](https://www.listenandlearnusa.com/blog/japanese-hand-gestures/)) | neutral | S 1H +face | later |
| L10 | Cuckoo sign | North America and elsewhere: index circling (or tapping) at the temple, "crazy" ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | offensive (mild) | M 1H +face | later (added in review) |
| L11 | Throat slash | Strong disapproval, "stop", or a threat ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | context (threat) | M 1H +body | later; never as an agent state (added in review) |
| L12 | Neck flick | RU and neighbours: index flicked at the neck, "let's drink" ([List of gestures](https://en.wikipedia.org/wiki/List_of_gestures)) | neutral | M 1H +body | later (added in review) |

### Counting sub-set (low risk, high utility)

| n | US | DE/FR/IT | Northern CN ([source](https://en.wikipedia.org/wiki/Chinese_number_gestures)) | Rig |
|---|---|---|---|---|
| 1 | index (B1) | thumb (A1, side) | index | yes |
| 2 | I+M (V) | T+I | I+M | yes |
| 3 | I+M+R (E1) | T+I+M (E2) | M+R+P with a T–I ring (= OK, H1), or I+M+R with the thumb on the pinky (E1) | E1 partial, E2 yes, H1 partial |
| 4 | four (I7) | T+I+M+R | four (I7) | yes / T+I+M+R yes |
| 5 | open (I2) | open | open | yes |
| 6–9 | 2 hands | 2 hands | 6 = G1 · 7 = E3 · 8 = C1 · 9 = B6 | E3 blocked, others yes |
| 10 | 2H | 2H | fist (J1), one-hand crossed fingers (D4), or K9 | yes / partial / P4 |
| 0 | — | — | fist (J1; northern) | yes |

Variants ([source](https://en.wikipedia.org/wiki/Chinese_number_gestures)): in coastal southern China, 7 is the L shape with the index pointing **down** (C3), 8 is T+I+M (E2), and 0 is a thumb–index circle with the other fingers closed. In Taiwan, 9 is T+I+M+R (the DE/FR/IT "4"). Hong Kong uses both 9 forms.

## 5. Drafted poses (one hand, static)

Presets, on the current rig. "Together" closes the bind fan; "curled tight" uses F5's 90/90/30 and half-closes the fan.

| Preset | Joints |
|---|---|
| `x` extended | omit (bind), or `mcp: [0, s, 0]` for extra spread |
| `t` together | `mcp` spread index −8, middle −2, ring +5, pinky +12 |
| `c` curled tight | `mcp [90, s/2-closing, 0]` (index −4, middle −1, ring +3, pinky +6), `pip [90,0,0]`, `dip [30,0,0]` |
| `k` hook | `mcp [10,·,0]`, `pip [95,0,0]`, `dip [60,0,0]` |
| thumb `over` (fist) | `thumb_cmc [48,−16,−70]`, `thumb_mcp [26,0,−30]`, `thumb_ip [−13,0,0]` (solver; lands on the curled fingertips, F4) |
| thumb `over(R,P)` | `[36,−40,−70]`, `[43,0,−30]`, `[−25,0,0]` (falls ~7 u short of the curled ring/pinky; lies across the palm) |
| thumb `over(M,R)` | `[52,−29,−70]`, `[32,0,−30]`, `[−7,0,0]` |
| thumb `up` (thumbs-up) | `[10,35,0]`, `[0,0,0]`, `[−10,0,0]` |
| thumb `touch(I)` | `[43,−31,0]`, `[−24,0,13]`, `[−20,0,0]` (thumb *tip* to index pad, 0.5 u) |

| id | Entry | root [p,y,r] | Hotspot | States | Capsule check |
|---|---|---|---|---|---|
| thumbs-up | A1 | [0,160,90] | thumb_tip | T:up IMRP:c | reads (b1, b3) |
| thumbs-down | A2 | [0,160,−90] | thumb_tip | same joints | reads (b2) |
| thumb-point | A3 | [0,160,0] | thumb_tip | same joints | reads (review render: thumb points screen-right below the curled fingers); [0,−50,0] hides the thumb (b4) |
| finger-gun | C2 | [0,−40,−90] | index_tip | T:[0,40,0] I:t MRP:c | reads (b3) |
| loser-l | C1 | [0,180,0] | index_tip | T:[0,47,0] I:t MRP:c | reads (b1) |
| ily | F3 | [0,180,0] | index_tip | T:[0,30,0] I:t MR:c P:x | reads (b1) |
| vulcan | D3 | [0,180,0] | middle_tip | spread I +2, M +8, R −5, P +2; T:[0,15,0] | reads (b2) |
| three-thumb | E2 | [0,180,0] | index_tip | I,M spread −4; RP:c; T:[0,15,0] | reads (b2, b4) |
| corna-down | F2 | [0,0,150] | index_tip | I:t MR:c P:t T:over(M,R) | reads (b2) |
| pinky-up | G2 | [0,0,0] | pinky_tip | IMR:c P:t T:over | reads (b2) |
| hook-nine | B6 | [0,−60,0] | index_pip_knuckle | I:k MRP:c T:over | reads (b2) |
| open-five | I2 | [0,180,0] | palm_center | spread I +6, M +1, R −3, P −6; T:[0,25,0] | reads (b1) |
| four | I7 | [0,180,0] | middle_tip | IMRP:t T:in | reads (b1) |
| v-palm-in | D2 | [0,0,0] | index_tip | I spread +8, M −10, RP:c, T:over(R,P) | reads (b4) |
| shaka | G1 | [0,0,0] | pinky_tip | IMR:c, P spread −2, T:[0,40,0] | reads (b4) |
| crossed-fingers | D4 | [0,−35,0] | middle_tip | I:[20,−14,0] M:[−12,24,−15] RP:c T:over | partial: crossing reads; fingers interpenetrate (b3) |
| hamsa | I4 | [0,180,0] | palm_center | IMR:t P spread −8, T:[0,−20,0] | partial: not symmetric (b1) |
| three-up | E1 | [0,180,0] | middle_tip | IMR:t P:c T:[32,−40,−70][57,0,−30][−25,0,0] | partial: thumb misses the pinky (b1) |
| ok-ring | H1 | [0,80,0] | thumb_tip | I:[70,−4,0][80][40] MRP:x T:touch(I) | partial: tiny low ring (b3) |
| small-amount | H4 | [0,100,0] | thumb_tip | I:[60,−6,0][60][30] MRP:c T:touch(I) | partial (b2) |
| fig | A5 | [0,160,0] | thumb_tip | IMRP:c (I −8, M +3) T:[34,−5,−53][31,0,−11][41,0,0] | poor: the thumb does not show between the fingers (b2) |
| point-at-you | B2 | [60,−25,180] | index_tip | as Pointer | poor in ortho (b2) |

The full joint lists, ready to paste into pose files, are in Appendix A. Reference-only shapes reuse other entries: abhaya = Stop; varada = `four` fingers with `root [0,180,180]` and thumb `[0,−25,0]`; karana = Horns; vitarka = OK.

## 6. Rig and renderer requirements

| R | Requirement | Module | Unblocks | Phase |
|---|---|---|---|---|
| R1 | **Thumb reach.** Measured in F4. Test values: `THUMB_SPEC.cmc [−17,16,−4]`, `lengths [24,14,9]`, `JOINT_LIMITS.thumb_cmc` spread [−60,60], twist [−90,90]. This changes the canonical silhouette, so check it against the 120×140 u mark (Q1). | spec.js | OK, 🤏, 🫰, fig, Scout/3-finger salute, CN 7; better thumbs on the launch Fist, Peace, Horns and Pinched | P2 |
| R2 | **Contact constraints in the editor.** Poses may declare `contacts: [['thumb_tip','index_pad']]`. An editor "Solve" button fits the 6 thumb DOFs (cmc f/s/t, mcp f/t, ip f) with palm and finger-capsule penetration penalties. A scratch coordinate-descent version runs in ~0.2 s in Node. It stores plain angles, so the pose contract does not change, and can re-solve after proportion changes. | ui editor | Every thumb-contact gesture | P2 |
| R3 | **Derived markers**: `ring_center` (centroid of the OK loop), `pinch_point` (midpoint of thumb_tip and index_tip), `fist_front` (mean of the 4 PIP knuckles). | spec.js MARKERS | OK, 🤏, fist hotspots | P2 |
| R4 | **Facing classifier** `classifyFacing(q)` → `{ toViewer, fingers }`, where toViewer is palm / back / thumb / pinky / tips / wrist and fingers is up / down / left / right / toward / away. | skeleton.js / PoseController | `when` rules (V palm-in, corna up/down, beckon), live warnings | P0 |
| R5 | **Shape classifier**: joint angles + marker distances → finger-state signature (§3 codes): total flex < 40° → x/t, > 150° → c, MCP < 20 with PIP > 60 → k, thumb tip within 8 u of a pad → touch. | ui + lint script | Lookalike detector, watchlist lint | P1 |
| R6 | **Outline readability for contacts.** (a) The ink is centred on the hole's edge, so it eats stroke/2 from each side: a hole under 1 × stroke (6 u) fills completely, and ≥ 2 × stroke (12 u) is needed to keep a 6 u visible hole. This is OK's main risk. (b) A thumb–finger contact draws one shared stroke (extends "adjacent fingers share one stroke"). (c) Crossed fingers and a thumb over fingers need the part-id edge with a real depth break; check that DQ-skinned contact points don't flicker in the G-buffer. | ToonOutlineRenderer | OK, 🤞, 🫰, fist | P2 |
| R7 | **Curl preset / self-intersection.** Curled tight = 90/90/30 (F5). The skinned rig keeps fingertips outside the palm SDF. | poses / HandRig | Every curled pose | P0 |
| R8 | **Left hand + pairs.** A mirrored hand frame (handedness flag, not a negative scale, so the winding stays correct). Facing mirror rule `[p, −y, −r]`; joint angles are reused as-is. Part ids offset by +8 for hand 2 so touching palms get one shared line. PoseController lays out pairs. | rig, renderer, PoseController | K1–K10 | P4 |
| R9 | **Motion = meaning.** Each entry carries `motion: { emote, required }` (e.g. moutza needs a thrust; beckon is defined by the curl cycle). This depends on the emote delivery. **Emote guard:** the lint rejects any emote or pose transition that goes from an open palm to a fist through a tucked thumb (the Signal for Help, I8; for example `four` → pressed thumbs A6, palm to camera), and, outside the Rude tier, any thrust of a spread palm toward the camera (moutza). Plain Stop → Fist is fine: its thumb ends outside the fingers. | poses ↔ emotes | B3–B5, A4, H6, H7, I2 thrust, I9, J3, 🤌 shake | P3 |
| R10 | **Face/body anchor prop.** A brand-style "face disc" prop (Wardrobe rule: it sits on top and never cuts the outline) with markers chin, cheek, eye_lower, nose, lips, forehead, chest. | stage / wardrobe | L1–L9, wai height | P5 |
| R11 | **3/4 defaults** for gestures aimed at the camera; optionally a slight perspective mode. | config views | B2, J2 | P1 |

## 7. Metadata schema

The schema only adds fields: the rig ignores them, and the current pose contract (`id, label, glyph, hotspot, facing, brief, root, joints`) is unchanged.

```js
export default {
  id: 'ok-ring', label: 'OK', glyph: '👌', unicode: 'U+1F44C',
  collections: ['cultural', 'emoji'],          // one pose, many collections (shared with the Emoji/Sign deliveries)
  hotspot: 'thumb_tip', facing: 'side', brief: '…',
  root: [0, 80, 0], joints: { /* … */ },
  shape: 'T:touch(I) I:o M:x R:x P:x',        // §3 codes; the R5 classifier must reproduce it
  contacts: [['thumb_tip', 'index_pad']],     // R2: re-solvable
  motion: null,                               // or { emote: 'beckon-finger', required: true }
  needs: [],                                  // 'left-hand' | 'face' | 'body' | 'ground' | 'other-person'
  culture: {
    tier: 'everyday',                         // everyday | rude | political | greeting | reference | watchlist
    sensitivity: 'context',                   // neutral | context | offensive | sacred (worst reading shown by default)
    flags: ['hate-coopted'],                  // political | hate-coopted | hate | legal
    readings: [
      { meaning: 'okay, all good', regions: ['*'], kind: 'neutral' },
      { meaning: 'zero, worthless', regions: ['FR', 'TN'], kind: 'context' },
      { meaning: 'three', regions: ['CN'], kind: 'neutral' },
      { meaning: 'money (a coin)', regions: ['JP'], kind: 'neutral', when: { toViewer: ['thumb', 'tips'] } },  // palm up in practice
      { meaning: 'vulgar insult', regions: ['TR', 'TN', 'GR', 'BR', 'M49:145', 'M49:419'], kind: 'offensive' },
      { meaning: 'vitarka mudra (teaching)', communities: ['buddhist'], kind: 'sacred', when: { toViewer: ['palm'], fingers: ['up'] } },
      { meaning: '"white power" (co-opted 2017→, minority use)', communities: ['online-far-right'], kind: 'hate-coopted',
        source: 'https://www.adl.org/resources/hate-symbol/okay-hand-gesture' },
    ],
    lookalikes: ['vitarka-mudra', 'jnana-mudra'],   // review: the wolf salute is not an OK lookalike (thumb on M+R, I+P up)
    sources: [{ url: 'https://en.wikipedia.org/wiki/OK_gesture', accessed: '2026-10-23' }],
    reviewed: { by: [], date: null },          // a sacred, political or hate-flagged reading needs a named reviewer
  },
};
```

- `regions`: ISO 3166-1 alpha-2, plus UN M49 for macro-regions (`M49:419` Latin America, `M49:145` Western Asia, `M49:011` Western Africa). `communities` are free tags (`deaf-asl`, `buddhist`, `scouting`, `metal`, `online`). Flags are never used: gestures follow cultures, not states.
- `when` uses R4's classes plus `motion` and `target: 'viewer'`. A reading without `when` always applies.
- The **watchlist** (`src/poses/cultural/watchlist.js`) holds only signatures and readings: no `joints`, no `root`, never imported by the picker.

## 8. UI: surfacing meaning and warnings

| Surface | Behaviour |
|---|---|
| Picker tile | Glyph + label. One corner badge per worst reading: none (neutral), outline ring (context), tangerine dot (offensive), cobalt dot (sacred lookalike). Polish pink stays reserved for the hotspot. |
| Meaning card (tap or hover "i") | The primary meaning first, then grouped readings: **Also means**, **Careful in** (offensive, with region names), **Sacred** (lookalikes), **Co-opted** (with source and date). Footer: "Meanings vary by person and context", plus sources. Text only, no national flags. |
| Live facing | The card and badge re-evaluate `when` on every settle (R4). Example: orbiting Peace until the back faces the viewer swaps the badge to tangerine with the line "Insult in UK, IE, AU, NZ, ZA". |
| Locale emphasis | The region from `navigator.language` (e.g. `el-GR`) moves the matching readings to the top. It never blocks and never uses geo-IP. |
| Filters | `Rude` (default **off** in public or product contexts, **on** in the editor), `Political` (off by default), `Reference` (sacred, shown only in the meaning card and docs). |
| Editor lookalike banner | The R5 classifier runs on every change. A match against the catalog shows "Reads as: …". A match against the **watchlist** shows a blocking banner ("Matches the wolf salute, Grey Wolves, banned in AT") and requires a rename plus an acknowledgement before export. |
| Repo lint | `node scripts/lint-poses.mjs`: every pose has `culture`, no pose matches a watchlist signature, and sacred, political or hate-flagged readings have `reviewed.by`. |
| Agent states | Product agent poses (Point, Tap, Open, Wave, Grab, Thumb, Walk, Crawl) can never be `rude`, `political` or `reference`. Optional `localeOverrides` (e.g. Thumb → Open for `fa`, `ps`) (Q5). |

## 9. Inclusion rules

| Category | Examples | Rule |
|---|---|---|
| Everyday, regionally variable | 👍, OK, ✌️, 🤞, L, finger gun, counting | **Include.** Every reading listed; facing warnings. |
| Regional insults | V palm-in, moutza thrust, fig, palm-up beckon, horns aimed at someone | **Include, tier `rude`**, the same as the launch 🖕. Never used as agent states. |
| Greetings with religious roots | namaste/añjali, wai, gassho | **Include as greetings** (P4), labelled "religious roots". No costumes, no comic emotes. |
| Sacred practice and iconography | mudras (abhaya, varada, vitarka, jnana, dhyana, dharmachakra, bhumisparsha, karana), tawhid, priestly blessing, Latin and Orthodox benedictions | **Reference only.** Data exists so lookalike shapes can say "also the X mudra". Never playable, never in cursor mode, never costumed (Wardrobe off), never animated, never an error or loading state. A playable set needs a practitioner reviewer (Q4). Real-world signal: Sri Lanka deported a tourist over a Buddha tattoo in 2014 ([Al Jazeera](https://www.aljazeera.com/news/2014/4/23/sri-lanka-to-expel-tourist-with-buddha-tattoo)). |
| Amulets and symbols | hamsa 🪬 | Optional "symbols" group with no costume (Q7). |
| Protest and solidarity | raised fist, three-finger salute, HK five, Rabia | Fist ships (launch) with a political reading. Three-finger salute: owner call; it is also the Scout sign. HK five and Rabia appear **only as readings** on Open-five and Four. |
| Nationalist identity salutes | Serbian three-finger, wolf salute | Serbian: a reading on E2 only, never a named pose. Wolf: **watchlist**. |
| Dominant-benign with a minority hate co-option | OK, raised index (tawhid / ISIS) | **Include under the dominant meaning.** Show the co-opted reading with its source (ADL: "most uses are innocent"). Brand content must never pair them with coded text or numbers (WP, 88, 14). |
| Primary-meaning extremist | Kühnengruß, wolf salute, Klan "K", 88 hand sign ([ADL](https://www.adl.org/resources/hate-symbol/88-hand-sign); rare, shape not described, so it needs a signature from an image source), quenelle and Roman salute (arm, out of scope) | **Never authored.** Watchlist signatures only. Benign lookalikes that share a signature (silent fox / kitsune, F6) are not authored either; the banner names both readings. Re-check the ADL list quarterly ([ADL list summary](https://en.wikipedia.org/wiki/List_of_symbols_designated_by_the_ADL_as_hate_symbols)). |
| Safety signals | Signal for Help (I8) | **Reference only.** Never an emote, transition, idle or loading loop (R9 guard), so the brand never dilutes or fakes a distress signal. |
| Gang readings of benign shapes | shaka (NZ Mongrel Mob), finger gun | **Include under the main meaning**; show the reading in the meaning card. |

## 10. Phased plan

| Phase | Ships | Depends on | Why this order |
|---|---|---|---|
| **P0** (with the pose pass) | `culture` metadata on the 8 launch poses (§2); facing rule on Peace; Rude tier on 🖕; meaning card (static); R4, R7 | nothing new | Launch poses ship now and several of them (Peace, Horns, Pinched, Stop) already carry regional or sacred-lookalike readings. Cheapest, highest exposure. |
| **P1** Cultural v1 | 16 drafts that read or nearly read: thumbs-up/down, thumb-point, finger-gun, loser-l, ily, vulcan, three-thumb, corna-down, pinky-up, hook-nine, open-five, four, v-palm-in, shaka, crossed-fingers (15 + 1 partial); the counting sub-set; watchlist (incl. F6 lookalike text) + R5 detector + lint; R11 | the editor (in progress) | No rig change. Covers about two thirds of the one-hand static inventory. |
| **P2** Thumb contact | ok-ring, small-amount, finger heart, three-up (Scout / 3-finger), fig, CN 7, pressed thumbs, two fingers together; re-tuned thumbs on Fist, Peace, Horns, Pinched | R1 (brand decision), R2, R3, R6 | The single biggest unlock. It also improves four launch poses. |
| **P3** Motion | Both beckons, finger wag, so-so, moutza thrust, money rub, 🤌 shake, hitchhike, wave variants (ES "come back"), snap; wanker only if Q2 allows; R9 emote guard (Signal for Help) ships before the first emote | emote system (parallel delivery), R9 | Meaning is carried by motion. Reuses P1/P2 key poses. |
| **P4** Two hands | namaste/añjali, wai (abstract heights), gassho, heart hands, baoquan, CN 10, air quotes, "whatever" W; Merkel-Raute under Political | R8 | Larger rig and renderer change. |
| **P5** Face (optional) | Italian face gestures, loser-on-forehead, shush, "me", cuckoo, neck flick (throat slash only under Rude) | R10 | Changes the brand language (a face appears). Owner decision. |

## 11. Open questions

1. **Thumb proportions (R1):** lengthen the thumb (it closes OK, Scout and fig, and improves Fist and Peace) at the cost of a less stubby canonical thumb? Or keep the brand thumb and accept "cartoon contacts" (thumb on the fingertips, OK drawn as a loose curl)?
2. **Rude filter default** in product UI vs the pose editor. Is 🖕 visible by default today? Does Rude also cover sexual mimes (wanker J3), or are those excluded outright?
3. **Political entries:** ship the three-finger salute (it is also the Scout sign) under the political tier, or show it only as a reading? Who signs off on political readings?
4. **Sacred set:** reference-only (recommended) or excluded entirely from v1? Is there a practitioner reviewer for any future playable mudra set?
5. **Agent verbs per locale:** should Thumb ("done") swap to Open or a check mark for `fa` / `ps` / `ar-IQ` / `el` users, or is the global UI convention enough?
6. **Region signal:** is `navigator.language` alone acceptable (no geo-IP)?
7. **Hamsa:** a "symbols" group, or out?
8. **Overlaps with the Sign and Emoji deliveries** (ILY, ASL L/Y/W/F/B, 👍 👌 🤞 🫰 🖖 🤏 🪬): agree on one shared shape registry and pose ids so a pose lives once and is tagged into several collections.
9. **Sources:** several regional claims rest on travel journalism or thin sources: thumbs-up in AF/IQ/GR/Sardinia/W. Africa, the JP reading of the palm-up beckon, the CN "dead" reading of a bent index, KW evil eye (OK). Crossed fingers in VN is "rude" on Wikipedia and "obscene" in Matador. The NG open palm is now backed by Wikipedia (Hausa speakers, not all of NG). Before shipping a `Careful in` line, confirm it with a native reviewer, or show these readings as "reported".

---

## Appendix A: draft pose data (draft, unverified)

Conventions as in `docs/ARCHITECTURE.md`. Omitted joints stay at bind. Checked only on the rigid capsule rig (`?rig=capsule`, no outline). Several thumb values sit at joint limits (`thumb_cmc` spread −40 and twist −70, `thumb_mcp` twist −30, `thumb_ip` flex −25) because the solver was reach-limited (F4). Review: every value below is inside `JOINT_LIMITS`, all flex/spread signs match the conventions, and every `root` puts the stated side toward the camera (checked numerically with `facingToQuaternion`).

```js
// thumbs-up — draft, unverified
{ id: 'thumbs-up', facing: 'palm', hotspot: 'thumb_tip', root: [0, 160, 90],
  joints: { thumb_cmc: [10, 35, 0], thumb_mcp: [0, 0, 0], thumb_ip: [-10, 0, 0], index_mcp: [90, -4, 0], index_pip: [90, 0, 0], index_dip: [30, 0, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// thumbs-down — draft, unverified
{ id: 'thumbs-down', facing: 'palm', hotspot: 'thumb_tip', root: [0, 160, -90],
  joints: { thumb_cmc: [10, 35, 0], thumb_mcp: [0, 0, 0], thumb_ip: [-10, 0, 0], index_mcp: [90, -4, 0], index_pip: [90, 0, 0], index_dip: [30, 0, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// thumb-point — draft, unverified
{ id: 'thumb-point', facing: 'palm', hotspot: 'thumb_tip', root: [0, 160, 0],
  joints: { thumb_cmc: [10, 35, 0], thumb_mcp: [0, 0, 0], thumb_ip: [-10, 0, 0], index_mcp: [90, -4, 0], index_pip: [90, 0, 0], index_dip: [30, 0, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// finger-gun — draft, unverified
{ id: 'finger-gun', facing: 'back', hotspot: 'index_tip', root: [0, -40, -90],
  joints: { thumb_cmc: [0, 40, 0], thumb_mcp: [0, 0, 0], thumb_ip: [0, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// loser-l — draft, unverified
{ id: 'loser-l', facing: 'palm', hotspot: 'index_tip', root: [0, 180, 0],
  joints: { thumb_cmc: [0, 47, 0], thumb_mcp: [0, 0, 0], thumb_ip: [0, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// ily — draft, unverified
{ id: 'ily', facing: 'palm', hotspot: 'index_tip', root: [0, 180, 0],
  joints: { thumb_cmc: [0, 30, 0], thumb_mcp: [0, 0, 0], thumb_ip: [0, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0] } },
// vulcan — draft, unverified
{ id: 'vulcan', facing: 'palm', hotspot: 'middle_tip', root: [0, 180, 0],
  joints: { thumb_cmc: [0, 15, 0], thumb_mcp: [0, 0, 0], thumb_ip: [0, 0, 0], index_mcp: [0, 2, 0], middle_mcp: [0, 8, 0], ring_mcp: [0, -5, 0], pinky_mcp: [0, 2, 0] } },
// three-thumb — draft, unverified
{ id: 'three-thumb', facing: 'palm', hotspot: 'index_tip', root: [0, 180, 0],
  joints: { thumb_cmc: [0, 15, 0], thumb_mcp: [0, 0, 0], thumb_ip: [0, 0, 0], index_mcp: [0, -4, 0], middle_mcp: [0, -4, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// corna-down — draft, unverified
{ id: 'corna-down', facing: 'back', hotspot: 'index_tip', root: [0, 0, 150],
  joints: { thumb_cmc: [52, -29, -70], thumb_mcp: [32, 0, -30], thumb_ip: [-7, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [0, 12, 0] } },
// pinky-up — draft, unverified
{ id: 'pinky-up', facing: 'back', hotspot: 'pinky_tip', root: [0, 0, 0],
  joints: { thumb_cmc: [48, -16, -70], thumb_mcp: [26, 0, -30], thumb_ip: [-13, 0, 0], index_mcp: [90, -4, 0], index_pip: [90, 0, 0], index_dip: [30, 0, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [0, 12, 0] } },
// hook-nine — draft, unverified
{ id: 'hook-nine', facing: 'side', hotspot: 'index_pip_knuckle', root: [0, -60, 0],
  joints: { thumb_cmc: [48, -16, -70], thumb_mcp: [26, 0, -30], thumb_ip: [-13, 0, 0], index_mcp: [10, -8, 0], index_pip: [95, 0, 0], index_dip: [60, 0, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// open-five — draft, unverified
{ id: 'open-five', facing: 'palm', hotspot: 'palm_center', root: [0, 180, 0],
  joints: { thumb_cmc: [0, 25, 0], thumb_mcp: [0, 0, 0], thumb_ip: [0, 0, 0], index_mcp: [0, 6, 0], middle_mcp: [0, 1, 0], ring_mcp: [0, -3, 0], pinky_mcp: [0, -6, 0] } },
// four — draft, unverified
{ id: 'four', facing: 'palm', hotspot: 'middle_tip', root: [0, 180, 0],
  joints: { thumb_cmc: [31, -40, -70], thumb_mcp: [35, 0, -30], thumb_ip: [-11, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [0, -2, 0], ring_mcp: [0, 5, 0], pinky_mcp: [0, 12, 0] } },
// v-palm-in — draft, unverified
{ id: 'v-palm-in', facing: 'back', hotspot: 'index_tip', root: [0, 0, 0],
  joints: { thumb_cmc: [36, -40, -70], thumb_mcp: [43, 0, -30], thumb_ip: [-25, 0, 0], index_mcp: [0, 8, 0], middle_mcp: [0, -10, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// shaka — draft, unverified
{ id: 'shaka', facing: 'back', hotspot: 'pinky_tip', root: [0, 0, 0],
  joints: { thumb_cmc: [0, 40, 0], thumb_mcp: [0, 0, 0], thumb_ip: [0, 0, 0], index_mcp: [90, -4, 0], index_pip: [90, 0, 0], index_dip: [30, 0, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [0, -2, 0] } },
// crossed-fingers — draft, unverified
{ id: 'crossed-fingers', facing: 'back', hotspot: 'middle_tip', root: [0, -35, 0],
  joints: { thumb_cmc: [48, -16, -70], thumb_mcp: [26, 0, -30], thumb_ip: [-13, 0, 0], index_mcp: [20, -14, 0], middle_mcp: [-12, 24, -15], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// hamsa — draft, unverified
{ id: 'hamsa', facing: 'palm', hotspot: 'palm_center', root: [0, 180, 0],
  joints: { thumb_cmc: [0, -20, 0], thumb_mcp: [0, 0, 0], thumb_ip: [0, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [0, -2, 0], ring_mcp: [0, 5, 0], pinky_mcp: [0, -8, 0] } },
// three-up — draft, unverified
{ id: 'three-up', facing: 'palm', hotspot: 'middle_tip', root: [0, 180, 0],
  joints: { thumb_cmc: [32, -40, -70], thumb_mcp: [57, 0, -30], thumb_ip: [-25, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [0, -2, 0], ring_mcp: [0, 5, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// ok-ring — draft, unverified
{ id: 'ok-ring', facing: 'side', hotspot: 'thumb_tip', root: [0, 80, 0],
  joints: { thumb_cmc: [43, -31, 0], thumb_mcp: [-24, 0, 13], thumb_ip: [-20, 0, 0], index_mcp: [70, -4, 0], index_pip: [80, 0, 0], index_dip: [40, 0, 0], middle_mcp: [0, 2, 0], ring_mcp: [0, -2, 0], pinky_mcp: [0, -4, 0] } },
// small-amount — draft, unverified
{ id: 'small-amount', facing: 'side', hotspot: 'thumb_tip', root: [0, 100, 0],
  joints: { thumb_cmc: [43, -31, 0], thumb_mcp: [-24, 0, 13], thumb_ip: [-20, 0, 0], index_mcp: [60, -6, 0], index_pip: [60, 0, 0], index_dip: [30, 0, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// fig — draft, unverified
{ id: 'fig', facing: 'palm', hotspot: 'thumb_tip', root: [0, 160, 0],
  joints: { thumb_cmc: [34, -5, -53], thumb_mcp: [31, 0, -11], thumb_ip: [41, 0, 0], index_mcp: [90, -8, 0], index_pip: [90, 0, 0], index_dip: [30, 0, 0], middle_mcp: [90, 3, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
// point-at-you — draft, unverified
{ id: 'point-at-you', facing: 'back', hotspot: 'index_tip', root: [60, -25, 180],
  joints: { thumb_cmc: [48, -16, -70], thumb_mcp: [26, 0, -30], thumb_ip: [-13, 0, 0], index_mcp: [0, -8, 0], middle_mcp: [90, -1, 0], middle_pip: [90, 0, 0], middle_dip: [30, 0, 0], ring_mcp: [90, 3, 0], ring_pip: [90, 0, 0], ring_dip: [30, 0, 0], pinky_mcp: [90, 6, 0], pinky_pip: [90, 0, 0], pinky_dip: [30, 0, 0] } },
```

## Appendix B: method

- Angles drafted from presets (§5), then thumbs fitted with a scratch solver: coordinate descent over `thumb_cmc` f/s/t, `thumb_mcp` f/t and `thumb_ip` f inside `JOINT_LIMITS`, minimizing the marker-to-target distance plus palm (rounded-box SDF) and finger-capsule penetration. Reach tests reused the same solver on copies of `spec.js` with modified `THUMB_SPEC` and limits (repo untouched).
- Readability checked on the capsule rig with `scripts/shot.mjs --query "rig=capsule&hotspot=0" --eval …`. Sheets: `shots/research-cultural/b1` (16 poses), `b2` (16), `b3` (OK variants, 3/4 views), `b4` (back-facing V, shaka, thumb point). There is no outline in these shots, so the renderer findings (R6) are predictions.

## Appendix C: sources

Hate and extremism: [ADL, OK gesture](https://www.adl.org/resources/hate-symbol/okay-hand-gesture) · [ADL, Klan hand sign](https://www.adl.org/resources/hate-symbol/ku-klux-klan-hand-sign) · [ADL, 88 hand sign](https://www.adl.org/resources/hate-symbol/88-hand-sign) · [ADL, tawhid](https://extremismterms.adl.org/glossary/tawhid-emoji) (redirects since; entry not shown) · [Kühnengruß (de.wikipedia)](https://de.wikipedia.org/wiki/K%C3%BChnengru%C3%9F) · [Quenelle](https://en.wikipedia.org/wiki/Quenelle_(gesture)) · [ADL list summary](https://en.wikipedia.org/wiki/List_of_symbols_designated_by_the_ADL_as_hate_symbols) · [Kühnengruß (L-IZ)](https://www.l-iz.de/leben/gesellschaft/2016/04/staatsschutz-will-wegen-kuehnengruss-ermitteln-133300) · [Wolf salute](https://en.wikipedia.org/wiki/Wolf_salute) · [Euronews, silent fox](https://www.euronews.com/culture/2024/07/19/german-city-of-bremen-bans-the-silent-fox-gesture-over-links-with-far-right-turkish-group) · [iMediaEthics, BBC correction](https://www.imediaethics.org/bbc-called-muslim-gesture-an-isis-salute/)

Gesture meanings: [OK gesture](https://en.wikipedia.org/wiki/OK_gesture) · [Thumb signal](https://en.wikipedia.org/wiki/Thumb_signal) · [V sign](https://en.wikipedia.org/wiki/V_sign) · [Mountza](https://en.wikipedia.org/wiki/Mountza) · [Fig sign](https://en.wikipedia.org/wiki/Fig_sign) · [Sign of the horns](https://en.wikipedia.org/wiki/Sign_of_the_horns) · [Che vuoi?](https://en.wikipedia.org/wiki/Che_vuoi%3F) · [Unicode pinched-fingers proposal](https://www.unicode.org/L2/L2019/19159-pinched-fingers-emoji.pdf) · [Loser](https://en.wikipedia.org/wiki/Loser_(hand_gesture)) · [Index finger](https://en.wikipedia.org/wiki/Index_finger) · [Raised fist](https://en.wikipedia.org/wiki/Raised_fist) · [Finger heart](https://en.wikipedia.org/wiki/Finger_heart) · [Emojipedia 🫰](https://emojipedia.org/%F0%9F%AB%B0) · [Chinese number gestures](https://en.wikipedia.org/wiki/Chinese_number_gestures) · [Scout sign](https://en.wikipedia.org/wiki/Scout_sign_and_salute) · [Three-finger salute (pro-democracy)](https://en.wikipedia.org/wiki/Three-finger_salute_(pro-democracy)) · [LMU Asia Media](https://asiamedia.lmu.edu/2021/03/05/asia-how-the-hunger-games-salute-became-a-symbol-of-solidarity-across-recent-protests/) · [Serbian salute](https://en.wikipedia.org/wiki/Three-finger_salute_(Serbian)) · [Rabia (The New Arab)](https://www.newarab.com/news/muslim-brotherhoods-rabaa-sign-now-illegal-egypt) · [Five Demands](https://en.wikipedia.org/wiki/Five_Demands,_Not_One_Less) · [Shaka (Hawaii Magazine)](https://www.hawaiimagazine.com/the-origin-stories-behind-hawaiis-iconic-shaka/) · [Vulcan salute (StarTrek.com)](https://www.startrek.com/news/live-long-and-prosper-jewish-history-month) · [ILY (Lifeprint)](https://lifeprint.com/asl101/topics/ily.htm) · [Japanese gestures (L&L)](https://www.listenandlearnusa.com/blog/japanese-hand-gestures/) · [Munari / de Jorio (Marginalian)](https://www.themarginalian.org/2012/12/13/bruno-munari-speak-italian-gestures/) · [Wai](https://en.wikipedia.org/wiki/Wai_(gesture)) · [Hamsa (MyJewishLearning)](https://www.myjewishlearning.com/article/hamsa/) · [U+1FAAC](https://codepoints.net/U+1FAAC) · [List of gestures](https://en.wikipedia.org/wiki/List_of_gestures) (completeness checklist) · [Shaka sign](https://en.wikipedia.org/wiki/Shaka_sign) · [Crossed fingers](https://en.wikipedia.org/wiki/Crossed_fingers) · [Beckoning sign](https://en.wikipedia.org/wiki/Beckoning_sign) · [Signal for Help](https://en.wikipedia.org/wiki/Signal_for_Help) · [Emojipedia 🤌](https://emojipedia.org/pinched-fingers) · [Unicode emoji-test.txt](https://unicode.org/Public/emoji/latest/emoji-test.txt) (names and versions) · [Tokyo Weekender, JP gestures](https://www.tokyoweekender.com/2017/11/the-almost-complete-guide-to-japanese-gestures-body-language-and-their-meanings/) · [Fun Japan](https://www.fun-japan.jp/en/articles/13778) · [Boing Boing, BABYMETAL](https://boingboing.net/2015/09/23/babymetal-rock-band.html) · [Japanese with Anime, fox sign](https://www.japanesewithanime.com/2021/05/fox-sign.html)

Sacred: [Lion's Roar, mudras](https://lionsroar.com/a-guide-to-buddhist-mudras/) · [Tricycle, mudra](https://tricycle.org/magazine/mudra/) · [Mudra](https://en.wikipedia.org/wiki/Mudra) · [Dance mudras (Bharatanatyam, 28 single-hand hastas)](https://en.wikipedia.org/wiki/List_of_mudras_(dance)) · [Orthodox blessing hand](https://russianicon.com/hand-gestures-orthodox-icons/) · [Al Jazeera, Sri Lanka 2014](https://www.aljazeera.com/news/2014/4/23/sri-lanka-to-expel-tourist-with-buddha-tattoo)

Travel and etiquette (lower confidence, see Q9): [Wikivoyage, Gestures](https://en.wikivoyage.org/wiki/Gestures) · [SmarterTravel](https://www.smartertravel.com/10-innocent-gestures-you-shouldnt-use-overseas/) · [Business Insider](https://www.businessinsider.nl/hand-gestures-offensive-different-countries-2018-6/) · [Reader's Digest AU](https://www.readersdigest.com.au/culture/9-common-hand-gestures-that-are-considered-rude-around-the-world) · [Matador](https://matadornetwork.com/read/hand-signs-meaning/) · [Islands, Greece](https://www.islands.com/1585060/raising-hand-wave-hello-offensive-greece-greek-local-dirty-look/) · [Flight-delayed, Nigeria](https://www.flight-delayed.com/en-gb/blog/2015/10/02/hand-gestures-you-should-better-not-use-in-foreign-countries)

## Review notes

Independent fact-check and edit, 2026-10-23. Sources were re-fetched where reachable. The pose data was checked numerically against `spec.js` / `skeleton.js` (joint limits, facing vectors, marker distances) and 4 drafts were re-rendered on the capsule rig (thumb-point, v-palm-in, shaka, ok-ring).

**Corrected**

| Where | Was | Now (source) |
|---|---|---|
| Summary, F4 | "OK cannot close" | The draft OK does close tip-to-pad (0.5 u) by over-curling the index (70/80/40 puts the pad at 42 u). Only a round, open ring misses (51–58 u). The thumb-over-fist target was re-measured at ~48–50 u for index/middle, so the range is now ~48–59 u. |
| Summary | V insult in UK, IE, AU, NZ | + South Africa ([V sign](https://en.wikipedia.org/wiki/V_sign)) |
| Summary, F7, §5 | thumb-point "inferred" | Rendered in review: reads. "16 poses (15 read, 1 inferred)" restated as 15 read + 1 partial (crossed fingers). |
| §2 Fist | IWW 1917 | IWW from 1913 (Haywood, Paterson strike) ([Raised fist](https://en.wikipedia.org/wiki/Raised_fist)); fist = 0 (northern CN) or 10 |
| §2 Call Me | "the name comes from Lippy Espinda" | Neither source says that: Espinda popularized the sign (1960s TV ads) and the word's origin is uncertain. Added the NZ Mongrel Mob gang reading ([Shaka sign](https://en.wikipedia.org/wiki/Shaka_sign)). |
| §2 Horns, F2 | Cuckold in "IT, ES, PT and Latin America" | IT, ES, PT, GR, CO, MX (Wikipedia's "such as" list) + BR (Matador). Added "Horns Down", the anti-UT Austin taunt that collides with F2. |
| §2 Pinched | internet "chef's kiss" | Not in Wikipedia or Emojipedia; replaced by the sexual slang reading Emojipedia lists. Northern CN 7 also covers all five tips (= 🤌). |
| §2 Pointer, B1 | ADL tawhid link | The link redirects to a glossary page without the entry. Re-sourced to Wikipedia (Index finger, List of gestures). |
| A1 | JP thumb = man (L&L) | L&L doesn't say this; re-sourced to Tokyo Weekender and Fun Japan. Scuba "ascend" re-cited to Thumb signal. |
| A3 | facing "side" | The draft root [0,160,0] is palm 3/4 with the thumb pointing sideways. |
| A5 Fig | TR "you get nothing" | TR: obscene, = middle finger; "you get nothing" is the RU/UA/BY refusal. Added ID/JP (sex), ES *higa* amulets, IT (obsolete). |
| B2 | rude in "much of Asia and Africa" (Wikivoyage) | Wikivoyage says "many cultures" and names no region |
| B3 | rude in KR and JP | KR: palm-up beckon (RD). JP rests on one book cited by Wikipedia and is marked "reported". |
| B4 | source RD | RD doesn't cover it; re-sourced (List of gestures, Beckoning sign); "go away" misreading marked anecdotal |
| D4 | VN "obscene" | Wikipedia: rude; Matador: obscene when aimed. Added CN one-hand 10, and the "lying" reading in DE/SE/LV. |
| D5 | popularized in the 2010s | Dates to 1990s KR; spread through K-pop from 2011 |
| E2, E4 | Kühnengruß "banned at German assemblies" | The source reports a Saxony prosecutors' view and an investigation; its status under §86a StGB is disputed (de.wikipedia). Added the shape (arm extended, 3 digits spread as "W") and its 1970s origin. |
| F4 | karana "expels evil and demons" (Lion's Roar) | Lion's Roar: "warding off obstacles and negativity"; "expel demons" is from the Sign of the horns article |
| H1 | FR zero; no CN | + TN zero, CN 3, IT "the ring" (precision), JP money is palm-up. Schema example updated. The lookalike `wolf-salute` was replaced: the shapes don't match. |
| I2, §2 Stop | NG "weak sources"; AM/IQ uncited | Now cited to [Mountza](https://en.wikipedia.org/wiki/Mountza) (Hausa speakers, not all of NG). Added the MX/PA, BR and ES football readings. |
| I7 | criminalized 2016 | Jan 2016 cabinet decision, up to 5 years in prison |
| Counting | "in Guangdong and HK the C1 shape means 7" | Unsupported. The source says coastal southern 7 is the L pointing down (C3), 8 is T+I+M, 0 is a closed ring; Taiwan 9 = T+I+M+R. Added a 0 row and one-hand 10 (D4). |
| R6 | hole ≥ 2 × stroke "or the ink fills it" | Restated with the stroke/2-per-side arithmetic: it fills below 1 × stroke; 2 × stroke keeps a 6 u hole |

**Added in review (12 entries, 68 → 80):** A6 pressed thumbs, D7 two fingers together, F6 silent fox / kitsune (benign twin of the wolf salute: the watchlist detector will flag it, so the banner must name both readings), I8 Signal for Help (new `safety signal` class and the R9 emote guard: `four` → thumb-tucked fist is exactly this signal), I9 so-so, J3 wanker gesture, K12 Merkel-Raute, K13 "whatever" W, K14 quenelle (watchlist), L10 cuckoo, L11 throat slash, L12 neck flick. The completeness check used Wikipedia's [List of gestures](https://en.wikipedia.org/wiki/List_of_gestures). There is no single authoritative catalogue of cultural gestures.

**Verified as written:** Unicode names, codepoints and versions for every glyph (against `emoji-test.txt`), V-for-Victory (Jan 1941, BBC), OK white-power hoax (2017) and ADL "mostly innocuous", Klan "K" shape, wolf salute (AT 2019, Demiral 2 matches), the Bremen silent-fox phase-out (2024), Serbian salute, three-finger salute (TH banned, MM arrests ordered, HK 2014), the Scout sign (1908), Loser (*Ace Ventura*, 1994), Israeli middle-finger pointing, Sindh *bunda*, chin flick IT/AR, Malay/Javanese thumb pointing, BBC "IS salute" correction (Aug 2019), Wai height, mudra descriptions, the pinched-fingers proposal number (L2/19-159). Every Appendix A value is inside `JOINT_LIMITS`; signs and facings match the conventions. F5 (the fist brief's tip sits 6 u inside the palm, while 90/90/30 rests on it) is confirmed numerically. The R8 mirror rule `[p, −y, −r]` is correct for an X-reflection.

**Still uncertain:** the thumbs-up insult outside IR (travel sources only); KW evil eye (one cited source); the JP palm-up beckon; the CN "dead" bent index; the 88 hand sign's shape (ADL doesn't describe it, so no signature can be written yet); whether FR banned the wolf salute gesture or only dissolved the Grey Wolves (Euronews says FR "followed" AT); the solver gap figures in F4/R1 (not re-run, only the target distances were re-measured); and crossed-fingers interpenetration (~0.7 u at the crossing on the capsules).
