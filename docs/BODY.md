# Gotchii's body

The binding contract of the one body that every view shows and that the later gameplay reshapes: how it is stored, how it is asked, how it moves, and who
builds what of the view `real`. Everything built is in `src/body/` (pure: no three.js, no DOM) and, for that view, in `src/views/real/`. What is not built yet
says so. Every decision is provisional until the owner says otherwise. Read with [VIEWS.md](VIEWS.md) (one game, its views) and [DESIGN.md](DESIGN.md).

## 1. The owner's words

### 1.1 Verbatim, 2026-12-24 (typing errors are his)

> in parallel, start work on a super realistic rendering for gotchii. A model that would be the "most detailed and accurate" in full resolution and could even be used for ray-tracing rendering or RTX. it would be the one from which the other representations are down-scaled from. hair and flesh should feel real. this implies a new 3D-Realism view.

> The current Gotchii representation is too cute and symetrical by default. the naked Gotchii should be more jumbled and body parts like eyes and mouth should be under developped by default. The final concept will be that Toma can actually reshape him a little every day... push an eye high on his head, squeeze himmto be taller, shape ears (like playdough with a little more constraints). thos will be the prototype phase after the 3D  realism) He also has extra body parts, hair and orifices than can more around when reshaping. Toma will also cloth him, apply make up, draw with pens or apply kids tatoos. Finally, he will alsonhave the option to accessorize him with jewelery and plug in random small objects on him like a mr. potato head. Tona has a potato head tou, with parts he can use

> one stretchy skin. Orifices can be added or sceales back. Body parts like teeth, bones, eyes, etc are positionned according to coordinates like points on a globle and how deep they are inset. parts can also be outside or inside him on a "gradient". Closer to 100% meaning near the center inside. Closer to 0% mean on the surface.

> He is maleable only when in deep sleep and hot. You need to put him to sleep and under a lamp or use a source of heat source like a hot water bag or hot pad. but as you stretch and shape him he starts waking up.

> he can sleep in any configuration and be awake in any configuration.

On new parts:

> slowly by themselves, and resorb by themselves. The cycle of comming and going parts will be a gameplay element you can learn to affect/control

On the first clay pictures:

> the first image i see are too irregular. The sweet spot we need to target is closer the big sqeeze toys you can buy at dollar stores. A sort of middle ground between those filled with gel and those filled with starch.

On the shapes as they are now (`src/body/first/`), and on the half-open eye:

> Yes, that's it

> Good enough for now. We can tweak it later

### 1.2 What he chose among offered answers

- **A living creature**: real skin, fat, veins and moisture; not a medical specimen, not a silicone sculpture.
- **Small finds up close**: a second tooth under the skin, a bit of nail, a healed surgical scar.
- **Inside out**: a wet pink lining, veined and glistening like the inside of a cheek.
- **The first view**: Gotchii alone, on the desk in lamplight, to be turned and zoomed close. Real time only.
- **The other views** (3D, top-down, LCD) are generated from his shape, so that a moved eye moves everywhere.
- **Limits of shaping**: volume stays the same, only a little per day, resists when far out.
- **Hidden parts** are noticed by flashlight (light through the flesh shows dark shapes) and when he is inside out; not as bumps and not by pressing.
- **Toma changes the depth of a part** a little at a time.
- **Orifices** are opened and sealed by hand.
- **When he wakes while being shaped** he sets as he is.
- **Parts matter gently**: he eats through an open mouth, looks where his eyes point; nothing harms him for good.
- **Small objects** can be put inside through an orifice, and then have a depth like his own parts.
- **First day**: "Barely a face: one eye half open, the other a sealed bulge off to the side, a crooked slit for a mouth, one tooth showing where it shouldn't, uneven hair patches".
- **Best quality** on a recent Mac or PC (his is an Apple M5); phones run the same view with less hair and simpler skin.
- **The first step**: "a body in our own code, no Blender, already built as one stretchy skin with parts placed by globe position and depth, but not reshapeable by hand yet. You get pictures of three undeveloped versions to choose from. Go, and publish it live (the three versions are also on the site as soon as they work, so you can turn them yourself)".

### 1.3 What follows for whoever draws him

- **Shape**: one big soft mass with one skin stretched over it, never lumps joined together. Smooth, full, continuous; a settled weight on a flat base with a soft roll; a few broad swells and dips; an outline drawn in one calm line. What is strange about him is where the parts ended up and how unfinished they are, and the lean of the whole. Parts sit in the mass, with a wide smooth transition.
- **Material**: between gel (squeezed here it swells there, wobbles, comes back at once) and starch (dense, dull, takes a dent and holds it, fills slowly). Taut skin, a little translucent where it is thin, over a dense filling. Living flesh, never rubber or plastic.
- **The three shapes are approved.** Their outline and smoothness stay; a fault may be repaired, a new shape needs his word.
- **This view is realistic and in full resolution**: "one pixel size", the low-colour pixel world and the outline are rules of the other views. No texture, model or picture is taken from anywhere; all of it is made in code, in the browser.
- **Nobody sees Toma.** Two different eye colours and hair as fine as a newborn's, so that he is no portrait. A wet eye reflects a lamp and a window, never a person.
- **The skin colour** is the player's setting and must hold for every tone it offers, and any of the player's own.
- **Whether he feels anything stays open**: no cartoon emotions.

## 2. The recipe

One small JSON is the whole body. `src/body/recipe.js` has its limits (`LIMITS`), `validate(recipe) → [what is wrong]`, `tidy(recipe)` (two digits after the point: that is how it is saved) and `settle(recipe)`.

```js
{
  format: 1,
  name: 'slumps',
  seed: 1107,                       // a whole number: everything random that is drawn on him starts from it
  flesh: { sag, strokes: [ … ], cast: null | { nodes, half, data } },
  parts: [ … ],
  surface: { mottle, veins, moles: [ … ], marks: [ … ] },
  feel: { soft, slow, wobble },      // optional, each 0.4 … 2.5: how he moves (3.6); 1, or left out: as everybody
}
```

**Places** are points of a globe: `[azimuth, elevation]` in degrees. Azimuth 0 is the player's side, + is to the player's right, elevation 90 is up. The globe is a ball of 7 cm (`RADIUS`); **every Gotchii has its volume, 1 437 cm³** (`VOLUME`).
**Depth** is 0 to 100 %, along the way from that point of the skin (0) to his middle (100).

### 2.1 Flesh: a list of strokes on a filled ball

He is stored as what was done to him, not as a surface. A stroke is a smooth flow of the whole ball, made so that it carries no flesh away (the curl of a field), followed for its length. So each stroke keeps the volume and can never push the skin through itself, whatever came before; an ear with an overhang or a waist needs nothing special.

| Stroke | Fields besides `at`, `depth`, `reach`, `core` | What the hand does |
| --- | --- | --- |
| `pull` | `by: [x, y, z]` cm, at most 1.6 × reach | pinch and draw out; push in |
| `press` | `along: [x, y, z]`, `amount` −1.2 … 1.2 (over 0: flatter along it) | squeeze flat, squeeze taller |
| `turn` | `about: [x, y, z]`, `angle` ±200° | twist |

`at`, `depth`: where its middle is in the filled ball. `reach`: where it ends, cm (2.5 to 60). `core`: the share of the reach that moves as one. `broad` (optional): a vector of length 1 to 5 that makes it longer that way.
`sag` 0 to 2.5 cm: how much of his underside his weight has made flat.

```js
taller:  { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [0, 1, 0], amount: -0.45 }
an ear:  { do: 'pull', at: [-60, 60], depth: 8, reach: 4, core: 0.4, by: [-0.6, 2.4, 0] }   // then a press across it, and a pull at its tip for the overhang
a waist: six pulls inward round him, reach 5
```

At 48 strokes `settle()` puts all but the newest 16 into the **cast**: a lattice of 25³ nodes with how far each point of the ball has gone, as 16-bit numbers. That is 125 kB of text, once, however many days follow. It is at most 1.1 mm off where strokes of 2.5 cm were, and 0.1 mm in the middle of the errors.

### 2.2 Parts

`{ id, kind, at, depth = 0, turn = 0, size, grown = 1, … }`. `size`: half its width, cm (for a hair patch the radius of the patch, for a slit half its length). `turn`: degrees round its own axis, counterclockwise as one looks at him. `grown`: 0 a trace … 1 finished; it changes how a part looks, never where it is.

| Kind | Size, cm | Depth, % | Of its own |
| --- | --- | --- | --- |
| `eye` | 0.3–2.1 | 0–100 | `open` 0–1, `lid` how thick, cm, `iris` brown grey green blue milk black, `cloud` 0–1, `aimX`, `aimY` degrees that it looks aside and up; if wanted `wide` 0.4–0.85, how far the clear front reaches from its axis, rad (without it 0.57), and `pupil` 0.2–0.9, its share of the iris in middling light (without it, by the light alone) |
| `mouth`, `orifice` | 0.4–2.6, 0.12–1.6 | 0 | `open`, `gape` how high when open, `deep`, `lip` how thick, `curve` −0.8–0.8; a mouth, if wanted, `tooth` −0.8–0.8: where along its upper edge one blunt tooth hangs |
| `tooth` | 0.12–1.1 | 0–100 | `shape` peg molar shard |
| `bone` | 0.2–3 | 0–100 | `shape` knob splinter rib |
| `nail` | 0.12–0.9 | 0–100 | `shape` flat curl |
| `hair` | 0.3–5 | 0–100 | `length` cm, `thick` 0–1, `comb` degrees from the part's own up; if wanted `dark` 0–1: how much darker than the skin makes them, `stand` 0–1: how much they stand off him in tufts that go each its own way (wet, they lie down like all hair) |
| `scar` | 0.2–6 | 0 | `stitches`, `age` 0 fresh … 1 pale, `bend` |
| `thing` | 0.1–2.2 | 0–100 | `what` button bead coin pea marble screw ear hat nose, `how` plugged swallowed |

At most 48 parts. Hard parts lie beside each other, never in each other; two that open or lift the skin never share it (`validate`, `overlapping`).

### 2.3 What a depth looks like

`sunk` is how far its middle is under the skin, cm: `depth % × 7`, less the `lift` of its kind, so that at 0 % it stands on him. `part.seen` says it in one word:

| `seen` | `sunk` | What one sees |
| --- | --- | --- |
| `outside` | less than −½ size | all of it, on him |
| `on` | up to 5 % of its size | more than half of it; the skin stands up round a tooth or a bone as a gum |
| `half` | up to its size | the skin comes up round it; over an eye it closes as a lid, and `open` says how far |
| `under` | up to its size + 0.9 cm | **nothing on the skin says so**; a light through him draws its edge |
| `deep` | more | a light shows a blur down to 3.2 cm of flesh over it, then nothing; it shows when he is inside out |

An eye that is `half` and has `open: 0` is the sealed bulge: skin over a ball, with a fine seam. Inside out, a part is as deep as it was far from the middle.

### 2.4 Surface

`mottle`, `veins` 0–1: how much of each. `calm` 0–1 (0 when it is not there): how healthy he looks; at 1 no red edges on lids and white, no vessels, no sore spots, no single stray hairs, no threads of spit, black pupils with a large clear glint, less red where the light ends on him, a skin a little lighter. `moles`: `[az, el, radius cm]`, at most 60. `marks`: what was drawn or stuck on him, at most 200 with 4 000 points in all: `{ line: [[az, el], …], wide, ink: '#rrggbb', left }` or `{ what, at, size, turn, left }`; `left` 0–1 is what washing has not taken yet.
All of it is in places of the globe, so it stretches with the skin and goes into a hole with it.
**Not in the recipe**: the skin colour (the player's setting `skin`), dirt, wetness, tangle, being flushed: these are facts of the game, and a view gets them as `look` (8.2).

### 2.5 The first days

`FIRST` of `src/body/first/`: each 3 or 4 strokes with a reach of 13 cm or more, eleven parts, 1.8 kB.

| Id | EN / FR | Shape, cm (wide × high × deep) | Where things ended up |
| --- | --- | --- | --- |
| `slumps` | Slumped / Affalé | 16.6 × 11.6 × 13.5 | his weight went over to one side and stayed; the open eye low on the left, the bulge round the right side, the slit slanting on the right |
| `rises` | Upright / Dressé | 12.6 × 15.6 × 12.9 | stands and leans; the open eye high at the right, the bulge in front, the slit low |
| `spreads` | Spread out / Étalé | 17.8 × 9.3 × 15.8 | ran out like a bag put down; the bulge on top, the slit steep, the open eye at the side |

**He lies, he does not balance** (`LIE` in `src/body/index.js`): what is within 0.05 cm of the desk is 52 to 64 % of his width each way, over it he goes round in a soft roll. Where he undercuts, his filling runs down and stands there nearly as wide as he is over it (`sinks`); where he is hollow over the desk no foot grows out under him, so the hollow at Upright's side is no deeper than in the approved shape (0.7 cm). From 3 cm up the outline stays within about 4 mm of the approved one; under that he stands up to 1.6 cm fuller. `check-body` holds more than 52 %.

The names are strings of the view: `real.first.<id>`. In each: one eye half open, the other sealed and of another colour, one tooth where it should not be, a second under the skin, a bit of nail, a healed scar, a bone deep inside, three uneven patches of hair.

### 2.6 The round one

`round` of `SHAPES` (the three of `FIRST`, and he): Round / Rond, 14.4 × 12.6 × 14.3 cm, the Gotchii of the pixel 3D in this body. His numbers are those of `src/gotchii/`: outline (`shape.js`), two eyes and the mouth (`face.js`), three patches of hair (`patches.js`). `src/body/` may not import them, so `check-body.mjs` compares: whoever changes the pixel one changes `round.js` too.
Both eyes wide open, nearly all pupil, the small one drooping; an open mouth with a tongue and one blunt tooth; `calm: 1`. No scar, nail, bone, bulge or tooth elsewhere: a child plays with him. He lies on a rounder base than the other three (`ROUNDER` in `src/body/index.js`) and has full dark tufts, not the hair of a newborn (`TUFTS` in `hair/grow.js`): both are the pixel 3D's. The mouth is 1.2 cm to each side (1.35 to 1.6 there), because it shares the skin between with the lids of the large eye.
Eyes so large have little skin round them: where a cap is less than 1.6 times as wide as its lids (a hole: 1.4), `holes.js` lets the skin go from the edge straight out. Not solved: with `open` between 0.06 and 0.45 his lids can cross themselves (measured at 0.1, 0.13 and 0.3: by up to twenty triangles of a 0.2 cm mesh); nothing sets that today. His blink is not `open`, nor the skin drawn over the ball as with the other three, which would drag half his face along: `parts/eye.js` slides two lids of their own out from under the edge (`hasOwnLids`: `calm` over 0.5 and `open` over 0.8), whoever lets the player close his eyes meets it.

## 3. The one function

```js
import { createBody } from 'src/body/index.js';
const body = createBody(recipe, { inside: false, lying: true });   // about 50 ms; throws when the recipe is not valid
// Beside it: `measured: other.measured` makes the same body in 1 ms; `like: the body before` one whose recipe was changed, in 3 ms (3.7).
```

`inside`: he is inside out. `lying: false`: he is held, and has no flat underside.
**The frame**: cm, +X to the player's right, +Y up, +Z to the player; the surface he lies on is y = 0, his middle is over the origin.

### 3.1 A place and a depth → where it is

```js
body.at([az, el] | [x, y, z], depth = 0, numbers = null)
// → { dir, depth, position, normal, east, north, stretch: [along east, along north, of its area], hole, wall, rim }
```

`dir`: the unit vector on the globe. `normal`, `east`, `north`: a right-angled frame; `north` is up on him. `stretch`: 1 is the resting ball; wrinkles, pores and pen lines go by it. `hole`: the id of the part whose patch of skin this is, or null. `wall`: 0 outer skin … 1 lining. `rim`: 1 on the edge of a hole or a lid, up to 0.7 on the seam of a sealed one.
Depth 0 is the skin itself, also down in a hole. Any other depth is the flesh as if every hole were sealed: opening one never moves a part.

```js
body.many(dirs, depth, out)      // positions only, three numbers each: for roots, for many points
body.thickness(spot)             // cm of flesh straight in from it
body.beside(id, x, y)            // the unit vector x cm across and y cm up from a part, on the resting ball
body.parts, body.part(id)        // the recipe's fields, and { dir, sunk, seen, position, across, up, out, surface }
body.box                         // { least, most }
```

### 3.2 The reverse

```js
body.where(point, numbers)               // → { dir, depth }; depth under 0: outside him. Holes count as flesh
body.hit(from, direction, numbers)       // the first spot of the skin on a ray, all of at(), and { away, into }; or null
body.rays(from, direction, numbers)      // all of them, nearest first
```

A finger, a pen, a flashlight and a click all go through `hit()`; what they leave is kept by `dir`.

### 3.3 Triangles

```js
body.mesh({ rows: 36, fine: 2 })   // what 3D realism draws (webOf(level)): the triangles that go along with him, whatever is changed (web.js, 3.7)
// → { position, normal, globe (3 each), stretch (2: the most, the least), thickness, wall, rim (1 each), index, count }
body.mesh({ edge = 0.3, most = 200000, thickness = true, lips = 1 })   // or: sides of at most `edge` cm
```

Of any density; finer by itself at rims and lids. `globe` is the spot's `dir`: whatever sticks to the skin is found by it. The ball stays a ball: no seam, no hole, no edge.

**The triangles of `web.js`** are the same for every shape: an even ball, `rows` triangles to an edge of its twenty sides, and for each cap a round patch of rings, close together where a lip or a lid turns, `fine` times as many. Where a cap is, there its patch is laid; the triangles of the ball under it are taken out, and the gap between the two is sewn. The numbers of the spots never change: `layWeb(web, caps)` puts the patches somewhere else and sews again (1 ms on Low). `mesh.web.drawn` numbers of `index` are triangles; one that is covered has the same spot three times. `websOf(triangles, caps)`: which `rows` and `fine` make about so many.

| Level | rows / fine | Triangles | Off the true skin, 95 % of it (most) |
| --- | --- | --- | --- |
| Low | 14 / 1 | 7 000 | 0.21 mm (0.5; 0.6 deep in a hole) |
| Medium | 36 / 2 | 37 000 | 0.04 mm (0.12; 0.16) |
| High | 56 / 3 | 82 000 | 0.014 mm (0.05; 0.1) |

### 3.4 The pose

What changes from frame to frame is not in the recipe. `poseNumbers({ breath, tall, wide, leanX, leanZ, table, dents }, body.box.most[1])` gives the numbers that `at`, `where`, `hit`, `applyPose`, `unpose`, `poseFrame` and `pressedAt` take, and the uniforms `uPoseScale`, `uPoseLean`, `uPoseDents` of `POSE_GLSL`: `poseBody(p)`, `poseNormal(p, n)`, `poseTurn(p, v)`. JS and GLSL are the same formula, so nothing is made anew for a frame.

- `breath` 0–1. `tall`, `wide`: 1 at rest; his depth follows. `leanX`, `leanZ`: how far his top goes, of his height.
- `dents`: at most four, `{ at, normal, deep, wide }`, on the shape at rest. What goes in comes up in a ring round it, and the rest swells all of him: the volume stays within 0.5 %. A dent is never narrower than 1.75 times its depth, alone or beside others: narrower it would fold.
- **Everything that is on him or in him goes through `poseBody`**, hard parts too: an eye stays behind its lids and a hair on its root in every pose.

### 3.5 Speed

Measured on the owner's Mac (Apple M5), one thread. `check-body.mjs` allows several times that.

| What | Measured | Budget |
| --- | --- | --- |
| `createBody`: he weighs himself on 7 000 triangles of `web.js` | 8 ms | 100 ms |
| `at` | 5 µs | 20 µs |
| `many`, 10 000 | 9 ms | 25 ms |
| `hit` | 27 µs, posed 82 µs | 0.5 ms |
| `mesh` with thickness: 0.35 / 0.2 / 0.12 cm | 0.4 / 0.6 / 1.0 s | 1.5 s, in a worker (7.5) |
| another shape on the same triangles: `fit()` at High, on the graphics card (3.8) / in JS | 4 / 40 ms, with 30 strokes more 8 / 85 ms | |
| pictures a second while a slider moves (3D realism alone, three.js, 2 pixels to a point): Low / Medium / High | 58 to 60 / 38 to 50 / 38 to 51; PlayCanvas at High 35 to 47; with the pixel 3D beside it at High 27 to 34 on either | 30 |

### 3.6 The material: between gel and starch

`createMotion()` of `src/body/material.js` turns touches into a pose; `MATERIAL` has the numbers to start from. It takes steps of 1/240 s whatever the frame rate.

```js
const motion = createMotion();
motion.press({ at, normal, deep, wide })     // from hit(…) at rest → id, or null when four are held
motion.move(id, { … }); motion.release(id);
motion.shove([x, z]); motion.squeeze({ tall, wide }); motion.squeeze();   // two hands; without an argument: let go
motion.asleep = true;
motion.step(seconds);                        // → motion.pose, for poseNumbers()
motion.settled
motion.feel = { soft: 2 };                    // `feel` of a recipe: at any time, or createMotion(feel)
```

`materialOf(feel)`: `soft` times how deep a finger goes and what stays of it; `slow` times every time in it; `wobble` times how far and how long he swings after. Both 3D views take it from the recipe.

| Trait | Number | What one feels |
| --- | --- | --- |
| Gives way | 5 Hz, no overshoot | the flesh follows the finger a little late |
| **Gel**: comes back | 2.1 Hz, damping 0.55 | most of a dent is gone in 0.3 s |
| **Starch**: keeps | up to 55 % of a long press, given in after 0.8 s | a dent stays: 45 % after 0.8 s, 34 % after 2 s, 18 % after 5 s, 6 % after 10 s |
| Up and down; sideways; lean | 1.9 / 2.3 / 1.5 Hz, damping 0.24 / 0.30 / 0.22 | heavy, one or two swings |
| The late wobble | 0.16 of what came back, 0.22 s after letting go | the dent goes on through him and shows a moment later |
| A finger; a palm | 2.6 cm wide, 1.4 deep; 4.6 wide, 2.2 deep | |
| Breath | 4.2 s awake, 6.5 s asleep; 1.2 % of his size | |

A short poke leaves almost nothing, a long press leaves a dent: that difference is the material, and must survive every later change of the numbers.
**How it looks** (for the skin): taut where `stretch` is high (smoother, paler, shinier, pores drawn out), fine creases where it is low; a dense, dull filling with light only in the last centimetre; pale under a pressing finger and flushed after it (`pressedAt` says where).

### 3.7 Another recipe, in the next picture

He is a formula over the globe, and his triangles are only where it is asked. So a recipe that is changed while one looks does not make him anew: his triangles stay, and their spots move.

```js
const next = createBody(recipe, { inside, like: body })   // 3 ms: where he lies is worked out, his size and the triangles for rays are taken from the one before
next.fit(mesh, cardOf())                                  // the mesh of the one before, in place: the patches of his parts, positions, normals, stretch; his size, from what the triangles hold (`mesh.full`: their share of him)
stage.follow(next, { hair }, isStill)                     // the picture, and the room of 3D realism (`house.follow`): false: it has to be `swap()`
stage.rest({ thickness, contact, isHurried })             // he stays like that: what a worker found out comes in softly, in 0.35 s
```

- **For** everything but another number or kind of parts, his other side, and other triangles: those are made anew. `isStill`: his skin is where it was, and only how something on it looks is another.
- **A hole, a lid or a collar** that moves, turns, opens or gets another size takes its patch along (3.3). A spot of the ball that comes out from under it has not been looked at yet: until he is let go it sees all of the sky (its `thickness` is under 0). `mesh.isRelaid` says that the triangles are sewn another way.
- **Hair** goes along with its patch, a brow and lashes with their eye. A patch that is larger or longer has its hairs farther apart or drawn on (`sheets`: `size`, `long`): within 5 % of what grows there. How thick and how it is combed, and what it now has to go round, grows beside the page.
- **`follow.js`** asks each kind of part 8 for `follow({ body, mesh, … }, isStill)`. The skin sends its lists again. The hair keeps for each of its points the place on its sheet and the height over it, and is laid on the sheets of the new shape (`hair/seat.js`): the same hairs, and back on the first shape they are where they grew. Eyes, teeth, nails and what lies in a slit are few points and are made again, with their drawings kept and their life going on (`at.was`). The formula of the lids goes on with the same uniforms (`carryLiving`).
- **What is known only of all of him** comes after he is let go: how thick he is behind each spot and what he keeps from the ground, from a worker; which spots see the sky, and the maps of his skin where it wrinkles, on the graphics card, three pieces with each picture.
- **In the game** (`scene.js`, `become`): another `state.body` with the same parts (`same.js`, `partsWord`) is followed the same way, at every place and on the simple desk, and so are the shapes of the menu; his hair for it and the rest come from the workers. Hair that is cut or combed changes only the hair. A stroke by hand is that: a new recipe for every picture.
- **While one stroke is changed** again and again, `fit()` keeps where those before it have brought each spot (`mesh.way`): only that one, and what comes after it, is worked out.
- **What a tooth or a nail lies on** (`parts/near.js`): the skin round it is asked of the body once, on a grid of 0.35 or 1.2 mm, with a cubic between: 0.02 mm beside the skin itself.
- **What is hard stays as hard**: the points of a tooth, a bone or a thing are kept in the frame of their part (`stand()` in `parts/hard.js`), and only laid where that is now.
- **`body.told(name, make)`**: many spots that a maker wants of each of his shapes (the rings of a lid, the sheets under a tooth and under his hair, the tongue). What was asked of the one before is asked of the next one by itself, together with his mesh (3.8); null: not known yet, it is asked with `many()`. `make(body)` knows only the body that it is given, and holds none. When only the look of something on him is another (`measured` with `like`), what is asked at the same spots has the answer of the one before.
- **He is weighed** on spots that are kept up to the last stroke: while that one is changed, or only his sag, or a part, the rest is known.
- **The maps of his skin** go along where a part is moved: only the squares on the cube that it left and that it came to are made again, a piece of 160 000 pixels with each picture (`skin/bake.js`, `again(body, 'maps', spots)`).
- **The same spots** as of a body made anew, within 0.01 mm at the four shapes (`check-body.mjs`).

### 3.8 The formula on the graphics card

`src/body/card.js` is the way of every spot of his skin once more, in GLSL: cast, strokes, holes, lids and collars, lying down. Transform feedback, in a WebGL2 context of its own, one pixel large; the numbers are read back into the lists of the mesh. So neither three.js nor PlayCanvas nor any shader of a picture knows of it, and rays, eyes, nails and the workers go on with the same lists.

- **Who uses it**: whoever follows him gives it along, `next.fit(mesh, cardOf())`: 3D realism, the pixel 3D from the shared body, and the editor. `createBody`, `skin`, `at` and `hit` stay in JS, and so does every first making of him: the JS is the formula, the card says the same.
- **What was asked of him beside that** (`body.told`, 3.7) goes along and comes back with it: one way there and back for all of him.
- **What comes back**: of a spot of the ball its place, which way is out and how far it is drawn out, from two more spots 0.2 mm beside it; of a spot of a patch its place, `wall` and `rim`. The normals of the patches and seams are measured on the triangles, as in JS. Where two patches lie over each other, the first has the spot: those few are asked in JS.
- **The same within 0.1 mm**: `bun scripts/check-body-card.mjs`, 37 shapes, 0.03 mm at most. Whoever changes `flesh.js`, `holes.js` or `settleDown()` changes `card.js` with it. The numbers of `holes.js` come from there (`NUMBERS`).
- **Where it cannot run** `cardOf()` is null and `fit()` does it in JS, as before: no WebGL2, a program that does not link, a context that was lost (then for good, until the page is loaded again), and the moments until its programs are there (they are made beside the page when a view opens).
- **What it waits for** is the picture before: the card does one thing after the other. The formula itself takes it 1 to 2 ms at High.
- **Asked a picture ahead**: `next.ask(mesh, card)` lets the card begin and waits for nothing; `next.fit(mesh, card)` in the picture after has it at once, and the mesh is that of the one before until then. So the page and the card work side by side. The editor does so while a drag goes on and its pictures come late (`src/views/editor/ahead.js`).

## 4. Orifices

**The skin is always one ball.** A hole is no gap in it but a round patch of the globe, its **cap**, that is led another way: the middle of the patch goes to the bottom of the hole, a ring becomes its edge, the outermost ring stays plain skin. `t` runs from 0 (bottom) over 0.55 (`RIM`, the edge) to 1 (plain skin). Outside a cap nothing moves.

- **Opened** (`open` 0 → 1): up to 0.12 the skin draws together into a slit and then sinks; from there on the slit widens. **Sealed**: the same way back, to a fine seam 0.08 cm wide. Number and order of points never change, so what is drawn or grows at a place is there again afterwards, and opening one moves nothing outside its cap and no part (measured: 0.7 mm at most).
- **The edge of a slit** is nowhere ruled: its corners are round, its line wanders by 2 % of its half (both edges together, for they lie on each other when it shuts), and its lip is fuller below than above, with small folds running into it.
- **An eye** has the same patch as lids: laid on the ball of the eye wherever the flesh has dragged it, with a round pocket behind. The lower lid is thinner than the upper one, both thin out to the corners, and the corners are unlike (not on the round one). A sealed one is pressed into him (`PRESSED`): a broad swell, no trench round it.
- **A tooth, a bone, a plugged thing** has a collar: the skin stands up round it.
- **Added**: a part of kind `orifice` with `open: 0` is a seam and nothing more; then it is opened. **Gone for good**: sealed, and the part taken out of the recipe; only a 0.5 mm seam goes with it. A scar may take its place.
- **Two caps never share skin.** Where parts come close, each gives up some of its smooth outer ring; closer than that is refused (`overlapping`). Pushing parts together stops there.
- **The lining is the other side of the same skin**: `wall` 1. In a hole one sees it. Inside out (`createBody(recipe, { inside: true })`) it is the outside: `wall` is reversed, his shape is drawn tight to 55 % of its strokes, eyes, teeth and hair of the surface are deep, and what was near his middle is near the outside. The holes are the same slits, and lead to his outer skin.

## 5. The later gameplay (none of it built yet)

Names and numbers to start from. The rules are to be text of the world (`src/story/world/`), and shaping itself a pure module `src/body/shape.js`: `begin(body, touch)`, `drag(…)`, `end() → recipe`. A stroke that is being made is followed as a pose; `createBody` runs once at its end.

### 5.1 When he can be shaped

| Fact | Start from |
| --- | --- |
| `Gotchii has Sleep` 0–1 | asleep from 0.5, **deep from 0.8**. Rises 0.1 a minute while nobody touches him, twice that under a blanket |
| `Gotchii has Warmth` 0–1 | room 0.2; **hot from 0.7**. The desk lamp close by, the hot-water bottle against him, later a heat pad: +0.1 a minute; −0.05 without |
| Malleable | Sleep ≥ 0.8 **and** Warmth ≥ 0.7. Each alone: he gives way as in 3.6, and nothing stays |
| Waking | each stroke takes 0.02 of Sleep, and 0.01 for every cm it moves; a sudden one (over 6 cm/s) twice that; stroking him slowly gives 0.01 back |
| Awake again (under 0.5) | **he sets as he is**, in the middle of the stroke. Between 0.8 and 0.5 he stiffens: the stroke gets 0 to 100 % harder |

Being hot is comfort, not harm: above 0.95 he sweats and wakes by himself.

### 5.2 How far

- **A day**: strokes of 6 cm in all, no single place more than 2.5 cm, a part's depth by 8 %, one orifice opened or sealed. What is left over is not saved up. The game's day counts, not the device's.
- **Resistance**: `stretch` s of the skin there. A pull of d cm moves d / (1 + (s / 2.2)⁴): free at first, stiff from about 2, nothing from 3.5.
- **Volume** stays by itself: strokes cannot change it. `prove(recipe)` runs before a shape is saved; a stroke that fails it is not made.
- **Parts push each other aside**: a dragged part that comes within `0.7 (a + b)` of a hard one takes it along by the overlap; two caps stop at their edges. Nothing disappears by being pushed.
- **Depth**: held under a thumb 2 s, a part goes in by 2 %; pinched and drawn, out by 2 %. At `size` under the skin an eye's lids close over it; at 5 % they open.

### 5.3 Parts that come and go

Slowly and by themselves, both ways; learning to steer it is the game.

- A part that comes begins `deep` at `grown: 0` and rises 1 % and grows 0.02 an hour of game time; it stops at a depth of its own. One that goes grows back the same way: `grown` falls, it sinks, and at 0 it is resorbed. A cycle is 5 to 12 days. From one to three are under way at a time, from his `seed` and the day: the same for everybody who did the same.
- **What could steer it** (to be tried): what he is fed (milk: teeth and bones; mush: hair), where he is kept warm (a part rises toward warmth), where he is stroked and brushed (hair), sleep (they only move while he sleeps), how clean he is, what was put inside him.
- The first eye, the first mouth and the scar never go. What Toma put in never resorbs; it may come out by itself.
- **Never harm**: with no open mouth he is fed through any open orifice, more slowly. With no open eye he turns to sounds.

### 5.4 Sleep apart from inside out

Today inside out **is** sleep: `Falling Asleep` of `src/story/world/desk.story` puts him to sleep when he is inside out, `Waking Up` wakes him when he is not, `Turning Back` asks for `Asleep`, and rest (`Fatigue`) comes from being inside out. The owner: "he can sleep in any configuration and be awake in any configuration." Release **S1** changes that in one go, for every view:

| Where | Now | Then |
| --- | --- | --- |
| `world/desk.story` | `Falling Asleep`, `Waking Up` follow `Inside Out` | they follow `Sleep`; `Turning In` and `Turning Back` need no sleep, change none, and may disturb it |
| `world/room.story` | `Resting` asks for `Inside Out` | it asks for `Asleep` |
| `src/gotchii/index.js` (`flipped`: blind, rest), `careConfig.js` (`insideOut`: when he counts as asleep) | asleep a moment after the flip, and only then | asleep with the fact; blind while his eyes are inside |
| `src/views/three/say.js` (`Gotchii is Asleep` is the picture's report) | said after a flip | the core's own fact; the 3D only shows it |
| `src/views/top/scene.js`, `src/views/lcd/scene.js` | draw both facts, never apart so far | draw them apart: asleep with his face out, awake inside out |
| `docs/VIEWS.md` 6.1, 13.3; `docs/STORY.md` part 5 | one row for both | two; `shown()` gains `Gotchii is Asleep.` |
| Stories that turn him inside out to let him sleep (`example.story`) | `Gotchii is Inside Out.` is enough | their lines say which of the two they mean: the owner reads them first |

## 6. The recipe in the shared game

- **Owner: the core** (`src/game/body.js`), as `state.body = { recipe, name, version }`, saved with the game (`body: { now, former, version }`). `null` until somebody gave one: then each view has the shape of its own. A save without one is `null` too. `version` goes up with every change.
- **It changes by one call**: `core.control('body', { recipe, name })`, `name` or null; `'back'` puts the one before in its place, three steps at the most and then `null`. The core looks at it with `validate()` and refuses what is no body. **Whoever calls proved it** (`prove()`, which takes seconds): the editor does it in its worker. No story and no Reset changes it.
- **Who draws it**: 3D realism, at once, also while it is open (7.2); the pixel 3D with its setting `body` on `shared`, also while it is open (7.7). The others have their own drawing.
- **His hair** (`state.hair`) on it (`onMine` in `src/views/real/hair/his.js`): his patches are where the recipe has them. A patch whose name is one of `SAME` (on his head, at his side, the odd one) is cut, combed and bald as that patch of the game is, its places carried over by its own middle and size. A patch with another name stays as it was made; one that was taken away is not there; a tuft that the hair cream made is where the game has it.
- To come: `core.report({ body })` at the end of a stroke of shaping.
- **Facts the text can tell** (not built yet), made by a pure `factsOf(recipe)`: `Gotchii has Open Eyes 1.` `Gotchii has Mouth "slit".` (`none`, `slit`, `open`) `Gotchii has Build "slumped".` (`round`, `tall`, `flat`, `slumped`), and one sentence for each part that can be seen, from words for places: high, low, in front, behind, on his left, on his right, on top, underneath. *One eye sits high on his right.* **Never a coordinate, a depth or a percentage in a sentence**; what is hidden is told only when it is found.
- **The other views come from it**, each in a release of its own, with the shape the owner chose as the test: **3D**: there, behind a switch (7.7). **From above**: sprites drawn in code from `body.rays()` straight down at the size of its pixels, one per pose, kept until the recipe's `version` changes. **The device**: the outline of `body.mesh()` on 24 × 24 dots, and a sign for each open eye, mouth and patch at its place. **Told**: `factsOf`.

## 7. The view `real`

Id `real`, address `?view=real`. EN **3D realism**, FR **Réalisme 3D** (`view.real`). It shows him at his place in the room (REALROOM.md part 2.1), or alone on a simple desk, which is what 7.1 tells of. It plays nothing but going to another place and putting tattoos on him (TATTOOS.md part 6): caring for him happens in the other views, and it says so under the picture.

### 7.1 The stage and the camera

The simple desk: at a place without a scene, on a device for which the room is too much, and whenever one of its three lights is chosen. Gotchii alone on the desk in a dark room. The desk is wood without an object, its far end out of focus; behind it a soft dark, with the window in it. No hands: they come with shaping. Under him and round him the wood is dark by what he really keeps from it: black where he lies, dark in the gap under his roll (`contact.js`, worked out once for a body from the lowest and the highest that he is over each spot of the desk).

- **Three lights** (`lights.js`): `lamp`, warm, low on the left, so that it rakes over him (its shadows are soft); `day`, from the window; `behind`, a lamp behind him that shines through what is thin.
- **Drag** turns him under the light: the camera goes round, all the way, and from 3° to 85° above the desk. It goes on turning a little when let go, and stops. **Wheel and pinch** come closer (`away` 1 … 0.12): closer than 0.5 the camera looks at the point under the pointer, and never stands in him. A double tap goes back.
- **Touch**: a short tap pokes him (3.6); held still, it presses. That squeezes him in this view alone: the game is told nothing. By himself he breathes, blinks late, sags a little, and looks at the pointer now and then, never always (`idle.js`).
- **Keys**: arrows turn, `+` and `-` come closer, `0` goes back, `1` `2` `3` choose the version, `K` the light, `G` and `Shift+G` the next place and the one before, `T` the folder of tattoos (TATTOOS.md part 6). `L`, `V` and `O` are the page's. No control keeps the focus.
- **From the shared game** he is dirty, wet, tangled, tired, asleep and inside out, as the other views have him, and has the skin of the settings. Turning him inside out is a deed of the game, so there is no control for it here.
- **Sound**: none of its own. The desk radio plays on from the host, as in every view (VIEWS.md part 16).
- **The way Toma sees** (`vision`): the mode `toma` is laid over the picture at two fifths, or skin would lose what this view is for; the other modes whole.
- **For a screen reader**: the canvas is an image whose name tells the version, the light, the side one looks at and what is seen from there ("Gotchii on the desk, slumped, in lamplight, seen from the left: a half-open eye, a tooth"), and it is said anew when turning stops.

### 7.2 Which one he is

`slumps`, unless another was chosen. Under the picture there is one button, "Other shapes", and behind it a menu (`shapes.js`) with a heading, a ✕ and a button for each version, `slumps` first, one always chosen; a choice closes it, as Esc and a press elsewhere do. The buttons wrap two to a row, in the order of `LISTED` (`index.js`): Slumped, Round, Upright, Spread out. The keys follow `FIRSTS`: 1 `slumps`, 2 `rises`, 3 `spreads`, 4 `round`. Beside "Other shapes" stand the button for the light (the room, lamp, daylight, from behind) and the one for the folder of tattoos (TATTOOS.md part 6); under them, in the room, one for each place that is built; the thumb reaches them at 390 × 844. Until part 6 is built the choice changes this view alone. The view keeps its choices in a record of its own, `ttg:real` in `localStorage`: `{ shape, seen, folder, graphics, start, trouble }` (`shape`: the version, `seen`: the light, `folder`: the page of the folder of tattoos where one left it, the others: part 7.5; a `first` or `light` found in it is not read). The address goes before it and is not kept: `first=slumps|rises|spreads|round`, `light=room|lamp|day|behind`, `quality=full|middle|light`.

With a body in the game (`state.body`) the menu has one more button before those, with its name ("Yours" without one), and he is that one until another shape is pressed; that is kept until the game has another body (`not` in `ttg:real`). `first` in the address goes before it.

### 7.3 The renderer: WebGL2, through three.js or PlayCanvas

`THREE.WebGLRenderer` with our own shaders (GLSL 3); with the setting `engine`, PlayCanvas stands in its place and draws the same (ARCHITECTURE §5.1). Looked up on 2026-12-24:

- [WebGPU](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status) is in Chrome and Edge on Mac, Windows and most Android phones, in Safari 26, in Firefox on Windows and on Macs with Apple silicon. It is not in released Firefox on Linux and Android, nor on part of the Android phones and Linux machines. WebGL2 runs in all of them.
- three's [WebGPURenderer](https://threejs.org/manual/#en/webgpurenderer) falls back to WebGL2, but takes no `ShaderMaterial`: everything would have to be written in its node language. The game's other 3D is `WebGLRenderer` and GLSL; one three.js, one language.
- What WebGPU would give (compute shaders for hair) this view does not need: 60 000 hairs are one instanced draw, and the pose is a formula.

What it needs of WebGL2: pictures of half floats (`EXT_color_buffer_float` or `EXT_color_buffer_half_float`), two outputs, four samples. Without them the view says that this device cannot show it, and offers the other views.

### 7.4 The picture

Four passes (`src/views/real/stage.js`):

1. **The shadows**: the scene from the lamp, how far each point is from it, cm. From it come soft shadows (`lampReaches`) and how much flesh the light has gone through (`lampDepth`).
2. **The picture**, with four samples, into two outputs: `oLight`, the light that comes back out of flesh, with its distance from the camera; `oShine`, everything else.
3. **The spread**: `oLight` is spread in cm, not pixels, red furthest, across and then up, never over an edge in depth. This is what makes it flesh.
4. **On the screen**: `oLight × oShine.a + oShine`, since `oShine.a` is how much of the flesh is still seen under what lies over it; the exposure of the light; a shoulder for the bright end that keeps the hue; the vision; sRGB; a fine grain against bands. A picture drawn with fewer spots (7.5) is made as large as the screen here.

Only the desk and what is behind it go out of focus, worked out in their own shaders. He is sharp everywhere.

**Colour**: all light is linear, sRGB primaries; colours in code are sRGB and go through `THREE.Color`. Only pass 4 encodes. No other tone mapping: `renderer.toneMapping` stays off.

| Surface | Technique |
| --- | --- |
| **Skin** | colour from the setting, varied by blood (red, in patches: `mottle`), by pigment, by thinness, and by `stretch`; pores, fine lines and down from noise on `globe`, so that they stick and stretch; two shines, a broad dull and a narrow oily one; light through thin flesh by `exp(-cm × (0.8, 2.2, 3.0))` with `lampDepth` and `thickness`; the red edge of the light is wide where he is thin (a lid, a lip) and narrow where he is thick; in the shade the skin has the warm light of the desk low down and the cool one of the window above; veins as lines grown on the globe, seen through the last 2 mm |
| **Lining** | the same shader at `wall` 1: wet pink, veined, a wet film with a sharp shine over a soft one, folds like the inside of a cheek |
| **Wet things** | a clear film with its own sharp shine from `roomShine` (the lamp, a window of four panes, nobody), over what lies under it; a line of wet where a lid meets the eye |
| **Eye** | a white that is not white, veined at the corners; an iris behind a clear bulge, bent as through water; `cloud` over it; shadow of the lid on the ball |
| **Hair** | real strands as thin ribbons of a hundredth of a mm and up, wide enough on the screen to stay whole and paler instead of thinner; the two shines of a hair along the strand (one white, one its own colour, further to the tip); its own shadow |

### 7.5 Levels, and what a frame costs

`LEVELS` in `common.js`. Measured in headless Chrome on the owner's Mac (Apple M5, WebGL2 over Metal) with **stand-ins of the same weight** (noise, twenty shadow taps, four lights, spread, hair, waiting for the card): `bun scripts/check-body-gl.mjs --bench`. The real materials have to stay within the budget; close up they go over it (part 10), which the fewer spots take back.

| Level | Picture | Mesh, hairs | Measured | Budget a frame | of which skin / hair / parts / stage |
| --- | --- | --- | --- | --- | --- |
| `full` | up to 2 px per CSS px, 4 samples | 0.12 cm, 60 000 | 14.4 ms at 3024 × 1890 | 16 ms | 6 / 4 / 1.5 / 4.5 |
| `middle` | 1.34 px, 4 samples | 0.2 cm (as built: 0.5 cm, 0.004 off), 25 000 | 5.7 ms at 2016 × 1260 | 8 ms | 3 / 2 / 1 / 2 |
| `light` | 2 px on a phone, 1 sample, no spread (the skin warms its own shadow edge) | 0.35 cm (as built: 1.4 cm, 0.016 off), 8 000 | 2.8 ms at 780 × 1688 | 4 ms here, for 16 ms on a phone | 1.5 / 1 / 0.5 / 1 |

- **What the player gets** (`graphics/settings.js`, pure): a choice `{ ppi, models, textures, shadows, soft, bounce, mirror, glow, flesh, hair, blur, edges }`, kept as `graphics` in `ttg:real`. Without one it is the preset **Low, on every device**, desktops too: one spot to a CSS px and at most 1.3 million of them, textures a quarter as long, one look into the shadow maps, light without rays, nothing else that costs. `PRESETS` has Low, Medium and High, `LOWEST` half the spots and no shadows. `specOf(choice)` turns it into a level of skin, hair and parts, what the room is made with (`own`), and how many places are kept (`kept`, none at Low). `quality=full|middle|light` in the address are the three levels of the table above, for benches and checks: they are no choice, and nothing of them is kept.
- **The Graphics screen** (`graphics/panel.js`): the button "Graphics" at the top right, there also when he cannot be shown for want of speed; behind it a list with a heading and a ✕, at the right on a wide window, over the lower half on a phone so that he stays in sight. The three presets ("Custom" once anything else was changed), the resolution with the size of the picture in spots, model detail, textures, a switch for each of `SWITCHES` with a line of what it does, "Adjust by itself" (`adjusts` in the record), the pictures drawn in the last second with their size, the engine that draws (ARCHITECTURE §5.1) with the choice between the two, the last trouble in words, and "Back to Low". A resolution is there at once; for all else the place is made anew beside the old picture, which stays until then (on touch as a still). A graphics card that is taken while the page is out of sight, as phones do, is no fault of the picture: it is made again as fine as it was once the page is seen. A change counts as a start for `graphics/start.js`: a page that ends on it begins at the lowest the next time.
- What each does: `shadows` the maps of what throws them; `soft` the veil (wide edges, dark corners, REALROOM.md 4) in the place of one look into the maps, and with it a second drawing of the scene; `bounce` rays in the place of the simple light of `world/volume.js`; `mirror` the cube of the room in what shines, and a mirror at full size; `glow` the glare; `flesh` the spread of light under the skin; `hair` the count of level `models`, else 540 wider ones of three pieces, and the nap of cloth; `blur` what lies further back than he does; `edges` four samples. `models` is how fine every shape is made, his and the room's (REALROOM.md 3.6), and how dense the fibres are; `textures` the tiles, his maps, the shadow maps.
- In the address: `graphics=low|medium|high|lowest`, `ppi=0.5|0.75|1|1.5|2|screen`, `models=` and `textures=low|medium|high`, `on=` and `off=` with names from that list between commas, or `all`; `adjusts=0`: it stays as it is.
- **By itself** (`pace.js`) it goes lower than chosen and back up to what was chosen, never above. The middle of 30 times between two pictures decides, the first forty pictures left out. Over 20 ms, fewer spots are drawn, in five steps down to 0.48 of the width, and the last pass makes them as large as the screen; only with the fewest still too slow does it go to the next level, and says so once. In time for long enough, it goes a step back up, later each time that it did not hold. With all spots in time for ten seconds and the camera still, the level above is made beside the picture and tried, first with fewer spots; when it does not hold, four times as long goes by before the next time (10 s, 40 s, 160 s, some ten minutes at most), and once it held for a minute that is forgotten.
- **What a phone may lack is done without**: shadow maps are half floats where whole ones cannot be drawn into, and the meter of the eye is written as bytes; without a worker the page weaves him itself; four samples are asked for only where edges are smoothed. On touch there is one graphics context at a time: the old picture stays as a still while the next one is made.
- **What fails is tried more simply** (`scene.js` `fall`): a lost context, a shader that does not compile, a picture that cannot be drawn into (`getError` after the first one). First one level lower, then the simple desk, then the words, with one line that says where it was and what went wrong (`trouble`, kept too).
- **A start that did not come to its picture** (`graphics/start.js`): `start` in the record counts them, written before and taken out with the first picture. After one the next begins at `LOWEST`, which is then the choice, and says so; after two on the simple desk; after three it asks before it tries. Leaving within twelve seconds does not count.
- With the least of all still under twenty pictures a second, he is taken out of the room and put on the simple desk, beginning again with the best level; after half a minute in time there he goes back into the room at `light`, and from there up; when the desk is too slow as well, it says that the device is too slow and offers the other views.
- Out of sight it draws nothing. Beside another view that is the one in use, it draws at most eight pictures a second.
- **The mesh is made, and the hair grown, in two workers beside each other** (`weaver.js`): the arrays are handed over without a copy, and kept for each version, side and level. His place is built meanwhile (REALROOM.md 2.2).

### 7.6 The model for ray tracing (not built yet)

`scripts/export-body.mjs` is to write a binary glTF from the same recipe, without a browser: `mesh({ edge: 0.05 })` in metres, the maps baked over the globe, the parts as meshes, the standard material with `KHR_materials_volume`, `transmission`, `ior`, `clearcoat`, `specular`, `sheen`.
glTF has [no extension](https://github.com/KhronosGroup/glTF/blob/main/extensions/README.md) for hair or curves, and light that scatters under a surface is a draft there (`KHR_materials_subsurface`; `KHR_materials_diffuse_transmission` is a release candidate). So the hairs go as `LINE_STRIP` primitives, a strand each, with `_RADIUS` and `_ROOT` as attributes of our own, which a path tracer reads as curves; the scattering is in `extras`, in cm.

### 7.7 The pixel 3D from the same body (`src/gotchii/shared/`)

The setting `body` (`own` or `shared`; `body=shared` in the address; menu "Rendering") says which Gotchii the view `3d` draws. `own` is the default until the owner has played the other one. With `shared`:

- **The same body, any recipe**: `createModel({ triangles, of })` takes the one of the game (`state.body`, part 6); without one it is `round`. `first=slumps|rises|spreads|round` in the address goes before both, as in 3D realism, and changes nothing of the game. Nothing in the directory names a shape or a part by its id: eyes, lids, mouth, tongue, tooth, nails, bones and things come from `body.parts` and `body.caps`.
- **How many triangles** is a budget, not a property of the shape: `detail` = `low`, `medium` (default) or `high`, about 4 000, 12 000 or 30 000 for the skin (`DETAILS` in `src/gotchii/model.js`; part 3.7 has the triangles: on `low` they are 6 400, for a patch has no fewer). It is woven once, when the page loads, in a worker (`maker.js`), begun beside the code of the view (`begin` in `src/views/index.js`); it does not change with the distance or the speed of the device. The menu counts what he is drawn with now (`gotchii.triangles`).
- **Another recipe while it is open**: `gotchii.update()` sees that `state.body` is another one, and `model.become(recipe)` makes him that one before the next picture: the same triangles are moved (`fitSkin`, part 3.7), his eyes, things and mouths go along (`face.js`, `become`), each strand goes over the place of the globe that it was laid on (`createCarrier` in `strands.js`) and is laid anew as soon as a picture comes without a change. With other kinds of parts he gets other triangles and meshes, in the same picture. His inside follows when it is seen, how his mouth opens when it does. How he lies with nothing under him (`holdSkin`, `hold` of a strand) is worked out when somebody picks him up. In the editor that makes 50 to 60 pictures a second at every level. With `first` in the address he stays that shape.
- **`shape.js` has the interface of `src/gotchii/shape.js`**, so the game does not know which it has. A direction is a place of the globe, a distance is counted from the skin there: hair, cloth, hands and tools go through `surface`, `relax`, `deform` and `meet` (a ray). The springs and dents are those of `createMotion()`; a jerk that the game gives is scaled so that it goes as far as before, only slower. `body.lifted(point)` is where the same flesh is when nothing is under him: held, he is round below.
- **His hair** (`strands.js`, `hair.js`) is that of 3D realism, far fewer and far thicker: patch, lock, strand; each strand combed, tangled, wet and in a style, over the same flesh, with the springs of `views/real/hair/sway.js`; off his eyes, over the larger one half way; long it falls, and lies on the table. Which locks there are, how long and how combed is `state.hair` through `patches.js` and `hairdo.js`, as with `own`: `createHair` of `src/gotchii/hair.js` has all that the tools work on, and only its drawing (`{ mesh, update }`) is another one. A strand depends on its own lock alone, so nothing else stirs when one is cut; what is another line than before goes over into it in 0.28 s. The hair is where the game has it, also on a recipe that has its patches elsewhere.
- **How many hairs**: `HAIRS` in `src/gotchii/model.js` by `detail`: at most 210, 340 or 640 strands, 5, 9 or 16 to a lock, of 5, 6 or 8 nodes; the more locks he has, the fewer strands to each. Three-sided tubes, which every renderer and either engine draws as it draws anything else; their light is that of the tuft more than of the strand, so that they do not flicker.
- **The pose is worked out in JS** (`poseAll`), so that the outline, the mirror, photos, both renderers and both engines all have it without a shader of their own: about 0.5 ms for 6 000 spots. A whole picture at 1280 × 800, with the card, takes 7 ms with the old model and 8 to 11 with this one on three.js, 7 and 6 to 8 on PlayCanvas (a busy Mac); with a processor four times slower at 390 × 844, 11 to 12 and 13 to 19.
- **Whatever covers him is cut to his measure**: `shape.size` has how high his top is, how far the hand reaches him (`pickReach`) and by how much he is larger than the round one; the blanket is scaled by that. The hat and the sock are nets over his skin and fit any recipe, but the hole of the sock is where the face of `round` is.
- **`skin.js`**: the world's Lambert light with smooth normals. Colours are not in the triangles: they are in two small pictures round the globe, six sides of a die (32² pixels a side for the skin, 96² for the ink), read without blending. So a stain has the same crisp pixels at every `detail`. The ink keeps the cells and the save of `ink.js`: a drawing is the same with either body.
- **The mouth** is the hole of the skin, woven at six steps from as the recipe has it to wide open (`make.js`). **An eye** is a ball in its socket, with a lid of its own that comes out from under the skin's.
- **Inside out** he is the same recipe with `inside: true`, his mouth shut, and the knot of `PUCKER` in the middle of his folds: smooth, and as soft as outside. It is woven once the page has nothing else to do; until then his lining is the plain ball of `body.js`. The turn goes through the two balls of `src/gotchii/shape.js`, from the shape he has to the shape he gets.

`bun scripts/check-one-body.mjs [--logic]`; `TTG_BODY=shared` before any check of the 3D runs it with this body.

## 8. Files and owners

| Files | Track |
| --- | --- |
| `src/body/**`, `src/views/real/index.js`, `stage.js`, `common.js`, `standins.js`, `him.js`, `weaver.js`, `scene.js`, `desk.js`, `contact.js`, `lights.js`, `camera.js`, `touch.js`, `idle.js`, `pace.js`, `strings.js`, `style.js`; `scripts/check-body.mjs`, `check-body-card.mjs`, `check-body-gl.mjs`, `check-view-real.mjs`, `body-stills.mjs`, `real-bench.mjs`, `real-stills.mjs`, `scripts/lib/clay.mjs`; this document | `body` |
| `src/gotchii/model.js`, `src/gotchii/shared/**`, `scripts/check-one-body.mjs` | `one-body` |
| `src/views/real/skin/**`, `scripts/check-real-skin.mjs` | `body-skin` |
| `src/views/real/hair/**`, `scripts/check-real-hair.mjs` | `body-hair` |
| `src/views/real/parts/**`, `scripts/check-real-parts.mjs` | `body-parts` |

A track writes only its own files. When `common.js` or `src/body/` lacks something, it helps itself inside its own directory and says so in its report; `body` takes it over. Each track adds what it built under its heading of part 10, and nothing else to this document.

### 8.1 What each gives

```js
// src/views/real/skin/index.js
export function createSkin(at) → { object, update(seconds, look), dispose(), spread: [red, green, blue] }   // spread: cm, for pass 3
// src/views/real/hair/index.js
export function createHair(at) → { object, update(seconds, look), dispose() }
// src/views/real/parts/index.js
export function createParts(at) → { object, update(seconds, look), dispose() }
```

`object`: one `THREE.Object3D`, in the frame of part 3, never moved, turned or scaled. `update`: before every frame; `seconds` since the last one, 0 when only the look changed. `dispose`: everything it made on the card. A second call with another body must work while the first is still there.

| | Draws | Does not draw |
| --- | --- | --- |
| **skin** | the one skin with everything in it: pores, down shorter than 2 mm, veins, moles, dirt, wet, the scar with its stitches, marks, lids, lips, gums, the seam of a sealed one, the lining | anything with a shape of its own: it moves no vertex |
| **hair** | every patch of `hair` whose `seen` is not `under` or `deep`; lashes at an open eye, few and uneven; brows are patches | down |
| **parts** | eyes that are `half` and `open` over 0, or barer; the film and the line of wet on them; teeth, bones, nails, things that are `outside`, `on` or `half`; spit in the slit | what is `under` or `deep`, sealed eyes, scars |

Inside out: `skin` draws the lining; `parts` and `hair` draw what `seen` says there, wet.

### 8.2 What each gets

```js
at = {
  body,      // createBody() of the version: ask it everything; never read recipe.flesh
  mesh,      // body.mesh(webOf(level)): the skin's own; others may read it, nobody writes to it
  shared,    // createShared(): spread it into a material's uniforms ({ ...shared, uMine }): the { value } objects stay the same ones. The stage writes, the three read
  level,     // one of LEVELS: { scale, edge, hairs, segments, shade, taps, samples, spread, frame }
  look,      // see below; the first one
  seeds,     // { hair }: what the worker grew; without it hair is grown on the spot
  down,      // false: hair leaves its down out, since the skin draws its own (`him.js`)
}
look = {
  tone: '#e2c4a0',       // the player's skin colour, sRGB; any colour is possible
  dirt, wet, tangle, flush,   // 0 … 1, facts of the game
  gaze: [x, y],          // degrees aside and up, on top of the part's own aimX, aimY
  tired,                 // 0 … 1: heavier lids, longer blinks
  asleep,                // true: breath only; no gaze
}
```

`look` has `tattoos`, `paper` and `sponge` too: what is on him and what is being put on him (TATTOOS.md part 6).
`look` can change at any time without a new `create`. Randomness starts from `body.recipe.seed` and the part's `id`, never from `Math.random`.

### 8.3 What `common.js` has for the shaders

| Name | What |
| --- | --- |
| `LEVELS`, `definesFor(level)` | the levels; the `defines` that a material with `LIGHT_GLSL` needs |
| `ORDER` | `renderOrder`: `skin` 0, `parts` 1, `hair` 2, `wet` 3 |
| `POSE_GLSL` | vertex shader: `vec3 poseBody(vec3 p)`, `vec3 poseNormal(vec3 p, vec3 n)`, `vec3 poseTurn(vec3 p, vec3 v)` for a direction along the skin or a hair |
| `LIGHT_GLSL` | fragment shader: `vec3 lampFrom(p)`, `vec3 lampLight(p)`, `float lampComes(p)` (0 where the room keeps the lamp from p, he not counted; 1 on the simple desk), `float lampReaches(p, n)`, `float lampDepth(p)`, `vec3 roomLight(n)`, `vec3 roomShine(p, d, rough)`, `vec3 windowFrom()` |
| `OUT_GLSL` | `out vec4 oLight; out vec4 oShine;`, below |
| `blendsOver(THREE)` | the settings of a material that is seen through and lies over the flesh: hair, films of water |
| `blendsInto(THREE)` | the same for what goes over into the flesh and is spread with it: the hem of a gum, the shadow of a hair on the skin |
| `SHADE_FRAGMENT` | the fragment shader of what throws a shadow; `shadeOf(shared)` of `stage.js` is the whole material for points at rest |

**Rules for every material**

1. `THREE.ShaderMaterial`, `glslVersion: THREE.GLSL3`, `uniforms: { ...shared, … }`, `defines: definesFor(level)`. The vertex shader puts the point through `poseBody` and hands it on; `frustumCulled = false` on the mesh.
2. **Both outputs, always.** Flesh: `oLight = vec4(light out of it, distance from the camera in cm)`, that is `-(viewMatrix * p).z`; `oShine = vec4(shine, 1.0)`. Everything that is not flesh: `oLight = vec4(0.0)`.
3. **Seen through**: `blendsOver(THREE)`, `oLight = vec4(0.0)`, `oShine = vec4(light * cover, cover)`, `renderOrder` `ORDER.hair` or `ORDER.wet`. It takes nothing from `oLight`: what it hides is in `oShine.a`, and pass 4 takes the light of the flesh away there, after the spread. What is to be spread with the flesh writes both, with `blendsInto(THREE)`. The room (`world/materials.js`, `finish.js`) keeps to the same rule, since the same skin and hair stand in it.
4. **Throwing a shadow**: the mesh has `userData.shade`, a material with `SHADE_FRAGMENT` and its own vertex shader when it needs one. A mesh without it throws none. Lines throw none: a ribbon is a mesh.
5. Light only by `LIGHT_GLSL`. No lamp of one's own, no picture from a file, no `THREE.Light`.
6. It stays within its part of the budget (7.5).

### 8.4 Working alone: the bench

`createStage({ canvas, body, level, look, makers, mesh })` of `stage.js` draws any three makers; `standins.js` has the plainest form of each. So every track sees its work beside the other two from the first minute:

```
bun scripts/real-bench.mjs slumps rises spreads --with hair --name hair      # the real hair, the others as stand-ins
bun scripts/real-bench.mjs rises --with skin --tone "#4a2c1e" --turn 40 --away 0.3 --look '{"wet":0.8}' --time
bun scripts/real-bench.mjs slumps --with parts --inside --level light --size 390x844
```

→ `shots/real-bench-<version>-<level>[-<name>][-<side>].png`; `--from front,right,back,left`, `--rise`, `--time` (ms a frame). It fails on any page error or WebGL error. The check of a track (`scripts/check-real-<name>.mjs`) uses `scripts/lib/harness.mjs` in the same way: all three versions, both sides of the skin, the three levels, the tones `porcelain`, `ebony` and `pink`, a pose with a dent, made and disposed twice, its own frame cost.

## 9. Checks and releases

| Check | What | Browser |
| --- | --- | --- |
| `bun scripts/check-body.mjs` | the three first days lying, held and inside out, and bodies worked harder (taller, an ear, a waist): volume within 1 %, no fold through itself, every part where its depth says; the approved outlines stay calm and unlike each other; opening and sealing; position and inverse; rays; a mesh of 2 000 to 60 000 triangles; the pose and its volume; the material; JSON, limits, the cast; speed | no |
| `bun scripts/check-body-card.mjs [--all]` | the formula on the graphics card is the one in JS (3.8): every shape, with a cast, 30 strokes more, held, inside out, sealed to wide open; a card that is lost is not missed; how long both take | yes |
| `bun scripts/check-body-gl.mjs` | the pose on the graphics card is the pose in JS; the shared light compiles, has every uniform, and lights a ball. `--bench`: 7.5 | yes |
| `bun scripts/body-stills.mjs [names] [--closer] [--inside]` | plain clay from four sides, to be looked at: `shots/body-first.png` | no |
| `bun scripts/real-bench.mjs` | 8.4 | yes |
| `bun scripts/check-view-real.mjs` | the view with a real mouse, wheel, keys and fingers, at 1280 × 800 and 390 × 844: the three, the lights, turning, coming closer, a press that gives way and comes back, what is kept, both languages, the vision, the skins, the state of the game beside the told view, the card lost, no WebGL2; that no other view loads it. `--bench`: times between two pictures on this machine as it is | yes |
| `bun scripts/real-stills.mjs [slumps rises spreads round three] [--light …] [--skin …] [--do "…"] [--phone]` | the pictures to be looked at: `shots/real-<version>.png`, `-close`, `-390`, `real-three.png` | yes |

| Release | Track | What | Needs |
| --- | --- | --- | --- |
| **B1** (done 2026-12-24) | `body` | this contract, `src/body/`, the three first days, the light, the stage and the bench; the site does not change | |
| **B2** (done 2026-12-24) | `body` | `?view=real` on the site: 7.1, 7.2, the worker, the levels, strings, phone, screen reader, `check-view-real.mjs`, with the real skin, hair and parts | B1, BS1, BH1, BP1 |
| **BS1**, **BH1**, **BP1** (done 2026-12-24) | `body-skin`, `body-hair`, `body-parts` | the real skin, hair and parts, each by itself | B1; seen on the site with B2 |
| **B2b** (done 2026-12-24) | `body` | ten faults that a fresh pair of eyes found in the picture: how he lies, the end of the light, flesh in the shade, hair, eye, lashes, nail and tooth, mouth, scar and veins, skin from close by | B2 |
| **B2c** (done 2026-12-24) | `body` | ten more, found the same way: weight, the bulge, the edge of the light, lids, the window in the eye, wetness and mouth, the lining, nail and tooth, veins and threads, hair | B2b |
| **B3** | `body` | what the owner says of the three as he sees them on the site; a real phone, Safari, Firefox; the budget close up | B2, his word |
| **B4** (done 2026-12-25 but for the facts) | `editor` | the recipe in the shared game, its facts and its save (part 6) | B3, his choice |
| **B5** (done 2026-12-25) | `one-body` | the pixel 3D from the shared body, behind a switch (7.7) | |
| **B6**, **B7** | owners of those views | the view from above, the device from the recipe | B4 |
| **S1** | `core` | sleep apart from inside out (5.4) | B4 |
| **G1** … | later | shaping (5.1, 5.2), orifices by hand, parts that come and go (5.3), a flashlight through him, things put in and on him, pens, paint, clothes | S1, B5 |
| **X1** | `body` | the export for ray tracing (7.6) | B3 |

## 10. As built

### body

**B1, 2026-12-24.** Parts 2, 3, 4, `common.js`, `stage.js`, `standins.js` and the bench. Known edges:

- The stand-ins are no picture of him; the view does not use them. An eye's iris there is a plain cap.
- A dent right on an eye flattens the eye with its lids: it goes through the same pose as the skin. Kept, since the other way it would come through its lid.
- Two lids close to each other lose some of the smooth ring round them.
- The bench has been run on one Mac, in Chrome alone.

**B2, 2026-12-24.** The view. `index.js` mounts it (controls, words, what the game says), `scene.js` makes him and draws the frames, `him.js` names the three makers as they are joined: skin and hair both in `withLiving`, so that lids, lashes and slits move together, and the down of the skin alone. Known edges:

- The whole picture keeps to 60 a second on the owner's Mac at 1280 × 800 in double density. Close up `full` does not at every spot, and is drawn with fewer.
- Safari, Firefox and a real phone have not been looked at.
- From the front on the phone the near edge of the desk shows behind the controls.

**B2c, 2026-12-24.** Not repaired: his own shadow in the room from very close by. Looking between the points of the map (`hisDepth`) changes nothing that can be seen at the same camera.

### body-skin

`src/views/real/skin/`: `index.js` (`createSkin`), `shader.js` (how it is lit), `bake.js` (its maps), `lines.js` (veins, pen lines), `down.js`, `noise.js`. `spread`: 0.30, 0.12, 0.06 cm.

- **Maps** over the globe, as cubes of 2048, 1024 or 512 by the level, so there is no seam and they stretch with him: the slope of pores, lines, goose-flesh, scar, lids and lips; blood, pigment, veins, and where dirt settles. Lines run along the way in which the skin is drawn, come together where it is slack and are next to nothing where it is taut; pores differ in width and leave patches bare; blood comes in blotches with pale skin between; a vein is a tree that thins, goes deeper to its ends and passes under another one; a scar is a thread with a slight pucker, of its stitches a few faint dots are left; ink, only when the recipe has `marks`. And for every point of the mesh how much of the room it sees. Made on the card the first time that he is drawn.
- **Close up**, skin lines and grain come from the shader, at the place where he is at rest: shallow ones. A crease lies over the upper lid of an open eye alone. A vein is drawn from the soft map for the most part, so that it has no edge. Small red vessels are short twigs.
- **Both outputs**: `oLight` is the soft light alone; `oShine` is the shine **and** the difference between the fine picture and the soft one, below zero too. So pores and moles stay sharp when the light is spread.
- **Colour** is the player's tone, out of which blood, pigment and veins take light: it holds for any tone. A dent (part 3.4) presses the blood out, and the spot flushes for some 5 s after.
- **Pulled** he is paler, shinier and smoother: a little by the area that the spot has at rest, much by the way in which the pose draws it most (from 5 % on), and as much where the recipe itself draws the skin to more than twice.
- **Down**: ribbons of 0.5 to 1.8 mm, three for every four of `level.hairs`. None inside out; it lies flat when wet.

**More than part 8 asks for**

| What | |
| --- | --- |
| `skin.inner.set([{ position, across, up, out, half: [x, y, z], dark }])` | what is hidden in him, at most 12, at rest, `half` in cm, `dark` 0 … 1: ellipsoids that darken the light going through him. By itself it takes the `half`, `under` and `deep` parts of the body; `parts` may hand over better ones |
| `look.dry` | 0 … 1; without it, it follows from `dirt` and `wet` |
| `look.torch = { at: [x, y, z], colour: [r, g, b] }` | a flashlight held against him |

**Scripts**: `bun scripts/check-real-skin.mjs` (`--bench`: what it costs), `bun scripts/skin-stills.mjs` (any picture of it; its words are at the top of the file).

**Known edges**

- Of `marks` only pen lines are drawn: no stickers, no tattoos.
- Filling the picture from close by at twice the density it goes over its budget, most of all when wet.
- From very close, light that comes in flat shows the skin lines a little too strong at the upper edge of a bulge.

### body-hair

**BH1.** `createHair(at)` as part 8.1 has it. It also gives `layers: { cast, caster, roots, down, strands }` (each a mesh that can be hidden by itself), `told` (how many hairs, for the checks) and `swayed` (how far the farthest tip is from its place, cm).

It keeps to rule 3 of 8.3: hair over skin is not blurred by the spread. It takes `POSE_GLSL` and `LIGHT_GLSL` from `common.js` with two changes made in their text (no walk over dents when there are none; no `lampReaches` in a vertex shader): when those are written anew, look at the top of `shaders.js`.

- **Grown once** (`grow.js`, `ground.js`): patches → locks → wisps → hairs, 110 to 400 to a cm², so that the skin shows through to the roots; they turn out of a whorl and farther from it go as the patch is combed; thinner and paler to the edge of a patch, some loose; at most seven single ones by holes and anywhere; lashes at an open eye, one row from the edge of the lid, short and pale; a brow that is only begun over an open eye which has no patch there. Each hair in three states (combed, tangled, wet) as points in a picture; the same seed gives the same hairs. Roots are on the skin, never in a hole, on a nail or in the scar. How many at most: `most.js`. What was done to his hair in the game goes over the recipe's (`his.js`, VIEWS.md part 6.4): other patches, each with its locks and how long they are, bald spots, a comb.
- **Drawn** (`shaders.js`): ribbons that face the eye. Under a pixel a hair gets paler, not thinner, by how much of the pixel it covers. Light is worked out at the points of a hair: the white shine off it, what goes through it, what comes back out of it with its colour, and what goes from hair to hair; the shadow of hair on hair by how far behind the first one a point is in the map of the shadows. On the skin: a fine shadow of one hair in four, and a follicle at each root, that of a lash too, both before the spread.
- **States**: `tangle` goes over to the tangled lines and is greasy with it; `dirt` greases and clumps; `wet` clumps, darkens and lays it on the skin; all by uniforms.
- **Sway** (`sway.js`): a spring for each lock, driven by the pose, and by the camera going round him, since that is how he is turned. At most 0.46 cm for the longest, less for a short one, and held out of the skin.
- **Down** (`down.js`): 1 to 4 mm, over all of the skin, so more than the table of 8.1 gives to hair. A skin that draws its own short down hides this with `layers.down.visible = false`, or leaves its own out.
- **Colour**: a clear light brown with red in it on fair skin, so that light comes through it, darker with the darkness of the skin; there is no setting for it.
- Inside out no first day shows a patch, so there is no hair there.
- **Over its budget close up**: with all of him in the picture it keeps to 7.5; at 9 cm, on the Mac, it takes about twice its part at `full` and at `middle`, since the ribbons fill the picture. The check holds it to the first and prints the second.
- **Known edges**: with the lamp behind the eye fair hair hardly shines. The down on skin in the shade can be told apart as strokes when near. Hairs are put in order by their middles, so two that cross near the eye can lie the wrong way round. A lock does not touch another one, nor a part.

### body-parts

`src/views/real/parts/`: `index.js` (`createParts`, `withLiving`), `eye.js`, `mouth.js` (what lies in a mouth or an orifice), `hard.js` (teeth, nails, bones, things), `flesh.js` (wet flesh, clear water, the hem of a gum or a nail), `stain.js` (what a hard part does to the skin round it), `living.js` (movement), `life.js` (when: pure), `paint.js` (vessels and iris, drawn on canvases from the seed), `glsl.js`, `proof.js` (a plain skin for the check, never on the site).

- **An eye** is one closed shell, the ball with the bulge of its cornea. The line of sight is bent there, and the iris, its threads and the pupil are found in the depth behind it. The pupil follows the light that comes to the eye. `cloud` and a low `grown` make it milky, its iris flat, its pupil no clean round. The red edge of the lids and the line of water lie on the skin and go over into it without an end; the pink of the inner corner (the one toward the mouth) is drawn on the ball. The lamp in the cornea is made smaller and stronger than the ball of the eye alone would show it; not so a wide one, as by day: then only the window is mirrored.
- **Sealed eyes, blinks, slits: `withLiving(create)`.** Lids are the skin's, so they can only move in the skin's shaders. `withLiving(createSkin)` and `withLiving(createHair)` give the same makers, whose vertex shaders ask `livingPoint()` before the pose: the lids shut and open, the cornea lifts the lid that lies over it, the sealed ball rolls under its skin, a slit opens and closes softly. It changes no file of theirs. On a skin that is not wrapped nothing blinks, rolls or opens, and the eye still looks about. At most 6 parts move; none when he is inside out.
- **Movement** (`life.js`) is small, late and uneven, never an expression, and the same for the same seed. Asleep, the lids close within some seconds.
- **Hard parts** are closed sheets in the frame of the part, a gum round a tooth and a fold round a nail. `grown` changes how they look and how high a crown stands, never their place. A tooth whose crown ends under the skin has no gum: there is only the dimple.
- **The stain** lies on the skin's own triangles and multiplies what is there: the shadow at the foot of a part, blood in the gum, the light on a small swelling. So it holds for every tone.
- **Light of small flesh**: what is narrower than the spread takes the colour of the skin beside it. The hem of a gum keeps 30 %, that of a nail 10 % of its light in `oShine`. Hard parts are shown at 0.62 of the light and see less of the room near the desk, as the skin does; in a hole light goes from wall to wall, so it is dark red there and never black.

`bun scripts/check-real-parts.mjs` checks every kind of part, both sides out, three levels, tones, a pose with dents, two bodies at once, nothing left on the card, and the movement; `--time` measures, `--pieces` thing by thing; `--see slumps:eye:3.4:0,0:soft` draws one part close up, `--skin <address>` on another skin.

**What it costs**, 1280 × 800 at 2×, on a busy Mac, shadow with it: with all of him in the picture 0.3 to 0.6 ms at every level, within part 7.5. With his eye across the picture (4 cm) it is over: `full` 2.1 to 2.4 ms of 1.5, `middle` 1.2 to 1.6 of 1, `light` 1.0 of 0.5. The soft edge of the lids takes most of it, then the ball.

**Its light**: close up, the stage's lamp takes the eye and the lids of `slumps` near to white, and the relief of the skin with it. `soft` (a dimmer lamp), `day` and `back` of the check are lights to judge it by.
