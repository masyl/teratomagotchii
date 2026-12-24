/** The page around the picture. Colours: `--p0` to `--p15`, the palette as Toma sees it. Every button is a real one, unseen, over its picture. */
export const STYLE = `
  .top { position: absolute; inset: 0; overflow: hidden; background: var(--p12); color: var(--p7); font: 13px/1.3 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: none; }
  .top canvas { display: block; position: absolute; image-rendering: pixelated; }
  .top .place { position: absolute; cursor: none; touch-action: none; }
  .top .buttons button { position: absolute; margin: 0; padding: 0; border: 0; border-radius: 0; background: none; color: transparent; font-size: 1px; overflow: hidden; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: none; }
  .top .sheet.pointed button { cursor: none; }
  .top .buttons button:active { background: color-mix(in srgb, var(--p0) 25%, transparent); }
  .top .buttons button[hidden] { display: none; }
  .top .buttons button:focus-visible { outline: 2px solid var(--p3); outline-offset: -2px; }
  .top .buttons .away { width: 1px; height: 1px; clip-path: inset(50%); }
  .top .read, .top .reach { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .top .views { position: absolute; }
  .top .views [data-ui='page-menu'] { position: absolute; inset: 0; display: block; }
  .top .views [data-ui='page-menu'] button[data-ui='page-menu-open'] { position: absolute; inset: 0; width: 100%; min-height: 0; padding: 0; border: 0; background: none; color: transparent; font-size: 0; }
  .top .views [data-ui='page-menu'] button[data-ui='page-menu-open']::before { content: none; }
  .top .views [data-ui='page-menu'] button[data-ui='page-menu-open']:focus-visible { outline: 2px solid var(--p3); outline-offset: -2px; }`;
