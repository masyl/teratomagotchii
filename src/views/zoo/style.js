/** The zoo: the game's picture fills the window; a bar of its own at the top, under it the game's own bar (#hud) with only what is of use here, and at the right what can be tried. */
export const STYLE = `
.zoo { position: absolute; inset: 0; z-index: 4; pointer-events: none; color: var(--ink); font: 13px/1.35 ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
.zoo button, .zoo select { font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); min-height: 38px; padding: 4px 10px; box-sizing: border-box; border-radius: 0; pointer-events: auto; }
.zoo button { cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.zoo button:hover { border-color: var(--accent); }
.zoo button:is([aria-pressed='true'], [aria-expanded='true']) { background: var(--pressed); border-color: var(--accent); }
.zoo :is(button, select):focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.zoo .top { position: absolute; top: max(8px, env(safe-area-inset-top)); left: max(8px, env(safe-area-inset-left)); right: max(8px, env(safe-area-inset-right)); display: flex; flex-wrap: wrap; gap: 6px; align-items: flex-start; }
.zoo .top .step { font-size: 20px; line-height: 1; min-width: 38px; padding: 0; }
.zoo .top select { flex: 0 1 220px; min-width: 0; }
.zoo .box { position: absolute; right: max(8px, env(safe-area-inset-right)); top: calc(var(--under, 60px) + 58px); width: 262px; max-height: calc(100dvh - var(--under, 60px) - 150px); overflow-y: auto; box-sizing: border-box; padding: 8px 10px; background: color-mix(in srgb, var(--ground) 90%, transparent); border: 1px solid var(--line); pointer-events: auto; scrollbar-width: thin; }
.zoo ul { margin: 0; padding: 0; list-style: none; }
.zoo li { display: grid; grid-template-columns: 18px 1fr; padding: 3px 0; color: var(--soft); }
.zoo li::before { content: '○'; color: var(--line); }
.zoo li[data-done] { color: var(--ink); }
.zoo li[data-done]::before { content: '✓'; color: var(--accent); }
.zoo h3 { font: inherit; color: var(--soft); margin: 10px 0 4px; }
.zoo h3:first-child { margin-top: 0; }
.zoo .row { display: flex; flex-wrap: wrap; gap: 6px; }
.zoo .row select { flex: 1 1 100%; min-width: 0; }
.zoo .note { margin: 6px 0 0; color: var(--accent); }
/* 3D realism lies over the pixels, which go on under it and take the hands. */
.zoo-real, .zoo-marks { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: hidden; }
.zoo-marks span { position: absolute; left: 0; top: 0; }
.zoo-marks .card { font: 12px/1.3 ui-rounded, 'Nunito', system-ui, sans-serif; color: #f4f1ea; background: rgb(24 21 32 / 85%); border: 1px dashed #8b849c; padding: 3px 7px; width: 112px; text-align: center; }
.zoo-marks .dot { width: 10px; height: 10px; box-sizing: border-box; background: rgb(24 21 32 / 85%); border: 1px dashed #f4f1ea; border-radius: 50%; }
.zoo-marks .hand { width: 22px; height: 22px; box-sizing: border-box; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px rgb(0 0 0 / 55%); opacity: 0.75; }
:is(.zoo-real, .zoo-marks)[hidden] { display: none; }
.zoo .wait { position: absolute; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom)); transform: translateX(-50%); margin: 0; padding: 6px 12px; background: var(--panel); border: 1px solid var(--line); }
.zoo [hidden] { display: none !important; }
#hud.of-zoo .bar { top: calc(var(--under, 60px) + 8px); }
#hud.of-zoo .tools :is([data-ui='vision'], [data-ui='lang'], [data-ui='density'], [data-ui='page-menu']), #hud.of-zoo .tools .pop:not(:has(> :is([data-ui='condition'], [data-ui='hair'], [data-ui='sound']))) { display: none !important; }
#hud.of-zoo > .panel { display: none !important; }
/* A list of the game's own bar comes where they are. */
#hud.of-zoo:has(:is(.menu, .tattoo-card):not([hidden])) ~ .zoo .box { display: none; }
@media (max-width: 720px), (max-height: 480px) {
  .zoo button, .zoo select { min-height: 42px; }
  .zoo .top select { flex: 1 1 120px; }
  .zoo .top .wide { flex: 1 1 40%; padding: 4px 6px; }
  .zoo .box { top: auto; bottom: calc(84px + env(safe-area-inset-bottom)); left: max(8px, env(safe-area-inset-left)); width: auto; max-height: 32dvh; }
  #hud.of-zoo:has(.tools:not([hidden])) ~ .zoo .box { display: none; }
}
`;
