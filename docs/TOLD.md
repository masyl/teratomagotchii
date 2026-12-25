# The game told: playing in text alone

The second way to play the whole game, side by side with the picture. The owner's words, spoken on
2026-12-24, with what follows for the story language ([STORY.md](STORY.md)). Part 9, the desk in a
terminal, is built, and so are the same game told in a page, `?view=told` ([VIEWS.md](VIEWS.md) part 16), and one
game in the terminal and in the page at once (part 9.3).
The rest is not.

How part 8 is to be built, as one game with four views: [VIEWS.md](VIEWS.md).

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

## 6. Text is the game; the rest is added to it (a founding rule, from the owner)

> I believe the game should be at least equivalent if played fully in text. And this constraint is
> important. It would ensure that we remain accessible and easy to support accessibility. If a game
> can be played fully in the terminal as text, [...] this means that every sort of graphical or audio
> interface becomes an augmentation over the actual game being played. It is the same as [...] the
> concept in web development, where we build progressive enhancement over basic features.

- The game that is played is the one in text. The picture, the hands, the sounds are added over it
  and may be taken away without anything of the game being lost.
- So nothing of the game may exist in the picture alone: no state, no action, no outcome that the
  text does not have. Whatever is drawn or heard shows something the text already says.
- This is the test of every new thing: can it be played in the terminal?

What it asks of the code as it stands (the session's reading, for the owner and the main track):

- Today it is built the other way round. The rules of Gotchii, of the objects and of where things
  lie are written inside the packages that draw them, and the story listens to them.
- For the rule to hold, what a thing is and does must be able to run without its picture. The
  shortest road the session sees: the world itself becomes sentences and rules, in the layer at the
  bottom of the pile, and the packages show it and play into it.

```
Brushing
    when { Toma brushes Gotchii. }
    then { Gotchii loses Tangle 0.2. Gotchii purrs. }
```

  Then the terminal needs the engine and the text and nothing else, the picture is a view of the
  same facts, and how care works can be read and tuned like a story, which is where the owner wanted
  the rules to live from the first day ("a scripting language over the physical world").
- This turns over how the game is built, and is for the main track to plan: it cannot be done from
  the story branch alone.

## 7. Decided: the rules of the world move into text

Asked on 2026-12-24 whether the rules of the world, such as what brushing or feeding does to
Gotchii, should move out of the code into story text, with the 3D game becoming a view of it, the
owner answered yes.

What it also buys, in his words:

> taking the route of accessibility often opens up interesting advantages in many ways. When we
> build web applications, an accessible web application is always better structured, and easier to
> automate, because the work of creating accessible content requires thinking about the structures
> instead of building a mess. And in our case, it means that it would be possible to test pretty
> much almost every combination of how you go through a story, as a very fast automation process,
> where instead of having to load the browser and click through visuals, you can test the scripts,
> you can test the stories and the logic and all that through very fast automation, like lightning
> fast.

## 8. For the main track: how to get there (the session's proposal, to be planned on the Mac)

The picture-first game stays playable all along. One thing at a time moves under the text.

1. **The text world.** A layer at the bottom of the pile, in story text, says what exists, where it
   lies and what each action does (`Brushing`, above). The engine plays it alone: this is the game
   in the terminal, and the fast checks of every story. First the desk and its care (sponge, basin,
   towel, brush, spoon, bowl), which is small.
2. **Actions as sentences.** `Toma takes the Brush.`, `Toma brushes Gotchii.`, `Toma puts the Brush
   on the Desk.`, `Toma goes to the Bed.`: said by the terminal's menu, and said by the hands when
   they do the same in the picture. One entry for both.
3. **The picture follows.** A package no longer decides what its thing does: it draws what the facts
   say and reports what the hands did. Each object converted is one whose rules are deleted from
   its package. An object not yet converted keeps working as today and is simply absent from the
   terminal.
4. **The test**: a story's check plays it in text, in milliseconds, through every choice; the
   browser checks are left with what only a browser can show.

What stays in code for good: how things look, move and sound; the pointer and the hands; the grid
that finds where a thing fits. What the text must then say about place is only where a thing is
(which spot, which mark), not its coordinates.

## 9. The proof: the desk, played in a terminal (built, released 2026-12-24)

Agreed by the owner on 2026-12-24, with the form it takes:

> I would [not] take the route of building a full TUI. I would instead use a mechanic of a more
> basic REPL approach, where the text gives you options, and you have access to a series of text
> commands the same way that the old text adventure games behaved.

A prompt, lines of text going up the screen, nothing drawn, nothing redrawn: what a screen reader
reads best, and what a script can drive.

**What is built**

1. **The text world of the desk**, a story text of its own at the bottom of the pile: what is there
   (Gotchii, sponge, basin, towel, brush, spoon, bowl, lamp, radio), where each thing lies, a
   `Description` for each, and the rules of what each action does to Gotchii's numbers and to the
   things. It follows what the picture game does today closely enough to tell the same stories; it
   does not have to match it number for number.
2. **Actions as sentences** in the engine: `Toma takes the Brush.`, `Toma puts the Brush on the
   Desk.`, `Toma brushes Gotchii.` (and washes, dries, feeds, strokes, pokes), `Toma looks at the
   Brush.`, the lines Toma can say, and the acts. The engine answers each with what came of it, and
   can list at any moment what can be done now.
3. **The player**: one command, `bun scripts/tell.mjs <story> [--lang fr]`, with no browser and no
   game package. It prints where Toma is and what he sees, then waits. Commands as in the old text
   adventures, in English and in French: `look`, `look at brush`, `take brush`, `use brush on
   gotchii` (or `brush gotchii`), `put brush`, `say` (lists the lines, numbered), a number to pick
   what was listed, `beats`, `end` (the act), `help`, `quit`. An unknown command says what can be
   done. Everything typed can also be picked from a numbered list, so nothing has to be spelled.
4. **Checks that play stories in text**: a story is played from its beginning to its resolution by
   a script of commands, and by a walk through every choice, in milliseconds, with no browser.

**What it does not touch**: the packages of the picture game. How the 3D shows the same game is VIEWS.md parts 6 and 14.2.

### 9.1 As built: how to play

```
bun scripts/tell.mjs                      the desk alone
bun scripts/tell.mjs visitor              a story of src/story/stories/, by its name, or a file
bun scripts/tell.mjs visitor --lang fr    in French
bun scripts/tell.mjs visitor < commands.txt
```

At the desk, without a story, `calendar` tells the page of the month: what day it is and which days are circled. Then `30` is that
day of it, `next month` and `last month` turn the page, and `turn the calendar to december 30` goes there at once. In French:
`calendrier`, `mois suivant`, `mois précédent`, `mettre le calendrier au 30 décembre`.

`visitor.story` is a story for the desk alone: two ways into it, three beats, a few things to say on the way.
A real transcript, its commands typed through a pipe:

```
Toma's desk, against the wall. A lamp bends over the middle of it, where Gotchii sits. Books, a pot of pencils and a cactus stand at the back.
On the desk: Gotchii, the sponge, the towel, the brush, the spoon, the basin, the bowl, the lamp, the radio.
Your hand is free.
The lamp is lit.
Type what you want to do, or `do` for a list. `help` says more.
What Toma can say:
1. Wait. Is that somebody on the stairs?
2. Phew. You smell like a wet dog.

> say
What Toma can say:
1. Wait. Is that somebody on the stairs?
2. Phew. You smell like a wet dog.

> 2
Toma: “Phew. You smell like a wet dog.”
Story: Make him presentable.
To do: Feed him until he is no longer hungry.
To do: Wash him clean.
To do: Brush the knots out of his hair.
Toma: “If anybody came in now, I'd die. Let's fix you up.”
What Toma can say:
1. Hold still, will you.
2. Nearly there. You're doing great.

> take sponge
You take the sponge.

> wash gotchii
The sponge is dry. Dip it in the basin first.

> use sponge on basin
The sponge drinks the water and comes out heavy, dripping.

> wash gotchii
The sponge squelches over him, in suds. Grey water runs down.
There is still dirt on him.

> take brush
Your hand is full. Put down what you hold first.

> do
What you can do:
1. Say: “Hold still, will you.”
2. Say: “Nearly there. You're doing great.”
3. Look around
4. Look at …
5. Put the sponge on the desk
6. Dip the sponge in the basin
7. Wash Gotchii
8. Turn Gotchii inside out
9. Hear where the story is
10. Give up
11. Help
12. Stop playing

> quit
Goodbye.
```

- **To type**: `do` lists what can be done now (`0` or an empty line does too), `look`, `look at brush`, `take brush`,
  `put brush`, `use brush on gotchii`, `brush gotchii`, `say` and a number or the first words of a line, `beats`, `end`,
  `give up`, `wait`, `help`, `quit`. In French: `faire`, `regarder`, `prendre`, `poser`, `utiliser … sur …`, `brosser
  gotchii`, `dire`, `étapes`, `finir`, `abandonner`, `attendre`, `aide`, `quitter`, with or without accents; the English ones work too.
- **A number** picks from the last list shown. Every command is in the list of `do`, so the whole game can be played
  with numbers. `Take …` in it opens a list of its own.
- The lines that Toma can say are listed by themselves whenever they change.
- Only lines are printed. The end of the input ends the game. Nothing depends on how fast one types, and nothing is saved (with `--serve` it is, 9.3).

### 9.2 As built: how it is made

| File | What |
| --- | --- |
| `src/story/world/room.story`, `desk.story`, `walls.story` | the text world, in the order of `world/index.js`: Toma, the clock, the five places, what a period does; then the things of the desk, their descriptions, what each action needs, does and tells; the French layers have only the texts |
| `src/story/play.js` | the engine over a world, which hand holds what, the clock, waiting, going where a story asks: what Toma does as sentences, and what came of it (a list of what to tell) |
| `src/story/teller.js` | what is typed, and the lines that answer; it finds an Action by its texts and its sentence, so those of a story work at once |
| `scripts/tell.mjs`, `scripts/lib/texts.mjs` | the prompt; the texts read from disk (`alone`: the world with one hand) |
| `scripts/check-story-told.mjs` | the checks: every choice of lines of `visitor.story`, played to its end; what one sentence costs is held against reading the text of the story (at most 25 times, about 10 now) and counted in readings of the World (at most 32), not in seconds, which tell how busy the machine is |

What the language got for it, an Action and what is told of it, is in STORY.md (rules 17 and 18, part 3).

Decided while building it (all provisional):

- **One hand** in the terminal (`Toma has Hands 1.`; the same world has two in a page), and what is in it has to be put
  down before taking, stroking, or touching the lamp. The basin and the bowl stay where they are.
- **A dip, not a place**: `put sponge in basin` wets the sponge, which stays in the hand. A dip is good for four washes.
- **One action is one step**, not a time: a wash takes 0.25 of his dirt, a spoonful 0.2 of his hunger, a stroke of the
  brush 0.25 of his tangles, a rub 0.35 of what is wet. They are numbers in the text.
- **He begins** a little hungry, dirty and tangled (0.5, 0.6, 0.6), so that there is something to do. It is evening;
  the end of an act goes to the next period, and so does `wait`, which a story that is under way refuses. Each period
  makes him a little hungrier, dirtier, more tangled and tired (`room.story`).
- **Numbers are told in words** (`There is still dirt on him.`). `play.js` gives what changed as sentences beside them.
- **A story is refused** where the browser would refuse it (`Toma holds the Spoon.`), and also when it calls a Line, a
  Beat or a Story by the name of a rule of the world (`Washing`), which would take that action away.
- **Going from place to place** (`go to the bed`) takes Gotchii along, and what is held. A story that says `Toma is at the Bed.` asks: `go to
  the bed` or `stay` answers. What lies at another place is out of reach, and says so. The bed, the window, the mirror and the rug
  have nothing to use yet; things can be put down there.

Not in it, of what the picture's desk has: carrying Gotchii, the basin and the bowl; where on the desk a
thing lies; one thing left in or over another; washing off ink; rest by the moment while a
story stands still (inside out he gets half as he turns, and is rested when the act ends); spilling the jar of candies; grossness.

### 9.3 The terminal and the page at once

```
bun run build                             once, and after each change of the game
bun scripts/tell.mjs visitor --serve      the game in the terminal, and at http://localhost:5211/?link=1
```

The terminal prints the address; open it in a browser on the same machine. It is one game: what is typed shows in the page, and what is pressed in the
page is told in the terminal, which then shows its prompt again. The page opens in the view it was last left with, the room in 3D at first (`&view=told` for the text). Several pages can be open, and one page can show several views (`&view=told,top`).

| Option | |
| --- | --- |
| `--port 5300` | another port than 5211 |
| `--fresh` | a new game, not the saved one |
| `--save my.json` | another file than `.ttg/save.json`; two games at once need a port and a file each |
| `--lang fr` | the language to begin with; the page can change it for both |

- **It is saved** after everything that happens, and goes on at the next start, with its story: to play another one, add `--fresh`, or begin it from the page menu (key O).
- **Toma has two hands** here, since the page has.
- **Time** goes on by itself only while a page is open and no story is loaded.
- `quit`, Ctrl+D or Ctrl+C stops it. The page then says that the terminal has stopped, and goes on by itself when it is started again.
- Only this machine can reach it, and only its own page: no other site that is open in the browser can play or read the game.
- The room in 3D shows this game too: its hour, the lamp, the radio, how Gotchii is ([VIEWS.md](VIEWS.md) part 14.2 has what is still its own).

How it is made: VIEWS.md part 9, and `live` in its part 16.
