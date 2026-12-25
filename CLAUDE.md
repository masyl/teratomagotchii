# Tera Tōma Gotchii

A game prototype: vanilla JS, Vite, three.js. Use Bun 1.5 only (`bun install`, `bun run check`,
`bun run build`, `bun run smoke`, `bun scripts/check-*.mjs`), never npm or node.

Read first: `docs/ARCHITECTURE.md` (the binding contract, keep it true), `docs/DESIGN.md` (the
owner's words), `docs/ROOM.md`, `docs/SCENES.md`, `docs/PLACEMENT.md`, `RELEASE-NOTES.md`.

## If you are a session in the cloud (working from the GitHub copy)

- GitHub holds a public copy. The real repository is on the owner's own Git server and the site
  is published from his Mac; you can do neither from here.
- Work on a branch of your own and push it to GitHub. Never push to `main`: it is overwritten by
  every release. Say in your last message which branch holds the work, so it can be merged and
  released from the Mac.
- Several tracks are built at the same time on the Mac. Keep new work in files of its own and make
  the smallest possible edits to shared files (`src/i18n/strings.js`, `src/ui/Hud.js`,
  `src/core/settings.js`, `docs/ARCHITECTURE.md`): add at the end, never reorder or reformat.
- The checks drive headless Chrome through `playwright-core` (`channel: 'chrome'`); if no Chrome
  is installed where you run, say which checks you could not run.

## Release each feature the moment it works

The owner, 2026-12-24: "remember to release what you finish at every new features. Its a prototype, not a released app with
users". So:

- It works when you try it: land it. Rough edges go in the release note and into the next release, they do not hold this one back.
- Try it once at 1280x800 and once at 390x844, run your own check, land. The first landing of a feature comes within minutes of
  it working, not after a round of polishing, pictures or tests.
- A check that fails somewhere else, or failed before you, does not stop you: name it in your report and land.
- Main moves on while you work. Merge, resolve, land at once: whoever waits merges again.
- A large feature lands in pieces that each can be seen or played.
- No polishing of small details. The owner, 2026-12-24, on Gotchii's eyelid, mouth, nail and tooth in 3D realism: "stop improving the small
  details [...] It too much nit picking for a prototype. We can fix those later". Leave those four as they are until he asks; elsewhere too, repair
  what is broken or in a player's way, name the rest in a line of your report and go on.

## Checks: only what you touched

This goes before anything else you were told about checks, your brief included. Checking took 71 % of all working time on
2026-12-24, most of it the same broad checks run again in every track at once. The owner: "too much broad testing instead of
localised testing" is what slows the work down.

- While you build: your own check, or the part of one that covers the change. Not a round of all others.
- Before you land: `bun run check`, `bun run build`, `bun run smoke`, your own check, the checks of the files you changed
  (about five at most), and only the part of the integration check you touched: `bun scripts/check-integration.mjs --part story`
  (its parts are listed at its top). Never the whole of it, never `check:all`: `scripts/land.sh` starts every check on the
  released main by itself (`scripts/sweep.sh`), once for all tracks. You do not wait for it.
- After merging main: only the checks of what the merge had in conflict. A check that passed is not run again for a change
  that cannot reach it (texts, docs, notes).
- No fixed waits for real time in a check: `game.time.advance(s)` and `fast=1` do a minute in a second. What must be real time
  goes behind a switch that the sweep uses, as `check-time --whole`.
- The view `real` is tried at its lowest graphics: `quality=light` in the address (the preset Low of the Graphics screen, once that is there), one
  size, one place, density 1. A finer level only for what is about that level, once, and for the one picture that the owner is to see. The owner,
  2026-12-24: "run the browser tests at lower graphic settings to keep the test/biild velocity".
- Do not wait in a loop for a check in the background: go on with the next piece of work, you are told when it ends.
- A new item adds one short end-to-end check to the part of the integration check it belongs to, not to every size and view.
- Pictures: one sheet of the few that can show a fault, not each state at each size.

## Rules

- The game is first person: no view, picture, text, icon, reflection, photo or sound ever shows or
  tells what Toma looks like. Only his hands are seen, to the wrist (`docs/VIEWS.md` part 11).
- Strings in English and French, identical key sets (`docs/STRINGS.md`).
- Every release adds an entry at the top of `RELEASE-NOTES.md`.
- All sound is synthesised in WebAudio, no audio files. One pixel size for everything.
- Never read or copy code from the project "Infinite Side Quests".
- Gotchii's three first-day shapes (`src/body/first/`: slumps, rises, spreads) are approved by the owner as they are
  in `cb63485` (2026-12-24: "Yes, that's it" on the soft squeeze toy shape). Keep their outline and smoothness; repairs
  of faults are fine, a new shape needs his word. On the half-open eye: "Good enough for now. We can tweak it later".
