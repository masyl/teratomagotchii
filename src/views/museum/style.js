/** The museum: the table fills the window; a bar at the top, a card at the bottom. The hands' own buttons (#hud) are between the two, and of those only what the hands need. */
export const STYLE = `
.museum { color: var(--ink); font: 13px/1.35 ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
.museum .glass { position: absolute; inset: 0; touch-action: none; cursor: grab; }
.museum .glass:active { cursor: grabbing; }
.museum[data-hands] .glass { display: none; }
.museum .top { position: absolute; top: max(8px, env(safe-area-inset-top)); left: max(8px, env(safe-area-inset-left)); right: max(8px, env(safe-area-inset-right)); display: flex; flex-wrap: wrap; gap: 6px; align-items: flex-start; pointer-events: none; z-index: 2; }
.museum .top > * { pointer-events: auto; }
.museum button, .museum select, .museum input { font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); min-height: 38px; padding: 4px 10px; box-sizing: border-box; border-radius: 0; }
.museum button { cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.museum button:hover { border-color: var(--accent); }
.museum button[aria-pressed='true'] { background: var(--pressed); border-color: var(--accent); }
.museum :is(button, select, input):focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.museum .find { position: relative; flex: 0 1 190px; min-width: 96px; }
.museum .find input { width: 100%; user-select: text; -webkit-user-select: text; }
.museum .find div { position: absolute; top: calc(100% + 4px); left: 0; width: max(100%, 230px); display: grid; background: var(--ground); border: 1px solid var(--line); max-height: 46dvh; overflow-y: auto; }
.museum .find div button { border-width: 0 0 1px; text-align: left; }
.museum .find div p { margin: 0; padding: 8px 10px; color: var(--soft); }
.museum .lights { display: flex; }
.museum .lights button + button { border-left: 0; }
.museum .card { position: absolute; z-index: 2; bottom: max(10px, env(safe-area-inset-bottom)); left: 50%; translate: -50% 0; width: min(720px, calc(100vw - 16px)); box-sizing: border-box; background: color-mix(in srgb, var(--ground) 94%, transparent); border: 2px solid var(--line); padding: 8px; display: grid; grid-template-columns: 44px 1fr 44px; gap: 6px 10px; align-items: center; }
.museum .card .step { font-size: 20px; padding: 0; align-self: stretch; }
.museum .card .what { min-width: 0; }
.museum h2 { font: inherit; font-size: 17px; font-weight: 600; margin: 0; }
.museum h2 small { font-size: 13px; font-weight: 400; color: var(--soft); margin-left: 8px; }
.museum .card p { margin: 2px 0 0; color: var(--soft); overflow-wrap: anywhere; }
.museum .card .does { grid-column: 1 / 4; display: flex; gap: 6px; }
.museum .card .does .take { flex: 1; background: var(--accent); color: #221b2a; font-weight: 600; }
.museum .states { grid-column: 1 / 4; display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
.museum .states:empty { display: none; }
.museum .states button { flex: none; }
.museum[data-hands] .card :is(.what, .states) { display: none; }
.museum[data-hands] .card .does { grid-column: 2; grid-row: 1; }
.museum .real { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.museum .labels { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.museum .labels span { position: absolute; top: 0; left: 0; max-width: 150px; padding: 2px 8px; text-align: center; background: #f2ead8; color: #3a2f38; font-size: 12px; }
.museum .labels span[data-missing] { background: var(--panel); color: var(--soft); border: 1px dashed var(--line); }
.museum .note { position: absolute; top: 40%; left: 50%; translate: -50% -50%; margin: 0; max-width: calc(100vw - 32px); padding: 8px 14px; background: var(--ground); border: 1px solid var(--line); z-index: 1; pointer-events: none; }
.museum .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.museum [hidden] { display: none !important; }
#hud.of-museum { display: none; }
[data-hands] ~ #hud.of-museum { display: block; z-index: 3; }
#hud.of-museum > *:not(.bar, .action), #hud.of-museum .bar > *:not(.hands) { display: none !important; }
#hud.of-museum .bar { top: calc(62px + env(safe-area-inset-top)); }
#hud.of-museum .action { bottom: calc(78px + env(safe-area-inset-bottom)); }
@media (max-width: 760px) {
  .museum button, .museum select, .museum input { min-height: 44px; }
  .museum .find input { font-size: 16px; }
  .museum .find { flex: 1 1 120px; }
  .museum .themes { flex: 1 1 120px; min-width: 0; }
  .museum .lights button { flex: 1; }
  .museum .lights { flex: 2 1 60%; }
  .museum .realism { flex: 1 1 100px; }
  .museum[data-hands] .top :is(.find, .themes, .lights) { display: none; }
}
`;
