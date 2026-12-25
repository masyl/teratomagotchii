/** What stands round the picture of the view `real`: as little as there can be, at its edge, over the dark of the desk. */
export const STYLE = `
.real { position: absolute; inset: 0; overflow: hidden; background: #0b0908; color: var(--ink); font: 13px/1.45 ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif; user-select: none; -webkit-user-select: none; }
.real .picture { position: absolute; inset: 0; touch-action: none; cursor: grab; outline: none; }
.real .picture:active { cursor: grabbing; }
.real .picture canvas { position: absolute; inset: 0; display: block; animation: real-in 0.5s both; transition: filter 0.25s; }
.real .picture canvas.ghost { animation: none; }
.real .picture[data-waits] { background: radial-gradient(ellipse at 42% 38%, #6a4a31 0, #432e20 38%, #21170f 78%, #17100b 100%); }
.real .picture[data-waits] canvas { filter: brightness(0.5) saturate(0.8); }
.real .picture[data-waits] ~ .words { text-shadow: 0 0 6px #000, 0 0 2px #000; }
.real[data-fast] .picture canvas { animation: none; transition: none; }
@keyframes real-in { from { opacity: 0; } }
.real .menu { position: absolute; top: max(10px, env(safe-area-inset-top)); left: max(10px, env(safe-area-inset-left)); opacity: 0.72; transition: opacity 0.2s; }
.real .menu:hover, .real .menu:focus-within { opacity: 1; }
.real .fine { position: absolute; top: max(10px, env(safe-area-inset-top)); right: max(10px, env(safe-area-inset-right)); }
.real .low { position: absolute; left: 0; right: 0; bottom: 0; display: grid; justify-items: center; gap: 7px; padding: 26px 12px max(12px, env(safe-area-inset-bottom)); pointer-events: none; }
.real .set { display: flex; gap: 10px; }
.real .firsts { display: flex; }
.real .set button { font: inherit; color: color-mix(in srgb, var(--soft), var(--ink) 40%); background: rgb(14 11 10 / 0.66); border: 1px solid rgb(255 236 214 / 0.16); min-height: 38px; padding: 0 14px; cursor: pointer; pointer-events: auto; -webkit-tap-highlight-color: transparent; transition: color 0.15s, background 0.15s; }
.real .firsts button + button { border-left: 0; }
.real .firsts button:first-child { border-radius: 19px 0 0 19px; }
.real .firsts button:last-child { border-radius: 0 19px 19px 0; }
.real .set > button { border-radius: 19px; }
.real .set button:hover { color: var(--ink); background: rgb(38 30 26 / 0.7); }
.real .set button:disabled { opacity: 0.5; cursor: default; }
.real .set button[aria-pressed='true'] { color: var(--ink); background: rgb(92 70 52 / 0.62); }
.real button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.real .set svg { display: inline-block; width: 15px; height: 15px; margin-right: 7px; vertical-align: -2.5px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.real .note { margin: 0; max-width: 46ch; text-align: center; font-size: 12px; color: var(--soft); opacity: 0.8; text-shadow: 0 0 5px #000, 0 0 2px #000; text-wrap: balance; }
.real .words { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 14px; padding: 24px; text-align: center; font-size: 15px; pointer-events: none; }
.real .words p { margin: 0; max-width: 40ch; }
.real .words .why { font-size: 12px; opacity: 0.75; overflow-wrap: anywhere; pointer-events: auto; user-select: text; -webkit-user-select: text; }
.real .words p:empty { display: none; }
.real .words .far { width: 168px; height: 5px; border-radius: 3px; overflow: hidden; background: rgb(255 236 214 / 0.16); }
.real .words .far::before { content: ''; display: block; height: 100%; width: 100%; border-radius: 3px; background: linear-gradient(90deg, #c98a63 30%, #f3cda6 50%, #c98a63 70%) 0 0 / 200% 100%; transform-origin: left; transform: scaleX(calc(0.04 + 0.96 * var(--far, 0))); transition: transform 0.3s ease-out; animation: real-far 1.6s linear infinite; }
@keyframes real-far { from { background-position: 100% 0; } to { background-position: -100% 0; } }
.real .picture:not([data-waits]) ~ .words .far { display: none; }
.real[data-fast] .words .far::before { animation: none; transition: none; }
.real .words button { font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); border-radius: 19px; min-height: 40px; padding: 0 18px; cursor: pointer; pointer-events: auto; }
.real [hidden] { display: none !important; }
.real .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); margin: 0; }
@media (max-width: 480px) { .real .set { gap: 7px; } .real .set button { padding: 0 11px; min-height: 42px; } .real .firsts button:first-child { border-radius: 21px 0 0 21px; } .real .firsts button:last-child { border-radius: 0 21px 21px 0; } .real .set > button { border-radius: 21px; } }
@media (max-width: 340px) { .real .set { flex-direction: column; align-items: center; } }
@media (max-height: 420px) { .real .note { display: none; } }
`;
