/** The editor: him on the one side, the panel on the other; on a phone the panel is the lower half. */
export const STYLE = `
.editor { position: absolute; inset: 0; overflow: hidden; background: #2b2826; color: var(--ink); font: 13px/1.4 ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
.editor .halves { position: absolute; inset: 0 372px 0 0; display: flex; gap: 2px; }
.editor .picture { position: relative; flex: 1; min-width: 0; min-height: 0; touch-action: none; cursor: grab; outline: none; }
.editor .picture:active { cursor: grabbing; }
.editor .picture canvas { position: absolute; inset: 0; display: block; pointer-events: none; }
.editor .picture #view { position: absolute; }
.editor .picture > p { position: absolute; inset: 0; margin: 0; display: grid; place-content: center; }
.editor .above { position: absolute; top: max(10px, env(safe-area-inset-top)); right: calc(372px + 10px); margin: 0; }
.editor [data-ui='editor-drawn'] { white-space: pre-line; }
.editor .picture[data-hand='move'] { cursor: move; }
.editor .picture[data-hand='size'] { cursor: nwse-resize; }
.editor .picture[data-hand='depth'] { cursor: ns-resize; }
.editor .picture[data-hand='turn'], .editor .picture[data-hand='holds'] { cursor: grabbing; }
.editor .handles { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; pointer-events: none; overflow: hidden; }
.editor .handles :is(circle, line) { fill: none; stroke: #fff; stroke-width: 1.5; }
.editor .handles .dark { stroke: #000; stroke-width: 4; opacity: 0.4; }
.editor .handles .chosen .light { stroke: var(--accent); }
.editor .handles .chosen .ring .light { opacity: 0.7; }
.editor .handles .chosen .knob .light { fill: var(--accent); stroke: #fff; }
.editor .handles .sign { fill: none; stroke: #20160a; stroke-width: 1.4; }
.editor .handles .chosen:is(.behind, .deep) .mark .light { stroke-dasharray: 4 4; }
.editor .handles .behind { opacity: 0.6; }
.editor .handles .behind :is(.ring, .spoke, .knob) { display: none; }
.editor .handles path { fill: none; stroke: #fff; stroke-width: 1.5; }
.editor .tools { position: absolute; left: 0; right: 372px; bottom: max(10px, env(safe-area-inset-bottom)); display: grid; justify-items: center; gap: 6px; padding: 0 10px; pointer-events: none; }
.editor .tools p { margin: 0; color: #fff; text-shadow: 0 0 3px #000, 0 0 3px #000; text-align: center; }
.editor .tools .chips { margin: 0; justify-content: center; }
.editor .tools button { pointer-events: auto; min-width: 44px; }
.editor .handles .word { fill: #fff; stroke: #000; stroke-width: 3; stroke-opacity: 0.6; paint-order: stroke; font-size: 13px; }
.editor .words { position: absolute; inset: 0 372px 0 0; display: grid; place-content: center; justify-items: center; gap: 12px; padding: 24px; text-align: center; font-size: 15px; pointer-events: none; }
.editor .words button { pointer-events: auto; }
.editor .menu { position: absolute; top: max(10px, env(safe-area-inset-top)); left: max(10px, env(safe-area-inset-left)); }
.editor .panel { position: absolute; inset: 0 0 0 auto; width: 372px; box-sizing: border-box; display: flex; flex-direction: column; background: var(--ground); border-left: 2px solid var(--line); }
.editor .panel > header { display: flex; align-items: center; gap: 6px; padding: 6px 10px; border-bottom: 1px solid var(--line); }
.editor .panel > header h2 { font: inherit; margin: 0; flex: 1; }
.editor .all { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 0 10px max(16px, env(safe-area-inset-bottom)); }
.editor .told { margin: 0; padding: 0 10px; color: var(--accent); min-height: 0; }
.editor .told:not(:empty) { padding: 6px 10px; border-bottom: 1px solid var(--line); }
.editor button, .editor input, .editor select { font: inherit; color: var(--ink); }
.editor button, .editor select, .editor input[type='text'] { background: var(--panel); border: 1px solid var(--line); min-height: 36px; padding: 4px 10px; box-sizing: border-box; border-radius: 0; }
.editor button { cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
.editor button:hover { border-color: var(--accent); }
.editor button:disabled { opacity: 0.4; cursor: default; }
.editor button[aria-pressed='true'] { background: var(--pressed); border-color: var(--accent); }
.editor :is(button, input, select, summary):focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.editor details { border-bottom: 1px solid var(--line); }
.editor summary { padding: 11px 0; cursor: pointer; font-weight: 600; }
.editor details > div { padding-bottom: 12px; }
.editor h3 { font: inherit; margin: 10px 0 5px; color: var(--soft); }
.editor .chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 0 0 6px; }
.editor .chips .name { flex: 1 1 100px; min-width: 0; }
.editor .chips > input { flex: 1 1 120px; min-width: 0; }
.editor .one { display: flex; gap: 5px; margin: 0 0 5px; }
.editor .one > :first-child { flex: 1; min-width: 0; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.editor .row { display: grid; grid-template-columns: 1fr 66px 30px; column-gap: 6px; align-items: center; padding: 3px 0; }
.editor .row label { display: flex; gap: 6px; align-items: baseline; grid-column: 1 / 4; }
.editor .row small { font-size: 11px; color: var(--soft); opacity: 0.8; }
.editor .row input[type='range'] { width: 100%; height: 28px; margin: 0; accent-color: var(--accent); touch-action: pan-y; }
.editor .row input[type='number'] { width: 100%; box-sizing: border-box; height: 28px; background: none; border: 1px solid transparent; border-bottom-color: var(--line); text-align: right; padding: 0 3px; appearance: textfield; -moz-appearance: textfield; user-select: text; -webkit-user-select: text; }
.editor .row input[type='number']::-webkit-inner-spin-button { display: none; }
.editor .row select { grid-column: 1 / 3; }
.editor .row .back { min-height: 28px; padding: 0; background: none; border: 0; color: var(--soft); }
.editor .row .back:disabled { visibility: hidden; }
.editor .row .no { grid-column: 1 / 4; margin: 0; color: var(--accent); font-size: 12px; }
.editor .row .no:empty { display: none; }
.editor .row[data-unset] input[type='range'] { opacity: 0.45; }
.editor .swatch { width: 36px; padding: 0; background: var(--of); }
.editor .swatch[aria-pressed='true'] { background: var(--of); outline: 2px solid var(--accent); outline-offset: 1px; }
.editor input[type='color'] { width: 52px; height: 36px; padding: 2px; background: var(--panel); border: 1px solid var(--line); flex: none; }
.editor .note { margin: 0 0 6px; color: var(--soft); }
.editor [hidden] { display: none !important; }
.editor .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); margin: 0; }
@media (max-width: 760px) {
  .editor .halves, .editor .words { inset: 0 0 50dvh; }
  .editor[data-halves='both'] .halves { flex-direction: column; bottom: calc(50dvh + 56px); }
  .editor .above { right: 10px; flex-direction: column; }
  .editor .tools { right: 0; bottom: calc(50dvh + 6px); }
  .editor .panel { inset: auto 0 0; width: 100%; height: 50dvh; border-left: 0; border-top: 2px solid var(--line); }
  .editor button, .editor select, .editor input[type='text'] { min-height: 44px; }
  .editor .swatch { width: 44px; }
  .editor input[type='color'] { height: 44px; }
  .editor .panel > header { padding: 3px 8px; }
  .editor .row input[type='range'], .editor .row input[type='number'], .editor .row .back { height: 36px; min-height: 36px; }
  .editor .row input[type='number'], .editor input[type='text'] { font-size: 16px; }
}
`;
