# Kids' tattoos

Built: the 24 realistic designs, the folder in the game, and the folder to leaf through in the view `real` (part 6). Not built yet: putting them on him (part 4, points 2 to 8), the pixel versions, the other views.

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
2. **Place it**: take one, peel off the clear film, lay it face down on him in the near view. Move and turn it until it is right. The paper shows the picture faintly, mirrored.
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
- Needs: real skin that takes a picture, the near view, realistic hands or a stand-in for them (hands are not part of the realistic view yet).

## 6. As built

**The folder in the game**, `src/game/tattoos.js` (no DOM): `PAGES` (`beasts`, `space`, `tough`, `sweet`: six ids each), `DESIGNS`, `createTattoos`. The core holds it (VIEWS.md 4.2):

```js
state.tattoos = { have: { snail: 2, moon: 1 }, fresh: ['moon'] }   // how many of each; what came since the folder was last looked at
core.control('tattoos', 'seen')                                    // it was looked at: `fresh` is empty
saved.tattoos = { have, fresh, days: ['2026-12-24'] }              // days: those that had their pack
```

A pack comes in the turn in which the game's date is one that had none, whoever asked for that turn, and when a saved game is opened on such a date. It is no fact of the text: nothing tells it, no story asks for it. Every reset leaves it.

**The drawings**, `src/tattoos/`: `paths.js` (lines from a few points), `print.js` (the pen, the inks, the plates), `draw/<page>.js` (six designs each, on a sheet of 1000 × 1000), `index.js`:

```js
tattoo(id, px) → { print, line, white }   // canvases: as it is on the paper, clear round its white rim; its dark line alone; its silhouette
SHINES[id]     → 'foil' | 'glitter' | 'glow' | undefined
```

A pen draws from back to front on three plates, white, colour and line; a shape covers what is under it on all three. The printer lays the colours a little beside the line, adds the screen of fine dots and small faults, and makes every design fill its square. All 24 share `INK`, the eyes (`eye`, `dot`, `shut`), the cheeks, the shade of growing dots and the line that leans to the lower right. Names: `src/tattoos/strings.js`.

**The folder in the view `real`**, `src/views/real/folder.js`, `folder-style.js`: a button beside the light, with the count of what is new; a blue vinyl ring binder over the picture, a page of six plastic pockets (three across, two on an upright window), tabs 1 to 4. A page turns by the tabs, by ‹ and ›, `←` `→`, `1` … `4`, and by a swipe, which takes the page along. `T` opens and shuts it, Esc, ✕ and a press beside it shut it. `folder=1` … `4` in the address opens it at that page; the page where one left it is kept in `ttg:real` (`folder`). What came new is marked until it is shut. While it is open the arrow keys do not move the camera.

**To look at them**: `bun scripts/tattoo-sheet.mjs` (all 24, 2400 px wide), `bun scripts/tattoo-sheet.mjs snail,bat 600` (these, large and as small as on him). **Check**: `bun scripts/check-tattoos.mjs`.
