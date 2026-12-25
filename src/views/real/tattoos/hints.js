/** The pictures of the steps (laying.js), so that nobody has to read; and the signs on the buttons. */
const him = '<path class="him" d="M4 58C2 36 16 22 36 22s33 14 32 34c0 9-9 12-32 12S5 67 4 58z"/>';
const star = 'M0-9l2.700 5.600 6.200.8-4.500 4.300 1.100 6.100L0 3.900l-5.500 2.900 1.100-6.100-4.500-4.300 6.200-.8z';
const paper = (more = '') => `<g class="paper"><rect x="-14" y="-14" width="28" height="28" rx="2.500"/>${more}</g>`;

export const HINTS = {
  lay: `<svg viewBox="0 0 72 72">${him}<g class="comes">${paper(`<path class="star faint" d="${star}"/>`)}</g></svg>`,
  wet: `<svg viewBox="0 0 72 72">${him}<g transform="translate(36 46)">${paper(`<path class="star" d="${star}"/>`)}</g><g class="rubs"><path class="drop" d="M-9 12c-2 3-3 4-3 6a3 3 0 0 0 6 0c0-2-1-3-3-6zM7 13c-1.600 2.500-2.400 3.500-2.400 5a2.400 2.400 0 0 0 4.800 0c0-1.500-.8-2.500-2.400-5z"/><rect class="sponge" x="-15" y="-8" width="30" height="18" rx="6"/><g class="holes"><circle cx="-8" cy="-1" r="2"/><circle cx="1" cy="4" r="1.500"/><circle cx="6" cy="-2" r="2.300"/><circle cx="-3" cy="-4" r="1"/><circle cx="11" cy="4" r="1.200"/></g></g></svg>`,
  peel: `<svg viewBox="0 0 72 72">${him}<g transform="translate(34 44)"><path class="star" d="${star}"/><g class="lifts"><path class="sheet" d="M-14-14h28L-14 14z"/><path class="flap" d="M14-14L-14 14l3-22 6-6z"/></g></g><path class="arrow" d="M62 64C62 44 52 28 34 18m1 10l-2-11 11-1"/></svg>`,
  there: `<svg viewBox="0 0 72 72">${him}<g transform="translate(36 45)"><g class="glad"><path class="star" d="${star}"/></g></g></svg>`,
};

const sign = (inner) => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
export const SIGNS = {
  left: sign('<path d="M15 5l-8 7 8 7"/>'), right: sign('<path d="M9 5l8 7-8 7"/>'),
  back: sign('<path d="M5 9a8 8 0 1 1-1 6"/><path d="M4 4v5.500h5.500"/>'), on: sign('<path d="M19 9a8 8 0 1 0 1 6"/><path d="M20 4v5.500h-5.500"/>'),
  peel: sign('<path d="M19 12V5a1.500 1.500 0 0 0-1.500-1.500h-11A1.500 1.500 0 0 0 5 5v14a1.500 1.500 0 0 0 1.500 1.500H11z"/><path d="M19 12h-6.500a1.500 1.500 0 0 0-1.500 1.500v7"/>'),
  again: sign('<path d="M9 6L4 11l5 5"/><path d="M4 11h10a6 6 0 0 1 6 6v1"/>'), stop: sign('<path d="M6 6l12 12M18 6L6 18"/>'),
  more: sign('<rect x="5" y="3.500" width="14" height="17" rx="1.500"/><path d="M12 8v8M8 12h8"/>'), done: sign('<path d="M4.500 12.500l5 5 10-11"/>'),
};

export const LAYING_STYLE = `
.laying { position: absolute; inset: 0; z-index: 3; overflow: hidden; color: #f6ead9; font: 700 17px/1.2 ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif; }
.laying .sheet-over { position: absolute; inset: 0; touch-action: none; cursor: grab; }
.laying[data-step='lay'] .sheet-over, .laying[data-step='wet'] .sheet-over { cursor: crosshair; }
.laying button { font: inherit; display: grid; place-content: center; flex: none; width: 48px; height: 48px; padding: 0; border-radius: 24px; color: #f6ead9; background: rgb(44 32 28 / 0.92); border: 1px solid rgb(255 236 214 / 0.3); cursor: pointer; -webkit-tap-highlight-color: transparent; }
.laying button:hover { background: rgb(80 60 48 / 0.95); }
.laying button.good { color: #14240f; background: #8fdc6c; border-color: #c5f3ae; }
.laying button:focus-visible { outline: 3px solid #ffcf5a; outline-offset: 2px; }
.laying button svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.600; stroke-linecap: round; stroke-linejoin: round; }
.laying .side { position: absolute; top: 44%; width: 54px; height: 54px; border-radius: 27px; opacity: 0.85; }
.laying [data-ui='laying-left'] { left: max(10px, env(safe-area-inset-left)); }
.laying [data-ui='laying-right'] { right: max(10px, env(safe-area-inset-right)); }
.card-bar { position: absolute; left: 50%; bottom: max(14px, env(safe-area-inset-bottom)); translate: -50% 0; display: flex; align-items: center; gap: 8px; box-sizing: border-box; max-width: calc(100vw - 16px); padding: 8px 12px 8px 8px; border-radius: 26px; background: rgb(20 15 13 / 0.86); border: 1px solid rgb(255 236 214 / 0.2); box-shadow: 0 8px 26px rgb(0 0 0 / 0.5); }
.card-bar .said { min-width: 0; padding: 0 6px 0 4px; }
.card-bar p { margin: 0; text-wrap: balance; }
.dots { display: flex; gap: 6px; margin-top: 7px; }
.dots i { width: 9px; height: 9px; border-radius: 5px; background: rgb(255 236 214 / 0.25); }
.dots i[data-on='true'] { background: #ffcf5a; }
.hint { flex: none; width: 74px; height: 74px; border-radius: 20px; background: #3a2c26; overflow: hidden; }
.hint svg { display: block; width: 100%; height: 100%; }
.hint .him { fill: #d9a884; }
.hint .paper rect { fill: #fffaf0; stroke: #3a2c26; stroke-width: 1.500; }
.hint .star { fill: #ff7a59; stroke: #3a2c26; stroke-width: 1.600; stroke-linejoin: round; }
.hint .faint { opacity: 0.35; }
.hint .sponge { fill: #ffc93c; stroke: #3a2c26; stroke-width: 1.500; }
.hint .holes { fill: #c98a12; }
.hint .drop { fill: #7fd3ff; }
.hint .sheet { fill: rgb(255 250 240 / 0.45); }
.hint .flap { fill: #fffaf0; stroke: #3a2c26; stroke-width: 1.500; stroke-linejoin: round; }
.hint .arrow { fill: none; stroke: #ffcf5a; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.hint .comes { transform: translate(36px, 45px); }
.hint .rubs { transform: translate(36px, 40px); }
.laying:not([data-fast]) .comes { animation: hint-comes 2s infinite; }
.laying:not([data-fast]) .rubs { animation: hint-rubs 1.5s infinite ease-in-out; }
.laying:not([data-fast]) .lifts { animation: hint-lifts 1.700s infinite ease-in-out; }
.laying:not([data-fast]) .arrow { stroke-dasharray: 70; animation: hint-arrow 1.700s infinite ease-in-out; }
.laying:not([data-fast]) .glad { animation: hint-glad 0.9s infinite ease-in-out alternate; }
@keyframes hint-comes { 0% { transform: translate(22px, 16px) rotate(-16deg); } 55%, 100% { transform: translate(36px, 45px); } }
@keyframes hint-rubs { 0%, 100% { transform: translate(25px, 36px); } 50% { transform: translate(47px, 47px); } }
@keyframes hint-lifts { 0%, 15% { transform: translate(5px, 5px); } 80%, 100% { transform: translate(-6px, -7px); } }
@keyframes hint-arrow { 0%, 15% { stroke-dashoffset: 70; } 80%, 100% { stroke-dashoffset: 0; } }
@keyframes hint-glad { from { transform: scale(0.9) rotate(-6deg); } to { transform: scale(1.200) rotate(6deg); } }
@media (max-width: 480px) { .laying { font-size: 16px; } .card-bar { width: calc(100vw - 16px); gap: 6px; } .card-bar .said { flex: 1; } }
`;
