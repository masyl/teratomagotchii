# Pose tags and descriptions

Every pose file carries `tags` and a `description` (see "Poses" in `ARCHITECTURE.md`). The details
overlay over the main view shows both, and the pose editor's Copy JSON keeps them.

- **tags**: 4–8 lowercase words from the vocabulary below (kebab-case for two words), in this order:
  meaning, product use, mood, region, pack, flag. Add a word here, with its definition, before a
  pose uses it.
- **description**: one plain sentence of at most 120 characters: what the gesture means or does,
  with the regional reading when it matters. No marketing.
- Meanings, regions and flags come from the research: `research/collections/cultural.md` (§2 for
  the launch poses, §4 by shape family) and `research/collections/emojis.md`.

## Vocabulary

### Meaning: what the gesture says

| Tag | Means |
| --- | --- |
| `greeting` | hello, a welcome |
| `farewell` | goodbye |
| `approval` | yes, good, agreed, "you got it" |
| `disapproval` | no, bad, rejected |
| `insult` | offends whoever it is aimed at |
| `pointing` | shows a direction, a thing or a person |
| `stop` | halt; in an interface, block or not allowed |
| `counting` | shows a number |
| `peace` | peace |
| `victory` | a win |
| `love` | affection; a partner or lover |
| `luck` | wishes good luck or wards off bad luck |
| `solidarity` | unity, strength, resistance |
| `protest` | a sign used at political demonstrations |
| `salute` | a set greeting or pledge sign (Scout, Star Trek) |
| `promise` | a pledge |
| `question` | "what?", "what do you mean?" |
| `ask` | asking for something: a turn to speak, a thing, help |
| `offer` | giving or showing something |
| `call` | "call me", a phone |
| `deal` | a handshake, an agreement |
| `punch` | a hit, or a fist bump |
| `music` | rock and metal crowds |
| `celebration` | cheering, a high five |
| `small` | a tiny amount: "just a little", "this close" |
| `drop` | letting something fall or settle: drop it, calm down, "about this high" |
| `unsure` | undecided, so-so, maybe |
| `fingerspelling` | a letter of a manual alphabet (ASL fingerspelling), not a word or gesture |
| `letter` | a letter of a manual alphabet |
| `color` | names a colour (ASL BLUE, YELLOW) |
| `food` | food or drink, or asking for it (ASL MILK) |
| `place` | a place, or asks where something is (ASL WHERE, BATHROOM) |

### Product use: what it can stand for in an interface

| Tag | Use |
| --- | --- |
| `cursor` | reads as a pointer, a fingertip as its hotspot |
| `select` | click, pick, choose |
| `grab` | open hand or closed fist: grab, drag, pan |
| `wait` | hold on, one moment, busy |
| `done` | task complete, success |
| `like` | a positive reaction |
| `dislike` | a negative reaction |
| `cancel` | dismiss, reject |
| `next` | forward, continue, this way |
| `up` | see above, scroll up |
| `down` | see below, scroll down |
| `attention` | look here, a mention, an alert |
| `contact` | get in touch, call, support |
| `back` | go back, previous, return |
| `moving` | the sign moves: its `motion` emote plays after the pose is chosen (a still shows only its start) |

### Mood

| Tag | Mood |
| --- | --- |
| `friendly` | warm, open |
| `playful` | light, joking |
| `calm` | matter-of-fact, no strong feeling |
| `emphatic` | insistent, making a point |
| `defiant` | standing up to someone or something |
| `hostile` | aggressive, meant to offend |
| `mocking` | teasing or taunting |

### Region and community: only where a reading is local

| Tag | Where |
| --- | --- |
| `us` | United States |
| `uk` | United Kingdom (and the Commonwealth readings that go with it) |
| `italy` | Italy and the Mediterranean |
| `japan` | Japan |
| `china` | China (counting gestures) |
| `hawaii` | Hawaii |
| `southeast-asia` | Thailand, Myanmar and neighbours |
| `asl` | American Sign Language, the US Deaf community |
| `korea` | South Korea (the finger heart and other K-pop gestures) |
| `europe` | continental Europe (Germany, France, Italy and neighbours) |
| `balkans` | Serbia and the other former Yugoslav states |
| `poland` | Poland |
| `taiwan` | Taiwan (counting gestures) |
| `quebec` | Québec (and the francophone Deaf communities near it) |
| `lsq` | Quebec Sign Language (langue des signes québécoise), the Deaf community of Québec; also the LSQ pack |

### Pack

`launch`, `emoji`, `cultural`, `cursor`, `asl-alphabet`: the pose's `pack`, repeated as a tag so the chips show it.
`cursor` (what the hand cursor shows on its own: Pinch & drag) is the product-use word too, listed
once.

`asl-alphabet`: the ASL manual alphabet, letters in the viewer's view (sign entries carry a
`review` status; see `research/collections/sign-language.md`).
`asl-alphabet`: the ASL fingerspelling letters (handshapes drawn for illustration, not the language).
`asl-numbers` (ASL 0–10) and `lsq` (the LSQ letters that differ from ASL; `lsq` is listed once,
under Region and community). Sign entries also carry a `review` status (see
`research/collections/sign-language.md` §7): they are drafts until a Deaf signer reviews them.
`sign-words`: one-handed ASL words shown without a body (Yes, No, Where…), each with its movement
as a hidden emote; drawn for illustration and not yet reviewed by Deaf signers.

### Flags

Listed first and inked in the details overlay. Check them before using a pose in product UI.

| Tag | When |
| --- | --- |
| `rude` | obscene or an insult as it stands (research sensitivity `offensive`) |
| `sensitive` | fine in most places, but offensive, political, sacred or threatening somewhere, aimed at someone, or seen from the other side (research sensitivity `context`, or a facing warning) |

## Flagged poses

| Pose | Flag | Why (`cultural.md`) |
| --- | --- | --- |
| Fuck You | `rude` | obscene almost everywhere (§2) |
| Peace | `sensitive` | palm in, the V is an insult in the UK, IE, AU, NZ and ZA, and orbiting shows the back (§2, D2) |
| Fist | `sensitive` | a political sign of solidarity and resistance (§2, J1) |
| Horns | `sensitive` | aimed at someone, a cuckold insult in IT, ES, PT, GR, CO, MX, BR (§2) |
| Pinched | `sensitive` | an online sexual slang reading (§2) |
| Splayed | `sensitive` | the moutza when pushed at someone (GR and others); HK protest "five demands" (I2) |
| Index up | `sensitive` | the Islamic tawhid finger (sacred), co-opted by ISIS (B1) |
| Point at you | `sensitive` | pointing at people is rude in many cultures (B2) |
| Thumbs up | `sensitive` | an insult in IR, reportedly in AF, IQ, GR, Sardinia and parts of West Africa (A1, F3) |
| Finger gun | `sensitive` | aimed at someone it can read as a threat (C2) |
| Loser L | `sensitive` | a mocking insult in the US (C1) |
| Three-finger salute | `sensitive` | a pro-democracy protest sign, banned in TH, arrests in MM (E1) |
| Horns down | `sensitive` | the "Horns Down" taunt in US college sports (F2) |
| OK hand | `sensitive` | a vulgar insult in TR, BR, GR and parts of the Middle East; a "white power" co-option (H1) |
| Crossed fingers | `sensitive` | rude, obscene when aimed at someone in VN; a hidden lie elsewhere (D4) |
| Hitchhike | `sensitive` | the raised thumb is an insult in IR, reportedly elsewhere too (A4, A1) |
| Reversed V | `rude` | the V with the back of the hand out: an insult in the UK, IE, AU, NZ and ZA (D2) |
| Thumb-first three | `sensitive` | also the Serbian salute, a nationalist sign provocative to Croats, Bosniaks and Kosovar Albanians; spread on an outstretched arm, the Kühnengruß lookalike (E2) |
| OK hand | `sensitive` | a vulgar insult in TR, GR, BR and much of Latin America and the Middle East; co-opted as a "white power" sign (H1) |
| Four | `sensitive` | the Rabia sign in Egypt, banned there since 2016; never animate it into a fist over the tucked thumb (I7, I8) |
| Crossed ten | `sensitive` | crossed fingers are rude in Vietnam when aimed at someone, and a lie when hidden in some countries (D4) |

Noted in the research but not flagged (sensitivity `neutral`): Stop (abhaya mudra lookalike),
Pointer (the tawhid shape, neutral as a cursor), Call Me (a gang salute in NZ), Vulcan salute (from
the priestly blessing), Pinky up (mildly suggestive in Japan), Hook nine ("dead", a thin source).
