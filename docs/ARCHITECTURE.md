# Tera Tōma Gotchii: architecture of the sandbox prototype

What the owner asked is in [DESIGN.md](DESIGN.md) (his words, verbatim, then the provisional
decisions). This file says how the prototype is built. It is the contract between the packages:
paths, exported names, signatures, events and data shapes here are binding.

The game taken out of the picture, one core and four views, is contracted in [VIEWS.md](VIEWS.md); its part 16 says what is built. What this file says is about the 3D view, the default, unless it names
another. The page is started by `src/host/index.js`; `?view=told` shows the game told in text, without three.js: the same game, each view shows what is done in another.

## 1. What this is

A sandbox to pin down the **visual style** and the **manipulation gameplay**. No story, no
narration, no guided mini-game, no win or lose.

- First person, stationary. Toma's two hands reach into a scene of his bedroom (his
  desk top; the bedroom is one model, §10.1). Gotchii, his pet teratoma, sits right in front. Six care objects and a jar of candies stand around him.
- **Hands**: the picked skin colour (beige by default), flat, crisp stair-stepped silhouette, one-pixel dark outline, two or three
  dithered tones, a slight tint from the scene's light (the White Knuckle look). Each
  hand dissolves at the wrist: no arm is ever drawn, in any view.
- **World**: simple low-poly geometry with low-colour pixel textures, drawn on the
  same pixel grid as the hands (six densities to choose from, §5), posterised and dithered.
- **Skin**: one colour for the player's hands and for Gotchii, who is made from him (§4).
- **Sound**: five ambiences that can be mixed, a desk radio whose music is made up as it plays, the short sounds of what the hands do, and somebody's footsteps in the house every few minutes, all synthesised (§11).
- **Vision**: the world is authored in full colour and shown colour-deficient by default (§11).
- Vanilla JS modules, Vite, three.js 0.186 and, where it is chosen, PlayCanvas 2.25.0 as the engine that draws (§5.1). Bun 1.5 installs the packages (`bun.lock`) and runs every script, Vite included. No framework, no physics engine (a small simulation of its own for loose pieces: §8.3), no asset files.

**Toma is never shown and never described**, in any view (the owner, DESIGN.md part 52): only his two hands, to the wrist, in the skin of the player's setting. No body, hair, face, clothes,
shadow or silhouette, in no picture, text, icon, reflection, photo or sound. The player makes his own picture of him.

## 2. Run and verify

| Command | What it does |
| --- | --- |
| `bun run dev` | Vite on port 5210 (the owner's preview; agents do not start it) |
| `bun run build` | production build to `dist/`, with its version in the bundle and in `dist/version.json` (`vite.config.js`) |
| `bun scripts/icons.mjs` | draws the icon of the app, Gotchii's face, on a grid of 64, and writes it to `public/icons/` in every size that `index.html` and `public/manifest.json` name. With these two the game can be put on a home screen and runs there in a window of its own (`standalone`). There is no service worker: it needs the network, and §4 keeps it up to date |
| `bun run publish:site` | build, and upload to https://teratomagotchii.helpinghands.dev (`scripts/publish.sh`); open games then reload themselves (§4) |
| `bun run check` | self-tests without a browser of the kept rig and finger maths (`scripts/rig-selftest.mjs`, `scripts/control-selftest.mjs`) |
| `bun run smoke [options]` | headless load on its own Vite server and free port, console-error check, screenshot under `shots/` |
| `bun run check:all [names] [--jobs n]` | every check, one after another or n side by side, and a table of how each went with its time (`scripts/run-checks.mjs`, below) |
| `bun scripts/check-integration.mjs --part story,near` | these parts of the integration check; its parts are listed at its top. Without `--part`, all of them |
| `scripts/sweep.sh` | every check on the released main, in a worktree of its own; `scripts/land.sh` starts it (below) |

`scripts/smoke.mjs` options: `--only a,b` (load these packages for real and stub all others),
`--stub a,b` (stub these), `--query "k=v&k=v"`, `--size 1280x800`, `--eval "<js>"` (repeatable; the
body of `async (game) => { … }`, its return value is printed as JSON, a throw or a `false` fails the
run), `--shot <name>` (writes `shots/<name>.png`, default `smoke`). It always loads with `paused=1`.
Exit code 1 on any page error, console error, or failed eval. With every package real it then draws a frame in both renderers, with
each thing outlined and with every switch of the rendering menu: a change that breaks the stable renderer (§15) fails here. Package checks are scripts named
`scripts/check-<key>.mjs` built on `scripts/lib/harness.mjs`:

```js
const h = await launch({ only: ['gotchii'], query: '', size: [1280, 800] });
await h.game((game) => game.time.advance(2));   // runs in the page; returns JSON
await h.shot('gotchii-idle');                    // shots/gotchii-idle.png
await h.close();                                 // throws if h.errors.length
```

**Near the change, then everything once.** A track runs the checks near its change and the part of the integration check it touches
(CLAUDE.md, "Checks"). Everything runs after the release: `scripts/land.sh` starts `scripts/sweep.sh`, which runs `check:all` on main in the
worktree `teratomagotchii-wt/sweep`, at a low priority, one sweep at a time, always the newest release. `.git/sweep/log` of the main checkout has a line for each,
"ok" or "FAIL" with the names, `<commit>.md` the table, `<commit>/` what the failed checks printed. A failure is repaired by a release of its own.

**`bun run check:all`** runs the self-tests (`rig`, `control`), the build, the smoke test, then every `scripts/check-*.mjs`, found by its name, so a new check joins by
being there; each part of the integration check counts as one, and `check-time` runs with its minute and a half of real time. `bun run check:all ball smoke` runs these only. What fails runs once more at the end, alone, since other tracks load the
machine; the table says "pass", "pass, 2nd run" or "FAIL" (both times). The output of each is in `shots/checks/<name>.log`, of a second
run in `<name>.2.log`. Exit code 1 when a check failed twice. One that runs longer than 30 minutes (`TTG_CHECK_LIMIT=<minutes>` for another limit; what
the harness waits for the machine does not count) is stopped with its browser, counts as failed, "FAIL, timed out", and the next one starts. A check must therefore end with an exit code other than 0 when it fails.
The self-tests that time the finger maths take the fastest of twenty runs: what other work on the machine adds is not in it.

**Package keys and stubs.** Eight packages plug into the shell: `scene`, `look`, `controls`,
`gotchii`, `objects`, `vision`, `sound`, `hud`. Each has an entry module (§12) and a permanent minimal stub
`src/stubs/<key>.js` exporting the same factory. The foundation creates every entry module as a
one-line re-export of its stub; the package overwrites it. `src/main.js` loads every package with a
dynamic `import()`; the URL parameter `stub=a,b` (or `only=a,b`) swaps in stubs; an entry that
fails to load or whose factory throws is logged as `[ttg] package <key> failed` (a console error)
and replaced by its stub, so one broken file never blanks the page. `game.loaded[key]` is
`'real' | 'stub' | 'fallback'`. Stubs are never edited by packages. The harness fails when a key
named in `only` is not loaded `'real'`. Package checks always use `only`: a full real load is for
the integration pass.

URL parameters: `lang=en|fr`, `vision=<id>`, `mode=left|right|both`, `hud=1` (debug panel open),
`px=1..6` (the pixel density: 2, 3, 4, 6, 9 and, `px=6`, 1 CSS px per pixel), `renderer=classic|stable` (and its options, §15), `engine=three|playcanvas` (what draws the views `3d` and `real`, §5.1), `body=own|shared` and `detail=low|medium|high` (which body the 3D draws Gotchii with, and how fine, §9.1), `skin=<preset id>` or `skin=e2c4a0` (hex without #),
`lamp=0|1` (the desk lamp dark or lit), `bulb=0|1` (the bulb on the ceiling), `daylight=0|1` (whether the daylight comes in), `nightstand=0|1` (the lamp beside the bed), `clock=2026-12-23T06:10` (the date and time the game's clock starts from; local without a zone; §4), `update=0|1` (auto-update),
`grid=0|1` (the placement grid drawn, for debugging), `near=0|1` (the near view, §10.7), `sound=rain,fan`, `radio=0|1`, `station=<id>`, `dial=0.5`, `radiovolume=0.6` (the desk radio), `closeup=<id>` (a close-up open at the start, §10.2), `look=left|right` (the side the view is turned to at the start, §10), `temperature=24` (of the room, °C, §10.1), `scene=<id>` (the place the game starts at, over the saved one: `Toma goes to` it, §10), `flashlight=0|1`, `figure=rabbit|dog|cat` (the shadow puppet, §9.7), `pillow=up` (it stands on its edge, §9.7), `musicbox=stopped` (wound, its crank stopped, §9.7), `tucked=1` (the blanket is tucked in as soon as it is around him, §9.7), `handfan=0|1` (§9.9), `telly=0|1` (the small TV by the rug, §10.5), `spawn=<object ids>` (objects to try on the desk, §9.5), `effects=0|1` (the sound effects), `footsteps=0|1` (somebody walks around the house), `volume=0.5`, `fresh=1` (start anew, below), `paused=1`, `stub=`, `only=`, `story=example|bedtime` (a story to begin with, when the saved game has none, §16), `hair=<words>` (Gotchii's hair at the start, over the saved one, §9.12), `folder=1…4`, `tattoo=<design>` (the folder of tattoos open, or one of them in the hand, TATTOOS.md part 8), `condition=<step>` or `condition=hunger:lot,dirt:none` (how Gotchii is at the start, over the saved game, in every view: `well`, `little`, `neglected`, `bad`; each state `none`, `some`, `lot`; a step and then what differs works too). Settings (language, vision, mode, density,
skin, daylight, sound, effects, footsteps, volume, radio volume, auto-update, grid, renderer, engine, dither, fine, texels, `views`, `mute`) persist in `localStorage` under `ttg:settings`; URL parameters win and are not stored. What a browser has stored under a name that is not in `DEFAULTS` (`core/settings.js`) is dropped: a new setting has its line there.
Keys of `settings.get`: `lang` (default `en`), `vision` (`toma`), `mode` (`right`), `density`
(step index 0..5, default 1), `skin` (a preset id or `#rrggbb`, default `beige`), `daylight` (default true), `sound` (a list of
ambience ids, default empty), `effects` (default true), `footsteps` (default true), `volume` (0..1, default 0.6), `radiovolume` (how loud the desk radio is set, 0..1; undefined until it is turned: 0.6), `autoUpdate` (default true), `grid` (default false), `near` (default true: §10.7), `renderer` (default `stable`), `engine` (default `three`: §5.1), `body` (default `own`) and `detail` (default `medium`: §9.1), `dither`, `fine` (default true), `texels` (a list of `objects`, `hands`, `gotchii`, default empty: §15) (all stored by `set`), and the session-only `hud`, `paused`, `fresh` (booleans), `lamp`, `bulb`, `nightstand`, `telly`, `temperature`, `radio` (what the address says of them: the game takes it at the start and keeps it; `settings.asked(key)` is the address's word alone), `station`, `dial` (what the address says of the radio, else undefined: the station of either is the game's from then on), `closeup` (an id, or undefined), `look` (a name, or undefined), `scene` (an id, or undefined), `clock` (a Date, or undefined), `spawn` (a list, or undefined), `story` (a name, or undefined), `stub`, `only`
(lists). The value is returned as found (a URL can hold anything): the owner of a key checks it.
`set` replaces the URL's value for the session; `settings.defaultOf(key)` is what a reset goes back to.
The state of the game itself (Gotchii, the objects, the scene) is in the browser's database (`game.store`, §4), not in the settings.

Of the views (VIEWS.md part 8): `view=told` or `view=told,top` (the views of the page: `told`, `3d`, `top`, `lcd`, `real`, `editor`, `museum`, `zoo`; over the stored setting `views`, default `['3d']`), `mute=0|1` (the flat views silent; setting
`mute`, default false), `first=slumps|rises|spreads|round` (the view `3d` takes it too, with `body=shared`: it goes before the body of the game, which stays), `light=room|lamp|day|behind` (`room`: at his place in the room, in its own light; the others: alone on the simple desk), `graphics=low|medium|high|lowest`, `ppi=`, `models=`, `textures=`, `on=`, `off=`, `adjusts=0` (how fine the view `real` is, BODY.md 7.5; without them the preset Low, on every device), `quality=full|middle|light` (the view `real` alone, for benches and checks; `scene=<place>` holds there too; what is chosen there is in its own record `ttg:real`, which the address goes before: BODY.md 7.2), and, not stored, `fast=1` (nothing animated in them), `pane=<n>` (this page is a pane of the one above it; the host writes it), `link=1` (the game of the terminal that serves the page, `bun scripts/tell.mjs --serve`; VIEWS.md part 9).
Without an address, a story is begun from the page menu (key O; in the 3D also the ☰ at the end of the bar).

`launch({ view: 'told' })` opens other views than the 3D and waits for them; `h.ttg(fn, arg)` then runs in the page with `window.__ttg`, and `h.ready()` waits again after a reload.

`launch({ places: true })` puts two places that only the checks have beside the desk, on the bed and on the rug (`scripts/lib/places.js`, in the place of `src/scene/defs/index.js`, dev server only).

`launch({ near: true })` has the near view (§10.7) as a player has it. Without it the setting is off by default (dev server only), because most checks point at places of the wide view with a tool in the hand; `TTG_NEAR=1` puts it on for a whole run.

`launch({ phone: true })` is a touch screen: no mouse and no hover. Fingers are sent with `Input.dispatchTouchEvent`, as `scripts/check-phone.mjs` does, which goes through the game at
390x844 and 844x390 and tries the controls alone at six more sizes. **A new control, menu or panel joins its `buried` and `outside` by being in `#hud`**: a finger has to get at it, and all of it has to be on the screen.

**The view `real` is opened at its lowest graphics** (`graphics=lowest`: half the spots, nothing costly) unless the query says how fine it is to be (`graphics=`, `quality=`, `ppi=`, `models=`, `textures=`, `on=`, `off=`).
What a check asks of a finer level (its budget, one switch, the glass of the mirror) is asked there once, with one shape at one place; pictures and benches name their level. `launch({ asPlayer: true })` begins as for a player, for the checks of that beginning itself. `launch({ view: 'told', withEngine: true })` has three.js loaded, for a check that makes a stage or a room by itself.

A check that waits for silence starts with `footsteps=0`, or a walk may come into it.
Each `launch` of the harness has its own empty browser storage, so a check inherits nothing from another run; a check that
wants what was saved reloads its page. The device's clock in the page says 2026-12-23 22:30, local time, when the browser starts
(`deviceTime` of `launch` for another one): at night no daylight comes in, so a check reads the same light at any hour. `TTG_RENDERER=classic bun scripts/check-….mjs` runs a check with that renderer as the default (reloads included, dev server only: a build is never listened in on, which would switch the browser's cache off).
A check that reads the picture uses `game.debug.pixels()` or `colorAt()` (§13), not the canvas: in the stable renderer the canvas has one pixel per CSS px.
Those that look into the classic passes themselves (`check-look`, `check-lamp`, `check-outline`) ask for `renderer=classic`. A check that needs a real build and its releases gives `launch` the `url` of
`serveSite()` (`scripts/lib/site.mjs`), which serves one with the live site's cache headers and builds the next one with `release()`; `isKept` has the browser and a cache on the way keep `version.json`, `asked` has the headers it was asked for with. `fresh=1` boots without loading the game state; it counts once: the parameter
then leaves the address, what is played from there replaces the saved state, and the next reload finds it.

## 3. Conventions

- **World units are centimetres.** +X right, +Y up, −Z away from the player. The table top is the
  plane y = 0; Gotchii's home is the origin.
- **Camera**: one `THREE.PerspectiveCamera`, vertical fov 52°, near 1, far 400, at (0, 36, 44)
  looking at (0, 4, −4) for the desk scene (Gotchii about the middle, room below him for the
  hands, the head of the desk lamp above him, clear of the HUD's bar); a narrow window widens the fov (§10). The player never moves it; only scene code does.
- **Hand frame** (kept from Hands, `src/rig/spec.js`): units `u`, origin at the wrist centre, +Y to
  the fingertips, +X to the pinky, +Z out of the back of the hand. The rig is a right hand. One u is
  0.16 cm (`CONFIG.handScale`): the palm is 9.6 cm wide.
- **Pose format** (kept): `{ id, root: [pitch, yaw, roll], joints: { <joint>: [flex, spread, twist] },
  hotspot: <marker> }`, degrees. `root` turns the hand about world X, then Y, then Z. With
  `root: [0, 0, 0]` the fingertips point up and the back of the hand faces the player; `[-80, 0, 0]`
  lays the hand flat, fingers pointing into the scene, back up. Poses are authored for the right
  hand; the left hand is the mirror image.
- **Left hand**: the rig hangs under a group with `scale.x = -1` placed at the world origin (mirror
  across the world YZ plane). `Hand` hides this: its API takes and returns true world coordinates.
- **Layers** (`src/render/layers.js`): `WORLD_LAYER = 0` (room, objects, Gotchii), `HANDS_LAYER = 1`
  (the hands), `MARK_LAYER = 2` (what gets the outline, only while its silhouette is drawn), `CLOSEUP_LAYER = 3` (an open close-up, §10.2). Everything lives in one `THREE.Scene`, `game.world`.
- **Colours** are authored as sRGB hex strings. Shared named colours are in `src/palette.js`. Colour
  uniforms of a look chunk work on display colour: make them with `displayColor(hex)` (`src/render/displayColor.js`); a
  plain `new THREE.Color(hex)` is linear.
- **Identifiers**: `gotchii`, `toma`; storage and log prefix `ttg`. Text never hard-coded: `t(key)`.
- **Tunable numbers** live in data: `src/config.js` (shell, hands, pixels), `src/gotchii/careConfig.js`
  (care), `src/objects/defs.js` (objects), `src/scene/defs/desk.js` (scene), `src/vision/modes.js`.

## 4. Boot, the `game` context and the frame

`index.html` loads `src/host/index.js`, which makes the settings, the store and the link (VIEWS.md part 8) and mounts the view; for the 3D, `src/views/three/index.js` makes `#view` and `#hud`
and calls `start({ canvas, link, page, settings, store, isNew, updater, updates })` of `src/main.js`. That builds one object, `game`, passes it to every factory and exposes it as
`window.__game`. Fields, in creation order:

| Field | Module | What |
| --- | --- | --- |
| `config`, `settings` | `src/config.js`, `src/core/settings.js` | constants; `settings.get(key)`, `settings.set(key, value)` |
| `store` | `src/core/store.js` | the saved game state, below |
| `events` | `src/core/events.js` | `on(name, fn) → off()`, `emit(name, payload)` |
| `clock` | `src/core/clock.js` | the game's date and time, below |
| `time` | `src/core/time.js` | `now`, `paused`, `pause()`, `resume()`, `advance(seconds, step = 1/60)` |
| `reset` | `src/core/reset.js` | `gotchii()`, `scene()`: the player's two resets, below |
| `link`, `page` | `src/host/` | the game itself and what the views share (VIEWS.md parts 7.2 and 7.3): the lamp, the bulb, the radio, the act and what is said are the game's; `isNew`: whether it had no save |
| `say`, `follow` | `src/views/three/say.js`, `follow.js` | what is done here, said to the game (`say.flush()`: now, before the game is asked something); what the game says, shown here. No package calls the game itself |
| `props` | `src/views/three/props.js` | every thing that a hand takes in the text too (`PROPS`): what a hand does with it as sentences, and who holds each, at which place it lies, wet or full, as the game has it: `mayTake(it, sides)`, `soak(share)`, `hear(turn)`, `update()` |
| `tools` | `src/views/three/tools.js` | how the hand fan, the comb, the markers, the paper and the photos are, as the game has it, and said when a hand of the room changes it. Such a thing has `setting()` (null: laid down just now) and `set(to)` |
| `bed` | `src/views/three/bed.js` | the blanket on Gotchii and its two ends, as the game has them, and said when a hand or the picture changes them |
| `desk` | `src/views/three/desk.js` | what a hand does to Gotchii, as sentences (VIEWS.md part 5.3), and how he is, as the game has it: `follow(turn)`, `anew()` |
| `places` | `src/views/three/places.js` | `go(id, options)`: `Toma goes to <Place>.`; `follow(state)`: the cut to where he is; `settled()` (§10) |
| `updater` | `src/core/updater.js` | `version`, `on`, `set(on)`, `check()`, `watch(window)`: auto-update, below |
| `i18n` | `src/i18n/i18n.js` | `t(key, vars)`, `date(date, options)` (a date in words, options as for `toLocaleDateString`; in French the first of a month is "1er"), `lang`, `langs`, `setLang(lang)` |
| `skin` | `src/core/skin.js` | the one skin colour, below |
| `world`, `camera` | main | the `THREE.Scene` and the camera |
| `pipeline` | `src/render/Pipeline.js` | §5 |
| `pointer` | `src/core/pointer.js` | §7.1 |
| `interactables` | `src/world/interactables.js` | §8 |
| `placement` | `src/world/placement.js` | where things rest: the grid, §8.1 |
| `slots` | `src/world/slots.js` | places in relation to another thing, §8.2 |
| `grid` | `src/world/grid.js` | the grid drawn, for debugging: `on`, `set(on)` (persists), `update()`, §8.1 |
| `handLook` | package `look` | §6.3 |
| `hands` | `src/hands/Hand.js` | `{ left, right }`, §6.1 |
| `room` | `src/room/index.js` | the one bedroom: its model, wall spots and lights, §10.1 |
| `scenes` | package `scene` | §10 |
| `gotchii` | package `gotchii` | §9 |
| `objects` | package `objects` | §9.4 |
| `controls` | package `controls` | §7 |
| `vision` | package `vision` | §11 |
| `sound` | package `sound` | §11 |
| `hud` | package `hud` | §11 |
| `closeups` | `src/closeups/index.js` | one object from close by, §10.2 |
| `near` | `src/near/index.js` | the camera near Gotchii while he is worked on, §10.7 |
| `debug`, `state()`, `ready`, `loaded` | `src/core/debug.js` | §13 |

A factory may read the fields created before it. Anything created after it is read lazily (inside
`update` or a callback), never in the factory body. After all factories, main calls
`pipeline.compile({ scene: scenes.chunk, hand: handLook.chunk, vision: vision.chunk })`.

`debug`, `state()`, `loaded` and `ready` are installed first (so a broken boot can be read), and
`time.frame(dt)` is the loop's own entry (main only). The `scene` event of the first scene fires
before the later packages exist: they read `game.scenes.current` instead.

**Skin** (`src/core/skin.js`). One colour drives the player's hands and Gotchii's skin.

```js
skin.tones     // presets [{ id, hex }], in order: beige '#e2c4a0' (default), porcelain '#f3dccb', sand '#d9ad82',
               //   honey '#c68f5f', chestnut '#9a623d', umber '#6e4229', ebony '#4a2c1e', pink '#e58f98'
skin.tone      // a preset's id, or 'custom'
skin.hex       // the base colour, '#rrggbb'
skin.set(idOrHex)   // a preset's id or any '#rrggbb'; anything else is ignored; persists; emits 'skin'
skin.shades    // { base, light, dark, deep } hex, from the base: light toward white; dark and deep darker and a little redder
```

Whoever shows skin reads `skin.shades` when it is built and again on every `skin` event: the three tones
of the hands (§6.3) and everything of Gotchii that is skin (`src/gotchii/skinTones.js`). His shifts from
cute to gross start from the picked base and blend it toward stain colours, with a second set for dark skins,
where dirt shows as a pale crust. On him alone, a dark base is lifted, because the scene's light
leaves him darker than the hands. No skin or hand colour is in `src/palette.js`.

**The clock** (`src/core/clock.js`). The date and time in the game, not to be confused with `game.time` (the seconds of the frame loop).

```js
clock.now()               // a Date of its own, to the minute: changing it changes nothing
clock.set(date)           // a valid Date, or it throws
clock.setTime(hours, minutes = 0)   // the same day at another time
clock.period()            // 'night' (22 h to 5 h), 'dawn' (5), 'morning' (7), 'noon' (11), 'afternoon' (14), 'dusk' (17), 'evening' (19)
clock.periods             // [{ id, from: hour, at: [hours, minutes] }] from dawn to night; `at`: where a jump to it goes
clock.isDevice            // whether it is the device's own time
clock.reset()             // back to the device's date and time
```

It only reads the game's own clock (`link.state.time`, VIEWS.md part 5.1), which every view shows; `set`, `setTime` and `reset` ask the game (`link.control('set', …)`), and over a terminal the answer
comes later. Without a story that clock runs at real speed, by a pulse of the host every 15 s, keeps the distance from the device's that it was given, and goes on while the game is
closed; with `paused=1` nothing pulses, and a check says `link.control('pulse', 60)`. It is saved with the game (record `game`). `clock=…` in the address sets it. Its texts are the strings `time.*` (§11).

**Saved state** (`src/core/store.js`). What the player changed in the game is kept in IndexedDB (database `ttg`, table
`state`, one record `{ key, version, data }` per part) and is back before the first frame after a reload.

```js
store.register(key, { version, save(), load(data) })
              // save() → plain data; it runs while the player plays, so it changes nothing in the game
              // load(data): throws on what it does not know, before it changes anything; then sets the state at once, without events or animation
store.save()  // write what changed now; resolves once it is in the database
store.peek(key, version)   // what is saved under a key, before anything is registered: its data, or null (none, another version, fresh=1)
store.restore()   // whoever starts the game only (main; the host without the 3D): after all factories, before the first frame; loads in the order of registration
```

**The rule: a package that owns game state registers it**, at the end of its factory. A change of the shape of the data
takes a new `version`. A record of another version, or one that `load` refuses, is ignored: that part starts as new, with a
console warning. So does the whole game without a database (a private window, or one that does not answer within 3 s).
Stubs register nothing.

It is written once a second when something changed, and when the page is hidden or left. Time away does not count, except for the clock: everything else
goes on from where it was left. With two tabs open, the last one to write wins.

| What | Where |
| --- | --- |
| `gotchii`: the four care states, `wet`, inside-out, asleep, where he sits (`at`, the place, and there on the table, or `slot`: on the pillow; at another place than the game has him now he is at its spawn) | database |
| `objects`: what the game has no word for: where a candy, a note or what lies untouched at a place not its own is (where the things of the game lie, wet, full and in whose hand are in the record `game`: VIEWS.md part 6.5); which ones are tried on the desk (§9.5); `at`, that place, and `elsewhere`, the same for the things of the other places, by place; `carried` on one that lies at a place that is not its own (§9.4) | database |
| `game`: the game of the text, where Toma is, the lamp, the bulb, the radio on or off and its station, the story and its act among it (VIEWS.md part 4.6); the host writes it | database |
| `three`: what the 3D and the game last agreed on (VIEWS.md part 8) | database |
| language, vision, mode, density, skin, daylight, ambiences, effects on or off, footsteps on or off, volume, auto-update, grid shown | settings (`localStorage`, §2) |
| the hands and what they hold, an open close-up, looks and cuts, drips, the debug panel | nowhere |

What is held is saved as lying at the free place nearest to where it is, what is falling as lying where it goes. What is loaded goes through
placement (§8.1), so a save in which things lie on each other is sorted out; a slot that is unknown, shut or taken means the nearest free place. A thing that was never moved is saved
as such, and starts from the scene's spawn, which depends on the shape of the window.

**A saved game never keeps the page from starting.** A thing that cannot be brought back as it was saved, or that the picture cannot show as the game has it (`src/views/three/props.js`), goes to its own place, in the game too, with a
console warning; and a part of the 3D that fails as it is joined to the game leaves the picture as it was built.

**Resets** (`src/core/reset.js`; the HUD's Reset menu, §11). Each asks the game (`link.control('reset', …)`); what is listed here is `reset.show`, which follows whoever asked, "Start over" of
the page menu in another view too. Each acts at once and saves.

- `reset.gotchii()`: `gotchii.reset()`. Fresh, dry, right side out, awake, at his spawn; things that lie there move to the nearest free place.
- `reset.scene()`: `closeups.reset()` (an open one closes at once), `objects.reset()`, `scenes.reset()`, `sound.reset()`; the clock is the game's, and back by then. Every object of the current place back where it was at the start in its first state, also one that was carried to another place; what was carried here goes home (§9.4). Those of the other places stay as they were left, for the game too (`leftElsewhere` in `src/game/core.js`)
  (the hands let them go), the room's lights lit, the daylight let in, its temperature back at 20 °C, the small TV off (from the rug: it is a thing of that place), nobody at the door and the notes gone (those of this place, §10.5), the device's date and time, the view to the front, all ambiences off, the radio off, at its first station and its first volume, the effects and the footsteps on, the default volume. Without a story the current scene stays; with one, all this is done to it and then Toma goes to the place where the story begins, whose things lie as they were left. Gotchii stays as well, unless he sits on one of those places: then he goes back to his (`gotchii.goHome()`), as he is.
- Neither touches language, vision, mode, density, skin, auto-update or the drawn grid.

**The rule: what a package adds to its state joins its `reset()`**, and a new package that is part of the scene is called from
`reset.scene()`. That holds for everything that sounds: a later switch or source goes back to its default in
`sound.reset()`, or in its own package's `reset()` called there.

**Auto-update** (`src/core/updater.js`). An open game reloads itself when a new version is released. There is one updater per page, the host's; the 3D gets it as `game.updater`, and passes its news on as the event `update`.

```js
updater.version    // '<commit>-<time of the build>', a new one for every build; 'dev' on the dev server
updater.on         // the `autoUpdate` setting; updater.set(on) stores it, and asks at once when it is switched on
updater.check()    // ask now
updater.watch(w)   // a window that is played in: the page itself, and each pane (src/host/index.js)
```

- `vite.config.js` makes one version per build, puts it in the bundle (`__VERSION__`) and in `version.json` next to `index.html`.
- The game asks for that file, past every cache, every 30 s (`CONFIG.update.every`) and when the tab shows again. Anything
  but a JSON `version` text (no network, a missing file, for which the site answers with `index.html`) means nothing is known, and nothing happens.
- Another version than the one that runs: once the hand is at rest, `update` is emitted, the HUD shows "Updating…" for `CONFIG.update.notice`,
  `store.save()`, `location.reload()`. What is in the hand is still in it then, as after any reload; a water tattoo that is not on him yet is back in the folder.
- **A reload never breaks off a stroke.** The hand is at rest when no pointer and no key has been down in any watched window for `CONFIG.update.rest`
  (what a stroke began is over by then, and in the game). A press under the notice is waited for in the same way, with the notice still there; there is no longest wait. A page out of sight is at rest.
- While a view says `midway` (something is half done that a reload would throw away: a tattoo half on him), nothing must have been pressed for
  `CONFIG.update.midway`, two minutes, instead.
- A plain reload gets the new files: the site sends `index.html` with `Cache-Control: no-cache`, so the browser asks for
  it again, and it names assets whose names change with their content. `scripts/publish.sh` puts the assets in place first,
  then `index.html`, then `version.json`, and takes the old files away last.
- A tab reloads once at most for a given version (noted in `sessionStorage`, `ttg:update`); where that cannot be noted, it does not reload.
- It never acts on the dev server, so neither in the checks, except those that load a build.

**Frame order** (`dt` in seconds, clamped to 1/20; 0 while paused):

1. `controls.update(dt)`: sample the hand sources, decide verbs, set each hand's aim and pose.
2. `hands.left.update(dt)`, `hands.right.update(dt)`: follow, blend the pose, skin, say where it ends at the wrist.
3. `controls.lateUpdate(dt)`: keep the hands out of things (§7.5), move held interactables onto the grip frames, call `onHeld`.
4. `closeups.update(dt)`, then with the room's view of the camera (§10.2): `objects.update(dt)`, `gotchii.update(dt)`, the contact shadows (`src/world/shadows.js`), the outline's targets (`src/world/outline.js`), the drawn grid (`src/world/grid.js`), `scenes.update(dt)`, `near.update(dt)` (the only one after the scene that moves the camera, §10.7), `vision.update(dt)`, `sound.update(dt)`. Then what was done in the frame is said to the game: `desk.update(dt)` the deeds, `say.update(dt)` the reports, `story.update(dt)`. Last `hud.update(dt)`.
5. `pipeline.render()`.

`time.advance(s)` runs steps 1–4 `s / step` times, then renders once (deterministic checks). Every
package object has `update(dt)`; `lateUpdate` exists on `controls` only.

**Events** (all on `game.events`; payloads are plain objects):

| Name | Payload | Emitted by |
| --- | --- | --- |
| `pointerdown`, `pointermove`, `pointerup` | `{ x, y, nx, ny, pointerId, pointerType, button }` | pointer |
| `rightclick` | the same; the right button went down | pointer |
| `wheel` | `{ deltaX, deltaY }` | pointer |
| `lang` | `{ lang }` | i18n |
| `pixel` | `{ step, size }` | pipeline |
| `skin` | `{ tone, hex, shades }` | skin |
| `clock` | `{ now, period, set }`: the clock was set (`set: true`), or a new minute of the game began | clock |
| `light` | `{ name, on }`: a light of the room (`bulb`, `lamp`, `daylight`, `nightstand`) was switched | room |
| `daylight` | `room.daylight`, after it followed the clock | room |
| `lightning` | `{ near, after }`: a lightning at the window, how near (0..1), and in how many seconds its thunder is due | room |
| `lamp` | `{ on }`: the same for the desk lamp alone, right after its `light` | room |
| `temperature` | `{ celsius }`: the room's temperature changed | room |
| `telly` | `{ on }`: the small TV by the rug was switched, by a hand or a reset | room |
| `footsteps` | `{ walk }`: somebody sets out through the house and is heard; `walk` as `drawWalk` made it up (§11) | sound |
| `radio` | `{ on, station, dial, volume }` | sound |
| `sound` | `{ active, effects, footsteps, volume }` (footsteps: on or off) | sound |
| `scene:leave` | `{ id, to }`: in the dark of a cut to another place, before anything there changes; the hands hold only what goes along (§10) | scenes |
| `scene` | `{ id }`: the place is shown from here on (also after a cut to the same one) | scenes |
| `mode` | `{ mode, forced, reason }` | controls |
| `bar` | none: a menu of the bar, or its drawer in a compact window, opens | hud |
| `grab`, `release` | `{ id, sides }` (`sides`: `['left']`, `['right']` or both) | controls |
| `land` | `{ id, speed }`: let go before, now on the table; `speed` in cm/s, 0 when Gotchii was let go right on it | objects, gotchii |
| `dip` | `{ id, into, dipped, speed }`: the tip of the tool `id` went into the content of the container `into`, or came out of it; its speed in cm/s | objects |
| `refuse` | `{ id, side, why }`: `busy` (it takes a hand that is not free), `full` (no free place to put it down) | controls |
| `made`, `unmade` | `{ id }`: a thing that another one makes (a photo) is there from now on, or is gone for good | objects |
| `home` | `{ id, nameKey, to }`: a thing carried here found no room and went back by itself to its own place `to`; not when a reset of the player sends it there | objects |
| `touch` | `{ id, verb: 'poke' \| 'stroke' \| 'press', side }` | controls |
| `care` | `{ kind, amount, tool, speed }`: each frame while a tool works on him, and once when he eats; `speed` as given to `applyCare` | gotchii |
| `offer` | `{ kind: 'feed', tool }`: a spoonful is at his mouth; whether he has it the game says | gotchii |
| `vain` | `{ kind, tool }`: a tool on him that can do nothing now, each frame: dry, empty, or he is inside out | objects, gotchii |
| `washed` | `{ at: [azimuth, elevation] }`, degrees on the globe of his body: where the sponge is on him, each frame that it washes (TATTOOS.md part 6) | gotchii |
| `flip:ask` | `{}`: the primary action with him in both hands; whether he turns the game says | gotchii |
| `care:set` | `{ hunger, … }`: `setCare` set these, without a deed | gotchii |
| `felt` | `{ how: 'poke' }`, `{ how: 'stroke', speed }` (cm/s), `{ how: 'press' }`, `{ how: 'squeeze', strength }` (0..1, held in two hands): what a hand does to him, each frame while it goes on (a poke: once). Also `{ how: 'bump' \| 'bounce', strength }`: a thing hit him, softly or hard; `{ how: 'roll', speed }`: he rolls over the table, each frame; `{ how: 'startle' }`, `{ how: 'tucked' }` (once, §9.7), `{ how: 'squash' }`, `{ how: 'spring', strength }`, `{ how: 'warm' }` (each frame), `{ how: 'play', strength }` (each frame while something is wiggled at him, once when he answers), `{ how: 'sulk' }`: what the objects of the bed do to him (§9.7); `{ how: 'dazzle' }`: a flash in his eyes (§9.8); `{ how: 'mist', strength }`: a puff of spray, `{ how: 'blow', strength }`: wind, each frame, `{ how: 'burn' }`: the sun through a glass (§9.9); `{ how: 'freeze' }`, `{ how: 'doze' }`: a hat over his eyes, `{ how: 'snag' }`: the comb catches (§9.11); `{ how: 'tickle' }`, `{ how: 'cold' }`, `{ how: 'sprout' }`, `{ how: 'shed' }`: the razor on bare skin, a dab of cream, hair that comes of it, hair that is off for good (§9.12) | gotchii |
| `blow` | `{ id, strength }`: the fan runs, each frame (§9.9) | objects |
| `scorch` | `{ id, on }`: the glass burns the thing `on`, each frame (§9.9) | objects |
| `shave` | `{ id, strength }`: the razor runs, each frame; `strength` 0..1: how much hair is in it (§9.12) | objects |
| `smear` | `{ id, speed }`: the tube rubs cream in, each frame (§9.12) | objects |
| `bounce` | `{ id, on, speed }`: a thing that moves by itself bounced on the table (`on: 'table'`, not the first touch: that is `land`) or off a thing | objects |
| `roll` | `{ id, speed }`: it rolls over the table, each frame | objects |
| `spill` | `{ id, count }`: that many pieces are about to fall out of it (§9.10) | objects |
| `draw` | `{ id, on, speed }`: the pen `id` draws on the thing `on`, each frame (on Gotchii it is `care`, kind `draw`) | objects |
| `act` | `{ id, what }`: a held thing did something of its own: `cap` (the next marker), `sheet` (a new sheet), `press` (a button of a controller, with `by`: `player` or `gotchii`), `talk` (the rabbit), `shutter`, `eject`, `empty` (the camera), `shake`, `tear`, `stick`, `peel` (a photo, §9.8), `wind` (a tooth of the music box's ratchet), `stop` and `go` (a finger on its crank), `figure` (`figure`: its id, the next shadow puppet), `rabbit`, `dog`, `cat` (it talks; id `blanket`), `stand`, `lay` (the pillow, on its edge and flat), `puppet`, `bare`, `say`, `nibble` (the sock on a hand, §9.11), `tuck` (`side`: the player's `left` or `right`), `loose` (the blanket), `note` with `{ midi, loud, muffled }`, `on` and `off` (the flashlight, the fan), `spray` (the mister), `flutter` (paper or a photo in the wind), `found` (the magnifying glass), `shake`, `chime` (the snow globe, §9.9), `on`, `down`, `tuck`, `off` (what he wears, §9.11), `style` (the comb), `snip` (the scissors), `cut` (the hat), `sweep` (`tufts`: cut hair is wiped off the table), `mist`, `perk` (`plant`: the geranium is sprayed, has water again, §10.6) | objects |
| `flip` | `{ flipped }` | gotchii |
| `turn` | `{ flipped, at }`: each frame of the turn, `at` up to 1, its end; not when a reset ends it | gotchii |
| `update` | `{ version }`: the page is about to reload for it | updater |
| `vision` | `{ mode }` | vision |
| `renderer` | `{ id }` | pipeline (§15) |
| `closeup:open`, `closeup:close` | `{ id }`; closed: the panel is gone and the hands are back in the room | closeups |
| `closeup:use` | `{ id, part, how: 'press' \| 'tick', what }`: a part was pressed (`what`: what its `press` returned), or one that turns went past a notch | closeups |
| `near` | `{ on }`: the camera goes near Gotchii, or back (§10.7) | near |

**Keys**: `C` the menu "Hair and tattoos", and `1` to `6` its entries while it is open; in the folder of tattoos `1` to `4`, `←` and `→` its pages; while one is put on him `R` and `Shift+R` turn it, `Enter` goes on and `Esc` puts it back (TATTOOS.md part 8); `1` `2` `3` modes, `Tab` cycle mode, `F` or `Space` action, `Q` put down (controls);
`V` cycle vision, `P` cycle pixel density, `R` reset menu, `E` the menu of his condition, and while it is open `1` to `4` its steps, `5` to `8` the next level of hunger, dirt, tangles and fatigue, `G` the next place and `Shift+G` the one before (while there are several, and not from a close-up), `L` switch language, `H` debug panel, `←` `→` look to that side (not from a close-up), `Esc` close a popover (hud). While a close-up is open, `Esc` closes it (an open popover goes first), `←` `→` go from part to part,
`↑` `↓` turn or press the part (or go a row up or down, on the calendar), and `F` or `Space` act on it (closeups, §10.2). `T` opens and closes Toma's window while there is a story with a Line, and a focused button of the story takes `Tab`, `Space`, `Enter` and `Esc` (story, §16). Near Gotchii `←` `→` go around him and `Esc` steps back (near, §10.7). No other package binds keys. `B` is free in the 3D (the view from above and the device have a `B` of their own, VIEWS.md).
**Right click** on the scene: cycle mode, as `Tab` (controls).

## 5. Render pipeline

`src/render/Pipeline.js` (foundation) owns the `WebGLRenderer`, three render targets and one
full-screen composite. The canvas fills the window and is shown with `image-rendering: pixelated`.

```
CSS size (w, h)
  res = floor(css / pixel.size)                 canvas drawing buffer = every target
pass 0  WORLD_LAYER → tBack + tBackDepth, seen by `pipeline.backdrop.camera`; only while a close-up is open (§10.2)
mirrors what each of `pipeline.mirrors` shows, into targets of its own (the glass, §10.4; a hand's shadow, §9.7); only while one is seen
pass 1  WORLD_LAYER (with a close-up open: CLOSEUP_LAYER) → tScene (RGBA8, linear) + tSceneDepth (DepthTexture)
pass 2  HANDS_LAYER → tHands (RGBA half-float, own depth buffer, cleared to 0)
pass 3  MARK_LAYER  → tMarks (RGBA half-float, own depth buffer, cleared to 0); only while a thing is outlined
pass 4  composite to the canvas: scene look → outline → hands over it → vision → fade
```

The hands and the world always have the same pixel size, on every device. It is one of six steps:
`CONFIG.pixel.steps = [2, 3, 4, 6, 9, 1]` CSS px per pixel, by default step index 1 (3 px). A step is kept by its index, so a new
one goes to the end of the list; the menus show them from small to large. Device pixel
ratio is ignored. All passes use the same camera and the same frame, so depths are comparable. The hands have
their own target because they keep their own depth buffer and data format.
`world.background` is drawn in the scene pass only. Shadow maps are off;
`src/world/shadows.js` draws a dark spot on the table under Gotchii, each object and each hand (not under a fixture), which
fades and grows with height.

**tHands contract** (written by the hand material, §6.3): `R` light 0..1 before toning, `G`
solidity (1 on the hand, falling to 0 across the wrist), `B` linear view depth in cm (the
material's depth bias included), `A` 0 where nothing was drawn, 1 on the left hand,
2 on the right one (a line separates the two hands where they touch), plus up to 0.4 for how much
of the desk lamp's light falls there (0.4: all of it). `B` also holds the
**lift**: the heel of the hand is drawn nearer than it is (1.8 cm at the wrist, 0.6
more per cm past it), so the table and what lies on it do not cut a low wrist in two.
The holes of a dissolving wrist count as covered, at the far end of the depth buffer.

**Depth between the two targets.** The composite reads the scene depth at each pixel and linearises
it. A hand pixel shows only if its depth (`B`) is not behind that scene depth plus 0.4 cm. So a hand
behind Gotchii is hidden, a finger in front of a held object shows, and Gotchii squeezed between two
hands hides the far fingers. Hand against hand is solved by the hands target's own depth buffer. Each
hand material has a `uDepthBias` (cm toward the camera, default 0) that the grab system may raise while
a hand holds something, so the fingers stay readable over the object.

**The outline** goes around what each hand would act on (`controls.target(side)`, §7.4): faint, one game
pixel wide. `src/world/outline.js` puts those things' `object3D`s in `pipeline.marked` each frame (two at most).
`src/render/Marks.js` draws each one whole, whatever hides it, with a material that writes `R` linear view
depth in cm and `A` which thing (1 or 2; 0 nothing), keeping the `side` of the thing's own materials, so it covers exactly
the pixels it covers in the scene. The composite then lines a pixel that is outside the thing and shares an
edge with a pixel of it that shows. A pixel on something more than 3 cm nearer than the thing is not lined. Between two
marked things that overlap, the nearer one's line shows. The line is a mix toward `CONFIG.outline.color` by
`CONFIG.outline.strength`, after `sceneLook` (it is not posterised or dithered) and before the hands, which
therefore always cover it, and the vision.

**Composite shader.** The foundation's shader provides, before the chunks:

```glsl
uniform sampler2D tScene, tSceneDepth, tHands, tMarks, tBack, tBackDepth;
uniform vec2 uRes;  uniform float uNear, uFar, uTime;
float bayer4(vec2 p);              // 4×4 ordered-dither threshold, 1/32..31/32, p in whole pixels
float luma(vec3 c);
vec4  handTexel(vec2 px);          // tHands at a pixel, vec4(0) outside the target
float sceneDepthAt(vec2 px);       // linear scene depth (cm) at a pixel; uFar where nothing is drawn
vec3  worldLook(vec2 px, float depth);   // tScene through sceneLook; past an open close-up, tBack through it, dimmed
```

`px` is in whole pixels from the bottom left, the same for the world and the hands (`floor(gl_FragCoord.xy)`). The shader is
GLSL 3 (`texelFetch`, `out`). The chunk tests the hand's depth itself (`handLook` gets `sceneDepth`).
Names already taken in the shader, besides the ones above: `toDisplay`, `outColor`,
`uFade`, `uFadeColor`, `uMarkColor`, `uMarkStrength`, `markTexel`, `markOutline`, `uBack`, `uBackDim`; the three chunks share one shader, so prefix your own helpers (`scene…`,
`hand…`, `vision…`). It calls three functions, each supplied by one package as a **look chunk**:

```glsl
vec3 sceneLook(vec3 color, vec2 px, float depth);          // package scene; color is display sRGB
vec4 handLook(vec2 px, float sceneDepth);                  // package look; rgb display sRGB, a = 0 or 1
vec3 visionLook(vec3 color);                               // package vision
```

`main()`: `c = worldLook(px, depth); if (markOutline(px, depth)) c = mix(c, uMarkColor, uMarkStrength); h = handLook(px, depth); c = mix(c, h.rgb,
h.a); c = visionLook(c); c = mix(c, uFadeColor, uFade);`. A chunk is a plain object
`{ uniforms: { uName: { value } }, glsl: '…' }`; the pipeline merges the uniform objects by
reference, so the owner changes `.value` at any time. Uniform names are prefixed `uScene…`,
`uHand…`, `uVision…`. The hands' dark outline, the dithered tones and the dissolve at the wrist are all done in
`handLook`; posterising, dithering and grain of the world in `sceneLook`.

**Pipeline API**: `compile(chunks)`, `render()`, `resize()`, `steps` (the six sizes),
`pixel` (`{ step, size }`: the index and its CSS px per pixel), `setDensity(step)` (index 0..5, an unknown
one is ignored; emits `pixel`, persists), `cycleDensity()` (goes around),
`sizes` (`{ css, hand, scene }` as `[w, h]`; `hand` and `scene` are always equal), `setFade(amount, color = '#000000')`,
`marked` (the outlined things' `object3D`s, written by `src/world/outline.js` only),
`backdrop` (null, or `{ camera, dim }`: the room behind an open close-up, written by `src/closeups/index.js` only).

**The hint** is the same line, around the place where what a hand holds would end up, when that is not the free table: a slot, or
the place beside a thing (§8.2). `outline.js` keeps a second body of each thing that needs one (`def.build()`, on no layer, so
only this pass draws it) and puts it there, as it will look. A hand has a target or a hint, never both.

### 5.1 Two engines (`src/render/engine.js`, `src/pc/`)

Both 3D views, `3d` and `real`, are drawn by three.js or by PlayCanvas (2.25.0, pinned): the setting `engine`, `'three'` (default) or `'playcanvas'`, in the address `engine=`. The player
chooses it for both together, in the menu "Rendering" of the room (`render-engine-<name>`) and in the Graphics screen of `real` (`graphics-engine-<name>`): `page.shared.draw(name)` keeps it and loads the whole page anew, without `engine=` in its address. The debug panel and the Graphics screen say which one draws, by `canvas.dataset.engine`. The picture is the
same: pixel for pixel in the pixel 3D, to 1 of 255 in 3D realism. Only the chosen engine is loaded.

- **The scenes are described once**, with three.js's data classes: vectors, geometries, groups, materials, lights, targets. `import … from 'three'` gives `src/render/three.js` (`vite.config.js`): those classes (`three-core`, three's
  `three.core.js`), `WebGLCubeRenderTarget`, and a `WebGLRenderer` that is the one of the engine in use. Any other name of the drawing half (`ShaderChunk`, `ShaderLib`, `UniformsLib`, `PMREMGenerator`) is `undefined` there, and no build says so. The drawing half of three.js (`three-drawing`) is asked for by `src/render/threeRenderer.js` alone. The scripts that Bun runs without Vite get the whole of three.js.
- **`engine.js`**: `useEngine(name)` begins to load one, and renderers made from then on are its (the host calls it for a view with `draws` in `views/index.js`, beside the code of the view; with `draws: 'asks'`, as `real`, the view gets `engine()` and calls it once it knows that there is WebGL 2); `engineReady()` is waited for before the first
  renderer; `engineName()`. **Where PlayCanvas cannot draw** (its file does not come, it does not start, a shader is not taken: `renderer.onBroken`), `engineFailed(why)` makes three.js the engine at once and tells `onEngineTrouble(fn)`: the view `real` makes its picture anew beside the old one (`scene.js`), as fine as before; the pixel 3D loads the page again (`page.shared.again()`), because all in it belongs to one engine. The reason stays in `sessionStorage` (`ttg:engine-trouble`) and goes before the setting and the address until the player chooses an engine again or the tab is closed; `engineFor(chosen)` is the one that draws. The host says so in one line (`engine.fell`), and both menus do. In `real` a second start in a row that did not come to its picture counts as trouble too. A renderer goes on with the engine that made it. `dispose()` of a renderer gives back all it has on the card and hears nothing any more; `forceContextLoss()` after it frees the context. Both views do so in `unmount()`.
- **`src/pc/`** answers the calls that the game makes on a `WebGLRenderer`, with PlayCanvas's graphics device; its scenes, lights, shadows and batches are not used. `index.js` the renderer, `programs.js` the shaders with what three puts before
  them, `lit.js` three's own materials in GLSL of ours, `lights.js` their lights, `textures.js` pictures and targets, `states.js` blending and depth, `watch.js` hears `dispose` of three's objects.
  Few calls: the camera and the lights are said once for all that they see, and a value that programs share by name has one room. Solid things are drawn in the order that three.js has: sorted by program, another of two faces at one depth would win. When the game goes on
  to another target, `leave()` makes the samples into the picture once and drops the samples and the depth that no texture keeps (a phone would copy them to its memory), so **a target that is drawn into again is cleared first**; it is said in the console where that is forgotten.
- **The lights of the pixel picture** (`lights_fragment_begin`) are our own text for both engines, `src/render/lights.glsl.js`; `room/shade.js` puts the furniture in it.

**A new feature of a material** has to work on both:

- A `ShaderMaterial` needs nothing more: its text, uniforms, `defines` and states go through. PlayCanvas's preprocessor is stricter: in `#if` a name stands on the left, and nothing is added or subtracted. `#include <…>` finds only the parts that `lit.js` has.
- `MeshLambertMaterial`, `MeshBasicMaterial` and `LineBasicMaterial` know in PlayCanvas: `map`, `emissiveMap`, `vertexColors` (3 numbers), `flatShading`, `alphaTest`, `side`, blending, depth, `polygonOffset`; lights without shadow maps. Something else is added in `lit.js` and, with its
  uniform and define, in `ownSource` of `programs.js`. A patch (`onBeforeCompile`) may lean on the marks in `CHUNKS` of `lit.js` and on the names between them; another mark is added there.
- A picture in another format: `FORMATS` of `textures.js`. An array under an attribute keeps its size. What PlayCanvas does not know is an error in the console or is thrown, so every check that runs with it fails.
- Then `bun scripts/check-playcanvas.mjs`: both engines on the same frames of both views, the choice in the menus, each trouble and a card that is taken and comes back, what is left when an engine is closed, and what a build loads. `TTG_ENGINE=playcanvas` in the environment makes it the default for any check on the dev server, which fails if three.js had to step in; a check that makes a stage or a world itself asks `launch({ withEngine: true })` for one. `bun scripts/playcanvas-bench.mjs` measures the one against the other, `--calls` counts what they ask of the card. `--whole` (the sweep): every place, light, look and close-up. It is run before the version of either engine is changed too: `src/pc/` reads some inner parts of PlayCanvas.

## 6. Hands

### 6.1 `Hand` (`src/hands/Hand.js`, foundation)

One per side, both created by main with `HandRig` at `CONFIG.handResolution` (1.5 u, about 21k
triangles; the second rig reuses the first one's cached build). Node chain: `mirror` (Group at the
world origin, `scale.x = ±1`) → `rig.object` (position, facing quaternion, uniform scale
`CONFIG.handScale`). The mesh, and the short wrist (`hand.wristMesh`) that hangs on `rig.object` too, are on `HANDS_LAYER` only.

```js
hand.side                      // 'left' | 'right'
hand.aim(point)                // world Vector3: where the pose's hotspot marker goes
hand.setPose(pose, { duration = 0.18 } = {})   // a pose object, or an id of src/poses (unknown id: throws)
hand.setFacing(root | null)    // [pitch, yaw, roll] override of the pose's root (right-hand authoring), eased
hand.setGrasp(g | null)        // 0 (or null): the pose as it is … 1: a fist (fingerModel.graspShape), eased
hand.setJoints(partial | null) // these joints take these angles, whatever the pose and grasp: { index_mcp: [f, s, t], … }; not eased
hand.snap()                    // jump to the aim and the pose now
hand.update(dt)
hand.markerWorld(name, target) // world position of a rig marker ('palm_center', 'pinch', 'index_tip', …)
hand.nudge(way), hand.tilt(pivot, quaternion)   // move or turn the whole hand for this frame only, after `update` (§7.5)
hand.at, hand.tilted            // where the hand is before that (world), and the turn of this frame (null: none)
hand.gripMatrix(target)        // Matrix4: origin at palm_center; +Y fingertips, +Z back of the hand,
                               // X = Y × Z (a proper rotation for both hands: X points to the pinky
                               // on the right hand, to the thumb on the left)
hand.wrist, hand.velocity      // Vector3 world (cm, cm/s); velocity is the aimed marker's
hand.offset                    // Vector3, world cm: added to where the aim puts the hand, at once; written by the grab system only
hand.holding                   // interactable id or null; written by the grab system only
hand.material                  // from handLook.createMaterial(side); has uniforms.uDepthBias
hand.state()                   // { side, pose, grasp, aim: [x,y,z], wrist: [x,y,z], holding }
```

`setPose` with the pose object already set does nothing, so it may be called every frame (keep the
object, do not build a new one each time); it also throws on an unknown hotspot marker, and `setJoints`
on an unknown joint. While a pose blends, the hotspot glides from the old marker
to the new one. The first `update` snaps, and so does the next one after `cut()`: the hand appears where it is asked to be. `aim` in `state()` is the point asked for, not the smoothed one.

The hand follows its aim with an exponential approach (`CONFIG.hand.follow`, 1/s). Each update:
blend the pose (`src/hands/HandPoser.js`: slerp of facing and joints with a spring ease, then grasp,
then the joint overlay), skin (`rig.update()`), translate so the hotspot marker sits on the smoothed
aim, then tell the look where the hand ends (`handLook.fadeWrist`). The hand comes **from** a fixed point in camera space
(`CONFIG.hand.from`, mirrored per side, below and beside the view): its end leans that way, and so does the sock of the puppet (`objects/puppet.js`).

### 6.2 Game poses (`src/input/gamePoses.js`, package controls)

`GAME_POSES`: `idle` (relaxed, over the scene), `rest` (laid on the table at the side), `reach`
(open, hovering over something grabbable), `grip` (closed around a thing), `pinch` (thumb and index),
`cup` (palm turned inward for a two-hand hold), `poke` (index out), `flat` (flat palm for stroking
and pressing). They are pose objects in the kept format, built from the kept library's joints
(`src/poses/`: `fist`, `pinching`, `pointer`, `palm-down`, `splayed`) with first-person roots. The
whole library stays available by id for later (gestures, hands with a mind of their own).

### 6.3 Hand look (package `look`: `src/hands/look.js`)

```js
createHandLook(game) → {
  chunk,                              // the handLook look chunk (§5)
  createMaterial(side),               // ShaderMaterial for the skinned mesh; writes tHands; uniforms.uDepthBias
  fadeWrist(side, { wrist, forward, from }),   // every frame, in the world: where the hand ends, the way it points, where it comes from
  setLight({ direction, tint, ambient, room, lamp }),   // the room: world direction to the light, '#rrggbb',
                                      //   0..1, brightness of the hands in it 0..1 (default 1);
                                      // lamp: { position, target, angle, penumbra, tint, strength }, below
  params,                             // live numbers (tones, thresholds, outline colour, fade range)
}
```

The three tones of the hands (lit, shade, dark) come from `skin.shades` and follow the `skin` event.

The mesh has `position`, `normal` and `partId` attributes rewritten on the CPU; the material uses
plain attributes only. **A hand ends in nothing at the wrist**: it is solid until `params.wristStart` (−3 cm, inside the heel) and gone at
`params.wristEnd` (3.5 cm past the wrist). The rig's mesh is closed just past the wrist, so `Hand` hangs a short tube of the same material out of its heel, 3.5 cm long, for the
fade to end on; without it the hand would end in a round edge. A heel turned to the eye hides what is past it, so the more the
hand points away from the eye, the more a second fade counts: a front across the screen that ends under the wrist
(`params.heelEnd`) and is `params.frontLength` long. It spares everything more than 11 cm from the wrist.
`fadeWrist` writes that front to uniforms of the side's material (`uWrist`, `uWristDown`, `uWristFront`). The fade is in the hand, not on
the screen: a hand at the edge of the screen is simply cut by it.
`handMaterial.js` has its own copy of the composite's `bayer4` table: keep them the same.
`setLight` takes any part of its argument and uses only the hue of each `tint`. `scenes` calls it on scene entry.
`setCloseupLight(light | null)` puts the hands in the light of a close-up, same argument; what `setLight` is told meanwhile counts from `null` on.
The scene's three.js lights do not reach the hands: `lamp` is the one light with a place. It is a cone from
`position` toward `target` (world, cm), `angle` its half angle in degrees, `penumbra` the soft part of it (0..1),
`strength` 0 (the default: no lamp) to 1. A dark skin loses less to `room`
(ebony about half of what beige loses). In the cone the hands go from `room` to their full brightness and to the lamp's
hue, in four dithered levels, and their tones turn to it.

## 7. Controls (package `controls`: `src/input/`)

### 7.1 Pointer hub (`src/core/pointer.js`, foundation)

Normalises mouse, pen and touch on the canvas (the system cursor is hidden over it). Until the first
input the pointer stands right of the middle, so the hands do not start in front of Gotchii.

```js
pointer.primary        // { x, y, nx, ny, down, pointerId, pointerType } (CSS px; nx, ny in −1..1, y up)
pointer.touches        // the pointers that are down now, same shape
pointer.ray(nx, ny, target)   // world THREE.Ray through the camera
pointer.takeWheel()    // accumulated wheel deltaY since the last call
pointer.inject(type, { x, y, button, deltaX, deltaY, pointerId, pointerType })  // 'move' | 'down' | 'up' | 'wheel': synthetic input
```

The **right button** is a command, not a press: when it goes down the hub emits `rightclick`, and nothing
else (`down`, `touches`, `pointerdown` and `pointerup` ignore it), also while the left button is held, whose press
goes on. On a Mac, Control and a click counts as a right click. The browser's context menu never opens over
the canvas or the HUD; it is not what triggers `rightclick`, so a long press of a finger does not either.
Every other mouse button is a press.

### 7.2 Modes

`'left'` (the pointer drives the left hand; the right hand rests), `'right'` (the mirror), `'both'`
(one pointer drives both hands, one on each side of the pointed spot, `CONFIG.hand.gap` apart; the
wheel or a two-finger pinch scales the gap between 0.5 and 2; with two touches each touch drives the
hand on its side).

```js
controls.mode                    // the player's choice
controls.effectiveMode           // what applies now (the forced mode if any)
controls.forced                  // null | { mode, reason }
controls.setMode(mode)           // ignored while forced; persists; emits 'mode'
controls.cycleMode()             // left → right → both → left; ignored while forced; Tab and a right click
controls.forceMode(mode | null, reason)   // the game's override; null releases it
controls.setSource(side, source | null)   // null: back to the mode's default source
controls.sourceOf(side)          // 'player' | 'idle' | 'script'
controls.sources                 // { player(side), idle(side), script(fn) } factories
controls.holding(side)           // interactable or null
controls.target(side)            // what this hand would act on if the button went down now, or is acting on (§7.4): interactable or null
controls.landing(side)           // where what this hand holds would go if the button went down now: { it, x, z, yaw } (§8.1), with
                                 //   `slot` (and y) or `beside` when it is a place in relation to another thing (§8.2), or null
controls.working(side)           // what the thing in this hand is pressed on now, an interactable or null
controls.workingAt(side)         // where on it the pointer is, or null
controls.give(it, side, appears) → boolean   // puts a thing into that hand at once (§9.12); what it holds goes down first, and without room for that nothing happens. `appears()` is called when it does
controls.touching(side)          // where this bare hand is pressed on the table now: a point or null
controls.over(side)              // the spot of the bare table that this hand is over: a point or null
controls.drop(side | 'all', { force = false, spot } = {})   // to the nearest free place; without one the hand keeps it, unless forced (a reset)
controls.entrust(it, side)       // into that hand at once, as the game has it (views/three/props.js): what it held is let go, what another hand holds goes over
controls.foresee({ x, y }, sides) // what a press of these hands at that point of the picture would do, CSS px: { kind, it, hands, places }; for `plan` (VIEWS.md part 13.2)
controls.isBusy                  // a hand is in the middle of a press, or of a move of its own
controls.forget()                         // off with what the hands were about to do; a button that is down is no new press (a cut)
controls.action()                // the primary action, as the F key: of what the player's hands hold; if that has none, of what a script's hand holds. The HUD's action button names the same thing
controls.state()                 // { mode, effectiveMode, forced, sources: { left, right }, holding: { left, right },
                                 //   targets: { left, right } (ids or null), spread }
```

### 7.3 Hand sources: the hook for scripts and for hands with a mind of their own

Each hand has one **source**, an object `{ kind, sample(dt, ctx) → HandIntent }` with
`ctx = { side, game }`. The controller only ever sees intents, so a player, a script or a future
"other hemisphere" drive a hand the same way.

```js
HandIntent = {
  active: true,     // false: go to the rest spot in the rest pose
  ray: THREE.Ray,   // follow what this world ray hits (the pointer's), or
  point: null,      // an explicit world point instead
  press: false,     // the button is down
  action: false,    // one-frame pulse: primary action
  spread: 1,        // 'both' mode: gap multiplier 0.5..2
  // Optional, given by the player's source:
  pointers: null,   // ids of the pointers behind it: two hands naming the same first one act together
  coarse: false,    // a finger: dragging carries, only a tap puts down
  // Optional, for a script:
  on: null,         // the interactable it works on with its fingers at `point`, also one that the other hand holds: nothing else is looked at
  part: null,       // { pose, facing, joints }: it plays a part at `point`, in this pose, whatever it holds: nothing is pointed at, pressed or outlined (the puppet, §9.11)
}
```

`player(side)` reads the pointer hub, `idle(side)` returns `{ active: false }` (or holds still if the
hand holds something), `script(fn)` calls `fn(dt, ctx)`. A mode sets default sources; `setSource`
overrides one hand.

### 7.4 From an intent to a hand

**Aim.** A ray is resolved to a world point: the nearest interactable whose pick sphere it hits
(then that interactable's `surfacePoint`), else `scenes.current.raycastSupport(ray)`. The hand
hovers `CONFIG.hand.hover` cm back along the ray, and comes into contact on press.

**Verbs.** Holding is a toggle: a press picks up, the thing stays in the hand, a later press on a
free spot, or on a thing it has no use for, puts it down at the nearest free place (§8.1), and so does `Q`.

| Situation | Result |
| --- | --- |
| over a grabbable, hand free | pose `reach`; `onHover` |
| press on a grabbable, hand free | grab (rules below); pose from its `grab.pose`; event `grab` |
| holding, press on the free table, or on a thing that it has no use for (not a fixture) | the hand goes over the nearest free place and lets go there; `onRelease`; event `release` |
| holding, press on or beside a thing with a slot for it, when there is nothing left to do with it there (§8.2) | it goes in the slot; `onRelease`; event `release` |
| holding, press on the free table, no free place | the hand keeps it and shakes; event `refuse`, `why: 'full'` |
| holding, `F`/`Space`/`controls.action()` | `onAction('primary', ctx)` on the held thing |
| holding a thing with `def.toss` in one hand that moves faster than that over the table, press on the free table; or a finger that lifts at the end of such a move | it is let go at once, where it is, with the hand's speed: thrown |
| hand free, press on a `touch` interactable, short and still (< 0.25 s) | `onPoke`; pose `poke` |
| same, moving more than 1.5 cm across the line of sight | `onStroke` every frame; pose `flat` |
| same, still for more than 0.35 s | `onPress` every frame; pose `flat` |
| press on a fixture (the lamp, the radio) with a free hand | `onPoke` when the press ends, however long; pose `poke` |
| press on a fixture, no hand free | nothing; what is held stays in the hand |
| one hand driven, empty, over a place where a thing says `plays` (§8) | the hand takes the pose and place it gives, and nothing else: no target, no press (`GrabSystem.play`) |

**Target.** `GrabSystem.decide(group, spot)` is the one place that says what a press would do: `press` carries
its answer out, the reaching hands and `controls.target(side)` show it, and the outline (§5) reads that. A
hand's target is the thing a press would make it take, touch, or bring its tool to. It is null when a
press would do nothing to the thing under the pointer: a refusal, a held thing that has no use there and is put down beside it (the sponge on
the brush, the bowl on Gotchii), a tool in each hand of one pointer (neither reaches the middle), or the
free table. While a press works on a thing, or a hand is on its way to take or poke it, that thing stays
the target; once it is held, it is not. A new kind of press goes through `decide` too.

How the build settles what the table leaves open:

- **Gotchii is both touchable and grabbable.** With one hand a press always touches him. In `both` mode
  with both hands free, a tap lifts him, a moving press strokes and a long one presses, with both hands.
- **A fixture** (`kind: 'fixture'`, §8: the lamp, the radio) is touched by one finger: in `both` mode by the nearer free hand, which
  alone has it as its target. No tool works on it. With a thing in one hand and both driven, the free one touches it.
- **A fixture with `touch: null`** is only a place (the gap under the door, §10.5): what is held goes into its slot (§8.2) when it fits, and any other press on it does nothing and lets nothing go.
- A press released before a verb was chosen (under 0.35 s, still) is a poke.
- **A tool in the hand** (one hand, or a towel between two): a press on Gotchii, or on the thing it `takes`
  from, brings its working point (`tipWorld()`, else `def.tip`) into contact and drops nothing. The
  container may be in the other hand; other held things are looked through.
- A thing carried in one hand over the free table keeps the palm at 7 cm or more, so the wrist clears it.
- A hand reaches before it takes, within 0.15 s, and goes over the place and lowers before it lets go, within 0.45 s.
- A hand that refuses shakes for 0.45 s.
- A click with a tool, however short, keeps the tool on its target until 0.12 s after it began, so that it arrives; one that is to wet or fill it until it is in, 0.6 s at most.
- While a hand points at a slot with what it holds, it waits a little to its own side of it and before it, so the hint shows.
- `Q` leaves the thing in the slot it points at, also where a press would still use it.
- Held in two hands, `spread` runs from 0.5 to 1.25 and starts at 1; hard objects keep the palms at 0.94–1
  of their width. An `'either'` thing held in two hands passes to the driven hand when the mode becomes
  one-handed: a second `grab` event with the new `sides`, no `onGrab`.
- `forceMode(null)` releases the game's own override; a held thing's goes with the thing, and only with that one (`reason` `grab:<id>`).
- A script's active hand is never taken for a two-hand grab (`refuse`, `why: 'busy'`).

**Grab rules** from the interactable's `grab.hands`:

- `'one'`: taken by the driven hand. In `both` mode, by the hand nearer to it.
- `'two'`: needs both hands free. In a one-hand mode the controls call
  `forceMode('both', 'grab:<id>')` until it is put down. If the other hand holds something: event
  `refuse`, nothing taken.
- `'either'`: one hand in a one-hand mode, two hands in `both` mode when both are free.
- `grab.forceMode` (optional) forces that mode while held, whatever the hands count.

A hand that holds something keeps it across mode changes: when it stops being driven it stays where
it is. **Held transform** (written in `lateUpdate`): one hand, `hand.gripMatrix × grab.hold.one`, where
the hold is authored for the right hand (rotation order XYZ) and the left hand uses its mirror image:
`mirrorX × hold × mirrorZ`. The second mirror is the thing's own plane z = 0, across which every tool is
symmetric, so its working end stays the working end;
two hands, origin at the midpoint of the two palm centres, X along the left-to-right hand axis, Y
world up, and the hands sit `grab.width × spread` apart. `squeeze = clamp(1 − spread, 0, 1) × 2`.

### 7.5 Hands go through nothing (`src/input/separation.js`)

In `controls.lateUpdate`, after the hands followed their aims and before what they hold is put in them. It moves the whole hand for this frame
(`hand.nudge(way)`, `hand.tilt(pivot, quaternion)`, §6.1); aims, targets and landings know nothing of it, so no verb depends on it.

- **Out of the way.** A hand that would be in something slides back along the line to the eye until every point of it and of what it holds is free: it stays under
  the pointer and passes before or above the thing. Its middle stays 27 cm from the eye; what is missing then it goes aside, to its own side.
- **What stands there** is a height field per thing, 1 cm squares, made from its visible meshes and made again when it turns or looks different, with slopes around it so that a
  hand is led over an edge. The set is one field too, up to 18 cm above the table inside `bounds`, whose top is y = 0. Gotchii and the lamp's head are balls; so is Gotchii in the hands (his body wobbles, and would move them in turn). **A new thing or a new prop declares nothing.**
  Not in it: hair, walls.
- **On purpose.** Exempt: what the hand holds; the thing of its press or short move, with its host and guests; the slot's host while it puts something there. While one hand works on
  something it does not slide: it turns up around the point of contact, up to 69°, so that the tip stays on it and the hand leaves the table. In a container only what is within 5.5 cm of the tip goes in, as far as a turn worth its while allows (not for the hand around the wide sponge).
- **Putting down**, it turns up around the thing (35° at most) and gives way straight up by 2 cm at most, never aside: a thing is set down, not dropped. `placeTask` allows for the lift (`grabs.lift`). The lamp's head does not count then.
- **Two hands.** The driven one passes over the other and what that holds. A hand that rests draws back toward the player, off the table if need be, while the other works before it (`GrabSystem.rest`).
- **A hand that plays a part** (an intent with `part`, §7.3) comes after the player's, whichever side that is, and gives way straight up, 12 cm at most: toward the eye it would fill the picture. The lamp's head does not count for it.
- **Still.** A hand slower than 1 cm/s keeps its place: its fingers drift, and may only bring it farther out.
- `controls.state().heldBack` `{ left, right }`: how far each hand is from its aim, cm. It takes 0.1 to 0.4 ms a frame on the owner's Mac.
- `scripts/check-separation.mjs` measures the vertices of the hands and of the held thing against the meshes: at most 1.2 cm deep at rest, 3 cm on the way at 30 cm/s, the room's props included, no shiver, nothing swung up before it is put down, and every tool reaches
  what it works on. `--off` shows what it finds without all this.
- **Near Gotchii** (§10.7) a hand goes back 7 cm at most and not aside, so that the tool stays where it is pointed. What stands beside him may show through the hand then.

## 8. Interactables (`src/world/interactables.js`, foundation)

`game.interactables`: `add(it)` (a known id throws; `heldBy` and `pickCenter` get defaults),
`remove(id)`, `get(id)`, `list()`, `pick(ray, filter?) → { it, point, distance } | null` (nearest pick
sphere hit; `filter(it)` false skips one: a held thing sits under the pointer, so the grab system skips
it). Gotchii, every care object, the desk lamp and the radio register one. Only the
grab system calls the callbacks.

```js
Interactable = {
  id, kind,                        // kind: 'gotchii' | 'object' | 'fixture' (part of the scene, never held: no contact shadow)
  nameKey,                         // i18n key
  object3D,                        // its transform is the thing's world transform
  pickRadius,                      // cm
  pickReach, meets(ray),           // optional, for a thing that is not round: a wider sphere to pick it by, and whether the ray meets it there; its edge is what its surfacePoint says
  pickCenter(target),              // world Vector3; optional (default: object3D's world position)
  surfacePoint(ray, target),       // optional: where a hand lands on it (default: the sphere)
  grab: null | {
    hands: 'one' | 'two' | 'either',
    pose: { one: 'grip' | 'pinch', two: 'cup' },
    hold: { one: { offset: [x, y, z], rotation: [x, y, z] } },   // cm and degrees, in the grip frame;
                                   // authored for the right hand, mirrored for the left (§7.4)
    width,                         // cm between the palms in a two-hand hold
    forceMode: null,               // or a mode id
    depthBias: 0,                  // cm, given to the holding hands' uDepthBias
  },
  ownGrid,                         // optional: whether it has a pixel grid of its own in the stable renderer (§15); by default all but fixtures
  touch: null | { poke: true, stroke: true, press: true, trace: true, uses: ['mist'] },   // trace: a finger lands at once and draws along (onStroke), instead of poke, stroke and press; uses: the kinds of tool (`use.kind`) that work on it, for a fixture; with neither poke nor trace, also while the other hand is free
  behind: true,                    // optional: everything else that the ray meets comes before it
  footprint: { half: [x, z], round, middle },   // what it covers when it rests (§8.1); every thing that can rest has one
  slots,                           // optional: what it offers to others, { name: { open() } } (§8.2)
  seat(name, target),              // with `slots`: the frame they are in, a world Matrix4
  fits,                            // optional: the slots it accepts (§8.2)
  slot,                            // the slot it is in, or on its way to, 'host.name', or null; written by its owner
  spot,                            // { x, z, yaw }: where it rests or is on its way to; null while it is nowhere; written by its owner
  restYaw(),                       // optional: the turn it would lie down with now, radians
  heldBy: [],                      // sides; written by the grab system
  travels: true,                   // optional: in a hand it goes along to another place (§10); every object does, Gotchii comes by himself
  plays({ side, spot, pressed, down, dt }),   // optional: asked in each frame of a free hand driven alone: null, or { point, pose, joints } for that hand (§7.4; the blanket, §9.7)
  meets(ray),                      // optional, for a flat thing: whether the ray meets it at all (else its pick sphere says)
  drawable: true,                  // optional: markers draw on it
  tipWorld(target),              // optional: a tool's working point, world
  onHover(side, on), onGrab({ sides }), onRelease({ sides, velocity, spot, thrown }),   // spot: its place on the grid, { slot, … }, or null (forced, no room); thrown: no hand laid it there
  onHeld({ dt, sides, squeeze, spread }),          // every frame while held, after the transform is written
  onAction(name, { sides }),       // only when it has an action: the button shows for it
  actionKey,                       // optional: the string on that button, default 'action.use'
  onPoke({ side, point }), onStroke({ side, point, delta, speed, dt }), onPress({ side, point, dt }),
}
```

While `heldBy` is not empty the grab system owns `object3D`'s position and quaternion; otherwise
its owner does (falling, settling). All callbacks are optional.

### 8.1 Placement (`src/world/placement.js`)

Where a thing rests is a rule, not physics (docs/PLACEMENT.md). The surface of a scene carries an invisible grid of small squares
(3.8 cm on the desk). A thing takes the whole squares under its footprint, and no two things share one. Nothing piles up.
The rules of the squares themselves are in `src/core/squares.js`, which the view from above has too.

```js
placement.find(it, { x, z, yaw }, { also, only, reach } = {}) → { x, z, yaw } | null   // the nearest free place; changes nothing
placement.standing(it)            // its place now, or null (held)
placement.squares()               // { grid, taken }: the id that has each square, row by row, or null
placement.clash(it, spot, other)  // whether `it` at `spot` would share a square with `other`
placement.reach(it, axis)         // from its middle to the edge of its squares, cm: along its x, or its z (axis 1)
placement.crosses(it, from, to)   // whether something stands on the straight way
placement.open(x, z)              // inside `bounds` and in the player's view
placement.state()                 // for the checks: { cell, free, taken: { id: squares } }
```

**The rule for every thing that is added**: it declares `footprint` on its interactable (an object in its definition, §9.2), its
owner keeps `spot`, and it only ever comes to rest at a place from `placement.find`: let go, loaded, reset, cut to. What
stands in a scene for good is in the scene's `surface.props` (§10). The checks drop every thing on every other one and measure the meshes.

- `footprint.bulk` (optional): the radius that counts for the clear view instead of its `pickRadius`, for a flat thing.
- `footprint.half` is `[x, z]`, half sizes in cm, in the thing's own frame. A long one lies in quarter turns, with a small lean of the
  hand's own direction as far as its squares have room. `round: true`: the same in every turn, which it keeps. `middle` is the height of its middle.
- `find` goes outward from the asked point to the closest fit: whole squares, inside `bounds`, in view of the front, and not where one of
  two things would hide the other from the pointer. Without such a place, the nearest one where the pointer still finds some part of it, and without
  that any free one; with `reach`, none: what a hand puts down it can take again, else the table counts as full and the hand keeps it (`scripts/check-reach.mjs`). A long thing is turned the other way when that is
  nearer by more than 6 cm.
- Nothing is booked: `find` reads each thing's `spot`, so what is picked up frees its squares at once and what is let go has its place before it is there.
- A thing let go beside its place slides there; when something stands between, it goes over it.
- The places of both layouts of a scene are on whole squares and share none: then every thing always has a way home.
- An upright screen leaves room for what is carried: two things on the desk, one on the bed and on the sill. `scripts/check-spare.mjs` lists by name what finds none; a new thing or layout may not add to it unseen.
- Gotchii's hair may hang a little over a neighbour.
- What sits in a slot has no squares: its host has them.
- **The drawn grid** (setting and URL parameter `grid`, a button in the debug panel): blue free, orange taken, brown a fixed prop, dark out of
  bounds or view, white where the held thing would go, a dark line around each footprint, a small dark diamond at each open slot.

### 8.2 Slots (`src/world/slots.js`)

A place in relation to another thing: the spoon in the bowl, the sponge in the basin's water or on its rim, the towel over the basin's
edge or over Gotchii, the brush beside him. The only way one thing rests on another. Near one, the slot wins over the grid.

```js
slots.find(it, spot, { leave } = {}) → { slot, x, y, z, yaw } | { beside, x, z, yaw } | null   // for what the pointer is on; null: the grid decides
slots.matrix(it, 'bowl.mush', target)   // where it lies there, world
slots.open(it, 'bowl.mush')       // it accepts it, nobody else is in it, the host's `open()` allows it
slots.guest('bowl.mush'), slots.guests(host), slots.hostOf(it)
slots.hosts(it), slots.stack(it)  // what it sits in, and what that sits in …; everything that goes along with it
slots.useful(it, host)            // whether a press with it still does something there
```

- **The host offers** `slots: { name: {} }`; **the guest accepts** `fits`, the first that suits wins:
  `{ slot: 'basin.water', where: ['content'], at, turn, pick }`. `where` names the parts the pointer may be on: `'content'` (inside
  `opening`), `'side'` (on the thing), `'near'` (the table within `reach` cm of its footprint). `at` and `turn` say how it lies in the
  host's frame. `pick: { at, radius }` is its pick sphere there: small enough that the host can still be pointed at. `content: true`: it
  lies in what the host gives, so it is wet, or loaded. `says: { in, out }`: the `act` when it comes to lie there, instead of `land`, and when it is taken. With `beside: true` it is a place of the grid next to the host, turned `yaw`. With `front: true` too, it is the place right before the host, on the player's side.
  With `around: true` it is right against the host, its long side to it: left, right or behind, whichever is nearest to the pointer and free. `first: true`: it comes before a use.
  `hands: 1 | 2`: only when it is held in so many. `through: true`: the pointer may also be on what lies over the host.
- **A use comes first**: on the bowl an empty spoon is dipped, on a wet Gotchii the towel dries. When there is nothing left to do (a full spoon, a
  soaked sponge, a dry Gotchii) a press leaves the thing there. On the table beside the host, a press always does.
- **Back where it was**: a thing taken out of a slot goes back there when the table has no free place for it (`GrabSystem.wayBack`).
- A slot holds one thing. Nothing is booked: `it.slot` of the guests says who is where.
- A guest goes where its host goes, in the hands too, and can be taken out of a host that the other hand holds. `interactables.pick` finds a
  guest before its host. A guest can be a host (the blanket on Gotchii on the pillow). A slot that is shut
  (`open()` false) lets its guest go: while he turns inside-out, Gotchii throws off what lies over him, and he takes nothing until he is back.
- An object's builder gets `lies` (the slot, or null) in `userData.show`, for a thing that looks different there (the towel).

**The rule for every thing that is added**: it says which slots it offers and which it accepts, if any, and stays within its host's
footprint there (half a centimetre over it at most). `scripts/check-slots.mjs` goes through them.

### 8.3 Staged physics (`src/objects/staged.js`)

A small simulation written for loose round pieces, no library (docs/PLACEMENT.md, part 7). An object asks for it, it runs for its own pieces only, and it is over when each of them lies on
a place of the grid. With no pieces it does nothing.

```js
const stage = createStage(game, { radius, back })   // back(it): one that finds no place of its own goes back where it came from
stage.add(it, { velocity, turn })                   // `turn`: a quaternion that turns as it rolls
stage.move(it, dt, game.time.now)                   // from the piece's own.move; the first call of a frame moves them all → it moves by itself
stage.delete(it); stage.size
```

- **Pieces** fall, bounce, roll and knock into each other, off the footprints of what stands there and off Gotchii, in steps of 1/240 s, whatever the frame rate. A low rail
  that nobody sees keeps them on the table and in the picture. Every number is in `STAGED`.
- **Settling**: when a piece is slow, or after 2.4 s, `placement.find` gives it a place that nobody else gets, and it rolls there. Kept from it for 1.2 s it goes over what is in the way, as any
  thing that is put down. It gets no place that something in a hand needs to be put down.
- **It moves nothing but its pieces, and decides nothing.** Gotchii feels at most a soft bump (`gotchii.hit` without `hard`); no care comes from it.
- Events `land`, `bounce`, `roll` of each piece. Things with `def.of` (pieces of another thing) are heard as one patter, not each.
- Saved in the middle: each piece as lying near where it is. A reset ends it.

## 9. Gotchii and the care objects

### 9.1 Gotchii (package `gotchii`: `src/gotchii/`)

Procedural, no asset file. A lumpy flat-shaded blob about 7 cm in radius with a pixel-texture
skin in the player's own skin colour (`skin.shades`, §4; it follows the `skin` event), two unequal eyes, a small mouth, one tooth and **three blotches of hair** (tufts of thin
cards or cones on fixed patches). He is mostly cute. He registers as interactable `gotchii`:
`grab: { hands: 'two', pose: { two: 'cup' }, width: 13, forceMode: 'both', depthBias: 0.8 }`, `touch`: all three.

**Soft body**: a squash-and-stretch spring that keeps volume, a wobble spring, and up to four local
dents (poke, press, tool contact). Reactions to poke, stroke, squeeze, pick-up, landing.
**Ambiguity**: every reaction must read both as reflex and as feeling: damped physical responses,
slow idle breathing, a rare twitch, eyes that drift roughly toward a hand with a long, irregular
lag. No expression that is plainly an emotion, no text. His sounds (§11) keep to it: each could be air pressed out of a body, or a voice.

**Inside-out** (reversible like a Popple): `flip` runs a short animation in which the outer skin is
drawn in through a pucker while a smooth lining ball grows out of it (hair, eyes and mouth end up
inside). Inside-out he breathes slowly: he rests. The trigger is the primary action while he is held
in two hands: he asks (`flip:ask`), and turns when the game says so. Flipping back is the same action.

**Care states** (`src/gotchii/careConfig.js`, the one place for these numbers; all provisional):
`hunger`, `dirt`, `tangle`, `fatigue`, each 0 (fine) to 1 (worst). They are the game's (VIEWS.md part 6.1),
and so is what the tools of the desk and a story do to them. Time makes none of them worse (DESIGN.md part 81). `wet` (0..1) is a transient surface flag, not a care state: it rises when washed
and dries by itself or with the towel. How a number shows is in `src/gotchii/ledger.js`: what the game has, with what a hand is in the middle of,
eased over 0.3 s, and what time did (he dries, he rests) over as long as it took. What else happens to him in the 3D (the comb, the scissors, a marker, play, wind and spray, a lullaby, a blanket) goes into one sum there,
`owe`, which `say.js` reports by the hundredth. Nothing else writes them. **Grossness** (0..1) is derived: a weighted blend of the four
states, smoothed over a few seconds. It drives the look, both ways: sallow tint and grime patches
(dirt), matted and drooping hair (tangle), drool and an open mouth (hunger), drooping lids
(fatigue), and bumps that swell with grossness itself. At 0 he is at his cutest.

```js
gotchii.radius                    // cm
gotchii.center(target)            // world Vector3
gotchii.care                      // { hunger, dirt, tangle, fatigue }, live numbers
gotchii.wet, gotchii.grossness    // 0..1
gotchii.ink                       // how much marker is on him, in triangles of his skin (§9.6)
gotchii.flipped, gotchii.asleep   // asleep: inside-out and settled
gotchii.applyCare({ kind, amount, point, tool, speed }) → applied   // kind: 'wash' | 'dry' | 'feed' | 'brush' | 'treat' (§9.10) | 'play' | 'draw' (with colour, from: §9.6) | 'mist' | 'air' (§9.9) | 'comb' (with style: §9.11) | 'cut' (only through `trim`);
                                  // speed: the tool's, cm/s, for the `care` event
gotchii.contact(point, radius = 0) → null | { point, normal, zone, depth }   // zone: 'skin' | 'hair' | 'mouth'
gotchii.mouthWorld(target)        // world Vector3
gotchii.surface(anchor)           // fills an anchor of shape.js with where that spot of him is now, in his frame (§9.11)
gotchii.groom                     // his hair grown, shaved, new patches from the cream, his own hair back (§9.12)
gotchii.hair                      // the style of each blotch, those of the cream after the three he is born with: [{ style: 'part' | 'spike' | 'flat' | null, set: 0..1 }] (§9.11)
gotchii.trim({ point, by }) → cut // the scissors close in his hair: how much came off, 1: a whole patch (§9.11); gotchii.hairLong: 0..1 of all of it
gotchii.wrapped                   // nothing reaches his skin: under the blanket, or in the sock; `applyCare` returns 0
gotchii.blind, gotchii.dozing     // a hat is over his eyes; he sleeps under it, right side out (§9.11)
gotchii.hit({ point, speed, hard, answers })   // a thing hits him, cm/s; hard: from above, or fast; answers: he jerks back at it
gotchii.cheer(won) → boolean      // a game is over: he bobs up (`felt` `cheer`), or sags; false: he saw nothing of it
gotchii.mash(side) → boolean       // he hits what lies before him, to the left (−1) or right (1); false: he cannot now
gotchii.rollTo({ x, z }) → boolean  // he rolls there, or as near as he has a clear way to; false: he stays (held, inside-out, covered, no way)
gotchii.flip(to) → boolean        // the turn: to: true | false | undefined (toggle); returns whether it started. Outside `follow.js` it is without a deed, and the game is told
gotchii.lie(to)                   // inside out or not, at once, without a turn: as he is found
gotchii.setCare(partial)          // debug: set states (also { wet }), at once; the game is told (`care:set`); grossness follows at once
gotchii.show(facts, { ahead, owe, isWashed, over })   // what the game says he is ({ hunger, …, wet }); `over`: seconds to ease it, 0.3
gotchii.ahead(changes)            // what a hand is in the middle of (views/three/desk.js)
gotchii.owe(changes)              // into the sum of what the 3D does to him itself; owes() → what of it is to be reported now, by the hundredth
gotchii.tattoo(on)                // the water tattoos on him, `state.tattoos.on` (docs/TATTOOS.md part 7)
gotchii.paper(paper)              // the paper of one that is being put on him, or null (part 8)
gotchii.placeAt(point)            // a point of the room → the place [azimuth, elevation] of his globe that it is over; skinAt(place) → where his skin is there
gotchii.eat({ tool, amount })     // the game gave him a spoonful: he chews
gotchii.reset()                   // let go, right side out (at once if he was turning in), clean, dry, back at his spawn
gotchii.goHome()                  // back at his spawn, as he is; things that lie there make room
gotchii.pass(seconds)             // debug: so many seconds go by for him at once: he dries, rests inside out, his hair grows back
gotchii.live(seconds, facts)      // so much time went by in the game and he is so now ({ hunger, …, wet }): it shows over as many seconds (views/three/desk.js, after each pulse)
gotchii.state()                   // { care, wet, grossness, flipped, asleep, heldBy, position: [x,y,z], tattoos }   // tattoos: how many
```

`flipped` changes, and `flip` is emitted, when the turn starts; during the 1.5 s turn he counts as
inside-out for `applyCare` and `contact`. `wet`, `grossness`, `flipped` and `asleep` are read-only.
By the frames alone only what lulls him, and what a blanket or a costume adds to his rest inside out, change; the rest comes with `live`. `setCare` settles what was still due. At rest his centre is at y = 6.

`applyCare`: `wash`, `dry`, `brush` and `feed` change nothing by themselves: they return what the rubbing is worth and are told (`care`, `offer`), and the deed is the game's
(a wash of the marker's ink takes the ink). The others go into the sum: `air` lowers `wet`; `mist` raises it, to damp; `feed` and `treat` (a candy) are offered (`offer`), and are deeds of the game;
`comb` lowers `tangle`. While inside-out, `feed`, `treat` and `brush` apply nothing (they return 0). It
emits `care` and makes him react at `point`. This call is the only way an object changes him. `play` raises `fatigue` (nothing
while inside-out). **Mood does not exist yet**: the `care` event of kind `play` is where it will come in; nothing else has to change for it.

**Which body he is drawn from**: `src/gotchii/model.js` (`bodyOf`, `detailOf`, `loadModel(settings)`). With the setting `body` at `shared`, `src/gotchii/shared/` is loaded and gives `game.model` = `{ shape, eyes, createSkin, createLining, createFace, createHair }`,
which take the place of `shape.js`, of the skin and the lining of `body.js`, of `face.js` and of the locks that `hair.js` draws in `createGotchii`; the lining is promised, and made when the page has nothing else to do. The host begins to load it beside the code of the view (`begin` in `src/views/index.js`, `beginModel`); without it `game.model` is null and nothing of it is loaded. When it cannot be made he is drawn as with `own`. Contract: BODY.md part 7.7. `gotchii.isShared`, `gotchii.triangles`; `page.shared.model(key, value)` sets `body` or `detail` and loads the page again.

### 9.2 Object definition format (`src/objects/defs.js`, package `objects`)

```js
{ id: 'sponge', nameKey: 'object.sponge', category: 'washing',
  home: 'desk',                          // the place it belongs to (SCENES.md): 'desk', 'bed', 'window', 'mirror', 'floor'
  grab: { hands: 'one', pose: { one: 'grip' }, hold: { one: { offset, rotation } } },
  pickRadius: 4,
  footprint: { half: [4.8, 3.4] },       // §8.1
  slots: { … }, fits: [ … ],             // §8.2
  build(ctx) → Object3D,                 // procedural low-poly mesh + pixel texture
  tip: [x, y, z], tipRadius: 2,          // the working point, in the object's frame
  needs: 'wet',                          // flag that must be set for `use` to work, or null
  takes: { from: 'basin', flag: 'wet' }, // dipping the tip in that container sets the flag
  gives: null,                           // containers: the flag they give ('wet' | 'food')
  use: { kind: 'wash', rate: 0.25, zone: null, rub: true },    // amount per second of rubbing contact
  closeWork: { lift: 0.3 } }             // only a tool for fine work on him: the camera comes near with it (§10.7)
```

### 9.3 The six objects

| id | Category | Hands | Effect |
| --- | --- | --- | --- |
| `sponge` | washing | one | dip in the basin to wet it; rubbing Gotchii washes him (`wash`) |
| `basin` | washing | two | basin of water; gives `wet` |
| `towel` | care | either | rubbing dries him (`dry`) |
| `brush` | brushing | one | rubbing a hair blotch (`zone: 'hair'`) untangles (`brush`) |
| `spoon` | feeding | one (`pinch`) | dip in the bowl to load it; the tip at his mouth feeds one spoonful (`feed`) |
| `bowl` | feeding | either | bowl of mush; gives `food`; slots `mush`, and `rim`, where the spoon is at home on an upright screen (no press leads there) |

The definitions carry a few more fields (`rest`, `yaw`, `level`, `opening`,
`use.amount`, `use.reach`), described at the top of `defs.js`. An object's origin is the middle of its
body. The spoon's flag is `loaded`; the bowl gives `food`. A dip is good for four washes, 4 s of rubbing, as the text has it, and
the spoon stays full when he takes nothing. Wet and full are the game's: `objects.fill(id, share)`, 0..1, shows them, and only `views/three/props.js` calls it. Tools start to work 0.25 s after they were taken.

Rubbing means the tip is in contact (`gotchii.contact`) and moving faster than a threshold.

### 9.4 `game.objects`

`list` (the interactables that are here, the six, the jar and what is tried, each with `.def`, `.flags`), `get(id)`, `reset()` (back to their
spawns; one that is missing for want of room is tried again; the event `objects:reset`), `placeOf(id)` (the place where one is) and `lieAt(id, place)` (the game has it there: out of a hand, here at its spawn or the nearest free squares, or gone from here), `homeOf(id)` (the place it goes back to), `makeRoom()` (those that lie where Gotchii now sits move to the nearest free places), `state()` (`[{ id, position: [x,y,z], heldBy, slot, flags }]`), `update(dt)`. **Kinematics,
no physics engine**: a released object goes to its place on the grid (§8.1) and falls with gravity onto
`scenes.current.supportAt(x, z)`, turning upright. Gotchii falls the same way, in his own package.

**Each place has its own objects.** Every definition names its `home`, a place (§10). Here are those whose `home` is the current place, and any other that its `spawns` name; the rest are in neither `objects.list`,
`game.interactables` nor the world. `spawns` says where each lies at the start; one that belongs here without being named there goes to the free squares nearest to its `desk: { x, z }` (without one: before
the middle), after the others, and is missing when there is none. So a new object with the right `home` is at its place without a change of the scene.

- On `scene:leave` what the things of the place are like is kept (as it is saved, §4) and they are taken away, but for what the hands hold; on `scene` those of the new place appear as they were left, or as at the start. No time passes for them meanwhile.
- Gotchii goes along: what is on him or under his blanket stays, lying where he sat. He sits down first, and the things find room around him.
- **What the hands hold goes along** (`src/objects/travel.js`), one thing in each hand or one in both, with what sits in its slots (the sponge in the basin, the photo in the camera; Gotchii
  gets off the pillow). It is never let go: no `grab`, no `release`, it stays in `objects.list` and goes on with what it does by itself. `own.cut()` tells it that it is elsewhere at once.
- **A thing is in one place only.** Put down at another place than its own it stays there, on that place's grid (§8.1), and its saved entry says `carried: true`; until it is fetched it is not at home. Carried home it is an object of
  the place again. An entry of a place that is not the thing's own, without `carried`, is from when it was tried on the desk and counts for nothing once its place is built.
- **`reset()` sends it home**, from either side: at the place where it lies or is held, and at its own. It is then as at the start. Where a place has no room for its things any more, what was carried there goes home by itself; the hands keep what they hold then, and what is at other places stays there.
- **Where it is**: `objects.away()` → `[{ id, nameKey, at }]`, all that lies at a place that is not its own, here or elsewhere; not what is in the hands or in what they hold. When one goes home by itself, the event `home` says so. The place menu and the line in the corner show both (§11).
- One that is only tried (§9.5) has the desk for its home. What another thing makes (`def.made`: photos) has none and stays where it is. A piece of another thing (`def.of`) does not go along: it is put down first, and
  those that lie about are in that thing again when it is carried away.
- A rule that needs a thing of another place does nothing while that is not there (a sponge without the basin).

### 9.5 Objects whose place is not built yet

An object whose `home` is no scene yet
(`scenes.list()`) can be tried on the desk: `spawn=<ids>` in the address, or the list "Objects to try" in the debug panel (`spawn-<id>`). The list wraps inside the panel (`.choices.many` in `hud.css`), however long it is.

```js
objects.toTry            // [{ id, nameKey, here }]: those that can be tried, and whether each is on the desk, or was carried from there (known at every place)
objects.spawn(id)        // puts it on the free squares nearest to its `desk: { x, z }`, unless it is out already → whether it is out (false: no room, or not one of these). From another place it waits there
objects.unspawn(id)      // the hands let it go, what sits in it steps out, and it is gone
```

- What is not here has no shadow either. The definitions are in a file per place (`src/objects/bed.js`).
- One that is here is an object like the others, kept in the same saved record (an entry more: the version stays). What the address asks for is added to what was
  saved, and stays as if it came from the panel.
- `reset.scene()` keeps it on the desk, in its first state, on free squares near `desk` after the desk's own things. Where there is no room for it any more, it leaves the desk.
- **When a place is built**, its objects leave this list and are there by themselves. One that a player had tried on the desk is then at its own place, as at the start.

### 9.6 The objects of the rug by the door, and objects that do something by themselves

Their definitions are in `src/objects/floor.js`, one file per object. They are at home at the place `floor` (§10.5). A definition can have
`behave(game, it)`, which returns what the thing does of its own; `floor.js` lists the hooks (`release`, `move`, `held`, `idle`, `cut`, `action`, `lay`, `save`, `view`, `thing`, `gone`, `prepare`, `used`, `how`, `receive`, and `ghost()`: what its outline at the landing shows on top of the usual). What
`save()` gives is kept in the thing's saved entry as `own`; an entry without it is as at the start. With `use.own` the tool rules bring it to him, and `held(dt)`
does the rest; `controls.working(side)` says what the thing in that hand is pressed on, or null.

| id | Category | Hands | Footprint, slots | What it does |
| --- | --- | --- | --- | --- |
| `ball` | play | one | round, half 3 (2 × 2 squares); fits `basin.water`, and `gap.ball` (§10.5) | rolls and bounces, then settles on the grid |
| `markers` | play | one (`pinch`) | half 5.6 × 1.8 (3 × 1 squares) | four colours; draw on `paper` and on Gotchii |
| `paper` | play | one (`pinch`), flat in the hand | half 5.6 × 5.4 (3 × 3 squares) | is drawn on |
| `controller` | play | two, forces `both` | half 5.6 × 3.5 (3 × 2 squares) | the player presses its buttons |
| `controller-2` | play | two, forces `both` | the same; beside `gotchii.side`, with `front` | his: he mashes it when it lies in front of him |

**`ball`** (`src/objects/ball.js`; every number is in `BALL_MOTION`). Not staged physics (PLACEMENT P.4): its own small motion, on the table's plane, for 4.5 s at most
after the last answer, then `placement.find` gives its place and it goes there. Until then it holds no squares that matter: it bounces off the footprints of the others and never moves
them; wedged between two of them it goes to its place at once. Nothing carries it: on top of a thing, a sheet of paper as well, it rolls (event `roll`, as on the table) and off its edge. A low rail that nobody sees keeps it on the table and in the picture.

- **Let go**: put down with care it bounces a little on its place. Thrown (`toss`, §7.4) it keeps the hand's speed. The primary action rolls it to him.
- **Against his side**: `gotchii.hit`; then, unless he is tired (fatigue over 0.85) or inside-out, he sends it back (55 %) or lets it past and calls `rollTo` when it lies still. Both are `applyCare` `play`. Where other things leave him no free way he only strains toward it.
  On the pillow he always sends it back, from the pillow's edge too.
- **On him from above, fast, or pressed on him in the hand**: `gotchii.hit` with `hard`: the indignant squeak. Pressed on him it leaves the hand, up and toward the player.
- **Under the door** (`src/objects/doorGap.js`, checked by `scripts/check-doorgap.mjs`): at the place `floor`, a ball that reaches the edge of the rug toward the door fast enough to roll all the way, and in line with the leaf, passes the rail.
  Higher than the gap it knocks on the leaf and comes back to the rug. Under it, it is in the slot `hall.ball` of the fixture `hall`, 46 cm behind the door, where nothing sees it or points at it; `act` `under`. After 40–75 s of the place being open
  (6–12 s after a return or a load) `room.doorstep.call()` brings somebody to the door (§10.5), and while they stand there it rolls to Gotchii; `act` `back`. With the footsteps off, or no sound yet, they come without a sound. He looks to that side meanwhile.
  Reset › Scene brings it home. Saved: its slot, and what is left to wait (`own.away`).
- **In the basin** it floats: put there, or dropped in. Saved: its place and its turn. Reset › Scene: near its `desk` place, turned as at the start.

**`markers` and `paper`** (`src/objects/markers.js`, `paper.js`; the colours are `INKS` in `src/util/inks.js`, saved by their place in that list).

- A tool with `use.draws` works on Gotchii and on every thing that is `drawable`: `GrabSystem` brings its tip there, `held` draws from where the tip was to where it is.
  A press on the paper always draws; beside it, a press puts the markers down. The primary action uncaps the next colour.
- **Paper**: 22 × 21 texels on the top sheet, one character each (`.` or the colour). Its primary action, in the hand, is a new sheet. It is a flat thing: `meets(ray)` says
  whether it is pointed at (§8), and `footprint.bulk` how little it hides or is hidden for the free places (§8.1).
- **On him** (`src/gotchii/ink.js`): `applyCare({ kind: 'draw', colour, from, point, fine })` colours his skin along the way. Each of its small triangles has 16 cells, about 2 mm wide; a line is `WIDTH.wide` to
  each side, and `WIDTH.fine` when it is drawn from near (§10.7). A triangle that is all alike is coloured itself; the cells of the others are a thin layer over it (`src/gotchii/inkCells.js`). A triangle is worth
  `CARE.ink.each` of dirt, together `CARE.ink.most` at most. Washing takes the ink off around the sponge and its dirt with it; dirt never goes under what the ink that is left is
  worth, so washing elsewhere does not do it. Towel and brush do nothing to it. Inside-out he cannot be drawn on or lose any. It lies over his water tattoos (`src/gotchii/tattoos.js`). `gotchii.ink` is how many triangles' worth there is.
- Saved, by the game: the open colour (`Markers has Colour`), the drawing (`state.paper`; both through `src/views/three/tools.js`) and his ink (`state.ink`, VIEWS.md part 6.5; `gotchii.kept`, `src/gotchii/kept.js`, says it and follows it). Reset › Scene: a blank sheet, the first colour. Reset › Gotchii: no ink.
- The `care` event of kind `draw` is the other place where mood will come in.

**`controller` and `controller-2`** (`src/objects/controller.js`; every number of how he plays is in `PLAY`). One body in two colours. The primary action presses a button (event `act`).

- **In front of him** is where his lies: at most 5 cm aside, and up to 3 cm between the two. With his in the hands, a press on him or on the table before him puts it right
  there, with the hint (`front: true`, §8.2).
- **He mashes it** in bouts with pauses, shorter ones for 3 s after the player pressed a button of the other one: `gotchii.mash(side)` shoots a stub of him out to it, and each hit is
  `applyCare` `play`. Not when he is tired (fatigue over 0.85), inside-out, in the hands, falling or rolling, under the whole blanket, or on the pillow.
- What the buttons do is up to the console (§10.5), which goes by `act`: who pressed. `own.inFront()`: whether one lies in front of him.
- Saved: their places only. Reset › Scene puts his away from him again.

### 9.7 The objects of the bed

`src/objects/bed.js`: definitions and bodies. Their home is the place `bed` (§10.3). Checked there by `scripts/check-bed.mjs`.

**Blanket** (`blanket`, one or two hands): folded on 3 x 2 squares, a bunch in one hand, spread between two. It has two places on Gotchii, never both, and never with the towel there:
- `gotchii.top`, held in one hand (`fits.hands: 1`): around his head and back, his face free. He settles.
  **Tucked in** (`src/objects/tuck.js`): a bare hand low on one of his sides, in a poke, a stroke or a press, draws that end across his front, up to the chin (Gotchii tells what is in `gotchii.top`, `patted(point)`).
  With both ends in `gotchii.tucked` is true: he snuggles once (`felt` `tucked`), settles to 1, and his lids are heavy (`CARE.comfort.tuck`); the rest it gives him is the text's (`Dozing`, `src/story/world/bed.story`). His mouth stays free. Lifted he comes out of it (`act` `loose`), and it
  is gone when the blanket is taken. Whether it is around him and which ends are in is the game's (`src/views/three/bed.js`, VIEWS.md part 6.1): a pat shows at once and is `Toma tucks Blanket at Left.`; `ends()` and `tuck([left, right])` of the blanket are the picture's. `tucked=1` in the address tucks both in as soon as it is around him.
- `gotchii.cover`, in two hands, or in one while he is inside-out: over all of him, from the floor up. `gotchii.hidden` is true, `applyCare` gives 0 and his voice is muffled.
  It follows his breathing: a host may have `swell()` → its stretch now, handed to the guest's `userData.show`.
- Both slots shut while he turns; `objects.update` lets go of whatever is in a slot that is shut.
- **Startle.** A definition with `startles`, taken off its host and `MOTION.whisk.reach` cm away within `MOTION.whisk.time` s, calls `host.startle()`:
  a hop, wide eyes, `felt { how: 'startle' }`.

**Pillow** (`pillow`, `src/objects/pillow.js`, always both hands): 4 x 4 squares, the same as Gotchii's.
- **He sits on it**: its slot `pillow.seat` takes Gotchii, who has `slot` and `fits` like an object. In a slot he has no `spot`. `gotchii.ride()` puts him where the seat is, called by
  `objects.update` before what lies over him. So slots nest: `slots.hosts(it)` goes up, `slots.stack(it)` is everything that goes along. Taken away from under him, he steps off (`it.stepOff()`).
- **Pressed on him**: `use.above` makes the controls hold it flat on `it.crown()`, the top of him now; the pillow calls `gotchii.squash({ strength, hard, by, dt })` while it is there. He
  flattens, and springs back when it stops: `felt` `squash`, `spring`. After 2.4 s it is `hard`: flatter, and `soothe` is told of a worse mood.
- **No squares left for it**: it goes under him, on his squares (`under` in `src/objects/index.js`).
- **A wall**: the primary action stands it on its long edge and lays it flat again (`action.stand`, `action.lay`; refused, `busy`, while something is on it or under it). Standing it covers
  4 x 2 squares (`it.footprint` changes), has no slots, presses nobody, and has a `fit` `around` him. `own.thing.wall()` → where it stands, or null. Right against him (`CARE.comfort.wall`)
  `gotchii.wall` is `'left'`, `'right'`, `'behind'` or `'before'`, else null: he leans on it, settles to 0.5, `soothe` is told of the mood, and `mist`, `blow` and `shine` from that side do not reach him
  (`comfort.shields(from)`). The ball bounces off it. The game has it (`Pillow is Standing`, `Pillow is at Gotchii`: `src/views/three/bed.js`), nothing is saved here; `pillow=up` in the address; Reset › Scene lays it flat.
- **Nest**: the blanket over him on the pillow (`gotchii.nested`): its rim is rolled up, `rest` is 2.2.
- **For others**: `gotchii.walled` is the same side whether he is covered or not, `gotchii.seated` that he is at rest in his slot, `gotchii.snuggle()` the small move and the `felt` `tucked` of the tucking in.
- **Fort**: the blanket over him while the pillow stands against him (`gotchii.fort`: where from him, `{ x, z, lies }`, or null): it is over both, `rest` is 2.2, and the pillow cannot be pointed at (`meets`).
  `src/objects/fort.js` makes its shape, the convex hull of the two, once for each way the pillow can stand; it is a screen for the flashlight like the plain cover. The game's `Fort is Standing` follows from the two and from both ends of the blanket being out: then the blanket goes over all of him.

**Hot-water bottle** (`bottle`, `src/objects/bottle.js`, one or two hands): 3 x 2 squares. Three ways to warm him; the numbers are in `CARE.comfort.warmth`.
- **Held against him**: `gotchii.warm({ amount, point, dt })` each frame. He leans into it and `gotchii.heat` 0..1 rises: his skin goes to the tone `flush`, and patches of the tone `blush`,
  of another lightness for Toma's eyes, grow on his cheeks. After 5 s
  too warm `gotchii.sweat` rises: beads, he leans away, and his dirt rises.
- **Beside him** on the table (`fits` `beside`, as the brush): warm to 0.4.
- **Under his blanket**: the slot `gotchii.under`, open while he is hidden, and `fits.through` lets the pointer be on the blanket. Only its neck shows; the blanket has a lump. Warm to 0.8,
  never too warm. The slot shuts when the blanket goes, and it lies on the table.
- The game has `heat` as `Gotchii has Warmth` (VIEWS.md part 6.5; `gotchii.kept`) and saves it. It passes in 25 s, under the blanket in 4 minutes. The bottle itself never cools.

**Plush rabbit** (`rabbit`, `src/objects/rabbit.js`, one hand, upright): 2 x 2 squares; the numbers are in `CARE.comfort.rabbit`.
- **Company**: within 15 cm of him, wherever he sits (`fits` `beside`), `gotchii.company` is true: he leans on it and settles to 0.4.
- **Puppet**: in the hand it turns to him, and within 28 cm his eyes follow it: `gotchii.watch(point)`, called each frame. Moved to and fro within 23 cm, it is
  `gotchii.play({ point, strength, tires, dt, by })`: he bobs after it, `felt { how: 'play' }`, and `applyCare` `play` tires him. The primary action squeezes its squeaker (`act` `talk`), and
  `gotchii.answer()` replies after a moment.
- **Rival**: a click on him puts it on his head (`gotchii.top`, shared with the towel and the blanket, one at a time). `gotchii.sulk` 0..1: he is lower, his lids half shut, he looks away, and
  every 3.5 to 7 s he shrugs, `felt { how: 'sulk' }`.
- Under the blanket and inside-out he answers nothing. Saved: its place only.

**Music box** (`musicbox`, `src/objects/musicbox.js`, its tune in `lullaby.js`, one hand, upright): 3 x 2 squares with its crank.
- **Winding**: the primary action gives the free hand a script source (§7.3) for 1.2 s; it turns the crank twice, which is 0.34 of the spring. Pressed again meanwhile it goes on. When that
  hand holds something: `refuse`, `why: 'busy'`. The crank is on the side of the free hand. Let go, laid down or reset, the script ends (`stopWinding`).
- **The tune**: `makeTune(seed)`, 48 steps in F made up by rule, the same one always. It runs on the game's time in `held` and `idle`, so a pause stops it: each note is an `act`
  `{ what: 'note', midi, loud, muffled }`. A full spring lasts about 75 s; from 0.35 left on it slows, to 0.28 of its speed, and stops.
- **He listens**: `it.playing()` → `{ pace, at, bar, muffled }` or null, read by `comfort.js`; the numbers are in `CARE.comfort.music`. He sways once each way in two bars (`lull`), his lids sink as it
  slows (`drowsy`), and his fatigue falls by 1/200 a second, awake or not.
- **Under the pillow**: the slot `pillow.under`; the pillow has a lump there. The notes go through a low-pass, his lids are heavier and he rests 1.6 times faster.
- **Stopped**: its crank is a fixture of its own, `crank` (there while the box is), that `meets` a finger only while there is spring left, and never the hands that hold the box. A poke stops the
  tune and keeps the spring (`act` `stop`), the next lets it go on (`go`), and so does winding. The rest of the box is picked up as ever.
- Saved: `{ wound, at, side, stopped }` (`musicbox=stopped` in the address, told to the game), so it goes on after a reload. That it is wound and plays is a fact of the game. Reset › Scene lets the spring down.

**Flashlight** (`flashlight`, `src/objects/flashlight.js`, one hand): 2 x 2 squares, round, so it can lie pointing anywhere. The primary action switches it (`act` `on`, `off`).
- **The beam** is one spot light, `flashlight-beam`, in `game.world` (inside the object the stable renderer would drop it to the screen's grid, §15), always there and dark when it is
  off, so no material is compiled again. In the hand the flashlight turns to him within 44 cm, else ahead and down. Nothing casts shadows: when its axis meets him, the light ends 3 cm behind his middle.
- **On him**, each frame: `gotchii.shine({ from, amount, dark, close, dt, by })`. `dark` is `darkness(game)`, 0 to 1 from the bulb, the lamp of the place (`handLamp`, §10) and `room.daylight`. From before him: `gotchii.watch(from)`, a blink, and
  `gotchii.glare` 0..1 on his lids. Numbers in `CARE.comfort.light`.
- **Through him**, from behind or within 15 cm: `gotchii.glow` 0..1. `src/gotchii/glow.js` paints it on his skin and his lining: pink where the light goes in, red across from it, and the dark shape of something
  curled up that turns, stretches now and then, and moves at 7 pictures a second. In the dark the paint is up to 13 times as bright; in a lit room hardly more than his skin.
- **Laid down near him** (`fits.aims`, within 11 cm of his edge, any side) it points at him: that is how it gets behind him.
- **The tent**: the slot `gotchii.tent` under his blanket, beside `gotchii.under`. `src/objects/tent.js` paints the blanket a colour per triangle: warm, with his round shadow; the spot light becomes the spill on the table before him.
- **Shadow puppets** (`src/objects/figures.js`): with him covered and the beam from outside, a hand that does not hold the flashlight throws its shadow on the blanket. `pipeline.mirrors` draws the hand in ink
  from before him into a picture of 96 texels, and the blanket's material (`takesShadow`) looks each point up in it: the shadow is 0.52 to 0.62 of the hand's size, kept near the middle on the lit side, and falls as if the light stood most of the way to the player's eyes.
  A hand driven alone over the bare table before him, in the beam, makes a figure (`FIGURES`: `rabbit`, `dog`, `cat`; `it.plays`, §8). A click is the next one; it talks while the button is down or the hand moves
  (`act` with its id), and he laughs, `felt` `play`. On him, on a thing, or in `both` mode the hand works as ever. The blanket saves `{ figure }`; `figure=rabbit|dog|cat` in the address sets it. Reset › Scene: the rabbit.
- What it would do to his mood goes through `soothe`; what it shows of his health has its place in `glow.js`: the shape inside. Saved: `{ on }`; that it is lit is a fact of the game, and `flashlight=0|1` in the address is told to it. Reset › Scene puts it out.

**Comfort** (`src/gotchii/comfort.js`, numbers in `CARE.comfort`), read from the slots each frame: `settled` 0..1 (slow deep breath, heavy lids, no twitch) and `rest`,
which multiplies how fast fatigue falls inside-out (1.6 when covered, 2.2 in the nest).

**Not there yet: warmth, mood, health.** `gotchii.soothe({ state, amount, by })` is called with what each object would change (`soothes` per second in `CARE.comfort.by`); it changes nothing and returns 0.

### 9.8 The objects of the wardrobe mirror: the instant camera and its photos

Definitions in `src/objects/mirror.js`; they are at home at the place `mirror` (§10.4), beside Gotchii at the start. Checked by `scripts/check-camera.mjs` (on a desk that is the only place) and, at home, by `scripts/check-mirror.mjs`.

| id | Category | Hands | Footprint, slots | What it does |
| --- | --- | --- | --- | --- |
| `camera` | play | two, forces `both` | half 5.2 × 3.6 (3 × 2 squares); offers `camera.out` | takes his picture |
| `photo-1` … `photo-12` | play | one (`pinch`), tilted to the eye | half 3.5 × 3.76 (2 × 2 squares); sits in `camera.out`, on another one: `photo-<n>.over`, or on the mirror: `glass-<n>.photo` | is looked at, and drawn on |

**`camera`** (`src/objects/camera.js`).

- **Framing**: `use.frames`. While the player points at a thing with `touch`, the hands do not go to it: `own.frame(it, point)` says where they hold the camera, before him and above him, and it
  looks at him. It goes a part of the way with the pointer.
- **The picture is taken** by a press on him, or by the primary action wherever it is held. It waits until the camera is in its place, 0.7 s at most (a finger lands at once).
- **`takePicture(game, { matrix, fov, size, hide })`** (`src/render/snapshot.js`) draws the world from the lens at 32 × 32 with the scene chunk of the composite, so it has the game's own light
  steps and colours; what is seen in the mirror too, with its bank of fog (§10.4); no hands, no outline, no vision, and without what is in `hide`. → text of 2048 characters, 4 bits for each channel. Both renderers give the same picture.
- **The flash** is one point light of the world (`camera-flash`), always there and dark but for a moment: a light that comes and goes would recompile the materials, and one inside the camera would take it
  off its own pixel grid (§15). The picture is taken in its light, before he blinks.
- **`gotchii.dazzle()`**, when he is in the lens and near: he blinks, squints for a while (`felt` `dazzle`) and `soothe` is told of a slightly worse mood. Inside-out or under a blanket: nothing.
- Events `act`: `shutter`, `eject` (the motor), `empty`. Saved: its place. Reset › Scene: at its spawn beside him; a photo in it stays in it.

**Photos** (`src/objects/photo.js`). A definition with `made: 'photo'` is not one of the objects of a place, nor one to try: another thing makes it, up to as many as there are definitions (12).

```js
objects.stock('photo')                   // those that are still to be made: the film
objects.produce('photo', { slot, own })  // the next one, in that slot
objects.setAside(it, { x, z })           // out of its slot, onto the pile, or to the nearest free place → false: there is none
objects.discard(id)                      // gone for good
                                         // `swept: true` in the definition: Reset › Scene does that to those that are here (the notes, §10.5)
```

- It slides out of the camera and develops in 14 s, wherever it is: first the dark parts, then the greys, then the colours. The primary action in the hand shakes it (`act` `shake`, a seventh more each time);
  once it is developed it throws it away (`act` `tear`), when pressed again within 3 s.
- The next picture puts the one that is still in the camera on the **pile**, or beside. A pile is slots over slots: a photo laid on another one sits in its `over`. The top one is taken first.
- Developed, it is `drawable` (40 × 43 texels, a line is two wide): the markers write on the border and the picture. `src/objects/sheet.js` is what it shares with the paper.
- **It is never lost by itself.** Saved: its place and how much of it has come; the picture and the marks are the game's (`state.photos`, VIEWS.md part 6.5; `src/views/three/tools.js`). Both resets keep it, as it is: Reset › Scene leaves it where it lies, or near there when the place's own
  things need the room, or on the pile. With no room at all it is out of sight but kept in the record, and comes back at the next load or reset with room for it. It stays when the camera leaves.
- **It is where it was left**: with several places (§9.5), a photo waits in the place where it lies, also when that is not the home of the camera.
- **On the mirror** (`src/objects/onGlass.js`, checked by `scripts/check-onglass.mjs`): seven places along the edges of the glass, `glass-1` … `glass-7`, fixtures of the place `mirror`, each with the slot `photo`.
  They cover the painted stickers and photos, but not the one that is turned round; the middle stays free. They are found (`meets`) only while a hand holds a photo: the nearest free one within 10 cm of where the pointer meets the glass, so nothing else can be
  done to them, and with all seven taken a press puts the photo on the trunk. `act` `stick` and `peel`. A stuck photo is a thing like before: it can be taken, written on where it hangs, seen through the magnifying glass, and is in other photos;
  only no pile starts on it (`over` is shut). It hangs there after a trip, a reload and both resets.
- With `casts()` false (in a slot) a thing has no shadow of its own on the table. `def.sounds` names the sounds of a kind (`photo.grab` for all twelve).

### 9.9 The objects of the windowsill

`src/objects/window.js` lists them, one file each; they are at the place `window` (§10.6). Checked by `scripts/check-window.mjs [id]`, which tries them on the desk, with the sponge, the paper and the ball, as if that place did not exist.

| id | Category | Hands | Footprint, slots | What it does |
| --- | --- | --- | --- | --- |
| `mister` | care | one (`grip`) | round, half 3.7 (2 × 2 squares); no slots | a puff of fine spray: he is damp and cooler |
| `handfan` | care | one (`grip`) | round, half 3.7 (2 × 2 squares); stands beside him, aimed at him (`gotchii.side`) | wind: he dries and cools, light things go |
| `magnifier` | care | one (`pinch`) | half 7.1 × 3.7 (4 × 2 squares); no slots | shows what is small; in the sun a hot spot |
| `globe` | comfort | one (`grip`) or two (`cup`) | half 3.8 × 3.8, round; no slots | shaken, it snows; he watches and calms down |

**What flies and what drips** (`src/objects/specks.js`) are cubes in `game.world`, not in the object, so they never take it off its own pixel grid (§15). `createSpecks`: a pool of cubes in the air,
with drag, a part of gravity, and a wind. `createBeads`: a pool of drops, each at a place of a thing's body, so it goes along with it, or on the table; they dry, faster in a wind.

**Plant mister** (`mister`, `src/objects/mister.js`).

- One pull is one puff (`act` `spray`): the primary action, or by itself every 0.5 s while it is pressed on him (`use: { kind: 'mist', own: true }`). In the hand it stays upright, its nozzle to the middle of the picture;
  the tip is 9 cm before the nozzle, so it stops short of what the player points at.
- **On him**: `gotchii.mist({ from, amount, by })`, `amount` = how much of the puff he takes, by the angle and the way to him. It is `applyCare` `mist` (raises `wet` to 0.55 at most), takes some of his heat,
  he blinks and draws back (`felt` `mist`), and `soothe` is told of the warmth. Numbers: `CARE.mist`. Under a cover: nothing.
- **Damp hair**: between `CARE.wet.eases.from` and `.to` a brushing takes `times` as much: `Brushed Damp` of `src/story/world/desk.story`, in every view.
- **On things**: rays from the nozzle, past him; where one meets a thing, the geranium or the table it leaves a drop, which dries in 9 s. What takes water (`takes.flag` `wet`, the sponge) gets some.
- Saved: its place. The drops are not. Reset › Scene: home, no drops.
- In the wind of the fan (`carries`) the puff reaches him from wherever it is sprayed into it.

**Hand fan** (`handfan`, `src/objects/handfan.js`).

- The primary action switches it (`act` `on`, `off`); the blades take a moment. It runs in the hand, on its foot, and in a reload. That it runs is a fact of the game (`Handfan is On`), and `handfan=0|1` in the address is told to it.
- **The wind** goes along its +X, a cone 40 cm long. `windAt(point, target)` → the speed of the air there, cm/s: the spray and the drops ask it. `carries(point)` 0..1: how much of what is let go there gets to him.
  Nothing stops it: it goes through things. In the hand the fan turns, 0.6 rad at most, to him or to a light thing within 10 cm of the place pointed at.
- **On him**: `gotchii.blow({ way, amount, dt, by })` each frame: `applyCare` `air` (lowers `wet`), heat, faster while damp, `felt` `blow`, `soothe` of the warmth (where "too long and he is cold" will come in).
  He leans and squints, and `hair.update({ wind })` bends each lock over with it. `gotchii.blown` 0..1. Numbers: `CARE.blow`. Under a cover: nothing.
- **Light things** have `light` in their definition: `true` (paper, photos) sails to a free place downwind (`placement.find`, `act` `flutter`), or with none only lifts; `'rolls'` (the ball) is thrown by it. Only what lies on the table; not what is held or in a slot.
- Saved: `{ on }`. Reset › Scene: home, off.

**Magnifying glass** (`magnifier`, `src/objects/magnifier.js`, its pictures in `lensView.js`).

- In the hand the glass turns to the player's eye and stands above the fingers: the body turns about the grip, `body.position` too, and `release` takes the thing out of the hand from there.
- **What it shows**: what lies behind the glass, seen from the camera (`interactables.pick`), nine times a second. `paintLens(put, { view, x, y, time, … })` draws one of the `VIEWS`, 15 × 15 texels that move with the place looked at:
  `skin` (with `dirt`: a flea), `hair`, `mouth`, `lining`, `face`, `sponge`, `cloth`, `paper` (with the ink there, `own.inkAt(point)`), `photo`, `mush`, `water`, `wood`, `globe` (who lives in it), and `thing` for the rest. A new object gets
  its picture in `VIEW_OF`, or its colours in `PLAIN`. His health will add its own pictures to `skin`. The face is within `FACE.near` of a fixed direction of his skin (`act` `found`).
- **The sun**: `inSun(game, point, way)` → 0..1, whether a straight line from there through the panes meets it, from `room.daylight.sun` and `WINDOW`. The spot lies where the ray through the middle of the glass meets the first thing,
  or, where the sun comes from the front and there is nothing (the sill), the first thing a little below what one looks at through it (`THROWN`); brightest `SPOT.focus` cm behind it, and still burning from as high as the hand is over the bare table (`SPOT.beyond`, `SPOT.reach`). It is a mesh of `game.world`, `sunspot`, not a light.
- **On him**: `gotchii.burn({ point, amount, dt, by })`: his heat rises, he flinches every so often (`felt` `burn`), `soothe` of warmth and mood. Numbers: `CARE.burn`. Under a cover: nothing.
- **On what is `drawable`**: held at one place for about a second it draws a dot in the darkest ink there, with smoke, and `scorch` each frame. Other things take no mark.
- Saved: its place. Reset › Scene: home.

**Snow globe** (`globe`, `src/objects/globe.js`).

- The far half of the glass is drawn from inside, as a sky; of the near half only its shine. Nothing is transparent. The flakes are one mesh of its body, so they are drawn on its own grid.
- **Shaking** is what the plush rabbit calls a wiggle: the way it goes less the way it gets, `SHAKES`, times `both` in two hands. It sets `stir` (0..1), how wild the water is, which comes to rest by itself; flakes go up, whirl and sink,
  each at its own pace, onto the ground or the roof (`floorAt`). `act` `shake`, and `chime` while it snows calmly. The wind of the fan (`windAt`) stirs up to `TREMBLES`.
- **On him**: while flakes fall within `SEES` cm of him, `gotchii.marvel({ point, amount, dt, by })`: he watches it, he settles, his fatigue falls (`comfort.snow`, `lulls`), `soothe` of mood. Numbers: `CARE.comfort.snow`. Not inside-out,
  nor under a cover.
- Saved: its place; the snow lies after a reload. Reset › Scene: home, the snow lies.

### 9.10 The jar of candies

`src/objects/jar.js`, sounds in `src/sound/sweets.js`, checked by `scripts/check-jar.mjs`. `jar` is round, 2 × 2 squares, taken with one hand or two, upright in the hand, and in the desk's
`spawns`. **Its glass is opaque** (a transparent thing has no pixel grid of its own, §15): the wall is drawn from the inside only, so the side toward the player is open but for its glints.

- **It spills only when the player means it**: by the primary action ("Let it fall"), or thrown (`toss`, §7.4). Put down with a press, let go of with Q, or taken out of the hand by the game (another place, a reset), it stands, however fast the hand moves. Every number is in `FALL`.
- **The fall**: it drops, tips over its edge and lies on its side on 3 × 2 squares (its `footprint` changes), its mouth the way the hand went, or else to where there is most room. Where it cannot
  lie it lands standing. Seven of ten of those in it fall out, eight at most, fewer when there are few free squares (event `spill`); they are the pieces of a stage (§8.3). It lies there until it is taken up.
- **`candy-1` … `candy-12`** (`CANDIES`, `def.of: 'jar'`): real things, one square each, taken with two fingers. In the jar they are not in `objects.list`: what is in it is those that are neither out
  nor eaten. `objects.emerge(id, at)` brings one out, `unspawn(id)` puts it back. Pieces are always at the
  place of their thing: when the jar goes along to another place, those that lie about are in it again, and a candy in the hand is put down first. A definition with `of` belongs to no place and is not one to try.
- **Back in**: the slot `jar.mouth`, open while the jar stands or is held. **To his mouth**: he eats it, `feed` 0.05, and it is gone until Reset › Scene.
- **In the text** (`src/story/world/desk.story`): `Jar has Candies 12`, and the Action `Giving A Candy`, `Toma feeds Gotchii at the Jar.`, which takes one. The candy that is held to his mouth is that deed (`src/views/three/desk.js`); how much of his hunger
  it takes is the text's. One that is given in another view goes from the jar here, before those that lie about (`own.agree(left)`). Where the jar stands is the text's: `Jar is on the Bed.`
- Saved: whether the jar lies, which ones are eaten (how many, the game says); for each candy that is out its place and turn. Reset › Scene: the jar at its place, all twelve in it.

### 9.11 What Gotchii wears, and his hair

At home before the wardrobe mirror (`home: 'mirror'`, §10.4), listed in `src/objects/mirror.js`. What is worn is a guest in a slot of his, and has `worn: true` in its definition:
it goes along to another place with him, stays on him there, and is home again after that place's "Reset › Scene". That he has the hat on or down over his eyes, that it is cut, and that he is in the sock is so in the game
(`src/story/world/mirror.story`, VIEWS.md part 10.2): the 3D shows it, says its own (`src/views/three/bed.js`), and has the look of it here.

- **Slots** `gotchii.hat`, `gotchii.eyes`: open while he is right side out and has nothing on his head or over him. Their frame is his own (`object.matrixWorld`), at the crown of him at
  rest, so the cloth leans and rolls with him. Turning inside-out throws it off. A towel, the rabbit and the blanket find no room on it.
- **Cloth** (`src/objects/worn.js`): `createWorn({ axis, rings, … })` is a net of anchors (`makeAnchor`, shape.js) a little out from his skin; `wear(game, it, parts)` gives the thing its `fit()`,
  which Gotchii calls at the end of his frame: `gotchii.surface` puts every point where his skin is now, so no squash, dent or swelling comes through. Without him (the outline of
  where it would go) it has his shape at rest.
- **What he makes of it** is in `src/gotchii/dress.js`, its numbers in `CARE.dress`.

**Wool hat** (`hat`, `src/objects/hat.js`, one hand or two): 2 x 2 squares, round, a toque with a bobble. How many hands hold it chooses the slot (`fits[].hands`):

- **Two hands: `gotchii.hat`**, on right, back on his head, eyes free. He settles (0.35 of the way), sits a little taller, and `soothe` is told of warmth and mood, which do not exist yet. All care works.
- **One hand: `gotchii.eyes`**, pulled down to his mouth; two bumps in the wool are his eyes. `gotchii.blind`: he holds his breath and does not move (`felt` `freeze`), and after 3.5 s he sleeps (`felt` `doze`,
  `gotchii.dozing`): slow deep breath, and his fatigue falls with the game's pulse, by 0.125 in 15 s, half of what inside-out gives (`Dozing Under The Hat`). A poke, a hit or a start wakes him: he freezes again. He sees no light, flash, toy or
  snow, and neither rolls nor plays. His mouth is free. `gotchii.asleep` stays what it is: inside-out and settled.
- Taken off he blinks (event `act` `off`); whisked off he starts, like under the blanket. Saved with the game. Sleep is not saved: after a reload he freezes first.

**Sock** (`sock`, `src/objects/sock.js`, one hand): 2 x 2 squares. Which way he is turned chooses the slot; not with a blanket, a towel or the rabbit on him. Taken by its cuff.

- **`gotchii.sock`, right side out: a costume.** The toe is over his face with a wide hole for both eyes, the cuff around his foot; mouth and hair are under it (`masked` in face.js, `veil` in hair.js), his voice is muffled.
  He sees, blinks, watches, plays. The hat goes over it, on right or down: the full outfit (`CARE.dress.outfit`, a hook for his mood).
- **`gotchii.bag`, inside-out: a sleeping bag**, open at the top. Fatigue falls 1.5 times faster (`Resting In The Sock`; the blanket gives 1.6), and he settles.
- **In both** `gotchii.wrapped` is true, like under the blanket: no care, spray, wind or sun reaches him, and he keeps his warmth. `soothe` is told of warmth and mood.
- **`gotchii.pocket`**: while he is in the bag, the hot-water bottle goes in upright beside him, its cap over the rim; the cloth goes around it (`lump` of `createWorn`). It warms him as under the blanket.
- Turning him either way throws it off, and the bottle out of it. Saved with the game. `arrange` puts the sock on before what goes in it.
- **A puppet** (`src/objects/puppet.js`): the primary action puts it on the hand that holds it (`action.puppet`, `act` `puppet`), and takes it off again (`action.unpuppet`, `bare`). It stays held; `it.grab` changes to `ON_HAND`,
  whose negative `depthBias` hides the hand in the cloth. The hand gets a `script` source with a mind of its own (intents with `part`, §7.3), and the mode is forced to the other hand (`grab:sock`), which the player drives as ever.
  `own.thing.puppet()` → `{ side, does }` or null. What it does, one after the other, seeded: `talk` (a phrase of 3 to 7 syllables, `act` `say`, each opens its mouth), then `listen` while he answers (`gotchii.answer()`),
  `tease` (it goes to him and nibbles, `act` `nibble`, `gotchii.play()`), `player` (it looks at the player, at least every 14 s), `work` (at what the other hand does to him), `look`. He `watch`es it while it is about him.
  With him covered, inside-out, blind or asleep it only looks around. It stands beside him on its hand's side, nearer to the player on a narrow screen, and as high as what lies there asks. It goes along to other places.
  Put down, or with a reset or a cut that lays it down, it is a sock again; after a reload it is a sock in the hand, as the game has it, so nothing of the puppet is saved.

**Comb** (`comb`, `src/objects/comb.js`, one hand): 3 x 1 squares. `use: { kind: 'comb', zone: 'hair', rub: true }`, and `how()` gives `applyCare` its `style`. The primary action goes through
`STYLES` (`part`, `spike`, `flat`; `act` `style`), its button names the one it combs (`action.comb.*`); `comb=part|spike|flat` in the address is told to the game, which has the style (`Comb has Style`). Reset › Scene: the parting. Numbers: `CARE.hair`.

- **With more tangle than 0.3 it snags**: every 0.7 s of combing a tug (`felt` `snag`), he jerks and blinks, 0.012 of the tangle comes out, `soothe` is told of a worse mood; no style. So: the brush first.
- **After that it sets the style** of the blotch under it, all of it in about 1.5 s, with `src/gotchii/hairdo.js`: per blotch `{ style, set }`; `arrange` moves each lock from where it stands by itself to where the
  style has it, `set` of the way. Another style first takes the old one away. A little tangle goes too.
- **Damp hair** (the mister; `CARE.wet.eases`) takes it 1.5 times faster. A style stays as long as nothing undoes it: water while he drips (5 s), the brush, hair that gets more tangled than 0.3 (at once); and
  the top of his head goes flat under a hat or the sock: hat hair, at most 0.6 of it.
- Saved with Gotchii (`hair` in his record, only when there is a style), cleared by Reset › Gotchii.

**Hair scissors** (`scissors`, `src/objects/scissors.js`, one hand): 3 x 1 squares, `use: { kind: 'cut', own: true, cuts: true }`. The primary action snips once (`act` `snip`); pressed on something they snip every
0.38 s. Only what is hair is cut. Numbers: `CARE.scissors`.

- **`gotchii.trim`**: every lock within 15 degrees (7.5 from near, §10.7: one or two locks) gets 0.55 of its length, 0.1 at the shortest (`long` of each lock in hair.js, so a cut has a shape). Of what comes off, some falls on him (`applyCare` `cut`: dirt) and
  the tangle in it goes.
- **It grows back** in 10 minutes (with `live` and `pass`). Of the locks cut to the skin a third comes up 5 to 20 degrees outside its patch, never toward his face, and stays there.
  Saved with the game (`state.hair`, VIEWS.md part 6.4); Reset › Gotchii gives him all of it, where it was.
- **Tufts** (`src/objects/tufts.js`, `game.objects.tufts`): each cut drops one on the table around him, 24 at most, on no square of the grid and in nobody's way.
  Wiped off (`act` `sweep`) by a bare hand pressed on the table (`controls.touching(side)`), or by the sponge, the towel or the brush carried over them (`controls.over(side)`). The hand
  fan aims at them and blows them along, over the edge too. Each place keeps its own (store `tufts`), as many as the game says (`Desk has Tufts 3`, `src/views/three/litter.js`); Reset › Scene clears this one's.
- **On the wool hat** (`cuttable`, a press like on Gotchii: `cutsUp` in GrabSystem.js): two holes (`act` `cut`, two tufts of wool). Pulled down over his eyes he then looks out of them: not `blind`, no freezing, no sleep.
  Saved with the hat (`holed`). Only Reset › Scene brings a whole one. The sock has its hole from the start.

### 9.12 The menu "Hair": grow, shave, hair cream, hair removal cream

His hair is a **list of patches** (`src/gotchii/patches.js`): the three he is born with, always the first ones, and those that came of the cream. Each has a place on the globe of him, a radius, a length, a
thickness, and locks; each lock has its own length `long`, 1 as it was born. `src/gotchii/hair.js` draws them all in one mesh with room for `HAIR.locks`; the three are, up to their first length, the same to the
last corner as before there were others (`scripts/lib/hairPin.mjs`). Every number: `src/gotchii/hairConfig.js`.

```js
gotchii.groom.why                  // why nothing can be done now: 'inside' (out) | 'covered' | null
gotchii.groom.grow() → boolean     // all of it a step longer, seen within a second and a bit; isLongest: there is nothing left to grow
gotchii.groom.shave({ point, dt, by }) → { cut, tuft }   // the razor is on him there, each frame
gotchii.groom.plan(point) → { how }   // what a dab there would do: 'new' | 'larger' | 'thicker' | 'rub', or why not: 'inside' | 'covered' | 'eyes' | 'mouth' | 'bald' | 'full' | 'thick'
gotchii.groom.dab({ point }) → { how }   // the dab; groom.rub(point, cm): something moves over it; groom.dabs: how many have not sunk in
gotchii.groom.dabBare({ point }), planBare(point) → { how }   // the same of the hair removal cream: 'bare' | 'rub', or why not: 'inside' | 'covered' | 'eyes' | 'mouth'
gotchii.groom.bald, .isBald        // the spots where nothing grows any more: [{ at: [azimuth, elevation], size (degrees) }]; whether he has no hair at all
gotchii.groom.own(), .isOwn        // his own hair back: the three patches as they were, uncombed, no bald spot. Reset › Gotchii does it too
gotchii.groom.coat(point)          // 'hair' | 'stubble' | 'skin' (`contact` calls all of a patch `hair`, also when it is shorn)
gotchii.groom.told()               // every patch as a part of the kind `hair` of BODY.md: [{ at: [azimuth, elevation], size (cm), length (cm), thick (0..1) }], with `comb` (degrees), `style` and `set` when it is combed, and `bald`: [{ at, size (cm) }] when it has bald spots. A patch with no hair left is not told
gotchii.groom.locks(), .longest    // [{ patch, long, dir }]; the longest `long`
gotchii.groom.ask(words)           // what `hair=` says, one after the other: `stubble`, `half` (the left half shorn), `long`, a number (so many times the first length), `az/el` (a patch there, grown: `20/-25`), `bald` (all of him), `bald:az/el` (a spot there)
```

- **Grow**: 0.5 more for every lock at each press, to 3 at most, each lock with its own start and speed. Longer than 1.5 a lock **falls** (`src/gotchii/hairFall.js`): up and over, then down along him, over what is in the way and never through him or
  the table; it sways, hangs together when tangled, streams in the wind and follows the comb. It may cover part of his larger eye, never the smaller one. Under a hat the locks of the top of his head are tucked in.
- **By itself** hair grows to 1 and no further; what was grown longer stays. `gotchii.hairLong` counts up to 1 only.
- **Stubble** (0.03 of the length): short dots on a skin that is tinted between them.
- **The razor** (`razor`, `src/objects/razor.js`): pressed on him, hair within 12 degrees of its blade goes down to stubble, and nowhere else. Event `shave` each frame it is in a hand. He holds very still for it (as under the hat); on bare skin it tickles (`felt` `tickle`). Tufts
  fall as from the scissors, some hair falls on him (`cut`), less than from the scissors. It cannot hurt him.
- **The tube** (`cream`, `src/objects/cream.js`): a press leaves a dab on the very place under the pointer (`src/gotchii/dabs.js`), five at most at once. It is cold (`felt` `cold`: a gasp, a blink, a little less warmth). Moving over it, with the tube or a bare hand, rubs it in; else it sinks in within 4 s. Then
  a new patch sprouts (`felt` `sprout`), 0.4 of its length at first. Within 9 degrees of a patch the dab makes that one larger, inside it thicker. At most 12 patches and 210 locks. Where there can be none the hand shakes and the tube says why (`own.words`, §11).
- **The other tube** (`remover`, `src/objects/remover.js`, made by `tube()` of cream.js; blue where that is rose, and so are its dabs): hair removal cream. A press, the dab, the cold and the rubbing are the same. When it is in, every lock with its root within 12 degrees (`HAIR.remover`) comes off
  (`felt` `shed`, one to three tufts on the table), and that spot is **bald for good**: `patches.isBald` keeps every lock out of it, those of the hair cream (`plan` → `bald`, in words over the action button) and those that stray after the scissors. Its skin has no stubble and no tint, and `contact` calls it `skin`. On bare skin it only tickles (`felt` `tickle`) and
  the spot is bald in advance. A spot that others cover is dropped; at 160 the two nearest become one. A born lock that is off stays in the list as `gone`, one of the cream is taken out, and a patch of the cream without locks goes. With no hair at all his tangle is 0 and the 3D says `Gotchii is Bald.` to the game (say.js): the text tells his bare head, the views `top` and `lcd` draw it, and brushing him anywhere is the deed `Brushing Him Bald`, which a story takes for any other brushing. Only `own()` undoes it, and its entry in the menu says so.
- **All three are things of a hand, not of a place** (`src/objects/hairTools.js`, `game.objects.hairTools`: `current`, `take(id)`, `putAway()`): no footprint, no slot, not in `objects.list`, nothing saved. They have `passing`: a press beside him does not lay them down, and a press on
  another thing takes that instead. The camera comes near with them (`closeWork`, §10.7); there `Escape` first steps back. They are gone (`act` `away`) with the action button, `Q`, `Escape`, their entry in the menu, whatever else is taken, a close-up, another place, or Reset › Scene.
- **It is the game's**, `state.hair` (VIEWS.md part 6.4), and saved with it. What is done here shows at once; `gotchii.groom.owes()` gives how it is then, for `control('hair', …)`, about once a second (`src/views/three/say.js`), and `gotchii.groom.follow(state.hair)` shows what the game made of it, in whatever view that happened. `gotchii.groom.begin(state.hair, words)`: as the game is found; dabs that had not sunk in have then. The record `gotchii` has nothing of it.

## 10. Scenes (package `scene`: `src/scene/`)

A scene is a place in the one bedroom (§10.1): a view, the things to touch there, and where things may be put. The places are listed in
`src/scene/defs/index.js`, in the order the player goes through them; a new game starts at the first. Five exist now:
`desk`, the desk against its wall, with a lamp whose long arm carries its head over the table and a small radio at the back, `bed` (§10.3), `window` (§10.6), `mirror` (§10.4) and `floor` (§10.5). Definition (`src/scene/defs/desk.js`):

```js
{ id: 'desk',
  part: 'desk',                                     // optional: the part of the room it plays on (`room.part`); without it, the whole room
  at: { position: [0, 0, 0], yaw: 0 },              // the place's origin in the room's plan (`room.seat`)
  background,                                       // colour beyond the set
  camera: { position: [0, 36, 44], target: [0, 4, -4], fov: 52,
            minHalfWidth: 0.42 },                    // the fov widens until this slope shows on each side
  handLamp: 'lamp',                                 // optional: which lamp of the room shines on the hands from near by, `lamp` (the default) or `nightstand`. The rest of
                                                    //   the light on them is worked out from the room (§10.1)
  eyes: { night: 1, day: 1 },                       // optional: how much brighter the world is drawn there than at the desk, without and with full daylight (of the hour, whatever the clouds take):
                                                    //   the eye gets used to a place far from the lights (`params.gain`); the hands go with it
  fixtures: ({ fixture, part, room, game }) => […], // optional: what can be touched there for good
  bounds: { minX: -38, maxX: 38, minZ: -24.8, maxZ: 17 },   // where things may be put, whole; y = 0
  surface: { cell: 3.8, x: -38, z: -43.8, cols: 20, rows: 16,   // the grid (§8.1): its corner at the back left
             props: [{ id: 'lamp', at: [-36, -36], half: [4.8, 4.8] }, …] },   // what stands there for good
  spawns: { gotchii: [0, 0, -2], sponge: [-32.3, 0, 1.8], basin: [-28.5, 0, -15.3], towel: [-13.3, 0, 11.3],
            brush: [13.3, 0, 13.2], spoon: [30.4, 0, 3.7], bowl: [30.4, 0, -13.4], jar: [-15.2, 0, -17.2] },   // on whole squares
  rest: [22, 3, 16],                                // the resting right hand (mirrored for the left)
  seats: { spoon: 'bowl.rim' },                     // optional: what sits in a slot (§8.2) at the start; its `spawns` entry counts while the host is elsewhere
  narrow: { aspect: 0.9, spawns, seats, rest },     // the layout of an upright screen; only this one has `seats` now
  looks: { front: { yaw: 0, pitch: 0 }, left: { yaw: 55, pitch: 16 }, right: { yaw: -55, pitch: 16 } } }
```

```js
scenes.current            // { id, def, handLamp ({ name, position, target, angle, … } in the world), group (the part of the room) and what else it gives (the desk: lamp: { group, head }, radio), fixtures, bounds, spawns, seats, rest, supportAt(x, z) → y | null,
                          //   raycastSupport(ray, target) → Vector3 | null }
scenes.list()             // ids
scenes.goTo(id, { fade } = {}) → Promise   // asks the game: `Toma goes to Bed.` (`game.places`); the cut comes of its answer. Resolves when it is over, or when he may not go
scenes.cutTo(id, { fade = 0.4 } = {}) → Promise  // the picture alone, for `game.places`: fade out (pipeline.setFade), swap, fade in; what is held goes along; emits 'scene:leave' and 'scene'
scenes.next(step = 1, { fade } = {}) → Promise   // to the next place of the list; it goes around
scenes.heading            // the id of where we are, or are on the way to while it gets dark
scenes.look(nameOrAngles, { duration = 0.6 } = {}) → Promise   // look-around: turns the camera only
scenes.looking            // the name of the look we have or are turning to: 'front' at first, after a cut and a reset; null for angles
scenes.lampOn             // room.lights.get('lamp')
scenes.setLamp(on)        // room.lights.set('lamp', on)
scenes.reset()            // the room's lights (`room.reset()`) and the view of this scene as at the start
scenes.chunk              // the sceneLook look chunk
scenes.params             // live numbers of the look (levels, dither, grain)
```

**A new place** is a file with its definition, its line in `defs/index.js` and its name `scene.<id>` in the strings (those of docs/SCENES.md are there). The control in the bar (§11), the key, the cut, the
first place and `scene=<id>` follow from the list. In the text it is a Place with its marks, its way, its following and its putting down (`src/story/world/room.story`), under the name of `src/views/three/names.js`. World coordinates in a definition are the place's own: `at` says where its origin is in the plan, and the surface is y = 0.

**Changing place.** Where Toma is, is a fact of the game (`state.here`). `src/views/three/places.js` has the picture cut to it, whoever asked: the bar, `G`, a story's button, or another view. The game is ahead of the picture by the fade.
The hands keep what they hold (§9.4), in the mode it asks for, and put down only what does not travel (`travels`, §8): Gotchii. While it gets dark they can still put a thing down, which then stays; in the dark, `controls.forget()` drops whatever they were about to do. Gotchii comes along as he is (his care, wet,
inside-out, ink), at the new place's spawn, out of the hands that held him. The other objects stay (§9.4). The hands appear there instead of flying. An open close-up closes. A cut to the same place keeps what is held.

`spawns` and `rest` follow the window's shape when they are read. `raycastSupport` returns the point where
a ray meets the table top inside `bounds`; below the front edge, the nearest point of that edge; else the
upright sides of `bounds` (nearer than the walls); else null (the hand then keeps its
aim). `fade` is the length of each half of a cut. Looks and fades run on game time: on a paused page they
need `time.advance`.
**The desk lamp** (`desklamp` in `defs/deskProps.js`): `LAMP` of the room's plan places the head, a
spot light and the same cone on the hands, so the three always agree. `position` is the middle of the shade's opening.
It is the room's light `lamp` (§10.1). The lamp is the interactable `lamp`, a fixture that `scenes` registers on scene entry and removes with the scene:
its pick sphere is the head (6 cm), its `object3D` the whole lamp (so the outline goes around all of it), and `onPoke`
turns it on or off. The
light ends 62 cm from the lamp, because nothing casts shadows and it would light the floor through the table.
**The radio** (`radio` in `defs/deskProps.js`) stands against the back wall, to the right. It is the fixture `radio`, whose touch opens its close-up
(§10.2); it has no `onPoke`. The scene only shows the radio:
its state is `game.sound.radio` (§11), which `scenes.update` reads each frame for the lit scale, the small lamp, the needle and the knob.
Both fixtures are in `scenes.current.fixtures`, and leave with the scene.
Scene lights are ordinary three.js lights inside the group; world materials come from
`worldMaterial()` (§12), so Gotchii and the objects are lit by the scene. The **scene look** chunk
posterises brightness to 9 steps with an ordered dither on pixels (near black it is raised with grey, so
that a trace of hue does not become a vivid pixel), then each channel to 14
without, plus a little static grain and darkening with depth. `look` turns the head: the
player does it with the two buttons for it and `←` `→` (`src/ui/sides.js`, §11), and scripts may. The package may tune the numbers of the definition;
the ids and the spawn keys are fixed.

### 10.1 The bedroom (`src/room/`)

There is one room, `game.room`, and every scene is a place in it: what a view shows behind or beside its subject is what stands there.
It is built once, when the first scene opens, and stays through every cut.

```js
room.plan                   // the numbers of src/room/plan.js: { minX, maxX, minZ, maxZ, floorY, topY, furniture, walls }
room.spot('calendar')       // a place on a wall for a thing of another package: { name, wall, size: [w, h], group }. What is added to
                            //   `group` hangs there: its origin is the middle of the spot on the wall, +X right, +Y up, +Z into the room
room.lights.names           // ['bulb', 'lamp', 'daylight', 'nightstand']; an unknown name throws in get and set
room.lights.get(name)       // whether it is lit (`daylight`: whether it is let in, at night too): the setting of the same name; of the lamp and the bulb, the game's fact (`link`)
room.lights.set(name, on)   // persists (say.js tells the game of the lamp and the bulb); shows at once in the world and on the hands; emits 'light', and 'lamp' for the lamp
room.lights.state()         // { bulb, lamp, daylight, nightstand }
room.lightAt(point, eye)    // the light of the room at a point of the world, for what is not lit by three.js: { strength (linear, a white surface; the mean of one that looks up and one that looks to `eye`), color, from }.
                            //   As three.js draws it, with the furniture in the way; without the desk lamp and the sun
room.daylight               // what comes in now: { color, strength (0..1), clear (the same without clouds), from, sun: { color, strength, direction } }. Strengths are 0 at night and when it is kept out.
                            //   from: world direction from the scene's origin to the window; direction: to the sun, in the plan's frame
room.refresh()              // main only: the daylight after a load
room.weather                // what is outside: { sky: 'fair' | 'rain' | 'storm', birds: whether they are there to be seen }
room.watched                // for the checks: where the bird is that Gotchii looks at (world), or null
room.strike()               // a lightning far away, now, and its thunder if a storm is heard; emits 'lightning'
room.temperature            // whole °C, 20 at the start. Setting it rounds, keeps it within room.temperatureRange ({ min: 10, max: 30 }), persists and emits
                            //   'temperature' when it changes; what is not a number throws
room.telly                  // the small TV by the rug (§10.5)
room.doorstep               // who stops behind the door, and what comes in under it (§10.5)
room.shade.on               // for the checks: whether the furniture stops the daylight
room.update(dt)             // for `scenes`: what goes on by itself, outside and in the room → whether its light on the hands changed
room.reset()                // the lights, the temperature and the small TV as at the start, nobody at the door; called by scenes.reset(). State added to the room joins it (§4)
room.group                  // the whole model; in the world only with the real scene package
room.part(name) (without a name: the whole room), room.seat({ position, yaw })   // for `scenes` only: what a scene plays on; and the room moved so that a place of
                            //   the plan is the world's origin, so that every scene has its surface at y = 0
```

**The plan**, cm. The room's frame is the desk's: y = 0 is the table top, the floor is at −72, the ceiling at 168, Gotchii's home is the origin.
220 × 303, from x = −125 to 95 and z = −43 to 260. What stands on the floor (`FURNITURE`) shares no spot; the shade under it is painted in the floor.

```
              x −125                      0                95
       z −43  +---shelf---------calendar--poster--corkboard-+     the wall `desk`
              |      |            DESK            |         |
              #      | x −60..60, z −43..21       |         o  plate (z −20)
     WINDOW   #  r   +----------------------------+         D
   z −24..82  #  a           Toma sits here                 D  DOOR z −3..71, its handle at z 2
              #  d                                 +------+ D
              +------------+                       | RUG  | |
  wall        |            |                       |      |TV    small TV and console, x 75..95, z 69..105
 `window`     |    BED     |                       +------+ |  wall `door`
              | x −124..−36|  +---------+                   |
              | z 60..260  |  |  TRUNK  | x −27..44, z 155..200
              |            |  +=mirror==+-------------------+     the mirror: x −17..20, z 203
              |            | NIGHTSTAND |     WARDROBE      |
              |  (pillow)  | x −33..6   | x 20..94          |
              |            | z 224..260 | z 205..260        |
       z 260  +------------+------------+-------------------+     the wall `bed`
```

| Thing | Where |
| --- | --- |
| window | in the wall `window`: z −24..82, y 10..118, a sill 18 deep whose board goes out 16 over the radiator (`sill.js`), the place `window` (§10.6), curtains drawn aside, the one by the bed so far that it does not hide the panes from there; behind it roofs and the sky of the hour, a picture with its own light that lights nothing |
| radiator | under the window: z −8..48, up to y −6 |
| door | in the wall `door`: 74 wide, 200 high, its handle at y 29 toward the desk; under the leaf a gap of 7 (`DOOR.gap`) with the lit hallway behind it (§10.5) |
| rug | x 26..74, z 24..104, its top at y −71.4: the table of the place `floor` (§10.5); a cushion lies at its far end |
| small TV | on a crate with the game console in it, by the wall `door` next to the door: x 75..95, z 69..105, turned to who sits on the rug |
| bed | the pillow at the wall `bed`, the foot board toward the desk, its duvet at y −20; the place `bed` (§10.3): from the pillows the window is on the left, the nightstand on the right |
| wardrobe | its two doors face the desk; the one toward the door is shut, the other is open and folded back all the way, beside the opening, and carries the mirror (`MIRROR`) on its inside |
| trunk | before the mirror, its flat lid at y −46: the table of the place `mirror` |
| spot `calendar` | wall `desk`, middle (5.5, 11, −43), 12 × 16: between the pencils and the radio, in the desk's front view on every screen. There hangs the wall calendar (`src/closeups/wallCalendar.js`, §10.2) |
| spot `plate` | wall `door`, middle (95, 28, −20), 13 × 18: beside the door, 100 over the floor. **It shows in the desk's look to the right only, not in its front view.** There hangs the thermostat with the light switches (`src/closeups/wallPlate.js`, §10.2) |

The radiator is a simple shape for a far view. Of the nightstand (`nightstand.js`) only the lamp can be touched, from the bed, until its scene exists. The desk with what stands on it for good is
built by `desk.js`, from `scene/defs/deskProps.js`; the bed by `bed.js`, wardrobe and trunk by `wardrobe.js`; the door by `door.js`, the rug with what is around it by `corner.js`. **From the desk**, the front view shows its wall; the look to the left the window wall, the look to
the right the door wall, with the corner in between.

**The room's lights.** A faint hemisphere light (`AMBIENT_LIGHT`), always there; the bare bulb, a point light at `BULB` (88 cm over the front of the table,
on a long cord, its light falling with the square of the distance) in the colour of 3000 K, `#ffb16e`, with the modest strength of a 30 W incandescent
bulb (some 350 lumens); the desk lamp (§10); and the lamp on the nightstand (`nightstand.js`), a point light in its shade at `NIGHT_LAMP`, warm and soft, gone after 240 cm, which the furniture stops (below):
it lights the bed, the wall and the wardrobe beside it, and nothing at the desk, the mirror or the rug. With the lamp dark the bulb alone keeps everything readable; with both dark, things can
just be made out. The bulb itself is above the picture in every view of the desk. The wall plate beside the door switches it and the desk lamp (§10.2), not the one on the nightstand, which is switched by a touch at the bed (§10.3). No light is added for mood: the
corners are dark because they are far from the bulb, and the end with the bed more so.

**The hands** are not lit by three.js. `lightHands` of `scenes` asks `room.lightAt` for the light at one point of the place, before the player (`HAND_LIGHT.at`), and gives them its brightness as the picture shows it (`params.gain` in it), its hue and
its direction: they are as bright as a white thing beside them, and never less than `HAND_LIGHT.least`, or the fingers run together. On top comes the cone of the place's own lamp (`handLamp`) for a hand that comes near it, and the
glow of the small TV. One light for the whole place: a hand that goes to a dark corner of it does not get darker. They get no patches of sun. What the hands get in the mirror is divided by the gain, since the glass gets it once more (`glass.js`).
Checked by `scripts/check-nightlamp.mjs`, against a white sheet beside the hand at every place, hour and renderer. For three.js the sky of a hemisphere light is on the side of the world's origin where the light is; the room moves with the place, so its two
hemisphere lights lean a little differently at each, and `lightAt` follows that.

**The daylight** (`daylight.js`). `daylightAt(hour)` mixes the lines of one table, `DAY`, which holds for each hour the colours of the sky and the houses, the share of windows with a
light in them, the stars, and colour and strength of the sky's light and of the sun's. To change a period, change its line. `refresh` in `index.js` shows it on every `clock` event. Three things follow the hour:

- **The view**: the picture behind the panes is painted anew, with the sun where the eye of the desk finds it (only low, at dawn and at dusk).
- **The light of the sky**: a point light just behind the panes, so the wall around the window and its frames stay dark against it, and a hemisphere light for what the room throws back.
- **The sun**: a spot light 40 m away, in the direction of the hour, with the panes as its picture (`SpotLight.map`). three.js looks that picture up through `light.shadow.matrix`, also without shadow maps;
  `daylight.js` writes that matrix itself, so that the picture lies on the plane of the panes. So the sun falls exactly where a straight line through the glass goes, on Gotchii and the objects
  too, in both renderers. After the panes the furniture stops it (below). The picture has to cover every line through the room, or the sun would shine past it.

**The furniture stands in the way of the daylight and of the lamp on the nightstand** (`shade.js`), without shadow maps. `BOXES` holds six boxes made from the plan: the space under the desk with its drawers, the bed, the trunk, the nightstand, the wardrobe
and the leaf with the mirror. The materials of the world work out how far the way from a point to the light goes through each of them; `soft` cm or more of that and the light is gone, so a shadow has a soft edge
that the look cuts into its tones. It holds for the sun, for the light of the sky and for the lamp on the nightstand. The hemisphere light, the bulb and the desk lamp are not stopped, and what is not in `BOXES` (Gotchii, the
objects, the small TV) throws no shadow. It comes with `worldMaterial()`: another material that is lit by the room takes `addShade(shader)` and `SHADED_LIGHTS` in the place of three.js's `lights_fragment_begin`, as `stable/texels.js` does;
the fogged glass of the mirror and the blanket, which have an `onBeforeCompile` of their own, go without. A point light is stopped when its `decay` is one of `STOPPED`; of the spot lights, the one with a picture, which is the sun. A thing of the plan that moves or is added needs its box here.
`shade.past` is the same outside the materials, for the hands. `room.shade.on = false` takes it away, for the checks: `scripts/check-shade.mjs` measures the light at points of the plan (`scripts/lib/probe.mjs`) and the time of a frame with and without it (`--cost`), which differs by 0.1 ms at most.

**The weather** (`weather.js`) follows the ambient sounds: `rain`, `storm` (over the rain), `birds`, else a fair day. It has no state of its own here (the game is told which one it is: `Window has Weather`, VIEWS.md part 6.1): `refresh` reads `game.sound.active`, also on the event `sound`, so what is saved
is the sound. `under(state, weather)` changes the daylight of the hour before anything shows it: a grey sky, no sun and no stars, 60 % of the sky's light in the rain, 25 % in a storm. Between the panes and
the picture move, on game time and in steps of 1/15 s: the rain (one sheet, two in a storm), drops on the glass, and three birds that sit on the wire over the roofs (`wire.js`), turn about, fly off and come back;
they are there by day only, and not in a storm. A storm has a lightning every 8 to 22 s, the first after 2 to 5 s: two soft pulses of the view and of the sky's light. **The thunder comes from the same call**, `strike()`, which emits
`lightning` with the seconds until its thunder, 0.9 (near) to 2.8 (far); `sound` puts it on the audio clock at that moment, once. So the thunder follows game time: it stops with the picture when the game is paused or its tab is hidden, while rain and wind go on.

The lights are always in the scene, with no strength at night: another number of lights would compile every material again. From 21 h to 5 h all of them are at 0, and the
picture of the desk is, to the pixel, the one of the room's own lights. `daylight` is not a lamp: the wall switches do not drive it, and no control on the screen does (URL `daylight=0`).

**The temperature** (`temperature.js`) is the game's (`Thermostat has Degrees 20`, VIEWS.md part 6.1), as the lights are. Nothing follows from it but what the thermostat shows. **It is the hook for Gotchii's
warmth** (ROOM.md part 7, default 3): a package that wants to feel it reads `room.temperature` in its `update` and may listen to `temperature`; it is not connected to his `heat` (§9.7).

**The rule for what is added to the room**: a new thing on a wall gets a spot in `SPOTS` (`plan.js`), one on the floor an entry in `FURNITURE`; `scripts/check-room.mjs` checks both.

### 10.2 Close-ups (`src/closeups/`)

A scene for one object: a panel over about 80 % of the picture, where the hands work on it in finer detail. The room stays around it, dimmed, and goes on.
Gotchii is not in it.

```js
closeups.register(def)      // below; the ones in `DEFS` (index.js) are there from the start; a known id throws
closeups.list()             // ids
closeups.open(id)           // what is held is put down first → false: unknown, one is open already, or no room for what is held
closeups.close({ now })     // the panel goes down; now: at once
closeups.current            // null, or { id, def, parts }; until the panel is gone
closeups.reset()            // close at once: part of the scene's reset
closeups.at(partId)         // the middle of a part, world [x, y, z], for the checks (debug.screenOf)
closeups.opening            // the opening of the panel, CSS px { left, top, width, height }, or null
```

It opens by a touch of the thing in the room that `def.touch` names (the event `touch`), and closes by its close button
(`data-ui="closeup-close"`), by a tap that begins and ends outside the panel (it does nothing in the room), by `Esc`, by a cut and by the scene's reset.
The room left for that tap is under the panel on an upright phone (42 px, of which a centimetre of the stage still counts as the frame) and on both sides of it otherwise (`openingOf` in stage.js).
It is not saved: after a reload the room is there.

**A definition** (`defs/<id>.js`, added to `DEFS` in `index.js`):

```js
{ id: 'radio',
  touch: 'radio',                                   // the interactable whose touch opens it
  size: { wide: [50, 32], narrow: [28.5, 45] },     // cm, the object with all that belongs to it, in each layout; the panel
                                                    //   shows at least that much, in the middle
  wall: '#5b5479',                                  // the sides of the box
  back: () => texture, backCm: 0.7,                 // its back wall; cm per texel (`deskWall` in stage.js: the wallpaper over the desk)
  depth: 8,                                         // optional: how far the back wall is behind the frame, cm
  shelf: () => texture,                             // optional: the board under the object
  light: { sky, ground, ambient, lamp, from, strength, hands },   // optional, any part of DEFAULT_LIGHT (stage.js); hands: as handLook.setLight
  build({ game, narrow }) → { group, parts, update(dt), columns, start() },   // narrow: the upright layout, under 0.9 wide for 1 high;
                                                    //   columns (optional): the parts lie in rows of so many, and ↑ ↓ go from row to row;
                                                    //   start (optional): the index of the part the arrow keys begin at
  says(game, partId, object) → text }               // the line in the corner; partId: the part a hand is on, or null; object: what `build` gave
```

`build` is called at each opening, and again when the window changes between the layouts, so it keeps no state: a part changes the state's owner
(`game.sound.radio`, …), and `update` shows what is there. The object is built around the origin, x to the right, y up, z to the eye: the frame
is at z = 0, the front of the object a little behind it, and knobs may stick out by some 2 cm. All it makes is disposed of at the end: share no material or texture with the room.

**A part** is what a finger works on:

```js
{ id, object3D,            // its own group: a press on any mesh of it is a press on the part; it gets the outline (§5)
  radius,                  // cm: a pointer beside it still means it, a finger from further away than a mouse
  front,                   // cm from its origin to its front, where the finger goes
  press(side) → what,      // one that is pressed: called when the finger is there; what it returns goes into `closeup:use`
  // or one that is turned:
  turn(angle) → moved,     // rad, + clockwise; returns by how much it did turn (0 at its end)
  detent,                  // rad between two notches (`closeup:use`, how: 'tick')
  grasp,                   // how far the fingers close around it, 0..1
  release(),               // optional: let go of
  act() }                  // optional: what `F` and `Space` do
```

**The hands** (`hands.js`). `controls.update` hands its groups (§7.4) to `closeups.drive` while one is open, so the modes, two fingers for two hands, and scripts
are as in the room; `GrabSystem.stand` keeps the room's own verbs quiet. A press on a part to press sends the index finger there. A part to turn is held for as long as the press lasts: the first
0.6 cm say whether the pointer goes around it, or straight (right and up are clockwise). The wheel turns the part under the pointer. In `both` mode the nearer hand works and the
other waits aside. A hand that nobody drives rests at the lower edge. A press while the panel still comes up waits until it is there. Poses: `CLOSEUP_POSES`, the game's own, turned for an eye that looks straight ahead.

**How it is drawn.** The panel is a real box at `STAGE` (stage.js), 10 m away from the room (z = −1000), on `CLOSEUP_LAYER`, with its own lights: a light reaches only what is
drawn with a layer it is on. While one is open **`game.camera` is in front of the panel**, so rays and hands work there without knowing. Its place in the room is kept, and `closeups.asRoom(fn)`
gives it back for the updates of the room's packages (§4), which may move it (a look, a cut), and for the reset of Gotchii. **Whatever reads `game.camera` outside those updates while `closeups.current` is set sees the close-up's view.**
The pipeline draws the room with `backdrop.camera` (pass 0, §5) and shows it, dimmed by `backdrop.dim`, wherever the panel is not.

**The radio** (`defs/radio.js`): the switch (`power`), the tuning knob (`tuning`: 1.5 turns from one end of the scale to the other; let go near a station, it slips into its place; `F`: the next station) and the
volume (`volume`: three quarters of a turn). The line names the station, or says that it is between two, or off; with a hand on the volume, how loud.

**The wall calendar.** In the room (`wallCalendar.js`) it hangs at `room.spot('calendar')`, a fixture `calendar` with a small picture of the page; its pick sphere counts only for a ray that
meets the sheet (`meets`). It can be touched in every scene that plays on the desk (`def.part === 'desk'`). Its close-up (`defs/calendar.js`) has one part per day, whose id is the day it shows, `'YYYY-MM-DD'`. Neither has
a state: both show `game.clock`, are painted anew when its day or the language changes, and a tap has
Toma turn the calendar to that day, at the same time of day: the sentence `turnTo(id)`, as in every view (docs/VIEWS.md part 10.2). While a story is loaded the game refuses it, and the line says why, on two rows where one is too short.
`monthPage(date)` in `src/core/month.js` (no three.js: the text goes by it too, docs/VIEWS.md part 16, walls; `src/closeups/month.js` passes it on with the picture) says what is on the page: six weeks from a Sunday on, always with some days of the month before and after, which are paler; a tap on one of those turns the page. `past` days get the X, `today` a
yellow ground, and `CIRCLED` holds the days of each month with a ring and a word (texts `calendar.<name>`; none after the 28th, and at least three days apart, for the words to have room). A word is wider than its day at
390 px, so it runs over the neighbours. The line says the day under the finger with its word, else the game's date. `clock=…&closeup=calendar` opens it on a day.

**The wall plate** (`wallPlate.js`, `defs/plate.js`). The thermostat and two light switches on one plate, a fixture `plate` at `room.spot('plate')`: one has to look to the right to see it. Like the
calendar it is hung by `hangOnWall(game, { id, root, front, size })` (`onWall.js`), which makes a flat thing at the spot `id` a fixture, touched from the desk only. In the room it already shows the temperature, and
which switches are on; the small light in a switch glows when it is off. Its close-up has the parts `cooler`, `dial`, `warmer` (the arrow keys begin at the dial), `bulb` and `lamp`. The dial turns
18° for a degree, once around from 10 to 30 °C, and stands between two degrees only while it is turned; the buttons go by one degree. Neither has a state: both show `room.lights` and `room.temperature`, so the lamp touched on
the desk moves its switch. The panel keeps its own light when the room goes dark. The line says the switch under the finger, on or off, else the temperature.

### 10.3 The place on the bed (`src/scene/defs/bed.js`, `src/room/bed.js`)

Seen from the pillow, over the foot board to the desk at the other end of the room. The camera is the desk's, over another surface.

- **The surface is the duvet**, at y −20 of the plan, the origin at (−80, −20, 170). It lies flat over `bounds` and a little more, and is rumpled beyond; its upper end is folded back under the
  eye. Nothing of the room stands in `bounds`, so `surface.props` is empty: 18 × 11 squares.
- **Its objects** (§9.7) each have a spot in `spawns`, on both layouts. The squares before Gotchii stay free, for what is laid down, and for objects that come later with `home: 'bed'`:
  these need no change here (§9.4). They come to lie before him; give them a spot when they are to lie elsewhere.
- **Its looks**: `left` the window, seen along its wall, with the desk; `right` the nightstand beside the pillow. The player turns with the two buttons for it (§11).
- **Light**: the room's own (§10.1). The bulb is more than twice as far as from the desk, so `eyes` draws the world 1.9 times brighter at night and 1.1 by full day. Night with the lights off is the dark bedroom; there is no other night state.
- **The lamp on the nightstand** is the fixture `nightstand`, in the look to the right: a touch puts the room's light `nightstand` on or off, with the clicks of the desk lamp. It is `Nightstand Lamp is On` in the game, like the desk lamp. It is lit at the start and after Reset › Scene. Checked by `scripts/check-nightlamp.mjs`.

### 10.4 The wardrobe mirror (`src/scene/defs/mirror.js`, `src/room/wardrobe.js`, `src/room/glass.js`)

The place `mirror`: Toma sits before the open wardrobe with his back to the desk. The lid of the trunk is the table, the tall glass stands behind it, the covers with the clothes are on its left,
the nightstand and the bed on its right. At home here: the objects of `src/objects/mirror.js`. A new one needs `home: 'mirror'` and nothing else (§9.4). Checked by `scripts/check-mirror.mjs`;
with `--cost` it only measures.

**The reflection** is drawn anew in every frame in which the glass is in view, and never otherwise (`pipeline.mirrors`, §5; from the desk, the bed and the rug it is not in view).
`createGlass(game, [w, h])` → `{ mesh, on, draw(eye, { size, toma, picture }) }`; `draw` → whether it drew. With `on` false the glass keeps its last picture.

- It draws the world, then the hands, from the eye's mirror image, with the glass as the near plane, only within the glass's rectangle on the screen; then a small composite puts the hands over the
  world with their own look (`handLook`, so with outline and dither). No vision, no outline of what is pointed at. The result is linear light, with the distance in alpha.
- One pixel in the glass is one pixel of the screen. The glass is a surface of the room and takes `sceneLook` and the vision with everything else, so what is in it has the steps, the dither and the
  pixel size of the picture.
- Both renderers draw it the same way, before they draw anything else. In the stable renderer things in the glass have no grid of their own (§15): they are on the screen's grid, like the room.
- It costs two passes over the world and one over the glass: some 230 draw calls and 50 000 triangles more (340 and 98 000 in all) at 1280×800 and 3 px. On the owner's Mac a frame takes
  about 2 to 3 ms more, in either renderer: 4.4 instead of 2.7 in the stable one, 3.5 instead of 1.8 in the classic one, up to 5.9 while the machine is busy.

**The fog.** Nothing in the glass has Toma's shape, and nothing says where he is. A bank of fog goes from one edge of the glass to the other. How thick it is depends on two things only, for every place across the
glass alike: how high the line through that point is at Toma's distance (whole down to 16 cm under his eyes, gone at 32, so the place of his head is always in it; `BANK`), and how far behind the glass that line ends
(it begins at 50 cm and is whole at 74; `BEHIND`), so Gotchii, the lid and the hands are before it, also when they are held high. Its lower edge is soft and hangs 5 cm more or less (`edge`), by waves that are fixed to
the glass, not alike on both sides of its middle and not tied to who looks. The fog is lit by the room, so it is grey in the dark and white by day and in a flash. For a photo (§9.8) the lens is the eye and `toma`
stays where the player's eye is, of which only height and distance from the glass count. The hands and the camera are not in a photo, nor in the glass on it.

**The stickers and photos** (`STUCK` in `wardrobe.js`) lie on the glass, along its edges. They leave the middle free. The player's photos go over them (§9.8). **None of them shows a person**, nor do the pictures on the
walls: a house, the sea, an X-ray of Gotchii with his second tooth, and one photo that is turned round, with a star over it. **The clothes in the wardrobe hang in covers** of one size, over shut boxes, so neither
size nor colour of anything he wears is seen (`cover`).

### 10.5 The rug by the door (`src/scene/defs/floor.js`, `src/room/corner.js`, `src/room/door.js`)

The place `floor`: Toma sits on the floor before the bedroom door, lower than anywhere else. The rug is the table; behind Gotchii are the bottom of the door and the light under it, the small TV
right of it. The look to the left shows the door up to its handle, the one to the right the TV and the cushion. At home here: the objects of `src/objects/floor.js`. A new one needs `home: 'floor'`
and nothing else (§9.4). Checked by `scripts/check-floor.mjs`.

- **The gap** under the door is open: 7 high (`DOOR.gap`), as wide as the leaf, a hole in the wall `door`. Behind it are the first 34 cm (`HALL`) of the hallway. Its light does not depend on the room's
  switches or on the hour; it is a picture with its own light and lights nothing but the boards before the door, on which its spill is painted.
- **The TV, the console in its crate and the cushion** are part of the room (`corner.js`), seen from every place. The screen is the group `tv-screen`, the light of the console `console-light`.
- **The small TV** (`src/room/telly.js`, `room.telly`: `on`, `set(on)`, `level`, `game`, `light`) is the fixture `telly` there: a free finger puts it on and off. The player's hand on its screen has the skin colour of the settings (`skin.shades.light`). Whether it is on is the game's (`Television is On`, `src/story/world/floor.story`), told and shown as the lamps are;
  it stays on when the player goes elsewhere. Its screen is a picture of 20 × 15 texels, drawn 12 times a second; with each its light jumps a little (`level`, 0..1). That is a wide spot from the
  screen to the front, always in the room, at 0 when it is off. The hands take their share by the scene's `telly` (`lightHands`). `see(share)` keeps the screen from blinding an eye that is used to the dark.
- **The game** in the console runs only while the TV is on. A ball flies between a hand, the player's, and a round thing with hair, Gotchii's. One button each: any button of the controllers (`act` `press`,
  by whom) swings, and does nothing more for 0.4 s. Met in time (0.11 s before or after it is there; 0.15 for him, who does not look) the ball goes back, a little faster each time; missed, it is a point, and three win.
  Gotchii plays with what he really mashes, so he lets go when he pauses, and he wins about half of the games against a player who misses one ball in four. The player's button starts a
  game when his controller lies in front of him (§9.6); else the screen shows a blinking controller on his side. After 14 s without a button of the player's, or at another place, it shows its title again.
  Nothing of a game is saved. Every number is in `RULES`; checked by `scripts/check-telly.mjs`.
- **Somebody at the door** (`src/room/doorstep.js`, `room.doorstep`; checked by `scripts/check-doorstep.mjs`). Whoever walks around the house while the player is at a place with `doorstep: true` stops right behind
  the door, for 4 s or more; two feet (`door-foot-0`, `-1` in `door.js`) go where the steps of the walk put them, and darken the gap. This runs in game time from the numbers of the walk (`stands`, a step's `aside`).
  With the footsteps off or the sound still shut it goes on in silence: only the feet are seen. `doorstep.call({ note })` sends somebody now → the seconds until they bend down there, or null while the last one is leaving (`note: false`: without a note); `doorstep.visit` is `{ time, stands, seconds }` or null.
- **The ball in the hand** can be sent under the door: the fixture `gap` is found only then, up to 14 over the floor. Pressed there (its slot `gap.ball`), the ball is let go before the door, where the way to the gap is free of what stands on the rug, and rolls out as a thrown one does.
  How it goes out, waits and comes back is in §9.6 (`doorGap.js`); whoever brings it is this `visit`, and leaves no note with it.
- **The notes** (`src/objects/note.js`): which came, where they are and which were read is the game's (`Message Four is Read`, `src/views/three/letters.js`). `note-1` … `note-6`, `made: 'note'` (§9.8), 11 × 7.5 cm, one hand (`pinch`), tilted to the eye. 1.3 s after they stopped, whoever comes leaves one with a chance of 0.6 while there are some left, unless they came for the ball. It
  slides in to the free place nearest to the door. It says one of eight things, never one that lies here already: the strings `note.1` … `note.8`, in the language of the game, in capitals of `pixelFont.js` at twice their size. Two lines of at most 21 texels of
  that font fit; only the first may have accents. In a hand, what it says is also in the HUD (`words`, §11). The primary action, twice, throws it away; notes can be piled. Saved: its place and which text. Reset › Scene removes those that are here.
- **The door** itself is the fixture `door`: a free finger knocks (`act` `knock`). Nobody answers.
- The bulb is far overhead, so the place's `eyes` brighten the picture, as on the bed.

### 10.6 The place on the windowsill (`src/scene/defs/window.js`, `src/room/sill.js`)

Seen from the room, over the board to the panes and the roofs across the street. The camera is lower than at the desk, so that the sky shows.

- **The surface is the board**, at y 10 of the plan, turned by 90°: its −Z goes out of the window. The origin stands before the pane on the side of the desk, so the post between the panes is not behind Gotchii. 15 × 7 squares; the last
  row ends 4 cm before the front edge. `room/sillPlan.js` holds the numbers that the model and the place share.
- **What always stands there**: a geranium and the stone of an avocado in a glass, `surface.props`. The avocado is scenery; the wind moves neither.
- **The geranium** (`src/room/plant.js`, checked by `scripts/check-plant.mjs`): the fixture `plant` of the place. It takes the pointer only while a hand holds the mister (`meets`). `mister.squeeze()` gives it its share of each puff, by the angle and the way
  to its leaves (`plant.leaves`, `plant.mist(amount)`), and a mister held on it goes on pumping. It has `water` and `grown`, 0..1. They change with the days of `game.clock`, wherever the player is and while the game is closed: water lasts 3 days from full; while there is some, it grows, and is
  full size after 7 such days (five stems and four flowers instead of three and one). Under a quarter of its water it hangs and fades, at none it stops growing; it never dies, and stands up when sprayed. It looks at the clock at the event `daylight` (each minute, when the clock is set, after a load); a clock set back changes nothing.
  Numbers: `LIFE`. `act` `{ id: 'plant', what }`: `mist`, and `perk` when it has water again. It is the game's (`src/game/plant.js`, `state.plant`, VIEWS.md part 6.5), and saved with it; here it lives by the same rules (`lived`), `setting()` is told to the game after a spray and `set(to)` shows what the game has (`src/views/three/tools.js`). Reset › Scene at the windowsill: the first state.
- **The glass** (`src/room/pane.js`, checked by `scripts/check-pane.mjs`): the fixture `pane` of the place, a sheet of fog in the plane of the sashes over the lower 44 cm of both panes, 0.4 cm per texel. `mister.squeeze()` gives each puff
  to `pane.spray(nozzle, way)`: where the line from the nozzle meets the glass within 26 cm there is a round of fog. A mister held on the glass (`touch.uses`) goes on pumping. A finger (`touch.trace`) wipes a line and emits
  `draw` `{ id: 'finger', on: 'pane' }`. Where the fog is thick, and under a line, drops gather, at most five; they run down, clear a trail, and emit `act` `{ id: 'pane', what: 'drop' }` at the frame. Gotchii `watch`es the lowest one that runs.
  Fog dries in about 5 minutes. How the glass is, is the game's (`src/game/pane.js`, `state.pane`, VIEWS.md part 6.5), in squares of two texels and four steps, and saved with it (drops are not); while the place is open here it dries here, and `setting()` is told to the game every 2 s; Reset › Scene at the windowsill wipes it. With anything in a hand but the mister it takes no pointer (`meets`), so that a thing can be put down there.
  Its colour follows the daylight, and at night the lamps. A fixture may have `update(dt)` and `reset()`: the scene package calls them each frame and at Reset › Scene.
- **Gotchii and the birds** (`src/room/birdwatch.js`, checked by `scripts/check-birds.mjs`): while the birds are there and this place is open, he `watch`es one for 4 to 8 s, then for 5 to 10 s what he otherwise looks at. After the first 5 s of
  that, one that flies draws his eyes. They are behind him, so he is given a point over his head on the side of the bird. Whatever else calls `watch` each frame (an object, the drops on the glass) goes first. Not inside-out, under something, with the hat down, or sulking.
  When a hand has gone far in a short time (`FRIGHT`: a wide sweep or waving, not a tap) all that sit fly off within half a second and stay away for 10 to 20 s. The birds are `flock` of `weather.js`: `{ mesh, state, scare(late) }`.
- **Its objects** (§9.9) each have a spot in `spawns`. On an upright screen the mister and the fan stand on the left: they are held some 10 cm to the right of the pointer, and taken at the right edge they would be out of the picture.
- **The board is blue-grey**, darker than the frames: the pale fan and mister, and Gotchii, stand out on it at noon.
- **Its looks**: `left` the bed, `right` the desk with its lamp and the shelf.
- **Light**: the room's own and the weather (§10.1). At night the bulb behind the player lights him from the front; by day the window lights him from behind.

### 10.7 Near him (`src/near/`)

With a tool for fine work in the hand, or to look at him with empty hands, the room's own camera comes near Gotchii. It is no close-up: he stays where he is, and his body, hair, ink, dirt, slots and care go on as ever.

- **A tool asks for it in its definition**: `closeWork: { lift, tip }`. `lift`: how far its handle stands off his skin (0 along it, 1 as much off as along). Optional: `tip`, its working point near him, when another one than `tip` lets more be seen. They have it: brush, comb, scissors, markers, the razor and the two creams (§9.12). Not the sponge, towel and spoon, which go to and fro between him and the table and lie under the hand, nor the magnifier,
  which is a view from near itself.
- **When**: such a tool is the only thing in the player's hands and has been over him for `DWELL`, not pressed. A press that comes first is finished in the wide view. It stays near while the pointer leaves him. Back: the tool is gone from the hand,
  something is in the other hand too, `Esc`, the button `near-close` (the look and place of `closeup-close`), a look aside, another place, a close-up, he is covered, turned inside out or taken up, both resets, the setting `near` off (switch `render-near` in the rendering
  menu, `near=0|1`). After that it does not begin again until the tool has been off him for a moment, or by the button `near-closer`, which is there while such a tool is held.
- **With empty hands**: `near.look()`, the button `near-look` (a loupe up and to the right of him in the wide view, wherever the near view is possible and nothing is in a hand; it follows him). It lasts until Step back, `Esc` or one of the other ends above, whatever tool for fine work comes into the hand and goes out of it
  meanwhile; anything else in a hand ends it. One hand works, the right one with both on: he is poked, pressed and stroked as in the wide view, and not taken up. A finger that is off the glass leaves nothing over him. He may wear his sock then.
- **The camera** has one owner per frame: `scenes.update` puts it where the place has it, `near.update` then where it is on the way (`scenes.view(target)` gives the place's own view meanwhile). 42 cm from the middle of him, never nearer (§7.5: a hand needs room before the eye); the lens does the rest,
  so that he fills the free part of the picture between the bar and the action button. It leans to the side of the work and goes up or down with it, in three zones each way with some play. **While the tool is pressed the picture stands still**; it moves after the stroke.
  A place may give other heights: `near: { low, level, high }` in its definition, degrees (the mirror does, so that his reflection stays in the picture). `near.wide` is the lens of the view it has left: what goes by how much the player sees of the table (`placement.seen`) uses it.
- **Turning him** (`turn.js`, the one owner of the angle): any angle, as far round as one likes. He is turned on his mat (`gotchii.turnTo(yaw)`), not the camera around him: no wall, glass or lamp comes between. The buttons `near-left` and `near-right` at his sides (under him where the picture is too narrow) and the keys `←` `→`: held they turn him on,
  1.9 rad/s, and he swings out; a short press (under 0.25 s) is a step of 45°, as `near.around(±1)`. + and right: his face goes to the right of the picture. `near-face`, there when he is more than 12° awry, and `near.face()` bring his face back the short way. `near.turned`: degrees, −179 … 180. While a tool is on him he is not turned.
  **By dragging**: a press beside him, in either way to be near, takes hold of the turning (`near.isDragged`): he goes with the pointer or the finger, 1.4 times as far as his skin would, and swings on when it lets go; a press on him stops him and does what it does. `near.meets(ray)` says what is on him, to 1.1 of his radius, for the hands (`aim.js`) and for the drag alike. The wheel turns him
  too (event `wheel`: `{ deltaX, deltaY }`), and leaves the gap of the hands alone there.
- **He stays as he was turned** at this place: after a stroke, another tool, Step back, a close-up. In the wide view `near-face` is under the loupe. His face comes round by itself, by his own little shuffle (`gotchii.shuffle()`, `felt` `shuffle`, 3 rad/s), when something needs it: a spoon or a candy in a hand on him or within 17 cm, a blanket over him, a game that is played to him from behind (`play`, `marvel`). Two hands
  that take him have him straight; another place and both resets turn him back at once. The angle is not saved. The loupe and his face stand clear of him in the picture at every place.
- **On a device without a mouse** `pointer.primary` is a finger from the start: its first press may be on a button, of which the canvas hears nothing, and the hand would hang before him.
- **From behind**, more than 115° round, he makes himself heard every 6 to 15 s and turns his eyes as far as they go (`gotchii.wonder(degrees)`, `felt` `wonder`); his eyes follow a tool up to 100° from his face. What the room does to him (`velocity`, a stroke, a roll) goes through his own frame (`toHim`), so he leans and his hair swings the right way however he is turned.
- **The room**: `shade.dim({ at, eye, amount })` darkens what is farther than some cm from him, in the picture only: no light is changed. Nothing but him can be pointed at (`near.reaches(it)`; beside him the pointer is at his distance, `near.beside(ray)`), nothing is outlined, and a press beside him does nothing.
  The other hand waits under the picture. `gotchii.hush(amount)` makes him calmer, `gotchii.watch` has him look at the tool.
- **The hand** comes from its own side and from below, where his skin leaves room for it, else from further below or from above (`near.facing`). Its tip is right under the pointer while pressed (`GrabSystem.steady`), whatever the hand does around it. For a finger it is 46 CSS px above it (`near.above`), from the first moment to the end of the stroke.
- **Finer**: a line, a snip (§9.6, §9.11), and a slower move counts as rubbing (`MOTION.rubSpeed` × 0.55). Brush and comb still work on a whole patch of hair.
- With `fast=1`, or when the device asks for less motion, it is a cut. Its state is `game.state().near`; only the setting is saved.

### 10.8 A bare stage (`game.stage`)

`start({ …, stage })` (src/main.js) runs the pixel 3D without the bedroom, for a view that shows things by themselves (VIEWS.md part 16, museum and zoo). `stage` is

- `def`: its one scene, in the form of `src/scene/defs/`; its `fixtures()` hides the room's group and adds its own; `lightAt(point, eye)`, when it has one, lights the hands in the place of the room's;
- `packages`: `{ key: (game) => … }` in the place of the packages of that name (`game.loaded[key]` is `'stage'`);
- `update(dt)`: last in each frame, after everything else has moved.

On it no object is at home: `game.objects` starts empty, `objects.all` is the catalog, `objects.put(it, { x, z, yaw }, own)` brings one or lays it down anew as `own` says, `objects.takeAway(it)` takes it off. `controls.give(it, side)` puts it in a hand, with `'both'` in both. Such a view brings a link, settings and a store of its own (`createOwnGame`, `src/views/shared/ownGame.js`) and has `owns: true`.

## 11. Vision, sound, text and HUD (packages `vision`, `sound` and `hud`)

**Vision** (`src/vision/`): modes in `src/vision/modes.js`, each a 3×3 colour matrix and a
saturation: `toma` (default: red-green-weak and toned down), `full`, `protan`, `deutan`, `tritan`,
`mono`. The `visionLook` chunk applies the matrix to the composed image (world and hands). A change
eases over 0.4 s.

```js
vision.modes, vision.mode, vision.set(mode), vision.cycle(), vision.chunk
```

**Sound** (`src/sound/`): five ambiences, in this order: `rain`, `storm`, `birds`, `tv`, `fan`. Each is on
or off by itself, so they mix. On top of them, the **effects**: short sounds of what the hands do, on or off together; and the **footsteps** of somebody in the house, now and then. Everything is synthesised with WebAudio; there are no audio files. The
AudioContext is created or resumed on the first user gesture (pointerdown, keydown, or pointerup, since browsers
do not take a finger's pointerdown for a gesture) while something is on (effects and footsteps count), so ambiences that were stored as on
start at the first gesture after a reload. It is suspended about a second after the last ambience has faded
out; with the effects on, after 10 s of silence, so that the next one is not late. The sound runs on the audio clock: `update` does nothing, and pausing the game does not stop it. One thing comes from the picture: the thunder of `storm`, on the event `lightning` (§10.1), if the storm is heard then.

```js
sound.ambiences            // the ids
sound.active               // ids that are on
sound.isOn(id), sound.set(id, on), sound.toggle(id)
sound.effects, sound.setEffects(on)
sound.volume               // 0..1; of everything
sound.setVolume(v)
sound.begin()              // the saved game is shown (main.js): no effect is heard before, a tool that is put back into the hand is not taken now
sound.setMuted(is)          // the page's mute, or a pane that is not in use: main says it each frame. The setting stays
sound.radio                // the desk radio, below
sound.footsteps            // somebody in the house, below
sound.reset()              // no ambience, the radio off, the effects and the footsteps on, the default volume
sound.state()              // { context: 'none' | 'suspended' | 'running', active, effects, footsteps (on or off), volume, level }
                           //   level: RMS of the master output now, 0 when silent
sound.peak()               // for the checks, real package only: the largest sample of the output now
sound.played               // for the checks, real package only: the names of the last effects heard
sound.thunders             // for the checks, real package only: the last thunders, [when their lightning was, when they come], s on the audio clock
```

A change persists and emits `sound`.

**The radio** (`src/sound/radio/`). Whether it is on and at which station are the game's facts, `Radio is On` and `Radio has Station "jazz"` (`src/story/world/radio.story`), and `radio=`, `station=`, `dial=` are said to
the game when it is made. `src/views/three/radio.js` stands between the two: the needle goes where the fact is, and the knob let go, or at rest for 0.25 s, is `Toma tunes the Radio "funk".`; the menu is no deed. How far the needle stands beside a
station is only here, and a reload finds it on the station. In a page whose view in use is another one than the 3D, `src/host/radio.js` plays the same radio (`radio/alone.js`: the engine and the radio, nothing else of the sound), loaded when it is first to be heard. The volume is a setting (`radiovolume`), shared by the views of a page.

```js
sound.radio.stations       // ids along the dial, in order: 'jazz' (smooth jazz), 'rock', 'bossa' (bossa nova), 'funk', 'lofi' (lo-fi hip hop)
sound.radio.on, sound.radio.dial, sound.radio.volume   // on: follows the fact; dial: 0..1 along the scale; volume: 0..1, at the start 0.6
sound.radio.station        // the one the dial is at, or nearest to
sound.radio.clear          // how clear it comes in: 1 on a station, 0 with only static, soft between
sound.radio.placeOf(id)    // where a station is along the dial
sound.radio.setDial(at), sound.radio.setVolume(volume)
sound.radio.set(on), sound.radio.toggle()
sound.radio.tune(id), sound.radio.next()   // right on a station; also while it is off, in silence
sound.radio.reset()        // off, right on the first station, the first volume
sound.radio.state()        // { on, station, dial, volume }
sound.radio.notes          // for the checks, real package only: the latest notes put on the audio clock,
                           //   { station, t (audio clock, s), inst, midi, long, loud, beat, piece, bpm }
sound.radio.now(id)        // for the checks, real package only: { piece, bpm, section, bar } that a station broadcasts now
```

A change emits `radio`. What it plays is made up as it goes, in three layers:

- **A station** (`station.js`, `createStation(style, seed)`) is numbers only, without audio: `notes(from, until)` gives the notes of a stretch of the
  station's own clock. It composes one bar after the other, piece after piece. A **style** (`styles/<id>.js`) is
  `{ id, gain, bpm: [least, most], compose(rnd) → piece, play(c) }`: `compose` draws the tempo, key, swing, chords and sections of a piece, `play` puts in
  the notes of one bar, with the players of `players.js` (drums, bass, chords, and a lead that improvises phrases on the scale of the chord) and
  the chords of `harmony.js` (written in C, varied each time they come back). `styles/index.js` lists the stations; `stations.js` has their ids and places alone, for whoever needs no music.
- **The band** (`band.js`) plays a note with a few WebAudio nodes, one function per instrument.
- **The set** (`set.js`) is the recipe of a voice (`createVoice`): the band through a cheap speaker (one channel, squeezed, a little overdriven, without lows and
  highs, with hiss and mains hum, to the right), and the crackle when a station is chosen by its name. The engine plays it as it plays an ambience.
- **Between two stations** (`between` in `set.js`) is a second voice, only there while the dial is beside a station: static in gusts, and a whistle that falls as
  the station comes nearer, while the station itself fades. The knobs move both voices while they play (`wire`).

The seed is another one in every game, so nothing is heard twice. **The stations go on while nobody listens**: their clock is the page's, and a station composes what
it missed when it is tuned in again (after 10 minutes, it is found in a new piece).

**The footsteps** (`src/sound/footsteps.js`): an adult walks by behind the walls, or up to the door, and away again. They are not an ambience: they come
by themselves, they have a switch of their own, and the switch of the effects does not touch them.

```js
sound.footsteps.on, sound.footsteps.set(on), sound.footsteps.toggle()
sound.footsteps.start()    // called at every gesture: the first one draws the first wait
sound.footsteps.walk({ stops })   // a walk now → what drawWalk made up, or null: nothing is heard (off, before the first gesture, while there is one, or the stub).
                           //   `stops`: up to the bedroom door, nearer and for longer; by itself so at a place with `doorstep` (§10.5)
sound.footsteps.walking    // for the checks, real package only
sound.footsteps.next()     // for the checks, real package only: seconds until the next walk; null while none is to come
```

- **When**: 180 to 420 s, evenly drawn (`drawDelay`), from the first gesture, or from switching them on, to the first walk, then from the start of each walk to the
  start of the next. It is the page's clock, so a pause of the game does not count, and nothing of it is saved. A walk lasts 14 to 40 s, and there is never more than one. The
  audio context may rest in between; a walk wakes it. Switching them off fades out the walk that is heard.
- **A walk** (`drawWalk(rnd)`) is numbers only, without audio: a person (stride, pace, how uneven, socks or shoes), a way through the house (past the
  door; past it with a stop; or there and back), and from it the time, loudness, dullness and side of every step, with a creak of the floor here and there.
- **Its sound** (`buildWalk`) is the recipe of a voice (`createVoice`), all put on the clock at once: a low thud of the heel and the ball of the foot on boards, through two
  low-pass filters that open as it comes nearer, with the echo of a hallway. It has something above 150 Hz, for small speakers. The engine plays it as it plays an ambience.

**Effects.** `foley.js` listens to the game's events and plays effects by name; `effects.js` holds one recipe per name,
`{ gain, build(v, t, { strength, pitch }) }`. A new thing that sounds adds its recipe and, if no event says when, an event
of the package that knows. A name without a recipe is silent. Pitch and level are a little different each time. At most 12 sound at
once; one more is dropped, and so is one that could not start within 0.3 s.
At full volume the peak of an effect is over 0.04, for the faintest of ten too, and under 0.75 (`check-effects`).

| Name | When |
| --- | --- |
| `<id>.grab` | `grab` of something that was not held yet (not when it passes from two hands to one) |
| `<id>.land` | `land`; louder with `speed`, from 40 cm/s (put down) to 160 (dropped from as high as a hand goes) |
| `sponge.dip`, `sponge.lift` | `dip` in and out of the basin: a splash, louder with `speed`; then the water that runs off |
| `spoon.dip`, `spoon.lift` | `dip` in and out of the bowl: a clink and a wet scoop; then the mush letting go |
| `gotchii.wash`, `gotchii.dry`, `gotchii.brush` | `care`, for as long as the tool rubs; louder with `speed` |
| `gotchii.feed` | `care`, when he eats |
| `gotchii.poke`, `gotchii.stroke` with `gotchii.coo`, `gotchii.press`, `gotchii.squeeze` | `felt` |
| `gotchii.startle`, `gotchii.squash` with `pillow.press`, `gotchii.spring` | `felt`, from the blanket and the pillow; `warm` gives `gotchii.coo` |
| `gotchii.play`, `gotchii.sulk`; `rabbit.talk` | `felt`, from the rabbit; `act` (`src/sound/bedtime.js`) |
| `pillow.stand`, `pillow.lay` | `act`: knocked onto its edge, let fall flat |
| `musicbox.wind`, `musicbox.note`, `musicbox.stop`, `musicbox.go` | `act`; a note comes with its pitch, and `muffled` |
| `flashlight.on`, `flashlight.off` | `act`: its slide switch |
| `blanket.tuck`, `blanket.loose` | `act`: an end of it is pushed in, and out again; `felt` `tucked` gives `gotchii.coo` |
| `blanket.figure`, `blanket.rabbit`, `blanket.dog`, `blanket.cat` | `act`: a shadow puppet, the next one, and what it says |
| `blanket.spread` | `grab` with two hands |
| `gotchii.turn`, `gotchii.pop` | `turn`: rubber that creaks higher and higher, then the end of it |
| `lamp.on`, `lamp.off` | `touch` of the lamp (a reset that lights it is silent) |
| `radio.on`, `radio.off`, `radio.dial`, `radio.knob` | `closeup:use` in the radio's close-up: its switch, a notch of the tuning, of the volume (from the menu it changes without a click) |
| `calendar.day`, `calendar.page` | `closeup:use` in the calendar's close-up: a day of this month, a day of another one; nothing when the game refuses it |
| `plate.on`, `plate.off`, `plate.button` | `closeup:use` in the plate's close-up: a light switch, a button beside the dial |
| `plate.degree` | `temperature` while that close-up is open (a reset is silent) |
| `closeup.open`, `closeup.close` | the events `closeup:open`, `closeup:close` |
| `camera.shutter`, `camera.eject`, `camera.empty`, `photo.shake`, `photo.tear`, `photo.stick`, `photo.peel` | `act` of the camera and its photos (§9.8); a photo has its `grab` and `land` too, and `markers.photo` goes with `draw` |
| `ball.under`, `ball.back` | `act`: it rolls off in the hallway; somebody sends it back in (`src/sound/toys.js`) |
| `finger.pane`, `pane.drop` | `draw` of a finger in the fog of the window: a wet squeak; `act`: a drop ends in the frame (`src/sound/windowsill.js`) |
| `plant.mist`, `plant.perk` | `act`: spray patters on the geranium; it has water again and stands up (`src/sound/windowsill.js`) |
| `mister.spray`, `gotchii.mist` | `act`: one pull of the trigger; `felt` `mist`: he splutters (`src/sound/windowsill.js`) |
| `handfan.on`, `handfan.off`, `handfan.hum`; `paper.flutter`, `photo.flutter` | `act`; `blow`, for as long as it runs |
| `magnifier.found`, `magnifier.sizzle`, `gotchii.burn` | `act`; `scorch`; `felt` |
| `telly.on`, `telly.off`, `telly.start`, `telly.hit`, `telly.back`, `telly.point`, `telly.win`, `telly.lose`, `telly.wait` | `act` of the small TV and its game (§10.5; `src/sound/telly.js`); his win gives `felt` `cheer`, heard as `gotchii.play` |
| `door.knock`; `note.slide`, `note.tear`, `note.flutter` | `act`: the bedroom door and what goes under it (§10.5; `src/sound/doorstep.js`) |
| `globe.shake`, `globe.chime` | `act`: while it is shaken; now and then while the snow comes down |
| `scissors.snip`, `hat.cut`, `tufts.sweep` | `act` (`src/sound/dressing.js`) |
| `razor.hum`, `razor.bite`; `cream.squeeze`, `cream.rub`, `remover.squeeze`, `remover.rub`; `razor.away`, `cream.away`, `remover.away`; `gotchii.grow`, `gotchii.cold`, `gotchii.sprout`, `gotchii.shed`, `gotchii.tickle` | `shave`: higher in hair, with the bite; `act`, `smear`; `act`; `act`, `felt` (`src/sound/hair.js`) |
| `comb.style`; `gotchii.comb`, `gotchii.snag` | `act`; `care` of kind `comb`; `felt` (`src/sound/dressing.js`) |
| `sock.puppet`, `sock.bare`, `sock.say`, `sock.nibble` | `act` of the puppet: over the hand, off it, one syllable, at him (`src/sound/dressing.js`) |
| `sock.on`, `sock.tuck`, `sock.off` | `act`: over his head, into it, off (`src/sound/dressing.js`) |
| `hat.spread`, `hat.on`, `hat.down`, `hat.off`; `gotchii.freeze`, `gotchii.doze` | `grab` in two hands; `act`; `felt` (`src/sound/dressing.js`) |

**What goes on** has no looping voice: `keep` in `foley.js` plays short sounds that run into each other (every 0.1 s for rubbing,
0.4 s and then slower for a press or a squeeze) for as long as the events keep coming. So it stops by itself when the hand rests, the
game is paused or the tab is hidden. **His voice** gets `rough` (his `grossness`: lower, hoarse, rattling) and `muffled` (inside-out) with every
effect.


`<id>` is one of the six objects, `jar` or `gotchii`, each after what it is made of. A reset is silent, but for a Gotchii who then turns back. A tool that
trembles on the surface plays each of its two at most every 0.25 s.

**Text** (`src/i18n/`): `i18n.js` (foundation) and one table, `strings.js`:
`STRINGS = { en: { key: text }, fr: { key: text } }`, `{name}` placeholders. `t` of a missing key
returns the key and warns once. Key families: `mode.*`, `vision.*`, `lang.*`, `object.<id>`,
`held.*` (names inside a sentence), `pixel.label`, `skin.*`, `place.label`, `scene.<id>` (the names of the places), `time.*` (the periods, and the clock time: `time.hours` is 12 or 24, `time.am` and `time.pm` its form before and after noon), `sound.*`, `radio.<station>`, `radio.next`, `radio.off`, `radio.between`, `tools.label` (the drawer), `story.*` (its window and its tasks), `closeup.*`, `calendar.<name>` (the words on the circled days), `calendar.day`, `plate.*`, `look.*`, `reset.*`, `update.*`, `text.*`, `unit.*`, `care.<state>`, `gotchii.*`, `action.*`, `hand.*`, `source.*`, `debug.*`. The foundation ships the
full table in both languages (French in standard Quebec French); package `hud` owns the file after
that. The table's content is in [STRINGS.md](STRINGS.md). `setLang` persists, sets `<html lang>`
and emits `lang`.

**HUD** (`src/ui/`): DOM inside `#hud`, which has `pointer-events: none`: each control sets
`pointer-events: auto` for itself. It lies over the canvas, reading `game` and events only. Always visible, small: the
three mode buttons (locked look while forced), the place button (`place`: where we are; it is there only while there are two places or more), the time button (`time`: the period and the clock time), the vision button, the language button, the pixel density button (`density`: goes around the five and
shows the size), the sound button (`sound`), the skin button (`skin`: shows the colour), the hair button (`hair`, lit while the razor or the cream is in a hand), the rendering button (`render`), the reset button (`reset`), and an action
button while something held has a primary action (for touch). The **debug panel** (`H`, `hud=1`):
control mode and each hand's source and holding; vision mode; pixel density; the renderer with all its options (§15);
Gotchii's four states, wet and grossness as sliders, skip-ahead buttons (+1 min,
+5 min), flip, reset (`debug-reset`: Gotchii and the objects); scene look-around buttons (`look-<name>`); the drawn placement grid (`grid`); the objects to try (`spawn-<id>`, §9.5); the game clock (`clock`: the date, the period with the time, and whether it is the device's time); language; the running `version` and the `auto-update` switch.
The **notice** (`updating`) shows low in the middle, above the action button, before the game reloads itself.
In the same spot stands what is written on a held thing (`words`, `src/ui/words.js`): a thing says so with `own.words`, a string key (the notes, §10.5). At the largest pixels the letters on it cannot be read.

**Where a thing is** (`src/ui/whereabouts.js`): in the place menu each place names, under its own name, what lies there and does not belong there (`things-<id>`, from `objects.away()`); nothing when all are at home. When a thing went home for want of
room (event `home`), a line in the upper left corner names it and its place, once, for 6 s of game time (`went-home`), all that went in that time together and is still there; it looks like the line of a close-up, and hides behind one. In a compact window it is under the text of a locked mode.

**Looking aside** (`src/ui/sides.js`): `turn-left` and `turn-right`, one in each lower corner (in a compact window side by side in the row), go to the next of the place's `looks` on that side (left, front, right). One is hidden when there is
nothing further on its side, both while a close-up is open, near Gotchii (§10.7) and in a place without `looks`. The look is not saved. The button of the story stands to the right of `turn-left`'s corner.

The names in brackets are `data-ui` attributes; the checks find each control by them. Seven buttons open a
**popover** under the bar, one at a time; the button, `Esc` or a press elsewhere closes it (that press, left or right, does not reach the scene).
No control keeps the focus, since Space and Tab are the hands' keys; the colour input holds it only while its
picker is open, and the next key takes it away and still reaches the hands. `place-menu`: a button per place (`place-<id>`); a choice goes there and closes it. `time-menu`: a jump to each period (`time-<id>`) and back to the device's time (`time-device`); it stays open. `sound-menu`:
one toggle per ambience (`sound-<id>`), the radio (`sound-radio`) with its station beside it (`sound-station`: the next one), the effects (`sound-effects`), the footsteps (`sound-footsteps`) and the volume (`sound-volume`). `skin-menu`: one swatch per
preset (`skin-<id>`) and a native colour input for any colour (`skin-custom`). `render-menu`: the renderers (`render-classic`, `render-stable`), the six pixel sizes
(`render-density-1` … `-6`, `-6` first), and what only the stable renderer has, disabled in the classic one:
`render-dither`, `render-fine`, `render-texels` (texel shading on everything or nothing); its heading has a button that closes it (`render-close`). `hair-menu` (`src/ui/hairMenu.js`, §9.12): the same heading (`hair-close`), `hair-grow`, `hair-shave`, `hair-cream`, `hair-remover`, `hair-own`, `hair-tattoos` (the folder of water tattoos, which is a menu of its own over the whole window: TATTOOS.md part 8); what cannot be done is off, and a line says why he is not to be groomed now. Growing leaves it open, and in a compact window it is at the lower edge, so that he is seen. `condition-menu` (`src/ui/conditionMenu.js`), its button beside the time: Gotchii's physical condition, `condition-well`, `-little`, `-neglected`, `-bad` for all of him, then `condition-<hunger|dirt|tangle|fatigue>-<none|some|lot>` one by one; the step he is at is pressed, none between two; bald, the row of his tangles is off and a line says so. A press says it to the game (`src/game/condition.js`, VIEWS.md part 7.3) and leaves the menu open; it is at the left, on an upright phone at the lower edge, so that he is seen. `reset-menu`: `reset-gotchii` and
`reset-scene`; a choice acts at once and closes it. The right side wraps when the window is too narrow for one row, and the panel starts under
what the bar takes (`--bar`, its height, kept by `Hud.js`).

**A compact window** (`src/ui/compact.js`, `compact.css`: at most 720 px wide or 480 px high, one media query in both): only one row at the upper edge stays, 66 px with its margins, and the room under it is free. From left to right: the
hand that is on (a press unfolds the other two over their neighbours, a choice folds them; locked as in the wide bar), `place`, `turn-left` and `turn-right` (a hidden one keeps its room), a gap, `story`, `story-act-toggle` (§16) and `tools`. The last one
opens the **drawer** under the row, `.tools`, with all the rest of the bar; its popovers open under it (`hair-menu` at the lower edge, so that he is seen). The drawer, the unfolded hands and a popover are shut by their button, by `Esc` or by a press elsewhere, which does not reach the scene; all are shut at every start.
The buttons of the near view (§10.7) are under the row at the right, and away while the drawer or the tasks lie there.
Nothing is built twice: `twoHomes(node, small)` puts a node in `small` while the window is compact and back where it was after that; `compact.watch(fn)` tells of a change.
A new button of the bar goes into a `.group` in `.tools`, in `Hud._bar`: it is then in the bar of a wide window and in the drawer of a compact one, without anything else. A check presses it with `pressBar(page, name)` (`scripts/lib/bar.mjs`), which opens the drawer where there is one.

What is said stays low there, 12 px from the edge, and above the action button only while that shows; the debug panel ends above the action button. **Held sideways** (at most 480 px high, at least 640 wide) the sound and rendering menus have two
columns, the period menu three, and the action button stands at the lower right. Everywhere, a menu is at most as high as what is left under
its button, and scrolls (`dvh`: without the browser's own bars; `--from`, its top, written when it opens and when the window changes).

```js
hud.debugOpen, hud.setDebug(open), hud.menu, hud.setMenu('place' | 'time' | 'sound' | 'skin' | 'hair' | 'render' | 'reset' | null), hud.refresh()
hud.shelf, hud.setShelf('tools' | 'modes' | null)   // compact window only: the drawer, the unfolded hands. A menu whose button is in the drawer opens it too
hud.close()                                          // the menu and the shelf
```

## 12. Module map

Owner: **F** foundation, or a package key. A package edits only its own files.

| Path | Owner | Responsibility and exports |
| --- | --- | --- |
| `index.html` | F | `#root`, the area of the views; base CSS, also of `#view` and `#hud`; no web fonts |
| `src/main.js` | F | `start(…)`: boot (§4), package loading with stubs, the frame loop |
| `src/config.js` | F | `CONFIG` (handScale, handResolution, pixel, outline, camera, hand: from, follow, hover, gap, rest; update) |
| `src/palette.js` | F | `PALETTE`: shared named colours (§3); pure, the flat views read it too. `displayColor(hex)` is in `src/render/displayColor.js` |
| `src/core/events.js`, `clock.js`, `time.js`, `settings.js`, `store.js`, `reset.js`, `updater.js`, `pointer.js`, `skin.js`, `debug.js` | F | §4, §7.1, §13 |
| `src/render/Pipeline.js`, `compositeShader.js`, `Marks.js`, `layers.js` | F | §5 |
| `src/hands/Hand.js`, `HandPoser.js` | F | §6.1 |
| `src/world/interactables.js` | F | §8 |
| `src/render/engine.js`, `three.js`, `threeRenderer.js`, `lights.glsl.js`, `src/pc/**`, `scripts/check-playcanvas.mjs`, `scripts/lib/both-engines.js`, `real-by-both.js` | playcanvas | the two engines §5.1 |
| `src/stable/**`, `scripts/check-stable.mjs`, `scripts/lib/stableLab.mjs` | stable | the stable renderer and its switch §15 (`index.js` targets, passes and options, `things.js` which things get a grid, `grids.js` anchors and the held view, `shader.js` composite, `texels.js` and `handTexels.js` texel shading) |
| `src/world/placement.js`, `src/world/grid.js`, `src/world/slots.js` | F | §8.1, §8.2 |
| `src/input/separation.js`, `scripts/check-separation.mjs` | controls | §7.5 |
| `scripts/check-slots.mjs` | integration | every slot: the hint, filling it, carrying the host, taking the thing out, reload, resets (§8.2); `--query "k=v"` adds URL parameters |
| `scripts/check-placement.mjs`, `scripts/lib/overlap.mjs` | integration | every thing dropped on every other one, no room, resets, old saves, the drawn grid; overlaps measured on the meshes (§8.1) |
| `scripts/check-bed.mjs` | objects | the objects of the bed on Gotchii and with each other, at their place (§9.7) |
| `scripts/check-sill.mjs`, `scripts/lib/reads.mjs` | scene | the place `window` in the same way (§10.6), and the weather with the sounds (§10.1); `reads.mjs`: whether what stands in a place stands out from its surface |
| `scripts/check-shade.mjs`, `scripts/lib/probe.mjs` | room | the daylight stopped by the furniture and what it costs (§10.1); the light that falls at a point of the plan |
| `scripts/check-bedplace.mjs`, `scripts/lib/seen.mjs` | scene | the place `bed`: surface, layout, looks, how it reads at every pixel size by night and day, a later object (§10.3); what of the room a view meets |
| `src/objects/window.js`, `mister.js`, `handfan.js`, `magnifier.js` with `lensView.js`, `globe.js`, `specks.js`, `src/sound/windowsill.js`, `scripts/check-window.mjs` | objects | the objects of the windowsill, their sounds and their check (§9.9); `specks.js`: spray and smoke in the air, drops on things |
| `scripts/check-phone.mjs` | hud | everything a finger does, on a phone upright and sideways; the controls at eight sizes (§2) |
| `scripts/check-tryout.mjs` | objects | `spawn=…` and the list in the debug panel, no room, reload, resets (§9.5) |
| `src/objects/floor.js`, `ball.js`, `markers.js`, `paper.js`, `controller.js`, `src/util/inks.js`, `src/gotchii/ink.js`, `src/sound/toys.js`, `scripts/check-ball.mjs`, `scripts/check-markers.mjs`, `scripts/check-controller.mjs` | objects2 | the objects of the rug by the door, their sounds and their checks (§9.6) |
| `src/objects/mirror.js`, `camera.js`, `photo.js`, `sheet.js`, `src/render/snapshot.js`, `scripts/check-camera.mjs` | objects2 | the instant camera and its photos (§9.8); `sheet.js`: a flat thing to draw on |
| `src/objects/hat.js`, `sock.js`, `puppet.js`, `worn.js`, `comb.js`, `scissors.js`, `tufts.js`, `src/gotchii/dress.js`, `hairdo.js`, `src/sound/dressing.js`, `scripts/check-dress.mjs` | objects | what he wears and is groomed with, before the mirror (§9.11) |
| `src/game/hair.js`, `src/gotchii/patches.js`, `hairConfig.js`, `hairFall.js`, `groom.js`, `dabs.js`, `src/objects/razor.js`, `cream.js`, `remover.js`, `hairTools.js`, `src/ui/hairMenu.js`, `src/sound/hair.js`, `scripts/check-hair.mjs`, `scripts/lib/hairPin.mjs` | hairs | his patches of hair, and the menu "Hair" with its three tools (§9.12) |
| `src/world/shadows.js` | integration | `createShadows(game) → { update() }`: contact shadows (§5) |
| `src/world/outline.js` | integration | `createOutline(game) → { update() }`: hands the targets to the pipeline (§5) |
| `scripts/check-outline.mjs` | integration | the target against what a click does, and the outline's pixels (§5, §7.4) |
| `scripts/check-lamp.mjs` | integration | the scene's light: the lamp, touching it, its pool, the hands under it, the faint room, and how things stand out in it, by skin, neglect, vision and density (§6.3, §10) |
| `scripts/check-radio.mjs` | integration | the radio: the notes of each station, its sound measured offline, and the radio in the game (§10, §11) |
| `scripts/check-footsteps.mjs` | sound | the footsteps: the numbers of many waits and walks, some walks measured offline, one live, the switch (§11) |
| `scripts/check-store.mjs` | integration | the saved state across reloads, held things, broken records, no database (§4) |
| `scripts/check-bald.mjs` | integration | without a hair: what the 3D says, what the text tells, the views `told`, `top` and `lcd`, the story that wants him brushed, the resets (§9.12) |
| `scripts/check-start.mjs` | integration | the 3D starts from every saved game: a tool carried to another place in the text, another place in the address, a thing that cannot be shown (§4) |
| `scripts/check-update.mjs` | integration | auto-update on real builds: a release, also behind caches that keep the old file, a stroke that is not broken off, a press in a pane, no answer, the switch, no reload loop (§4) |
| `scripts/check-app.mjs` | integration | the game as an app: Chrome reads the manifest and would install a real build, and every icon has the size it says (§2) |
| `scripts/check-skin.mjs` | integration | the skin colour on the hands and on Gotchii (§4) |
| `scripts/check-integration.mjs` | integration | every package real, end to end, at 1280×800 and 390×844; last, a build that is replaced by the next one |
| `src/util/pixelTexture.js` | F | `pixelTexture({ size: [w, h], seed, draw(put, rng) }) → CanvasTexture` (nearest, sRGB, repeating, no mipmaps; `put(x, y, colour, w = 1, h = 1)`, (0, 0) at the top left); `repaint(texture, { seed, draw })` draws another picture over it; `worldMaterial({ map, color, emissive }) → MeshLambertMaterial` (flat shaded) |
| `src/util/rng.js`, `easing.js`, `math.js` | F | `mulberry32(seed)`; easings (kept); `damp(current, target, lambda, dt)`, `clamp(v, lo = 0, hi = 1)`, `lerp(a, b, t)`, `springStep({ x, v }, target, { frequency, damping }, dt)` |
| `src/i18n/i18n.js` | F | §11 |
| `src/i18n/strings.js` | F, then hud | the strings table |
| `src/stubs/<key>.js` × 8 | F | permanent stubs (§2) |
| `scripts/smoke.mjs`, `scripts/run-checks.mjs`, `scripts/lib/harness.mjs`, `scripts/lib/site.mjs` | F | §2 |
| `vite.config.js`, `scripts/publish.sh` | F | the version of a build and its release (§4); what `three` stands for (§5.1) |
| `src/rig/*`, `src/control/ik.js`, `fingerModel.js`, `blend.js`, `src/poses/*` | F (kept) | the Hands rig, finger maths and pose library; packages import, never edit |
| `src/hands/look.js`, `handMaterial.js`, `handLook.glsl.js`, `scripts/check-look.mjs`, `scripts/lib/wrist.mjs` | look | `createHandLook(game)` §6.3 |
| `src/input/**`, `scripts/check-controls.mjs` | controls | `createControls(game)` §7 (`index.js`, `modes.js`, `sources.js`, `aim.js`, `GrabSystem.js`, `holds.js`, `gamePoses.js`, `keys.js`) |
| `src/gotchii/**`, `scripts/check-gotchii.mjs` | gotchii | `createGotchii(game)` §9.1 (`index.js`, `careConfig.js`, `skinTones.js` every skin-derived tone, body, hair, lining, soft body, `glow.js` the light through him) |
| `src/gotchii/model.js`, `src/gotchii/shared/**`, `scripts/check-one-body.mjs` | one-body | he in the pixel 3D from the shared body of `src/body/` (§9.1, BODY.md part 7.7) |
| `src/objects/**`, `scripts/check-objects.mjs` | objects | `createObjects(game)` §9.2–9.4 (`index.js`, `defs.js`, `builders.js`, `Drips.js`; `bed.js`, `pillow.js`, `bottle.js`, `rabbit.js`, `musicbox.js` with its tune in `lullaby.js`, `flashlight.js` with `tent.js`, `fort.js`, `tuck.js` and `figures.js` the objects of the bed; what they do to him is in `src/gotchii/comfort.js`) |
| `src/room/**`, `scripts/check-room.mjs` | room | `createRoom(game)` §10.1 (`plan.js` every number of the plan, `shell.js` walls, floor, ceiling, window, door, `desk.js`, `bed.js`, `sill.js` with `sillPlan.js`, `weather.js` with `wire.js`, `furniture.js`, `daylight.js` the daylight by the hour, `index.js` spots and lights) |
| `scripts/check-daylight.mjs` | room | the clock, the light by the hour, where the sun falls, the time selector (§4, §10.1); `--shots` for the pictures only |
| `src/scene/**`, `scripts/check-scene.mjs` | scene | `createScenes(game)` §10 (`index.js`, `defs/index.js` the list of the places, `defs/desk.js`, `defs/bed.js`, `defs/window.js`, `defs/deskProps.js`, `parts.js`, `sceneLook.glsl.js`) |
| `src/objects/doorGap.js`, `scripts/check-doorgap.mjs` | objects | the ball's way under the door and back (§9.6) |
| `src/room/birdwatch.js`, `scripts/check-birds.mjs` | room | Gotchii and the birds on the wire (§10.6) |
| `src/room/nightstand.js`, `lightAt.js`, `scripts/check-nightlamp.mjs` | room | the lamp on the nightstand and the light of the room on the hands (§10.1) |
| `src/room/shade.js`, `scripts/check-shade.mjs`, `scripts/lib/probe.mjs` | room | the furniture in the way of the daylight (§10.1) |
| `src/room/pane.js`, `scripts/check-pane.mjs` | objects | the fog on the glass of the window (§10.6) |
| `src/room/plant.js`, `scripts/check-plant.mjs` | objects | the geranium on the windowsill (§10.6) |
| `src/objects/onGlass.js`, `scripts/check-onglass.mjs` | objects | the places on the wardrobe mirror for photos (§9.8) |
| `src/views/three/places.js` | places | the cut that follows from where the game has Toma (§10) |
| `src/objects/travel.js`, `scripts/check-carry.mjs` | objects | what the hands carry to another place, and where a thing is then (§9.4) |
| `scripts/check-spare.mjs` | objects | the room each place has for what is carried to it, and the home slots of the upright layout (§8.1, §10) |
| `src/ui/whereabouts.js`, `scripts/check-whereabouts.mjs` | hud | what lies at another place than its own, in the place menu, and the line when one went home (§11) |
| `scripts/check-places.mjs`, `scripts/lib/places.js` | scene | going from place to place, and the objects of each, on the two places of the checks (§9.4, §10); the game's own five by one sentence, through every view (VIEWS.md part 10.2) |
| `src/objects/staged.js`, `src/objects/jar.js`, `src/sound/sweets.js`, `scripts/check-jar.mjs` | placement | staged physics (§8.3) and the jar of candies (§9.10) |
| `src/vision/**`, `scripts/check-vision.mjs` | vision | `createVision(game)` §11 (`index.js`, `modes.js`, `visionLook.glsl.js`) |
| `src/gotchii/ledger.js`, `src/views/three/desk.js`, `scripts/check-view-3d.mjs` | core | care: gestures as sentences, and his numbers under the hand (§9.1, VIEWS.md part 5.3), with a real mouse and a real finger |
| `src/story/world/bed.story`, `src/views/three/bed.js` | bed | the bed as text and as the 3D shows it: the blanket, tucking him in, the bottle and the rabbit beside him, him on the pillow, the music box, the flashlight, the lamp on the nightstand (VIEWS.md part 10.2); `check-view-3d.mjs bed` |
| `src/views/three/props.js`, `scripts/check-view-3d.mjs`, `scripts/check-views-save.mjs` | core | the four things of the desk in the hands of every view (VIEWS.md parts 5.3, 6.1); one story and one save from view to view |
| `scripts/check-time.mjs` | core | time in every view: how fast it goes, that he dries and rests by it, once; the time selector; a page out of sight (VIEWS.md part 5.1) |
| `src/game/condition.js`, `src/ui/conditionMenu.js`, `scripts/check-condition.mjs` | condition | his condition in the menus: the steps and levels, the 3D's menu, and the check of it in every view (VIEWS.md part 7.3) |
| `scripts/check-clock.mjs` | closeups | the clock behind a close-up, another day at the same time, its section in the debug panel (§4, §11) |
| `src/closeups/**`, `scripts/check-closeups.mjs` | closeups | `createCloseups(game)` §10.2 (`index.js` open and closed, the two views; `stage.js` the panel; `hands.js` the hands in it; `poses.js`; `frame.js`, `closeups.css` the close button and the line; `defs/<id>.js` one file per close-up; `wallCalendar.js` the calendar in the room, `month.js` what is on its page) |
| `scripts/check-calendar.mjs` | closeups | the wall calendar and its close-up (§10.2) |
| `src/room/wardrobe.js`, `glass.js`, `src/scene/defs/mirror.js`, `scripts/check-mirror.mjs` | places | the wardrobe mirror (§10.4): the open wardrobe, the leaf with its stickers and the trunk; the reflection; the place |
| `src/room/temperature.js`, `src/closeups/onWall.js`, `wallPlate.js`, `defs/plate.js`, `src/ui/sides.js`, `scripts/check-plate.mjs` | closeups | the room's temperature (§10.1), the thermostat with the light switches and its close-up (§10.2), the buttons to look aside (§11) |
| `src/near/**`, `scripts/check-near.mjs`, `scripts/near-pictures.mjs` | near | `createNear(game)` §10.7 (`index.js` when, the camera, the hand; `turn.js` which way he sits; `buttons.js`, `near.css` its buttons). `near-pictures.mjs` takes pictures to look at |
| `src/util/pixelFont.js` | closeups | `print(put, text, x, y, colour, scale)`, `textWidth(text, scale)`: capitals 5 texels high, with accents, for what is written on things |
| `src/story/world/radio.story`, `src/views/three/radio.js`, `src/sound/radio/index.js`, `stations.js`, `alone.js`, `src/host/radio.js`, `src/closeups/defs/radio.js`, `scripts/check-radio.mjs`, `check-radio-heard.mjs` | radio | the stations as text, the dial of the 3D, the music in the other views (§11, VIEWS.md part 16) |
| `src/sound/**`, `scripts/check-sound.mjs`, `scripts/check-effects.mjs`, `scripts/check-footsteps.mjs` | sound | `createSound(game)` §11 (`index.js`, `engine.js` context, limiter and volume, `voice.js` one playing ambience or effect, `effects.js` the recipes of the effects, `foley.js` when they play, `footsteps.js` somebody in the house, `buffers.js` noise loops, `ambiences.js` order and balance, one file per ambience, `radio/` the desk radio) |
| `src/room/door.js`, `corner.js`, `telly.js`, `doorstep.js`, `src/objects/note.js`, `src/ui/words.js`, `src/sound/telly.js`, `src/sound/doorstep.js`, `src/scene/defs/floor.js`, `scripts/check-floor.mjs`, `scripts/check-telly.mjs`, `scripts/check-doorstep.mjs` | places | the rug by the door (§10.5): the door with its gap, the rug, the cushion, the small TV with its game and their sounds; the place |
| `src/ui/**`, `scripts/check-hud.mjs` | hud | `createHud(game)` §11 (`index.js`, `Hud.js`, `icons.js`, `hud.css`, `compact.js`, `compact.css`); `scripts/lib/bar.mjs` presses its buttons in the checks |
| `src/host/**`, `src/views/index.js`, `src/views/shared/**`, `src/views/told/**`, `src/views/three/**`, `scripts/check-view-told.mjs` | core | the host, the views and what they share (VIEWS.md parts 7 and 8) |
| `src/views/lcd/**`, `scripts/check-view-lcd.mjs` | lcd | the device: its dots, its shell and its bubbles (VIEWS.md part 12) |
| `src/views/top/**`, `src/core/squares.js`, `scripts/check-view-top.mjs`, `scripts/top-stills.mjs`, `scripts/lib/png.mjs` | top | the view from above: one place close by, Toma's two hands, squares (VIEWS.md part 11; what is built of it: part 16). `squares.js`: the rules of the squares, for it and for `src/world/placement.js` (§8.1) |
| `src/host/links/remote.js`, `scripts/tell.mjs`, `scripts/lib/serve.mjs`, `scripts/check-views-live.mjs` | live | the game of a terminal, and its pages (VIEWS.md part 9) |
| `src/game/**`, `scripts/check-core.mjs`, `scripts/lib/playthrough.mjs`, `drive.mjs`, `texts.mjs` | core | the game without a picture (VIEWS.md parts 4 to 6 and 13) |
| `scripts/check-desk-told.mjs` | radio | what the desk does as text (VIEWS.md part 10.2): his rest inside out, damp hair, the stations of the radio, which are those of the music, the jar of candies. No browser |
| `src/body/**`, `scripts/check-body.mjs`, `check-body-card.mjs`, `check-body-gl.mjs`, `body-stills.mjs`, `scripts/lib/clay.mjs` | body | Gotchii's body as one recipe, without a picture (BODY.md parts 2 to 4); plain clay pictures of it without a browser. The view `real` alone uses it: `src/gotchii/` still draws him in the 3D |
| `src/views/real/**`, `scripts/check-view-real.mjs`, `real-bench.mjs`, `real-stills.mjs` | body; `skin/`, `hair/`, `parts/` have tracks of their own | the view `real`: Gotchii as he would look, at his place or alone on a simple desk (BODY.md parts 7 and 8) |
| `src/game/body.js`, `src/views/editor/**`, `scripts/check-editor.mjs` | editor | the view `editor`: a bare stage on which everything that he is made of is changed while one looks (VIEWS.md part 16, editor) |
| `src/views/museum/**`, `src/views/shared/ownGame.js`, `scripts/check-museum.mjs` | museum | the view `museum`: every object in a row on a bare table (VIEWS.md part 16, museum) |
| `src/views/zoo/**`, `scripts/check-zoo.mjs` | zoo | the view `zoo`: small stages with Gotchii and the objects that belong together (VIEWS.md part 16, zoo) |
| `src/tattoos/**`, `src/gotchii/tattoos.js`, `src/game/tattoos.js`, `src/views/real/folder.js`, `folder-style.js`, `src/views/real/tattoos/**`, `src/views/three/tattoos/**`, `src/objects/tattooTools.js`, `scripts/check-tattoos.mjs`, `tattoo-sheet.mjs` | tattoos | the 24 water tattoos, which of them one has and which are on him, the folder in the view `real`, and putting them on him there (TATTOOS.md part 6) and in the 3D (part 8) |
| `src/views/real/world/**`, `src/views/real/facts.js`, `src/views/real/placed.js`, `scripts/real-place.mjs`, `scripts/check-real-room.mjs`, `scripts/check-real-places.mjs`, `scripts/check-real-speed.mjs`, `scripts/check-real-seen.mjs` | real-room | the room of the view `real` round Gotchii (REALROOM.md): walls, light, materials, the stage that a scene stands on; which places the view shows, and what of the game it shows there |
| `src/views/real/places/<desk, bed, window, floor, mirror>/**`, `scripts/check-real-<place>.mjs` | a track each | the five places in it (REALROOM.md part 3) |

**Stubs**, what each must do so the others can be developed against it: `scene` (a table plane, a
back wall, two lights, the `desk` bounds and spawns, working `supportAt`/`raycastSupport`, `lampOn`, `setLamp` and `reset`
through `game.room` but no lamp and no bedroom, a pass-through chunk); `look` (plain white material writing the tHands contract, no fade at the wrist, a chunk that draws covered pixels white); `controls` (mode state and events, both hands following the
pointer in an idle pose; a press grabs the picked interactable with the nearer hand, writes its
transform from `gripMatrix × hold.one` every frame and calls `onGrab`, `onHeld`, `onRelease`; a
press on a `touch` interactable calls `onPoke`; a press on a two-hand thing emits `refuse` (`why`: `'two-hands'`, or `'busy'` when no hand is free); `F` calls `onAction('primary')`; a second press
drops; `target` is always null, so nothing is outlined; `forceMode`, `setSource` with `script`; no two-hand hold, squeeze or stroke: checks of other
packages call those callbacks themselves); `gotchii` (a sphere interactable in the skin colour with the full API,
care numbers by the same `ledger.js`, `applyCare`, contact zones (top `hair`, a low front spot `mouth`,
else `skin`), callbacks counted in `game.gotchii.calls`); `objects` (three boxes whose callbacks are
counted in `game.objects.calls[id]`, also `.calls` on each interactable: `sponge` one hand, `basin` two hands, `towel` either, that fall to the table); `vision`
(identity chunk, mode state); `sound` (the full API without audio: state, settings and events, the radio's too, and the footsteps' switch; `context` `'none'`, `level` 0); `hud` (nothing visible).

## 13. `window.__game`: the debug and verification API

`window.__game` is the `game` object of §4. On top of the package APIs:

```js
game.ready                   // Promise resolved after the first rendered frame
game.loaded                  // { scene: 'real' | 'stub' | 'fallback', … }
game.state()                 // one JSON snapshot: { version, loaded, lang, vision, pixel: { step, size },
                             //   renderer: { id, dither, fine, texels: [group…] },
                             //   skin: { tone, hex }, lamp, lights: room.lights.state(), clock: { now (ISO, UTC), period, isDevice }, sound: sound.state(), radio: sound.radio.state(), scene, closeup (the open one's id, or null), near: near.state(), controls: controls.state(),
                             //   hands: { left: hand.state(), right: hand.state() }, gotchii: gotchii.state(),
                             //   objects: objects.state() }
game.time.pause(), game.time.resume(), game.time.advance(seconds)
game.debug.screenOf(target)  // an interactable id or a world Vector3 / [x,y,z] → { x, y } in CSS px
game.debug.pixels()          // draws, and reads the picture at the game's pixel size: { w, h, data: RGBA bytes, from the bottom left }
game.debug.colorAt(target, r = 2) // the mean [r, g, b] of it in the (2r + 1)² pixels around a target
game.debug.pointer(type, x, y, opts)   // pointer.inject with CSS px
game.debug.moveTo(target)    // pointer 'move' onto screenOf(target)
game.debug.click(target)     // move, down, advance(0.1), up, advance(0.1)
game.debug.errors            // errors caught by the shell (package load failures, …)
game.link, game.page         // the game of the text and what the views share (VIEWS.md part 7); the 3D does not use them yet
```

## 14. Kept and removed from Hands

The repository started as an import of Hands and does not stay in sync with it; everything
removed remains in the first commit.

**Kept**: `src/rig/` (`spec.js`, `skeleton.js`, `sdf.js`, `mesher.js`, `skinning.js`, `HandRig.js`
without its glove-texture and outline-layer hooks), `src/control/ik.js`, `fingerModel.js`,
`blend.js`, the pose library `src/poses/` (without `sets.js`), the easings (moved to
`src/util/easing.js`), `scripts/rig-selftest.mjs`, `scripts/control-selftest.mjs`.

**Removed**: the orthographic stage and the ink-outline renderer (G-buffer, jump flood), the glove
textures, the hand cursor and sprite layers, the helping hand, talk, emotes, duets, googly eyes,
ragdoll, pose transitions with centring (`PoseController`, replaced by `HandPoser`), the pose
editing panels and every other UI panel, hand tracking (MediaPipe), thumbnails, the capsule rig, the
settings store, the production server, the container file, the deploy scripts and documents, the
research notes and the headless scripts tied to all of these.

## 15. The stable renderer (`src/stable/`)

A second way to draw the same scene, chosen at run time, to try to remove the "screen effect" of a moving
thing: its pixels crawling because it slides under the screen's grid. Here each thing (the care objects, Gotchii, the radio) and each hand
has a **pixel grid of its own, anchored to it**, which moves with it by CSS pixels. The room, the
drops and the contact shadows stay on the screen's grid, as in the classic renderer.

**The switch.** Setting `renderer` = `'stable'` (default) or `'classic'` (persists), URL `renderer=classic`, the rendering
menu of the bar, the debug panel; no key. `withStableRenderer(pipeline, game)` (`index.js`) wraps the
classic `Pipeline`: `pipeline.setRenderer(id)`, `rendererId`, `renderers`, and
`pipeline.stable` = `{ options, set(name, on), texels, setTexels(on), settings(), state() }`. The event `renderer` `{ id }` follows a change of
renderer or option. While the classic one is on, none of this code runs and nothing is allocated before
the first use.

**Which things** (`things.js`), worked out in every frame from `game.interactables`, so a new object or scene needs to
know nothing of this: every interactable gets a grid by itself, except a `fixture`, which does not move and gets one only with
`ownGrid: true` (the radio). Drawn with the room instead, on the screen's grid as in the classic renderer: what says `ownGrid: false`, has
a transparent or custom-shader material, sprites, lines, points or a light in it, or comes after the 25th. A thing inside another is part of that one. Whatever is no interactable (the room, the lamp's light, the drops) is room. `state().on` says where each thing is (`'screen'`: with the room).

**When it fails** (a chunk or a material it reads as text has changed, a shader does not compile), the frame is drawn by the classic renderer, which stays
on for the session; the console gets one error, so the smoke run and every check fail; the player's choice stays saved.

**Options**. `dither`, `fine` and the texel groups are settings and persist (`settings`: `dither`, `fine`, `texels`); the others last a session. The rendering menu has
the first two and one switch for all the texels, the debug panel has all of them:

| Option | URL | What |
| --- | --- | --- |
| `objects` | `grids=objects,hands,gotchii` (any of them, or `none`; default all) | each care object on its own grid |
| `hands` | same | each hand on its own grid; what a hand holds takes the hand's |
| `gotchii` | same | Gotchii on his own grid; in two hands, on theirs |
| `fine` | `fine=0` (default on) | the light of a thing with its own grid is not rounded to 8 bits before the look cuts it into tones |
| `dither` | `dither=0` (default on) | the look's dither and grain on what has a grid or texels of its own; off: hard bands. The room keeps its own |
| `texelObjects`, `texelHands`, `texelGotchii` | `texels=objects,hands,gotchii` (default none; `texels=none` wins over a saved choice) | texel-space shading, §15.2 |
| `texelSize` | `texel=1` … (0.5 to 8, default 2; the panel offers 1, 1.5, 2, 3) | game pixels per texel at the table |
| `hold` | `hold=1` (default off) | the held view, below |
| `tint` | `tint=1` | debug: every grid in its own tint, with a chequer of its pixels |

**How it draws.** The canvas has one pixel per CSS px (the classic one has one per game pixel).

1. The room without the objects goes to the classic `sceneTarget`.
2. Every object goes to a tile of one atlas (colour and depth; one of more than 40 million pixels, or larger than the graphics chip takes, is not made: 1 px on a large screen, where all things are then on the screen's grid), every hand to a tile of
   another (the `tHands` data). `Grid` (`grids.js`) gives each its camera: the player's, stepped aside so that
   the anchor falls exactly on a corner of the tile's pixels. Light sources that have a place, and the lamp the hands know (`uLampAt`), step aside with
   it. Tiles are drawn from a throwaway `Scene` whose `children` are the lights and the object: nothing moves in the world.
3. The silhouette of each outlined thing (§5) goes to a tile too, seen by the camera of the grid the thing is on, so the line is one pixel of
   that grid (the lamp on the screen's).
4. One pass at CSS resolution (`shader.js`) looks each grid up where its anchor really is, rounded to the CSS px, keeps
   what is nearest, and runs the **unchanged** look chunks with that grid's own pixel numbers. So
   tones, ordered dither, grain and outlines travel with the thing. With a close-up open (§10.2) everything but the hands is drawn as in the classic
   renderer: the panel does not move over the screen, and the room is only its backdrop. The shader is the classic composite
   with `handTexel`, `sceneDepthAt` and `main` replaced as text (`outlined` stands for `markOutline`); it throws when they are no longer found.

**Anchors.** An object: its origin. A hand: `palm_center`, the middle of its picture and the point holds hang
on, so a turn of the hand slides its pixels least. A held object: its hand's grid (same camera, same
pixels: fingers and object meet pixel to pixel). What sits in a slot of another thing (§8.2): that thing's grid. A two-hand hold: both hands and the thing share one grid,
anchored halfway between the palms; it costs some crawl in the hands while they squeeze. Gotchii: the middle of his
body as it is squashed now (`gotchii.center`, §15.3); in two hands, the hands' grid. `pipeline.stable.anchors[id]` overrides an anchor.

**The perspective left over.** In perspective a thing that slides sideways also shows another side of itself, so
its picture still changes a little, once per pixel of travel (ProPixelizer's documentation says the same: creep is only fully
solved in an orthographic view). The option `hold`, an experiment on top of the plain technique, gathers
these changes: the camera of a grid steps to the middle of a cell of 8 pixels and to a stepped distance (4 %
apart) and stays until the anchor is 0.75 cell away (`HOLD` in `grids.js`). Within a cell the picture is frozen, then a large part of
it changes at once. It is off by default because of those jumps.

**Two hands.** The look chunk is run once per hand, on that hand's grid. Around a pixel of a hand, `handTexel` also
finds the other hand where that one is in front, so the line and the contact shade between them are drawn as in the classic renderer.

**Depth between grids.** Each picture's depth is put back to its true distance. Where two grids meet on one surface (depths
within 1.5 cm) the comparison is made at the middle of the pixel in front, so pixels are kept or dropped whole; across
an edge it is made per CSS px, so the thing in front cuts the one behind along its own pixels. Objects are drawn 0.4 cm nearer
against the room (`SEAT`), or their feet would fight with the table.

### 15.1 Measured: grids

`bun scripts/check-stable.mjs` (add `--texels` for the full tables of §15.2, several minutes; `--shots` for the pictures only), 1280×800, 3 px, with the
defaults (light not rounded, dither on, no texels): the part of a thing's pixels that changes from one
frame to the next once its displacement is taken out; "still" = frames without a single changed pixel. The first rows move an eighth of a
pixel per frame over 12 pixels, so eight frames per pixel of travel; approach is 12 cm, turning 30°, in 96 frames.

| Motion | Classic | Stable | Stable, still | Stable, worst frame |
| --- | --- | --- | --- | --- |
| sponge / spoon / bowl / brush, sideways | 2.7 / 4.6 / 3.3 / 3.8 % | 0.18 / 0.33 / 0.20 / 0.19 % | 88 % | 1.7 to 3.5 % |
| basin / towel, sideways | 1.7 / 2.6 % | 0.19 / 0.34 % | 88 % | 2.1 / 3.2 % |
| sponge, sideways, at 2 / 4 / 6 / 9 px | 1.8 / 3.4 / 5.0 / 7.8 % | 0.15 / 0.19 / 0.34 / 0.44 % | 88 % | 1.6 to 5.6 % |
| Gotchii, sideways | 5.5 % | 0.57 % | 88 % | 4.8 % |
| hand, sideways or up | 3.6 / 3.6 % | 0.37 / 0.31 % | 86 % | 2.8 % |
| hand and sponge, sideways | 2.8 % | 0.20 % | 88 % | 1.8 % |
| sponge / hand / Gotchii, approach | 11.0 / 8.6 / 5.2 % | 2.5 / 4.1 / 3.9 % | 0 % | 3.7 / 5.8 / 6.2 % |
| sponge / hand / Gotchii, turning | 2.3 / 4.0 / 5.7 % | 1.8 / 3.3 / 4.6 % | 0 % | 2.5 / 6.7 / 5.4 % |
| hand and sponge carried by the pointer, 6 CSS px a frame, over Gotchii | 28.1 % | 10.0 % | 0 % | 30 % |
| Gotchii carried in two hands: he / the hands | 30.2 / 34.0 % | 6.7 / 6.0 % | 0 % | 12 / 12 % |
| `hold=1`: sponge, sideways | 2.7 % | 0.10 % | 99 % | 9 % |
| `hold=1`: hand and sponge carried by the pointer | 28.0 % | 10.0 % | 40 % | 69 % |

Part of what changes in the hands now is no crawl: the lamp's pool passes over them, and its light on a hand is dithered.

The share of still frames depends on the speed: the picture changes when the anchor enters another pixel, so a thing that moves
two pixels a frame has none. With `grids=none` the stable picture is the classic one, pixel for pixel, at every density
Drawing a frame (median, the GPU
waited for, on the owner's Mac) takes 0.9 to 1.0 ms in classic, 1.4 to 2.1 ms in stable, 1.7 to 2.7 ms with texels on everything (two runs).

**The rounded light** (`fine`). The classic scene target keeps linear light in 8 bits. Its dark values are coarse steps, and
the look then cuts tones along those steps: extra edges that move with the light. Not rounding them (tiles are half
float) takes 6 to 30 % off the change of a turning object and most of the towel's crawl (1.8 → 0.46 % sideways). The price
is a slight change of hue in the darkest tones (Gotchii's pupils go toward olive, some of his locks toward blue).

### 15.2 Texel-space shading

Colour, light, bands (and dither and grain when they are on) worked out once per texel of the surface, at the texel's middle, so that
they turn with the thing. The published way (Unity's thread, Godot's shader) finds the middle with screen
derivatives of the texture coordinates; both sources report trouble at triangle edges. Here it is exact, without derivatives. Nothing in the game has an
authored texture, so each surface is given its texels:

- **Objects and Gotchii's stiff parts** (`texels.js`, `bakeTexels`): a square grid in the thing's own cm, seen along the axis the face
  looks at (a slanted face stretches its texels up to 1.7 times). Each triangle carries the plane and the texture of its texels, so the shader computes the
  middle's place, normal and colour. The speckle textures are sampled there.
- **Hands** (`handTexels.js`): triangles are as small as texels, so the skin of the resting hand is cut in patches that face the same way
  and laid out in an atlas. Every frame the normal and place under each texel's middle are read off the posed mesh into a small texture, which the shader lights. The wrist, where the hand dissolves, has no texels.
- **Gotchii's skin and lining** (`dressSoft`): the coordinates of his own texture, which are fixed on his skin while he squashes and turns
  inside-out (`geometry.userData.cmPerRepeat` in `gotchii/body.js` gives their size). A facet is lit as one. Each facet of hair and drool is one texel.

A texel's size is set in cm from the game pixel at the table (55 cm away), not from the distance, or it would swim; near Gotchii (§10.7) from the pixel at him (`near.lens`), and it changes once, half way. While a tile is drawn the
thing wears a clone of its materials (and a copy of its geometry); `off()` gives the game's back. A material with a `dress(shader)` of its own (Gotchii's skin: his tattoos) has it called for its clone too. When Gotchii becomes another body (BODY.md part 7.7) with other meshes or longer lists, `object3D.userData.isOther` has him dressed anew. The objects' tones are then done in the material, which writes alpha 0 so that the composite leaves them.

**Measured** before the lamp lit the hands (now, for the hand, classic 7.5 / 29.1, the default 6.1 / 19.9, hard bands 6.3 / 4.7; the others keep their order), 3 px, 30° in 48 frames (twice the step of §15.1): *pixels changed / paint changed*, % a frame. "Paint" follows 5000 points of the
surface, away from edges, and counts those that show another colour: it leaves out the silhouette.

| Turning | sponge | brush | bowl | hand | Gotchii |
| --- | --- | --- | --- | --- | --- |
| classic | 4.7 / 12.2 | 13.4 / 25.4 | 4.8 / 15.2 | 7.1 / 7.1 | 10.0 / 22.3 |
| own grid, dither, 8-bit light | 4.7 / 12.2 | 13.4 / 25.3 | 4.8 / 14.6 | 5.3 / 4.1 | 10.1 / 22.5 |
| own grid, dither (**the default**) | 4.0 / 11.7 | 12.6 / 24.4 | 3.4 / 13.8 | 5.3 / 4.1 | 8.8 / 21.7 |
| own grid, hard bands | 3.9 / 6.6 | 13.0 / 16.2 | 3.6 / 7.6 | 5.4 / 2.3 | 8.8 / 13.0 |
| texels of 1 px, dither | 10.1 / 15.6 | 20.1 / 26.3 | 12.2 / 18.9 | 7.6 / 5.1 | 15.0 / 22.7 |
| texels of 2 px, dither | 6.7 / 10.9 | 15.7 / 21.9 | 7.9 / 14.2 | 6.3 / 3.9 | 11.8 / 18.0 |
| texels of 3 px, dither | 5.7 / 9.5 | 12.9 / 16.6 | 6.6 / 12.9 | 5.9 / 4.0 | 10.8 / 16.9 |
| texels of 1 px, hard bands | 4.1 / 6.9 | 11.6 / 15.1 | 3.7 / 7.6 | 5.6 / 2.4 | 8.9 / 13.0 |
| texels of 2 px, hard bands | 4.1 / 6.8 | 11.7 / 15.6 | 3.8 / 7.8 | 5.6 / 2.5 | 8.9 / 12.9 |
| texels of 3 px, hard bands | 4.0 / 6.8 | 10.9 / 14.1 | 3.9 / 8.0 | 5.5 / 3.0 | 8.9 / 13.0 |

Approach gives the same order. So do the five densities, for the sponge, the hand and Gotchii with texels of 2: at 6 and 9 px a small gain appears for the sponge (paint 6.5 → 5.5 and 6.2 → 5.1 with bands).

**What it says.**

- **A dither on texels fights the pixel grid**, as predicted. It no longer slides over the surface, but it is paint as fine as the
  pixels, and turning resamples it: with texels of 1 px, 1.4 to 3.6 times the pixels change, and 1.5 to 2.8 times as much paint flickers. Larger texels fight less and look coarser.
- **With hard bands the two grids do not fight, and there is almost nothing left for texels to win.** Every face here is flat-shaded, so
  its light already belongs to the face, not to the screen. What crawled was the dither. Only the brush, whose bristles are striped as finely as the pixels, gains (7 to 16 %).
- **Dropping the dither is what helps**: 34 to 45 % less change of paint in a turn. It costs the dithered look.
- **The rest is geometry**: edges and speckles that cross pixels as the thing turns. No shading removes that. With dither and grain off and
  only the ambient light, a turning sponge still changes 1.5 % of its pixels a frame, against 2.4 % (30° in 96 frames).

### 15.3 Gotchii

"Anchored to him" can mean three points: his origin (still while he squashes on the table), his foot, or the middle of his squashed body. Measured before the present lamp. The same
recorded frames of him, in every way (pixels changed / paint changed, % a frame):

| | Classic | Origin | Foot | Middle | Middle, hard bands |
| --- | --- | --- | --- | --- | --- |
| breathing | 1.0 / 2.5 | 1.0 / 2.4 | 1.0 / 2.4 | **0.6 / 1.6** | 0.7 / 1.1 |
| poked, 1.5 s | 6.5 / 9.3 | 5.5 / 8.9 | 5.5 / 8.6 | **4.2 / 6.6** | 4.2 / 4.9 |
| turned inside-out | 23.6 / 35.9 | 23.4 / 34.6 | 23.4 / 35.5 | 22.3 / 34.8 | 20.6 / 20.9 |

The middle is used. Carried or slid he is as steady as an object, and in two hands he shares their grid, so fingers and skin meet pixel to pixel.
**Where it breaks:** the turn inside-out. Two balls of changing size share one anchor, and nothing holds: stable is no better than classic, and its worst
frame is worse (62 against 48 %). Squash and wobble also move his skin under any single grid, so a poke still changes a third of him in its worst frame.
Texels in his skin follow the deformation as meant, but gain nothing over hard bands (poked: 4.2 / 4.8).

### 15.4 Known failures

- **Turning** keeps most of its change (§15.2).
- **Coming nearer or going away** changes the size, so the picture changes in every frame: about a quarter of the classic crawl is left for the sponge, a third for the hand, most of it for Gotchii.
- **`hold=1` ticks**: up to 29 % of an object's pixels change at once when it enters the next cell.
- **Shadows** on the table stay on the screen's grid and crawl under a thing that no longer does.
- **Two dissolving wrists over each other** have two dithers that do not line up: thin dashes show where they cross.
- **Gotchii turning inside-out** (§15.3); a tool or one hand against him meets him on two grids (no torn pixels seen in the shots).
- A thing changes grid when it is taken or put down: its picture is redrawn once on the new pixels.
- **Texels**: texels end at the edges of a box face or a patch of skin, so partial ones show there; the contact shade of the hands is still per pixel;
  a towel stretched in two hands stretches its texels. Texel shading reads the look chunks, `handMaterial.js` and `MeshLambertMaterial` as text: a change there throws an error that names what is missing.

Read for the design: ProPixelizer's page on pixel creep, the Unity thread on per-texel lighting, Godot's texel-space quantization shader,
David Holland's article on 3D pixel art. The article "Pixelizing 3D objects" (Medium) refused the download (403) and
was not read: the grids above were worked out from first principles.

## 16. The story (`src/story/`)

`game.story` puts the story language ([STORY.md](STORY.md)) over the game: the storyteller, through an agent, reads and changes the world in text, and Toma talks
to himself. main creates it after `closeups` and before `store.restore()`, and updates it each frame just before the HUD, after `say.update`. Without a story nothing of it shows. It is the door over the game of
the page: the story, the act and what is said are in the core (VIEWS.md part 4), and every view has the same.

```js
story.tell(text, { layer, strict })   // → { ok, accepted, refused: [{ line, column, text, why }], fresh, happened }: all of it or nothing
story.forget(text, { layer }), story.load(text)   // the same answer
story.ask(text), story.lines(), story.export(), story.words()   // → text in the language; lines(): the lines on offer, `Not Looking Good has Text "…".`
story.say(name)           // Toma says that line → { ok, why, happened }
story.layers(), story.move(name, place), story.remove(name), story.report()
story.pending()           // the id of the place he is asked to go to, or null
story.accept()            // go there → whether there was one
story.decline()           // stay: `Toma stays.`
story.reset()             // what happened while playing is forgotten (Session, what the rules remember, the sentences said, the prompt); the story stays
story.engine              // the engine itself, for the checks
```

In a pane, where the game is the page's above, only `say`, `endAct`, `giveUp`, `lines`, `act`, `pending`, `accept`, `decline`, `clear` and `update` are there: the text is out of reach.

**What a package offers** a story is a fact of the text world (`src/story/world/`), or, while the package owns it, a report: a line in `picture()` of `src/views/three/say.js` or an event it listens to, with
its pattern in `src/game/legacy.js` (VIEWS.md part 6.2). What a story sets or has carried out comes back in a turn, in `follow.js`.

- What the game offers is in STORY.md part 5. Things are named after their ids (`controller-2`: `Controller Two`). Moments come from the events
  `touch`, `grab`, `release` and `land`, collected by `say.js` until the next frame; strokes and presses count once, and again after 0.5 s without. What is done to Gotchii is a sentence
  of its own (`desk.js`): a full second of rubbing or stroking is one deed.
- `Gotchii has Pace` is accepted and does nothing.

**Another place is offered, not entered.** `Toma is at the Bed.`, told or in a `then`, moves nobody: a button (`story-go`, "Go to: Bed") asks the player, whether the window is open or not. The
click, or `accept()`, does `scenes.goTo`, which says `Toma goes to Bed.`; a second button (`story-stay`, "Stay"), or `decline()`, says no. Meanwhile the world says `Toma is asked to Bed.`, after a reload too. A newer place replaces it; going anywhere, a reset, another
story loaded or the story taken away takes it away. With the story what was said last goes too.

**The window** (`window.js`): the last 6 sentences and a button for each line on offer. The button in the lower left corner, in a compact window in the row at the top (`story`), and the key `T` open and close it (not from a text field, an open popover or a
close-up). Both are there only while the story has a Line. Anything said while it is closed shows for 6 s in its place. `data-ui`: `story`, `story-window`, `story-said`, `story-lines` (each button with `data-line`), `story-caption`, `story-go`, `story-stay`.

| Event | Payload |
| --- | --- |
| `story:say` | `{ who, text }`: somebody says something, a line the player picks among it; `follow.js` emits it from the turn, whichever view asked |

- **Saved** in the record `game`, by the host (VIEWS.md part 4.6). Not what was said. `reset.scene()` starts the act anew and calls `story.clear()`.
- **`story=example`** in the address loads `stories/example.story` at the first frame, if the saved game has no story. From then on it is the saved one.

| File | What | Check |
| --- | --- | --- |
| `lang.js` | text to statements and back | `check-story-lang.mjs` (no browser) |
| `engine.js` | layers, rules, bindings; nothing of the game | `check-story-engine.mjs` (no browser) |
| `index.js`, `window.js`, `story.css`, `stories/` | the door, the window, the example | `check-story.mjs` (shot: `shots/story-window.png`) |

**The act** (STORY.md part 9). A Story takes the stage with a line, its Beats tick as they happen, and the player ends the act. The engine keeps where it is and binds
`Something is Begun`, `is Done`, `is Resolved`, `is Played` and `has Plays` itself, so nothing else may say these. It moves no clock: `play.js` does.

```js
story.act()               // → { phase: 'open' | 'stage' | 'epilogue', story, text, ending, beats: [{ name, text, done }] }; story: its name or null
story.endAct()            // → { ok, why, happened }; only in the epilogue. The moments `Act ends.` and, before a dawn, `Day ends.`; then the clock goes to the next period
story.giveUp()            // the same answer, as from all below; only on the stage
story.begin(name), story.resolve(), story.tick(beat, done = true), story.rollback('act' | 'line')   // for the tests
story.why(name)           // → { name, kind: 'line' | 'beat' | 'rule' | null, ok, holds, missing, because, why }; without a name: of every line and beat, in a list
                          // missing: the first sentence of its `when` that is not so; because: 'off' | 'limit' | 'story' | 'done' | 'stage' | 'when' | 'unknown' | null
story.stories()           // → [{ name, text, plays }]
story.nextPeriod()        // the clock alone, as the end of an act moves it
story.reset('session' | 'played')   // a part of reset()
story.texts               // { example, bedtime }: the stories that come with the game, for `load`
```

| Event | Payload |
| --- | --- |
| `story:act` | `{ phase, story }`: the act went to another phase or story (told in the story's `update`, once a frame at most; not for what a reload brings back) |

- **Time stands still** while there is a story layer: the game takes no pulse. `clock.set`, `setTime` and `reset` still move it, and `isDevice` is false meanwhile. So whatever goes by `clock.now()` (the daylight, the
  plant, the calendar) waits as well; the frame's time (`game.time`) goes on. Only the player and the story change Gotchii's condition then.
- **What a story can ask for** is what the text world or a report says: a beat is only a `when`.
- **On the screen** (`act.js`): `story-act`, with `story-act-title`, `story-give-up`, `story-beats` (each with `data-beat` and `aria-checked`), `story-ending`, `story-end-act`. It is the first child of
  `#hud`, so everything else that opens in that corner is over it. It is unfolded when a story begins. The first press on the scene folds it into its button `story-act-toggle` (title, and the beats done of all; in a compact window
  in the row, without the title), and so does the drawer or a menu in a compact window (event `bar`). The button unfolds and folds it. A beat done while it is folded lights the button for 1.5 s of game time and leaves it folded; the ending unfolds it once,
  and folded again the button stays lit. This is kept through a redraw and another language, not over a reload. In a wide window the button is the head of the list, in the upper left corner (on an upright screen from 721 px to the right of the desk lamp); in a compact one the list is right under the row.
- **Toma's window and its button** (`story.css`) are in the lower left corner; in a compact window the button is in the row, and a press on the scene shuts the window, so that what is said next comes alone.
- **For a screen reader and the keyboard** (`access.js`): `story-live`, a live region that is not seen, says what happens; while a button of the story has the focus, Tab, Space and Enter are its own and not
  the hands' (Escape gives them back). STORY.md part 9.8.
- **The test panel** (`panel.js`) puts itself last in the debug panel, `story-panel`, from outside `Hud.js`; it uses the door and `game.clock` only. It is looked at again at each event of the story and every 0.25 s while open.
- **Saved** in the same record: `act` (the story on the stage, its beats that are done, what was played) and `marks` (what `rollback` goes back to). A record `story` of version 1 is read once, when there is no `game` yet.
- **`story=bedtime`** loads `stories/bedtime.story`: from the desk to the bed, with the lamp and the blanket.

| File | What | Check |
| --- | --- | --- |
| `act.js`, `access.js`, `panel.js`, `stories/bedtime.story` | the act on the screen, for a screen reader, the test panel, a story with beats | `check-story-act.mjs` (shots: `shots/story-act-*.png`, `shots/story-panel*.png`) |

**The game played as text** (TOLD.md part 9). `scripts/tell.mjs` plays the desk in a terminal, with the engine and text alone: no page, no three.js, no package of the picture.
`src/game/core.js` makes the game of all the views from it (VIEWS.md part 4). `engine.perform`, `actions`, `deeds`, `facts`, `texts`, `lay`, `enact`, `value`, `keep`, `mark` and `back` serve it; a package has no use for them. The words `Begun`, `Done`,
`Resolved`, `Played` and `Plays` belong to the engine only for what a text calls a Story or a Beat.

```js
const play = createPlay({ world, lang })   // world: the text at the bottom of the pile, or a list of them, lowest first
play.open(story)                           // → the answer below, with refused: [{ line, column, text, why }]
play.do('Toma takes the Brush.'), play.say(name), play.endAct(), play.giveUp(), play.close()   // → { ok, why, refusal, telling, changed, happened, action, hand, moments }
play.do('Toma takes the Brush.', { hand: 'left' }), play.do('Toma waits.')   // two hands when the world says `Toma has Hands 2.`; time goes to the next period
play.time(), play.hands(), play.place(), play.asked(), play.texts(), play.hasStory()   // the clock, { left, right }, where he is, where a story wants him, the words of things
play.on(fn), play.report(sentences), play.apply(name, fn), play.setLang(lang)   // for the core: every answer with { kind, sentence }; what a view says is so; anything else as one answer
play.actions(), play.lines(), play.act()   // what can be done and said now, and where the act is
play.mark(), play.back(mark)               // to try several ways from one point
const teller = createTeller(play, { lang }); teller.start(), teller.enter('brush gotchii')   // → lines of text
```

| File | What | Check |
| --- | --- | --- |
| `world/index.js`, `world/room.story`, `world/desk.story`, `world/walls.story`, `today.js`, `play.js`, `teller.js`, `stories/visitor.story` | the desk as text, what is done in it, what is typed and told, a story for it | `check-story-told.mjs` (no browser) |
| `scripts/tell.mjs --serve`, `scripts/lib/serve.mjs`, `src/host/links/remote.js` | the same game in the terminal and in pages at once, over `createCore`, saved in `.ttg/save.json` (VIEWS.md part 9) | `check-views-live.mjs` (shots: `shots/live-*.png`) |
