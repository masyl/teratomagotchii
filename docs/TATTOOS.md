# Kids' tattoos

Built: the 24 realistic designs, the folder in the game, the folder to leaf through in the view `real`, and putting them on him there with water (part 6): laid, rubbed wet, peeled off, washed away in any view. They age and crack, foil and glitter shine, two of them glow in the dark, and hair is in the way. And the 24 as pixel art, seen on him in the pixel 3D (part 7), and put on him there out of the same folder with the same water and peeling (part 8). The views from above and LCD draw those on him, and the view told tells them (part 9).

## 1. The owner's words, 2026-12-24 (verbatim)

> lets design a bunch of kids tattoos, the kind that you apply to the skin with water and peeling it out. You get random tatoos from a tatoo collection folder. multiple pages. you decide where to put them in close up mode. cleaning him removes the tatoo.  queue this for after the realist 3d. tatoos have a realist and 2d pixel version. start with the realist ones. a choice of 24 tatoos. multiple at once allowed.

## 2. What that settles

- 24 tattoos, in a folder with several pages. Which ones you get is random.
- You choose the place on him, in the near view (the camera close to Gotchii).
- Put on with water, and the paper is peeled off.
- Several on him at once.
- Cleaning him takes them off.
- Each has two versions: a realistic one, made first, and a 2D pixel one.
- After the realistic 3D.

## 3. The 24, four pages of six

Our own drawings, made in code, no brand and no known character. Bold dark outline, few flat bright colours, a little out of register, as cheap prints are.

| Page | Tattoos |
|---|---|
| **Beasts** | `snail` a lit window and a chimney in its shell · `bat` hangs from a twig and drinks cherry juice through a straw · `goldfish` in a knotted bag that leaks, and he has seen it · `trex` a sticking plaster, and a lollipop for being brave · `cat` with its back up, for a duckling · `beetle` a smiling face on his back (foil) |
| **Space** | `planet` keeps its ring up like a hoop · `rocket` its captain is a chicken · `moon` asleep in a nightcap (glows in the dark) · `comet` a star that shouts with joy, three tails (glitter) · `saucer` lifts a cow, who goes on chewing · `robot` a daisy grows on his tin head |
| **Tough** | `anchor` with a swim ring · `heart` strong arms and an empty banner · `skull` a bow with dots and one gold tooth · `die` its five is a face; somebody toasts a marshmallow over it · `lightning` in a mood, with a plug · `dagger` through a doughnut |
| **Odd and sweet** | `tooth` with wings and a halo, a gap in its own teeth · `eyeball` walks in rubber boots · `strawberry` in sunglasses · `mushroom` lifts his cap: one hair, a moustache · `rainbow` a cloud puts out its tongue · `ghost` odd socks under the sheet (glows in the dark) |

## 4. How it goes (provisional)

1. **The folder** opens to its pages, six pockets on each; empty pockets show a grey outline. There are six random ones in it at the start, and a small random pack of three each game day. Doubles are kept. One that is used is gone from its pocket.
2. **Place it**: take one, peel off the clear film, lay it face down on him in the near view. Move and turn it until it is right. The paper shows the picture faintly through its back, the way round it will be on him.
3. **Wet it**: press the damp sponge on the paper until it goes see-through all over. A dry spot stays on the paper: the tattoo has a hole there.
4. **Peel it**: pull the paper off by a corner. Slowly it comes off whole, too fast and a bit tears.
5. **On his skin** it moves, stretches and creases with him, a thin film with a slight shine, skin pores through it, cracked at the edges after a while.
6. **Hair is in the way**: on a hairy place it holds only between the hairs. Shave him first.
7. **They may overlap.** The last one is on top.
8. **Washing**: soap, water and rubbing take it off in flakes where one rubs, so half a tattoo can be left. Water alone only dulls it.

## 5. For who builds it

- A tattoo is kept like his other parts: `{ id, kind: 'tattoo', design, at: [az, el], turn, size, wear }` on the globe of his body, so that every view can show the same ones. Missing and washed spots are a small mask of its own.
- Each design is one vector drawing in code. The realistic version is made from it (film, print dots, foil, glitter, glow). The pixel version is drawn by hand on a small grid from the same motif, not scaled down.
- Order: the 24 realistic designs on one sheet for the owner to see; the tattoo on the real skin; folder, water and peeling; the pixel versions (part 7); then the other views.
- Hands are not part of the realistic view yet: the pointer is the hand, and in the second step the sponge.

## 6. As built

**The folder in the game**, `src/game/tattoos.js` (no DOM): `PAGES` (`beasts`, `space`, `tough`, `sweet`: six ids each), `DESIGNS`, `createTattoos`. The core holds it (VIEWS.md 4.2):

```js
state.tattoos = { have: { snail: 2, moon: 1 }, fresh: ['moon'], on: [ … ] }   // how many of each; what came since the folder was last looked at; those on him
core.control('tattoos', 'seen')                                    // it was looked at: `fresh` is empty
core.control('tattoos', { put: { design, at, turn, size, left } }) // one goes out of its pocket and onto him; refused when there is none, or 24 are on him
saved.tattoos = { have, fresh, days: ['2026-12-24'], on }          // days: those that had their pack
on[i] = { id: 't1', kind: 'tattoo', design: 'snail', at: [az, el], turn, size: 1.8, wear: 0, left: 'ffff…' }
```

`at`: a place of the globe (BODY.md part 2), the same for every shape of him. `turn`: degrees against the clock as one looks at him, from his own up. `size`: half its width, cm. `wear` 0 … 1: how dull. `left`: what is left of it, 16 × 16 spots row by row from its top left, each a digit 0 (gone) … f (whole). The last of the list lies on top.
**What takes them off**: every `Toma washes Gotchii.`, whichever view it comes from, takes 3 to 6 of 15 from each spot, so three or four take one off. A view that knows where he was rubbed says it before: `core.control('tattoos', { rubbed: [[az, el], …] })`; then the next washing takes 1.8 times as much there and nothing 3.2 cm away (the 3D: `washed` of `src/gotchii/index.js`, `src/views/three/desk.js`); with fewer than 8 spots that hold it is gone. Wetness that comes without washing adds a quarter of itself to `wear`, a new day 0.12. Every reset leaves them, as it leaves the folder.

A pack comes in the turn in which the game's date is one that had none, whoever asked for that turn, and when a saved game is opened on such a date. It is no fact of the text: nothing tells it, no story asks for it. Every reset leaves it.

**The drawings**, `src/tattoos/`: `paths.js` (lines from a few points), `print.js` (the pen, the inks, the plates), `draw/<page>.js` (six designs each, on a sheet of 1000 × 1000), `index.js`:

```js
tattoo(id, px) → { print, line, white }   // canvases: as it is on the paper, clear round its white rim; its dark line alone; its silhouette
SHINES[id]     → 'foil' | 'glitter' | 'glow' | undefined
```

A pen draws from back to front on three plates, white, colour and line; a shape covers what is under it on all three. The printer lays the colours a little beside the line, adds the screen of fine dots and small faults, and makes every design fill its square. All 24 share `INK`, the eyes (`eye`, `dot`, `shut`), the cheeks, the shade of growing dots and the line that leans to the lower right. Names: `src/tattoos/strings.js`.

**The folder in the view `real`**, `src/views/real/folder.js`, `folder-style.js`: a button beside the light, with the count of what is new; a blue vinyl ring binder over the picture, a page of six plastic pockets (three across, two on an upright window), tabs 1 to 4. A page turns by the tabs, by ‹ and ›, `←` `→`, `1` … `4`, and by a swipe, which takes the page along. `T` opens and shuts it, Esc, ✕ and a press beside it shut it. `folder=1` … `4` in the address opens it at that page; the page where one left it is kept in `ttg:real` (`folder`). What came new is marked until it is shut. While it is open the arrow keys do not move the camera.

**Putting one on him**, `src/views/real/tattoos/`. A press on a pocket takes that one out and shuts the folder; `tattoo=<design>` in the address begins with it, when one has it. The view's own controls are away meanwhile; at the lower edge stands a card with a moving picture of what is to be done, a few words, and the buttons.

| Step | With a pointer | Keys |
| --- | --- | --- |
| `lay` | the camera comes so near that the paper fills a good third of the picture. The paper lies on him under the mouse or the finger, upright in the picture; letting go lays it. ‹ › go round him, the two arrows turn the paper by 15° | arrows, `+` `-`; `R`, `Shift+R`; Enter lays it |
| `wet` | the sponge is the pointer: held and rubbed it makes the paper see-through; at nine tenths the rest drinks it. ↩ goes back to `lay`. From 35 % on, a button takes the paper off already | Enter wets a third; Backspace goes back |
| `peel` | any corner, pulled across; let go, it stays as far as it was peeled; off at 86 % of the way. Faster than 26 cm a second it tears | Enter peels a third |
| `there` | it is in the game. One more, or done: the camera goes back | Enter: done |

✕ and Esc put the paper back into its pocket at any time before it is off. Beside him a drag goes round him, two fingers and the wheel come nearer. Who does nothing for a second sees the sponge rub and the corner lift by themselves. He has to be right side out.

**What stays on the paper**: a spot that is less than a fifth wet stays there whole, one that is half wet comes off whole. Where the paper is torn off, rags of it stay, large and small, about a quarter to a half of what goes at that speed. One sees them on the underside of the paper, and `left` of the tattoo has the holes.

- `frame.js` (pure): how a flat square lies at a spot of him, and how high the skin stands over it. The same for the paper and for the picture in the skin.
- `ink.js`: the tattoos in the skin's own shader (`inkOn`): one layer of one texture for each (768, 512 or 384 px by the level), with its flakes already cut out. They are lit, wet and dirty as the skin is, and follow the pose. A picture for the skin is a flat square laid on it at that place, so it is as large and as straight on every shape; it lies on the mean of the skin 18° round (`under` in `frame.js`), not on the slope of a lid.
- **What the film does** (`skin/shader.js`): pores and furrows darken it, the more the slacker he is there; it is a little smoother than skin. With `wear`, and where he is drawn wide, it cracks in small plates, in some places before others, and loses colour. `SHINES` of `src/tattoos/index.js` says which are special, `shine` of `print()` where: a layer of its own in the texture. **Hair** (`hairsIn` in `ink.js`): where a hair lies the paper does not reach him, so the print has a gap along each hair that he has in this view; between them it holds. Foil (`beetle`) mirrors the room in colours that go with the side one looks from; glitter (`comet`) is grains that lie each its own way; what glows (`moon`, `ghost`) gives a little light always, which one sees when the lamps are off, since the eye opens wide.
- `sheet.js`: a maker as in BODY.md part 8 (last in `MAKERS`): the paper, which curls round a roll of 0.42 cm where it is peeled, and the sponge. `look.paper` and `look.sponge` say what there is; without them they cost nothing but their shaders.
- `laying.js`: the steps, the pointer, the keys, the sounds (`src/views/shared/synth.js`). `hints.js`: the pictures and the look of the card.

**With 24 on him** the folder says at once that there is no room, with a picture of the sponge, and none leaves its pocket (`tattoo=` in the address opens the folder then).

**To look at them**: `bun scripts/tattoo-sheet.mjs` (all 24, 2400 px wide), `bun scripts/tattoo-sheet.mjs snail,bat 600` (these, large and as small as on him). **Check**: `bun scripts/check-tattoos.mjs`.

## 7. The pixel versions, as built

**Drawn by hand**, `src/tattoos/pixels.js`: `pixelsOf(design)` → 16 rows of 16 letters, `COLOURS` says which colour each is (his palette, the markers' inks and a few beside), `.` is clear. `DOES`: the letters that do something: foil, glitter, glow.

**Why 16 × 16.** So many pixels of the game a tattoo of the usual size covers on his front, across (3 px a pixel):

| | near him | ordinary view |
| --- | --- | --- |
| 1280 × 800 | 45 | 19 |
| 390 × 844 | 30 | 10 |

So a pixel of a tattoo is never smaller than one of the game but on a phone from afar. It is also 2.2 mm on him, as a cell of the marker is, and just one spot of `left`.

**On him in the pixel 3D**, `src/gotchii/tattoos.js`: a part of the skin's own material (`material.dress`, which the texel materials of `src/stable` take along). Each vertex knows where it is on the ball at rest (`tatAt`); from there a pixel of the picture finds its place on each tattoo, as `wash()` of `src/game/tattoos.js` does. So they are squeezed, stretched, turned, lit and toned with the skin, in both renderers, in mirrors and on photos, and what lies on the skin lies on them: hair, water, creams, the marker (which is drawn in cells there, also where it covers a whole triangle). Shade, dirt and the light that goes through him make them darker or lighter as they do the skin.

- `gotchii.tattoo(state.tattoos.on)`: at the start and at every turn (`src/views/three/desk.js`).
- **Smaller than the game's pixels** (from 0.7 of a tattoo's pixel to one of the game on) a pixel is the mean of nine places, so that no line comes and goes while he moves; nearer it is one place, hard.
- **What is gone**: a pixel stays while `left` of its spot, less with `wear`, is over a number of its own; so a spot that is half washed loses half of its pixels. `wear` lets the skin through too.
- **On hair** 15 to 60 % of the pixels are missing, by how much of the skin there is hair now: shaved to stubble he takes more, bald all of it.
- **Foil** goes through four colours in slanting stripes and **glitter** lights other pixels, by steps of 9° of the angle one sees them at; glitter also by itself, 1.6 times a second. **Glow** gives a little light always. All inks are 1.35 times as bright as in `COLOURS` (`GAIN`).

**To look at them**: `bun scripts/tattoo-sheet.mjs pixel` → `shots/tattoos-24-pixel.png`, each beside its realistic one. **Check**: `bun scripts/check-tattoos.mjs --part game,3d`.

## 8. Putting them on in the pixel 3D

**The folder**, `src/views/three/tattoos/folder.js`: the same pages, words and rules as in part 6, in the HUD's look, its pictures the pixel ones at a whole number of px (9, 6 or 3; three, two or six pockets across, whichever are largest). It is a menu of the HUD (`hud.menu === 'tattoos'`), the last entry of the menu "Hair and tattoos" (`hair-tattoos`, `C` then `6`), which says how many are new. Its page is kept as the setting `folder`. In the address: `folder=1…4` opens it, `tattoo=<design>` takes one out of it at once.

**The steps**, `src/views/three/tattoos/index.js` (`game.tattooing`): the paper, the sponge and the pulling fingers are things of the hand as the razor is (`src/objects/tattooTools.js`, made by `createHairTools`): from nowhere, not saved, never a deed of the text. The camera comes near with them (ARCHITECTURE §10.7). What water and pulling do is `src/tattoos/water.js`, shared with the view `real`: the same strokes leave the same `left`.

- **lay**: over him the paper is part of his skin (`gotchii.paper(…)`: two more pictures over his tattoos, `src/tattoos/sheet.js`), so one sees it lie where it will be, bent as he is; beside him it hangs from Toma's fingers. It stands upright in the picture, and two buttons or `R` and `Shift+R` turn it by 15°. A press on him lays it (the game knows nothing of it before it is peeled), or `Enter`; `Esc` or ✕ puts it back into its pocket. He is turned as always in the near view.
- **wet**: the game's own sponge, wet as it is needed at every place (the one of the desk is out of sight meanwhile), wets the paper with its end; it goes grey and the picture comes through. It wets no other tattoo and does not wash him. At 90 % the rest drinks it; from 35 % a button pulls it off early, and what is dry stays on the paper. `Backspace` or ‹ puts the paper somewhere else, `Enter` wets a third.
- **peel**: the corner farthest from the hand curls up. One takes it, or the nearest other corner, and pulls across: the line where it holds follows at 0.62 of the way of the pointer, the part that is off (`createFlap`) hangs between that line and the fingers, and the tattoo shows where it was. Faster than 26 cm a second it tears. `Enter` peels a third.
- **there**: the game has it (`control('tattoos', { put })`), the paper hangs from the fingers for a moment and is gone, the hands rest beside him until the pointer moves, and one takes another or is done.

A card at the lower edge shows the step as a small moving picture (`hints.js`), with few words. Whoever takes something else, changes place or steps back has the paper back in its pocket.

**Check**: `bun scripts/check-tattoos.mjs --part on`.

## 9. In the other views

They read `state.tattoos.on` and nothing else; a tattoo is put on in the two 3D views, and washed off in any. No fact and no line of a story depends on them.

**From above and LCD** he is drawn from his front in few pixels. `src/tattoos/flat.js`: a tattoo lies there flat and whole at its place, not foreshortened, and turned by quarters, or nobody would know it again. One on his back is not seen.

- **From above** (`src/views/top/tattoos.js`): he is 60 pixels wide, so each of the 16 × 16 pixels of `src/tattoos/pixels.js` is one of the screen, in the nearest of the sixteen colours (there is no green: what is green is blue-green). Hair, eyes and the blanket lie over it; what is washed off is dithered away. The mirror shows those on his back, two thirds as large.
- **LCD** (`src/views/lcd/tattoos.js`): a stamp of 9 × 9 dots for each of the 24, drawn anew for so few, with one clear dot around it in his shade. It lies under his hair, eyes, mouth and dirt, so what the facts say of him can still be made out even with 24 on him. A dot goes when half of it is washed off. Inside out, none is seen.
- **Told** (`src/tattoos/told.js`, words in both languages): `wearing(on, lang, isInsideOut)` is the line under "Now": up to three are described, each with its place (`whereOf`: ten places, from the forehead to under his belly) and how much of it is left; more are named. `changed(before, on, lang)` is what the log says of a turn: one that is new on him with its name, place and picture, and those that a washing took off, by name. A new game, a story opened or another language tells nothing of the kind. The terminal does not tell them.
