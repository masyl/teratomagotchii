export const STYLE = `
  .told { position: absolute; inset: 0; display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) minmax(0, 1fr); gap: 0 16px; box-sizing: border-box; padding: 10px 16px; background: var(--ground); color: var(--ink); font-size: 14px; line-height: 1.5; }
  .told header { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 8px; border-bottom: 1px solid var(--line); }
  .told h1 { margin: 0; font-size: 14px; font-weight: 600; }
  .told h2 { margin: 14px 0 6px; font-size: 13px; font-weight: 600; color: var(--soft); }
  .told h3 { margin: 10px 0 4px; font-size: 13px; font-weight: 400; color: var(--soft); }
  .told h3::first-letter { text-transform: uppercase; }
  .told [role='log'] { overflow: auto; padding: 8px 8px 8px 0; }
  .told [role='log'] p { margin: 0 0 4px; max-width: 68ch; }
  .told [role='log'] .turn { margin-bottom: 12px; color: var(--soft); }
  .told [role='log'] .turn:last-child { color: var(--ink); }
  .told [role='log'] .asked { color: var(--accent); }
  .told .side { overflow: auto; padding: 0 4px 12px 0; border-left: 1px solid var(--line); padding-left: 16px; }
  .told .row { display: flex; flex-wrap: wrap; gap: 6px; }
  .told .side button { font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); padding: 6px 10px; min-height: 36px; text-align: left; cursor: pointer; }
  .told .side button:hover { border-color: var(--accent); }
  .told .side button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .told .side .lines button { border-color: var(--accent); }
  .told ul { margin: 0; padding-left: 20px; }
  .told .status { display: grid; grid-template-columns: max-content 1fr; gap: 2px 12px; margin: 0; }
  .told .status dt { color: var(--soft); }
  .told .status dt::first-letter { text-transform: uppercase; }
  .told .status dd { margin: 0; }
  @media (max-width: 699px) {
    .told { grid-template: auto minmax(0, 2fr) minmax(0, 3fr) / minmax(0, 1fr); padding: 8px 12px 0; }
    .told .side { border-left: 0; border-top: 1px solid var(--line); padding-left: 0; }
  }`;
