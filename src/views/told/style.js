/** `.heard` is for a screen reader alone. The marks drawn before a button or a beat (a triangle, a box) are for the eye alone: their second text is empty. */
export const STYLE = `
  .told { position: absolute; inset: 0; display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) minmax(0, 1fr); gap: 0 16px; box-sizing: border-box; padding: 10px 16px; background: var(--ground); color: var(--ink); font-size: 14px; line-height: 1.5; }
  .told .heard { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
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
  .told [role='log']:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .told .side { position: relative; overflow: auto; padding: 0 4px 12px 16px; border-left: 1px solid var(--line); }
  .told .side p { margin: 6px 0; max-width: 68ch; }
  .told .side .keys { margin-top: 14px; font-size: 13px; color: var(--soft); }
  .told .row, .told .things, .told .things li { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .told .others { margin: 6px 0 0 14px; }
  .told .others[hidden] { display: none; }
  .told .held { padding-left: 10px; border-left: 2px solid var(--accent); }
  .told .side button { font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); padding: 6px 10px; min-height: 36px; text-align: left; cursor: pointer; scroll-margin: 44px 0 12px; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .told .side button:hover { border-color: var(--accent); }
  .told .side button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .told .side .first button { border-color: var(--accent); }
  .told .page { flex: 1 0 100%; box-sizing: border-box; max-width: 420px; padding: 8px 0 4px 14px; }
  .told .page .turns { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }
  .told .page .turns span::first-letter { text-transform: uppercase; }
  .told .page .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
  .told .page .days span { text-align: center; color: var(--soft); }
  .told .page .days button { padding: 0; text-align: center; }
  .told .page .days [data-past] { color: var(--soft); text-decoration: line-through; }
  .told .page .days [data-circled] { border: 2px solid var(--accent); border-radius: 20px; }
  .told .page .days [aria-current] { background: var(--pressed); font-weight: 600; }
  .told .side [data-page='before']::before { content: '◂ '; content: '◂ ' / ''; }
  .told .side [data-page='after']::after { content: ' ▸'; content: ' ▸' / ''; }
  .told .side [data-page='open']::before { content: '▸ '; content: '▸ ' / ''; }
  .told .side [data-page='open'][aria-expanded='true']::before { content: '▾ '; content: '▾ ' / ''; }
  .told .side [data-more]::before { content: '▸ '; content: '▸ ' / ''; }
  .told .side [data-more][aria-expanded='true']::before { content: '▾ '; content: '▾ ' / ''; }
  .told .beats { margin: 0 0 6px; padding: 0; list-style: none; }
  .told .beats li { padding-left: 22px; text-indent: -22px; }
  .told .beats li::before { content: '☐ '; content: '☐ ' / ''; display: inline-block; width: 22px; text-indent: 0; }
  .told .beats li[data-done] { color: var(--soft); }
  .told .beats li[data-done]::before { content: '☑ '; content: '☑ ' / ''; }
  .told .status { display: grid; grid-template-columns: max-content 1fr; gap: 2px 12px; margin: 0; }
  .told .status dt { color: var(--soft); }
  .told .status dt::first-letter { text-transform: uppercase; }
  .told .status dd { margin: 0; }
  @media (max-width: 699px) {
    .told { grid-template: auto minmax(0, 2fr) minmax(0, 3fr) / minmax(0, 1fr); padding: 8px 12px 0; }
    .told .side { border-left: 0; border-top: 1px solid var(--line); padding-left: 0; }
    .told .side button { min-height: 40px; padding: 6px 7px; font-size: 13px; }
    .told .side h2 { margin-top: 10px; }
    .told .side h3 { margin: 6px 0 2px; }
  }`;
