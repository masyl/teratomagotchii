/** How the controls of the shell look and move (controls.js). `--at` is where a control stands: 0 or 1 by its class `on`, in between only under a hand. */
import { RAISED, SUNK, u } from './units.js';

const METAL = 'linear-gradient(90deg, var(--metal-low), var(--metal-high) 28%, var(--metal) 58%, var(--metal-low))';
/** Lit paint, seen where a control has moved away from: it is so. */
const PAINT = 'linear-gradient(180deg, var(--amber-low), var(--amber) 45%)';

export const CONTROLS_STYLE = `
.device i { display: block; box-sizing: border-box; }
.device .part { --at: 0; --way: 1; } .device .part.on { --at: 1; --way: -1; }
.device .part > i, .device .part > .cap, .legend { pointer-events: none; }

/* What is printed on the plastic: the picture of the glass and a word. */
.legend { position: absolute; left: 50%; translate: -50% 0; display: flex; align-items: center; gap: ${u(1)}; font-size: max(9px, ${u(2.7)}); line-height: 1; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--dark); text-shadow: 0 1px 0 rgb(255 255 255 / 0.65); white-space: nowrap; }
.legend svg { width: ${u(3.9)}; height: ${u(3.9)}; flex: none; filter: drop-shadow(0 1px 0 rgb(255 255 255 / 0.65)); }

/* ─── The grips: ribbed rubber let into the sides. One that holds stays pressed in, and shows its paint. ─── */
.pad-left, .pad-right { border-radius: ${u(4)}; background: var(--bezel-low); box-shadow: 0 0 0 ${u(0.5)} rgb(70 52 22 / 0.55), ${u(0.3)} ${u(0.6)} 0 ${u(0.5)} rgb(255 255 255 / 0.55), ${u(0.6)} ${u(1.6)} ${u(1.6)} ${u(0.2)} rgb(40 28 10 / 0.45); }
.paint { position: absolute; inset: ${u(0.5)}; border-radius: ${u(3.6)}; background: ${PAINT}; opacity: var(--at); box-shadow: inset 0 0 ${u(0.9)} rgb(60 20 0 / 0.7); transition: opacity 90ms; }
.grip { position: absolute; inset: ${u(0.5)}; border-radius: ${u(3.6)}; display: grid !important; place-items: center; overflow: hidden; color: rgb(255 255 255 / 0.82);
  background: linear-gradient(90deg, rgb(0 0 0 / 0.35), rgb(255 255 255 / 0.16) 30%, rgb(255 255 255 / 0) 62%, rgb(0 0 0 / 0.4)), linear-gradient(180deg, transparent 31%, var(--rubber) 32% 68%, transparent 69%), repeating-linear-gradient(180deg, var(--rubber-high) 0 ${u(0.45)}, var(--rubber) ${u(0.6)} ${u(1.3)}, var(--rubber-low) ${u(1.5)} ${u(2.1)}), var(--rubber);
  box-shadow: inset ${u(0.25)} ${u(0.4)} ${u(0.4)} rgb(255 255 255 / 0.35), inset ${u(-0.25)} ${u(-0.5)} ${u(0.8)} rgb(0 0 0 / 0.45), 0 0 ${u(0.5)} rgb(0 0 0 / 0.7); transition: inset 90ms cubic-bezier(0.3, 1.7, 0.6, 1); }
.grip svg { width: ${u(5.6)}; height: ${u(5.6)}; filter: drop-shadow(0 ${u(-0.2)} 0 rgb(0 0 0 / 0.6)); }
.pad-left.on .grip { left: ${u(2.2)}; } .pad-right.on .grip { right: ${u(2.2)}; }
.pad-left:is(.down, :has(button:active)) .grip { left: ${u(2.8)}; } .pad-right:is(.down, :has(button:active)) .grip { right: ${u(2.8)}; }
/* The rubber is narrow on a small device: a finger has the edge beside it too. */
.device:not([data-layout='wide']) .pad-left button { right: ${u(-5)}; } .device:not([data-layout='wide']) .pad-right button { left: ${u(-5)}; }
/* What is low can be pressed a little over it. */
.device[data-layout='tall'] .talk button, .device:not([data-layout='wide']) .grille button { top: ${u(-2)}; }
.device[data-layout='low'] .pad-left button { right: ${u(-6)}; } .device[data-layout='low'] .pad-right button { left: ${u(-6)}; }

/* ─── The slider of the places: a slot with five notches, each with its picture printed beside it, and a thumb in the one where they are ─── */
.place { touch-action: none; }
.slider { position: absolute; inset: 0; --at: var(--stands, 0); --step: 20%; cursor: pointer; }
.slider:focus-visible { outline: 3px solid var(--red); outline-offset: 2px; border-radius: ${u(3)}; }
.slider .slot { left: ${u(1)}; width: ${u(3.4)}; top: 5%; bottom: 5%; border-radius: ${u(1.7)}; } .slider .slot::before { display: none; }
.notch { position: absolute; left: 0; right: 0; height: 20%; display: grid; align-items: center; justify-items: end; color: var(--dark); }
${[0, 1, 2, 3, 4].map((i) => `.notch:nth-of-type(${i + 1}) { top: ${i * 20}%; }`).join(' ')}
.notch svg { width: ${u(5)}; height: ${u(5)}; margin-right: ${u(0.4)}; opacity: 0.62; filter: drop-shadow(0 1px 0 rgb(255 255 255 / 0.65)); pointer-events: none; }
.notch.here svg { opacity: 1; }
.notch::before { content: ''; position: absolute; left: ${u(0.2)}; width: ${u(5)}; top: calc(50% - ${u(0.2)}); height: ${u(0.4)}; background: rgb(90 68 34 / 0.6); }
/* A story asks to go there. */
.notch.asked { color: var(--amber-low); } .notch.asked svg { opacity: 1; filter: drop-shadow(0 0 ${u(0.9)} var(--amber)) drop-shadow(0 0 ${u(0.3)} var(--amber)); animation: lcd-asked 1s steps(2, jump-none) infinite; }
@keyframes lcd-asked { from { opacity: 1; } to { opacity: 0.35; } }
.lcd-view[data-fast] .notch.asked svg { animation: none; }
.thumb { position: absolute; left: ${u(-0.6)}; width: ${u(6.8)}; top: calc(var(--at) * 20% + 10% - ${u(2.6)}); height: ${u(5.2)}; border-radius: ${u(1.5)}; pointer-events: none;
  background: linear-gradient(180deg, transparent calc(50% - ${u(0.5)}), var(--red-low) calc(50% - ${u(0.45)}), var(--red) 50% calc(50% + ${u(0.4)}), transparent calc(50% + ${u(0.5)})), linear-gradient(180deg, var(--high), var(--cream) 40%, var(--low) 82%, var(--deep));
  box-shadow: ${RAISED}, 0 ${u(0.6)} ${u(0.4)} rgb(0 0 0 / 0.6), ${u(0.7)} ${u(1.2)} ${u(1.2)} rgb(0 0 0 / 0.4); transition: top 120ms cubic-bezier(0.5, 0, 0.6, 1.4); }
.held .thumb { transition: none; } .place.down .thumb { scale: 0.96; }
.place .legend { top: calc(100% + ${u(1)}); }

/* ─── The wheel of the radio: a drum in a slot, ridged at both ends, the stations printed around it; a bulb inside while it is on ─── */
.radio { border-radius: ${u(2.6)}; background: linear-gradient(180deg, #000, var(--bezel-low)); box-shadow: ${SUNK}; touch-action: none; }
.drum { position: absolute; inset: ${u(0.9)} ${u(1)}; border-radius: ${u(1.4)}; overflow: hidden; background: var(--paper-low); box-shadow: 0 0 0 ${u(0.35)} rgb(0 0 0 / 0.55); }
.names { position: absolute; inset: 0 ${u(2.6)}; background: linear-gradient(var(--paper), var(--paper-low)); }
.names b { position: absolute; left: 0; right: 0; top: calc((var(--row, 0) + var(--roll, 0)) * 86%); height: 100%; display: grid; place-items: center; font-size: max(9px, ${u(3.1)}); line-height: 1; font-weight: 800; font-style: normal; letter-spacing: 0.02em; color: var(--word); transition: top 110ms cubic-bezier(0.4, 0, 0.5, 1.4); }
.names b:nth-child(1) { --row: -1; } .names b:nth-child(3) { --row: 1; }
.radio.held .names b { transition: none; }
.radio.on .names { background: radial-gradient(ellipse 80% 90% at 50% 50%, #fff3c4, var(--amber) 95%); } .radio.on { box-shadow: ${SUNK}, 0 0 ${u(2.6)} ${u(0.5)} color-mix(in srgb, var(--amber) 60%, transparent); }
/* It is round, and its ends are cut to be turned by a thumb. */
.drum::before { content: ''; position: absolute; inset: 0; z-index: 1; background: repeating-linear-gradient(180deg, var(--rubber-high) 0 ${u(0.4)}, var(--rubber) ${u(0.5)} ${u(1)}, var(--rubber-low) ${u(1.1)} ${u(1.6)}) 0 calc(var(--roll, 0) * 100%); clip-path: polygon(0 0, ${u(2.4)} 0, ${u(2.4)} 100%, calc(100% - ${u(2.4)}) 100%, calc(100% - ${u(2.4)}) 0, 100% 0, 100% 100%, 0 100%); }
.drum::after { content: ''; position: absolute; inset: 0; z-index: 2; background: linear-gradient(180deg, rgb(0 0 0 / 0.72), rgb(0 0 0 / 0.1) 26%, rgb(255 255 255 / 0.22) 42%, rgb(0 0 0 / 0) 60%, rgb(0 0 0 / 0.14) 76%, rgb(0 0 0 / 0.78)); }
.radio:is(.down, :has(button:active)) .drum { scale: 0.97 0.95; }
.radio .legend { top: calc(100% + ${u(1.1)}); }

/* ─── The switch of the lamp, in a slot of the upper edge ─── */
.lamp { --edge: ${u(7)}; } .device:not([data-layout='wide']) .lamp { --edge: ${u(6.5)}; }
.latch { --edge: ${u(9)}; } .device:not([data-layout='wide']) .latch { --edge: ${u(8)}; }
.slot { position: absolute; border-radius: ${u(1.3)}; background: linear-gradient(180deg, #000, var(--bezel-low) 60%, var(--bezel)); box-shadow: 0 0 0 ${u(0.35)} rgb(90 68 34 / 0.5), ${u(0.2)} ${u(0.55)} 0 ${u(0.3)} rgb(255 255 255 / 0.75); overflow: hidden; }
.slot::before { content: ''; position: absolute; inset: 0 50% 0 0; background: ${PAINT}; opacity: var(--at); transition: opacity 80ms; }
.lamp .slot { left: 4%; right: 4%; top: calc(var(--edge) - ${u(0.9)}); height: ${u(3.5)}; }
.knob { position: absolute; left: calc(5.5% + var(--at) * 44%); width: 45%; top: calc(var(--edge) - ${u(5.4)}); height: ${u(7.4)}; border-radius: ${u(1.8)} ${u(1.8)} ${u(1)} ${u(1)};
  background: repeating-linear-gradient(90deg, transparent 0 ${u(0.9)}, rgb(60 42 14 / 0.6) ${u(1)} ${u(1.4)}, rgb(255 255 255 / 0.8) ${u(1.6)} ${u(1.9)}) 50% 50% / 62% 56% no-repeat, linear-gradient(180deg, var(--high), var(--cream) 40%, var(--low) 82%, var(--deep));
  box-shadow: ${RAISED}, 0 ${u(0.5)} ${u(0.4)} rgb(0 0 0 / 0.6), ${u(0.7)} ${u(1.2)} ${u(1.2)} rgb(0 0 0 / 0.4); transition: left 85ms cubic-bezier(0.5, 0, 0.6, 1.5); }
.lamp:is(.down, :has(button:active)) .knob { top: calc(var(--edge) - ${u(4.9)}); }
.lamp .legend, .latch .legend { top: calc(var(--edge) + ${u(4.4)}); }
.lamp .legend::before { content: '0'; margin-right: ${u(2.2)}; } .lamp .legend::after { content: '1'; margin-left: ${u(2.2)}; }

/* ─── The latch: a lever that comes from the back over the edge ─── */
.latch .slot { left: 50%; translate: -50% 0; width: ${u(17)}; top: calc(var(--edge) - ${u(0.7)}); height: ${u(3)}; }
.lever { position: absolute; left: calc(50% - ${u(2)}); width: ${u(4)}; top: calc(var(--edge) - ${u(7.8)}); height: ${u(9.6)}; border-radius: ${u(1)}; background: ${METAL}; transform-origin: 50% 100%; rotate: calc((var(--at) * 2 - 1) * 28deg); box-shadow: inset 0 0 0 max(1px, ${u(0.15)}) rgb(0 0 0 / 0.35), ${u(0.8)} ${u(1)} ${u(1)} rgb(0 0 0 / 0.45); transition: rotate 130ms cubic-bezier(0.5, 0, 0.5, 1.6); }
.tip { position: absolute; left: ${u(-1.3)}; right: ${u(-1.3)}; top: ${u(-0.6)}; height: ${u(5)}; border-radius: ${u(2)}; background: radial-gradient(ellipse at 34% 22%, var(--red-high), var(--red) 50%, var(--red-low) 110%); box-shadow: inset ${u(0.2)} ${u(0.35)} ${u(0.3)} rgb(255 255 255 / 0.45), 0 ${u(0.5)} ${u(0.5)} rgb(0 0 0 / 0.5); }
.held :is(.knob, .lever) { transition: none; }

/* ─── Rubber in square wells: to talk, and the page of the bars, whose button stays down ─── */
.talk, .bars { border-radius: ${u(3.4)}; } .talk .cap, .bars .cap, .talk .cap::before, .bars .cap::before { border-radius: ${u(2.6)}; }
.talk .cap, .bars .cap { inset: ${u(0.9)}; }
.talk .cap svg, .bars .cap svg { width: auto; height: 58%; }
.bars.on .cap { translate: 0 ${u(0.2)}; color: var(--amber); box-shadow: inset ${u(0.2)} ${u(0.7)} ${u(0.9)} rgb(0 0 0 / 0.5), 0 ${u(0.15)} 0 rgb(0 0 0 / 0.5); }
.talk .legend, .bars .legend { top: calc(100% + ${u(1.5)}); }
/* A small lamp beside the word: there is something to say. */
.talk .legend::before { content: ''; width: ${u(2.1)}; height: ${u(2.1)}; border-radius: 50%; background: radial-gradient(circle at 36% 30%, var(--dark), var(--bezel-low) 80%); box-shadow: 0 0 0 ${u(0.3)} rgb(60 42 14 / 0.6), 0 ${u(0.3)} 0 ${u(0.3)} rgb(255 255 255 / 0.6); }
.talk.on .legend::before { background: radial-gradient(circle at 36% 30%, #fff8dc, var(--amber) 60%); box-shadow: 0 0 0 ${u(0.3)} rgb(60 42 14 / 0.6), 0 0 ${u(2.4)} ${u(0.9)} color-mix(in srgb, var(--amber) 70%, transparent); }

/* ─── The crank: folded into its dish while time stands still, and out when it can be turned ─── */
.dish { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle at 50% 50%, var(--cream) 0 40%, transparent 41%), linear-gradient(155deg, var(--deep), var(--low) 45%, var(--high)); box-shadow: ${SUNK}, inset 0 0 0 ${u(0.4)} rgb(90 68 34 / 0.3); }
.dish svg { position: absolute; inset: 0; fill: none; stroke: rgb(80 58 24 / 0.5); stroke-width: 1.9; stroke-linecap: round; filter: drop-shadow(0 ${u(0.2)} 0 rgb(255 255 255 / 0.65)); }
.dish .head { fill: rgb(80 58 24 / 0.6); stroke: none; }
.arm { position: absolute; inset: 0; rotate: var(--arm, 0deg); transition: rotate 540ms cubic-bezier(0.35, 0.1, 0.4, 1.02); }
.arm.held { transition: none; }
.rod { position: absolute; left: calc(50% - ${u(1.7)}); width: ${u(3.4)}; bottom: 50%; height: 33%; border-radius: ${u(1.7)} ${u(1.7)} 0 0; background: ${METAL}; box-shadow: 0 0 0 max(1px, ${u(0.15)}) rgb(0 0 0 / 0.35), ${u(0.5)} ${u(0.9)} ${u(0.8)} rgb(40 28 10 / 0.55); transform: rotate(38deg); transform-origin: 50% 100%; transition: height 160ms; }
.grasp { position: absolute; left: calc(50% - 16%); top: calc(50% - 16%); width: 32%; height: 32%; border-radius: 50%; transform: rotate(38deg) translateY(-94%); transition: transform 160ms, scale 160ms; background: radial-gradient(circle at 34% 24%, var(--red-high), var(--red) 46%, var(--red-low) 108%); box-shadow: inset ${u(0.25)} ${u(0.4)} ${u(0.4)} rgb(255 255 255 / 0.45), 0 ${u(0.7)} 0 var(--red-low), ${u(0.6)} ${u(1.6)} ${u(1.1)} rgb(40 28 10 / 0.6); }
.hub { position: absolute; left: 39%; top: 39%; width: 22%; height: 22%; border-radius: 50%; background: conic-gradient(from 40deg, var(--metal-high), var(--metal) 18%, var(--metal-low) 32%, var(--metal) 50%, var(--metal-high) 62%, var(--metal) 78%, var(--metal-low) 90%, var(--metal-high)); box-shadow: 0 0 0 ${u(0.3)} rgb(0 0 0 / 0.35), ${u(0.3)} ${u(0.6)} ${u(0.5)} rgb(0 0 0 / 0.45); }
.crank:not(.on) .rod { height: 20%; }
.crank:not(.on) .grasp { transform: rotate(38deg) translateY(-50%); scale: 0.72; background: radial-gradient(circle at 34% 24%, var(--red), var(--red-low) 80%); box-shadow: inset ${u(0.2)} ${u(0.3)} ${u(0.3)} rgb(255 255 255 / 0.25), 0 ${u(0.2)} ${u(0.3)} rgb(0 0 0 / 0.6); }
.crank:not(.on) .hub { opacity: 0.85; }
.crank .legend { top: calc(100% + ${u(1)}); }

/* ─── The grille: holes, and a plate behind them that closes them ─── */
.holes, .plate { position: absolute; inset: 0; background-size: ${u(3)} ${u(3)}; }
.device[data-layout='wide'] :is(.holes, .plate) { clip-path: circle(50%); }
.device:not([data-layout='wide']) :is(.holes, .plate) { border-radius: ${u(4)}; }
.holes { background-image: radial-gradient(circle at 50% 50%, var(--bezel-low) 0 ${u(0.72)}, rgb(90 66 28 / 0.55) ${u(0.78)} ${u(0.95)}, transparent ${u(1.05)}), radial-gradient(circle at 56% 62%, rgb(255 255 255 / 0.85) 0 ${u(0.95)}, transparent ${u(1.1)}); }
.plate { background-image: radial-gradient(circle at 50% 55%, var(--red-high) 0 ${u(0.45)}, var(--red) ${u(0.62)}, transparent ${u(0.76)}); opacity: calc(1 - var(--at)); mask: linear-gradient(90deg, #000 50%, transparent 50%) calc(var(--at) * 100%) 0 / 200% 100%; -webkit-mask: linear-gradient(90deg, #000 50%, transparent 50%) calc(var(--at) * 100%) 0 / 200% 100%; transition: mask-position 160ms, -webkit-mask-position 160ms, opacity 60ms 100ms; }
.grille button { border-radius: 50%; } .device:not([data-layout='wide']) .grille button { border-radius: ${u(4)}; }
.grille:is(.down, :has(button:active)) .holes { translate: 0 ${u(0.25)}; opacity: 0.8; }
.grille .legend { top: calc(100% + ${u(0.9)}); }

.pinhole { cursor: pointer; } .pinhole:is(.down, :has(button:active))::before { scale: 0.8; }

/* ─── The strip of a label maker: what the control under the mouse is, its key, and what it does now ─── */
.strip { position: absolute; z-index: 3; left: 50%; translate: -50% 0; top: calc(100% + 24px); display: flex; align-items: center; gap: 9px; max-width: calc(100% - 8px); box-sizing: border-box; padding: 5px 12px; border-radius: 3px; pointer-events: none; opacity: 0; transition: opacity 110ms; white-space: nowrap; font-size: 13px; line-height: 1.35; color: var(--paper); background: linear-gradient(180deg, rgb(255 255 255 / 0.2), rgb(255 255 255 / 0) 30%, rgb(0 0 0 / 0.18)), var(--strip); box-shadow: 0 1px 0 var(--strip-low), 2px 4px 7px rgb(0 0 0 / 0.5); }
.strip.shown { opacity: 1; }
.strip.inside { translate: -50% -100%; }
.strip b { letter-spacing: 0.12em; text-transform: uppercase; text-shadow: 0 0 2px rgb(255 255 255 / 0.55); }
.strip kbd { flex: none; min-width: 1.5em; box-sizing: border-box; padding: 0 5px; border-radius: 3px; text-align: center; font: inherit; font-size: 12px; color: var(--strip-low); background: var(--paper); box-shadow: 0 1px 0 1px rgb(0 0 0 / 0.35); }
.strip span { overflow: hidden; text-overflow: ellipsis; }

/* The line that Talk has brought up. */
.said .bubble.offer.up { border-style: solid; background: var(--note); box-shadow: 0 0 0 2px var(--red), 2px 4px 0 2px rgb(0 0 0 / 0.35); }

.lcd-view[data-fast] .device :is(i, b, .cap) { transition: none; }
.lcd-view[data-fast] .strip { transition: none; }
`;
