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

## Rules

- The game is first person: no view, picture, text, icon, reflection, photo or sound ever shows or
  tells what Toma looks like. Only his hands and forearms are seen (`docs/VIEWS.md` part 11).
- Strings in English and French, identical key sets (`docs/STRINGS.md`).
- Every release adds an entry at the top of `RELEASE-NOTES.md`.
- All sound is synthesised in WebAudio, no audio files. One pixel size for everything.
- Never read or copy code from the project "Infinite Side Quests".
- Gotchii's three first-day shapes (`src/body/first/`: slumps, rises, spreads) are approved by the owner as they are
  in `cb63485` (2026-12-24: "Yes, that's it" on the soft squeeze toy shape). Keep their outline and smoothness; repairs
  of faults are fine, a new shape needs his word. On the half-open eye: "Good enough for now. We can tweak it later".
