# Kids' tattoos

Built: the 24 realistic designs, the folder in the game, the folder to leaf through in the view `real`, and putting them on him there with water (part 6): laid, rubbed wet, peeled off, washed away in any view. They age and crack, foil and glitter shine, two of them glow in the dark, and hair is in the way. Not built yet: the pixel versions, the other views.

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
- Order: the 24 realistic designs on one sheet for the owner to see; the tattoo on the real skin; folder, water and peeling; then the pixel versions and the other views.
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
| `wet` | the sponge is the pointer: held and rubbed it makes the paper see-through; at nine tenths the rest drinks it. ↩ goes back to `lay`. From 35 % on, a green button takes the paper off already | Enter wets a third; Backspace goes back |
| `peel` | any corner, pulled across; let go, it stays as far as it was peeled; off at 86 % of the way. Faster than 26 cm a second it tears | Enter peels a third |
| `there` | it is in the game. One more, or done: the camera goes back | Enter: done |

✕ and Esc put the paper back into its pocket at any time before it is off. Beside him a drag goes round him, two fingers and the wheel come nearer. Who does nothing for a second sees the sponge rub and the corner lift by themselves. He has to be right side out.

**What stays on the paper**: a spot that is less than a fifth wet stays there whole, one that is half wet comes off whole. Where the paper is torn off, rags of it stay, large and small, about a quarter to a half of what goes at that speed. One sees them on the underside of the paper, and `left` of the tattoo has the holes.

- `frame.js` (pure): how a flat square lies at a spot of him, and how high the skin stands over it. The same for the paper and for the picture in the skin.
- `ink.js`: the tattoos in the skin's own shader (`inkOn`): one layer of one texture for each (768, 512 or 384 px by the level), with its flakes already cut out. They are lit, wet and dirty as the skin is, and follow the pose. A picture for the skin is a flat square laid on it at that place, so it is as large and as straight on every shape; it lies on the mean of the skin 18° round (`under` in `frame.js`), not on the slope of a lid.
- **What the film does** (`skin/shader.js`): pores and furrows darken it, the more the slacker he is there; it is a little smoother than skin. With `wear`, and where he is drawn wide, it cracks in small plates, in some places before others, and loses colour. `SHINES` of `src/tattoos/index.js` says which are special, `shine` of `print()` where: a layer of its own in the texture. **Hair** (`hairsIn` in `ink.js`): where a hair lies the paper does not reach him, so the print has a gap along each hair that he has in this view; between them it holds. Foil (`beetle`) mirrors the room in colours that go with the side one looks from; glitter (`comet`) is grains that lie each its own way; what glows (`moon`, `ghost`) gives a little light always, which one sees when the lamps are off, since the eye opens wide.
- `sheet.js`: a maker as in BODY.md part 8 (last in `MAKERS`): the paper, which curls round a roll of 0.42 cm where it is peeled, and the sponge. `look.paper` and `look.sponge` say what there is; without them they cost nothing but their shaders.
- `laying.js`: the steps, the pointer, the keys, the sounds (`src/views/shared/synth.js`). `hints.js`: the pictures and the look of the card.

**To look at them**: `bun scripts/tattoo-sheet.mjs` (all 24, 2400 px wide), `bun scripts/tattoo-sheet.mjs snail,bat 600` (these, large and as small as on him). **Check**: `bun scripts/check-tattoos.mjs`.
