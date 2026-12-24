# The game told: playing in text alone

The second way to play the whole game, side by side with the picture. The owner's words, spoken on
2026-12-24, with what follows for the story language ([STORY.md](STORY.md)). Nothing here is built.

## 1. Why the story language came from interactive fiction

The owner, on his earlier project (Yarn) and what it taught him:

> for blind people, playing games is often a really poor experience. But when you're working with
> interactive fiction, the same kind of interactive fiction that we had back in the days where it
> was DOS and terminals, the experience can be very similar or almost the same.

> because we can have a rich text description, very detailed descriptions of every object in the
> room, a blind [player] could even have access to a layer of description that is even more
> interesting than somebody playing out of the graphical interface.

> Somebody could play with just doing actions from a menu. Let's say you have a brush that's on the
> table. Well, he could ask for what's on the table. He would get the list of objects, and there he
> could simply go and say take brush, and then he would get an answer saying you picked up the
> brush, and if there's something reacting on the screen, it could be read aloud. [...] Gotchii is
> happy and purring. Instead of showing Gotchii being happy and emitting purring sound, well, the
> player could just see it as text.

> the game has a graphical experience, but also could be played fully only in text. Up to now, I
> don't believe there's nothing stopping us from having those two experiences side by side.

## 2. The rule

Everything the game is can be played in text alone: one world, two ways in. Neither is a lesser
version of the other; the told game may even say more than the picture shows.

## 3. What it takes (the session's reading)

The world is already sentences, and so is what happens in it. Four things are to add:

| What | In the language | Today |
| --- | --- | --- |
| **Looking** | `ask('Desk')`, `ask('Something is on the Desk')` | Exists: the world answers in sentences. What lies where is only partly reported. |
| **Describing** | `Brush has Description "A flat brush, three teeth missing."` Sentences like any other: written by storytellers, changed by a layer (a dream describes the same brush otherwise), given again in French | Not there. |
| **Doing** | What the hands do, said as sentences the game carries out: `Toma takes the Brush.` `Toma brushes Gotchii.` `Toma puts the Brush on the Desk.` `Toma goes to the Bed.` With, at any moment, the list of what can be done now, as for the lines | Not there: today the story only hears of these after the hands did them. This is the old idea of Yarn, an action is a sentence too. |
| **Telling** | What happens, put into a sentence for the player and not only for the rules: `Gotchii purrs.` becomes "Gotchii is happy. He is purring." | The moments exist; their telling does not. |

A player then goes through a menu: what is here, what can I do, what can I say; picks; and is told
what came of it. Nothing typed is needed (STORY.md, "No writing asked of the player"); typing or
speaking a command may be offered beside the menu.

The same four things are what an agent needs to play or test the game through the door, and what a
condition needs to be a detour told in words (CONDITIONS.md part 6).

## 4. Read by the player's own screen reader (decided by the owner)

The told game is plain text on the page, made to be read by the screen reader the player already
has, at his speed and in his voice. The game does not speak it with a voice of its own.

So what is told has to be real text in the page, in the order it happened, announced when it is
new, and every choice a real control that can be reached and pressed without a pointer.

## 5. In a terminal (asked for by the owner, to try)

> what I would like to try is a way to play the game through a terminal interface, like basically
> something that you would play [in] an actual real terminal emulator.

The told game, outside the browser: a prompt, the menu of what can be done and said, the telling of
what came of it. The session's notes on what it asks:

- The story engine already runs without a browser (its checks run it under Bun). What does not is
  the world it talks to: Gotchii, the objects, the places live in the game's packages, beside the
  picture.
- Two ways to get a world into a terminal. Either the terminal talks to a game that is open
  somewhere, through the door (the same road an agent takes); or the world's rules are made to run
  without the picture, so the game plays whole in the terminal. The second is the true told game,
  and asks that what a thing is and does be kept apart from how it is drawn.
