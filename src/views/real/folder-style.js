/** The look of the folder of tattoos (folder.js): a vinyl ring binder that has been in a schoolbag. --cell: px of one pocket; the rest follows from it. */
export const FOLDER_STYLE = `
.real .tattoos-open svg { fill: none; }
.real .tattoos-open b { display: inline-block; min-width: 18px; margin-left: 7px; padding: 0 4px; box-sizing: border-box; border-radius: 9px; font-size: 11px; line-height: 18px; text-align: center; color: #241608; background: #ffcf5a; }
.folder { position: absolute; inset: 0; z-index: 3; display: grid; place-content: center; justify-items: center; overflow: hidden; background: radial-gradient(ellipse at 50% 42%, rgb(12 8 7 / 0.62), rgb(6 4 4 / 0.9)); color: #2b2533; font: 600 13px/1.25 ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif; touch-action: none; }
.real .low[inert], .real .menu[inert] { visibility: hidden; }
.folder:not([data-fast]) { animation: folder-in 0.18s both; }
.folder:not([data-fast]) .album { animation: album-in 0.34s cubic-bezier(0.2, 0.9, 0.3, 1.1) both; }
@keyframes folder-in { from { opacity: 0; } }
@keyframes album-in { from { transform: translateY(40px) rotate(-1.5deg) scale(0.94); } }
.album { position: relative; box-sizing: border-box; padding: calc(var(--cell) * 0.08) calc(var(--cell) * 0.09) calc(var(--cell) * 0.08) var(--spine); border-radius: calc(var(--cell) * 0.05) calc(var(--cell) * 0.1) calc(var(--cell) * 0.1) calc(var(--cell) * 0.05); background-size: 100% 100%; box-shadow: 0 24px 60px rgb(0 0 0 / 0.65), 0 3px 8px rgb(0 0 0 / 0.5), inset 0 1px 1px rgb(255 255 255 / 0.25); }
.stack { position: relative; width: var(--wide); height: var(--tall); perspective: calc(var(--wide) * 3.2); }
/* The pages that lie under this one. */
.stack::before { content: ''; position: absolute; inset: 3px -4px -4px 0; border-radius: 3px 9px 9px 3px; background: repeating-linear-gradient(90deg, #cfc4ae 0 1px, #efe6d2 1px 3px); box-shadow: 0 2px 5px rgb(0 0 0 / 0.5); }
.sheet { position: absolute; inset: 0; transform-origin: calc(var(--spine) * -0.42) 50%; transform-style: preserve-3d; transition: transform 0.55s cubic-bezier(0.35, 0.1, 0.25, 1), visibility 0s 0.55s, opacity 0.2s 0.35s; transform: rotateY(var(--turn, 0deg)); }
.sheet[data-at='turned'] { --turn: -168deg; visibility: hidden; opacity: 0; }
.sheet[data-at='under'] { transition: none; }
.sheet[data-at='open'] { transition: transform 0.55s cubic-bezier(0.35, 0.1, 0.25, 1), visibility 0s, opacity 0.1s; }
.folder[data-fast] .sheet, .folder[data-held] .sheet { transition: none; }
.front, .behind { position: absolute; inset: 0; border-radius: 3px 9px 9px 3px; backface-visibility: hidden; -webkit-backface-visibility: hidden; overflow: hidden; background-size: 100% 100%; box-shadow: 0 1px 3px rgb(0 0 0 / 0.35); }
.behind { transform: rotateY(180deg); background: linear-gradient(90deg, #e7dcc6, #f3ead7); }
.front h2 { position: absolute; left: calc(var(--cell) * 0.13); top: 0; margin: 0; height: var(--head); display: flex; align-items: center; font-size: calc(var(--cell) * 0.145); font-weight: 900; letter-spacing: 0.01em; color: var(--tab); }
.front .have { position: absolute; right: calc(var(--cell) * 0.13); top: 0; margin: 0; height: var(--head); display: flex; align-items: center; font-size: max(11px, calc(var(--cell) * 0.07)); color: #6d6370; }
.pockets { position: absolute; left: var(--gap); top: var(--head); margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(var(--across), var(--cell)); gap: var(--gap); }
.pocket { position: relative; width: var(--cell); height: calc(var(--cell) * 1.2); border-radius: 4px; }
.pocket canvas { position: absolute; left: 9%; top: 6%; width: 82%; height: auto; }
.pocket[data-have='0'] canvas { opacity: 0.24; }
.card { position: absolute; inset: 3.5% 3.5% 3%; border-radius: 5px; background: linear-gradient(168deg, #fffefa, #f6f1e6); box-shadow: 0 1px 2px rgb(40 20 10 / 0.5), 0 3px 7px rgb(40 20 10 / 0.28); }
.card::after { content: ''; position: absolute; inset: 3px; border: 1px dashed rgb(90 110 150 / 0.3); border-radius: 4px; }
/* Doubles lie behind the first. */
.pocket[data-more] .card { box-shadow: 0 1px 2px rgb(40 20 10 / 0.5), 2.500px -2.500px 0 -0.500px #f4eee1, 2.500px -2.500px 0 0.500px rgb(80 60 60 / 0.4), 0 3px 7px rgb(40 20 10 / 0.28); }
.pocket p { position: absolute; left: 5%; right: 5%; top: 76.500%; height: 19%; margin: 0; display: grid; place-content: center; text-align: center; font-size: max(10.500px, calc(var(--cell) * 0.071)); line-height: 1.12; font-weight: 800; text-wrap: balance; }
.pocket small { display: block; margin-top: 1px; font-size: max(9.500px, calc(var(--cell) * 0.054)); font-weight: 600; color: #7a5cc0; }
.pocket[data-have='0'] p { color: #8d8478; font-weight: 600; }
.pocket .many { position: absolute; right: 5%; top: 4%; padding: 0 0.45em; border-radius: 1em; font-size: max(12px, calc(var(--cell) * 0.085)); line-height: 1.55; font-weight: 900; color: #fff; background: var(--tab); box-shadow: 0 1px 2px rgb(0 0 0 / 0.35); }
.pocket .fresh { position: absolute; left: 1%; top: 5%; padding: 0.1em 0.6em; border-radius: 3px; rotate: -9deg; font-size: max(11px, calc(var(--cell) * 0.075)); font-weight: 900; color: #3a2300; background: #ffd23f; box-shadow: 0 1px 3px rgb(0 0 0 / 0.4); }
/* The plastic: welded all round, open at the top, a gleam that goes along with the pointer. */
.film { position: absolute; inset: 0; border-radius: 4px; pointer-events: none; background: linear-gradient(112deg, transparent calc(18% + var(--gleam, 0) * 34%), rgb(255 255 255 / 0.34) calc(24% + var(--gleam, 0) * 34%), rgb(255 255 255 / 0.08) calc(33% + var(--gleam, 0) * 34%), transparent calc(34% + var(--gleam, 0) * 34%), transparent calc(39% + var(--gleam, 0) * 34%), rgb(255 255 255 / 0.2) calc(41% + var(--gleam, 0) * 34%), transparent calc(45% + var(--gleam, 0) * 34%)), linear-gradient(180deg, rgb(255 255 255 / 0.2), transparent 9%, transparent 92%, rgb(120 130 160 / 0.16)); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.55), inset 0 0 0 2.500px rgb(130 140 165 / 0.2), 0 0 0 1px rgb(120 110 110 / 0.24); }
.film::before { content: ''; position: absolute; left: 36%; top: -1px; width: 28%; height: 5.500%; border-radius: 0 0 50% 50%; background: rgb(120 110 100 / 0.14); box-shadow: inset 0 -1px 0 rgb(255 255 255 / 0.7); }
/* What can be taken: all of the pocket. */
.folder .take { position: absolute; inset: 0; padding: 0; border: 0; border-radius: 4px; background: none; }
.pocket[data-have]:not([data-have='0']) canvas, .pocket .card { transition: translate 0.16s, rotate 0.16s; }
@media (hover: hover) { .pocket:has(.take:hover) canvas, .pocket:has(.take:hover) .card { translate: 0 -5%; rotate: -1.500deg; } }
.ring { position: absolute; left: calc(var(--spine) * 0.3); width: calc(var(--spine) * 0.98); height: calc(var(--spine) * 0.34); translate: 0 -50%; border-radius: calc(var(--spine) * 0.2); background: linear-gradient(180deg, #6d7078, #f7f8fa 24%, #c2c6ce 46%, #5d616b 78%, #90949e); box-shadow: 0 3px 4px rgb(0 0 0 / 0.5); pointer-events: none; }
.tabs { position: absolute; left: 100%; top: calc(var(--cell) * 0.22); display: grid; gap: 5px; margin: 0; padding: 0; }
.folder button { font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.folder button:focus-visible { outline: 3px solid #ffcf5a; outline-offset: 2px; }
.tabs button { width: 36px; height: 62px; padding: 0; border: 0; border-radius: 0 9px 9px 0; color: #fff; font-size: 17px; font-weight: 900; background: var(--tab); box-shadow: inset 5px 0 6px -4px rgb(0 0 0 / 0.5), 1px 2px 4px rgb(0 0 0 / 0.45); text-shadow: 0 1px 1px rgb(0 0 0 / 0.35); }
.tabs button[aria-pressed='true'] { width: 44px; margin-left: -4px; }
.bar { display: flex; align-items: center; gap: 10px; margin-top: 12px; max-width: calc(100vw - 16px); color: #f6ead9; }
.bar p { margin: 0; min-width: 0; text-align: center; text-wrap: balance; text-shadow: 0 1px 3px #000; }
.bar button { flex: none; min-width: 48px; height: 44px; padding: 0 14px; border-radius: 22px; color: #f6ead9; background: rgb(44 32 28 / 0.92); border: 1px solid rgb(255 236 214 / 0.25); font-size: 18px; }
.bar button:hover { background: rgb(80 60 48 / 0.95); }
.bar button:disabled { opacity: 0.35; cursor: default; }
@media (max-width: 700px) {
  .tabs { left: auto; right: 6px; top: auto; bottom: calc(100% - 3px); grid-auto-flow: column; }
  .tabs button { width: 58px; height: 34px; border-radius: 9px 9px 0 0; box-shadow: inset 0 -5px 6px -4px rgb(0 0 0 / 0.5); }
  .tabs button[aria-pressed='true'] { width: 58px; height: 40px; margin: -6px 0 0; }
}
`;
