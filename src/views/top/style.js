/** The page around the picture. Colours: `--p0` to `--p15`, the palette as Toma sees it; `--s`: how many px of the screen one pixel is. */
export const STYLE = `
  .top { position: absolute; inset: 0; overflow: hidden; background: var(--p12); color: var(--p7); font: 13px/1.3 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; user-select: none; -webkit-user-select: none; touch-action: none; }
  .top canvas { display: block; position: absolute; image-rendering: pixelated; }
  .top .view { position: absolute; overflow: hidden; }
  .top .over { position: absolute; inset: 0; pointer-events: none; }
  .top .strip { position: absolute; }
  .top .box { position: absolute; }
  .top .box[hidden], .top .pads[hidden] { display: none; }
  .top .box button, .top .over button { position: absolute; margin: 0; padding: 0; border: 0; background: none; color: transparent; font-size: 1px; overflow: hidden; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .top .box button:focus-visible, .top .over button:focus-visible { outline: 2px solid var(--p3); outline-offset: -1px; }
  .top .away { width: 1px; height: 1px; clip-path: inset(50%); }
  .top .read { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .top .views { position: absolute; right: calc(4px * var(--s)); top: 0; bottom: 0; display: flex; align-items: center; }
  .top .views [data-ui='page-menu-open'] { min-height: 36px; padding: 4px 10px; font-weight: 600; color: var(--p7); background: var(--p13); border: 2px solid var(--p7); }
  .top .pads { position: absolute; inset: 0; pointer-events: none; }
  .top .pads button { position: absolute; pointer-events: auto; display: grid; place-items: center; margin: 0; padding: 0; font: 700 20px/1 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; color: var(--p7); background: var(--p13); border: 3px solid var(--p0); touch-action: none; -webkit-tap-highlight-color: transparent; }
  .top .pads button:active, .top .pads button[data-down] { background: var(--p12); box-shadow: inset 0 4px 0 var(--p0); }
  .top .pads [data-pad='a'] { background: var(--p5); box-shadow: inset 0 3px 0 var(--p6), inset 0 -4px 0 var(--p4); border-radius: 50%; }
  .top .pads [data-pad='b'], .top .pads [data-pad='menu'] { box-shadow: inset 0 3px 0 var(--p14), inset 0 -4px 0 var(--p12); }
  .top .pads [data-pad='b'] { border-radius: 50%; }
  .top .pads [data-pad='menu'] { font-size: 14px; }
  .top .pads button:focus-visible { outline: 2px solid var(--p3); outline-offset: 2px; }
  .top .pads .hub { position: absolute; background: var(--p13); }`;
