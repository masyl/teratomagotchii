# Placement, overlap and physics

How objects find their place, why nothing merges, and where physics is allowed. Part 1 is the
owner's words. Parts 2 to 7 are a proposal written in his side chat on 2026-12-22; he asked for it
to be documented and passed to the main development flow. Part 8 lists what he has not decided.

## 1. The owner's words

> Object collisions and overlap is not really adressed at the moment.
> And I dont want us to create a full physics simulation.
>
> But we need to fix:
>
> * Objects should not overlap and merge into each others (including hands)
> * When taking or placing objects, they should not just pile up. Instead the game should guide
>   object to a surface placement that makes sense or place the object in relation to the other
>   objects that make sense.
> * The place where an object would be "auto-placed" other than the surface could be hinted at
>   using just a faint outline of when the object will be placed/used.
> * as for the surface itself, I would adopt some king of invisiblle grid system when occupied grid
>   squares are "occupied" to simplify the job of placing objects in a crowded area.

Then, on the proposal below:

> I would still like to have physics involved for many game elements (ex.: Dropping a jar of
> candies on the table). But I dont want physics to be part of the gameplay unless its intended.

## 2. The principle

Three layers, each with one job:

| Layer | Decides | Is it physics? |
| --- | --- | --- |
| **Placement** (grid and slots) | where an object rests | No. Rules. |
| **Separation** | that moving things do not pass through others | No. Simple shapes pushed apart. |
| **Staged physics** | how chosen things fall, spill, roll and settle | Yes, but only where an object or a moment asks for it. |

Where a thing ends up for the purposes of play is always decided by placement. Physics is there to
be watched and enjoyed, and becomes part of play only where a design says so.

## 3. The invisible grid

- Each surface a thing can rest on (the desk, later the bed, the sill, the rug) carries a grid of
  small squares, about 4 cm.
- The rules of the squares are one module, `src/core/squares.js`. The room in 3D and the view from above (docs/VIEWS.md, part 11.3) both
  use it, each with its own places.
- Every object has a **footprint**: the squares it covers, taken from its base (a round bowl, a
  long spoon, a wide basin). A long object's footprint turns with it, in quarter turns.
- Putting an object down marks its squares occupied; picking it up frees them.
- Gotchii occupies squares too. They move with him when he wobbles away or is carried.
- Fixed props (the lamp's foot, the radio, the books) occupy their squares for good.
- The grid is never drawn in play. The owner: "Make sure it has a debug mode button to toggle the
  grid visibility". A button in the debug panel (and a URL parameter for the checks) draws the
  grid on every surface: free and occupied squares in different tints, each object's footprint,
  the slots, and the spot the held object would take. It is part of release P.1.

## 4. Guided placement

- While a hand holds an object, the game keeps finding the nearest free spot to where the hand
  aims that fits the whole footprint.
- Letting go puts the object there with a short slide. It never lands on something else.
- In a crowded area the search goes outward to the closest fit.
- If nothing fits anywhere on the surface, the hand refuses to let go (the refusal that exists). A place right behind Gotchii,
  where the thing could not be taken again, counts as none.
- Picking up is the reverse: the nearest object under the hand's aim, as today.
- What was taken out of a slot goes back there when the surface has no room for it.
- Where a thing lies is one list for every view (`state.lies`, VIEWS.md part 6.5). **Released.**
- Objects restored from the saved game, or put back by a reset, go through the same rules.

## 5. Placement in relation to other objects

Some pairs have named **slots**. When the hand is near one, the slot wins over the grid.

| Held | Slot |
| --- | --- |
| Spoon | resting in the bowl |
| Sponge | on the basin's rim, or in the water |
| Towel | draped over the basin's edge, or over Gotchii |
| Brush | beside Gotchii |

- A slot holds one object and counts as occupied while filled.
- Where the held thing is also a tool there, using it comes first: a press leaves it in the slot once there is nothing left
  to do (the spoon is full, the sponge is soaked, Gotchii is dry), or at any time from the table beside the host.
- An object declares the slots it offers and the slots it accepts, so each new object of the scene
  track (docs/SCENES.md) brings its own.
- Stacking exists only through slots. There is no free piling.

## 6. The hint

- A plain grid spot gets no hint: the object settles there.
- A slot or a use gets a **faint outline of the held object, drawn where it will end up** (the
  spoon ghosted in the bowl, the towel ghosted over Gotchii).
- It is the same one-pixel outline as "what will be acted upon", so the player reads one visual
  language.

## 7. Nothing merges, and where physics comes in

**Separation (always on)**
- Resting objects cannot overlap: the grid forbids it.
- A hand and what it carries are kept out of what stands there: they slide back toward the player's eye, so they stay under
  the pointer, and pass before or above it. The shapes come from the objects themselves.
- Hands stop at the table top and slide around objects and each other.
- Hands do not shove resting objects by accident.
- What is put down is set down: the hand does not swing it up over its neighbours first.
- Intended contacts are exempt: a hand on what it holds, a tool on Gotchii, the spoon in the bowl.

**Staged physics (only where intended)**
- An object or a moment can ask for real motion: a jar of candies dropped on the table, the
  candies scattering and rolling; a ball bouncing; a snow globe's flakes; water sloshing.
- It runs in a small, bounded simulation for that thing only, for a short time, then the pieces
  **settle into placement**: each one ends on a free grid spot or in a slot, so the table is
  orderly again and the saved game holds plain positions.
- Small loose pieces (candies, clippings) may be purely for show, or may be things to pick up one
  by one: the object's design says which.
- Physics never decides a care outcome, and never moves an object the player did not act on,
  unless that object's design says so (the ball is meant to knock things; the bowl is not).

## 8. Not decided yet

1. Which objects and moments get staged physics after the jar of candies, the owner's example,
   which has it.
2. Whether the staged simulation stays hand-written. The jar runs on a small one of its own, no
   library: round pieces only. The owner asked for no full physics simulation.
3. Whether stacking is ever allowed outside slots. Default: no.
4. Whether hands may push resting objects on purpose (a deliberate shove). Default: no.

## 9. Proposed releases

One release per line, each live as soon as it works.

| Release | What |
| --- | --- |
| P.1 | **Released.** The grid, footprints and guided placement on the desk. Nothing piles up. |
| P.2 | **Released.** Slots between objects, with the hint outline. |
| P.3 | **Released.** Separation: hands and carried objects no longer pass through things. |
| P.4 | **Released.** Staged physics, with one first object to prove it: the jar of candies. |

On an upright screen a thing may be at home in a slot (the spoon across the bowl), so that the desk
keeps room for two carried things: docs/ARCHITECTURE.md §8.1 and §10, `scripts/check-spare.mjs`. **Released.**

P.1 to P.4 are live, so each new object of the scene track is built with a footprint and its slots
from the start.
