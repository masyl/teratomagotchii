# The story language

A scripting language over the physical world. The code owns what is rendered, what moves and what
touches what. The story language pilots those things and carries the meaning around them: cause and
effect, rules, relationships, and whatever about an object is meant to be tuned. Nothing a storyteller
may want to change should need a developer.

It picks up from the last syntax of Yarn (2016): a very small set of rules, each one a sentence long,
that read like plain English. Every addition has to be one more such rule, or it does not go in.

Part 1 is the owner's intent, in his words where quoted. Parts 2 to 6 are decisions taken to build it,
all provisional. How it is built is in [ARCHITECTURE.md](ARCHITECTURE.md) §16.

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
   presses it. Until then the world says `Toma is asked to the Nursery.`
5. **The window** is plain for now: his last sentences, and under them the lines on offer. A button in
   the corner opens and closes it, and so does key `T`. It is not in the look of the picture yet.
6. **Text in two languages**: a line's `Text` and what he says are in the story, so the French ones are
   said again in a layer that `speaks "fr"`.

## 5. What the code offers (first version)

Things are named after what they are in the code: `Gotchii`, `Toma`, `Lamp`, `Bulb`, `Radio`,
`Clock`, each object by its name (`Sponge`, `Basin`, `Towel`, `Brush`, `Spoon`, `Bowl`, and the
others of the place), each place by its name (`Desk`).

**Reported** (the world says them):

- `Gotchii has Hunger 0.42.` and the same for `Dirt`, `Tangle`, `Fatigue`, `Wetness`, `Grossness`
  (two decimals)
- `Gotchii is Inside Out.` `Gotchii is Asleep.` `Gotchii is Held.`
- `Toma holds the Sponge.` `Sponge is Wet.` `Spoon is Loaded.`
- `Toma is at the Desk.`
- `Lamp is Lit.` `Bulb is Lit.` `Radio is On.` (`Lamp is On.` and `Bulb is On.` are the same, so `Lamp is Off.` puts it out)
- `Desk is a Place.` for every place; `Toma is asked to the Bed.` while a change of place is offered
- `Clock has Hour 22.` `Clock has Period "night".`

**Settable** (saying it makes it so): the six numbers of Gotchii except `Grossness`,
`Gotchii is Inside Out`, `Lamp is Lit`, `Bulb is Lit`, `Radio is On`, `Toma is at <Place>`,
`Clock has Hour`, and `Gotchii has Pace 2` (how fast his states rise; 1 is normal).

**For a moment** (what happens): `Toma pokes Gotchii.` `Toma strokes Gotchii.` `Toma presses
Gotchii.` `Toma grabs the Sponge.` `Toma releases the Sponge.` `Toma washes Gotchii.` and the same
for `dries`, `feeds`, `brushes`; `Gotchii flips.` `Sponge lands.`

**Commands** (said in a `then`, or told): `Toma looks Left.` (`Right`, `Front`), `Gotchii goes
Home.`, and `<Anyone> says "text".`, which shows the line for a few seconds.

Each package can add to this list where it is built (`game.story.bind`, ARCHITECTURE §16).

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

## 7. Not in this version

- The MCP connection (the main track builds it over part 6).
- Arranging the layers by hand inside the game.
- Other characters answering, and dialogue written as a screenplay.
- A thing found by a rule and used again in its `then` (`Something` does not carry over).
- Any story: the repository holds one small example, `src/story/stories/example.story`.
