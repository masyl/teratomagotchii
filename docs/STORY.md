# The story language

A scripting language over the physical world. The code owns what is rendered, what moves and what
touches what. The story language pilots those things and carries the meaning around them: cause and
effect, rules, relationships, and whatever about an object is meant to be tuned. Nothing a storyteller
may want to change should need a developer.

It picks up from the last syntax of Yarn (2016): a very small set of rules, each one a sentence long,
that read like plain English. Every addition has to be one more such rule, or it does not go in.

Part 1 is the owner's intent, in his words where quoted. Parts 2 to 6 and 9 are decisions taken to build it,
all provisional. How it is built is in [ARCHITECTURE.md](ARCHITECTURE.md) §16. Released 2026-12-24.

## 1. Intent

- The storyteller does not write the syntax and does not speak it. He says what he wants, in his own
  words, to an assistant (Claude, ChatGPT), and the assistant turns it into statements and sends them
  to the game. An MCP connection will carry them; it is not built here.
- > as long as the interchange format that is kept is always in that simplified text syntax
- The syntax is the one way in and the one way out: an agent reads the world in it and writes to the
  world in it, and a story saved in it and loaded into another game behaves the same. This keeps
  storytelling from being absorbed into the code.
- Layers are a composition pattern: a package of facts for the world that rarely changes, a chapter
  laid over it, the page on top superseding the ones under it.
- Everything is a triple, what the player does included.
- > even the operating word like when and every aspect of the language is actually something that
  > can be self-defined within the language. That's the whole concept of using semantic DSLs.

  The words of the language itself (`when`, `then`, `is a Line`) are fixed in this version; letting a
  story define them is where this goes next.

## 2. The rules of the language

1. **A thing is a run of capitalised words**: `Gotchii`, `Desk Lamp`, `Hungry Letter`.
2. **A verb is the lowercase words between two things**: `is on`, `holds`, `belongs to`.
3. **A sentence is a thing, a verb, a thing, and sometimes a value**: `Gotchii has Hunger 0.7.`
   A value is a number, `true`, `false`, or text in single or double quotes. The second thing may be
   left out: `Gotchii sleeps.`
4. **A period or an empty line ends the sentence. A comma keeps the subject** for the next verb:
   `Letter is on the Desk, is from Mother, has Text "Call me."`
5. **`the`, `a` and `an` are never part of a name or of a verb.** `the Desk Lamp` is `Desk Lamp`;
   `is on the` is `is on`.
6. **A verb is the same verb however it is conjugated**: `Toma holds`, `You hold`, `Toma does not
   hold` are one verb. `is`, `are`, `am` are one; `has`, `have` are one.
7. **`not` denies**: `Lamp is not Lit.`, `Toma does not hold the Spoon.`
8. **`Something` stands for any thing, `Nothing` for none**: `Toma holds Something.`
9. **Numbers compare in words**: `more than`, `less than`, `at least`, `at most` before the number:
   `Gotchii has Hunger more than 0.7.` They change in words: `more` or `less` after it:
   `Toma has Money 5 more.`
10. **A rule has a name, a `when` and a `then`**, each a group of sentences in braces. It happens at
    the moment everything in its `when` becomes true.

    ```
    Hungry Letter
        when { Gotchii has Hunger more than 0.7. Toma holds Nothing. }
        then { Letter is on the Desk. Narrator says "Something slid under the door." }
    ```

    `Hungry Letter has Limit 1.` lets it happen once only. `Hungry Letter is Off.` switches it off.
11. **A layer is a name and a group of sentences**: `Bedroom { … }`. Layers are piled in the order
    they are written; what a higher one says about the same thing, verb and thing wins.
12. **Comments** are `// to the end of the line` and `/* between these */`.
13. **`Off` is `not On`**, for anything: `Radio is Off.` is `Radio is not On.`
14. **A thing is in one Place at a time.** After `Desk is a Place.` and `Floor is a Place.`,
    `Letter is on the Floor.` takes away `Letter is on the Desk.` This holds for `is in`, `is on`
    and `is at`, and only between Places: `Toma is in Love.` moves nobody.
15. **A rule that is a Line happens when Toma says it.** Its `when` says while it is on offer, its
    `Text` is what he says.

    ```
    Not Looking Good
        is a Line,
        has Text "Oh, you don't look so good…"
        when { Gotchii has a Fever. Toma is at the Desk. }
        then { Toma says "…Let's see what is wrong with you." Toma wants to go to the Nursery. }
    ```

(Rule 16, a story has beats, is in part 9.1.)

17. **Where, after the second thing**: `Toma puts the Brush on the Desk.` After a verb other than `is`, a
    sentence may end with `in`, `on` or `at` and a third thing. In a `when`, one that does not say where
    accepts any place.
18. **A rule that is an Action says what can be done.** The first sentence of its `when` is what is done,
    the others are what it needs; its `then` is what comes of it. When the first one says `Something`,
    `It` is that thing in the rest of the rule.

    ```
    Washing is an Action,
        has Text "Wash Gotchii",
        has Telling "The sponge squelches over him.",
        has Refusal "You need the sponge in your hand."
        when { Toma washes Gotchii. Toma holds the Sponge. Sponge is Wet. }
        then { Gotchii loses Dirt 0.25, is Washed. }

    Taking is an Action, has Text "Take …", has Telling "You take …."
        when { Toma takes Something. It is a Prop. Toma has Free Hands at least 1. }
        then { Toma holds It. }
    ```

    Used by the game played as text ([TOLD.md](TOLD.md) part 9) and by its views ([VIEWS.md](VIEWS.md)). The 3D does the going from place to place by them; what else is done there with
    the hands it still reports. An Action only gets to what is where Toma is, or in his hands: at a thing of another place it is
    refused with the text of `Out Of Reach`, whatever the rule says. A place itself can be looked at, and gone to, from anywhere.
19. **A place has marks**: `Desk Left is a Mark of the Desk.` says where on a place something can lie, and `Sponge belongs at
    Desk Left.` what is at home there. The text gives no coordinates: each view knows where its marks are.
20. **A rule tells of a thing**: `Calendar Seen tells of Today.` says what the `…` in that rule's `Telling` stands for: the
    `Text` of the thing, in the player's language. It is for what only the code can name, such as a date (part 5), and
    works for any thing. Without it `…` is the thing an Action is done to.

    ```
    Calendar Seen tells of Today, has Telling "Today is …."
        when { Toma looks at the Calendar. }
    ```

Names and verbs do not care about upper or lower case beyond the first letter of a word, nor about
the number of spaces. There is no other punctuation, no formula and no template code.

## 3. What a sentence means

- **A fact** is a thing, a verb, a thing (or none), said or denied, with or without a value. Zero is a
  value like any other: `Toma has Money 0.` is said, not denied.
- **Free vocabulary.** Any thing and any verb may be used. A word the game has not met before is
  accepted and reported as new, with the nearest known word when one is close (`Kichen`, did you mean
  `Kitchen`?). An agent may ask for strict telling, which refuses new words.
- **Physical facts belong to the code.** The code says which sentences it reports, which it lets the
  story set, and which it takes as commands (part 5). Saying a physical fact makes it so, once; from
  then on the world says how it is. Saying one the code only reports is refused, with the reason
  (`the story cannot make Toma hold the Sponge`). Saying what the world already says is fine, and
  changes nothing.
- **Everything else belongs to the story** and stays in the layer it was said in.
- **What the player does is a fact for a moment**: `Toma pokes Gotchii.` is true while it happens
  and gone after the rules have seen it. Telling one makes it happen once; it is not kept.
- **Telling takes over.** What is told about a thing, verb and thing replaces what the rules had
  changed about it while playing.
- **A name with a number in it is written in words**: `Room Two`, not `Room 2`, which is the thing
  `Room` with the value 2. (`Episode 2 is Off.` at the start of a sentence is still read as a name.)

- **An Action** (rule 18) happens only when Toma does it, never because its `when` holds, nor because a rule
  says the same sentence. What he does is then a fact for a moment, which other rules hear after the Action
  did its work: `when { Toma washes Gotchii. Gotchii has Dirt less than 0.1. }` sees the dirt that is left.
  Of several Actions for one sentence, the first whose needs are met happens (`Toma pokes the Lamp.` puts it
  out or on). A story may bring Actions of its own.
- **What the player is told** is written beside the rule, so a French layer gives the words again without the
  rule. All of it is optional:

  | Of | Sentence | What it is |
  | --- | --- | --- |
  | a thing | `has Text "the brush"` | its name, as in the middle of a sentence |
  | a thing | `has Description "…"` | what is told when he looks at it; without one it cannot be looked at |
  | an Action | `has Text "Take …"` | its name in a list |
  | any rule | `has Telling "…"` | told when it happens. A rule with a Telling may leave out its `then`, as an Action may |
  | an Action, a thing, a word | `has Refusal "…"` | why not. When something should *be* what it is not (`Sponge is Wet`), the Refusal of that word (`Wet has Refusal "The sponge is dry."`), or else of the thing; in every other case, or without these, the Action's |
  | an Action, a thing | `has Words "take, pick … up"` | other ways to type it, commas between |

  In the texts of an Action for `Something`, `…` is the place of the thing's name. `Narrator says "…"` is told
  as it is, with nobody's name before it. Only the game played as text shows these; the picture does not.

## 4. Layers

From the bottom up:

| Layer | What is in it | Who writes it |
| --- | --- | --- |
| `World` | the physical facts, as they are now | the code |
| story layers, in order | the story | the storyteller, through an agent |
| `Session` | what the rules changed while playing | the rules |
| `Moment` | what is happening this instant | the code |

- A story layer can be switched off (`Episode One is Off.`, said outside any layer), moved and removed.
- A layer can be for one language: `French speaks "fr".` It counts only while the game is in that
  language. This is how a story is in English and in French: the second language is a layer that says
  the texts again.
- Sentences outside any layer are about the layers and the rules themselves.
- `Session` is saved with the game and emptied by a reset. Story layers are saved as text.

## 4b. Toma talks to himself

The owner's words (2026-12-23, spoken):

> the mechanic I want to focus on first is using the same dialogue mechanic as a way to control the
> sequence of the game session, in a way where Toma is talking to himself. This is a way to reduce
> the amount of visible user interface that the player needs to learn

> He is usually alone by himself in the story [...] so he took the habit of talking to himself. And
> he interacts with a creature that is nonverbal.

> if Gotchii has a fever, the option to say this as a dialogue is available

> once you pick one of these dialogues, you would probably have some sort of follow-up statement from
> Toma that confirms what you selected, and in the same phrase also stage the rest of what's going
> to happen

Decisions taken (all provisional):

1. **A line is a rule** (rule 15). The lines whose `when` holds are what Toma can say now; the list
   is how the player learns how things are.
2. **Saying one** is a fact for a moment, `Toma says Not Looking Good.`, then its `then` unfolds,
   sentence by sentence.
3. **`Toma says "…"`** in a `then` is his follow-up; it goes into the same window.
4. **A change of place is offered, never sudden.** The owner: "this is to prevent the game to
   suddenly change setup without the user understanding that this is what was going to happen [...]
   it's a prompt, it's a button that would appear somewhere in the UI". When the story says
   `Toma is at the Nursery.`, a button "Go to: Nursery" appears; the cut happens when the player
   presses it (or goes there by any other way: `Toma goes to the Nursery.`). Until then the world says `Toma is asked to the Nursery.` A second button, "Stay", says no; without an answer the
   question is still there after a reload.
5. **The window** is plain for now: his last sentences, and under them the lines on offer. A button in
   the corner opens and closes it, and so does key `T`. It is not in the look of the picture yet.
6. **Text in two languages**: a line's `Text` and what he says are in the story, so the French ones are
   said again in a layer that `speaks "fr"`.

## 5. What the code offers (first version)

Things are named after what they are in the code: `Gotchii`, `Toma`, `Lamp`, `Bulb`, `Radio`,
`Clock`, each object by its name (`Sponge`, `Basin`, `Towel`, `Brush`, `Spoon`, `Bowl`, and the
others of the place), each place by its name (`Desk`).

**Reported** (the world says them):

- `Gotchii has Hunger 0.42.` and the same for `Dirt`, `Tangle`, `Fatigue`, `Wetness`
  (two decimals)
- `Gotchii is Inside Out.` `Gotchii is Asleep.` `Gotchii is Held.` `Gotchii is Tucked In.` (both ends of the
  blanket around him: `Blanket is on Gotchii.`, `Left End is Tucked.`, `Right End is Tucked.`; done by `Toma tucks the Blanket at the Left.`)
- At the bed: `Bottle is at Gotchii.` (then `Gotchii is Warm.`) `Rabbit is at Gotchii.` `Gotchii is on Pillow.` `Musicbox is On.` `Musicbox is Wound.` `Flashlight is On.`
- `Toma acts.` is so for a moment after everything Toma does: a rule can count by it.
- `Gotchii is Fed.` `Gotchii is Washed.` `Gotchii is Dried.` `Gotchii is Brushed.`: done at least once in
  this act; no longer so once it has ended
- `Toma holds the Sponge.` `Sponge is Wet.` `Spoon is Loaded.`
- `Toma is at the Desk.`, and `Gotchii is on the Desk.`: he is where Toma is
- `Lamp is Lit.` `Bulb is Lit.` `Nightstand Lamp is Lit.` `Radio is On.` (`Lamp is On.` and `Bulb is On.` are the same, so `Lamp is Off.` puts it out)
- `Jar has Candies 12.` (how many are left)
- `Radio has Station "jazz".` (`"rock"`, `"bossa"`, `"funk"`, `"lofi"`; `Jazz is a Station.` for each)
- `Desk is a Place.` for every place; `Toma is asked to the Bed.` while a change of place is offered
- `Clock has Hour 22.` `Clock has Period "night".`

**Settable** (saying it makes it so): the five numbers of Gotchii,
`Gotchii is Inside Out`, `Lamp is Lit`, `Bulb is Lit`, `Nightstand Lamp is Lit`, `Radio is On`, `Radio has Station`, `Toma is at <Place>` (which asks, part 4b),
`Clock has Hour`. (`Gotchii has Pace 2` from an older story is accepted and does nothing.)

**For a moment** (what happens): `Toma pokes Gotchii.` `Toma strokes Gotchii.` `Toma presses
Gotchii.` `Toma grabs the Sponge.` `Toma releases the Sponge.` `Toma washes Gotchii.` and the same
for `dries`, `feeds`, `brushes`; `Toma feeds Gotchii at the Jar.` (a candy; `Toma feeds Gotchii.` hears it too); `Toma tunes the Radio.` (the next station; with a station in quotes, that one); `Gotchii flips.` `Sponge lands.`
`Act ends.` `Day ends.` (part 9.7)

**Commands** (said in a `then`, or told): `Toma looks Left.` (`Right`, `Front`), `Gotchii goes
Home.`, `Gotchii gains Hunger 0.2.` and `Gotchii loses Hunger 0.2.` (any of his numbers,
never beyond 0 and 1), and `<Anyone> says "text".`, which shows the line for a few seconds.

It is one game in every view (VIEWS.md): a text world (`src/story/world/`) under the story, and what the 3D says of its own things.
What the text says makes a thing so, here and there; what the 3D owns (`src/game/legacy.js`) no story can say, only what is done makes it so. What
differs between the room in 3D and the views played as text (TOLD.md part 9):

- What is done is a sentence of its own in every view: `Toma washes Gotchii.`, `Toma flips Gotchii.`, `Toma pokes the Lamp.` A full second of rubbing is one of them in the 3D, and so is a full second of stroking.
  Only what the hands take and put down the 3D does not say yet: `Toma takes the Brush.`, `Toma puts the
  Brush on the Desk.`, `Toma dips the Sponge in the Basin.`, `Toma looks at the Brush.`, `Toma looks around.` A story meant for both listens to what comes with them in both: `Toma grabs the Brush.`,
  `Toma releases the Brush.`, `Brush lands.`, `Sponge is Wet.`, `Gotchii flips.`
- `Fed lasts an Act.` says that `is Fed` is over, for anything, once the act has ended.
- `Gotchii is Held` comes with `Toma holds Gotchii`. Only the 3D shows it: `Gotchii goes Home` and `Toma looks Left` are
  accepted everywhere, and carried out by the 3D.

What the calendar on the wall says, wherever the world of the text is laid (`src/story/today.js`; the circled days are those
of `src/core/month.js`, the same as on the close-up):

- `Today is Circled.`
- the `Text` of `Today` ("Wednesday, December 23", « mercredi 23 décembre »), of `Circled Day` (today when it is circled,
  else the next one that is) and of `Circled Word` (what is written beside it). A story uses them by rule 20. They are words
  and no facts: nothing in the state differs between the two languages.
- `Toma turns the Calendar "2026-12-30".` makes that day the game's date, by the code, and is a moment that a rule of the world can hear
  (`when { Toma turns the Calendar. }`). It is refused while a story is loaded: the day of an act is what the story says (`Clock has Date "2026-12-30".`).

## 6. The door

One object, `game.story`. Story content goes in and comes out as text in the language, and as
nothing else.

| Call | What it does |
| --- | --- |
| `tell(text, { layer, strict })` | checks every sentence, then applies all of them or none; returns what was accepted, what was refused and why, what is new, and which rules happened |
| `forget(text, { layer })` | takes those sentences, said or denied, or those rules out of a layer |
| `lines()` | the lines on offer now, as sentences: `Not Looking Good has Text "…".` |
| `say(name)` | Toma says that line; refused when it is not on offer |
| `ask(text)` | `ask('Gotchii has Hunger')`, `ask('Toma holds Something')`, `ask('Gotchii')`: the matching facts as they are now, as text |
| `layers()` | the pile, bottom to top: name, on or off, language, number of sentences |
| `move(name, place)`, `remove(name)` | reorder or take away a story layer |
| `export()` | the whole story as text: every story layer and the sentences about them |
| `load(text)` | replaces the whole story with that text |
| `report()` | what happened lately: rules that happened, sentences refused, new words |
| `words()` | every thing and verb known, and what the code offers, as sentences |
| `act()`, `endAct()`, `giveUp()` | the act: where it is, ended, its story given up (part 9.4) |
| `stories()`, `begin(story)`, `resolve()`, `tick(beat, done)` | for the tests: every story with how often it was played; begin one, resolve it, tick or untick a beat |
| `rollback('act' \| 'line')` | back to how the story stood when the act began, or before the last line said |
| `why(name)` | whether a line, a beat or another rule can happen now, and what it waits for |

The engine under it (`story.engine`) has a few more, for the game played as text; they are not on the door yet:
`perform(sentence)` does what an Action says, or tells what it needs; `actions()` is what can be done now, as
sentences; `deeds()` every Action, doable or not; `facts()` everything that is so, as sentences; `texts()` the words of every
thing; `lay(text)` puts a text world under every story (`load` and `save({ own: true })` leave it alone); `enact(text)`
does plain sentences as the `then` of a rule would; `value(thing, what)`, `keep(sentence)`, `mark()` and `back(mark)` are
for the code around it. Whoever listens (`engine.on`) also hears each moment: `{ type: 'moment', text }`.

## 7. Not in this version

- The MCP connection (the main track builds it over part 6).
- Arranging the layers by hand inside the game.
- Other characters answering, and dialogue written as a screenplay.
- A thing found by a rule and used again in its `then` (`Something` does not carry over, except in an
  Action, rule 18).
- Any story of the series: the repository holds small examples in `src/story/stories/`, `example.story`
  (lines only) and `bedtime.story` (a story with its beats), which `?story=<name>` loads, and `visitor.story`
  (a story for the desk alone), which is played in the terminal.

## 8. The stage, the stories and the day (words settled with the owner, nothing built)

Spoken with the owner on 2026-12-23. He asked for words from the theatre and from books for what an
author writes, "closer to home and more relatable to non technical people", and for words from
television programming, "of the era where we had channels and slots", for how stories are scheduled.
The code keeps its own names; these are the words of the language and of what an author sees.

**The stage**

| Word | What it is | In the code today |
| --- | --- | --- |
| **Set** | a furnished space: the bedroom; later others, such as a doctor's office. What is in it stays as it was left: "if you go in one corner of the room momentarily to go fetch another object and you come back, where the objects are [...] is part of a consistent world state" | the one room |
| **Set change** | going to another set: no 3D transition, and the two need not fit together | not built |
| **Spot** | a place within a set where the camera settles and a whole story can be played: the table, the bed, under the bed, the mini fridge, the bathroom, a wall (the window, the door, the calendar). A spot is found as it was last left, except for what a story adds or takes away | a place, a scene |
| **Mark** | where a prop or Gotchii can rest on a spot: the table top; the windowsill once the window is open | the grid, the slots |
| **Close-up** | one prop from close by, over the spot: a moment in a story, not a place for one | a close-up |
| **Prop**, **Cast** | the objects; Toma, Gotchii and those never seen | objects |

**The stories**

| Word | What it is |
| --- | --- |
| **Story** | a self-contained story that can take the stage; an episode, a short or a filler. (First called a play; the owner chose story.) |
| **Line**, **Aside** | what Toma can say; Toma talking to himself (part 4b) |
| **Cue** | a rule: when this, then that |
| **Beat** | one thing a story needs to happen, shown to the player as a checkbox with a few words |
| **Resolution** | every beat has happened. The story says so itself, as conditions on the world |
| **Script**, **Layer** | the text of a story; one text laid over the others, the top one winning. Layer is kept as the technical word (the owner: "the mechanic or the technical term"); the layers of a game come from many sources, composed by the system: the world, the episodes, the shorts on offer, a dream. A page is a day of the journal |

```
Plan The Week is a Story.

Week Is Planned
    is a Beat of Plan The Week,
    has Text "Plan your week"
    when { Calendar has Days Planned at least 7. }
```

**The day and the year**

| Word | What it is |
| --- | --- |
| **Slot** | a word of scheduling and of editing content only, never shown to the player, who knows only the acts (the morning act): "Slot was always an internal or content editing abstraction, not something for the user". One of the moments of the day (five for now). Each opens at its hour and they pile up: late in the day, all are waiting. They are played in order, and the game's time, with its daylight, is the slot's, not the device's |
| **Schedule** | the slots of a day and what fills them. The day's shape is the same all year |
| **Programme** | what is scheduled through the year: which episode of the series comes out each week, which shorts and specials may be offered on which days and at which moments. A word of scheduling, never shown to the player. (First called the season; that word is kept free for a run of episodes of the series.) |
| **Series**, **Episode** | the main storyline; one instalment of it, released weekly, for every player |
| **Short**, **Special** | a story outside the series, always around or offered according to what the player has (a radio on the desk opens the shorts that need it); a special is a short of a time of year |
| **Act** | the playing of one slot, from its beginning to its end: the day in five acts. Chosen by the owner "because it has a beginning and an end. And it's seen as a short moment". (The parts of a longer story would be scenes.) |
| **Intermission** | the time with no act to play: everything can be handled, no story starts, some props are not there and the story does not move |
| **Epilogue** | after the resolution, before the player ends the act: no other story starts; he may stay, play with what the spot holds, and write in the journal |

**An act, from its beginning to its end**

1. It begins: the stories that can start are offered through Toma's aside.
2. One story takes the stage. Its beats show.
3. It is resolved: a clear confirmation, then the epilogue.
4. The player ends the act, by an act of his own; time moves to the next slot.

**What Toma owns, and the room it takes**

The owner's words:

> a lot of the objects will be possessions of Toma, so they stay in the room. This means that they
> have to go somewhere. There will have to be like storage shelves [...] that would actually provide
> sort of a constrained mechanism to how much objects or things you can have. Because if you don't
> have free spots to get more object, it could disqualify some stories.

> when a teenager has only a room to live in, he cannot just buy anything or gather anything he wants

> we would need a garbage can. Which would probably need to be a permanent fixture in his room [...]
> you cannot throw away seven things if they don't fit in the garbage can. So you have to wait for
> the next session or the next day so that the garbage can gets emptied by maybe your parent

- A prop a story brings may leave with it, stay as a possession, or stay spent: the story says which.
- A possession has a home in the set (a shelf, a drawer). The game counts the room that is left, and a
  story can ask for it: `when { Shelf has Room at least 1. }`
- Throwing away is how room is made. The garbage can holds only so much, and is emptied between
  slots or overnight by somebody of the house.
- How new things reach Toma is for each story to say.

**Why the bedroom**

> The door is not locked. Toma is not in a situation of being sequestered or in an actual lockdown.
> It's just that he really, really, really prefers staying in his room because it gives him anxiety
> attacks to go out.

> It is unclear why, his mobility is reduced in the game to let the user use his imagination.

He lives with anxiety, has no friends, and moves with difficulty, for a reason the game never gives.
So his things have to be in his room to be of use, and going out, to the doctor for one, is a rare
and stressful event. Other sets, the rest of the house included, are possible and not central:
everything revolves around the bedroom.

**The journal**

The owner's words:

> he can enter the information. If he wants to look back, he can flip the pages and see what else
> he has done before that. As sort of a log of what has happened in the game.

> the interaction would not be actually him writing down things, but rather having choices or
> options given to him as to how he interprets and how he sees what happens.

> it could simply have an option to just do it quickly because it's not something the player really
> cares about that much. So he just goes in, clicks, and it does it automatically.

> The journal would be part of the accumulated game state. [...] a later story could use what is in
> the journals to decide how to spin the story.

> the scheduling could try to schedule a upbeat, fun story, something to uplift his mood and not cue
> a dramatic story.

- Toma keeps journals, as people with health troubles do (a mood journal, a health journal). Writing in
  them is optional, always open, and bound to the day: a page a day, and the earlier pages to leaf through.
- An entry is chosen, not typed: the story that was resolved offers a few ways to put it, each saying how
  the player lived it. Small drawings can be added. One click fills the page for who does not care to.
- What is written is remembered. An entry is a rule like a line, written instead of said, and what its
  `then` says stays: a later story can begin or end another way for it, and the schedule can choose by it
  (five gloomy days: something light, not a drama).

```
Scared
    is an Entry,
    has Text "I thought I was going to lose him."
    when { Cure The Fever is Resolved. }
    then { Toma feels Scared of Cure The Fever. }
```

**No writing asked of the player**

> if the game requires a lot of writing, it would be counterproductive if we want to reach a crowd or
> an audience that is living through constraints or disabilities that prevent them from writing a lot
> of text.

A rule of the whole game, not of the journal alone: nothing in it asks the player to type text. It is
also why Toma's aside offers lines to pick.

**What the game is for**

The owner's words, on the meaning of the game and not its mechanics:

> the game is a pretext to be able to talk about health issues and live through them in a sort of a
> mix of fun and game, but actual real reflection on what it is to go through life with disabilities.

> a big part of the game are going to be silly, abstract, completely off the wall [...] But at the
> end of the day, the game would like to promote what it is to have a healthy lifestyle when you're
> living through disabilities.

> the journal acts both as an in-game mechanic to play the game, but could also be used by the player
> as actual journal where he puts his real mood inside it [...] it is a challenge for a lot of people
> to keep up with the journaling, getting the motivation to do it. Linking it with the interaction
> with Gotchii gives you the motivation. [...] you end up actually doing your daily journaling for
> real in real life. Through the game.

So the journal has two readers: the story, and the player himself. What follows from it, noted by
the session and not yet decided by the owner:

- The entries on offer must be able to hold a real mood, not only Toma's view of a story: a mood page
  that is the same every day, beside the entries a story brings.
- What a player writes there may be true of him. It stays on his device like the rest of the saved
  game, and nothing sends it anywhere.
- The story may read the journal, and must never judge it: no entry is a wrong answer.

**The journal is a memory, not a score**

> It is not really a score keeping [...] that's not where we store perks or malices or things that
> you can boast about [...] It's just more of a log of what has happened [...] and what was the
> outcome of the user going through each of the acts and stories. So it's more of a memory than
> anything else, and sort of a pulse.

**The days the player was away**

The series is published week by week to everyone, so a player who stays away must not fall behind
it. The owner's answer:

> there is a sort of autoplay mode where if someone skips a day, 2 or 3 days, or even weeks [...] it
> will be as if he had auto played the game. Meaning that the journals will be filled with the
> entries that describe a day as if he would have played the game.

> It will be probably sort of a lackluster, middle of the road set of events and achievements, but
> nothing special. [...] if during the main storyline everybody is supposed to get access to a new
> phone for Toma, well, if he goes back into his log, he will see the day where he got his new phone.
> It allows the player to just catch up with what has happened in Toma's life.

- A day that was not played is played without the player: its journal page is filled in, plainly, and
  what the series gives everybody (the phone) is his.
- So every story of the series needs to say what it leaves when it goes by unplayed: the plain entry,
  and the facts that stay. Noted by the session, not decided: one entry of the story marked as the
  plain one, which is also what the one-click journal writes.

**Not a commitment device**

> It is basically the opposite of a commitment device, in a sense that a lot of games nowadays have
> toxic or dark patterns where they play a lot on the creating addiction and feelings of FOMO [...]
> this is a way to keep a more healthy distance between the user and the game. If the player is
> available, he will play. If he's not available, it's okay. He can skip a few days and not miss much.

A rule of the whole game: being away costs nothing. No streak, no loss, nothing that is only there
today for who shows up.

**How the days away are filled**

> I'd be interested to have a way of filling the voids, filling the empty slots, with events or
> decisions that are more in line with the player's state, or how things were going up to now.

> if you skip days, basically the system chooses the same defaults for everyone that are unpaid
> members, and the paid members get skipped days filled with entries that are a little bit more
> relevant to how they have already been played.

- Without a paid membership: the same plain entries for everyone (the understudy).
- With one: entries in keeping with how this player has been playing and writing (who answered
  brightly gets bright entries; who was low stays as he was).

Noted by the session, not decided by the owner:

- If the entries a story offers carry a tone, choosing the one in keeping with the last pages is a
  small sum the game can do by itself on the device, and the journal need not leave it. Entries
  written anew for one player would need a service, and would send his journal to it.

**The day's journal, sent to a paid member**

Asked for by the owner: a paid member who did not play gets, at the end of the day, a text message
or a notification saying that the day was filled all the same, with a rough outline of it, taken
from what was written in the journal.

Decided by the owner: the message is a setting of the player's, and by default none is sent for a
day he played. (Whether it is on or off until he chooses is not said yet.)

Noted by the session, not decided by the owner:

- It is the first thing that needs the game to know a player away from his device: an account, a
  service that knows what his day held, and his consent to be written to. None of it exists today.
- The message has to keep to the rule above: it tells what happened and asks for nothing. No "come
  back", no count of days away.
- It carries what the game wrote for him, not what he wrote himself: his own pages need not leave
  his device for it.

**Autoplayed pages are marked, and count** (decided by the owner)

The word is **autoplayed** (the owner's; it replaces "backfilled").

- A page or an entry the game filled in is marked as autoplayed in the data, and shows it: the
  journal has a visual vocabulary of its own that tells the player so.
- For the story it makes no difference:

> every day will count, meaning that if you leave the game during 2 weeks, those 2 weeks are recorded
> as having also happened. So for the [...] story logic, for example, there would basically be no
> difference between reading information from the journal that has been autoplayed versus not
> autoplayed.

So a count such as "gloomy for five days" counts autoplayed days with the others; the session's note
above, that it should not, is not kept. The mark is still a fact a story may read if it wants to:

```
Got The Phone is Autoplayed.
```

**What is on offer when an act begins** (decided by the owner)

The schedule narrows, the player chooses. Of all the stories that could start, only a few are offered,
as lines in Toma's aside:

> even if the game logic would have access to a menu of maybe 30 different [stories] to make available,
> they will not all be available. That would require some endless lists of dialogues to choose from,
> which is not very fun.

> it picks either at random or the stories can be ranked according to the current game state. [...]
> the less consequential acts that are not bound by a lot of state mechanics should be weighted in
> some way so that they don't have all the same potential to appear in the list.

> some stories could pop up more often if Gotchii has been sick a lot in the last week.

So a story has a weight, and cues may change it by the state of the game: the mood the journal shows,
Gotchii's health of late. The schedule draws the few on offer by weight, with some chance in it.
How it would be written (the session's sketch):

```
A Day At The Fair is a Short, has Weight 2.

Cheer Him Up
    when { Mood Journal has Gloomy Days at least 3. }
    then { A Day At The Fair has Weight 6. }

Nurse Practice is a Short, has Weight 1.

He Keeps Getting Sick
    when { Gotchii has Sick Days at least 3. }
    then { Nurse Practice has Weight 5. }
```

Why it is so, in the owner's words: the weights let a player's way of playing, and his mood, shape
what is offered to him, "in a way that another player would be [...] offered different acts".

> a lot of people will share many of the same acts and stories, maybe not with the same outcome, but
> even the more minor stories that are not part of the main shared trunk of the story will be very
> different from one player to the other.

The series is the shared trunk, the same for all though its outcomes differ; the shorts are where
each player's game becomes his own.

Decided by the owner, the same day:

- The week's episode can always be taken; the draw is for the shorts beside it.
- Three offers to begin with ("we could manage more than three, but I'm comfortable starting with
  that").
- A short may hold for the whole day, or belong to a moment of it: come back three hours later, at
  another slot, and some are no longer offered or no longer rank. The draw fills the places they
  leave: "there's always the same amount of offers that are prepared".
- Towards the end of an episode's week, the shorts on offer grow fewer, "to kind of focus the
  attention of the player on the main storyline".

How a short would say when it is offered (the session's sketch):

```
Morning Stretch is a Short, is offered in the Morning.
The Long Puzzle is a Short, is offered All Day.
```

Three is the number of shorts, beside the episode: "the shorts would always be filled with three
options as much as possible".

Open: whether the shorts grow fewer only while the episode is unplayed.

**Shorts are never autoplayed; fillers tell the day** (decided by the owner)

> Autoplaying shorts would be akin to burning content. Unnecessarily for the user. So that would
> basically create FOMO.

A short that was not played is not used up: it stays to be offered. An autoplayed day is told by the
series, where an episode was due, and by a kind of story of its own:

> shorts that are never made or meant to be played, they are actually shorts to serve as placeholder
> to fill in the day with interesting trivia, but not really have any consequential effect. [...]
> There's a mention that there was a whole episode with the squirrels, and that you never thought
> that squirrels could be so aggressive.

> A story that would only show up as an autoplay story, and if you go back and look at the story,
> maybe [...] a little image or a photo that shows the squirrel [...] something like a memento that
> [...] feels different or interesting and not serve to create FOMO, but rather a sort of a funny
> filler.

The word proposed by the session, from the owner's "funny filler" and from television: a **Filler**.
It is never played, changes nothing that matters, and exists only as an entry of an autoplayed day,
with a **Memento** (a small picture) to find when leafing back. Being away gives something small and
funny that playing does not; it takes nothing.

```
The Squirrels
    is a Filler,
    has Text "There was a whole thing with the squirrels. I never thought squirrels could be so aggressive.",
    has Memento "squirrel-photo".
```

**What may not be real: dreams, and what Toma imagines** (the owner's idea, not yet a decision)

> it has to do with the nature of reality in the game and the ambiguity as to how much of the whole
> thing is actually real or not.

> an overly active imagination, that makes him basically see things, sort of a touch of schizophrenia
> or full blown schizophrenic episode where [...] we can actually write stories that might not leave
> a tangible trace, but that could still provide interesting mechanic. And thus, when written down
> or logged down in the journals, they could be marked as being a sort of dissociation with reality
> from Toma's side. So this would allow us to write stories about aliens, about the FBI watching
> them, about conspiracy theories

> a similar mechanic would be dream episodes [...] we could have fantastic elements. With maybe a
> hint that he's actually dreaming. Or that he is being psychotic. [...] it's a way to have creative
> license to write stories that are maybe more off the wall, for the player. And not impact the more
> serious or pragmatic storyline of the whole game.

How the language already holds it (the session's note): the layers. A story that is a dream, or
imagined, is played on a layer of its own, laid over the world while it lasts. On it anything may be
so: a prop that does not exist, Gotchii speaking, a set that is nowhere. When the story ends the layer
is taken away and the world under it is as it was. What stays is only what the story says Toma keeps:
the journal entry, marked, and that he dreamt or imagined it.

Decided by the owner: no ambiguity in the journal. What was a dream or a psychotic episode is shown
plainly as such, "to not confuse the game state or the player looking at his log".

> if in his confusion he won the lotto for $1 million, but it was psychosis, well then the game state
> never actually changed. So I think the ambiguity is not necessary there.

How each is shown (decided by the owner):

- Dreams go into a journal of their own, the dream journal.
- Psychotic episodes are written in another hand: "a more erratic font, as if he would have written
  them in a sort of weird state". (The session's note: still at the game's one pixel size, and still
  easy to read, since the game is made for players who may read with difficulty.)

So Toma keeps several journals (the day's, the mood's, the dreams'), and a journal is a thing a story
can name: `Flying Over The House is written in the Dream Journal.`

The words (decided by the owner): a **Dream** for the sleeping kind, a **Hallucination** for the
waking kind. No diagnosis is named: why Toma has them is left to the player, as with his other
troubles ("I don't know if schizophrenia should be one where we would actually strongly use that
word").

```
The Men In The Van is a Short, is a Hallucination.
Flying Over The House is a Short, is a Dream.
```

A third kind, added by the owner: a **Daydream**, the obvious one. It is for acts that are nothing
like the usual game:

> you are transported [...] on a cloud in the sky, or for some reason your first session of the day
> is in a state where everything is underwater for no reason. That would be just a sort of a daydream
> where [...] the character actually mentions in his journal that he spent the afternoon [...]
> daydreaming of being a scuba diver.

```
The Deep is a Short, is a Daydream.
```

A daydream is plain from its first moment, and may take the whole act and its set (the desk under
water). In the journal it is an ordinary entry, in Toma's usual hand, that says he daydreamed.

**The totem** (decided by the owner; the idea of a film where one cannot tell a dream from waking)

A dream and a hallucination do not announce themselves. The player can find out:

> choosing a totem should be part of the story as he encounters maybe his first hallucination, and
> that also becomes a game mechanic that's interesting because in doubt during an actual real story
> or a real short, the player could be tempted to wonder, am I in a dream? And then go see his totem
> to see if his actions will be consequential or not.

> whether he figures out that he's in a dream and can test it opens up a possibility to maybe have
> the game state where the game itself knows that the player knows that it's a dream, and it can
> react to it.

- The totem is a prop of Toma's, chosen in a story of the series, around his first hallucination.
- Looking at it tells the truth, always: it behaves one way in the real world and another in a dream
  or a hallucination. The code answers, from the layer the story is on; no story can make it lie.
- Having looked, Toma knows, and that is a fact a cue can read. A story may go another way from there.

```
The Marble is the Totem of Toma.

He Knows
    when { Toma tests the Totem. Toma is in a Hallucination. }
    then { Toma knows it is not Real. Toma says "…It's floating. So none of this is happening." }

The Men Leave
    is a Line, has Text "You're not there. Go away."
    when { Toma knows it is not Real. }
```

What knowing allows (decided by the owner):

- It is the player's choice: to leave the dream or the hallucination, or to stay in it.
- The story writer may vary the story by whether the player knows. Going to see the totem can change
  what happens in a dream or a hallucination; in a real story it changes nothing, it only answers.

Both are within what the language already does: leaving is a line the story offers once
`Toma knows it is not Real`, and so is every other turn the story takes from there.

**Spots and marks are two things** (the owner, after looking at what is built)

What the game has (docs/PLACEMENT.md, all released): every surface a thing can rest on carries an
invisible grid of small squares; each object has a footprint; a held object is guided to the nearest
free fit and nothing piles up. Objects also offer named slots to one another (the spoon in the bowl,
the towel over the basin's edge). So where a thing lies on a surface is free and changes all the time.

What is missing, in the owner's words:

> it would probably make sense that at some point there could be named spots or marks, if we use the
> theater term, where they place some tape and they say to the actor [...] your feet should be right
> here. And this would allow for storytellers to have recognizable marks when they want to place
> objects, and not have to give coordinates. [...] if a story says [...] Gotchii is at the center of
> the bed, it would have an actual meaning

- A **Spot** is a place of the set: the desk, the bed, the window (what the code calls a place).
- A **Mark** is a named point on a spot's surface that does not move through time: the tape on the
  stage. A story places things by marks, never by coordinates. The grid then does what it always
  does: the thing lands on the nearest free fit to the mark.

```
Bed Center is a Mark of the Bed.
Gotchii is at Bed Center.
```

No standard marks (decided by the owner): every mark is named for its own spot, and no word such as
centre or left is understood everywhere, "because every space could be very different. Especially if
we're designing dream space or if he's looking at a ceiling". A spot declares the marks it has.

Marks are not built. The slots between objects are their cousins: a named place too, but one that
belongs to an object and moves with it.

## 9. The act and its beats (first version, built)

The smallest playable loop of part 8. The owner agreed on 2026-12-23 to build it ahead of the queue.
What the session decided while building it is under "As built" at the end of each part.
Not in it: the schedule and its slots, the programme, the weights, the journal, autoplay, marks.

### 9.1 In the language

16. **A story has beats, and is resolved when all of them have happened.**

    ```
    Tuck Him In is a Story, has Text "Tuck him in", has Ending "He is asleep, warm and tucked in."

    Lights Out
        is a Beat of Tuck Him In,
        has Text "Put the lamp out"
        when { Lamp is Off. }

    Good Night
        is a Line,
        has Text "Time for bed, you."
        when { Toma is at the Bed. Tuck Him In is not Played. }
        then { Tuck Him In is Begun. Toma says "Let's get you settled." }
    ```

- A **Beat** is a rule that is `a Beat of` a story. It has a `Text` (a few words, shown with its
  checkbox) and a `when`; a `then` is allowed and unfolds when the beat happens. A beat can happen
  only while its story is begun, and once: from then on `Lights Out is Done.`, whatever becomes of
  its `when` afterwards.
- A story **begins** when a line or a rule says `<Story> is Begun.` Only one story is on the stage
  in an act: while one is begun, or once one is resolved, another `is Begun` does nothing, and a
  line whose `then` begins a story is not on offer.
- When every beat of a begun story is done, the world says `<Story> is Resolved.` (a rule may wait
  for it: `when { Tuck Him In is Resolved. }`). A story with no beat is never resolved by itself; a
  rule may say `<Story> is Resolved.`
- The player ends the act. Then the story is no longer begun nor resolved, its beats are no longer
  done, and `<Story> is Played.` stays, with `<Story> has Plays 2.` counting. A line that begins a
  story usually asks for `<Story> is not Played.`
- `Begun`, `Done`, `Resolved`, `Played` and `Plays` belong to the engine when they are said of a Story or a
  Beat: a story text may read them, and may say `is Begun` and `is Resolved`; the others are refused, as what the code only
  reports.
- A French layer gives the texts again, as for a line: `Lights Out has Text "Éteindre la lampe".`
  `Tuck Him In has Ending "…".`

As built:

- A beat happens as soon as its `when` holds while its story is begun, also when it held before the
  story began (the lamp was out already).
- A Beat may leave out its `then` (and so may an Action, and a rule with a Telling: part 3). A beat that is `Off` is neither shown nor waited for.
- A story resolved before all its beats have happened (by a rule, or by the test panel) has them all
  ticked; the `then` of those that had not happened is left out.
- `is not Begun` and `is not Resolved` can be asked of a story, not said: only the player ends or gives up.
- Of anything that no text calls a Story or a Beat these words are free, like any other: `Homework is Done.`
  So a story whose name is misspelt in `<Story> is Begun.` is no longer refused; the name is reported as new.
- `Plays` is not said of a story that was never played: ask `is not Played`.
- `is a Beat of` is one verb, written out as `is Beat of`.

### 9.2 The act

An act goes through: **open** (no story begun: the lines on offer may begin one), **on stage** (a
story is begun), **epilogue** (it is resolved; no story can begin; everything can still be
handled), and ends when the player ends it. There is no schedule yet: an act is open again at once.

Ending the act moves the game's clock to the next period of the day (`clock.periods`; after the
night, the dawn of the next day), so the daylight follows. It is offered only in the epilogue, as a
button; nothing ends an act by itself. While a story is on the stage the player may also give it up
(a smaller control): the story is no longer begun, is not played, and the act is open again.

As built: ending the act goes to the time a jump to that period sets (the dawn is at 6:10), and rules
hear that the story is played once the clock has moved. Giving up leaves what the story had said so
far, takes back the offer to go to another place, and does not begin a new act.

### 9.3 On the screen

- While a story is on the stage: its `Text` as a title and its beats under it, each with its
  checkbox, done or not. Small, in a corner, never over Gotchii.
- At the resolution: the story's `Ending` shown plainly as the confirmation, the beats all ticked,
  and the button "End the act". The confirmation stays until the act is ended.
- Same plain look as Toma's window for now (part 4b, 5).

As built: in the upper left corner, under the bar, and lower while the text of a locked mode is there;
on an upright tablet to the right of the desk lamp, on a phone under the row of buttons. The first press on
the scene folds it into a small button with the count of its beats ("1/3"), so that nothing is in the way of
the hands; the button unfolds it. The ending unfolds it by itself, once.
It is hidden behind an open close-up. "Give up" asks nothing before it does it.

### 9.4 The door

| Call | What it does |
| --- | --- |
| `act()` | where the act is: `{ phase: 'open' | 'stage' | 'epilogue', story, text, ending, beats: [{ name, text, done }] }` |
| `endAct()` | ends it (refused unless in the epilogue) |
| `giveUp()` | leaves the story on the stage unplayed (refused unless one is on the stage) |

The calls that change something answer `{ ok, why, happened }`, as `say` does.

All of it is saved with the game and comes back after a reload. "Reset › Scene" opens the
act anew and forgets what was played.

### 9.5 The test panel

Asked for by the owner, since this is a prototype: "a more elaborate panel to control the tests and
decide in which act we are currently playing, skip them, rollback, reset [...] so that we can do
full proper testing". A section of its own in the debug panel, in a file of its own. It shows, and
changes at a press:

- **The act**: its phase, the story on the stage, each beat with its state. Buttons: tick or untick
  a beat, resolve now, end the act, give up.
- **Begin**: every story the text declares, with whether it was played and how often; a button
  begins it whatever its line asks for.
- **The moment of the day**: the period now, one button per period to go there (the acts to come
  will be tied to them), and "next" to skip ahead as ending an act does.
- **Roll back**: to how everything of the story stood when the act began (the Session, what was
  played, the clock), and to before the last line said.
- **Reset**: forget what was played; empty the Session; take the story away; load the example.
- **Why not**: every line and beat with whether its `when` holds, and for one that does not, the
  first sentence of it that is not so. This is what a storyteller needs most when a line does not
  show.
- **The layers**: the pile, each with a switch.

What the panel does goes through the door (`game.story`), so a test and an agent can do the same:
`act()`, `endAct()`, `giveUp()`, and for the panel `begin(story)`, `resolve()`, `tick(beat, done)`,
`rollback('act' | 'line')`, `why(name)`.

As built:

- It is the last section of the debug panel (key `H`): scroll down to it.
- More calls were needed: `stories()`; `nextPeriod()`, which only moves the clock; `reset('played')` and
  `reset('session')`, each a part of `reset()`; and `texts`, the stories that come with the game, to
  `load`. `why()` without a name answers for every line and beat.
- `endAct()` tells in `happened` which rules the end of the act set off (part 9.7).
- `begin` is refused while a story is on the stage or resolved: end the act or give it up first.
- Ticking a beat has it happen, its `then` included. Unticked, it waits for its `when` to become true
  again; in the epilogue this puts the story back on the stage.
- Going back restores the Session, what the rules remember, the act, what was played and the clock.
  It does not touch the story's text, nor what the code owns: the lamp stays as it is, and no rule
  happens because of it. The last ten lines of the act can be taken back, one at a time.
- "Forget what was played" leaves the story on the stage where it is. "Empty the Session" also empties
  what the rules remember (their `Limit`).
- A layer's switch is told to the story (`Bedtime is Off.`), so it is saved with it.

### 9.6 Time stands still

The owner's words:

> each act happens during a moment of the day, but time does not really pass. If the act happens at
> 10:15 and there happens to be a clock in the room, it will be 10:15 until the story needs it to move
> along.

The reason is accessibility: a player who is slow with his input device must never be hurried.

As built:

- While a story is loaded (there is at least one story layer, on or off), the game's clock stands
  still. It stops at the time it shows when the story is loaded, and a reload finds it there.
- It moves only when the story says so (`Clock has Hour 10.`), when the player ends the act (to the
  next period), when the test panel or the clock in the bar sets it, with a roll back, and with
  "Reset › Scene" (to the device's time, where it stands still again).
- With the story taken away it runs again from where it stood. Without a story it runs as before.
- Nothing in an act waits for the player for a limited time: lines, beats, the offer to go to another
  place and the ending stay until he acts. What Toma said shows for 6 s when his window is closed, and
  stays in the window.

The owner's words, on Gotchii's condition:

> the initial mechanic of [Gotchii]'s condition worsening was just shallow prototyping. I do believe
> that the actual condition of [Gotchii] should change only through either player actions or the
> story moving along, basically.

As built:

- Time never makes him worse, with a story or without: hunger, dirt, tangle and fatigue rise only by what is done to
  him and by what a story says (DESIGN.md part 81). A story that wants him worse says so itself: `Gotchii gains Hunger 0.2.`
- While a story is loaded nothing at all about him changes by itself: he does not dry either, and his hair does not grow back.
- What the player does keeps its effect, also when it takes a while: washing, drying, feeding and
  brushing, and the rest he finds by the music box. Tucked in he rests as time goes by, so not under a story. Turned inside-out he is 0.5 less tired at once; what a longer rest
  there would add comes with time, so not under a story.
- The warmth of the hot-water bottle still passes in its few seconds: it is a reaction, not a
  condition. The story knows that he `is Warm` while the bottle lies beside him, not for how long he stays so.
- Without a story he dries and rests by the moment (`room.story`: `Drying By Itself`, `Resting`), and his hair grows back.

### 9.7 Between two acts

The owner's words:

> have some sort of cause and effect depending on what has happened in the previous sessions. Let's say
> you forgot to feed him during uh, an act, [Gotchii]'s hunger would rise [...] But the actual trigger
> is always transitioning between one act or the other, or one day or the other.

As built, it is a rule like any other, on a moment the game says when the player ends the act:

```
No Supper
    when { Act ends. Gotchii is not Fed. }
    then { Gotchii gains Hunger 0.2. }
```

- **`Act ends.`** at the end of every act, and with it **`Day ends.`** when the next period is the dawn.
  Both are said before the clock moves, while the story is still `Begun` and `Resolved` and its beats
  `Done`. A story that a rule begins at that moment does not begin: the last one is still on the stage.
- Giving a story up is not an end, nor is "next" in the test panel: neither says them.
- **`Gotchii is Fed.`** (`Washed`, `Dried`, `Brushed`) is so from the first time in the act until its end,
  after these rules. It is saved, and goes back with a roll back.
- **`Gotchii gains Hunger 0.2.`** and **`loses`** change a number by that much. `Gotchii has Hunger 0.2
  more.` (rule 9) does the same.
- The rule above is in `bedtime.story`. Chance is not built.

### 9.8 Without seeing it, without a mouse

The owner wants the game playable by somebody who is blind, with a screen reader. The story's own part:

- Lines, "Go to", "Give up" and "End the act" are buttons with their text. `T` opens Toma's window and puts
  the focus on the first line. While a button of the story has the focus, Tab and Shift+Tab go round the
  story's buttons, Enter and Space press, and Escape gives Tab and Space back to the hands.
- A beat is a checkbox that is ticked or not, for a screen reader, and has a dot in its box when done.
- A live region that is not seen says what happens: a story that begins with its beats, a beat that is
  done, the ending, what is said, and the offer to go to another place.
- Not there yet: the rest of the bar and the room itself, the lines that come on offer (they are read in
  the window, not announced), and the names of what the hands can take.
