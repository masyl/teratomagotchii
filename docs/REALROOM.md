# The realistic room

Contract for the five places of the view `real`: what stands round Gotchii there, how it is lit, what it is made of, and what each scene's worker writes. Gotchii himself is [BODY.md](BODY.md); the measures of the room are [ROOM.md](ROOM.md) and `src/room/plan.js`; where things may lie is [PLACEMENT.md](PLACEMENT.md).

## 1. What it is

The owner, 2026-12-24: "start building the 3D Realist Scenes in parallel", and of Gotchii: "super realistic rendering … hair and flesh should feel real. this implies a new 3D-Realism view."

- **The same room as in the 3D**: same plan, same furniture, same things at the same places in the same colours, but the real objects: they have a thickness, round edges, seams, wear, dust, fingerprints.
- **A teenager's room, lived in**: modest, worn, warm lamplight, second-hand and medical things. Not a showroom, not sterile, not a horror film.
- **Drawn at full resolution.** One pixel size, few colours, outlines: rules of the other views, not of this one.
- **All of it is code.** No picture, model, HDR or font file, from nowhere.
- **First person.** Nothing shows or tells what Toma looks like: no photo of him, no shadow, no reflection in glass, water, steel or the dark screen, no garment in the shape of a body (what hangs in the wardrobe hangs in covers of one size). The mirror shows the room and a shapeless bank of fog (`src/room/glass.js`). The cube that shining things show is made of the empty room and cannot hold anybody; Gotchii is in it as a plain ball of his colour.
- **Realistic hands are not part of this.** Things are made so that hands can take them later: each is an object of its own with an origin, a footprint and a grip, all from the 3D's definitions.

## 2. The stage

```js
import { createWorld, placeOf, BARE, WORLD_LEVELS } from 'src/views/real/world/index.js';
import { LEVELS } from 'src/views/real/common.js';

const place = await placeOf('desk');           // 'desk' | 'bed' | 'window' | 'floor' | 'mirror': the scene if it is built, else the bare room there
const world = createWorld({
  canvas,                                      // null: one is made (world.renderer.domElement)
  place, size: 'full', level: LEVELS.full,     // size: 'full' | 'middle' | 'light', with the level of the same name; or level and own of specOf(choice) (graphics/settings.js), as the view does it
  body, mesh, makers: [createSkin, createParts, createHair], look, seeds,   // Gotchii by BODY.md 8; none: an empty place
  state: { hour: 22.5, weather: 'fair', lamp: true, bulb: false, nightstand: false, radio: false, marks: {}, flags: {} },
});
world.size(cssWidth, cssHeight, devicePixelRatio);
await world.load({ pause, whole: true });      // in steps; pause(): a promise between two of them. whole: false: a quick light first, finer while one looks (2.2). → ms of each part
world.frame(seconds);                          // draws; does one piece of waiting work
```

| Call | What it does |
| --- | --- |
| `set(change, { fast })` | only what changed of `state`. A lamp warms up by itself (`fast`: at once). An `hour` that moved the sun by 2.5° has its bounce worked out anew, a little in every frame |
| `state.marks[id]` | `{ at: [x, z, y = 0], yaw, away }`, in the place's frame as the shared game has it; without one the thing lies where `def.spawns` (or `def.narrow.spawns`) has it. `away`: it is elsewhere or in a hand of another view. `gotchii` too: the room is moved round him, he stays at 0 |
| `state.flags[id]` | what the thing shows of itself: `{ wet, full, used, on, … }`; goes to its `show` |
| `move(id, [x, y, z], quaternion)` | a thing in a hand, anywhere; `null`: back on its mark |
| `refresh()` | something that stands was moved: shadows and the cube are made anew |
| `pose(pose)`, `look(change)`, `swap(body, mesh)` | Gotchii, as body's stage has them |
| `camera` | `{ turn, rise, away, look: [yaw, pitch], free: { position, target, fov } }`, read every frame. `turn`, `rise` in degrees round him from the camera of the definition; `away` 1 … 0.12. It never leaves the room |
| `settle()` | everything that waits is done now |
| `costs(median)`, `triangles()`, `bytes()` | for the bench |
| `fine(k)`, `vision({ matrix, saturation })`, `aim(x, y)`, `see(point)` | as the stage of BODY.md 8.2 has them. `camera.spot`: the point of him that is looked at from close |
| `dispose()` | gives everything back; `check-real-room.mjs` counts it |

**The world's frame is Gotchii's** (BODY.md part 3): y = 0 is what he lies on, +Z looks to the camera, cm. `world.root` is **the place's frame**, that of its definition in `src/scene/defs/`: everything a scene builds is in it, and it is moved by −(his mark). Shaders get world points; a scene seldom needs more than `at.cm` and `at.local`.

### 2.1 In the view

`stage.js` of track body is Gotchii alone on the simple desk; `placed.js` gives the world the same names, and `scene.js` takes the one or the other.

- **Which places** the view shows: `PLACES` in `facts.js`, by the game's names. A place comes in there when it works; anywhere else he is on the simple desk.
- **Where**: `Toma is at <Place>`, whoever said so. The view's own buttons (`real-place-<id>`, from two places on) and `G` say `Toma goes to <Place>.` as every view does. What stays between two places, and what one waits for: part 2.2.
- **What of the game** (`roomOf(state, …)`): the hour and the date, Lamp, Bulb, Radio; the nightstand's lamp from its setting, which the 3D owns; what a hand holds, and those of sponge, towel, brush and spoon that are at another place, are not there; the sponge and the towel are wet, the spoon loaded, Gotchii tucked in. Everything else lies where the 3D's definition has it at the start: the link carries no coordinates.
- **Not known to the game, so not shown**: the weather (it is fair), what the 3D moved about on the bed, the sill, the rug and the trunk, the TV, a thing that was brought from another place.
- **The camera** begins as the front view of the place and goes round him as on the simple desk, through a wall where one stands near: what is in the way fades (part 4.7).
- **His hair** is lit at its points: `HAIR_LIGHT_GLSL` stands in the place of its `VERTEX_LIGHT`.
- **What a frame costs with the real Gotchii** at `full`, 1280 × 800 @2x, the least of 40, by the bench with only the desk lamp lit: desk 22.6 ms, bed 15.9, window 16.8, rug 16.0, mirror 21.3. By itself the view then draws fewer spots (BODY.md 7.5).
- Check: `bun scripts/check-real-places.mjs` (`--shots`, with `--turn=180` from another side and `MORE='&…'` for more of the address; `--pace`).

### 2.2 One house for all places, and what one waits for

```js
const house = openHouse({ canvas, level: LEVELS.full, size: 'full', makers, look });   // world/house.js
const desk = createWorld({ house, place, size, level, him: Promise<{ body, mesh, seeds }>, state });
await desk.load({ whole: false }); desk.enter();   // it is the one that is shown
```

- **The house has what is made once**: canvas and renderer, tiles, the pictures of a frame, the maps of the shadows, Gotchii, the uniforms of the light. A place has its shapes, materials, volumes, cube and lamps. `enter()` puts its light into the shared uniforms; only the place that is `house.here` may draw. `createWorld` without a `house` makes one of its own (the bench, the checks).
- **Tiles** are lent to a place (`leaseTiles`): one of its own is known by the place's name too, and goes when no place uses it; those of `createRoom.tiles` stay.
- **Shaders stay**: `house.give(material)` stands in the place of `dispose` and keeps the first material of every shader, so that a place that is built again compiles nothing. What a place disposes of by itself is compiled anew.
- **How many places stay** beside the one that is shown: by the lesser of model detail and textures, none at Low, 1, 2; for the levels of the benches `KEPT` in `scene.js`: 2 at `full`, 3 at `middle`, 1 at `light`; the one that he was at the longest ago goes first. Back at one of them is one frame.
- **Before the first picture**: tiles, room, place, then the rays while the shaders compile and two workers make his skin and his hair. Those rays are a sixth of all (`QUICK` in `stage.js`: fewer and one turn, the same three bounces). After 80 pictures, in which it is seen what the machine can draw, the rest follows, a step in every frame (`work`, marked `idle`): some 1300 pictures; when they are late because of it, it rests and `pace.js` has its say first. `settle()`, and so `fast=1`, waits for all of it.
- **While one waits** the old picture stands still and dimmed under the words; at first there is a plain warm ground. A picture of another canvas comes up over the old one.
- Another level is another house; the old one goes on until the new one is there. The simple desk has a stage of its own and closes the house.
- `picture.took` of the view: ms of each part of making the place; `picture.isFine`: all light is there; `picture.card`: what three.js has on the card.
- **On the owner's Mac**, 1280 × 800 @2x at `full`, built, nothing kept by the browser, never quiet (load 6 to 17): the first place 2.4 to 3.6 s (before: 4.5 to 6.7), once 6.7 s at 95 % CPU; a change 0.8 to 1.5 s (3.5 to 4.4); back 0.01 to 0.04 s (4.2). All its light after some 1300 pictures: 20 s at sixty a second, 71 s on the busy machine.
- **Checks**: `bun scripts/check-real-speed.mjs`: twenty changes leave nothing more on the card, a simpler picture comes back, from the simple desk back into the room, one graphics context whatever the level. `--times` (`--first`, `--parts`, `--light`): the times, by the clock on the wall, not in the sweep.
- three.js itself keeps 4 textures and 3 framebuffers for every renderer and does not give them back in `dispose` (`check-real-room` prints them as `left`): they go with the context. The view has one renderer, so they do not add up there.

### 2.3 What looked wrong once, and is looked at again

`bun scripts/check-real-seen.mjs [part …]`: each fault with the number that shows it, at the simplest level.

| Part | What must hold |
| --- | --- |
| `sun` | on the rug and the desk in the morning sun he keeps the colour of skin: not burnt out, nowhere green or yellow |
| `pane` | the window at night by the lamp: the room in the glass is one soft glow, no streaks and no rings |
| `glass` | before the mirror he has the colour of skin in the glass too, and is not much darker than from the front |
| `round` | from eight sides, far and near, at every place, at least four fifths of him are to be seen |
| `brush` | the bristles are brown in the morning sun |
| `controllers` | the shells have our own colours: terracotta, olive |
| `lens` | the reading glass on the sill makes the ladybird under it more than twice as large as it is without it |

### 2.4 The first visit

A device that never saw the shaders has to make each of them, and most of that happens when something is drawn with one for the first time, one after the other whatever is asked side by side (0.1 to 0.2 s for a thing of the room, 1.8 s for his skin, on the owner's Mac). So the first picture has few of them (`world/first.js`):

- **What things share comes first.** A material of `kit.make` without GLSL of its own is one shader for all of them: colour, edges, grain are uniforms. One that has GLSL of its own stands there in that shared one until its own is ready (`material.userData.first`), as a plain thing of its colour. What cannot be shown so is not seen until then (`first: null`): panes, water, fibres, what is blended, what has a `shape` of its own, and what is made with `unseen: true` because its tile is no colour (the mirror's glass).
- **Every shader of the first picture is drawn once, alone**, the longest first, and awaited, so that no frame stands still for all of them; the bar under the words tells how far it is (`far`).
- **The rest while one looks**: what is not there at all, then the things, then the walls; six are made ready at a time and one is drawn a frame. The mirrors look again when all have theirs.
- **Where the shaders are known**, which the second to the fourth of them tell (drawn twice, the first time took no four times as long), everything is there from the first picture on. So it is with `whole` and `fast=1`.
- All tiles that the places share are painted by one shader with a switch (`tiles.js`). His light is looked up once a spot (`his.glsl.js` `lookRound`), and all his flesh is one shader with uniforms.
- **On the owner's Mac**, 1024 × 768 at Low, every shader unknown: the desk after 7.2 to 7.8 s with 75 shaders (14.1 to 14.9 s with 124 when all were awaited); with known ones 1.4 to 1.5 s. PlayCanvas: 7.1 to 7.8 s with 73 (15.3 with 122). Medium: 7.6 to 8.0 s with 81 (14.7 to 15.0 with 129). No phone or tablet was measured.
- Check: `bun scripts/check-graphics.mjs --part first` (at most 85 shaders before the first picture).

## 3. A place

### 3.1 Files and owners

| Files | Owner |
| --- | --- |
| `src/views/real/world/**`, `scripts/real-place.mjs`, `scripts/check-real-room.mjs`, this document | `real-room` |
| `src/views/real/places/desk/**`, `places/bed/**`, `places/window/**`, `places/floor/**`, `places/mirror/**`; `scripts/check-real-<place>.mjs` | the scene's worker, each his own |

A scene writes only its own files. What is missing in `world/` a scene makes inside its own directory and says so in its report; `real-room` takes it over. Below part 8 each has a heading for what it built.

### 3.2 `places/<id>/index.js`

`placeOf(id)` finds it by its path; nothing has to be registered, and it is a chunk of its own.

```js
import { BARE } from '../../world/bare.js';
import { OBJECT_DEFS } from '../../../../objects/defs.js';     // BED_DEFS, WINDOW_DEFS, FLOOR_DEFS, MIRROR_DEFS beside it
const definition = (id) => OBJECT_DEFS.find((one) => one.id === id);

export const place = {
  ...BARE.desk,                       // id, def, third, near, probe: what the light has to know (bare.js)
  without: ['desk', 'deskWall'],      // what of the simple room this scene brings itself: names of part 3.4
  tiles: ['terry', 'foam'],           // what it needs beside `createRoom.tiles`, so that it is painted before the scene is built
  // may be: camera { position, target, fov, minHalfWidth } instead of the definition's; exposure: times the eye's; meter: [x, y, z] instead of his spot;
  // back: z behind which nothing of it is drawn once the camera is out there (part 4.7)
  *build(kit, world) {                // a generator: `yield` after each piece of work of a few ms
    yield* desktop(kit);
    kit.thing(definition('towel'), { object: towel(kit), show: ({ wet = 0 }) => cloth.set({ wet }) }); yield;
  },
};
```

### 3.3 The kit

| | |
| --- | --- |
| `kit.put(geometry, material, { at, turn, parent, still, casts, seen, order, name })` | a mesh. `turn` in degrees. `casts` (yes): it throws a shadow; `seen` (yes): shadows and hollows can lie on it, no for glass and for loose fibres. `still`: it never moves **and light is thrown back from it**: `true`, or `{ shape, tint, shuts }` |
| `kit.group(parent, at, yaw)` | |
| `kit.make(name, more)` | a material: part 5 |
| `kit.thing(definition, { object, show(own, state) })` | a thing of the shared game. `definition`: **the 3D's own object** (`src/objects/`): id, `rest`, `footprint`, `grab`; there is no second table. `object`: a group whose origin is that of the 3D's thing: hands and marks count on it. `show` is called when its flags change |
| `kit.every((seconds, world) => …)` | before every frame: the second hand of a clock, what glows by a lamp (`world.sources.now.lamp`: 0..1) |
| `kit.level` | `own` of the choice (graphics/settings.js: `soft`, `bounce`, `mirror` … may be false there), or `WORLD_LEVELS[size]`; `dense` 1, 0.6, 0.3: how many fibres; use it for the turns of small shapes too |
| `kit.off(point or box)` | what is built from here on is there: the further from him, the simpler (3.6). Whoever does not call it builds as for things beside him |
| `kit.state` | the facts of part 2 as they are now |

**`still` is what light bounces from.** Its `shape` is a box or two in the place of the real shape: the rays go through every triangle, and the whole room has 800. Give it to what is bigger than a hand and stays (a table, a trunk, a wall), never to things of `kit.thing`. `tint` is the colour in linear light; without it that of the material.

**Shapes** (`world/shapes.js`), all with uv in cm: `block` (round edges), `turned` (on a wheel; `bend` for what is not quite round), `pipe`, `cut` (a flat outline), `sheet` (cloth and paper, both sides and a hem), `strip` (a moulding), `flat`, `ball`, `lump` (a cushion, a sponge: fine enough to be carved), `carve` (moves points: dents, sagging), `folds` (how a cloth lies folded, for `sheet`), `merge`. Those with edges carry the attribute `edge`: where paint wears off (`edges: true` in the material).

### 3.4 What of the simple room can be left out

`without`: `desk`, `deskWall`, `bed`, `nightstand`, `wardrobe`, `mirror`, `trunk`, `rug`, `telly` (all in `stand.js`, right in size and colour and light to draw), `window`, `door`, `radiator` (`shell.js`, in full), `lamp`, `bulb`, `nightlamp` (`lamps.js`, in full). The walls, floor, ceiling and street stay.

A scene leaves out what stands **within reach of its camera**, and makes it with everything it has. What is further away stays simple: the lens is soft there. A light keeps its place in `sources.js` whoever draws the lamp.

### 3.5 Budgets

At `full`, 1280 × 800 at twice the density (2560 × 1600), of 16 ms:

| | ms | |
| --- | --- | --- |
| Gotchii: skin, hair, parts | 6.5 | BODY.md 7.5, at this size |
| the room as it is: veil 2, picture 5 to 6, spread and finish 1.5 | 8 | veil and picture alone measured 6.4 to 8.5; a whole frame with the stand-in as Gotchii 8.4 to 12.3, always with other work on the machine: on a quiet one nobody has measured |
| **what a scene adds** | **1.5** | |

| A scene may add | full | middle | light |
| --- | --- | --- | --- |
| triangles in the picture | 200 000 | 120 000 | 23 000 (3.6) |
| draw calls | 60 | 60 | 40 |
| tiles, MB | 40 | 10 | 3 |
| `still` triangles | 300 | 300 | 300 |
| load, s on the Mac | 1 | 0.6 | 0.4 |

The bare room is about 160 000 triangles, 215 MB of tiles and 3 to 6 MB of light at `full`; at `light` 5 000 to 8 000, 13 and 1. Fibres (part 5.3) are the dearest: they cover much and are drawn before anything hides them. Look first with `--time`; when another track uses the card, `--time --least`.

### 3.6 How fine a shape is made

The three steps of model detail are three ways of **building**: nothing finer is made and thrown away again. `loose` of a level (`world/loose.js`) says how far, in cm, a shape may be off its true line: 0 at High, where every shape is as fine as its builder asks; 0.014 at Medium; 0.07 at Low. The number is that of the kit whose builder runs its next step (`within`), so two places can be built in turns.

- The shapes of `world/shapes.js` and `soft.js` count their own pieces from it: the turns of what is round, the points of a line, the threads of a sheet, the edges of a block (a small one is one flat piece with the light going round it, 44 triangles). What a builder asks for is the most it gets. A sharp corner that has lost its rounding stays sharp in the light. `sheet(…, { lies: true })`: nobody sees its other side, at Low it has none. `sphere`, `torus` and `capsule` are those of three.js with the same rule.
- What is further away than he is may be off by as much more as it is further (`kit.off`), and the room by twice as much as the things. It is settled when a place is built: nothing changes while the camera turns.
- He: `webOf(level)` of `common.js`. `edge` is the longest side of a triangle where he is flat, `bend` how far a side may be off his skin before it is cut (0: all as long as `edge`), `lips` how much coarser round holes. `cut`: the share of rows and columns that the shapes of his parts keep.
- **At Low a place has at most 50 000 triangles, whole** (`MOST` in `world/weight.js`): the room, its things and he, with what stands behind the camera, in each of the five places and with every shape of him, inside out too. `world.triangles()` → `{ room, place, him, all }`; `check-graphics --part weight` holds it and names what is over, and by how much.
- **Draws at Low**: 68 to 97 a picture, before the mirror 175 when the one in its glass is drawn too, which is every other picture. 40 were asked for. Shapes that share material and tile could be made one, and then it would still be 59 to 70: he alone is 20 (each part, and what joins it to his skin), and 22 to 33 have a shader of their own. It was not done: on the owner's Mac with its processor slowed six times a whole frame takes the processor 0.5 ms, and 0.1 less without 28 of them. Where the picture has no soft shadows, the mirror draws the room once and not twice.

## 4. Light

A light of 1 is what makes a white wall that faces it show 1: about 400 lux. All colours in the shaders are linear.

### 4.1 Where it comes from (`sources.js`)

`lamp` (the desk lamp: a tin shade), `bulb` (at the ceiling), `nightstand` (a cloth shade), `door` (the gap under the door, always on), `sky` (the opening of the window), `sun`. Places from `plan.js`; hours, colours and the way to the sun from the 3D's `src/room/daylight.js`, made as strong as they are: noon outside is some hundred times the lamp. `weather` dims the sky and puts the sun out.

### 4.2 Straight on: the keys

Three at a place throw shadows from a map: the sun, the place's own lamp (`third`), the bulb. Each map is made when something moved, not in every frame. The sun's map covers what comes in at the window and nothing else, so it is sharp.

### 4.3 All the rest: two volumes

What comes from anywhere else, and every bounce, is worked out at load by rays on the graphics card (three bounces, 96 rays a cell) into two volumes: 14 cm cells for the room, 3 cm for `near`. Each source has a layer of its own. **A lamp that is switched adds layers and sends no ray**; only a sun that moved does. At `full` a place works out what shines now before the curtain goes up, in about a second; the others follow while one looks.

### 4.4 The veil

In half the size of the picture: how open a spot is (hollows, contact) and how much of each key comes to it, as soft as the thing that throws the shadow is far away.

### 4.5 What shining things show

One cube at `probe`, of the empty room, made anew when a light or a thing has changed; the lights themselves are discs in the shader, so they glint sharply. What looks down meets what the place stands on (y = 0 inside `near`), so a pot shows the table before it with what lies there, and not the sun two hands further. Gotchii is a ball of his colour in it, and keeps light off what lies round him. **Anything that would need a true mirror** (the wardrobe's) is the scene's own work, with the fog of `src/room/glass.js`.

### 4.6 Gotchii

His shaders call the names of `LIGHT_GLSL`; the stage puts the room's light behind them. `lampFrom`, `lampLight`, `lampComes`, `lampReaches`, `lampDepth` are the strongest key at his spot (by day the sun); the others are in `roomLight` and `roomShine`. A material of his must take the text of `LIGHT_GLSL` whole, or it gets no light of the room. `lampLight` knows of no wall: what takes it without `lampReaches` (light through flesh, a tooth, the down) takes `lampComes` with it, or he glows with a sun that is behind the house.

His shaders keep what they answer under 8 for the flesh and under 30 for its shine, which is much for a lamp and little for the sun (46). So they work in a unit of their own: `uHisUnit`, 1 by lamplight and some 11 in the sun; `lampLight`, `roomLight` and `roomShine` are divided by it, and `inHisUnit` multiplies what they write. Whoever calls `keyLight` or `roomDiffuse` himself in a shader of his has to divide too. His hair takes the light as it is, and so does what only multiplies the light that is there.

A mirror behind him lights his back: `place.silver` ({ z, half, from, to }: the glass, facing along z, its middle at x = 0) and `silverLight` in `his.glsl.js`: each key once more from where it stands in the glass, when its light gets to the glass and the way goes through it, and the lit room. For him alone; a place without `silver` pays one comparison. A camera of a second picture with him (the glass's `eye`) has `userData.aside`: his hair is not sorted and does not sway for it. Whoever joins the two pictures of such a view takes `light * shine.a + shine`, as `finish.js` does, or his hair and his dirt are lost.

### 4.7 The eye and the picture

`sunny` in `bare.js`: how much the eye minds sun beside him (a sunny desk gets a shorter exposure; the bed, where no sun lies near, does not); `ON_HIM` in `stage.js`: how much it minds the sun on himself, by the share of his spot that is in it. A look at his spot on the card says how bright it is there and in what colour. The eye follows by 84 %, so that night stays darker than noon, and gets used to half of the colour. The same curve as in body's stage, a glare round what is too bright, a far blur, a fine grain. `renderer.toneMapping` stays off; only the last pass encodes.

**He is seen from every side.** The camera goes round him at 0.8 of its distance at least, through walls if it must. What is in the way fades (`SIGHT_GLSL` in `light.glsl.js`, `isInTheWay`; every material of `kit.make` and the picture of what looks which way ask it): what stands between the lens and him, what is within a quarter of that way from the lens, and, once the camera is outside the room or behind `place.back` (z, in the frame of the place), all that is out there. What he lies on and what he wears stay. It works from 9 to 32 degrees beside the front view on, or near him, never in the view that a place was built for; and only for the player's camera: `uSightHow` is 0 while the cube, the maps of the shadows, the mirror and the window's picture of the room are made. So a thing that has faded still throws its shadow. A material that is not of `kit.make` has to ask `isInTheWay(vPoint)` itself.

### 4.8 With less of it

What the Graphics screen turns off (BODY.md 7.5) is left out where it is made, so that it costs neither time nor memory:

- **`soft` off** (`STRAIGHT` in the materials): no veil. A material asks the maps of its lights itself, one look for the still room and five for his shadow, and with `blur` off too the scene is drawn once instead of twice. Who needs the first drawing as a sign (`onBeforeRender` of the mirror's leaf) is called all the same. `uCoarse` widens the slack where the maps are half floats.
- **`shadows` off** (`OPEN`): maps of 4 spots, cleared to "far away" and not drawn; the sun is where the window lets it in, by the sun's matrix alone (`through` in `shadows.js`).
- **`bounce` off**: no rays and nothing of triangles for them. `PLAIN` in `volume.js` fills the room's volume in one pass a lamp: a bright patch where it falls, the rest of its light evenly in the room; there is no near volume.
- **`mirror` off** (`DULL`): no cube; what shines shows the light of the air there. The mirror at the wardrobe keeps a small dull picture, every fourth time.
- **`glow`, `flesh`, `blur` off**: their pictures are not made.
- **No `EXT_color_buffer_float`** (most phones): maps in half floats. The meter of the eye is written as bytes on every device.
- A place that has a uniform of its own gives it a name of its own: without the veil those of the maps are in every material.

## 5. Materials

`kit.make(name, more)`; the list with all numbers is `MADE_OF` in `materials.js`.

| | |
| --- | --- |
| Wood, walls | `planks` (the desk's), `wood`, `boards` (the floor), `paint`, `iron` (painted), `wallpaper`, `plaster` |
| Hard | `enamel`, `glaze`, `steel`, `brass`, `plastic` (old cream, yellowing), `newPlastic`, `rubber`, `glass`, `glow` (shines by itself) |
| Paper | `paper`, `cardboard`, `tape` |
| Soft | `cotton`, `quilt` (the bed's patchwork), `curtain`, `terry`, `wool`, `plush`, `leather`, `foam` (sponge) |
| Grown | `cane`, `bristle`, `leaf`, `soil` |
| Wet | `water` (by `water()` of `soft.js`); any other with `wet` |

`wallpaper` alone is masks, not colours: `shell.js` has the paper of the walls.

`paper`, `leaf`, `curtain` let light through from behind. A sheet that lies on a table takes `through: 0`, or the sun on the table shines up through it and washes out what is written on it. A pane has two sides in one piece (`coat: 1`); of a vessel every side is a shape: `coat: 0`, and its inner side throws back a tenth where water touches it (`tumbler` in `proof.js`).

### 5.1 What can be changed

`colour`, `under` (what shows where the top is worn off, with `edges: true`), `rough: [times, plus]`, `bump`, `shine`, `metal`, `coat` and `coatRough` (varnish, glaze), `age: [worn edges, dust, grime, yellowing]` 0..1, `fuzz` (fibres that catch light at the rim), `soft` (light goes round), `through` (light from behind), `drinks` (how dark water makes it), `scale`, `shift`, `side`. Later, without a new shader: `material.set({ wet, wetTo: [world y, over cm], glow, colour, age })`.

### 5.2 One's own

- `surface`: GLSL inside `main` that changes `s` (`tint, rough, n, metal, shine, deep, coat, coatRough, fuzz, soft, through, glow`), `tilt` and `wet` from `at` (`p` world, `local`, `cm`, `edge`, `cloud`, `fine`, `form`); `own`: functions and uniforms before it, with `uniforms`; `point`: GLSL that moves `at` before the tile is read (the board under the reading glass); `shape` and `before` for the vertex. `NOISE_GLSL` is there: `rough`, `bumps`, `cells`, `scratches`, `rand`, `hex`.
- **A tile of one's own**: `tile: { name, cm: [w, h], px: [w, h], glsl }` with `void paint(vec2 p, inout Paint s)`, p in cm; it must repeat. Its sizes are powers of 2 that fit the cm: 20 texels a cm for what is looked at closely.
- Every other text of GLSL makes another shader to compile, 0.1 s and more on a device that never saw it: prefer uniforms. Until it is ready the thing is shown plain (part 2.4); `unseen: true` when that would look wrong.

### 5.3 Soft, loose, woven, wet (`world/soft.js`)

What is soft is not soft by its colour: it has fibres that stand off it, and they take the light of the skin they grow on.

| | |
| --- | --- |
| `coated(kit, geometry, 'terry' \| 'wool' \| 'plush' \| 'cotton', { more, how, place })` | a shape in that cloth **with its fibres**. `more`: for the material, `how`: for the fibres, `place`: as in `kit.put`. → `{ mesh, hairs, set }`; `set({ wet })` also lays the loops flat |
| `fibres(kit, geometry, material, { per, lean, comb, vary, clump, pieces, keep, spots })` | the same with a material of one's own, made with `fibre: [length, half its width, how much it bends, how dark its root is]`, cm. `per`: on a cm². `spots`: `[{ p, n, uv, long }]` instead of an even spread: tufts of a brush |
| `wicker(line, { stakes, thick })` | cane woven round stakes: `{ weave, rim, floor }` |
| `leaf({ long, wide, curl, cup })`, `LEAF` | a leaf from its foot, and what its material needs |
| `water(kit, { radius, y, deep, colour, murk, bend })` | water in a vessel, or a puddle: it climbs at its edge, takes its colour by its depth; `set({ ripple })`. What lies in it is made with `water: y` and `wetTo: [y, 0.3]`, in the world's height |
| `chance(seed)` | the same chance every time |

`kit.level.dense` thins them out and makes them wider by itself. They are thinner than a pixel and keep their coverage. Six triangles each: `terry` has 200 to a cm², `plush` 380, `cotton` 12, `wool` 26. **Give them to what is looked at from close**; from 60 cm away the tile alone is enough.

## 6. The bench

```
bun scripts/real-place.mjs desk --period evening --lamps lamp,bulb
bun scripts/real-place.mjs desk bed window floor mirror --period morning --lamps none --level middle
bun scripts/real-place.mjs window --hour 6.5 --weather rain --camera "10,14,20 0,3,0 35" --body none --time
bun scripts/real-place.mjs desk --state '{"flags":{"towel":{"wet":1}}}' --name wet
bun scripts/check-real-room.mjs            # all five places; --bench: their frames at full size
```

One command, one large picture in `shots/`, headless Chrome on the real card. `--body slumps|rises|spreads|none` is who lies there (the body in the plain materials of `standins.js`, whose hair takes no light); `--with skin,hair,parts` takes the real ones as they land.

**Look at it**: at least by lamp at night and in the morning sun, whole and from close (`--away 0.4`, `--camera`). What looks like plastic is redone. Everything a scene builds must hold at `light` too.

Two more places, for the bench alone (`world/proof.js`, a good place to copy from): `proof`, fourteen things of all materials on a corner of the desk; `samples`, materials on a ball and on a shape: `--state '{"flags":{"samples":{"names":["terry","wool"],"wet":1}}}' --body none`.

## 7. What is not there yet

- In direct sun ink on paper is pale, and strong colours turn a little neon: give what lies in the sun a duller `colour`.
- Glass bends nothing behind it, but for the snow globe and the reading glass on the sill (that one enlarges the board and what is painted on it, not a thing that lies under it), and what stands in water is only lifted, not broken at the surface.
- Light that glass and water gather on a table (caustics).
- Shining things show the place as it is from one spot, `probe`: what lies on the table is in it as if it were flat, and sits a little wrong when it is tall or close.
- `light` was seen in a phone's size, not on a phone.
- The street has no life: no car, no snow, no rain on the pane.
- Gaps for `body`: `LIGHT_GLSL` has no place for a second lamp and `roomLight(n)` no point; the curve and the spread are copied from its `stage.js` and belong in `common.js`; an instanced mesh of his (lashes, stubble) throws no shadow here.

## 8. As built

### real-room

- **In the view, 2026-12-24**: he is shown at all five places.
- **Speed, 2026-12-24**: one house for all places, a quick light first, the last places stay (part 2.2); what was made simpler comes back by itself (BODY.md 7.5).
- **What looked worst, 2026-12-24**: part 2.3, one after the other: him in the sun, the window at night, himself in the mirror, all the way round him, the bristles, the reading glass. The pile of the rug (`rug.js`: tufts that overlap, none on a grid) has no number that watches it: look at it.
- **The base, 2026-12-24**: `world/`: the stage, the light, the shell of the room, the simple furniture, 19 tiles, the bench and its check. Seen at morning, noon, evening and night in all five places.
- **The mirror in small things, 2026-12-24**: what shines shows the table it stands on in the right place; light that is given up half way leaves nothing on the card, and the check closes a place in the middle of it.
- **The materials, 2026-12-24**: `soft.js`, all materials looked at on a ball and on a shape by lamp and in the morning sun, and the corner of the desk (`shots/real-proof-evening-lamp.png`, `real-proof-morning-none.png`). It has 1.5 million triangles and takes 13 to 19 ms with nothing else in the picture: seven times what a scene may add; its things are there to be looked at, not to be copied whole.

### desk

- **Where**: `src/views/real/places/desk/`: `top.js` the table and its own tile (one picture of the whole top, so that nothing on it comes twice), `print.js` everything printed or written, on one sheet, `books.js`, `wall.js` the wall and the bin, `props.js` what stays on the table, `things.js` what can be picked up. Check: `bun scripts/check-real-desk.mjs` (`--only full`, `--list` for the triangles of each mesh).
- **Plan, measures, places, footprints and grips** are those of `src/scene/defs/desk.js`, `deskProps.js` and `src/objects/`. Only the bin has no place there: it stands on the floor to the right, beside the drawers. The towel lies in four layers.
- **States it shows**: period, weather and lamps by the base; `radio` (scale and red lamp), `flags` of sponge and towel (`wet`), spoon (`loaded`), bowl and basin (`full`), each mark. The calendar shows `state.date` if there is one, else this device's date, and turns by itself.
- **For the bench**: `flags.desk.only: ['jar', 'basin']` builds only those beside the table.
- **The eye**: `sunny` is a getter here, by the hour: the wall takes the evening sun full in the face, at noon hardly anything does.
- **What it adds** (full, middle, light): 174 000, 103 000, 49 000 triangles; 52, 52, 40 draws; 40, 10, 2.5 MB of tiles. At 1280 × 800 @2x a frame takes 2 to 3 ms more than with the simple desk, over the 1.5 of a place; at a quarter of the picture it is still 2, so it is not the surface that costs. What does is not found yet: a fifth fewer triangles made no difference that could be measured.
- **Not there**: the spoon in the bowl, the sponge in the basin and the towel over the basin's edge (the base has marks, no slots); the radio's scale lights nothing; no steam over the bowl.

### bed

- **The bed, 2026-12-24**: `places/bed/`, all of it by the 3D's plan, marks, footprints and colours. `duvet.js`: the patchwork (18 cm patches in the 3D's order, two yellow and two pink stars in sixteen, prints, seams, stitches, creases, lint) with its fill as shape; `press()` takes the fill out from under what lies there, by the outline of his own mesh for him. `lying.js` calls it when the last of the six is laid. `bedstead.js`, `litter.js` (comic, sock, nightstand with tissues, glass, tablets), `soft-things.js` (blanket, pillow), `worn.js` (the blanket on him), `rabbit.js`, `bottle.js`, `works.js` (music box, flashlight), `cloth.js` (skins, cushions, creases).
- **What it reads of the flags**: `blanket { slot: 'gotchii.top' | 'gotchii.cover', tucked: [left, right], wet }`, `pillow { up, wet }` (sat down when his mark is on it, y over 1), `musicbox { playing, crank, drum, side }`, `flashlight { on }`, `rabbit`/`bottle { wet }`. A thing on or under him in another slot has no picture of its own yet: it lies where its mark says.
- **Its size**: 195 000 triangles more than the bare room at `full`, 116 000 at `middle`, 40 000 at `light`; 48, 48 and 40 draws; 25, 6 and 2 MB of tiles. `scripts/check-real-bed.mjs` holds it to that; `--bench` puts it beside the bare bed. A frame costs about 3 ms more than the bare bed's at `full` (12.5 → 15.5, the least of 40, on a machine that was busy), twice what part 4 allows: about 1 ms of it is the shader of the duvet, 1 the things.
- **For the base**: when he moves or the camera turns, a pale piece of him stays where he was (`finish.js`: the spread is cut to the box he is in, and what is outside it is never cleared). His hair goes through whatever is laid on his head. `check-real-room --bench` allows 260 000 triangles at `full`, part 4 of this page 377 000. The tile `quilt` has patches of 9 cm and no stars; the bed has its own. There is no lamp a thing can carry: the flashlight lights only the duvet.

### window

`places/window/`, 2026-12-24: `town.js` (what lies outside), `townShapes.js` (its shapes), `birds.js`, `frame.js` (opening, sashes, board, curtains), `paint.js` (old paint that comes off in scales), `pane.js` (glass, fog, rain), `plants.js`, `things.js`. Check: `scripts/check-real-window.mjs`.

- **Outside is one picture**, painted when the hour (every two minutes of the game's clock) or the weather has moved: a sky with clouds lit by the sun of `sources.js`, five houses at 20 m, seven rows down the slope, seen twelve times through an open lens, one look a frame, with a shadow map of its own that is freed at once; the old picture stays until the new one is done. In a frame it costs one look into a picture. Live before it: the wires, three birds, the rain. `LOOK_GLSL`: `townAt(way, dull)` for all that looks out (drops, fog, the globe).
- **The simple street** of `outside.js` cannot be left out by `without`: its mesh is hidden and its picture shrunk to 4 × 4.
- **The eye**: `exposure` is a getter that takes the sky into account, and lets the night be dark. The camera is the place's own, a little lower than the 3D's, so that sky, wires and birds are in the wide picture.
- **Flags it reads**: `plant { water, grown }`, `pane { fog }`, `sky { flash, birds: ['sits' | 'goes' | 'away' | 'comes'] }`, `globe { snows }`, `handfan { on }`, `mister { full }`, `wet` of the four things. The 3D's drawing in the fog (its grid of digits) is not shown yet.
- **What shines shows the empty room**, by `roomMirror`; there is no mirror of its own here.

### floor

- **The rug by the door, 2026-12-24**: `places/floor/`: the knotted rug and its fringe (`rug.js`), boards, the light under the door and who breaks it (`hall.js`), the door with its frame, knob and hinges (`door.js`), the TV on its crate, the console and the leads (`telly.js`), cushion, fluff, wall plate and socket (`corner.js`), ball, markers, paper, two controllers in the colours of the 3D's (`COLOURS` of `src/objects/controller.js`), six notes (`toys.js`), written in a hand of our own (`writing.js`). Its check: `scripts/check-real-floor.mjs` (`--list`: what is heavy).
- **Size**: 44 draws (39 at `light`), 36.5 / 9.1 / 2.3 MB of tiles, 82 000 / 59 000 / 42 000 triangles beside the simple room, which is all that the 260 000 / 240 000 / 220 000 of `check-real-room.mjs` leave: less than part 3.5 allows. A frame at 1280 x 800 @2x costs about 2 ms more than the simple room, and about 3 with the TV on and somebody behind the door: over the 1.5 of part 3.5, measured while other tracks used the machine.
- **State of its own**, as the game has no words for it yet (`state.js`): `flags.telly { on }`, `flags.door { feet: [x, x] }` (cm from the door's middle, null: not there), `flags.plate { temperature }`. A note is there only while it has a mark.
- **What the base lacks**: a light for the tube (`tubeLight` in `telly.js` adds `telly` to `world.sources.all` and to `level`; to be taken over by `sources.js`); a gap whose light can be broken (`hall.js` takes it off the floor and the rug, not off the walls or him); a daylit hallway. The blanket and the pillow are the bed's things and are not here.

### mirror

- **The wardrobe mirror, 2026-12-24** (`places/mirror/`; `scripts/check-real-mirror.mjs`). `glass.js`: before the stage draws its veil, the scene is drawn once more from behind the silver, with a veil of its own, into a picture no larger than the part of the glass that is seen; so Gotchii and everything on the lid stand in it as they are at that moment. Over it lie worn silver, specks, smears, a ground edge, and the bank of fog of the 3D. Nobody is in the scene; and where the bank is whole only light scattered over 8 cm comes through, with lamps held to about white: a head put there on purpose leaves no edge (the check does it, at `full` and `light`).
- Built with it: the leaf with its brass frame, stickers and taped cards (`door.js`), the trunk (`trunk.js`), the wardrobe with covers, boxes and toy glasses (`wardrobe.js`), the bed and nightstand beside it, nearer than the base's simple ones can bear (`bed.js`), camera, comb, scissors and photos (`things.js`), hat and sock, lying and worn (`hat.js`, `sock.js`, `worn.js`).
- **Its cost**: at `full` about 5 ms a frame over the bare room, 2 to 3 of them the glass, where a scene should add 1.5; 187,000 triangles and 50 MB of tiles more. The picture in the glass comes on top of `bytes()`: `mirror().bytes`.
- Not there: the glass is not in what other shining things show; worn cloth throws the shadow of the body at rest; what is drawn on a photo by hand; the holes cut in the hat are where the 3D has its eyes. The back of the wardrobe is darkened by hand, since the room's 14 cm cells bring daylight through the wall.
