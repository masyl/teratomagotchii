# One game, four views

The contract for taking the game out of the picture: one game that runs in text, and four views of it.
Parts 2 to 13 are binding for the tracks that build it (paths, names, signatures, shapes). Every decision is
provisional until the owner says otherwise; what only he can decide is in part 15. What is built is in part 16.

## 1. The owner's words (verbatim, 2026-12-24)

> Now, I want you to complete the decoupling of the visual 3d experience from the contol of the game loop and story mechanics, so that we can have 3 UI layer working side by side for the same game:
>
> 1. The terminal text adventure mode
> 2. The current pixelated 3D models
> 3. A 2D top-down pixel art style like Link to the Past 
> 4. A experimental 2d monochrome LCD tamagochi style UI (low pixel resolution, but a bigger screen area than the originall, with many of the external controls on a skewmorphic plastic shell around the fake device. With dialogs outside the sceen, as if they appeard with sound.

He writes 3 and lists 4: all four are built. Read with [TOLD.md](TOLD.md) parts 6 to 8 (text is the game, the rules
of the world move into text, every picture is added over it) and [STORY.md](STORY.md) part 9.6 (nobody is hurried).

Settled before this document: the core is the engine over a text world (`createPlay`), not a new model in JS;
"side by side" is one running game with any number of views attached, and one save; the 3D game stays playable and
looks and feels as now at every release; the art and the sounds of views 3 and 4 are original (a viewpoint, proportions,
a palette discipline and mechanics; never a character, sprite, tile, layout, sound, logo or shell shape of an existing
product), made in code, with every text in English and French.

## 2. The decisions

| # | Question | Default in force | Why |
| --- | --- | --- | --- |
| 1 | Time | Lives in the core as facts of `Clock`. With no story loaded, a page that holds the core lets it run at the device's pace (`control('pulse')`), and by it he dries and rests; it makes him no worse (DESIGN.md part 81). While a story is loaded, and in the terminal alone, it stands still: only `Toma waits.`, `Toma ends the Act.` and a story move it, one period at a time. No view has a clock. | Today's game without a story stays as it is, daylight included (ROOM part 1); STORY 9.6 and 9.7 with one; the terminal's player is never raced. |
| 2 | Hands and gestures | Two hands in the game, as facts. A view says which hand; a sentence that names none takes the first free one. A continuous gesture is one sentence per second of contact; the view eases between facts. | One rule for all views; the core rounds his numbers to 0.01 (`play.js`), so a frame's worth of rubbing said as a value is lost (measured). |
| 3 | Ownership | One owner per fact, in the table of part 6. What a 3D package still owns reaches the core as a report; a binding and its text rule never exist together. | In the engine a binding always wins over a layer. |
| 4 | The view interface | A view gets a link: the last state, every turn, and `do(sentence)`. All of it is JSON; `do` is asynchronous. | The same view runs in the page, in a pane, and against a terminal. |
| 5 | The host | `src/host/` boots the core and loads each view with `import()`. One view fills the page; several are panes, each an `<iframe>` of the same page. | The 3D keeps its page untouched (`#view`, `#hud`, `window.__game`); the views cannot break each other's CSS, keys or focus. |
| 6 | The terminal, live | `bun scripts/tell.mjs --serve` holds the core, serves the built game on localhost and a WebSocket; a page opened there is a remote view. Nothing on the public host. | Measured: `Bun.serve` with a WebSocket under Bun 1.5.0; a turn of the core takes about 1.5 ms with the desk and the ways to the five places in the text. |
| 7 | The text world | The five places, travelling, the desk whole, the bed with `bedtime.story`, lamp, bulb, nightstand lamp, the radio and its stations, the day. The rest is in part 10. | Enough for views 3 and 4 to be a game. |
| 8 | View 3 | Part 11. | |
| 9 | View 4 | Part 12. | |
| 10 | Proof | One list of sentences per story, played through each view's own controls, the facts compared with the core's after every step. Part 13. | |

## 3. The shape

```
 text world (*.story)  +  story (*.story)
            │
   src/game/core.js      createCore: the engine, time, hands, the save        Bun and browser; no DOM, no three.js
            │  State, Turn (JSON)
   a link                local (same page) · parent (a pane) · remote (WebSocket)
            │
   views                 told · 3d · top · lcd       each draws the state and says sentences
```

| Path | What | Loads three.js |
| --- | --- | --- |
| `src/game/core.js` | `createCore` (part 4) | no |
| `src/game/read.js` | pure helpers over a `State` (part 4.3) | no |
| `src/game/texts.js` | browser only: the world texts and the stories, `?raw` | no |
| `src/game/legacy.js` | what a 3D package may still report (part 6.2) | no |
| `src/game/hair.js` | his hair, for every view (part 6.4) | no |
| `src/game/ink.js`, `src/game/warmth.js`, `src/body/cells.js` | what is drawn on him with a marker, by the fine cells of his globe, and how warm he is (part 6.5) | no |
| `src/game/takeover.js` | what an older save had only in the records of the 3D, taken over once (part 6.6) | no |
| `src/game/tattoos.js`, `src/tattoos/` | which water tattoos one has; their drawings and names, for every view (TATTOOS.md part 6) | no |
| `src/story/world/*.story` | the text world, one file per place (part 10) | |
| `src/story/play.js`, `teller.js`, `engine.js`, `lang.js` | the story language, and the game over it; the core is built on `createPlay` | no |
| `src/host/index.js` | the page's entry (`index.html` loads it) | no |
| `src/host/radio.js` | the music of the desk radio for a page whose view in use has no sound package: loads `src/sound/radio/alone.js` when it is first to be heard | no |
| `src/host/page.js`, `menu.js`, `stories.js`, `panes.js`, `links/local.js`, `links/parent.js`, `links/remote.js` | shared page parts, the page menu, panes, the three links | no |
| `src/views/index.js` | the registry `VIEWS`: `{ told, '3d', top, lcd, real }`, each `{ load: () => import(…), nameKey }` and, where it holds, `stub: true` (it only says what it will be), `owns: true` (it has settings and records of its own: `mount` gets more, 7.1; there is one of it in a page), `looks: true` (it shows the game and plays nothing: `plan` gives null for every sentence, and the checks that play leave it out). A track that builds a view takes its `stub` out. `viewsOf(asked, most)` → the ids that can be shown together | no |
| `src/views/shared/` | `synth.js`, `vision.js`, `pixels.js`, `strings.js`, `told.js`, `status.js`, `paper.js`, `stub.js` (part 7.4) | no |
| `src/views/told/`, `src/views/top/`, `src/views/lcd/` | views 1, 3 and 4 | no |
| `src/views/three/` | view 2: `index.js` (mount), `follow.js` (turns → packages), `say.js` (events → sentences and reports), `names.js`, `menu.css` and one adapter per place | yes |
| `src/main.js` | the 3D game's boot, as now, called by `src/views/three/index.js` | yes |
| `src/core/squares.js` | the rules of the squares on which things lie, for the 3D and for view 3 (11.3) | no |
| `scripts/tell.mjs`, `scripts/lib/serve.mjs`, `scripts/lib/texts.mjs` | the terminal; the same texts read from disk | no |
| `src/body/` | Gotchii's body, from which every view is to draw him (BODY.md) | no |
| `src/views/real/` | the view `real`: Gotchii alone, as he would look (BODY.md parts 7 and 8) | yes |

`src/game/`, `src/host/`, `src/body/`, `src/views/shared|told|top|lcd/` must never import `three`, `src/main.js` nor a package of
the picture; of `src/sound/` only the radio and its engine, which have no three.js. `check-core.mjs` reads the import graph and fails otherwise.

## 4. The core

### 4.1 `createCore`

```js
// src/game/core.js
createCore({ world, stories = {}, lang = 'en', hands = 2, saved = null, today = new Date(), random = Math.random }) → core
//   world: [text, …] the text world, lowest first; stories: { name: text } that `open` knows by name
//   saved: what core.save() gave, or null for a new game (a record `story` of the 3D from before, format 1: its story text and what was played);
//     throws on what it cannot read. today: the device's time now, where a new game's Clock starts
//   random: what the tattoos are drawn with, for a check that needs the same ones again
//   hands: another number is laid over the world as `Toma has Hands <n>.`
core.state()                              → State
core.do(sentence, { hand, by } = {})      → Turn    // what Toma does, part 4.4
core.report(sentences, { by, hand } = {}) → Turn    // what a 3D package says, part 6.2
core.control(name, arg, { by } = {})      → Turn    // part 4.5
core.on(fn(turn))                         → off     // every turn, in order
core.save()                               → Saved   // plain JSON
core.play                                 // the createPlay object: for the terminal's teller, the door and the checks; never given to a view
```

Everything is synchronous here. `by` is the id of whoever asked (`'top'`, `'terminal'`), carried into the turn.

### 4.2 `State` and `Turn`

```js
State = {
  turn: 12,                          // the number of the last turn; 0 for a new game
  lang: 'en',
  facts: ['Brush is on Desk.', …],   // every fact that is so now, as the engine writes it, sorted: the marks and `lasts` too. Not in it: what is
                                     //   denied, the texts (Text, Description, Words, Refusal, Telling, Ending), what a rule is (Action, Line,
                                     //   Beat of), the state of the layers
  texts: { Brush: { text: 'the brush', description: '…' }, … },   // in `lang`, for every thing that has one
  here: 'Desk',                      // the place Toma is at
  asked: null,                       // the place a story asks him to go to ('Bed'), or null
  hands: { left: null, right: 'Sponge' },
  actions: [{ name: 'Washing', sentence: 'Toma washes Gotchii.', object: null, with: 'Sponge', text: 'Wash Gotchii' }, …],   // doable now
  //        one stands for every day of the calendar: { …, sentence: 'Toma turns Calendar "2026-12-25".' (the next circled day), day: 'Turn the calendar to …' }
                                     //   object: the thing, for an Action that is for any thing; with: the thing that has to be in the hand for it, or null
  lines: [{ name: 'You Smell', text: 'Phew. You smell like a wet dog.' }, …],                                // on offer now
  act: { phase: 'open' | 'stage' | 'epilogue', story, text, ending, beats: [{ name, text, done }] },
  time: { date: '2026-12-24', hour: 20, minute: 30, period: 'evening', device: false },   // device: whether it is the device's own time
  story: { lines: 5 },               // the story that is loaded: how many lines it has, on offer or not; null without one
  tattoos: { have: { snail: 1 }, fresh: [], on: [] },   // the folder of water tattoos, and those on him (TATTOOS.md part 6)
  hair: { own: true, patches: [ … ], bald: [], cream: [] },   // his hair (part 6.4)
  ink: [52529, 28280052329, …],      // what is drawn on him (part 6.5)
  body: null,                        // or { recipe, name, version }: what he is made by, once somebody made him (BODY.md part 6)
}

Turn = {
  turn: 13, kind: 'do' | 'report' | 'control', by: 'top' | null,
  sentence: 'Toma washes Gotchii.',  // what was asked; for a control: its name
  arg: 'scene' | null,               // for a control: what came with its name
  hand: 'right' | 'left' | null,     // the hand that took, let go, or held the tool; else the free one that did it; null when it takes none
  ok: true, why: null,               // why: for a developer, as today
  refusal: '',                       // why not, for the player, in `lang`
  action: 'Washing',                 // the Action that happened, or the one that refused, or null
  telling: [ … ],                    // as play.js gives it: place, told, said, story, beat, resolved, ended, asked, trouble. A `told` that a story says has `by: 'Narrator'`
  moments: ['Toma takes Sponge.', 'Toma grabs Sponge.'],   // what happened and is gone, in order, the deed itself first
  changed: [{ was: 'Gotchii has Dirt 0.6.', now: 'Gotchii has Dirt 0.35.' }, …],   // by thing, verb and thing; was or now is null
  happened: ['Washing', 'Washed In Part'],            // the rules, in order
  state: State,                      // after it
}
```

- A state and a turn are frozen all through. A turn that a listener asks for comes after everybody has heard the one before it.
- `sentence`, `action`, `moments` and `changed` are what a view animates from: who did what to what, with what, before and after.
- A refused turn changes nothing, has `ok: false` and is still sent to every view (the one that asked shows the refusal).
- The engine has for it: its moments as events (`{ type: 'moment', text }`), `facts()`, `texts()`, `lay(text)` (the ground: the world, under every story, that `load` and the save leave where it is), `enact(text)` (plain sentences done as the `then` of a rule does them, all or none), `save({ own: true })` and `export({ own: true })` (without the ground).

### 4.3 `src/game/read.js`

```js
is(state, 'Sponge is Wet')            → boolean
value(state, 'Gotchii', 'Hunger')     → number | string | undefined
where(state, 'Sponge')                → { spot: 'Desk' } | { hand: 'left' | 'right' } | null
thingsAt(state, 'Desk')               → ['Basin', 'Bowl', 'Brush', …]   // sorted by name; what a hand holds is not there
markOf(state, 'Sponge')               → 'Desk Left' | null              // where it lies, part 5.4: its home, or a spare mark of the place it was brought to
marksOf(state, 'Desk')                → ['Desk Back Left', …]
can(state, sentence)                  → the entry of state.actions, or null; for a day of the calendar, that entry with the day that was asked for
actionsOn(state, thing)               → the entries of state.actions that are done to it, or with it while it is held
nameOf(state, thing)                  → state.texts[thing]?.text ?? thing
grossness(state)                      → 0..1, from his four numbers (weights of careConfig.js); no longer a fact
plain('Toma takes the Sponge.')       → 'Toma takes Sponge.'            // as the state writes it: compare sentences this way, or with can()
bandOf(0.7)                           → 'low' | 'middle' | 'high'       // under 0.3, from 0.7
timeSaid(date)                        → 'Clock has Date "2026-12-24". Clock has Hour 20. Clock has Minute 30.'
visible(state)                        → the least that shown() holds (13.3), sorted
```

### 4.4 What Toma does: sentences only

| Sentence | Does |
| --- | --- |
| any Action of the world or of the story | `Toma takes the Brush.` `Toma puts the Brush on the Desk.` `Toma dips the Sponge in the Basin.` `Toma washes Gotchii.` `Toma pokes the Lamp.` `Toma looks at the Brush.` `Toma looks around.` |
| `Toma says <Line>.` | says a line that is on offer |
| `Toma goes to the <Place>.` | goes there (an Action of the world, part 10), Gotchii and what the hands hold with him; it also answers `asked`, and to go elsewhere answers it too. The telling is the Action's, then what is there (`kind: 'place'`) |
| `Toma stays.` | declines `asked` |
| `Toma waits.` | the clock goes to the next period, and nothing gets worse by it (part 5.1); refused while a story is on the stage or resolved |
| `Toma ends the Act.` | as `endAct()` today; only in the epilogue |
| `Toma gives up.` | as `giveUp()` today; only on the stage |
| `Toma turns the Calendar "2026-12-30".` | the game's date is that day, any day there is; from the Desk, and without a story (10.2) |

The 3D has no gesture for looking (the picture is the look): the playthroughs of part 13 hold no `looks`.
The last five are done by the core, not by a rule; their names in a list, their tellings and refusals are texts of the
world (`Waiting has Text "Wait a few hours".`), so they are in `state.actions` like the others.

### 4.5 Controls (never part of a story)

| `control(name, arg)` | Does | Who uses it |
| --- | --- | --- |
| `'lang', 'fr'` | the game's language; names and tellings follow | the page menu |
| `'open', 'visitor'` or a story text | lays a story over the world, in the place of the one there was; refused, that one stays. | the page menu, `story=` in the address, the terminal, the test panel |
| `'close'` | takes the story away | the page menu, the test panel |
| `'reset', 'scene'` | empties the Session, opens the act anew, the Clock to the device's time, or to the hour that the story itself says; the story stays, and Toma is back where it begins. Without a story he stays where he is | the page menu ("Start over") |
| `'reset', 'room'` | as `'reset', 'scene'`, but Gotchii stays as he is (his five numbers, inside out, asleep), and so do the props and the jar that lie at another place than Toma and belong at another one: where they lie, wet, full, lit, wound. Under a story, which begins anew, only where they lie. What he holds goes home | the 3D's Reset menu ("Scene") |
| `'reset', 'gotchii'` | as today: his five numbers at 0, right side out, awake | the 3D's Reset menu |
| `'pulse', seconds` | lets time run (5.1), 0 too: then the clock alone comes up to the device's; refused while a story is loaded | the host of the core alone |
| `'tell', text` | `engine.tell`: for an agent, the test panel and the checks. With no story loaded, plain facts are said as a rule says them and go to the Session | the door |
| `'set', text` | plain facts are so, whatever story is loaded, and go to the Session: what is so without a deed of Toma's | the host (4.6), the 3D (the lamp of the ceiling, the time), the terminal's own game |
| `'tattoos', 'seen'` | the folder of tattoos was looked at: nothing in it is new any more | the view `real` and the 3D |
| `'tattoos', { put: { design, at, turn, size, left } }` | one of the folder is on Gotchii now (TATTOOS.md part 6) | the view `real` and the 3D |
| `'tattoos', { rubbed: [[az, el], …] }` | there on the globe of his body he is washed next: only there tattoos come off | the 3D |
| `'hair', { patches, bald, cream, brushed }` | his hair is so now (part 6.4): whichever of the three is another, whole; `brushed: true`: where the brush went is in it already | the 3D |
| `'ink', { marks, washed }` | what is drawn on him is so now (part 6.5); `washed: true`: what the sponge of that view took off is in it, now and at every wash of its | the 3D |
| `'warmth', 0.4` | how warm he is; until the next pulse nobody else counts it (part 6.5) | the 3D |
| `'body', { recipe, name }` | he is made by that recipe from now on (BODY.md part 6); `'back'`: by the one before | the editor |
| `'lies', { Sponge: { at: [x, z, turn], slot }, … }` | they lie there now, each at the place where the facts have it; `null`: where it belongs (part 6.5) | the 3D, for what moves by itself |
| `'back', 'act' \| 'line'` | `engine.rollback` | the test panel |

### 4.6 The save

| | |
| --- | --- |
| What | `Saved = { format: 2, story, session, rules, act, marks, ahead, tattoos, hair, ink, lies, body, owns }`: the engine's save, **without the world's layers** (today `engine.save()` holds them: 33 kB, measured, and would pin an old world). `story` is the story layers alone. Loading lays the current world, then the saved story, then the Session. `ahead`: how many ms the clock is before the device's while no story holds it; it counts from where somebody put the clock, or from where a story that was closed left it. `owns`: how many steps of part 6.6 it has behind it. |
| Where | The document that holds the core writes it: record `game` of the database `ttg` (`src/core/store.js`, which has no three.js; `store.peek(key, version)` reads it before the core is made), after every turn that was not refused and when the page is hidden. With the terminal holding the core: the file `.ttg/save.json` at the root of the repository (ignored by git), or the one of `--save`; `--fresh` starts without it. The terminal without `--serve` saves nothing, as today. |
| Time, hands | Facts of the Session, so they are in it. |
| Old saves | The records `gotchii`, `objects` stay for what the 3D still owns. Of the record `story`, the first boot without a record `game` takes the story text and what was played; an act that was under way begins anew. The same boot takes from the 3D's records how he is (`gotchii`), where they are (`scene`) and the time (`clock`), two records that nothing writes any more, and whether the radio is on (`radio`), and from the old settings `lamp` and `bulb`, which then go. Without them, a game that begins with the 3D among its views begins with the numbers of its new Gotchii, all at 0. |
| "Is there a story" | A layer of the world is not a story: `state.act` and the 3D's story window look at the story layers only. |

## 5. Time, hands, gestures, place

### 5.1 Time

```
Clock has Date "2026-12-24", has Hour 20, has Minute 30.     // room.story; `Clock has Period` is read from the hour, by the core
Period ends.                                                 // a moment, each time the clock goes to the next period
Act ends.  Day ends.                                         // as today, with it when an act ends, and before a dawn

// Time makes him no worse: hunger, dirt, tangle and fatigue rise by what is done to him and by what a story says (DESIGN.md part 81).
Drying Off      when { Period ends. }  then { Gotchii loses Wetness 1. }
Sleeping On     when { Period ends. Gotchii is Inside Out. }  then { Gotchii loses Fatigue 1. }   // desk.story

Drying By Itself  when { A Moment passes. }  then { Gotchii loses Wetness 0.25. }                   // 15 s at the rate of careConfig.js
Resting           when { A Moment passes. Gotchii is Inside Out. }  then { Gotchii loses Fatigue 0.25. }
```

- A new game begins at the device's date and time. A game found again without a story is at the device's time plus how far it was put ahead, as today; with a story, where it stood.
- **The pulse.** `control('pulse', 15)`: the host that holds the core says it every 15 s while its page is in sight and no story is loaded, with the seconds that went by. The core moves the clock by so many seconds and raises `A Moment passes.` with every 15 of them (what is less is kept for the next pulse); a period that begins this way is no `Period ends`.
  What a page was out of sight for does nothing to him, but the clock is right again as soon as it is seen: the host says a pulse then too, and a pulse never leaves the clock behind the device's (or as far from it as it was put). Never with `paused=1`, where only the checks say it. `--serve` pulses while a page is attached and no story is loaded; the terminal alone never does. A pulse's turn has `sentence: 'pulse'` and no telling, and no view interrupts a list, a box or a walk for it.
- The clock moves to the next period's `at` (after the night: the dawn of the next day) on `Toma waits.` and `Toma ends the Act.`, and wherever a story says `Clock has Hour 10.`
- In the 3D: the time selector of the bar jumps to a period (`control('set', 'Clock has Hour 9. …')`: no `Period ends`; `set`, since under a story `tell` would write the hour into the story's text). Toma's window gets "Stay" (`story-stay`) beside "Go to".
- `Gotchii has Pace` is accepted and does nothing.
- Deleted in the 3D: `age()` and `dry()` by the second, `gotchii.drift`, `timeScale` on the care states, `clock.hold`, the clock that runs from the device (the pulse takes their place, and the picture eases between two of them: `gotchii.live(seconds, facts)`). `game.clock` stays as a reader of `state.time` (`now()`, `period()`, the event `clock`), so the daylight, the plant and the calendar follow; its `set` and `setTime` say `Clock has Date … Hour … Minute …` through `control('set')`.
- His numbers are whole hundredths; what a `gains` or a `loses` leaves over is kept in `play.js` and counts the next time, so that small steps add up to what they say.
- The 3D adds, by the second, only what a blanket over all of him, the nest of the pillow or the lullaby of its own spring gives him beside `Resting`, since the text knows of these only that they are so, or not at all: into the sum of 6.1, which it reports. So under a story, when no moment passes, he rests by falling asleep (0.5 at once) and by those alone.
- What lasts a moment and belongs to the picture (a blink, a turn of 1.5 s, the warmth of the bottle) is not time of the game.

**How a new game begins** is what the text says, in every view: Gotchii at 0.5, 0.6, 0.6, 0.3 (hunger, dirt, tangle, fatigue), the lamp lit, the radio off, the spoon empty and
lying on the desk (in the 3D: beside the bowl; on an upright screen, where the desk has no squares for it, across the bowl's rim).

### 5.2 Hands as facts

```
Toma has Hands 2.                    // room.story. `bun scripts/tell.mjs` without --serve lays `Toma has Hands 1.` over it: its player has one hand, as today
Toma holds the Sponge.               // as today: what the rules and the stories ask
Right Hand holds the Sponge.         // said by the core, with it
Toma has Free Hands 1.               // said by the core (in play.js, so `createPlay` alone has it too; a world that names no number has one hand)
```

- `Taking` asks for `Toma has Free Hands at least 1.` in the place of `Toma holds Nothing.`; so do stroking, poking and the lamp. Their refusals keep their words.
- `Putting Down` asks for `It is a Prop.` as `Taking` does: what a report put into a hand (a ball) is no Prop, and no other view can move it.
- `do(sentence, { hand: 'left' })` says which hand takes. Without it: the right one, or the left when the right is full. Putting down frees the hand that held it.
- Views 1 and 4 name no hand. The 3D and view 3, which show the hands, name the one that did it.
- What the 3D holds with two hands (the basin, the pillow, the camera) is in one hand of the text, and leaves the other one free. The 3D has both hands round it for as long as the game has nothing in the other one; then it is held by its side. Gotchii is put on the pillow, and off it, with one free hand; the pillow has to lie there for it.

### 5.3 A gesture becomes a sentence

The table is of the 3D. View 3 says the same sentences at the same moments with hands and a meter of its own (11.5).

| In the 3D | Sentence | When exactly |
| --- | --- | --- |
| The hand closes on a prop | `Toma takes the <Prop>.` with `hand` | Before closing: `can(state, …)`. Yes: it closes at once and says it; a refused turn opens it again, and the hand shakes (`refuse`, as today). No: it says it once, shakes, and shows `refusal`. |
| The prop is let go over a place | `Toma puts the <Prop> on the <Place>.` | When it is let go. Where on the surface is the view's own (part 10.3). |
| The tip goes into the basin, the bowl | `Toma dips the Sponge in the Basin.` | Once each time it goes in (the event `dip`). Laid into the slot: the dip, unless it went in already, then the put. |
| Rubbing with the sponge, the towel, the brush | `Toma washes Gotchii.` (`dries`, `brushes`) | Contact that counts as rubbing (as `use()` decides today) fills a meter of the view; each full second says it once and empties the meter. Not doable: said once per contact, for the refusal. A contact is over 0.5 s after the last rubbing. What the meter holds then is his too: under 0.15 of a deed it is let go (the hand never stops to the frame), more goes into the sum of 6.1, and the deed that fills the rest later gives it back. |
| The spoon comes to his mouth | `Toma feeds Gotchii.` | Once each time it comes near, as today. |
| A poke, a press | `Toma pokes Gotchii.` `Toma presses Gotchii.` | Once. On the lamp, on the radio's power button: `Toma pokes the Lamp.` |
| Stroking | `Toma strokes Gotchii.` | At its beginning, and at each full second of it. |
| The action button with Gotchii in both hands | `Toma flips Gotchii.` | Once. The turn of 1.5 s is the picture's. |

**The continuous feel.** The package shows `fact − meter × step`, where `step` is what the last such turn changed (0.25 for a wash): his dirt
goes down under the sponge all along, and the turn that comes sets the fact where the picture already is. A `step` that found no room (the last 0.05 of his dirt) is not learned from. Every other number is eased to its fact
over 0.3 s. The numbers of the text win over those of `careConfig.js` and `defs.js` (a dip is good for 4 washes, not for 10 s).

### 5.4 Place: a spot or a mark

```
Desk is a Place.   Sponge is on the Desk.                      // the spot: one at a time (rule 14)
Desk Left is a Mark of the Desk.   Sponge belongs at Desk Left.   // where it lies when it is at home; it never changes
Desk Spare One is a Mark of the Desk.                          // three per place (One, Two, Three), for what was carried there, given out by name order
Desk Middle is a Mark of the Desk.                             // one per place: Gotchii sits there, wherever he is
```

`X is a Mark of Y` is a sentence form of its own, like `X is a Beat of Y` (STORY.md rule 19): one thing can have it with one place. The marks of the desk:
`Desk Middle`, `Left` (sponge), `Right` (spoon), `Back Left` (basin), `Back Right` (bowl), `Front Left` (towel), `Front Right` (brush), `Far Left` (lamp),
`Far Right` (radio), and the three spare ones. The other four places have their middle and the spare ones.

A view has its own table from mark to picture (`src/views/top/grid.js`; the `spawns` of `src/scene/defs/`). Where on
the place a thing lies that somebody has moved is in `state.lies` (6.5), in cm; one that is not in there lies at its mark in each view, which is not the same point in all of them.

## 6. Ownership

### 6.1 Each fact

"Report": the 3D package owns it and says it through `core.report` (6.2); it is true in every view, and only the 3D can change it.
The core track's releases are C1 to C5; the others are in part 14. The 3D and the other views are one game. A fact that has not moved yet is done by both until its release: the 3D does it in its own way and reports what came of it (`until` in 6.2); what a view does with the text is so in the text. His numbers and inside out go both ways, so what is done in one shows in the other. The four props of the desk go both ways too: who holds one, at which place it lies, wet, loaded.

| Fact | Owner now | Saved now | Owner after | Moves in | Deleted then |
| --- | --- | --- | --- | --- | --- |
| `Gotchii has Hunger`, `Dirt`, `Tangle`, `Fatigue`, `Wetness`; `gains`, `loses` | text (`desk.story`, `room.story`); how they show: `gotchii` (`ledger.js`) | record `game` | the same | C4 (done) | bindings `Gotchii has/gains/loses <State>`; `age`, `dry` (C3), the sums of `applyCare` for wash, dry, feed, brush; `care`, `wet` in the record. `gotchii.setCare` stays, for the debug panel and the checks: in the picture at once, and `control('set', …)`. |
| the same, by what is not in text yet, or lasts by the second in the 3D (comb, scissors, markers, candies, play, mister, fan, bottle, the blanket over all of him, music box, snow globe; what a meter still held) | `gotchii`, in one sum (`ledger.owe`) | | text, with its object | later | Every write to `care` and `wet` in the package goes into that sum, which reports `Gotchii loses Tangle 0.03.` from 0.01 on. |
| `Gotchii has Grossness` | nobody: `grossness(state)`; the 3D's own is the look of it, eased | no | the same | C4 (done) | its binding |
| `Gotchii is Inside Out`, `is Asleep`; `Gotchii flips` | text (`Turning In`, `Turning Back`, `Falling Asleep`) | record `game` | the same | C4 (done) | bindings; the rest by the second inside out; `flipped`, `asleep` in the record. `flip()` stays, as the picture of it; called by the debug panel or a check it says `control('set', 'Gotchii is Inside Out.')`. |
| `Gotchii is Fed`, `Washed`, `Dried`, `Brushed` | text (`Fed lasts an Act.`) | record `game` | the same | C4 (done) | `cared` and its part of the record. |
| His hair, and what is plain to see of it: `Gotchii is Bald`, `Bald In Places`, `Shaved`, `Shaved In Places`, `Cropped`, `Long Haired`, `Gotchii has Hairstyle "spike"` | the core (`src/game/hair.js`, part 6.4) | record `game` (`hair`) | the same | done | Starting over and going back keep it; Reset › Gotchii ends it. What the record `gotchii` had of it is taken over once, by a game that was saved without it. |
| `Hat is on Gotchii`, `Hat is Pulled Down`, `Hat is Cut`, `Sock is on Gotchii`, `Gotchii is Wrapped`; the sleep it gives him | text (`mirror.story`) | record `game` | the same; how it sits on him, and that he freezes under it first: the picture's (`src/views/three/bed.js`, `src/gotchii/dress.js`) | done | their report; `holed` and the slot in the record `objects`; the rest by the second of `gotchii/dress.js`. |
| `Gotchii is Drawn On`; what is drawn on him | the core (`src/game/ink.js`, part 6.5) | record `game` (`ink`) | the same | done | `ink` in the record `gotchii`. Starting over and going back keep it; Reset › Gotchii ends it. |
| `Gotchii has Warmth 0.4` | text, by a view that knows it by the second, else the core (`src/game/warmth.js`, part 6.5) | record `game` | the same | done | `heat` in the record `gotchii`. `Gotchii is Warm` is something else: the bottle lies beside him. |
| `Toma holds <desk prop>`, `grabs`, `releases`, `<prop> lands`; `<prop> is on the Desk` | text (`Taking`, `Putting Down`) and the core (hands) | record `game` | the same; where on the surface it lies: the core (`src/game/lies.js`, `state.lies`: part 6.5) | C5 (done) | binding `Toma holds Something` and the moments from `grab`, `release`, `land` for the sponge, towel, brush, spoon |
| `Sponge is Wet`, `Sponge has Water`, `Spoon is Loaded` | text (`Soaking`, `Loading`, `Wrung Out`) | record `game` | the same; how they look: `objects.fill(id, share)`, called by `props.js` alone | C5 (done) | the filling by the picture itself (a dip, a slot); `use.lasts`; the flags and the charge in the record. The mister, which the text does not have, says `control('set', 'Sponge is Wet, has Water …')`. |
| where the basin, the bowl, the jar and the pillow are, and which hand holds each | text (`desk.story`, `bed.story`) | record `game`; whether the pillow stands: record `objects` | the same | done 2026-12-25 | their reports |
| `Toma pokes/strokes/presses Gotchii`, `washes`, `dries`, `feeds`, `brushes`, `flips` | text (the Actions); the 3D says them (`src/views/three/desk.js`) | no | the same | C4 (done) | the moments from `touch` and `care`, and their 0.5 s rest |
| `Lamp is Lit/On`, `Bulb is Lit/On` | `room.lights` | settings `lamp`, `bulb` | text | C2 | the four bindings; the two settings (the address's `lamp=`, `bulb=` tell the fact each time the game is made: part 8) |
| `Radio is On` | `sound.radio` | record `radio` | text | C2 | its binding; `on` in the record |
| `Radio has Station`, the dial, its volume | text (`radio.story`), the needle and the volume: `sound.radio` | record `game`; the volume: setting `radiovolume`; the needle beside a station: nowhere | the same | W3 (done) | the record `radio`; its volume and its dial are taken over once |
| `Clock has Hour`, `has Period`, the date | the core | record `game` | the core (5.1) | C3 | done |
| `Gotchii has Pace` | nobody | story text | nobody (5.1) | C3 | `setPace`, `repace` |
| `Act ends`, `Day ends`; the act | `story/index.js`, the engine | record `story` | the core | C2 | `endAct`, `nextPeriod`, `holdTime` of `story/index.js` |
| `Toma is at <Place>`, `<Place> is a Place`, `Toma is asked to` | `scenes`; `story/index.js` (`pending`) | record `scene` | text (`Going`) and the core (`asked`) | the five Places and `asked`: C2; who is where: W1 (done) | bindings; `pending`, `accept`, `decline`; the record `scene`; the report |
| `Gotchii is on <Place>` | text (`Following`); where on it he sits: `gotchii` | record `gotchii` (`at`, `spot`) | the same | W1 (done) | the report |
| `Nightstand Lamp is Lit` | text (`bed.story`) | record `game` | the same; `room.lights` shows it | W2 (done) | the setting, taken over once |
| `Thermostat has Degrees 20` | text (`room.story`) | record `game` | the same; `room.temperature` shows it, and what is turned on the plate is told (`src/views/three/tools.js`) | done 2026-12-25 | the setting `temperature`, taken over once |
| `Window has Weather "rain"` (`fair`, `rain`, `storm`) | text (`room.story`) | record `game` | the same; in the pixel 3D it is what the ambient sounds say, their own setting, and that is told; one that a story says is heard there (`src/views/three/tools.js`) | done 2026-12-25 | |
| `Pane is Fogged`, `is Drawn On`; the fog on the glass of the window and what a finger drew in it | the core (`src/game/pane.js`, `state.pane`: part 6.5) | record `game` (`pane`) | the same; the pixel 3D dries it by itself while Toma is before it, and says how it is (`src/views/three/tools.js`); its drops are its own | done 2026-12-25 | the record `pane` |
| `Television is On` | text (`floor.story`); the game on its screen: `src/room/telly.js` | record `game` | the same; `room.telly` shows it | done 2026-12-25 | the setting `telly`, taken over once |
| `Blanket is on Gotchii`, `Left End is Tucked`, `Right End is Tucked`, `Gotchii is Tucked In`, the rest it gives him (`Dozing`) | text (`bed.story`) | record `game` | the same; how it lies there is the picture's (`src/views/three/bed.js`) | W2 (done) | the report `Gotchii is Tucked In`, the share of `gotchii/comfort.js` |
| the bottle and the rabbit beside him, him on the pillow, `Pillow is Standing`, `Pillow is at Gotchii` (against him, he leans on it), `Fort is Standing` (then with the blanket over both), the music box (wound, playing), the flashlight (lit) | `objects`, `gotchii/comfort.js` | record `objects` | text (`bed.story`) | W2 (done) | The 3D shows the facts and says its own when it cannot (`src/views/three/bed.js`). How far the spring is and what the light falls on stay the picture's |
| where the mister, the fan, the magnifying glass, the snow globe, the comb, the scissors, the camera, the ball, the markers, the paper and the two controllers are, and which hand holds each | text (`window.story`, `mirror.story`, `floor.story`); where on the surface: `objects` | record `game`; the spot: record `objects` | the same | done 2026-12-25 | the reports of them (`TAKEN`) |
| `Handfan is On`; `Comb has Style "spike"`; `Markers has Colour "red"` | text (`window.story`, `mirror.story`, `floor.story`) | record `game` | the same; the 3D shows it and says what is done to it (`src/views/three/tools.js`) | done 2026-12-25 | their `own` in the record `objects` |
| `Paper is Drawn On`; what is drawn on the paper | the core (`src/game/sheet.js`, `state.paper`: part 6.5) | record `game` (`paper`) | the same | done 2026-12-25 | its `own` in the record `objects` |
| `Photo One is on <Place>`, which hand holds it, `is Developed`; its picture and what is drawn on it; `Camera is Empty` | the core (`src/game/photos.js`, `state.photos`: part 6.5) | record `game` (`photos`) | the same; the slot it is in (another photo, the glass of the mirror) and how far it has come: `objects` | done 2026-12-25 | their `own` in the record `objects` |
| `Geranium is Thirsty`, `is Flowering`; its water and its growth | the core (`src/game/plant.js`, `state.plant`: part 6.5) | record `game` (`plant`) | the same; the pixel 3D lives it by the same rules, and says what was sprayed on it (`src/views/three/tools.js`) | done 2026-12-25 | the record `plant` |
| `Toma holds` the razor, the cream, the hair removal cream, a water tattoo on its way onto him; `Toma stows` them | text (`kit.story`) | record `game` | the same; the 3D shows it (`src/views/three/kit.js`), and what is done with them is its own | done 2026-12-25 | their reports |
| `Toma holds <thing>`, `grabs`, `releases`, `lands` of every other object (a candy, a note) | `controls`, `objects` | record `objects` | stays a report (part 10.3) | | |
| `Message One` … `Message Eight` `is Delivered`, `is Read`, `has Place "Floor"` (or `"gone"`) | text (`notes.story`: `Toma reads Message Four`, `Toma tears Message Four`) | record `game` | the same; the 3D brings them, says where they are and that one in a hand is read, and takes away what is gone (`src/views/three/letters.js`); where a note lies on the squares, and taking it in a hand, are its own; no other view draws them | done 2026-12-25 | the 3D's own notes |
| `Daylight is On` | text (`room.story`; no deed, only the address: `daylight=0`) | record `game` | the same; the 3D and the view from above show it, words say so when it is kept out; the device and 3D realism do not | done 2026-12-25 | the setting `daylight`, taken over once (src/host/index.js) |
| `<Place> has Tufts 0..24` | text (`tufts.story`: `Toma sweeps the <Place>`; `Toma trims Gotchii` adds three) | record `game` | the same; the 3D says what fell or was wiped, and lets as many fall as the game has (`src/views/three/litter.js`); where each lies, and the wind, is its own (record `tufts`); from above they lie around him; the device only says it | done 2026-12-25 | the 3D's own count |
| `Toma holds Gotchii`, `Gotchii is Held` | text (`lift.story`: `Toma takes Gotchii`, `Toma puts Gotchii on <Place>`) | record `game` | the same; the 3D shows it (`src/views/three/kit.js`); how he is held and where he sits down is its own | done 2026-12-25 | the report |
| `Toma looks Left/Right/Front`, `Gotchii goes Home` | `scenes`, `gotchii` | no | a moment that the 3D carries out; nothing elsewhere | C2 | bindings |
| `<Anyone> says "…"` | `story/index.js` | no | `turn.telling` | C2 | binding; the event `story:say` is emitted by `follow.js` from the turn, for the lines a player picks too |
| `Today is Circled`; the `Text` of `Today`, `Circled Day`, `Circled Word` | the core (`src/story/today.js`), read from the Clock and `src/core/month.js`: words, no facts, but for the first | no | the same | K1 (done) | |
| Gotchii's shape and his parts (BODY.md part 6) | each view has its own drawing | the core: `state.body` (BODY.md part 6) | the same | B4 (done) | what each view draws him from, one view at a time (B5 to B7) |

There is no `src/story/bindings.js`: a row that names a binding means, from C2 on, its lines in `src/views/three/say.js` and `follow.js` and its pattern in `legacy.js`. `src/story/index.js` is the door: what a player does
(`say`, `endAct`, `giveUp`, `accept`, `decline`) goes over the link, in a pane too; what works on the text (`tell`, `load`, `why`, …) is over `core.play` and is there with a local link only.

### 6.2 Reports

```js
// src/game/legacy.js
export const LEGACY = [{ pattern: 'Toma holds Something', except: ['Sponge', 'Towel', 'Brush', 'Spoon', …] }, { pattern: 'Gotchii gains Something' }, …];
link.report(['Toma holds Candy.', 'Toma grabs Candy.'])     // refused, whole, when one sentence fits no pattern
```

A report is kept in the Session (a fact), raised (a moment) or carried out (`Gotchii gains`, `loses`); `Toma holds` goes through the hands of 5.2.
One 3D view in a page: a second one is left out by `viewsOf`, since both would report. A release that moves a fact into
text takes its pattern out in the same commit. `check-core.mjs` fails when a pattern fits a sentence that a rule of the world makes so, unless it has an `until`:
the release up to which both make it so.
`gains` and `loses` are left out of that: they add up, whoever says them.

### 6.3 The whole truth is the core's

The owner, 2026-12-25, 00:15:

> Yea, make sure that things like the state of his hair has a way to be in the shared state even if they are rendered differently or not even rendered everywhere. Also, as the game improves how we keep the gameplay equivalent between views, there will be less and less of this state data that is used in only one view. For example, the rendering of the pixel vs realism 3d views might not share the same model, but they will soon have to.

The rule: the shared core (`src/game/`) holds the whole truth of the game; a view draws of it what it can, and what it cannot draw is still there. No view keeps a state of the game in a record of its own; what a
picture needs for itself alone (a camera, an easing, a hair in the wind) is no state. New state is never put into a view again.

### 6.4 His hair

```js
state.hair = {                       // src/game/hair.js: plain data on places of the ball, as state.tattoos
  own: true,                         // nobody has done anything to it, or all of that is undone: a view that has hair of its own for him shows that
  patches: [{                        // each a part of the kind `hair` of BODY.md, with its roots; one without a hair left is not there. 12 at most, 210 locks in all
    id: 'p0', kind: 'hair',          // p0, p1, p2: those he is born with; c<n>: made by the hair cream
    at: [-50, 67], size: 2.81,       // its middle, degrees; its radius on the ball, cm
    length: 2.6, thick: 0.506,       // cm of a hair with `long` 1; 0..1
    style: null, set: 0, comb: null, // 'part' | 'spike' | 'flat', how much of it, and which way it goes then (BODY.md)
    locks: [[-40.2, 66.7, 1, 'b0'], …],   // [azimuth, elevation, long, name]: long 1 as he was born with it, 0.03 stubble, up to 3; one that is gone for good is not there
  }, …],
  bald: [{ at: [az, el], size }],    // nothing grows there any more; size in cm
  cream: [{ what: 'cream' | 'remover', at }],   // dabs that have not sunk in
}
```

- **It is changed through one call**, `control('hair', …)`: a view with tools for his hair shows at once what they do and says how his hair is then; of a stroke that goes on, about once a second, and before any deed it says.
- **The core itself**, whatever view is there: cut hair grows back with every pulse (600 s for all of it), a wash that soaks him takes half of a style out and dripping the rest, knots all of it, `Toma brushes Gotchii` most of it, unless the view said where.
- **The facts** of 6.1 are made from it after every turn, in words and without a place: they are for the text and the stories. No view and no story can say them.
- The object is the same one until something in it changes.

What each view shows of it: part 16.

### 6.5 What is drawn on him, and his warmth

`state.ink` is a list of numbers, one for each colour in each of the 1 620 triangles that his globe is cut into (`src/body/cells.js`; they never change): the triangle × 100, the colour (its place in `INKS`) × 10,
how much of it is left in ninths; and over that, × 1 000 000, a bit for each of its sixteen cells that has it (none: all). `cellsOf(marks)` gives them as `[{ at: [az, el], colour, left }]`, `src/views/shared/ink.js`
as points of his front and his back. The list is the same one until something in it changes.

- A view with a marker shows at once what it draws and says all that is drawn then, about once a second, and before any deed it says. A view whose sponge knows where it is says what is left (`washed`), and a wash of its
  takes no more. A wash of any other view takes five ninths of all of it: two make him clean.
- `Gotchii has Warmth` is a number from 0 to 1. The 3D knows it by the second (the bottle held against him, a cold mist, the sun) and says it when it is another by 0.05, when it is over, and every ten seconds while there is any. When nobody
  said it since the last pulse, the core counts by the numbers of `CARE.comfort.warmth`: up to 0.4 with the bottle beside him, up to 0.8 with it in the sock or under the blanket over all of him, and down again, slowly while he is covered.

- **The paper**: `state.paper` is its top sheet, 22 × 21 characters, row by row: `.` or the place of the colour in `INKS`. A view with a marker says all of it (`control('paper', marks)`), about once a second while it draws; `Toma draws on
  Paper.` draws Gotchii's face where there is room for one, in the colour that is open, and `Toma draws on Gotchii.` a star on him. `Toma changes Paper.` is a fresh sheet; so is Reset › Scene at the place where it lies, or on the rug.

- **The photos**: `state.photos` is `{ 'Photo One': { picture, marks } }`, twelve at most; a picture is 32 × 32, two characters each (`pixelsOf`), the marks 40 × 43 as on the paper. One that was not taken is nowhere and no `Prop`: nothing can be
  asked of it. A view with a lens says its own (`control('photo', { name, picture, isDeveloped })`, `isGone` when it is torn); `Toma pokes Camera.` in any other view makes a plain one, Gotchii in the flash: flat, two unlike eyes, one tooth. It is grey until it is shaken or a pulse goes by. No reset and no
  going back takes one away; it stays where it was. Torn (`Toma tears Photo One.`), its sheet is in the camera again.

- **The geranium**: `state.plant` is `{ water, grown }`, 0..1. It lives by the clock of the game: three days from full to dry, seven days with water to full size. `control('plant', { water, grown })` says what a view sprayed on it; `Toma mists Geranium.` is three
  puffs. `Geranium is Thirsty` and `is Flowering` are plain to see. A reset at the window is its beginning; no story changes it.
- **The glass of the window**: `state.pane` is `{ marks, isDrawn, of }`: 107 × 55 squares of 0.8 cm, row by row from the top left, each with 0 to 4 of fog; `''` when it is clear. It dries by the clock of the
  game, a step in 75 s. `Toma mists Pane.` fogs all of it, `Toma draws on Pane.` draws Gotchii in it, low on the right pane, then on the left. A view with a spray and a finger of its own says
  `control('pane', { marks, isDrawn })`. `of` counts what was done to it by the words, by a reset or by drying out: when it is another number, such a view takes the glass as it is there.

- **Where things lie**: `state.lies` (`src/game/lies.js`) is `{ Sponge: { on: 'Desk', at: [x, z, turn], slot: 'basin.water' } }`: the middle of the thing in cm from the middle of the place, x to the right and z toward the player, and its turn in degrees: the measures of `src/scene/defs/`,
  whose squares are 3.8 cm. `slot` is there when it is in another thing, and `at` is then where that is. The one that was put down last is the last one. Only what somebody has moved is in it. It is changed by what a player puts down (`at` with the sentence), and by what then moves by itself in the pixel 3D (the ball rolls on,
  Gotchii sits down where it lay, it slips out of the water), never because a view had to show a thing beside its place: a screen that has no room for it there takes the nearest free squares and says nothing. What is taken into a hand, or is at another place than it was, is out of the list; what is in a thing that Toma carries goes along.
  `Sponge is in Basin`, `is on Basin`, `Spoon is in Bowl`, `is on Bowl`, `Towel is on Basin`, `is on Gotchii`, `Rabbit is on Gotchii`, `Ball is in Basin` and `Musicbox is under Pillow` are made from it after every turn. The blanket, the hat and the sock on him are facts of the text, and not in it. Reset › Scene empties it for the place where Toma is,
  "Start over" altogether; a photo stays. The old lists (record `objects`, `ttg:top` of format 1) are read once, that of the 3D first.

**Deeds that a view does by the second.** The pixel 3D mists, fans, combs, cuts and draws with a hand that is somewhere, for as long as it is held there: it says what came of it (the sums, his hair, the ink), never the deed. Every other view says the deed
(`Toma mists`, `fans`, `studies`, `combs`, `trims`, `draws on Gotchii`, `cuts Hat`, `rolls Ball`), and the text has what comes of it. So nothing counts twice. What is one press in every view (the fan's switch, the next style, the next marker, a fresh sheet, a shake of the globe) is the same sentence from all of them.

### 6.6 A save of before

`src/game/takeover.js`: a list of steps, one for each release that took something over from the 3D. A game that was saved with fewer behind it (`owns`) gets the others once, when it is made: from the records `gotchii` and `objects` they make plain facts, which go to the Session.
Those records are only read. What a hand holds, the game knows better.

## 7. The view interface

### 7.1 A view

```js
// src/views/<dir>/index.js
export function mount({ root, link, page }) → view      // may be async; the 3D gets settings, store, isNew, updates and updater too (`owns` in the registry)
//   root: an empty <div> that fills the view's area; link: 7.2; page: 7.3
//   isNew: whether there was no saved game; updates: an events object that says `update` when a new version comes
view.notices                   → true          // it says `Updating…` itself; without it the host does
view.midway                    → true          // something is half done that a reload would throw away: a new version waits (ARCHITECTURE §4)
view.unmount()                                 // takes everything away: nodes, listeners, sound, frames
view.plan(sentence)        → Step[] | null     // 13.2: the inputs that make this view say it, from where it stands now
view.settled()             → Promise           // nothing is being shown or sent any more
view.shown()               → string[]          // 13.3: the facts it shows now, read from what it drew
```

**A view holds no state of the game.** It keeps only what can be made again from a `State`: what is drawn, where a hand or a menu is, a meter of 5.3.
Unmounted and mounted again, it shows the same game. It never keeps a fact that the state does not have, and never reads the database. One thing it may keep in a record of its own in
`localStorage` (`ttg:<id>`): what is only a taste of that view (`ttg:top`: which hand works, 11.3; `ttg:real`: which body, which light, BODY.md 7.2). The state wins over it, and the game is the same without it.
What the 3D packages still own (6.1, "report") is the one exception, and shrinks to part 10.3.

### 7.2 The link

```js
link.kind                        // 'local' | 'parent' | 'remote'
link.ready      → Promise<State>
link.state                       // the last State, at once (for `can` in a frame)
link.do(sentence, { hand, at } = {})  → Promise<Turn>  // at: where it is put down, { at: [x, z, turn], slot } (6.5)
link.report(sentences, { hand })  → Promise<Turn>      // the 3D alone
link.control(name, arg)           → Promise<Turn>
link.on(fn(turn))                 → off                // every turn, whoever asked, in order, the answer to one's own `do` included
link.do(…, { by }), report, control // by: who asks; the id of the view by itself. A Turn of a link is as frozen as the core gives it
link.core                         // the core itself: local only, for the door and the checks; undefined otherwise
```

Over a WebSocket (`/link`, one JSON message each): `{ id, by, do, hand }`, `{ id, by, report, hand }`, `{ id, by, control, arg }` go up (`by`: the id of a view, or null);
`{ hello: State }` at the start, then `{ turn: Turn }` come down, to everyone. The page that asked gets it with `re: id`; the others do not, since each page counts its own.
A `do` never fails: when nobody can answer, it gives a refused Turn, which everybody who listens hears too.

### 7.3 The page (shared, `src/host/page.js`)

```js
page.get(key), page.set(key, value)    // 'lang', 'vision', 'volume', 'mute', 'views', 'skin', 'engine' (changed by page.shared.draw: ARCHITECTURE §5.1); kept in localStorage `ttg:settings` (every other key there is the 3D's own)
page.on(fn({ key, value })) → off      // a pane hears what another changed
page.t(strings)  → (key, vars) => text // strings: { en: {…}, fr: {…} } of the view, identical key sets; follows `lang`
page.menu()      → HTMLElement         // the one shared control, data-ui="page-menu": a button and its list
page.audible                           // false in a pane that is not the one in use: it makes no sound
page.fast                              // true with `fast=1` in the address or reduced motion: nothing is animated, a turn shows in one frame
page.touch                             // true when the first pointer is a finger; before any, when the screen is made for one
page.key(event)  → boolean             // the page's keys O, L and V: a view hands it each keydown it has no use for; true when it was one of them
page.shared                            // what the panes have in common: for src/host alone
```

`page.menu()` lists: the views (this one, another in its place, another beside it, close this pane), the stories to begin (and none), the language, the vision, the sound
(on or off, volume), Gotchii's condition, "Start over" (`control('reset', 'scene')`, asked twice), the version. Its heading, "Settings" with the button that closes it (`done`), stays in sight while the list is scrolled. Each view puts it where it suits it and
answers the key `O` by opening it (`page.key`). Every entry is a real `<button>`, `data-menu="<id>"`: `show-<view>`, `beside-<view>`, `close-pane`, `lang-<id>`,
`vision-<id>`, `story-<name>`, `story-none`, `mute`, `quieter`, `louder`, `reset`, `done`; the button that opens it is `data-ui="page-menu-open"`. Its list is a popover: the browser lays it over
everything, whatever the view does with `transform` or `overflow`. The stories are those of `src/game/texts.js`, by the names they give themselves in their own text
(`src/host/stories.js`); the one that is loaded is marked, another is asked twice while one is on the stage, and the loaded one always, since it starts over, and one that text cannot play to its end yet is there and cannot be pressed. A change of views stores them and loads the page anew.
**Gotchii's condition** (`src/game/condition.js`, DESIGN.md part 81): four steps for all of him (`condition-<step>`: `well` 0; `little` 0.35; `neglected` 0.6 of hunger and fatigue, 0.75 of dirt and tangle; `bad` 1), then each of the four states
(`condition-<state>-<level>`: `none` 0, `some` 0.5, `lot` 1). What is pressed is read from the state: a step when all four numbers are within 0.05 of it, else none; a level by `bandOf`. A press is `control('set', 'Gotchii has Hunger 1, has Dirt 1, …')`, so it is one turn for every
view and for a terminal, is saved, and works under a story, whose beats that are done stay done. Bald, Tangle does not count and its row is off (`Nothing To Tangle`). Inside out he goes on resting. The page menu leaves the section out in the 3D, which has a menu of its own beside the time, and in `real`,
which shows nothing of it. `page.shared.condition` is `createCondition(link)`: `now()`, `step(id)`, `level(state, id)`; `condition=` in the address: ARCHITECTURE.md §2.
In the 3D it is the ☰ at the end of the bar, on a phone at the end of its drawer (`src/views/three/menu.css`: 36 px at least).

| Shared, in every view | The 3D's own |
| --- | --- |
| language (`L`), vision (`V`), views (`O`), volume and mute, "Start over", "Updating…" and the reload (`src/core/updater.js`, run by the host) | the hand modes and their lock, pixel density, skin, renderer, ambiences, effects, footsteps, the place button, the time selector, the looks, Reset › Gotchii, the debug panel and the story's test panel, the action button, Toma's window and the act (`window.js`, `act.js`, fed from the State) |

The 3D's `lang` and `vision` buttons stay in its bar and call `page.set`. The game's language is one for all views: `page.set('lang')` makes the host call `control('lang')`.

### 7.4 `src/views/shared/`

| File | Gives |
| --- | --- |
| `synth.js` | `createSynth(page) → { tone({ freq, ms, type = 'square', gain, slide }), noise({ ms, gain, band }), speak(text, { pitch = 220, type, gain }), close() }`: WebAudio, its context made at the first gesture, silent when `page.audible` is false or `mute` is on. `slide`: the Hz it ends at; `band`: the middle of the noise, Hz. The three give how long they last, ms; `speak` is one blip for every two letters, its pitches drawn from the text |
| `vision.js` | `seen(hex, mode) → hex`: the matrices of `src/vision/modes.js` on one colour. A 2D view passes its whole palette through it, and again when `vision` changes. Default `toma`. |
| `pixels.js` | `sprite(rows, palette) → canvas` from rows of characters; `scaleFor(width, height, { fit: [320, 240], least: 2 }) → integer` (view 3 fits the least size of its form, 11.1); one size of pixel in a view |
| `strings.js` | `SHARED`, for `page.t(SHARED)`: the names of the views, of the periods (`time.dawn`), of the hands (`hand.left`), the page menu, the words of `status.js` |
| `status.js` | `createStatus(page) → { element, draw(state), shown() }`: what is so now in a few words, each fact a node with `data-fact` |
| `paper.js` | `paper(element, page) → off`: the colours of a page of text as `--ground`, `--panel`, `--line`, `--ink`, `--soft`, `--accent`, `--pressed`, through `seen()` |
| `stub.js` | `mountStub({ root, link, page }, strings)`: a view that is not built yet, with the page menu and `status.js` |
| `told.js` | `lines(turn, page) → string[]`: a turn as the terminal tells it (the texts `TOLD` of `teller.js`), in the game's language: its refusal when it was refused, nothing for a control or a pulse. `placeLines(state)`, `storyLines(state)`: what a view says when it opens |

## 8. The host

| | |
| --- | --- |
| Entry | `index.html` loads `src/host/index.js`. It makes the settings, the store, the link and the page, then mounts. `<canvas id="view">` and `<div id="hud">` are made by `src/views/three/index.js`, in `root`. The settings, the store and the updater are one each per page. |
| Which views | `view=3d`, `view=top,told` in the address (not stored), else the setting `views`, else `['3d']`. Ids: `told`, `3d`, `top`, `lcd`. Changed in `page.menu()`, which stores it. |
| One view | Mounted in the page itself, in a `root` that fills it. The 3D page is then as today: `window.__game`, `game.ready`, `#view`, `#hud`. |
| Several | The page holds the core and one `<iframe src="?view=<id>&pane=<n>">` each (n from 0); a pane's host makes a parent link (`window.parent.__ttg.link`) and no core. Two: side by side when the page is wider than high, stacked when upright (a phone). Three or four: two by two; on a page under 700 px wide, two at most. |
| Pointer and keys | A pointer acts on the pane under it. Keys go to the pane that has the focus: a press or a tap in it gives it, a frame of 2 px shows it, `Shift+O` goes to the next pane. The page itself binds no other key. Only that pane is `audible`. |
| The link | `link=1` in the address: remote, to `ws://<this host>/link` (part 9). In a pane: parent. Else local, with `createCore` and `src/game/texts.js`. |
| Save, update, reset | The host of the core saves (4.6). The one updater is the host's, in the top page: once nothing is pressed in any pane, it saves, then reloads. The 3D shows the notice in its HUD (`notices`), else the host does. "Start over" is the page's; the 3D's resets stay in its bar: Scene is `control('reset', 'room')` and then what it does today to what the 3D owns, Gotchii is `control('reset', 'gotchii')`. |
| `story=<name>` | `control('open', name)` when the saved game has no story. `fresh=1` starts without the record `game`. `lamp=`, `bulb=`, `nightstand=`, `daylight=`, `radio=`, `station=` (or `dial=`), `clock=` and `scene=` are said to the game when it is made (`scene=bed` as `Toma goes to Bed.`; a place that is not there gives a warning; with `link=1` it is the terminal's game, and none of them is said); they are the game's from then on. |
| For the checks | `window.__ttg = { link, page, ids, views: [view, …], panes: [contentWindow, …], ready }`: `ids` of the views in order, `ready` once they are mounted. In the 3D, `window.__game` as today, with `game.link` and `game.page`. |
| The 3D's record | None of its own for what it says: at a start the picture is compared with the facts of the game, and what differs is said. |
| `src/main.js` | Its body is `export async function start({ canvas, link, page, settings, store, isNew, updater, updates })`, with those of the host; the HUD package finds `#hud` by its id. It still imports three.js at its top; only `src/views/three/index.js` imports it. |

## 9. The terminal, live

```
bun scripts/tell.mjs [story] [--lang fr]                 for its player as today: one hand, nothing saved, nothing served; it plays the whole text world as it grows
bun scripts/tell.mjs [story] --serve [--port 5211] [--fresh] [--save <file>]
    The game is also at http://localhost:5211/?link=1     (it says so; `bun run build` first, or it says that and ends)
```

- Without `view=` it is the view the page was last left with, the 3D at first. The 3D takes his numbers and the time from the terminal, where he rests inside out by the pulse, and reports what is done to him.
- `scripts/lib/serve.mjs`: `serve({ core, dist, port, pulse }) → { url, port, stop() }` with `Bun.serve`: the files of `dist/`, and the WebSocket `/link` of 7.2. `pulse`: the seconds between two pulses, for a check.
- It listens on 127.0.0.1 alone, answers to the names `localhost` and `127.0.0.1` alone, and takes a WebSocket only from a page of its own origin. A message that is not of 7.2 (a pulse is none) closes the socket.
- A page that loses the terminal says so (`data-ui="lost"`), refuses what is asked, tries again every second, and is loaded anew as soon as it answers.
- The terminal keeps its prompt and its teller, over `core.play`. A turn that a page asked for is printed as its lines (`lines(turn)`), then the prompt again: lines only, nothing redrawn.
- A page there is any view, or several: `?link=1&view=top,lcd`. Its `state.hands` has two hands: with `--serve` the game is the page's game.
- The public site never has `link=1`, and an https page cannot reach `ws://localhost`: nothing is served from the public host.
- The told view in the page (`src/views/told/`): the same lines in a `role="log"` that is `aria-live="polite"`, in the order they came, with what Toma can say each time that is new; after it one real
  `<button>` for every entry of `state.lines` and `state.actions` (but for taking what a hand holds already: part 16; the entry of the calendar opens its page, which has a button for each day), the act's beats as a list, what is so now, and the page menu. The entries stand in groups: what a story asks (go, stay), the lines, the story, then
  what each hand holds and all that is done with it, Gotchii, the things of the place, other places, Toma, looking. Looking at one thing is folded under a button, so the list is short on a phone. No pointer is needed and
  nothing is typed: Tab, or the arrows, Home and End, go from button to button. A field to type a command is not in it.

## 10. The text world

### 10.1 Files

| File | Holds | Release |
| --- | --- | --- |
| `world/room.story` | Toma and his hands, the Clock, the five Places with `Text` and `Description`, their marks, the Bulb, `Going` and `Following`, the texts of `Waiting`, `Ending The Act`, `Giving Up`, `Staying` | C1 (places as facts), W1 (`Going`, `Following`) |
| `world/desk.story` | as today, with marks and free hands | C1 |
| `world/bed.story` | the bed: the blanket, tucking in, the lamp on the nightstand | W2 (its other five things: second piece) |
| `world/mirror.story` | what he wears: the wool hat, on right or down over his eyes, and the big sock, as a costume or a sleeping bag; the comb, the hair scissors, the camera | done 2026-12-25 |
| `world/window.story`, `world/floor.story` | the mister, the hand fan, the magnifying glass, the snow globe; the ball, the markers, the paper, the two game controllers | done 2026-12-25 |
| `world/photos.story` | the twelve photos, taking a picture, shaking and tearing one | done 2026-12-25 |
| `world/radio.story` | the stations | W3 |
| `world/walls.story` | the calendar on the wall over the desk, and what is only there to be looked at: the posters and notes, the bin, the laundry basket | K1, K2 (done 2026-12-24) |
| `world/index.js` | `export const WORLD = ['room', 'desk', …]`: the order of the pile | C1; a track adds its line at the end |

Each has its French layer in the same file. `src/game/texts.js` and `scripts/lib/texts.mjs` read the list.

### 10.2 What exists in text at the end

| | Things | Actions and rules |
| --- | --- | --- |
| Everywhere | Toma, Left Hand, Right Hand, Clock, Gotchii, Bulb, Pictures, Bin, Basket | take, put down (one Action per place), look, look around, wait, end the act, give up, stay, the lines |
| Travelling | `Desk`, `Bed`, `Window`, `Mirror`, `Floor` | `Going To The Bed`: `when { Toma goes to the Bed. Toma is not at the Bed. }` `then { Toma is at the Bed. }`, one per place, so a story can shut one way (`Going To The Floor is Off.`) and say why (its `Refusal`); what the hands hold comes along; `Following To The Bed` puts Gotchii on the place Toma is at, whatever brought him. `Putting Down On The Bed`, one per place. What lies at another place is out of reach for every Action (`Out Of Reach has Refusal`), so `state.actions` never has it; a place itself can be looked at from anywhere. A story that says `Toma is at the Bed.` still only asks (`state.asked`). |
| Desk | sponge, towel, brush, spoon, basin, bowl, jar of candies, lamp, radio, calendar | as built (looking at the calendar tells the day by the Clock, and what is circled today or next; `Turning The Calendar`: `Toma turns the Calendar "2026-12-30".` makes that day the Clock's `Date`, keeps the hour, and raises no `Period ends`, forward or back; refused in words under any story, whose day it is, and from another place), plus: his rest inside out (`Fatigue` falls at `Period ends` while he is so, more than the 0.5 of the turn), brushing damp hair, `Jar` and one candy as a feed |
| Bed | blanket, pillow, hot-water bottle, plush rabbit, music box, flashlight, nightstand lamp | `Covering` (`Blanket is on Gotchii`), `Tucking The Left End`, `Tucking The Right End` (a free hand each: `Toma tucks the Blanket at the Left.`) → `Gotchii is Tucked In`; `Covering The Ball` when he is inside out, where nothing can be tucked; taking the blanket, turning him over, lifting him or going to another place undoes it. `Laying The Bottle Beside Him` (`Toma puts the Bottle at Gotchii.` → `Bottle is at Gotchii`, `Gotchii is Warm`); `Sitting The Rabbit Beside Him`; `Putting Him On The Pillow` (`Toma puts Gotchii on the Pillow.`), `Taking Him Off The Pillow` (`Toma lifts Gotchii.`), a free hand each; `Winding` (`Toma winds the Musicbox.`, a free hand: it plays while Toma does 3 more things, `Fatigue` falls by 0.03 with each), `Stopping The Tune` and `Letting It Play` (`Toma pokes the Musicbox.`); `Lighting The Flashlight`, `Dousing The Flashlight` (`Toma pokes the Flashlight.`, in his hand). The nightstand lamp on and off, and `bedtime.story` to its end. All built. |
| Radio | `Radio has Station "jazz"` | `Tuning`: `Toma tunes the Radio.` is the next of the five stations, `Toma tunes the Radio "funk".` that one (built: part 16) |
| Mirror | the wool hat, the big sock (`is Clothing`: `play.js` lays it with him wherever he goes) | `Toma puts the Hat on Gotchii.`, `Toma pulls the Hat on Gotchii.` (down over his eyes: he sleeps there right side out, unless it is cut), `Toma puts the Sock on Gotchii.`, and taking either off. Not over or under the blanket. In the sock nothing reaches him: no wash, no towel, no brush, no spoon (`Wrapped`). Turning him over throws both off. |
| Window, Mirror, Floor | the place, its description, what is seen from it; mister, hand fan, magnifying glass, snow globe (`window.story`); comb, scissors, camera (`mirror.story`); ball, markers, paper, two game controllers (`floor.story`) | going there and looking; each of them is taken, carried and put down as any `Prop`. In the hand: `Toma mists Gotchii.`, `Toma pokes Handfan.` (on, off), `Toma fans Gotchii.` (running: it dries him, and cools him), `Toma studies Gotchii.`, `Toma shakes Globe.`, `Toma changes Comb.` (part, spike, flat), `Toma combs Gotchii.` (not in knots), `Toma trims Gotchii.` (his hair to 0.55 of its length, down to 0.1), `Toma cuts Hat.` (while it is down over his eyes), `Toma opens Markers.` (the next colour), `Toma draws on Paper.`, `Toma draws on Gotchii.`, `Toma changes Paper.`, `Toma rolls Ball.`; `Toma pokes Camera.`, `Toma shakes Photo One.`, `Toma tears Photo One.` (`photos.story`) |

### 10.3 Stays in the 3D alone for now

What the wind of the fan carries along, the sun through the magnifying glass, and what the two game controllers do; what the razor and the creams do to him (that one is in a hand, or put away, is the game's); the game on the small TV, the shadow puppets, the wall plate from close by, the daylight's picture, footsteps and notes under the door,
the ambiences, the radio's dial between stations, the looks to the sides. They work in the 3D as today; the facts they
report are true everywhere, and no other view can change them. Each one is a later release of its own: its text, and its report deleted.

**Where a thing lies that the game has no word for** (a candy, or where on the squares a note from under the door lies) is the 3D's own. The 3D and view 3 have the left hand, the right hand and both;
view 3 has the calendar's page from H2 on (11.6), and the told view has it in words; all of them choose a day by the one sentence of 10.2. The other close-ups are the 3D's.

**What of this was still state of the game is shared since 2026-12-25** (owner, that day: DESIGN.md part 82): where a thing lies, the fort and the pillow, the tools of the pocket, lifting Gotchii, cut hair, the notes under the door, the daylight. The rows are in 6.1.

Not taken as state so far, and stays each view's own: the ball and the points on the small TV (a match is over in minutes and is not kept in the 3D either; a view that lets him play needs them shared), shadow puppets, wind, drops, sound, the looks to the sides, the needle of the radio.

## 11. View 3: from above (`src/views/top/`)

**Only his hands.** The game is first person: the player builds his own picture of Toma. No view, picture, text, icon, reflection, photo or sound says or shows
what he looks like: no body, head, hair, face, clothes, build, shadow or silhouette. All that is ever seen are his two hands, to the wrist, in the skin of the
player's setting. The owner's words are in [DESIGN.md](DESIGN.md), part 52. What is built of it, and where, is in part 16.

### 11.1 The picture

One place at a time, close by, seen from above by the one whose hands these are: what lies before him fills the picture from edge to edge, its near edge at the
bottom, a strip of the front of the wall at the top with what hangs and stands there. Five places, five scenes. Nothing is walked through.

| | |
| --- | --- |
| Pixels | Whole multiples only, one size of pixel in the whole view, the words and the hands included. Never under 2 px of the screen. |
| Square | 16 px, the 3.8 cm of the 3D's square: 4.2 px to the centimetre. Everything is drawn to that measure, never stretched. |
| Two forms | **wide**, 24 × 9 squares, when the view is at least 768 px of the screen wide and at least 0.9 times as wide as high; **upright**, 12 × 14, otherwise. The same for all five places. |
| Scale | The largest whole number at which the least size of the form fits, and never under 2: wide 384 × 266, upright 192 × 400 (the panel is in it). |
| From the top, px | the wall (what is left over: at least 52 in the wide form, 46 in the upright one, so the scene itself is never lower than 226 or 300), the **back band** 20 (what stands along the wall; no squares), the squares, the **near edge** 10 |
| More room than that | To the sides more of the same ground, the squares in the middle; upward more wall, up to 96 px, then more ground before the near edge. |
| Less room than that | The scene keeps its least size, and the picture slides with the working hand, eased, one whole pixel at a time, never by itself otherwise. |

| Page | Scale | Page in px | Scene | Wall | Where the squares begin | The panel |
| --- | --- | --- | --- | --- | --- | --- |
| 1280 × 800 | 3 | 426 × 266 | wide, 426 × 226 | 52 | 21, 72 | 40 high under the picture |
| 390 × 844 | 2 | 195 × 422 | upright, 195 × 322 | 68 | 1, 88 | 100 high under the picture |
| 844 × 390 | 2 | 422 × 195 | wide, 384 × 226 in a window of 384 × 195: slides by 31 | 52 | 0, 72 | 38 wide at the right, the words in a box over the picture |
| 640 × 800 (a pane) | 2 | 320 × 400 | upright, 320 × 300 | 46 | 64, 66 | 100 high under the picture |

On a page lower than 266 px in the wide form (a phone on its side) the panel stands at the right instead of under the picture. The panel never lies on the picture, so words and buttons never cover what the hands do. The one exception is the box of words on a phone on its side: 27 px high at the top, at the bottom
while the working hand aims into the upper third, gone with the first press after it was read.

| The panel | 1280 × 800 | 390 × 844 | 844 × 390 |
| --- | --- | --- | --- |
| words | 3 lines of 208 px, in the middle | 4 lines of 181 px, on top | 2 lines of 362 px |
| left, right, both | 3 of 25 × 33 at the left | 3 of 28 × 23 | 3 of 36 × 26, one above the other |
| the action | 117 × 16 at the right, on top | 100 × 23 beside them | 36 × 27, in one word or two |
| the place, Menu, Views | 3 of 39 × 16 under it | 3 of 63 × 23 under all | 3 of 36 × 27 |

On a page lower than 300 px in the upright form (two panes on a phone) the panel is 52 high: two lines of words, and one row of left/right/both as one button, the action, the place, Menu (Views is in it).
With `page.touch` no button is under 44 px of the screen in either direction. All are real buttons laid over their pictures.

**The look** is the style of T1: the four ramps of four (wood, cloth, skin, night blue), a second set after dusk, all through `seen()`, dark outlines, ordered dither, the paper on the wall, the
lamp's round of light, the letters. What is new is the size and the shading: a thing is a field of heights lit from the upper left, in the four tones of its ramp, with a dark line where it stops and
where one part of it stands before another (`solid.js`). Gotchii's body is 60 × 50 px on his 4 × 4 squares, his hair about 16 above that. Stills by the painter itself, without a browser: `bun scripts/top-stills.mjs [name] [directory]` → `shots/hands-*.png`; `hands-sheet.png` has him, every thing and every pose on one sheet.

### 11.2 The five scenes

In the order of SCENES.md and `src/scene/defs/`. The wall strip shows only what is there; everything in it is within the hand's reach and answers.

| Place | The ground | The wall strip, left to right | Along the wall, on the back band | Release |
| --- | --- | --- | --- | --- |
| Desk | boards, a cutting mat of 92 × 74 px under Gotchii | a poster (a planet with a ring, as the text says and the 3D shows), the bulb on its cord, the calendar, two notes, the story's leaf | the lamp, six books, a mug of pencils, the radio, the cactus | H1; the calendar's page H2 |
| Bed | the patchwork duvet with the hollow he sits in, the turned-down sheet as the near edge; seen from the pillow | the curtain, the bulb, the story's leaf | the foot board, which is the back band here; the nightstand with its lamp and a glass of water | H2; its things H3 |
| Window | the deep sill, painted wood, chipped | the lower sashes, with the sky of the period and roofs (in rain and storm: grey, with drops on the glass, and no sun on the sill); curtains left and right; the story's leaf on the frame | the geranium at the left; the handle of the sash | H2 |
| Mirror | the lid of the trunk, with its straps and corners | the lower part of the mirror in the wardrobe's open door, with stickers and photos **of Gotchii** along its edges; the story's leaf on the door | nothing: the foot of the frame stands on it. The wardrobe's closed door left and right; no clothes are seen | H2 |
| Floor | the rug, its fringe as the near edge | the bottom of the door with its gap of light, the story's leaf on the door | a floor cushion at the left, the small TV at the right, dark or with the game that waits in it (a press switches it) | H2 |

- **The mirror** shows Gotchii, two thirds as high and the other way round (his back), what lies on the trunk and the tips of the hands when they come within 32 px of it: 20 px of a hand from its foremost pixel, never where it ends. The upper part of its
  glass is fogged from edge to edge: one level bank, whole over the upper 22 % of the strip, its lower edge a dither that ends at half its height. Never a shape in it, and nothing through it. The strip is 46 px high at least, less than he is even in it: his hair is lost in the fog.
  No other thing that shines (the TV, the panes at night, the glass of water) shows anything of who is before it.
- **The poster, the photos, the notes, the calendar's picture** never show a person, nor a shape that can be taken for one.
- **The story's leaf** is pinned up while a story is on: a box for each of its beats, ticked when it is done. Pressed, it tells the story and what is to be done. `shown()` reads the beats from it.
- **Light.** By day the ground is lit evenly, with the window's patch of sun on it, which comes from another side at each place: from the left at the desk, the bed and the rug, from the right before the mirror, from behind through two sashes on the sill. After dusk the street lies cold on the sill's far edge. After dusk the second set of colours, and the first inside a round of light with a dithered edge: the desk lamp's round is 328 × 232 px
  about Gotchii (upright 248 × 244), the nightstand's covers the bed but for its lower left, the bulb's the whole place, dimmer at the corners. The hands are lit and dark with what they are over, pixel by pixel. The panel is always lit.

### 11.3 Squares and slots

The rules are those of the 3D (PLACEMENT.md part 1; ARCHITECTURE.md 8.1 and 8.2), with this view's own places. The pure part is one module that both use:

```js
// src/core/squares.js: no three.js, no DOM, no game. grid: { cell, x, z, cols, rows }, in the unit of whoever asks (cm there, px here)
sizeOf(footprint, cell, quarter)      → [across, down]           // a long thing in quarter turns
lean(footprint, cell, turn)           → the little it may stand askew within its squares
rectOf(grid, footprint, { x, z }, turn) → [c, r, across, down]   // the squares of what stands there
takenBy(grid, entries)                → the squares, each null or an id
isFree(grid, taken, [c, r, across, down])
nearest({ grid, taken, footprint, aim, … }) → { c, r, x, z, w, d, quarter, turned, far } | null
//   outward from the aim { x, z }, a turned one dearer than an unturned one (TURN_COST); the 3D hands in its own rules of what can be seen and reached
```

`placement.js` keeps its interface, `standing`, `hides` and `reachable`, which it hands in. The 3D does what it did: `check-placement`, `check-slots`, `check-spare`, `check-reach`.

| Thing | Squares | In the hand it is held by | Slots it fits, first wins |
| --- | --- | --- | --- |
| Gotchii | 4 × 4 | stays in his place | is a host: `gotchii.top`, `gotchii.side`; on the pillow he has its squares (`pillow.seat`) |
| Basin | 5 × 5 | its near right rim | is a host: `basin.water`, `basin.rim`, `basin.edge` |
| Bowl | 4 × 4 | its near right rim | is a host: `bowl.mush` |
| Jar | 2 × 2 | round its middle | none. A press takes a candy out of it, for him; the action button takes the jar, and so does the menu |
| Sponge | 3 × 2 | its near right corner | `basin.water`, `basin.rim` |
| Towel | 3 × 3 | its near edge | `basin.edge`, `gotchii.top` |
| Brush | 5 × 2 | the end of its handle | `gotchii.side`, beside him, turned a quarter |
| Spoon | 5 × 2 | the end of its handle | `bowl.mush` |
| Blanket | 3 × 2, folded | its near right corner | none of the view's own: round him it is where the game says it is (`Blanket is on Gotchii.`), in `gotchii.cover`, which closes `gotchii.top`. Its two ends are targets of their own until they are tucked in |
| Pillow | 4 × 4 | its near right corner | none. A press on it puts him on it, `pillow.seat`, or takes him off: the game says which; the action button and the menu take the pillow |
| Bottle | 3 × 2 | its neck | none of the view's own: beside him (`gotchii.side`) while the game says `Bottle is at Gotchii.` |
| Rabbit | 2 × 2 | round its middle | the same, `Rabbit is at Gotchii.`, sitting up |
| Music box | 3 × 2 | its near corner, the crank toward the other hand, which winds | none; its crank is a target of its own |
| Flashlight | 2 × 2 | round its body, the glass away from the hand | none |

The footprints are the 3D's `footprint.half` in squares of 3.8 cm; `check-view-top` holds the table against `src/objects/defs.js` and `bed.js`, slots by name included, so the two cannot drift apart. A thing the table does not know is a parcel of 2 × 2.

Where things lie when nothing else is known, by their marks (column, row of the upper left square, from 0). None overlap, and each thing that can be carried to the other place finds room there:

| | wide, 24 × 9 | upright, 12 × 14 |
| --- | --- | --- |
| Desk | Gotchii 10,3 · Basin 2,0 · Bowl 18,0 · Sponge 2,6 · Towel 6,6 · Brush 17,7 · Spoon 17,5 · Jar 11,0 | Gotchii 4,5 · Basin 0,0 · Bowl 8,0 · Sponge 0,5 · Towel 0,8 · Brush 6,12 · Spoon 7,10 · Jar 5,0 |
| Bed | Gotchii 10,3 · Pillow 16,0 · Rabbit 7,2 · Music box 2,3 · Flashlight 21,6 · Bottle 4,6 · Blanket 16,6 | Gotchii 4,5 · Pillow 1,0 · Rabbit 10,3 · Music box 8,0 · Flashlight 0,8 · Bottle 0,5 · Blanket 7,10 |
| Window | Gotchii 10,3 · Mister 18,2 · Fan 5,0 · Magnifier 3,4 · Snow globe 16,6 | Gotchii 4,5 · Mister 9,4 · Fan 1,2 · Magnifier 0,6 · Snow globe 8,10 |
| Mirror | Gotchii 10,3 · Hat 17,2 · Sock 16,6 · Camera 4,1 · Comb 5,4 · Scissors 6,7 | Gotchii 4,5 · Hat 9,3 · Sock 8,10 · Camera 0,2 · Comb 0,6 · Scissors 1,10 |
| Floor | Gotchii 10,3 · Ball 17,6 · Markers 5,7 · Paper 4,3 · Controllers 18,2 and 6,0 | Gotchii 4,5 · Ball 8,10 · Markers 1,11 · Paper 0,6 · Controllers 9,3 and 0,2 |
| the spare marks, as aims, in all five | One 8,1 · Two 15,1 · Three 17,6 | One 6,2 · Two 10,7 · Three 3,12 |

- **Never one on another.** What is let go slides (0.18 s) to the nearest free squares, or into its slot. A press on taken squares means the nearest free ones.
- **Slots win over squares** when the aim is within 20 px of one that is open and fits. A **use comes before a slot**: over the water a dry sponge is dipped; a soaked one is laid in the water; `Q` lays it there at any time.
- **The hint**: a dithered line of one pixel, the outline of the held thing, only where a slot will take it or a use will happen. On plain squares nothing is shown.
- **No room**: nothing is asked of the game; the hand shakes, keeps the thing and the panel says so (a string of the view).
- **`?grid=1`** draws the squares: free, taken (with the thing's letter), the slots, where the held thing would go. In the debug drawing only.

**Where things lie** is `state.lies` (6.5): `lieOf` makes what is said of a spot, and back again the squares are the same ones. This view shows the slots that it has; what is in another one lies beside it. Kept here is only the hand of the mode:

```js
localStorage['ttg:top'] = { format: 2, mode: 'left' | 'right' | 'both' }
```

- What was put down last is laid first; what does not fit where the game has it goes to the nearest free squares, and the game is not told. What nobody has moved goes to its mark, or beside it, and stays there while the view is open.
- An upright page and a wide one, and the 3D, show what was moved at the same point of the table; what was not lies where each of them has it at home.
- **What another view, the terminal or a story puts down** goes to the nearest free squares to its mark (`belongs at`, or the spare mark given out by the core), and slides in from the near edge. What it takes goes up into that hand.
- **Which hand works** is kept there too, and stays when the desk is cleared; `mode=` in the address says it, as in the 3D. `grid` and `mode` count for a pane as well: it reads them from the page around it.
- Should another view bring more than the squares can take, it stands on the back band at its mark's column, and is taken from there.

### 11.4 The hands

Drawn by the view in its own pixels (`hands.js`), as one round shape in the four tones of `page.get('skin')`, with nails, knuckles and an outline. **They are the cursor**: no arrow, no frame, no mark.

| | |
| --- | --- |
| Size | 40 px across the knuckles with the fingers apart, 66 from the wrist to the longest tip. The left is the mirror image of the right. |
| The wrist | the hand ends in nothing there: a dither along its own axis, from 5 px before the wrist to 13 behind it, its shadow with it. No arm and no sleeve is ever drawn. |
| A pose | 11 numbers: where the hand points, spread and bend of four fingers, two for the thumb. One goes over into another in 0.12 s (`mixPose`). |
| Moving | The hand follows the aim in 0.08 s, comes down on what it takes in 0.12 s and up in 0.12 s; its shadow falls away as it goes up. |
| Resting | The hand that is not at work lies low over the near edge at its own side, its aim 26 px from the edge of the picture, and draws back when the other comes within 72 px. What it holds is seen before it. |

| Pose | When |
| --- | --- |
| `open` | over nothing |
| `reach` | about to take: over what can be taken |
| `grip` | the sponge, the towel, the blanket, the bottle, the rabbit, the flashlight |
| `pinch` | the spoon, the brush, a corner, a note |
| `press` | flat on Gotchii; the refusal, with a shake of 3 px, three times in 0.3 s |
| `stroke` | the back and forth on Gotchii |
| `point` | a poke, a switch, the calendar, the leaf, any thing on the wall |
| `turnKnob` | the lamp's switch, the radio, the music box |
| `wring` | squeezing the sponge: a picture only, with its drops |
| `dip` | in the water and the mush |
| `tuck` | the hems of the blanket |
| `cup` | both hands round Gotchii |
| `rest` | lying there |

**A hand never hides what it points at**, by these four:

1. The aim is the tips of the fingers (`handAt`), not the middle. The palm lies below and outside the aim.
2. Over a thing the tips stop at its near third; over Gotchii at his side or his chin, never on `drawHim(…).face`, a box of 40 × 30 px that no hand and no tool comes into but the spoon.
3. What is held lies **under** the hand with its working end out before the fingers, 24 px and more of it.
4. At his side the tool is worked from the side of the hand that holds it, and he looks at it.

### 11.5 Doing

| Situation | A press (mouse, tap, `Enter`) | Asks |
| --- | --- | --- |
| hand empty, on a thing | takes it | `Toma takes the <Prop>.` with `{ hand }` |
| hand empty, on Gotchii: let go within 0.35 s, not moved | a poke | `Toma pokes Gotchii.` |
| … held still for 0.35 s, with a pointer or a finger | a press, flat (by keys it is in the menu and among the unseen buttons, since `Enter` held strokes) | `Toma presses Gotchii.` |
| … moving | stroking | `Toma strokes Gotchii.` at its beginning and at each full second |
| hand empty, on the lamp, the radio, the nightstand lamp | the switch | `Toma pokes the Lamp.` |
| hand empty, on the basin, the bowl, the bulb | a finger in the water, in the mush; up at the bulb | `Toma looks at the Basin.` |
| the sponge over the water, the spoon over the mush, while it is of use | the dip | `Toma dips the Sponge in the Basin.` |
| the sponge, the towel, the brush on Gotchii, moving | rubbing | `Toma washes Gotchii.` (`dries`, `brushes`), as in 5.3: a meter of contact, one sentence for each full second |
| the full spoon at his mouth | feeding | `Toma feeds Gotchii.` once each time it comes |
| full hand, anywhere else | puts it down | `Toma puts the <Prop> on the <Place>.` |
| on the wall: poster, notes, books, pencils, cactus, curtain, stickers, photos, wardrobe, handle, foot board, cushion | a finger on it | nothing: a line of the view's own, no fact in it |
| on the calendar | opens its page | nothing (11.6) |
| on the story's leaf | tells it | nothing |

What cannot be done is asked once, for the refusal, and the hand shakes. **The action button** (`F`, `Space`) says in words what it will do: what the 3D's does with what is held (the sponge is squeezed: a picture), putting down
when there is no such thing, with both hands round Gotchii `Toma flips Gotchii.`, with nothing held `Toma looks at <what the hand is over>.` or `Toma looks around.` A soaked sponge is squeezed once; then the button puts it down.

| | Mouse | Finger | Keys |
| --- | --- | --- | --- |
| The hand goes | with the pointer | to the tap; with a drag, its aim 25 px (50 px of the screen) above the finger, less and less over the last 25 px of the picture, so that what lies at its edge can be reached | arrows: to the next thing that way; with `Shift`: one square. A key held repeats 8 times a second |
| Take, use, put down | left button | tap. A drag carries and never puts down | `Enter` |
| Stroke, rub | button down and move | drag that begins on him, or with the tool over him | `Enter` held |
| Left, right, both | right button goes on to the next; the buttons | the buttons | `1`, `2`, `3` |
| Action | the button | the button | `F`, `Space` |
| Put down, whatever could be done | | the action button, once there is nothing to do | `Q` |
| From place to place | the place button | the place button | `G`, `Shift`+`G`; `B` opens the list |
| What he can say | Menu, or the story's leaf | the same | `T` |
| Menu | the button | the button | `M`; `Esc` closes any list |
| The page | Views | Views | `O`, `L`, `V` |

- **Both**: the two hands follow the aim side by side, 48 px apart; the nearer empty one takes. On Gotchii both go round him (`cup`): a picture, since the text cannot lift him (10.3).
- **Two things** are held as in the 3D: one in each hand. The working hand is the one of the mode.
- **Beside the 3D's keys**: its arrows are the looks to the sides, which this view has not; `Tab` goes through the real buttons, as in any page, and does not change the hand.
- **What the hand is over** is named in the panel while nothing is told there: the name, and what a press does.
- **Keys alone, and a screen reader.** Beside the canvas: a `role="log"` with every telling, and a group of real buttons, unseen, in the order of reading (far to near, left to right): one for each thing with what a press does as its name
  (`actionsOn`), then what stands along the wall, the places, what he can say, the menu. The focus on one moves the hand there; pressed, it does it, rubbing for one second included. Everything in this table can be done with them.
- **Things are large enough for a finger**: the least footprint is 2 × 2 squares, 64 px of the screen; what stands on the wall answers in a box of 22 × 22 px at least.
- **Lists** (what he can say, the places, the menu) are rows of the panel, 15 px each with a mouse and 22 with a finger, growing upward over the picture to two fifths of the page at most, then scrolled. Chosen with arrows and `Enter`, or by a press.
- **Nothing in the panel goes by itself.** A telling comes letter by letter with `speak()`; longer than the panel, it has a mark at its end, and a press on it or `Enter` goes on. The next deed takes its place.

### 11.6 From place to place, and the calendar

- The place button has the name of the place and opens the list of the five, as in the 3D's bar; `G` goes to the next. It says `Toma goes to the <Place>.` when `state.actions` has it; refused, the panel says why.
- **The cut**: the picture goes dark in four steps of the palette in 0.3 s and comes back at the other place in 0.3 s; the hands with what they hold are there at once. It follows `state.here`, whoever asked. A second one replaces the first. None of it with `page.fast`.
- **A story that asks** (`state.asked`): the place button gets a mark, the place asked for is first in the list and marked, and the panel asks with two buttons, "Go to: Bed" and "Stay".
- **The calendar** (H2, `sheet.js`): pressed, it comes off the wall into the hand, over the picture, never over the panel. A day is 26 × 22 px (44 px of the screen each way; 20 px high at least with a mouse, where the picture is low), so the sheet is 190 × 144 px and more; with room,
  the picture that is printed on it is beside the days (252 × 178) or over them (190 × 224). On a phone on its side it is at the left, and the box of words goes beside it. It is always lit.
  On it: the month with its year between the two arrows, the weekdays, the days of `monthIn` with those of both neighbours paler, what is over crossed out, today in yellow, the circled days with their word. A free hand holds it, the other one points; a finger's goes away after 0.7 s, so that the month can be read.
  A day pressed says `turnTo(id)` (10.2), as the 3D's close-up does: the date is that day at the same hour, the sheet stays and shows its month. Under a story it can be read, and a day that is pressed is refused by the game, which the panel says. How: part 16, walls.
  With keys: arrows by a day and by a week, over the end of a month too, `PageUp` and `PageDown` by a month, `Enter` chooses; `Esc`, the action button or a press beside it hangs it back; so does going elsewhere.
  Each day is a real button (`data-day`, its name the date with its word, `aria-current` on today), one of them in the round of `Tab`, in a group with the name of the month; so are the arrows, with the names of their months. Opened from an unseen button, the focus goes to today and along with the arrow keys, `Enter` or `Space` chooses, and it comes back when the sheet is hung up. The panel says which day the hand is on. The page is this view's own state: no turn of the game closes it.

### 11.7 What moves

| | |
| --- | --- |
| Layers, from below | ground · wall and what is on it · the back band · mat or hollow · shadows · things by their near edge, Gotchii among them, what lies on him after him · the hint · what is held · the hands · drops, suds, notes, signs · the light, a mask over all of it · panel, lists, the calendar's page |
| Gotchii | Two looks a second (breath, hair), a blink every 3 to 7 s; he looks at the hand that comes near. Hunger: mouth and drool; Dirt: patches; Tangle: locks out of line, then knots; Fatigue: lids; wet, suds, inside out, asleep, tucked in. |
| Under the tool | Suds, drops, loops of hair, crumbs where it touches him; what is so of him eases with the meter (5.3). |
| Cost | A thing is drawn once for each of its states and kept as palette numbers; a frame lays them down, draws at most two hands, and turns numbers to colours once. No frame when nothing changed. |
| `page.fast` | Every ease and fade takes no time, and **one drag of at least 48 px over him, or one `Enter`, is one full second of rubbing**. |

### 11.8 Files

| File | Holds | |
| --- | --- | --- |
| `palette.js`, `screen.js`, `font.js`, `sounds.js`, `style.js`, `strings.js` | the colours (the dark of the skin warmer), the picture, the letters, the sounds, the page's style, the texts | built |
| `light.js` | the rounds of light and the patch of sun of one place | built |
| `panel.js` | words, lists, the buttons' pictures | built |
| `sprites.js` | the small signs (`SIGNS`: a hand, a question, z, a drop, a bubble, a note, a mark) | built |
| `solid.js`, `hands.js`, `him.js`, `things.js`, `wall.js`, `desk.js`, `bed.js`, `tattoos.js` | the painter: shading, the hands, Gotchii and his tattoos (TATTOOS.md part 9), the things, what is on the walls, two scenes | built |
| `window.js`, `mirror.js`, `floor.js` | the other scenes: ground and wall; what the glass of the mirror shows now (`reflect`) | built |
| `sheet.js` | the calendar in the hand: where each day is on this page, and the drawing of a month. Pure | built |
| `grid.js` | the two forms, the table of 11.3, the marks → squares, the slots, `state.lies` → squares and back, the record `ttg:top` | built |
| `scene.js` | a state and the spots → one picture and the facts read back from it (`shown()`) | built |
| `reach.js` | the aim: what is under it, what a press and the action do, the next thing for an arrow, the meter of rubbing. Pure, tested under Bun | built |
| `index.js` | `mount`: inputs, frames, `plan`, `settled`, `shown` | built |
| `scripts/top-stills.mjs`, `scripts/lib/png.mjs` | the stills, without a browser | built |
| `src/core/squares.js`, `src/world/placement.js` | one set of rules (11.3) | built |

`shown()` reads from what `scene.js` laid down: the place whose ground is drawn, the thing under each hand, each thing on its squares, in a slot or on the band, the lit shade, the radio's dial, his looks, the leaf's boxes.
`plan(sentence)` answers in what was used last: pointer moves and clicks, keys, or taps and drags (always these with `page.touch`). What is not within reach goes by the place button or the menu.

## 12. View 4: the device (`src/views/lcd/`)

| | |
| --- | --- |
| The screen | 96 × 64 dots, one colour: dark dots on a grey-green ground. Every dot that is off still shows at 8 %, and a dot that goes off fades over 120 ms (not when `page.fast`). The first toys of the kind had about 32 × 16: this is twelve times the area. |
| Icons | A row of eight fixed shapes over the dots and one under, lit or ghosted. Light, radio, turn: it is so. Feed, wash, dry, brush, talk: it can be done now. A bar under one: it is what Do does. Under the dots: the seven periods, a story, its act that can end, each hand full. |
| On the dots | Gotchii, about 40 × 36, in two frames at 2 a second, with what the facts say of him (as in part 11), a mark for each of his four numbers; the line of the place he is at (a desk's edge, a bed's head, a window's cross); every thing of the place at its mark, and Toma's own hands as he sees them, the right one at the right: their fingers away from him who looks, never hanging in from the top like somebody else's; each is a hand alone whose outline breaks off at the wrist; what they hold stands out of the fist; the picture moves over to the next one when they go from place to place; an arrow at the one the dial is on, and its name under it, which scrolls when it is too long; a page of four bars for his numbers. |
| The shell | A squat slab of cream plastic with rounded corners, wider than high, a thermometer's cousin: two screws, a lanyard loop, a speaker grille, a strip of surgical tape with "TOMA" in pen. Drawn in CSS, with every control a real element. Under each its word, with the picture that the glass has for it (the grips have a hand in their rubber). Amber paint shows where a control has moved away from: it is so. Not an egg, not a key ring. |
| What a control does | Its word is printed on the shell. Under the mouse, or when Tab is on it, a strip out of a label maker says under the device (without room there, on the lowest part of the glass) what it is, its key, and what it does now; not under a finger. |
| Dialogue | **Outside the screen**: bubbles of real text that come out of the speaker grille and pile up beside the device, each with its sound. The lines Toma can say are bubbles that are buttons. The story and its beats are a note stuck beside the device, each beat a checkbox. The last turn stays whole, and four in all; none goes by a timer. What Do does now stands under them. What is said is `aria-live`. |
| Sounds (`synth.js`) | Toma: `speak()`, square, middle. The narrator and a telling: two soft triangle notes. A refusal: two low buzzes. A beat done: three notes up. Resolved: four. Each control: a click of its own. Gotchii: a short noise chirp. |
| 390 × 844 | The device at the bottom, 3 px a dot (288 × 192), higher than wide (366 × 528): the controls do not fit beside the screen, so they stand over and under it. The bubbles in the 270 px over it; the note folded to its title and its boxes, a press opens it. |
| 844 × 390 | The device at the left, 3 px a dot, the glass in its middle and the controls in a column at both sides of it, those used most under the right thumb; the bubbles at its right under the note, which is one line until it is pressed. Where the bars of a browser leave less height the dots get smaller, in whole dots of the screen. |
| 1280 × 800 | The device left of the middle, 4 px a dot (384 × 256); the bubbles in a column at its right, the note at its left. |
| Any other size | `fit.js`: the larger of the two shapes that leaves room for the bubbles beside or over it, a whole number of the screen's pixels to a dot. |

Every control shows the fact and never keeps it: a switch moves by itself, with its click, when a story puts the lamp out. One that is pushed and may not go there (both hands full, time that stands still)
springs back, and the bubble says why. What slides or turns can be pushed by the mouse or a finger, and pressed as well.

| Control | What it is | Does | Key |
| --- | --- | --- | --- |
| Dial | a ridged wheel at the right edge, `role="listbox"` | chooses the target: Toma, Gotchii, then each thing of `thingsAt(state, here)` and of the hands | `↑` `↓` |
| Dial, pressed | its middle; its ends turn it by one | `Toma looks at <target>.`; on Toma: `Toma looks around.` | `Space` |
| Select | left rubber button | the next of `actionsOn(state, target)`, what is held first, a look last; on Toma: every action that is of no other target (look around, wait, end the act, give up, stay, the places). Its icon gets the bar, its name is a bubble. | `←` |
| Do | middle rubber button, larger | does the selected one, or the first when none was selected | `Enter` |
| Back | right rubber button | closes what is open (a choice, the line of Talk, the bars); else puts down what was taken last | `Backspace` |
| Left pad, right pad | two grips on the sides, one per hand | empty: `Toma takes <target>.` with that hand. Full: `Toma puts <it> on the <here>.`, and it stays pressed in as long as it holds. With the dial on Toma, or on what the other hand holds, the device says why nothing is taken | `A`, `D` |
| Talk | a button beside the grille | goes through `state.lines`: the bubble of the one shown is lit; Do says it. The dial, Select and Back leave it. A small lamp beside its word: there is something to say | `T` |
| Lamp | a slide switch on the top, `role="switch"` | `Toma pokes the Lamp.` when moved; at the bed it is wired to the nightstand lamp, stands where that one is, and its word says so. The shape of a bulb on the glass is always the desk's lamp | `K` |
| Radio | a drum in a slot, the stations printed around it, a bulb inside while it is on; `role="switch"` | pressed: `Toma pokes the Radio.`; one notch on, or the wheel of a mouse: `Toma tunes the Radio.`; back, or farther before it is let go: straight to that one, `Toma tunes the Radio "funk".` | `R`, `Shift+R` |
| Place | a slider with five notches at the left, each with its picture, `role="slider"` | `Toma goes to the <Place>.`, by a press on a notch or by pushing the thumb there; meanwhile the dots have the name of the notch it is over. Refused, it springs back. The notch that a story asks for is lit | `1` to `5` |
| Crank | a small folding crank, lower right; folded in while time stands still | one press, or once round by hand, is one whole turn (a ratchet: not back, and less than a round is none): `Toma waits.`, or in the epilogue `Toma ends the Act.` | `W` |
| Latch | a lever on the back, seen at the upper edge, `role="switch"`: to the right while he is inside out | `Toma flips Gotchii.` | `F` |
| Bars | a small square button | the page of his four numbers: while it is held (from 0.35 s on), or from one press to the next of anything, or to the next deed; it stays down as long | `B` |
| Grille | the speaker, `role="switch"`; a plate closes its holes | sound on or off (`page.set('mute')`) | `M` |
| Pinhole | a recessed dot | the page menu | `O` |

On its sheet the calendar has the day of the month, and Select has it turned to the next circled day, after the look at it. **Choosing any day is not for 96 × 64 dots**: 31 days of two figures do not fit beside
each other to be read, and a dial that goes through them day by day is longer than the crank. The page is in the other views, and the date they choose shows here.

Every action is reachable: the dial and Select go through all of `state.actions`, Talk through all of `state.lines`. The other controls are shortcuts, and `plan()` takes them where they are shorter.

## 13. Proof

### 13.1 One playthrough

`scripts/lib/playthrough.mjs`: `VISITOR` and `BEDTIME`, each `{ story, steps: [sentence, …] }` from the first line to `Toma ends the Act.`, and
`reference(playthrough, { lang, today }) → [State, …]`: the core alone, under Bun; the first state is before the first step. `VISITOR` takes, dips, washes, dries, feeds, brushes, says two lines and ends the act.

### 13.2 Through each view's own inputs

```js
Step = { press: 'KeyZ' } | { down: 'ArrowLeft' } | { up: 'ArrowLeft' } | { click: '<selector>' } | { tap: [x, y] }
     | { drag: [[x, y], …] } | { pointer: 'move' | 'down' | 'up', x, y }   // with `touch` a real finger that goes down, moves and leaves
     | { advance: seconds } | { wait: 'settled' }
     | { plan: '<sentence>' }   // the view is asked again from here: the 3D has looked to the side
```

`scripts/lib/drive.mjs`: `drive(h, id, playthrough, { from, to, others, touch })` (`h` from `launch({ view: 'top' })`, which waits for `__ttg.ready`; `from`, `to`: a part of the
steps; `others`: views of the page that must show the same; `touch`: with fingers) and `agrees(h, id)` (`shown()` against `visible(state)`), and `act(h, id, sentence, { touch })`, one sentence whatever the game is at. For each sentence it asks `window.__ttg.views[i].plan(sentence)`, sends each step as a real key,
click or finger through Playwright (`advance` is the 3D's `game.time.advance`), awaits `settled()`, and compares `link.state.facts`, `act` and `time`
with the reference. A view that cannot plan a sentence fails. All run with `fast=1`.

| Check | What | Browser |
| --- | --- | --- |
| `check-core.mjs` | the core: `VISITOR` and `BEDTIME` by `do` in both languages, every choice of lines, save and load, time, hands, reports, the import graph | no |
| `check-view-told.mjs`, `check-view-top.mjs`, `check-view-lcd.mjs` | `drive` of `VISITOR` (and `BEDTIME`) at 1280 × 800 and, with fingers, at 390 × 844; `shown()`; unmount and mount; the page menu reachable; the strings' key sets | yes |
| `check-view-3d.mjs` | the care of 5.3 with a real mouse at 1280 × 800 and a real finger at 390 × 844: his numbers in every frame, the sentences, the refusals in both languages, the sum, each deed by `plan()` with `agrees()` after it, a reload; `VISITOR`, `PLACES` and `BEDTIME` driven at both sizes (`bed` as its argument: the bed alone); a refused take, what another view takes and puts, both hands, a reload with the hand full | yes |
| `check-views-save.mjs` | a part of `VISITOR` in each view that is built, in turn, the page loaded anew between them while a hand is full; as many rounds as views, so that each has each part: the facts hold across | yes |
| `check-views-split.mjs` | `view=3d,told`; the page menu from the 3D's bar, and the keys given back to the hands; then every pair: driven through one, both `shown()` agree with the state after every step; those with the 3D also driven through it, at 1280 × 800; one story with its steps in the 3D and the told view in turn; upright, they are stacked | yes |
| `check-views-live.mjs` | `tell.mjs visitor --serve` and a page with `link=1`: a step typed, a step in the page, in turn; the terminal's lines and the page's facts agree | yes |
| `check-story-told.mjs` | the terminal alone, one hand; it takes the world from `scripts/lib/texts.mjs` (`alone`) | no |

The three cross-view checks go through `src/views/index.js`: a view joins them by being there. One that is still a stub is left out.
The `plan()` of the 3D finds the point to press by asking what a press there would do (`controls.foresee`), with no button under the finger, and takes with the hand that the core would name. In a split on an upright phone the 3D is not driven by a check:
in half its height there was no room beside its buttons.

`check-view-top.mjs` (part `calendar`) has the page of the month at 1280 × 800, 390 × 844 and 844 × 390, by mouse, keys and finger; `check-calendar.mjs` has it in a split beside the 3D, a day chosen in either.
`check-view-top.mjs` has more, all of it with real keys, clicks and fingers: `VISITOR` once with the mouse, once by keys alone, once with fingers at 390 × 844, once with fingers at 844 × 390; `PLACES`; nothing on nothing (every free square, in both forms);
a thing put on a chosen square, found there after a reload, and at its mark after another view moved it; a surface with no room; the slots; the real buttons alone, without the canvas; its table against the 3D's footprints and slots; that no hand comes over his face; and that no picture has a pixel of the skin's ramp outside Gotchii, the hands, the signs of the hand and the buttons that show them; no file, name or text of a figure.
`touch`: taps are Playwright's; drags and a finger held down are sent to the page as touches of the browser (`Input.dispatchTouchEvent`).

### 13.3 `shown()`

The facts a view draws, read back from what it drew (its nodes, its sprites, its lit dots), not from the state: at least where Toma is, what each
hand holds, each thing of the place, `Lamp is On`, `Radio is On`, `Gotchii is Inside Out`, `is Tucked In`, the act's phase and its beats done, and
his four numbers as bands (`low` under 0.3, `high` from 0.7).

As sentences, exactly these; `visible(state)` of `read.js` gives them for a state, sorted, and `agrees()` of `drive.mjs` compares. A view may say more, never less, but for a page that the player lays over the picture (the bars of view 4): while it is up it shows what is on it, and the next press or deed takes it away:

| Sentence | When |
| --- | --- |
| `Toma is at Desk.` | always, one |
| `Right Hand holds Sponge.` `Left Hand holds Brush.` | for each hand that is full |
| `Brush is on Desk.` (the state's own sentence, `is on`, `is in` or `is at`) | for each thing at the place he is at, Gotchii, the lamp and the radio among them; not what is in a hand |
| `Lamp is On.` `Radio is On.` `Gotchii is Inside Out.` `Gotchii is Tucked In.` | when it is so; nothing when it is not |
| `Gotchii has Hunger "low".` (`middle`, `high`), and `Dirt`, `Tangle`, `Fatigue` | always, four |
| `Act has Phase "stage".` (`open`, `epilogue`) | always, one |
| `Supper is Done.` (the name of the beat) | for each beat that is done |

## 14. The release plan

Every track works in its own worktree and lands with `scripts/land.sh` as soon as one item works. Shared files are added to at the end only
(CLAUDE.md). A track runs the checks named for its release and never waits on `bun run check:all`. A release corrects, in the same commit, the parts of
ARCHITECTURE.md, STORY.md and TOLD.md that it makes false, and writes what it built under its heading in part 16.

### 14.1 First: the walking skeleton (track `core`)

| Release | Done when | Files owned | Checks |
| --- | --- | --- | --- |
| **C1** The core, the host, the told view | `?view=told` plays the desk and `visitor.story` from the text world, saved and found again; `?view=3d` (the default) is today's game, untouched, with its own state; `top` and `lcd` are stubs that say so and show the page menu; `plan`, `settled`, `shown` and `drive` exist | `src/game/**`, `src/host/**`, `src/views/index.js`, `src/views/shared/**`, `src/views/told/**`, stubs `src/views/top/index.js`, `src/views/lcd/index.js`, `src/views/three/index.js`, `index.html`, `src/main.js` (the two edits), `src/story/engine.js`, `play.js`, `teller.js` (two hands, waiting, going, staying), `world/**`, `scripts/tell.mjs`, `scripts/lib/playthrough.mjs`, `drive.mjs`, `texts.mjs`, `check-core.mjs`, `check-view-told.mjs`, `check-story-told.mjs` | `check-core`, `check-view-told`, `check-story-told`, `check-story-engine`, `smoke`, `check-hud`, `check-phone` |

### 14.2 The 3D joins, one group of facts at a time (track `core`, in this order, each a release)

| Release | The rows of 6.1 | Files owned | Checks |
| --- | --- | --- | --- |
| **C2** One game (done 2026-12-24) | the act, what is said, `asked`, the five Places as facts, the looks; lamp, bulb, radio on. The 3D takes the core's link: `view=3d,told` is one game from here on. | `src/views/three/**` (`follow.js`: turns to packages; `say.js`: events to sentences and reports), `src/story/index.js`, `bindings.js`, `window.js`, `act.js`, `access.js`, `panel.js`, `src/room/index.js`, `src/sound/radio/index.js`, `src/ui/Hud.js` (one line: the page menu), `check-story.mjs`, `check-story-act.mjs`, `check-lamp.mjs`, `check-views-split.mjs` | those, `check-core`, `check-radio`, `smoke` |
| **C3** Time (done 2026-12-24) | the Clock, `Pace`, the pulse; without a story the daylight goes as fast as before | `src/core/clock.js`, `reset.js`, `src/gotchii/index.js` (`age`, `dry`), `src/ui/Hud.js` (the time selector), `check-time.mjs`, `check-clock.mjs`, `check-daylight.mjs`, `check-plant.mjs`, `check-calendar.mjs` | those, `check-core`, `check-gotchii`, `check-story-act` |
| **C4** Care (done 2026-12-24) | his five numbers, inside out, asleep, fed and the others; the touches and the care gestures (5.3) | `src/gotchii/index.js`, `ledger.js`, `src/objects/index.js` (`use`), `src/views/three/desk.js`, `check-gotchii.mjs`, `check-view-3d.mjs` | those, `check-objects`, `check-dress`, `check-bed` |
| **C5** Props and hands (done 2026-12-24) | what the hands hold, the four props of the desk, wet and loaded; the save in two views | `src/views/three/props.js`, `src/input/GrabSystem.js`, `src/objects/index.js`, `check-objects.mjs`, `check-store.mjs`, `check-controls.mjs`, `check-views-save.mjs` | those, `check-carry`, `check-slots`, `check-integration` |

### 14.3 The other tracks, in parallel

| Track | Release | Done when | Files owned | Needs | Checks |
| --- | --- | --- | --- | --- | --- |
| `top` | T1 (done 2026-12-24) | the first view from above; H1 took its place | `src/views/top/**`, `scripts/check-view-top.mjs` | C1 | `check-view-top` |
| | H1 (done 2026-12-24) | the desk as in part 11: both hands, the squares, the slots, the panel, the wall within reach (the calendar tells its date); `VISITOR` driven by mouse, keys and fingers. The four other places are there with their ground, their squares and Gotchii, and a plain wall, so that `PLACES` is driven too. The room to walk in is gone | the same; `src/core/squares.js`, `scripts/top-stills.mjs`, `scripts/lib/png.mjs`; and, its square rules alone: `src/world/placement.js` | T1, W1 | `check-view-top`, `check-views-split`, `check-views-save`, `check-core`; for the squares: `check-placement`, `check-slots`, `check-spare`, `check-reach`, `check-integration` |
| | H2 (done 2026-12-24) | the bed, the window, the mirror and the rug drawn whole, their walls, what stands there; the cut; a story that asks; the calendar's page | `src/views/top/**`, `scripts/check-view-top.mjs`; and `scripts/check-calendar.mjs`, `scripts/top-stills.mjs` | H1 | `check-view-top`, `check-calendar` |
| | H3 (done 2026-12-24) | the bed's things and their slots, tucking him in, `BEDTIME` driven; the phone gone through with fingers in both directions; a last pass over all pictures | the same | H2, W2 | `check-view-top` |
| `lcd` | L1 | the screen, the three buttons, the dial, the bubbles and their sounds; `VISITOR` driven | `src/views/lcd/**`, `scripts/check-view-lcd.mjs` | C1 | `check-view-lcd` |
| | L2 | the whole shell: pads, lamp, crank, latch, talk, bars, grille | the same | C1 | the same |
| | L3 (done 2026-12-24) | the place slider, the radio wheel, the bed, `BEDTIME` driven; the phone in both directions | the same | W1, W2, W3 | the same |
| `live` | V1 | `tell.mjs --serve`, the remote link, the save in a file | `scripts/tell.mjs`, `scripts/lib/serve.mjs`, `src/host/links/remote.js`, `.gitignore` (`.ttg/`), `scripts/check-views-live.mjs` | C1 | `check-views-live`, `check-story-told` |
| `told` | V2 | the told view whole: beats, groups, a screen reader gone through | `src/views/told/**`, `scripts/check-view-told.mjs` | C1 | `check-view-told` |
| `places` | W1 (done 2026-12-24) | `Going`, `Following`, `asked` answered by a sentence, the 3D's cut driven by the fact | `world/room.story`, `src/views/three/places.js`, `src/scene/index.js`, `src/objects/travel.js`, `scripts/check-places.mjs`, `check-scene.mjs`, `check-carry.mjs`; and, their lines about places alone: `src/story/index.js`, `window.js`, `src/gotchii/index.js` (the `scene` listener) | C2 | those, `check-core`, `check-view-3d` |
| `radio` | W3 | the stations in text, and their music in every view; the jar; rest inside out; damp hair (all done 2026-12-24) | `world/radio.story`, `world/desk.story`, `src/views/three/radio.js`, `src/sound/radio/index.js`, `src/closeups/defs/` (the radio's), `src/objects/jar.js`, `scripts/check-radio.mjs`, `check-jar.mjs` | C2 (the jar and the rest: C4) | those, `check-core` |
| `bed` | W2 (done 2026-12-24) | `bed.story`; `bedtime.story` to its end in text and in the 3D; pillow, bottle, rabbit, music box, flashlight | `world/bed.story`, `src/views/three/bed.js`, `src/objects/bed.js`, `tuck.js`, `pillow.js`, `bottle.js`, `rabbit.js`, `musicbox.js`, `flashlight.js`, `src/gotchii/comfort.js`, `src/story/stories/bedtime.story`, `scripts/check-bed.mjs`, `check-nightlamp.mjs`, `BEDTIME` in `playthrough.mjs`; and, one row each: `src/room/index.js` (the nightstand lamp), `src/views/three/say.js` and `src/game/legacy.js` (`Tucked In`), `src/host/stories.js` (`bedtime` out of `COMING`: the menu lets it be begun), and its line in the menu check of `check-view-told.mjs` | C5; W1 to get there in views 1, 3, 4 | those, `check-core`, `check-view-3d` |
| `calendar` | K1 (done 2026-12-24) | the calendar can be looked at from the desk in every view and tells the day and what is circled; the posters and notes, the bin, the basket | `world/walls.story`, `src/story/today.js`, `src/core/month.js`, `scripts/check-calendar.mjs`; lines in others: part 16, walls | C3, W1 | `check-calendar`, `check-core`, `check-story-told`, `check-view-told`, `check-view-top`, `check-view-lcd`, `check-places` |
| | K2 (done 2026-12-24) | a day is chosen by one sentence in every view, and refused under a story; the page in words in the told view and the terminal | `play.js` (`Turning The Calendar`), `world/walls.story`, `src/story/today.js` (`monthIn`), `src/core/month.js`, `src/closeups/defs/calendar.js`; lines in others: part 16, walls | K1, C3 | `check-core`, `check-calendar`, `check-clock`, `check-story-told`, `check-view-told`, `check-view-lcd`, `check-integration` |
| `body` | B1 (done 2026-12-24) | Gotchii's body as one recipe from which every view is to be drawn, and its contract, [BODY.md](BODY.md): what comes after it: BODY.md part 9 | `src/body/**`, `src/views/real/**`, `scripts/check-body.mjs`, `check-body-gl.mjs`, `body-stills.mjs`, `real-bench.mjs`, `scripts/lib/clay.mjs` | | `check-body`, `check-body-gl` |
| | B2 (done 2026-12-24) | the fifth view, `real`, on the site: Gotchii alone in lamplight, as he would look, to be turned and looked at from close by | `src/views/real/**`, `scripts/check-view-real.mjs`, `real-stills.mjs`; lines in `src/views/index.js`, `shared/strings.js` | B1 | `check-view-real` |
| `core` | P1 (done 2026-12-25) | the short proof: the open failures of the checks looked into, each view played once on the live site | `src/views/three/bed.js`, `src/palette.js`, `src/render/displayColor.js`, `src/room/telly.js`, `scripts/check-core.mjs`, `check-hud.mjs`, `check-telly.mjs`, `check-integration.mjs` | all | the checks that had failed, each once |

```
C1 ──┬── T1 ── H1 (W1) ── H2 ── H3 (W2)
     ├── L1 ── L2 ───────────── L3 (W1, W2, W3)
     ├── V1
     ├── V2
     └── C2 ──┬── C3 ── C4 ── C5 ── W2
              ├── W1
              └── W3
```

Five tracks run from C1 on (`top`, `lcd`, `live`, `told`, `core`), seven from C2 on. Two tracks touch the same file only in `src/game/legacy.js`,
`world/index.js`, `RELEASE-NOTES.md`, part 16 (a line each, at the end or taken out), and where the table says "their lines alone": there the track merges
main first and edits nothing else in the file.

## 15. For the owner

1. **Time while no story is loaded** runs in every page as it does in today's 3D (the device's hour), and stands still under a story and in the terminal alone. The other way: it never runs by itself, in any view.
2. **The numbers of the text win** over the 3D's (a dip washes four times, not for ten seconds; a wash takes a quarter of his dirt). The feel under the hand stays; how long things last changes a little.
3. **A new game begins as the text says**: Gotchii a little hungry, dirty and tangled (today's 3D begins with him fresh), and the spoon empty beside the bowl (today it stands full in it). Reset › Gotchii still makes him fresh.
4. **A game saved before this** keeps its story and what was played, and starts as new for the rest.
5. **`Gotchii has Pace`** does nothing any more.
6. **The device's shell** is a cream slab in the manner of a home medical device; any other shape is his to ask for.
7. **One hand in the terminal alone, two wherever a page is attached.** The other way: two hands everywhere, and the terminal's player may hold two things.

## 16. As built

Each track writes here what it built and what it decided where this document leaves room.

### core

**C1, 2026-12-24: the core, the host, the told view.** Everything of parts 4, 5.1, 5.2, 5.4, 7 and 8, without `Going`: a
story that asks for another place is told that Toma cannot go there, unless the 3D is there; `asked` and `Toma stays.` work as soon as an Action goes to a place (`check-core.mjs` lays one).

Touched beside the files that part 14.1 gives it: `src/story/lang.js` (`is Mark of`), `src/story/index.js` (one line: it does not redraw for a moment), `stories/visitor.story`,
`src/core/store.js` (`peek`), `settings.js`, `updater.js` (`VERSION`), `scripts/lib/harness.mjs` (`view`), `check-story-engine.mjs`, `check-story-lang.mjs`, `check-integration.mjs`.

Decided:

- **The night of `visitor.story`** costs 0.15 of hunger, which the story says itself; the period that ends with an act costs nothing.
- **A named hand that is full refuses**, even when the other one is free: `can` does not know of it, so a view that names a hand looks at `state.hands` first.
- **Stroking, poking, pressing** and the lamp need one free hand; the turn names it.
- **A story layer cannot have the name of a layer of the world** (`Desk World`), nor one of its rules.
- **Time that a page spends hidden does nothing to him**; the clock is right again when it is seen (5.1).
- **The log of the told view starts again** with the place when a story is opened, closed or started over, and when the language changes. What Toma looks at is one
  group, the last.
- **A view is chosen by loading the page anew.** That is what frees the 3D.

**C2, 2026-12-24: one game.** The 3D plays the game of the core. `src/views/three/say.js` says what is done in it, `follow.js` shows every turn, `src/story/index.js` is the door over the link, and
`src/story/bindings.js` is gone. The core's own: the act, what is said, what is asked, the five Places, the looks, the lamp, the bulb, the radio on or off. `apart` is gone, the
page menu is the ☰ of the 3D's bar, the host saves and pulses the game with the 3D too, runs the one updater, and mounts a 3D in a pane. `?view=3d,told` is one game, and so is the 3D over a terminal.

Three kinds of fact in `say.js`: *switches* (lamp, bulb, radio: the picture shows the press at once, the sentence follows), *numbers* (his five, inside out: each side hears of the other's
change alone, compared with what they last agreed on) and *facts of the picture* (who holds what, where they are, asleep, tucked in: said when it differs from what was said before).

Touched beside the files that part 14.2 gives it: `src/game/core.js`, `legacy.js`, `read.js`, `src/story/play.js`, `src/host/**`, `src/views/index.js`, `src/views/shared/strings.js`, `src/main.js`, `src/core/reset.js`,
`settings.js`, `store.js`, `src/sound/index.js`, `src/stubs/sound.js`, `scripts/tell.mjs`, `scripts/lib/serve.mjs`, `drive.mjs`, `playthrough.mjs`, and the checks `core`, `store`, `closeups`, `view-told`, `views-live`, `integration`.

Decided:

- **`control('set')`** for what is so without a deed: the bulb has no Action yet, and the time selector is a tool.
- **A new game began as its views showed him**: at 0 with the 3D among them, until C4 brought one beginning for all (5.1).
- **`State.story`**, so that a view in a pane knows whether a story is loaded, and whether its button is to be there, without the text.
- **What was asked stays over a reload**, as it is in the State; so Toma's prompt has a second button, "Stay" (`story-stay`).
- **The end of an act is a period in the 3D too**: `Period ends` is said there as well.
- **`Gotchii has Grossness` is no fact** any more (`grossness(state)`), and his five numbers refuse what is not a number.
- **A 3D in a pane** has no test panel for the story, since the text is out of its reach.

**C3, 2026-12-24: time.** There is one clock, the core's. `src/core/clock.js` reads it, for the bar, the daylight, the plant and the calendar, and asks the core to set it; the record `clock` is read
once more, by the boot that has no record `game` yet, and never written. What time does to him (he dries, he rests) is in `room.story` in every view, by the pulse; in the 3D
what a pulse did goes to `gotchii.live`, which shows it over as many seconds and grows his hair by them, and is never reported back.

Touched beside the files that part 14.2 gives it: `src/game/core.js`, `legacy.js`, `src/story/play.js`, `src/story/world/room.story`, `src/host/index.js`, `src/main.js`, `src/views/three/follow.js`, `say.js`,
`src/room/plant.js` (one line: a reset finds the clock put back already), `src/stubs/gotchii.js`, `src/ui/hud.css`, and the checks `time` (new), `core`, `gotchii`, `objects`, `hud`, `phone`, `store`, `story`, `story-act`, `dress`, `bed`, `window`, `view-told`, `views-live`, `integration`.

Decided:

- **Each thing that time does has one owner**: the text, at the rates of `careConfig.js`.
- **A story that is taken away leaves the hour where it stood**, and time runs on from there, after a reload too.
- **The bar's debug panel has no speed of time any more** (`timeScale` is gone); its two jumps (+1 min, +5 min) let him dry, rest and grow hair alone.

Left: to W2 `Tucked In` and `BEDTIME` in text.

**C4, 2026-12-24: care.** What a hand does to him in the 3D is a sentence. The packages tell what happens (`touch`, `care`, `offer`, `vain`, `flip:ask`), `src/views/three/desk.js` makes the sentence of it at the end of
the frame, and what the turn made of him comes back through the same file. His five numbers, inside out, asleep, fed and the others are the text's alone; the one thing the 3D still writes to them is the sum.

How a number shows (`src/gotchii/ledger.js`): what the game has, with what the sum still owes it, with how far the meters are (`ahead`), less what a pulse did and is not shown yet (15 s), and less the ease of 0.3 s. When a deed
comes back, the fact goes down by what the meter gives up, so nothing moves in the picture. Measured against the game before it, the same script with a real mouse on both (4.5 s of washing from 0.9, then towel and brush): at no frame do two numbers
differ by more than 0.006; the largest step of one frame is 0.0044 of dirt (0.0042 before) and 0.0062 of wetness (0.0058); none goes back.

Touched beside the files that part 14.2 gives it: `src/gotchii/careConfig.js`, `src/objects/defs.js`, `jar.js`, `src/views/three/say.js`, `follow.js`, `index.js`, `src/game/core.js`, `legacy.js`, `src/host/index.js`, `src/main.js`, `src/core/reset.js`, `src/stubs/gotchii.js`,
`scripts/lib/drive.mjs`, `overlap.mjs` (his drool hangs over a neighbour as his hair does), and the checks `core`, `time`, `store`, `story`, `story-act`, `markers`, `closeups`, `views-live`, `integration`.

Decided:

- **One beginning for all**: hungry, dirty, tangled and a little tired in the 3D too (5.1). "Start over" of the page menu puts him back to it, with the 3D open too, which kept him as he was. Its own Reset › Scene still leaves him as he is (`control('reset', 'room')`), and Reset › Gotchii makes him clean and fed.
- **What the hand did counts, also between two deeds**: what a meter holds when the tool leaves goes into the sum, so nobody sees his dirt come back; less than 0.15 of a deed is let go (0.04 of dirt at most, eased).
- **Four washes in a sponge**, by the text, where it was 10 s: a dip takes 4 s of rubbing now. A dry sponge, an empty spoon, and a brush, a spoon on him inside out are said once for each contact, and Toma says why not, in the line of what is said.
- **The ink on him holds its own dirt**: a wash that takes the dirt lower than the ink that is still there leaves that much, by the sum. Damp hair: see `### radio`.
- **Turning in takes 0.5 of his fatigue at once**, as in the other views, and the rest comes by the pulse. Under a story no moment passes, so there he rests by falling asleep, and by the end of the act (`Sleeping On`, W3).
- **He chews and turns in the 3D when another view feeds or flips him.** Suds of a wash done elsewhere are not shown.
- **Without a deed** (`gotchii.setCare`, `flip()`: the debug panel, the checks) goes by `control('set', …)`.

**C5, 2026-12-24: props and hands.** The sponge, the towel, the brush and the spoon are one set for every view. `src/views/three/props.js` makes sentences of the events `grab`, `release` and `dip` at the end of the frame (before those of `desk.js`), and after every turn
puts each of the four where the game has it: in that hand, at that place, or on the table here at its own spot or the nearest free one. Which squares, which slot stay the picture's. While an answer is on its way that thing is left alone.

Corrected in this document: the spoon on an upright screen (5.1); when a slot counts as a dip (5.3); the reports of the basin and the bowl, which lay nowhere for the text once they had been carried (6.1, 6.2); what `plan()` of the 3D can do in half a phone (13.2).

Decided:

- **On an upright screen the spoon lies across the bowl**, empty, in a slot of its own (`bowl.rim`) that no press leads to. Beside the bowl it takes the squares of what is brought to the desk: `check-spare.mjs` counted seven pairs of things that no longer fit there together, against two.
- **What is in the hand is there after a reload.** The 3D used to lay it down when the page was left.
- **The towel in both hands is in the right one for the text**; when one hand is wanted for something else, it stays in the other. From two hands into one is a fact set, no deed.
- **What the picture moves by itself** (along in the basin, home for want of room) is said by `control('set', …)`: nobody did it.
- **A sponge under the mister** takes at least one wash's worth of water, since a sponge with less is dry for the text.
- **The water goes down under the hand**: what the wash's meter holds is out of the sponge already.
- **A close-up holds nothing up**: what another view does with a prop meanwhile shows when it closes.
- **A dip arrives**: after a short tap the hand goes on until the tool is in, 0.6 s at most.
- **`controls.entrust` is the game's, `controls.give` the player's** (the razor from the shelf): the first has no refusal.
- **The razor, the hair cream, the hair removal cream and a water tattoo** are Tools of the text (`kit.story`): in a hand or put away, on no place.
- **`check-views-save.mjs` leaves out a view that only looks** (`looks`, the realistic one): nothing is played there.
- **For the checks**: `control('set', 'Sponge is Wet, has Water 4.')` in the place of the flags; `objects.reset()` alone dries and empties both.

Touched beside the files that part 14.2 gives it: `src/input/index.js` (`entrust`, `foresee`, `isBusy`, `drop` with a spot), `src/objects/defs.js`, `mister.js`, `src/scene/defs/desk.js`, `src/views/three/say.js`, `desk.js`, `follow.js`, `index.js`, `src/game/legacy.js`, `src/main.js`, `scripts/lib/drive.mjs`, and the checks
`core`, `store`, `controls`, `view-3d`, `views-live`, `views-split`, `views-save` (new), `carry`, `slots`, `spare`, `placement`, `places`, `story`, `integration`.

Left: to W2 what is tucked in.

**P1, 2026-12-25: the short proof.** On the live site, by each view's own controls and in real time: told, the 3D, from above and the device at 1280x800, the last two with a finger at 390x844 too. From the start two
things used, to the bed and back, `VISITOR` begun from the page menu, its first four sentences, a reload: the same facts and the same act, no error. What the picture of the bed's things does by itself (on a table
without room he sits down on the pillow) is told to the game before the picture is made as the game has it, and all of it in one sentence (`src/views/three/bed.js`).

### top

**H1, 2026-12-24: the desk from above, in first person.** Part 11 but for what it gives to H2 and H3. The room to walk in is gone, with the figure in it, its tiles and its paths. `VISITOR` is driven to its end with the mouse, by keys alone, and with
fingers at 390 × 844 and 844 × 390; `PLACES` with all three. The bed, the window, the trunk and the rug have their ground, their wall, their squares and Gotchii, and everything the text allows there can be done.

Outside the track: `src/core/squares.js` (new), `src/world/placement.js` (uses it), `scripts/lib/drive.mjs` (a finger's drag and a finger held down are real touches), `scripts/check-integration.mjs` (117 named anew, 121).

Decided:

- **A telling gives way to what the hand is over** once it was read: the panel then names the thing and says what a press does.
- **A press in a list's surroundings only closes the list.**
- **Things from another view** come in where the free squares nearest to their mark are, turned a quarter if that is nearer. Another view's hand is drawn at work here too, with the tool it used.
- **The record is cleared by `fresh=1`** as the page, or the one around the pane, was opened with it (`performance`'s entry of the navigation, since the store takes it out of the address), not by the number of the turn, which begins at 0 with every page.
- **The poke goes in from below or from the side**, never over his face; a press comes from there too, so that his look is seen when he is flat.
- **What the game does not know yet** (books, pencils, cactus, curtain, glass, street, stickers, door, the nightstand's lamp until the text has it) has a line of the view's own, not kept and not told to other views.
- **On the wall of the upright desk** there is no room for the poster, the books and the cactus. The pictures are the notes there.

**H2, 2026-12-24: the other places, and the calendar in the hand.** The bed, the window, the trunk and the rug are whole: what 11.2 has stands there and answers to a press, each has its own sun and its own dark, and the mirror mirrors. The calendar comes off the wall (11.6).
A day chosen here is on the sheet in the room beside it, and the other way round.

Outside the track's own files: `scripts/lib/drive.mjs` (`act` takes `some`: only the steps before a sentence is said), `scripts/check-integration.mjs` (123), `scripts/check-calendar.mjs` (`3d,top`; a day of another month in this view too).

Decided:

- **The calendar asks nothing when it is pressed**; its line ("Today is …") is with the action button while the hand is over it, and in the menu under "Look at …". The menu has one entry for the page instead of the next circled day.
- **It stays in the hand after a day was chosen**, as the 3D's close-up does, and shows the month of the date whenever the date becomes another one, whoever turned it. What other views do is told in the panel meanwhile.
- **With both hands full** nothing points: the day has its outline alone, and the page is opened from the menu.
- **The mirror shows his back**: he sits with his face to the hand. The hoops of the trunk are left out of the glass: with him between them they were two legs under a body. Toma's side of the glass is not drawn dark or empty: the fog is there, and below it the lid, which reaches to it.
- **Not taken over from the 3D**: the avocado on the sill, the family photo's back. The game knows nothing of them (10.3).

Left for H3: the bed's things in their slots; they have their pictures and squares, and their place in the hand.

**H3, first part, 2026-12-24: he is put to bed.** `cover.js` (new) draws the blanket round him: over his crown and down his sides, the face free, each end loose or drawn in under the chin, or all of him under it when he is
a ball. `BEDTIME` is driven to its end with the mouse and by keys alone at 1280 × 800, and with fingers at 390 × 844 and 844 × 390.

Decided:

- **The blanket on him is no slot that Toma chooses.** The game knows it and each end; the view reads it from there, so it is right whoever did it and gone when the game takes it off. 11.3 said `gotchii.top`, a slot of the view's own.
- **One press for an end**, on the end itself, with whichever hand is free; or the action button, which offers the next end while a hand is on him or on an end. With both hands each takes the end on its own side.
- **The blanket is teal and white checks**, as the text says it is green ones; it was red.
- **On a phone on its side** a finger's plan does not put a hand on the words any more: they lie over the picture and swallowed the press.

**H3, second part, 2026-12-24: what keeps him company.** The bottle and the rabbit go beside him, he goes on the pillow and off it, the music box is wound, stopped and let go on by its crank, the flashlight shines. Each with one
press of a mouse, a finger or Enter where it lies, and nothing of it only in the menu. `src/objects/lullaby.js` (new, out of `musicbox.js`): the tune as notes, for the 3D and for this view.

Decided:

- **Where the game has a fact, the view has no slot of its own.** 11.3 named slots that the text does not know: under the blanket, under the pillow, on the crown (the rabbit), beside him (the pillow, the flashlight). They are not
  built: they would be seen in this view alone, and from above most of them would be hidden. What the game says is beside him lies at the side that was nearer to the hand, a square farther while the blanket's ends hang there.
- **On the pillow** he sits 14 px higher; the near edge of the pillow stays free, and a press on it takes him off. The hollow in the duvet stays.
- **What is held works by the action button**: the flashlight's switch by the thumb, the crank by the other hand. A press on the bed puts it down, and `Q`.
- **The flashlight throws a round of light** ahead of the hand, on the wall or the bed: what is there gets a tone lighter, also under a lamp. No shadow is thrown. In his eyes, he squints.
- **The lullaby is the 3D's tune**, heard where the box is, while this pane is the one in use; slower for the last thing that Toma does before it is down.
- **The target of a thing that is partly covered** is a part that is free.

**H3, third part, 2026-12-24: the pictures gone over.** All five places side by side, at the three sizes; what looked weakest, and what was done:

1. *The hands*: a flat blank between the knuckles and the wrist, marks like dirt on it, a wrist as wide as the hand. Now the back is round toward its edges, the sinews run from the knuckles, which stand out the more a finger is bent,
   there is a fold over each middle joint, and the hand narrows to the wrist before it dissolves.
2. *The jar* was a parcel. It is glass, with as many candies as the game says. A press on it gives him one (`treat`): the fingers take it round him on the hand's side and in from below to just under his mouth, never over his face, and go back the same way; he chews. Inside out he has no mouth, and it is said. With a thing in that hand the press puts it down there, as
   anywhere; empty, the jar is looked at.
3. *The lid of the trunk* was a dark plain. It has a sheen, a seam round each panel, scratches, and two labels of its travels: a mountain, a boat.

The bed, the desk, the window and the rug stay as they were.

### lcd

**L1, 2026-12-24: the screen, the three buttons, the dial, the bubbles.** `index.js` (mount, keys, `plan`, `shown`), `model.js` (what the dial is on and what can be done with it: pure), `fit.js` (where
everything is on the two shapes, and how large: pure), `dots.js` and `font.js` (the painter and its capitals), `scene.js`, `gotchii.js`, `tattoos.js` (TATTOOS.md part 9), `things.js` (what is drawn), `shell.js`, `icons.js`, `style.js`
(the plastic), `bubbles.js`, `sounds.js`, `strings.js`. `check-view-lcd.mjs` plays `VISITOR` with the keys at 1280 × 800 in English, with a finger at 390 × 844 in French, and beside the told view at both sizes.

Decided:

- **`shown()` is read back from the dots.** Whatever is painted has a name (`p.part(name, …)`), and counts as shown while four in ten of its dots are still lit: a thing that is painted over is not shown.
- **A first deed is always ready**, and said under the bubbles: the likeliest one (the wet sponge on Gotchii: wash), so most things take the dial and Do. Back undoes a choice made with Select; with
  none, it puts down what was taken last.
- **What a held thing can do is on both**: the sponge on the dial washes Gotchii, and so does Gotchii on the dial.
- **Taking what is held already** (`Toma takes Sponge.` with the sponge in a hand, which does nothing) is the last of its deeds.
- **A deed is shown in 0.45 to 1.5 s**, longer than the 0.4 s of part 11, and nobody waits for it: the next press ends it, and what was still to be said is laid out at once.
- **The line of what Toma can say** can be pressed itself, by the mouse, a finger or Tab and Enter; Talk and Do are the device's own way.
- **A refusal of another view** is not shown here.
- **A pane that does not have the keys** is planned with presses on its controls, not with keys.
- **Whether the folded note is open** is not kept: it is where a paper lies, not a setting.

**L2, 2026-12-24: the shell.** `controls.js` (the grips, the switch, the latch, Talk, the crank, the button of the bars, the grille: what a hand does to them, and where the facts put them), `controls-style.js`
(how they look), `units.js` (the unit and the light that both sheets share), `bars.js` (the page of the four numbers), `gripOf`, `lampOf`, `latchOf`, `crankOf`, `nextLine` in `model.js` (what each asks for: pure).
`check-view-lcd.mjs` goes through every control by its key, the mouse and a finger, pushes and turns those that move, and plays `VISITOR` once more with the shell's own controls.

Decided:

- **A grip on what the other hand holds** takes nothing: the world would let it, and nothing would happen (the condition that `Taking` lacks). The device says that the other hand has it.
- **The crank folds in while time stands still**, and comes out when it can be turned, for `Toma waits.` or `Toma ends the Act.`: that is how it tells that the act can end.
- **Turning on** goes on: twice round is two periods.
- **The page of the bars is no setting**: like the note, whether it is up is not kept. Another view's deed takes it away too, so that what happens is seen; a pulse does not.
- **A bar is lit by whole tenths**, so that a band begins exactly at its mark; under it, where the middle and the high one begin. A number in the high band has a mark that blinks.
- **Muting cuts off** what still sounds. The click of the grille is heard while it is open.
- **What moves by itself is heard**: the switch, the latch and the grips, whoever did it.
- **The device is taller than in L1** (172 × 134 and 122 × 176 dots), for the words; on a phone the bubbles stand closer for it.

**L3, last piece, 2026-12-24: the weakest of the look and the sounds, done over.** What was weakest, and what it is now:

- the window, the mirror and the rug were a few lines each: they have the curtain and the geranium, the wardrobe and the stickers of the trunk, the door's panels, the cushion and the small TV; the desk has its grain and a cactus;
- the lamp changed nothing but its rays: its light falls on the glass now, and without it the glass is darker;
- whatever was told sounded alike: three soft notes made from the sentence, the same for the same one;
- going, taking and putting down were silent: his steps, a rustle, a thump;
- the same refusal piled up: it is one bubble, shaken again.

**L3, third piece, 2026-12-24: a phone both ways.** `LAYOUTS.low` in `fit.js` is the device for a phone held sideways. The room for what is said shrinks on a phone upright with the bars of a browser (390 × 664), and what a phone keeps for its camera and its bar (`env(safe-area-inset-…)`) stays free. `check-view-lcd.mjs --part phones` measures every control at six sizes: at 844 × 390 none is under 38 px, at 390 × 844 none under 36, at 667 × 375 none under 32. The notches of the slider lie on one another and are lower (30, 29 and 25 px): a finger that is a little beside one still pushes the thumb. Everything on the shell is pressed, pushed and turned by fingers held both ways.

**L3, second piece, 2026-12-24: his own hands, and the bed.** Until now the hands hung in from the top edge, as those of somebody who sits opposite: that was wrong for a game in the first person, and part 12 says so now. `hands.js` draws them (a fist, an open hand, one finger; the outline breaks off at the wrist), `spots.js` says where things are, `deeds.js` what each deed looks like, `things-bed.js` the things of the bed. `BEDTIME` is driven by the keys at 1280 × 800, by fingers at 390 × 844 and 844 × 390 (`--part bedtime`), and so is all of the bed that the story does not ask for.

Decided:

- **The blanket is part of his picture**: around him as a hood, each end across him once it is tucked in, all of it under his chin when both are.
- **The things of the desk have moved inward**: the two lower corners are the hands'. What is carried to the desk stands on a small shelf at the wall, on the bed at its head.
- **The music box plays two bars for each deed** while it goes, of the lullaby that it has in the 3D and from above (`src/objects/lullaby.js`).
- **While he is moved to the pillow one hand is seen**, at his side.

**L3, first piece, 2026-12-24: the slider of the places and the wheel of the radio.** Both in `controls.js`; `placeOf`, `radioOf`, `tuneOf`, `lampAt` in `model.js`. `check-view-lcd.mjs` is in parts now (`--part places,desk`; listed at its top), each with a browser of its own.

Decided:

- **A place told on the device** is told with its description alone: what lies there and what the hands hold is on the dots.
- **The stations are printed as on a real radio** (JAZZ, ROCK, BOSSA, FUNK, LO-FI), the same in both languages; the strip and a screen reader have their names from the text.
- **When a story asks for a place**, going there is the first deed with the dial on Toma.
- **Nothing goes before the slider is let go**, and let go where it was it is no deed; a press on the notch where they are is refused in the game's words.

### live

**V1, 2026-12-24: the terminal, live.** All of part 9, and `check-views-live.mjs`, which types in a real terminal (`Bun.spawn({ terminal })`), presses in the page, stops the terminal
and starts it again. It builds the game first, and keeps its saves in a directory of its own.

Touched beside the files that part 14.3 gives it: `src/host/index.js` (who asks, on the remote link; the page takes the language of the game it finds), `src/views/shared/strings.js` (`host.noLink`, `host.lost`).

Decided:

- **The page is loaded anew** when the terminal is back. A view holds nothing of the game (7.1), so that shows it where it stands, with the page of a newer build if there is one. The log of the told view starts again with the place and the story.
- **What was asked while the terminal stopped is not asked again**: it may have been done. The page says that it was refused, and the terminal says how things stand.
- **`GET /link` answers `{ "link": true }`**: the page asks that first, so one that any other server gave says that it has no terminal, and tries nothing more.
- **The terminal prints the refusals of a page too**, as the told view shows those of the terminal. After a page opens, closes or resets a story or changes the language, it tells the place and the story anew. In another language it also reads what is typed in it.
- **A saved game keeps its story** even when another one is named, as in the page; `--fresh` begins with the named one. One that cannot be read is put aside (`save.json.unread`).
- **The end of what is typed ends the game** with `--serve` too: a terminal in the background, with nothing to read, serves nothing.
### told

**The stories in the page menu, 2026-12-24.** `src/host/stories.js` and a section of `menu.js`, in every view that has the page menu.
`shared.stories = { list(lang), isUnderWay(), begin(name) }`, over the link alone, so it is the same in a pane and against a terminal. Decided:

- **A story is called what its own text calls it**: the `Text` of its Story, in the player's language; one without a Story by the first thing Toma can say in it. Nothing else has to be
  written for a new story file to be in the list.
- **Which one is loaded** is read from the facts of the state: the Story it brings, or the first thing it says. A story laid from a text of somebody's own is not marked.
- **Beginning a story leaves the room as it is** (`control('open')`): what is in the hands stays there, and what the story says of Gotchii is so. The one that is loaded already starts over
  (`control('reset', 'scene')`): what it left behind, such as a feeling of Toma's, would keep some of its lines away.
- **A story that text cannot play to its end** is listed as coming (`COMING`) and cannot be begun; there is none now.

**V2, 2026-12-24: the told view whole.** `index.js` (mount), `log.js` (what happens), `list.js` (the buttons, the beats, the keys), `groups.js` (which entry stands where: pure, checked without a browser),
`strings.js`, `style.js`. `check-view-told.mjs` plays `VISITOR` with Tab, Enter and Space alone, and reads the browser's accessibility tree in both languages and sizes.

Touched beside the files that part 14.3 gives it: `src/host/index.js`, `page.js`, `menu.js`, `stories.js`, `src/views/shared/strings.js` (the stories); `check-views-live.mjs` (one line: the log has spaces that do not break).

Decided:

- **A button is the same node** as long as its sentence can be done. When the one that has the keys goes away, they go to the first deed with the same thing (the sponge taken: dip it), else to what took its
  place in the group. Not in a pane that does not have the keys.
- **A thing that is held cannot be taken again here**, though `state.actions` has it (`Toma takes Sponge.` with the sponge in a hand does nothing). It is the one entry without a button. The repair is a
  condition of `Taking` in `desk.story`; then the line in `groups.js` goes out.
- **An Action that two rules offer by the same sentence** is one button.
- **What is folded away** is laid out by a press, which `plan()` gives as a step of its own. Whether it is laid out is not kept: it is where a menu stands, not a setting.
- **A refusal of another view or of the terminal** is told without what was asked, since a state has no name for what cannot be done.
- **Marks for the eye** (`>`, the boxes of the beats, the triangle) are kept from the screen reader; `(done)` and `(to do)` are for it alone.
- **A key that is held down** does a thing once.

### places

**W1, 2026-12-24: from place to place.** Toma goes to the desk, the bed, the window, the mirror and the rug by one sentence, `Toma goes to the <Place>.`, in every view. `world/room.story` has the ways, `Following`
and the putting down of each place; `src/story/play.js` what is in reach. In the 3D, `scenes.goTo` says the sentence, and `src/views/three/places.js` cuts when `state.here` is another place, whoever asked. The record `scene`,
the reports `Toma is at` and `Gotchii is on`, and `roams` are gone. `src/objects/travel.js`, `src/story/window.js` and Gotchii's `scene` listener needed no change: they follow the cut.

Corrected in this document: `Going` and putting down are one Action per place, and ask for `is not at` instead of `is a Place` (10.2: only then can one way be shut, and the place he is at is no choice);
reach (10.2); starting over (4.5); `scene=` (8); how long a turn takes (part 2).

Decided:

- **What lies at another place is out of reach**, and the refusal says so (`You cannot get to the towel from here.`). It is one text of the world, `Out Of Reach`, not a condition in each Action, so what a track adds has it too.
- **A thing in the hand lies nowhere**: taken, it leaves the place it was at.
- **What he is told of a place he comes to** is what looking around tells: its description and what lies there.
- **What things lie on has its own name** where the place's does not do: `Window Middle has Text "the windowsill"`, `Mirror Middle has Text "the trunk"` (`surfaceOf(state, place)` in `read.js`).
- **Starting a story over goes back to where it begins**; without a story, "Start over" is of the place where they are.
- **A view may be ahead of the picture**: the fact is so at once, the 3D fades for 0.4 s and in again. A second going during the fade replaces the first cut.
- **Starting a story over puts back the things of the place they are at**, in the 3D, and goes to where the story begins, with the four things of the desk where the story has them; the others lie as they were left.
- **In the 3D a refused way is said as Toma's words** (the caption of his window), since that view has no other place for a refusal.

Touched beside the files that part 14.3 gives it: `src/story/play.js`, `teller.js`, `src/game/core.js`, `legacy.js`, `read.js`, `src/host/index.js`, `src/main.js`, `src/core/settings.js` (a comment), `src/views/three/say.js`, `follow.js`, `index.js`;
`src/views/shared/told.js`, `status.js`, `src/views/told/list.js` (`surfaceOf`); `src/views/top/index.js`; `scripts/lib/drive.mjs`, `playthrough.mjs` (`PLACES`), and the checks `core`, `store`, `story-told`, `view-told`, `view-top`, `integration`.

The names of the actions are `Putting Down On The Bed` and so on: the view from above has a sound for each.
### walls

**K1, 2026-12-24: the calendar.** `Calendar` is a thing of the shared world, at the Desk, on its mark `Desk Wall`; every view has it through the same facts. `world/walls.story` has its words, `src/story/today.js`
the day and the circled days, from the one list in `src/core/month.js` (`src/closeups/month.js` passes it on, with the tooth).

Files: those, `scripts/check-calendar.mjs` (it reads the calendar in the text and from above too); and, for this alone: `src/story/engine.js`, `play.js` (`tells of`, STORY.md rule 20), `src/i18n/i18n.js` (`dateIn`), `world/room.story` (the Desk's `Description`), `src/views/shared/told.js`,
`src/views/lcd/scene.js`, `things.js`, and the checks `core`, `story-told`, `view-lcd`, `view-top`. Decided:

- **`is at`, not `is on`**: it hangs over the desk and does not lie on it. So the terminal and the page do not count it among what lies there; the `Description` of the Desk names it.
- **On the device** it hangs on the wall behind Gotchii, 11 × 11 dots, with the day of the month (since K2); looking tells the rest.
- **At no place**, as the bulb: `Pictures`, `Bin` and `Basket` can be looked at from everywhere, and no view has to show them (`visible` leaves them out).

On the device `Pictures`, `Bin` and `Basket` are under Select with the dial on Toma, as the bulb is. From above the calendar and the pictures are on the wall of the desk and answer to a press; the bin and the basket are in its menu alone.
Its page of the month is in H2, by `monthIn` (K2, below).

**K2, 2026-12-24: a day is chosen.** One sentence, `Toma turns the Calendar "2026-12-30".`, and one owner of the date, the Clock. It is done by the code (`turnCalendar` in `src/story/play.js`), since no rule can carry a value
over; its words are in `world/walls.story`. It moves `Clock has Date` alone: the hour stays, no `Period ends` and no `Day ends` is raised, and his numbers are as they were. The core measures from there how far the
game is ahead of the device, so the day is kept over a reload and time runs on from it.

- **Under a story it is refused**, from the moment one is loaded, before its first line too: that is when time stands still (5.1), and the hour of the act is the story's. Before, the 3D's close-up set the date with
  `control('set')` even then, and 11.6 said the same of view 3. Now the page can still be read there, and a tap says in the close-up's line why the day does not change, without the sound of the pen. The jumps of the time selector stay a tool.
- **One entry in `state.actions`** stands for all the days, since each entry has to be a sentence that can be said as it is: that of the next circled day, with `day`, its name with a blank. A view without a page has something to do with
  it (the device), a view with a page shows `day` as the button that opens it. `can(state, turnTo(id))` says whether any other day can be chosen, with its name.
- **No free hand is asked for**: the 3D does not know yet what the text holds.
- **The told view**: "Turn the calendar to …" lays the month out under it, a button for each day, what is circled in words, the month before and the one after. A page that is turned is no other day. **The terminal**: `calendar` tells the page;
  then a number is a day of it, `next month` and `last month` turn it, and `turn the calendar to december 30` goes straight there.
- **The device**: 12.

For H2, all of it without three.js:

```js
import { monthIn } from '../../story/today.js';
const page = monthIn(state.lang, state.time.date, month);   // month: any day of the month to show; left out, the date's own
page.title, page.weekdays                    // 'December 2026', seven initials from Sunday
page.before.id, page.after.id                // what to give as `month` next, for the two arrows: nothing is said to the game
page.cells                                   // 42: { id, day, own, past, today, circled, word: 'His bath' | null, text: 'Friday, December 25', sentence }
can(state, cell.sentence)                    // null: not now, or not from here
link.do(cell.sentence)                       // → turn.refusal in words when it is refused; a day of the month beside it is chosen the same way
```

After a turn that changes `state.time.date`, show the month of the date again. The entry with `day` in `state.actions` is the page's button; `plan('Toma turns Calendar "…".')` opens the page, turns it to that month and presses the day
(`src/views/told/list.js` does it).

Files besides those of 14.3: `src/game/read.js` (`can`), `src/story/teller.js`, `src/views/told/list.js`, `strings.js`, `style.js`, `src/views/lcd/model.js`, `things.js`, `src/closeups/index.js`, `frame.js`, `closeups.css` (a line that breaks), `src/sound/foley.js`, `src/views/top/index.js` (one line: a sentence with quotes in the selector of its plan).
### bed

**W2, first piece, 2026-12-24: he is put to bed.** `bedtime.story` plays from its line to the end of its act in text (the told view, the terminal) and by the hands of the room in 3D. `world/bed.story` has the blanket, its two ends and the lamp on the nightstand.
The blanket is taken and put down like the things of the desk (`PROPS`), and `src/views/three/bed.js` has what comes of it on him.

Corrected in this document: the lamp is no setting any more (6.1, 7, 8); an end is tucked in by `Toma tucks the Blanket at the Left.` (10.2 had the names of the Actions only); the step `{ plan }` (13.2), since the lamp on the nightstand is to be seen only after looking to the right.

Decided:

- **What lies on him lies at his place too**: `Blanket is on Gotchii.` and `Blanket is on Bed.` are both so (`src/story/play.js`), so a view that knows nothing of slots still finds it there, and it is taken like anything else.
- **The two ends are things of the text**, `Left End` and `Right End`, `is Tucked` or not. `Gotchii is Tucked In` follows from them.
- **Tucked in, he rests a little by the Moment** (`Dozing`: 0.03125 of his fatigue): so under a story, when no moment passes, he does not.
- **Taken to another place, he leaves the blanket behind**, where he sat, in every view. The 3D did so already.
- **How it lies on him is the picture's own**: around his head in one hand, over all of him in two. The text says `Blanket is on Gotchii` of both. An end that another view tucks in while it is over all of him lays it around his head first.
- **What the picture cannot do is not so**: he wears a hat, another view puts the blanket on him, it finds no hold; the 3D says so and it lies on the bed.
- **One gesture is one deed**: the pat that tucks an end in is not a poke of him as well.
- **A game from before this release** opens with the blanket folded on the bed and nobody tucked in; the lamp is as it was left.

Files beside those of 14.3: `src/story/play.js`, `engine.js` (what all layers say is put together once, not at each question: the bed's text had made the tale a third slower), `teller.js` (a thing with "on" in its name can be typed), `world/index.js`, `src/host/index.js`, `page.js`, `src/core/settings.js`, `src/main.js`,
`src/views/three/props.js`, `say.js`, `desk.js`, `follow.js`, `index.js`, `src/objects/index.js` (`lieAt` with a slot), `src/gotchii/careConfig.js`, `src/views/real/index.js` and `facts.js` (the lamp comes from the game), `scripts/lib/drive.mjs`, and the checks `core`, `story-told`, `view-told`, `view-3d`, `bed`, `nightlamp`, `integration`.

For H3 and L3: the facts are above, `BEDTIME` is the list; the device plays it to its end already, by its general way, and draws the blanket once he is tucked in. From above since H3, first part.

**W2, second piece, 2026-12-24: what keeps him company.** Corrected in this document: beside him is `at Gotchii` and he is lifted off the pillow by `Toma lifts Gotchii.` (10.2 had no sentences for them); the lullaby lasts for 3 more *deeds* of Toma's, whichever they are, not 3 Actions of its own; the pillow takes no hand of the text, but he is put on it (part 6).

The bottle and the rabbit beside him, him on the pillow, the music box and the flashlight are in `bed.story` (10.2 has the sentences) and in the 3D, both ways.

Decided:

- **Beside him is `at Gotchii`**: laid on him is `on`, beside him `at`; either way it lies at his place too. Near enough, in the 3D, is what does him good there: 13 cm for the bottle, 15 for the rabbit, middle to middle. Put down that near by a hand, it is the deed; if he is lifted away or it is pushed away, it is no longer so.
- **`Toma acts.`** is enacted after every deed of Toma's that happened (`src/story/play.js`), for what goes on meanwhile: the lullaby counts by it. It is told to no view.
- **The music box has two springs.** In text it lasts for three more deeds; in the 3D by the second, as before. While the 3D has it playing it says `Musicbox is Running.`, and the text does not count. Only the winding itself, or letting it play on, gives the 0.03 of one deed on top. Left behind at another place, or in a game opened without the 3D, it counts again, from where the spring was.
- **Everything of the bed stays where he sat** when he is taken along, and he comes off the pillow; the 3D did so already. Reset › Gotchii takes him off the pillow.
- **He keeps his seat while the pillow is lifted** and put down again at the same place (in the 3D he rides on it); when Toma goes elsewhere he gets off.
- **Only the picture has**: the rabbit on his head and what it says, the bottle pressed to his side or in the sock with him, the music box muffled under the pillow, the tent of light and the shadow figures.
- **`musicbox=stopped`, `flashlight=0|1` and `nightstand`** are told to the game at the start; `pillow=up` is the picture's.

Files beside those of 14.3 and of the first piece: `src/story/engine.js` (`reading`: many questions at once read the World once), `src/story/teller.js` (a thing with "on" in its name inside a longer sentence; "beside", "against", "off"), `src/game/core.js` (Reset › Gotchii).

For H3 and L3: the five things are taken and put down there by the general way, and the device lists their deeds. From above since H3, second part.

### radio

**W3, 2026-12-24, his rest inside out.** `Sleeping On` (`desk.story`): a `Period ends` while he is inside out takes all of his fatigue, on top of the half that the turn took; `Slept On` tells it when Toma waits.
All of it, not a little more: a period is hours long, and the pulse (`Resting`, a quarter every 15 s) has him rested after a minute. `Resting` is what 10.2 left to be done in text beside it, and C4 had built it.
A story that wants him tired at its next act says so there. Checked by `scripts/check-desk-told.mjs`, which has what the desk does as text for this track.

**W3, 2026-12-24, damp hair.** `Brushed Damp` (`desk.story`): `Toma brushes Gotchii.` with Wetness more than 0.04 and less than 0.6 takes 0.125 of Tangle more, and says so. It is a rule that hears the deed, no second Action, so `turn.action` stays `Brushing` and a view needs nothing for it.
`Brushed Nearly` is new between `Brushed In Part` and `Brushed Smooth`: rules read the number where the ones before them left it, so two of them can be told in one turn, and in this order they are true. The 3D's meter fills at one pace; while he is damp a deed is worth
`CARE.wet.eases.times` as much (`RUBS.brush.eases` of `src/views/three/desk.js`), and `check-desk-told.mjs` holds the text to those numbers. Files beside those of 14.3: `src/gotchii/index.js`, `careConfig.js` (a comment), `src/views/three/desk.js`.
**W3, 2026-12-24, the stations.** `radio.story`: `Jazz is a Station, has Text "smooth jazz"` and four more, `Radio has Station "jazz"`, what is told of each when it is tuned in and when the radio is looked at.
`Tuning` is one Action and one entry of `state.actions`, for every station: its rule makes `Radio has Station "next"`, and `play.js` puts in the place of "next" the one that follows, or the one that was asked for. A station that is none is refused, also in a story. It takes a
free hand, as the switch does. `can(state, 'Toma tunes the Radio "funk".')` gives the entry back with that sentence.

- *On the device* (`lcd`) it is a wheel of its own, `R` and `Shift+R` (12).
- *From above* (`top`) a press on the radio is its switch; the stations are in the list of what can be done.
- *In the 3D* `src/views/three/radio.js`: the knob is a deed once it is let go or rests for a quarter of a second, with nothing for the stations that it went by; the menu is `control('set', …)`; a turn from elsewhere moves the needle, never while a hand is on the knob.
- *The music* is heard in every view (the open question of 14.3): `src/host/radio.js` in the page that holds the game, one player for all its panes. It follows `Radio is On`, `Radio has Station` and the keys `volume`, `mute`, `radiovolume`, and stops while the
  pane in use is the 3D, which plays its own. The code (14 kB packed) is loaded when the radio is on and the player has touched the page. `check-radio-heard.mjs` measures it. The view `lcd` mutes with the page, so its grille closes the radio too.
- Repairs: part 3 lets the host import the radio of `src/sound/` (the engine, the voices, the stations; `check-core.mjs` still follows every import down to none of three.js); the volume is a key of the page (part 7.3), `radiovolume`.
- Files beside those of 14.3: `src/story/play.js`, `world/index.js`, `src/game/read.js`, `legacy.js`, `src/host/index.js`, `page.js`, `src/core/settings.js`, `src/main.js`, `src/views/three/say.js`, `follow.js`, `index.js`, `src/stubs/sound.js`, `scripts/lib/drive.mjs`, and the checks `store`, `closeups`, `views-split`, `integration`.

**W3, 2026-12-24, the jar.** `Jar is on the Desk, has Candies 12`, on a mark of its own, `Desk Back Middle`; taken and carried as any other. `Giving A Candy` is `Toma feeds Gotchii at the Jar.` with a free hand: hunger 0.05 less, `Gotchii is Fed`, a candy less. A rule that hears
`Toma feeds Gotchii.` hears it too, so a story that waits for him to be fed takes a candy for it; `Feeding`, the spoon, leaves it out by `Toma does not feed Gotchii at the Jar.` `Jar is Empty` once none is left, and only a reset of the room fills it.

- *In the 3D* the candy at his mouth is that deed, offered as the spoon is (`offer`), and gone at once; the two reports `until: 'W3'` are out of `legacy.js`. The jar can be carried to another place. A spilt jar is nothing to the text: what lies about still counts.
- *On the device* (`lcd`) the jar has a picture, behind the basin, with three rows, two, one or none; the deed is under the icon of the bowl.
- *From above* (`top`) the jar has its place, between the basin and the bowl behind Gotchii, is drawn with the candies that are left, and a press on it gives him one (H3, third part).
- Files beside those of 14.3: `src/views/three/desk.js`, `say.js`, `src/game/legacy.js`, `src/gotchii/index.js`, `careConfig.js`, `src/objects/index.js`, `src/stubs/gotchii.js`, `src/views/lcd/scene.js`, `things.js`, `model.js`, and the checks `core`, `gotchii`, `bed`, `time`, `integration`.

### mirror

- **The mirror of the 3D has the bank of 11.2**, since 2026-12-24: `src/room/glass.js`, ARCHITECTURE.md 10.4. There what is before the fog stays clear, however high it is held. The clothes hang in covers, and no photo in
  the room shows a person: the one with the star is turned round, the X-ray is Gotchii's. From above the wardrobe is a closed board beside the glass. The text of the basket (`walls.story`) says that there are clothes in it, not which.
- **Behind a close-up time goes on as in the room.** `scripts/check-closeups.mjs` says a pulse while the radio's close-up is open, and holds how he dries to `CARE.wet.drying` one and five
  seconds later. Between two pulses, once what the last one did has shown, he stays as he is: a check that waits a second and looks for a change needs a pulse first (5.1).

### body

**B1, 2026-12-24.** Everything is in [BODY.md](BODY.md): its part 6 says how the shared game will own Gotchii's shape, its part 5.4 what changes here when sleep and inside out are two facts (6.1, 13.3).
This document speaks of four views; `real` is a fifth, which shows him alone and plays nothing (`looks` in the registry). Like the 3D it draws with three.js and is loaded when it is asked for; `check-core.mjs` knows it as the second view that may, and keeps `src/body/` free of it (one repair of that check, in `core`'s file).

**B2, 2026-12-24.** The view, as BODY.md part 7 has it. `plan()` gives null for every sentence and `shown()` what the state has to show; `check-views-split.mjs`, `check-places.mjs` and `check-radio-heard.mjs`, which play in every view, leave out the views that only look. Beside another view it draws at most eight pictures a second while that one is in use.

**B2b, 2026-12-24.** The picture of him, ten faults of it: BODY.md part 10. Nothing of the contract of the views changed.

**B2c, 2026-12-24.** Ten more: BODY.md part 9 and 10. Nothing of the contract of the views changed.

### real-room

**The room, 2026-12-24.** The view `real` gets the same five places as the 3D, made realistic: everything is in [REALROOM.md](REALROOM.md). What this document says of a view holds (7.1: it tells the shared game what is done and shows what it is told); one rule of the 3D and of the drawn views does not: `real` has no low resolution, no reduced palette and no outline. It reads the plan of the room, the definitions of places and things and the hours of the day from the 3D's own files and nothing else of it; `check-real-room.mjs` holds that. Nothing is registered or loaded yet.

### tattoos

**The folder of water tattoos, 2026-12-24.** Everything is in [TATTOOS.md](TATTOOS.md). `state.tattoos` is the first thing of the State that is no fact of the text: it is random, and the playthroughs compare facts. The views `real` and `3d` show it and put them on him; the others show those that are on him (TATTOOS.md part 9); washing him in any view takes them off.

### hair

**His hair is the game's, 2026-12-25.** Part 6.4 has what it is. The core does not work out what a razor or a cream does: the pixel 3D has those tools, and says what came of them.

| View | What it shows of `state.hair` | What not |
| --- | --- | --- |
| the pixel 3D | all of it, and has the tools | |
| 3D realism | on whichever shape: the patches where they are, each hair as long as the lock beside it, 0.17 cm where it is shaved, none in a bald spot; combed one way, in spikes, flat; darkness and thickness stay the shape's own. Made anew in the worker when it is another (`src/views/real/hair/his.js`), what was cut in steps of an eighth of its length. As long as `own`: the shape as it is | cream that lies on him; a style less than an eighth done; a born lock that sprouted far outside its patch |
| from above | the three tufts he always had, each lock as long as those of its patch there: none, a few dots, short, long; combed to both sides, in spikes, flat; a small tuft where the hair cream made one, when it is on his front; the same from behind in the mirror (`src/views/shared/hair.js`: how a flat view gets it) | where exactly a bald spot is; how much of a style is in it; cream that lies on him; stubble and other patches in the mirror |
| the device | his three tufts from the front: gone, a row of dots, half as high, half as high again or twice; to both sides, in spikes, flat; three dots where the hair cream made one | where in a tuft it was cut, but roughly; the rest as from above |
| told | the facts of 6.1: in "Look at Gotchii" (`Seen Shaved`, `Seen Shaved Here`, `Seen Bald Here`, `Seen Long Haired`, `Seen Cropped`, `Seen Parted`, `Seen In Spikes`, `Seen Flat` in `desk.story`) and in the line of what is so of him | where on him, how many patches, a tuft that the cream made |

### shared

**What he wears, what is drawn on him, his warmth, 2026-12-25.** Parts 6.5, 6.6 and 10.2 have what it is. On what he sits was the game's already: his one seat is the pillow (`Gotchii is on Pillow`).

| View | What it shows | What not |
| --- | --- | --- |
| the pixel 3D | all of it, and has the marker and the scissors. What he wears comes along once the picture is where the game has him | |
| 3D realism | the hat and the sock, lying there and on him, at the mirror | on him at another place: only the mirror's scene has them; ink; his warmth, but for the bottle |
| from above | both, lying there and on him (`src/views/top/clothes.js`); a press with the hat on his crown puts it on, on his face it goes down over his eyes; the ink on his front, and on his back in the mirror, a pixel for each cell | in the mirror what he wears; the number of his warmth |
| the device | both, lying there and on him; under the hat what his eyes say is told by the Z, or by the lids in the two holes; the ink on his front | what is on his back |
| told | all of it in words; where on him the ink is, not | |

**What lies at the window, on the trunk and on the rug, 2026-12-25.** Twelve things (10.2) with a mark each. Pictures: `src/views/top/toys.js` (squares and homes in `grid.js`, how they are held in `reach.js`), `src/views/lcd/things-toys.js` (marks in `spots.js`: there what was carried
along stands on ledges at the back at all five places). 3D realism has them where its places have them, and leaves one out that is elsewhere or in a hand (`CARRIED`); it shows none that was brought along. A thing that `?spawn=` puts on the desk is there for the game too (`props.js`). The ball
floats in the basin: for the game it is on the desk. `bun scripts/check-view-3d.mjs toys`.

**What those things do, 2026-12-25.** The deeds of 10.2, and how the things are (6.1). From above: a comb or a marker is rubbed over him, the others do their one thing at a press on him, the markers on the paper; the button switches, changes or shakes what is held (`WORKS` in `reach.js`); the fan turns, the paper shows
the drawing, the open marker sticks out. The device and the told view offer all of them in their lists; the device's pictures do not change with them. 3D realism shows none of it yet.

**Where things lie, 2026-12-25.** Part 6.5. The pixel 3D (`src/views/three/lies.js`) and the view from above show the list and change it. The device has its marks, and the told view the facts that come of it; 3D realism has its things where its places have them. Not the same in all views: where a thing is at home, so on a phone one that was
moved in the one view can lie beside the basin of the other. From above the basin can be taken up with the sponge in it; until it is put down the sponge is seen on the table. `bun scripts/check-lies.mjs`.

**The photos, 2026-12-25.** From above each shows its picture in five browns, what is drawn on it, and grey while it is not developed; on the device all of them are one picture, and those for which the three ledges at the back have no room lie one on the other. In the pixel 3D what is made and torn is
said by the events `made` and `unmade` of `objects`. 3D realism shows none: its photos wait for `Photo One is on Mirror`.

### editor

**The editor stage, 2026-12-25** (DESIGN part 84), id `editor`: Gotchii alone on a plain ground and a panel with all that a recipe has (BODY.md part 2). `src/views/editor/`, loaded when it is opened. It only looks (`looks`), draws with either engine, and its `plan()` is null for every sentence.

| File | What |
| --- | --- |
| `fields.js` | **THE TABLE**, pure: the names, step and unit of each field in one line (`WORDS`), the ranges from `LIMITS` and `KINDS` themselves. A field that a kind gets in `more` (src/body/parts.js) has its row at once, under its own name until it has a line; `check-editor.mjs` asks for one. The plain sliders are strokes tagged `made: 'taller'`, … |
| `edit.js` | what is done to a recipe: a new one each time, pure |
| `index.js` | what he is now, undo and redo (100 steps, not kept over a reload), refusals, keys, the page |
| `panel.js`, `style.js` | the groups that fold: who he is, flesh, parts, hair, skin; condition, movement, light, detail |
| `handles.js` | what a hand does on the picture: lines and knobs over it (SVG), and the pointers that they take. It knows of a picture only what `half()` gives, in shares of the picture and places of the globe |
| `stage.js` | how he is looked at, `STAGE`: condition, light, ground, tone, how fine; pure. No part of the recipe, of undo or of the game |
| `wire.js` | the sides of his triangles as lines |
| `store.js` | `ttg:editor` in `localStorage`: `now`, `base` (what "Start over" gives back), `from`, `saved: [{ name, recipe }]`, `open`, `stage` |
| `scene.js`, `keys.js` | the picture: the stage of the view `real` with another ground (`ground.js`) |
| `weave.js`, `worker.js` | what takes long, in three workers: him with other parts and what is known only of all of him, his hair, and whether he can be so |
| `tools.js` | the bar under the picture: what a hand does on his bare skin, and how large its hold is; and the switch between the two pictures |
| `pixels.js` | the other half: the pixel 3D (`src/main.js`) on a bare stage, with a game of its own in memory and the shared model |
| `grip.js` | where a part, his skin and a hand are in a picture of him, the same for both halves |
| `tufts.js` | the hair of a recipe as `state.hair` says it, for the game of the pixel half: its place, size, length and how thick; not its comb and how dark |

- **A change** (`scene.show(recipe, { isDragged })`) is in the next picture, at his full fineness, as long as he has the same parts (`keys.js`: `web`): his flesh, where a part is and how large, open or deep, and how it or his skin looks. How: BODY.md part 3.7. How thick he is, what he keeps from the ground and the light in his folds come softly once he is let go.
- **His hair** goes along at once, and so do the place, size and length of a patch. While its thickness or comb moves it grows again beside the page, one head of hair at a time, the newest, on coarser sheets (`isSoon`); after any other change, once it is let go.
- **A part added or taken away, and his other side**, are made by a worker; the page makes the same body from those numbers in a millisecond (`measured`).
- **Use it in the game** proves him once more if he was not, and calls `control('body', …)`; with a name when he is as one of the saved ones is. "Put the former one back" is there while the game has one.
- **Refused** is what `validate()` says at once, and two parts that share skin; what only the shape can tell (`prove()`, once it is let go) comes a moment later. Then he goes back to the last that was good. Between two good values a slider may go over bad ones. That his skin goes through itself is no reason: the flesh never does (BODY.md part 2.1), only a lid or a lip folds over the skin beside it; it is said, and he stays so.
- **Hands on him**: what is under a mouse has a ring and its name. A click chooses a part, a drag takes it over his skin, the ring round it turns it, the knob at the lower right makes it larger or smaller, the one at the lower left moves it deeper or out (none where `most` is 0); each is met from 22 px round it; with Alt a copy goes along and the first stays. A finger drags only what is chosen; from anywhere else a drag turns the view and a tap pokes him, as in `real` (`handles.js` listens before `touch.js` and keeps the pointers that it takes). The place comes from a ray on him as he was when it was taken, without that part (`scene.held`), so nothing runs away under the hand; `onto()` in `edit.js` keeps it as far from the others as `validate()` and the holes want. All of it goes through `edit`, as from a slider: one step back.
- **Two halves** (`halves` of `stage.js`): 3D realism and the pixel 3D of one recipe, beside each other, on an upright phone one over the other, or one alone. The pixel half is loaded once he is in the first picture. It has its own pixels, colours, lights and hair; the camera is that of `scene.js` for both (`standAt` of `real/camera.js`), and so are the handles, a poke and the condition. It runs without the hands, buttons and sounds of the room (`game.stage`, ARCHITECTURE §10.8) and sets nothing of the player. It follows a drag in each picture. While a drag goes on and its pictures come more than 25 ms apart, both halves show what was asked one picture ago (`ahead.js`, BODY.md part 3.8): the card works it out while the page draws, which makes it half as many again; the first change and the last are in the next picture. Who he is, is told to the model alone (`state.body` of a link of its own over that of the game), or the game would read its rules again for each. A half that is not seen does nothing; without the real one `scene.js` goes on for the camera, the place of him under a hand, the workers and the refusals, and its picture catches up when it is seen (`owed`).
- **A tool** (`hand` of `stage.js`, the bar of `tools.js`): on bare skin a drag makes one stroke of the recipe, always the last one, that begins at the place that was taken; `reach` is its hold, and the line round the hand is where it does half of its work (0.454 of the way from its core). A pull goes by the way of the hand in the plane that lies before the camera at that spot, so the skin stays under it; a press by cm up and down along the normal there; a turn by px aside, about it. With a tool hair and scars are not in the way of a mouse, and nothing is for a finger. With 48 strokes the older ones are melted together first.
- **A hand that holds him** holds the picture too (`scene.hold`: `camera.frame` of the stage of `real`), or it would be laid round him anew while he changes.
- **Chosen** is one part, `now.picked`, by the panel or on him; from the panel the view goes round until it is seen. What is on his other side or in him has a dashed ring, on his other side no handles.
- **Keys**: arrows, `+`, `-` and `0` as in `real`; `Delete` takes the chosen part away, `Escape` chooses none; `Ctrl`/`Cmd`+`Z` undoes, with `Shift` or by `Y` it does again. No control keeps the focus.
- **Condition** is `look` of the makers as in `real` (`dirt`, `wet`, `tangle`, `tired`, `asleep`), and his other side for `inside`. `real` draws no hunger; here his skin goes sallow with it as in the pixel 3D. Tired shows in how he sags and how seldom he looks up.
- **Movement** is `feel` of the recipe (BODY.md part 3.6): undone, saved under a name and used in the game with him. "Poke him" pokes him where the camera looks at him.
- **Detail**: the choices of the Graphics screen (`graphics/settings.js`), over them the triangles of his skin (`websOf()` in `src/body/web.js`) and `hairs` of the level: so many at most, his down among them. "ms a picture" is the page and the card together: seven pictures, each waited for, the middle one; taken when something changed while the group is open. A slider of these is taken up when it is let go.
- **The address**: `first=slumps|round|rises|spreads`; of `stage.js` each by its name: `hunger=`, `dirt=`, `tangle=`, `tired=`, `wet=` 0 … 1, `asleep=1`, `inside=1`, `light=lamp|day|behind`, `ground=` and `tone=` rrggbb, `triangles=`, `hairs=`, `wire=1`, `hand=pull|press|turn`, `reach=` cm, `halves=both|real|pixels`; and `graphics=`, `ppi=`, … as in `real`. They go before what is kept; without either the preset Low.
- `bun scripts/check-editor.mjs`; `--hand`: only what a hand does on him; `--time` says how long it takes from a moved slider to the picture.

### museum

**The museum, 2026-12-25** (DESIGN, "A museum and a zoo"), id `museum`: every object of the game in one row on a table without an end. `src/views/museum/`, loaded when it is opened. It is the pixel 3D itself on a bare stage (`game.stage`, ARCHITECTURE §10.8), so the objects, the hands and the rules are the game's own.

| File | What |
| --- | --- |
| `../shared/ownGame.js` | **a game of its own in memory**, for this view and any like it: a second core with the text world and no story, a store that keeps nothing (`store.give(key, data)` puts a package in a state as a save would), settings of which only language, vision, volumes and skin are the page's. The saved game is neither asked nor told |
| `exhibits.js` | **what is shown, from the game's own lists**: `objects.all` (the catalog of src/objects/index.js), `hairTools.all`, `tattooTools.all`, the 24 designs, the tufts. A new object is in the row by itself, under its `category` or, with an unknown one, under "Other things". `LEFT_OUT`: what is not, and why. The file of each is found from the modules |
| `fixtures.js` | the fixed things of the places: taken out of the hidden room of this game itself. What is larger than 34 by 24 cm stands there smaller; its size is given as it is in the game. A new one needs a line here |
| `states.js` | **how an object can be**, by its id: `own` (as a save has it), `says` (a fact of the game in memory), `pose` (what `body.userData.show` gets), `does`. An object without a line has no buttons |
| `row.js` | the row: a place in cm on a belt; the table and the camera stay, the things go by. What is within 58 cm of the middle is there, past 64 cm it is gone |
| `stage.js`, `nobody.js` | the table, its squares, the three lights, the cards; a stand-in where Gotchii would be |
| `panel.js`, `style.js`, `index.js` | the bar, the card, the pointer, the keys, the address |
| `real/place.js`, `real/index.js` | **the same row in 3D realism**, loaded when it is switched on: a place for the world of REALROOM.md with a bare table and the things of the five places, made by their own functions. The pixel 3D goes on underneath without drawing, and says where each thing is, how it is turned and where the eye is. `FLAGS`: which states it can show |

- **To look** (no hands): a drag on the table slides, on the thing in the middle turns it, a tap on another goes there; pinch or Nearer. **Take it** gives it to the hand, both hands for what needs two, and the hands work as in the room; the row can still be moved. **Put it back** puts everything in its place and as it was, and takes the hands off.
- **Keys**: ← → one on; Page Up and Page Down the theme before and after; ↑ ↓ or `+` `-` nearer and farther; Shift with an arrow turns; Enter takes it and puts it back; Escape puts it back or upright.
- **3D realism** (the button in the bar): 45 of the 99 have it. The others are named in their place on the table with "not in 3D realism yet", and so is a state it does not show. It is to look at: "Take it" is in the pixel 3D. A new thing of 3D realism gets a line in `real/place.js`. Its graphics are those of the view `real`.
- **The address**: `item=` its id, `lit=day|lamp|dark` (`light=` is of the view `real`), `state=` a state's id, `real=1` 3D realism. The first two follow what is looked at.
- **In the menu** `aside` of the view (`src/views/index.js`) leaves out the stories and "Start over": they are about the saved game.
- `bun scripts/check-museum.mjs`; `--time` says how long a picture takes. It fails with the name of an object that is defined and not shown.

### zoo

**The zoo, 2026-12-25** (DESIGN, "A museum and a zoo"), id `zoo`: small stages, each with Gotchii and only the objects that belong together, to play with and to try their combinations. `src/views/zoo/`, loaded when it is opened; the pixel 3D itself on a bare stage with a game of its own in memory, as the museum.

| File | What |
| --- | --- |
| `stages.js` | **a stage is data**: a row with its id, its names, its things with their places, how he is and which light at the start. A new stage is one more row; the list, the menus and the check have it by itself. No imports |
| `tries.js` | **what can be tried**: a row for each interaction of SCENES.md 5.1 and 5.2 (`of`: its first column, word for word) and of the first care objects: which things it takes, its line in both languages, and how one knows that it happened (an event of the game, or what is so of him). It is on every stage that has all its things. `WAITS`: the rows of SCENES.md that no stage has, and why |
| `ground.js` | what the things stand on: the museum's table, which does not move, or a place of the room with nothing of the room but that (`place` in the row): the window and its sill, the mirror over the trunk, the door and the small TV on the rug, from the definitions in `src/scene/defs/`. In an upright window the places of the things are drawn together, or as the row's `upright` says |
| `index.js`, `panel.js`, `strings.js`, `style.js` | the stages one after another, the bar and its two boxes, the keys, the address |
| `real/index.js`, `real/place.js`, `real/him.js` | the stage in 3D realism, loaded at the first press of its switch: it takes from the pixel 3D, which goes on underneath without drawing, where he, each thing and the eye are, and from the game how each is. The table is the museum's; at a place of the room it is the realistic place, with what the stage has beside its own things. `him.js`: his body, skin and hair, made beside the page by the worker of the view `real` |

- **The bar**: the stage before and after, the list, "Start again", "What can be tried" with a tick for each that has happened since the stage began, "Set up": wet, inside out (which is how he sleeps), the light, the things on the stage (press one and it is gone) and every other object of the game to add. Under it the game's own bar with the hands, his condition, the sounds, and "Hair and tattoos".
- **"Start again"** resets the game in memory, lays the row's things and gives him the row's numbers, at once. What was made (photos) and what was added is gone.
- **Outside** (fair, rain, storm) is in "Set up" at the window, with its sounds, as in the room.
- The light is the game's too: the hour and the desk lamp of the game in memory are set with it, so that the flashlight and the hands go by it.
- **Keys**: Page Up and Page Down the stage before and after, R start again; the others are the room's.
- **3D realism**, a switch in the bar: the same stage, played by the same hands. A thing that is not there is a card with its name and "not in 3D realism yet" at its place (candies); the hands are a ring each; the line under what can be tried says which effects are not drawn (the beam of the flashlight, spray, drops, foam, fog, cut hair, the marker on his skin, a tattoo while it is put on). How fine it is goes by the words of the view `real` (`graphics`, `quality`), Low without them. There the whole place of the room is seen and not a bare piece of it.
- **His shape and model**, in "Set up": the old model of the pixel 3D (3D realism then has the round one, which is that shape), the shared one in each shape of `src/body/first/`, and the one that somebody made him in the saved game, which is only read. The page begins anew with it; the settings `body` and `first` are not touched.
- **The address**: `stage=` its id, `stagelight=day|lamp|dark` when it is not the stage's own, `zooreal=1`, `zoobody=slumps|rises|spreads|round|mine`. No other view has these words.
- `bun scripts/check-zoo.mjs`: each stage opens with its things and nothing else, one of its lines really happens, "Start again" puts it back, the saved game is the same; it fails with the name of a row of SCENES.md or of an object that has no stage. `--all` plays every line there is, `--try nest,fort` these.
