# Kids' tattoos

Queued, not built. It starts when the realistic 3D is done: Gotchii's real skin (docs/BODY.md) and the realistic scenes.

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

## 3. The 24 (provisional), four pages of six

Our own drawings, made in code, no brand and no known character. Bold dark outline, few flat bright colours, a little out of register, as cheap prints are.

| Page | Tattoos |
|---|---|
| **Beasts** | snail with a lit window in its shell · bat hanging upside down · goldfish in a knotted bag · T. rex with a sticking plaster · cat with its back up · beetle (foil) |
| **Space** | planet with a ring · rocket · sleeping moon in a nightcap (glows in the dark) · comet (glitter) · saucer lifting a cow · little tin robot |
| **Tough** | anchor · heart with an empty banner · skull with a bow · burning die · lightning · dagger through a doughnut |
| **Odd and sweet** | tooth with wings · eyeball on legs · strawberry with a grin · mushroom · rainbow from a cloud · ghost (glows in the dark) |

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
