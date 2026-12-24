/** How the device looks. Every length on it is in units of one dot of its screen (`--u`), every colour a name of shell.js that went through the vision. */
const u = (n) => `calc(var(--u) * ${n})`;
/** Light comes from the upper left, over everything alike. */
const RAISED = `inset ${u(0.25)} ${u(0.3)} ${u(0.2)} rgb(255 255 255 / 0.65), inset ${u(-0.25)} ${u(-0.35)} ${u(0.4)} rgb(70 50 20 / 0.3)`;
const SUNK = `inset ${u(0.35)} ${u(0.6)} ${u(0.8)} rgb(60 42 14 / 0.5), inset ${u(-0.2)} ${u(-0.3)} ${u(0.25)} rgb(255 255 255 / 0.55), ${u(0.15)} ${u(0.25)} 0 rgb(255 255 255 / 0.6), ${u(-0.12)} ${u(-0.15)} 0 rgb(80 60 30 / 0.25)`;

/** The grain of a table top, long and dark, drawn by the browser: black and white over the table's own colour. */
const turbulence = (frequency, seed, matrix) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="580"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="4" seed="${seed}" stitchTiles="stitch"/><feColorMatrix values="${matrix}"/></filter><rect width="900" height="580" filter="url(#f)"/></svg>`)}")`;
const GRAIN = `${turbulence('0.0025 0.05', 11, '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.15 0 0 0 -0.42')}, ${turbulence('0.006 0.55', 4, '0 0 0 0 1  0 0 0 0 0.85  0 0 0 0 0.7  0.35 0 0 0 -0.13')}`;

export const STYLE = `
.lcd-view { position: absolute; inset: 0; overflow: hidden; display: grid; box-sizing: border-box; color: var(--word); font: 16px/1.4 ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif;
  background: radial-gradient(ellipse 72% 80% at 38% 34%, rgb(255 208 140 / 0.24), rgb(0 0 0 / 0) 62%, rgb(0 0 0 / 0.5)), linear-gradient(0deg, transparent calc(50% - 2px), rgb(0 0 0 / 0.55) calc(50% - 1px) 50%, rgb(255 255 255 / 0.07) calc(50% + 1px), transparent calc(50% + 2px)) 0 90px / 100% 290px, ${GRAIN}, var(--table); user-select: none; -webkit-user-select: none; }
.lcd-view[data-columns='3'] { grid-template: minmax(0, 1fr) / minmax(200px, 0.75fr) auto minmax(270px, 1.7fr); }
.lcd-view[data-columns='2'] { grid-template: auto minmax(0, 1fr) / auto minmax(0, 1fr); }
.lcd-view[data-columns='1'] { grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr); }
.stand { display: grid; place-items: center; min-height: 0; grid-column: 2; }
[data-columns='3'] .note { grid-area: 1 / 1; }
[data-columns='3'] .said { grid-area: 1 / 3; }
[data-columns='2'] .stand { grid-area: 1 / 1 / 3 / 2; }
[data-columns='1'] .stand { grid-area: 3 / 1; place-items: end center; }
.unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); margin: 0; }

/* ─── The body ─── */
.device { position: relative; flex: none; touch-action: none; }
.device .part { position: absolute; box-sizing: border-box; }
.body { position: absolute; inset: 0; border-radius: ${u(13)} ${u(13)} ${u(16)} ${u(16)};
  background: var(--grain), radial-gradient(ellipse 60% 45% at 22% 6%, rgb(255 255 255 / 0.55), rgb(255 255 255 / 0)), radial-gradient(ellipse 40% 36% at 100% 100%, color-mix(in srgb, var(--stain) 38%, transparent), transparent), linear-gradient(166deg, var(--high), var(--cream) 34%, var(--cream) 66%, var(--low));
  box-shadow: inset ${u(0.5)} ${u(0.7)} ${u(0.5)} rgb(255 255 255 / 0.85), inset ${u(1.4)} ${u(2)} ${u(2.4)} rgb(255 255 255 / 0.4), inset ${u(-0.7)} ${u(-1)} ${u(0.8)} rgb(80 58 22 / 0.4), inset ${u(-2)} ${u(-2.6)} ${u(3)} rgb(90 66 28 / 0.26),
    0 ${u(0.6)} 0 var(--low), 0 ${u(1.5)} 0 var(--deep), 0 ${u(2.6)} 0 var(--dark), 0 ${u(3)} ${u(1)} rgb(0 0 0 / 0.6), ${u(3)} ${u(7)} ${u(9)} rgb(0 0 0 / 0.5); }
/* The two halves meet: a dark thread with a lit edge under it. */
.seam { position: absolute; inset: ${u(2.6)}; border-radius: ${u(10.6)} ${u(10.6)} ${u(13.4)} ${u(13.4)}; box-shadow: inset 0 0 0 max(1px, ${u(0.22)}) rgb(90 68 34 / 0.5), inset ${u(0.25)} ${u(0.3)} 0 ${u(0.22)} rgb(255 255 255 / 0.55), ${u(0.2)} ${u(0.3)} 0 rgb(255 255 255 / 0.5); }
.wear { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: rgb(110 82 40 / 0.45); stroke-width: 0.35; stroke-linecap: round; }
.wear .light { stroke: rgb(255 255 255 / 0.7); }

/* ─── What stands out at the edges ─── */
.loop svg { width: 100%; height: 100%; overflow: visible; }
.loop svg { filter: drop-shadow(${u(0.5)} ${u(1)} ${u(0.7)} rgb(0 0 0 / 0.5)); }
.loop .ring { fill: var(--cream); stroke: var(--deep); stroke-width: 1.4; }
.loop .cord { fill: none; stroke: var(--cord); stroke-width: 4; stroke-linecap: round; }
.loop .cord-light { fill: none; stroke: rgb(255 255 255 / 0.4); stroke-width: 3; stroke-dasharray: 1.2 2.6; }
.loop .cord-shade { fill: none; stroke: rgb(0 0 0 / 0.35); stroke-width: 0; }

/* ─── The glass ─── */
.glass { border-radius: ${u(4.5)}; padding: ${u(3)}; background: linear-gradient(160deg, var(--bezel-high), var(--bezel) 22%, var(--bezel) 74%, var(--bezel-low));
  box-shadow: 0 0 0 ${u(0.5)} rgb(60 44 18 / 0.55), ${u(0.35)} ${u(0.75)} 0 ${u(0.5)} rgb(255 255 255 / 0.65), ${u(-0.3)} ${u(-0.5)} 0 ${u(0.6)} rgb(90 68 34 / 0.35), inset ${u(0.4)} ${u(0.9)} ${u(1.2)} rgb(0 0 0 / 0.75), inset ${u(-0.3)} ${u(-0.4)} ${u(0.3)} rgb(255 255 255 / 0.2); }
.lcd { position: relative; height: 100%; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; align-items: center; padding: ${u(1)} 0; border-radius: ${u(1.2)}; color: var(--ink);
  background: radial-gradient(ellipse 90% 90% at 40% 30%, var(--lcd-high), var(--lcd) 55%, var(--lcd-low)); box-shadow: inset ${u(0.9)} ${u(1.4)} ${u(1.6)} rgb(20 28 10 / 0.6), inset ${u(-0.3)} ${u(-0.4)} ${u(0.8)} rgb(20 28 10 / 0.3); }
.dots { display: block; width: ${u(96)}; height: ${u(64)}; filter: drop-shadow(${u(0.22)} ${u(0.5)} ${u(0.16)} rgb(30 40 14 / 0.42)); }
.segments { display: flex; justify-content: space-between; width: ${u(94)}; height: ${u(6.6)}; }
.segment { position: relative; height: 100%; aspect-ratio: 1; opacity: 0.09; }
.segment svg { display: block; width: 100%; height: 100%; }
.segment.lit { opacity: 0.9; filter: drop-shadow(${u(0.2)} ${u(0.45)} ${u(0.14)} rgb(30 40 14 / 0.45)); }
/* The bar under the one that Do stands for. */
.segments:first-child .segment::after { content: ''; position: absolute; left: 0; right: 0; bottom: ${u(-1.3)}; height: ${u(0.8)}; background: currentColor; opacity: 0.5; }
.segments:first-child .segment.lit::after { opacity: 0.06; }
.segments:first-child .segment.chosen { opacity: 0.9; }
.segments:first-child .segment.chosen::after { opacity: 1; }
.shine { position: absolute; inset: ${u(0.6)}; border-radius: ${u(4)}; pointer-events: none;
  background: linear-gradient(114deg, rgb(255 255 255 / 0.2) 0, rgb(255 255 255 / 0.1) 21%, rgb(255 255 255 / 0) 21.4%, rgb(255 255 255 / 0) 27%, rgb(255 255 255 / 0.08) 27.4%, rgb(255 255 255 / 0.05) 34%, rgb(255 255 255 / 0) 34.4%), radial-gradient(ellipse 30% 14% at 82% 88%, rgb(255 255 255 / 0.09), rgb(255 255 255 / 0));
  box-shadow: inset 0 ${u(0.25)} 0 rgb(255 255 255 / 0.28); }

/* ─── Rubber buttons, each in its well ─── */
.device button { position: absolute; inset: 0; margin: 0; padding: 0; border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
.well { border-radius: 50%; background: linear-gradient(160deg, var(--deep), var(--low)); box-shadow: ${SUNK}; }
.cap { position: absolute; inset: ${u(1)}; display: grid; place-items: center; border-radius: 50%; transition: translate 45ms, box-shadow 45ms; color: rgb(255 255 255 / 0.8); }
.cap::before { content: ''; position: absolute; inset: 0; border-radius: 50%; background: var(--grain); opacity: 0.7; }
.cap svg { position: relative; width: 38%; filter: drop-shadow(0 ${u(-0.2)} 0 rgb(0 0 0 / 0.45)); }
.cap.grey { background: radial-gradient(circle at 34% 24%, var(--rubber-high), var(--rubber) 46%, var(--rubber-low) 100%); box-shadow: inset ${u(0.2)} ${u(0.35)} ${u(0.35)} rgb(255 255 255 / 0.4), inset 0 ${u(-0.5)} ${u(0.8)} rgb(0 0 0 / 0.35), 0 ${u(0.9)} 0 var(--rubber-low), ${u(0.4)} ${u(1.5)} ${u(1)} rgb(40 28 10 / 0.6); translate: 0 ${u(-0.6)}; }
.cap.red { background: radial-gradient(circle at 34% 22%, var(--red-high), var(--red) 44%, var(--red-low) 108%); box-shadow: inset ${u(0.25)} ${u(0.45)} ${u(0.4)} rgb(255 255 255 / 0.45), inset 0 ${u(-0.6)} ${u(1)} rgb(60 10 0 / 0.4), 0 ${u(1.1)} 0 var(--red-low), ${u(0.5)} ${u(1.9)} ${u(1.1)} rgb(40 28 10 / 0.6); translate: 0 ${u(-0.8)}; }
.well button:active .cap, .well.down .cap { translate: 0 ${u(0.3)}; box-shadow: inset ${u(0.2)} ${u(0.7)} ${u(0.9)} rgb(0 0 0 / 0.45), 0 ${u(0.15)} 0 rgb(0 0 0 / 0.5); }
.label { position: absolute; left: 50%; top: calc(100% + ${u(0.7)}); translate: -50% 0; font-size: max(9px, ${u(2.7)}); line-height: 1; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--dark); text-shadow: 0 1px 0 rgb(255 255 255 / 0.65); white-space: nowrap; pointer-events: none; }
.select .label, .back .label { top: calc(100% + ${u(2.7)}); }
.device[data-layout='tall'] .select .label, .device[data-layout='tall'] .back .label { top: calc(100% + ${u(3.7)}); }
.device button:focus-visible, .wheel:focus-visible { outline: 3px solid var(--red); outline-offset: 2px; border-radius: ${u(4)}; }

/* ─── The dial: a wheel that lies in the edge ─── */
.dial { border-radius: ${u(3)}; background: linear-gradient(90deg, var(--deep), var(--dark)); box-shadow: ${SUNK}; }
.dial::before, .dial::after { content: ''; position: absolute; left: calc(50% - ${u(1.5)}); width: ${u(3)}; height: ${u(1.7)}; background: rgb(90 68 34 / 0.62); }
.dial::before { top: ${u(-3)}; clip-path: polygon(50% 0, 100% 100%, 0 100%); } .dial::after { bottom: ${u(-3.2)}; clip-path: polygon(0 0, 100% 0, 50% 100%); }
.dial button { height: 34%; }
.dial [data-ui='lcd-previous'] { inset: 0 0 auto; }
.dial [data-ui='lcd-look'] { inset: 33% 0 auto; }
.dial [data-ui='lcd-next'] { inset: auto 0 0; }
.wheel { position: absolute; inset: ${u(1.2)} ${u(1)}; border-radius: ${u(2.4)}; overflow: hidden; background: var(--rubber); box-shadow: 0 0 0 ${u(0.35)} rgb(0 0 0 / 0.5), ${u(0.6)} ${u(0.8)} ${u(1)} rgb(0 0 0 / 0.45); cursor: ns-resize; }
.ridges { position: absolute; inset: 0; --turned: inherit;
  background: repeating-linear-gradient(180deg, rgb(255 255 255 / 0.42) 0 ${u(0.4)}, rgb(255 255 255 / 0.05) ${u(0.5)} ${u(1.4)}, rgb(0 0 0 / 0.62) ${u(1.5)} ${u(2.2)}, rgb(0 0 0 / 0.15) ${u(2.3)} ${u(2.5)});
  background-size: 100% ${u(2.5)}; background-position: 0 calc(var(--turned, 0) * ${u(1.25)}); transition: background-position 90ms; }
.wheel::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; background: linear-gradient(180deg, rgb(0 0 0 / 0.88), rgb(0 0 0 / 0.3) 20%, rgb(255 255 255 / 0.26) 42%, rgb(255 255 255 / 0.12) 54%, rgb(0 0 0 / 0.35) 80%, rgb(0 0 0 / 0.92)); }
.wheel::after { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; background: linear-gradient(90deg, rgb(0 0 0 / 0.5), rgb(0 0 0 / 0) 14%, rgb(0 0 0 / 0) 84%, rgb(0 0 0 / 0.55)); }
.dial.down .wheel, .dial:has([data-ui='lcd-look']:active) .wheel { box-shadow: 0 0 0 ${u(0.35)} rgb(0 0 0 / 0.6); scale: 0.96 0.985; }
.options { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

/* ─── The rest of the face ─── */
.grille i { position: absolute; inset: 0; background: radial-gradient(circle at 50% 50%, var(--bezel-low) 0 ${u(0.72)}, rgb(90 66 28 / 0.55) ${u(0.78)} ${u(0.95)}, transparent ${u(1.05)}), radial-gradient(circle at 56% 62%, rgb(255 255 255 / 0.85) 0 ${u(0.95)}, transparent ${u(1.1)}); background-size: ${u(3)} ${u(3)}; }
.device[data-layout='wide'] .grille i { clip-path: circle(50%); }
.device[data-layout='tall'] .grille i { clip-path: inset(0 round ${u(6)}); }
.tape { rotate: -2.5deg; filter: drop-shadow(${u(0.2)} ${u(0.5)} ${u(0.3)} rgb(50 34 8 / 0.45)); }
.tape::before { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, rgb(255 255 255 / 0.5) 0 1px, rgb(120 110 90 / 0.14) 1px 3px), repeating-linear-gradient(0deg, rgb(255 255 255 / 0.45) 0 1px, rgb(120 110 90 / 0.16) 1px 3px), linear-gradient(175deg, var(--tape), var(--tape) 60%, var(--tape-low));
  clip-path: polygon(0 0, 1.5% 8%, 0 17%, 2% 26%, 0.4% 36%, 1.8% 47%, 0 58%, 1.6% 68%, 0.3% 79%, 2% 90%, 0.5% 100%, 99% 100%, 100% 91%, 98.4% 81%, 99.7% 70%, 98% 60%, 100% 49%, 98.3% 38%, 99.6% 28%, 98% 18%, 100% 8%, 99% 0); }
.tape svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--pen); stroke-width: 3.6; stroke-linecap: round; stroke-linejoin: round; }
.screw-a, .screw-b { border-radius: 50%; background: linear-gradient(150deg, var(--dark), var(--low)); box-shadow: ${SUNK}; }
.screw-a i, .screw-b i { position: absolute; inset: ${u(0.8)}; border-radius: 50%; background: conic-gradient(from 40deg, var(--metal-high), var(--metal) 18%, var(--metal-low) 32%, var(--metal) 50%, var(--metal-high) 62%, var(--metal) 78%, var(--metal-low) 90%, var(--metal-high)); box-shadow: inset 0 0 0 ${u(0.2)} rgb(0 0 0 / 0.3), 0 ${u(0.25)} ${u(0.3)} rgb(0 0 0 / 0.5); }
.screw-a i::before, .screw-b i::before { content: ''; position: absolute; left: 8%; right: 8%; top: calc(50% - ${u(0.5)}); height: ${u(1)}; background: linear-gradient(var(--bezel-low), var(--metal-low)); box-shadow: 0 ${u(0.2)} 0 rgb(255 255 255 / 0.6); }
.screw-a i { rotate: 32deg; } .screw-b i { rotate: -71deg; }

/* The pinhole is the opener of the page's menu, made small. */
.pinhole { display: grid; place-items: center; }
.pinhole::before { content: ''; width: ${u(2.6)}; height: ${u(2.6)}; border-radius: 50%; background: radial-gradient(circle at 50% 62%, #000 0 42%, var(--dark) 78%); box-shadow: ${u(0.15)} ${u(0.35)} 0 rgb(255 255 255 / 0.8), 0 0 0 ${u(0.9)} rgb(110 84 44 / 0.18), inset 0 ${u(0.3)} ${u(0.3)} #000; }
.pinhole [data-ui='page-menu'] { position: absolute; inset: 0; display: block; }
.pinhole [data-ui='page-menu'] button[data-ui='page-menu-open'] { position: absolute; inset: 0; min-height: 0; padding: 0; border: 0; border-radius: 50%; background: none; color: transparent; font-size: 0; }
.pinhole [data-ui='page-menu-list'] button { position: static; inset: auto; padding: 6px 10px; border: 1px solid var(--line); background: var(--panel); }
.pinhole [data-ui='page-menu-list'] button[aria-pressed='true'] { background: var(--pressed); border-color: var(--accent); }
.pinhole .label { top: calc(50% + ${u(2.9)}); }

/* ─── Places that are closed for now: a cover that lies flush, with its picture pressed into it ─── */
.cover { border-radius: ${u(2.6)}; background: var(--grain), linear-gradient(160deg, var(--cream), var(--low)); box-shadow: inset 0 0 0 max(1px, ${u(0.25)}) rgb(90 68 34 / 0.55), inset ${u(0.35)} ${u(0.45)} 0 ${u(0.25)} rgb(255 255 255 / 0.6), ${u(0.15)} ${u(0.3)} 0 rgb(255 255 255 / 0.65); display: grid; place-items: center; }
.cover > i:not([class]) { display: block; width: ${u(6)}; height: ${u(6)}; color: rgb(110 84 44 / 0.4); filter: drop-shadow(${u(0.15)} ${u(0.3)} 0 rgb(255 255 255 / 0.8)); }
.cover > i svg { display: block; width: 100%; height: 100%; }
.pad-left, .pad-right, .lamp, .latch { background: var(--grain), linear-gradient(160deg, var(--cream), var(--low) 80%); box-shadow: ${RAISED}, 0 ${u(1)} 0 var(--deep), 0 ${u(1.8)} 0 var(--dark), ${u(1)} ${u(3)} ${u(3)} rgb(0 0 0 / 0.4); }
.pad-left > i:not([class]), .pad-right > i:not([class]) { display: none; }
.lamp > i:not([class]), .latch > i:not([class]) { display: none; }
.bar-marks { display: flex; align-items: end; gap: ${u(0.7)}; height: 46%; }
.bar-marks b { width: ${u(1)}; background: rgb(110 84 44 / 0.38); box-shadow: ${u(0.15)} ${u(0.25)} 0 rgb(255 255 255 / 0.8); }
.bar-marks b:nth-child(1) { height: 45%; } .bar-marks b:nth-child(2) { height: 100%; } .bar-marks b:nth-child(3) { height: 70%; } .bar-marks b:nth-child(4) { height: 30%; }
.place { grid-auto-flow: row; padding: ${u(2)} 0; border-radius: ${u(5)}; }
.place b { width: ${u(3.4)}; height: ${u(0.9)}; border-radius: ${u(0.5)}; background: rgb(110 84 44 / 0.36); box-shadow: ${u(0.15)} ${u(0.25)} 0 rgb(255 255 255 / 0.8); }
.crank { border-radius: ${u(9)}; }
.crank .hub { width: ${u(9)}; aspect-ratio: 1; border-radius: 50%; box-shadow: inset 0 0 0 max(1px, ${u(0.25)}) rgb(90 68 34 / 0.45), inset ${u(0.3)} ${u(0.4)} 0 ${u(0.25)} rgb(255 255 255 / 0.6), ${u(0.15)} ${u(0.3)} 0 rgb(255 255 255 / 0.65), 0 0 0 ${u(1.6)} rgb(110 84 44 / 0.1); }

/* ─── What is said ─── */
.said { display: flex; flex-direction: column; gap: 10px; min-height: 0; min-width: 0; overflow: hidden auto; scrollbar-width: none; padding: 22px 22px 22px 26px; }
.said { mask-image: linear-gradient(rgb(0 0 0 / 0), #000 20px); -webkit-mask-image: linear-gradient(rgb(0 0 0 / 0), #000 20px); }
.said > :first-child { margin-top: auto; }
.said > :last-child { margin-bottom: auto; }
.log, .offers { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.offers:empty { display: none; }
.said p { margin: 0; }
.said p + p { margin-top: 4px; }
.bubble { position: relative; max-width: 100%; box-sizing: border-box; padding: 10px 14px; border: 2px solid var(--word); border-radius: 16px; background: linear-gradient(var(--paper), var(--paper) 70%, var(--paper-low)); color: var(--word); box-shadow: 2px 4px 0 rgb(0 0 0 / 0.35); text-align: left; }
.bubble::before { content: ''; position: absolute; left: -11px; bottom: 11px; width: 12px; height: 14px; background: var(--word); clip-path: polygon(100% 0, 0 78%, 100% 100%); }
.bubble::after { content: ''; position: absolute; left: -6px; bottom: 13px; width: 9px; height: 9px; background: var(--paper); clip-path: polygon(100% 0, 0 78%, 100% 100%); }
.bubble b { display: block; font-size: 12px; color: var(--soft); }
.bubble.toma, .bubble.offer { font-weight: 600; }
.bubble.told { border-color: transparent; background: rgb(20 13 18 / 0.72); color: var(--paper); border-radius: 6px; font-style: italic; box-shadow: none; padding: 8px 14px; }
.bubble.told::before { background: rgb(20 13 18 / 0.72); left: -9px; } .bubble.told::after { display: none; }
.bubble.refused { border-color: var(--bad); color: var(--bad); font-weight: 600; } .bubble.refused::before { background: var(--bad); }
.bubble.beat, .bubble.resolved { background: var(--note); font-weight: 700; } .bubble.beat::after, .bubble.resolved::after { background: var(--note); }
.bubble.beat::first-letter { letter-spacing: 0; }
.bubble.ended { background: var(--word); color: var(--paper); } .bubble.ended::after { background: var(--word); }
.bubble.old { opacity: 0.62; }
.bubble.offer { font: inherit; font-weight: 600; border-style: dashed; padding: 11px 14px 11px 34px; cursor: pointer; min-height: 44px; -webkit-tap-highlight-color: transparent; }
.bubble.offer span::before { content: '“'; } .bubble.offer span::after { content: '”'; }
html[lang='fr'] .bubble.offer span::before { content: '«\\00a0'; } html[lang='fr'] .bubble.offer span::after { content: '\\00a0»'; }
.bubble.offer::before { left: 13px; bottom: auto; top: 14px; width: 12px; height: 14px; background: var(--red); clip-path: polygon(0 0, 100% 50%, 0 100%); }
.bubble.offer::after { display: none; }
.bubble.offer:hover { background: var(--note); } .bubble.offer:active { translate: 1px 3px; box-shadow: 1px 1px 0 rgb(0 0 0 / 0.35); }
.bubble.offer:focus-visible { outline: 3px solid var(--red-high); outline-offset: 2px; }
.choice { display: flex; align-items: center; gap: 8px; align-self: flex-start; flex: none; max-width: 100%; box-sizing: border-box; padding: 6px 12px 6px 6px; border-radius: 20px; background: var(--rubber-low); color: var(--paper); font-weight: 600; box-shadow: 0 2px 0 rgb(0 0 0 / 0.4); }
.choice .key { flex: none; padding: 3px 9px; border-radius: 20px; background: var(--red); color: #fff; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.35), 0 2px 0 var(--red-low); }
.choice .count { flex: none; font-size: 12px; opacity: 0.7; }

/* ─── The note ─── */
.note { position: relative; align-self: start; box-sizing: border-box; margin: 64px 0 0 22px; padding: 22px 16px 18px; max-width: 230px; rotate: -1.6deg; font-size: 14px; line-height: 1.35; color: var(--word); background: linear-gradient(172deg, var(--note), var(--note) 72%, var(--note-low)); box-shadow: inset 0 14px 16px -12px rgb(120 90 10 / 0.3), 3px 7px 12px rgb(0 0 0 / 0.5); clip-path: polygon(0 0, 100% 0, 100% 100%, 16px 100%, 0 calc(100% - 13px)); }
.note[hidden] { display: none; }
.note h2 { margin: 0 0 8px; font-size: 16px; line-height: 1.2; }
.note h2 button { all: unset; box-sizing: border-box; display: block; width: 100%; cursor: default; }
.note ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 7px; }
.note li { display: flex; gap: 8px; align-items: flex-start; }
.box { position: relative; flex: none; width: 13px; height: 13px; margin-top: 1px; border: 2px solid var(--pen); border-radius: 2px; }
.box[aria-checked='true']::after { content: ''; position: absolute; left: 2px; top: -7px; width: 7px; height: 15px; border: solid var(--red); border-width: 0 3px 3px 0; rotate: 38deg; }
.note .done { text-decoration: line-through; opacity: 0.65; }
.note .over { margin: 10px 0 0; font-weight: 700; }

[data-columns='2'] .note { grid-area: 1 / 2; margin: 16px 16px 0 22px; padding: 12px 16px; max-width: none; justify-self: start; rotate: 0.6deg; }
[data-columns='2'] .said { grid-area: 2 / 2; }
[data-columns='2'][data-fold] .said { padding: 14px 6px 8px 12px; font-size: 13px; gap: 7px; } [data-columns='2'][data-fold] .log, [data-columns='2'][data-fold] .offers { gap: 7px; }
[data-columns='2'][data-fold] .bubble { padding: 7px 9px; border-radius: 12px; } [data-columns='2'][data-fold] .bubble.offer { padding-left: 26px; } [data-columns='2'][data-fold] .bubble.offer::before { left: 8px; }
[data-columns='2'][data-fold] .choice { flex-wrap: wrap; border-radius: 14px; }
[data-columns='1'] .said { grid-row: 2; padding: 8px 14px 9px; width: 100%; max-width: 560px; justify-self: center; gap: 7px; box-sizing: border-box; font-size: 14px; }
[data-columns='1'] .log { gap: 7px; }
/* One line of them, that a finger moves. */
[data-columns='1'] .offers { gap: 8px; flex: none; flex-direction: row; margin: 0 -14px; padding: 0 14px 4px; overflow: auto hidden; scrollbar-width: none; }
[data-columns='1'] .offers > * { flex: none; max-width: calc(100vw - 28px); }
[data-columns='1'] .said > :last-child { margin-bottom: 0; }
[data-columns='1'] .note { grid-row: 1; justify-self: center; align-self: start; width: min(100% - 20px, 540px); max-width: none; margin: 8px 0 0; padding: 0 12px; rotate: -0.4deg; font-size: 13.5px; }
/* Where room is short the note is folded to its title and its boxes; a press opens it, over what is said. */
[data-fold] .note { z-index: 1; clip-path: none; }
[data-fold] .note h2 { font-size: 14px; margin: 0; }
[data-fold] .note h2 button { display: flex; align-items: center; gap: 8px; min-height: 34px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
[data-fold] .note h2 button::before { content: ''; flex: none; width: 9px; height: 9px; background: var(--red); clip-path: polygon(0 0, 100% 50%, 0 100%); }
[data-fold] .note h2 button:focus-visible { outline: 3px solid var(--red); outline-offset: -2px; }
[data-fold] .note:not([data-open]) ul { display: flex; gap: 8px; pointer-events: none; }
[data-fold] .note:not([data-open]) :is(li > :last-child, .over) { display: none; }
[data-fold] .note[data-open] { margin-bottom: -400px; padding-bottom: 12px; }
[data-fold] .note[data-open] h2 button::before { rotate: 90deg; }
[data-fold] .note ul { gap: 5px; }
[data-fold] .note .over { margin-top: 6px; }
[data-columns='1'] .note:not([data-open]) ul { position: absolute; right: 12px; top: 9px; }
[data-columns='1'] .note h2 button { padding-right: 76px; }
[data-columns='2'][data-fold] .note { margin: 8px 6px 0 6px; padding: 2px 10px 8px; font-size: 12px; }
[data-columns='2'][data-fold] .note h2 { font-size: 13px; }
[data-columns='1'] .bubble { padding: 7px 12px; }
[data-columns='1'] .bubble.offer { padding: 9px 12px 9px 32px; }
/* Under the bubbles, the tail comes down to the grille. */
[data-columns='1'] .bubble::before { left: 58%; bottom: -11px; width: 14px; height: 12px; clip-path: polygon(0 0, 100% 0, 78% 100%); }
[data-columns='1'] .bubble::after { left: calc(58% + 3px); bottom: -5px; width: 8px; height: 7px; clip-path: polygon(0 0, 100% 0, 78% 100%); }
[data-columns='1'] .bubble.told::before { left: 58%; bottom: -9px; }
[data-columns='1'] .bubble.offer::before { left: 12px; bottom: auto; top: 13px; width: 12px; height: 14px; clip-path: polygon(0 0, 100% 50%, 0 100%); }

@media (prefers-reduced-motion: no-preference) {
  .lcd-view:not([data-fast]) .log .bubble { animation: lcd-out 170ms cubic-bezier(0.2, 1.5, 0.5, 1); transform-origin: 0 100%; }
  [data-columns='1'] .log .bubble { transform-origin: 58% 100%; }
  .lcd-view:not([data-fast]) .log .bubble.refused { animation: lcd-out 120ms, lcd-shake 260ms 60ms; }
}
.lcd-view[data-fast] :is(.cap, .ridges) { transition: none; }
@keyframes lcd-out { from { scale: 0.3; opacity: 0; } }
@keyframes lcd-shake { 0%, 100% { translate: 0; } 25% { translate: -5px; } 60% { translate: 5px; } }
`;
