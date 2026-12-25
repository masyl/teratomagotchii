/** The fixed shapes of the glass, over and under the dots: lit or ghosted, as segments are. All in a box of 24. */
import { make, svg } from './make.js';

const SHAPES = {
  feed: '<path d="M3 12h18a9 8 0 0 1-5 7.2V21H8v-1.8A9 8 0 0 1 3 12z"/><path d="M13 10 19 2.5l2 1.5-5 6z"/><path d="M6 10c0-2 2-2 2-4M10 10c0-2 2-2 2-4" fill="none" stroke="currentColor" stroke-width="1.7"/>',
  wash: '<path d="M10 3c4 5 6.5 7.8 6.5 11.5a6.5 6.5 0 0 1-13 0C3.5 10.8 6 8 10 3z"/><circle cx="19" cy="6.5" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="20" cy="13" r="1.5"/>',
  dry: '<path d="M4 4h16v4H4zM5 9.5h14V21l-2.3-1.7L14.3 21 12 19.3 9.7 21l-2.4-1.7L5 21z"/>',
  brush: '<path d="M3 7.5C3 5.5 4 5 6 5h5l10 1.5c1.3.3 1.3 3 0 3.2L11 11H6c-2 0-3-1.5-3-3.5z"/><path d="M4.5 12.5h1.6V19H4.5zM7 12.5h1.6V19H7zM9.5 12.5h1.6V19H9.5z"/>',
  light: '<path d="M12 2.5a6.5 6.5 0 0 1 3.8 11.8c-.8.7-1 1.4-1 2.2H9.2c0-.8-.2-1.5-1-2.2A6.5 6.5 0 0 1 12 2.5zM9.2 17.7h5.6v1.6H9.2zM10 20.3h4V22h-4z"/>',
  radio: '<path fill-rule="evenodd" d="M3 9h18v12H3zM8 11.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM13.5 12v2H19v-2zM13.5 16v2H19v-2z"/><path d="M6 8 17 2.5l.8 1.4L9 8z"/>',
  turn: '<path d="M4 11a8 8 0 0 1 13.5-4.8L20 4v7h-7l2.5-2.6A5 5 0 0 0 7.2 11zM20 13a8 8 0 0 1-13.5 4.8L4 20v-7h7l-2.5 2.6a5 5 0 0 0 8.3-2.6z"/>',
  talk: '<path fill-rule="evenodd" d="M3 4h18v12h-9l-5 5v-5H3zM7 7.5v1.7h10V7.5zM7 11v1.7h7V11z"/>',
  dawn: '<path d="M6 16a6 6 0 0 1 12 0zM2 17.5h20v2H2zM12 2.5l3.5 4h-2.3V9h-2.4V6.5H8.5z"/>',
  morning: '<path d="M7 15.5a5 5 0 0 1 10 0zM2 17.5h20v2H2zM11 5h2v3.5h-2zM4.3 7.7l1.4-1.4L8 8.7l-1.4 1.4zM19.7 7.7l-1.4-1.4L16 8.7l1.4 1.4zM2 13h3v2H2zM19 13h3v2h-3z"/>',
  noon: '<circle cx="12" cy="12" r="4.8"/><path d="M11 1.5h2V5h-2zM11 19h2v3.5h-2zM1.5 11H5v2H1.5zM19 11h3.5v2H19zM4 5.4 5.4 4l2.5 2.5-1.4 1.4zM16.1 17.5l1.4-1.4L20 18.6 18.6 20zM4 18.6l2.5-2.5 1.4 1.4L5.4 20zM16.1 6.5 18.6 4 20 5.4l-2.5 2.5z"/>',
  afternoon: '<circle cx="15" cy="10" r="4.8"/><path d="M2 17.5h20v2H2zM2 9h6v2H2zM3.5 13h5v2h-5zM3.5 5h5v2h-5z"/>',
  dusk: '<path d="M6 16a6 6 0 0 1 12 0zM2 17.5h20v2H2zM12 9l3.5-4h-2.3V2.5h-2.4V5H8.5z"/>',
  evening: '<path fill-rule="evenodd" d="M12 3l9.5 8H19v10H5V11H2.5zM10 13v4h4v-4z"/>',
  night: '<path d="M10 3a9 9 0 1 0 11 11.5A8 8 0 0 1 10 3zM17.5 3l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1L14.5 6l2.1-.9z"/>',
  story: '<path fill-rule="evenodd" d="M4 3h16v18H4zM7 6.5V8h10V6.5zM7 10.5V12h10v-1.5zM7 14.5V16h6v-1.5z"/>',
  over: '<path d="M3.5 12.5l2.3-2.3 4.2 4.3L18.6 5l2.4 2.2L10.1 19.3z"/>',
  left: '<path d="M8 2.5h2.2v8h.8V3.5h2.2v7h.8V5h2.2v11c0 3.5-1.8 5.5-5 5.5H9.5c-2.2 0-3.3-1-4.2-3L3 13.2l2-1 2.2 2.3V4H8z" transform="translate(24 0) scale(-1 1)"/>',
  sound: '<path d="M3 9h4l5-4.5v15L7 15H3z"/><path d="M15 8.5a5 5 0 0 1 0 7M17.8 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  clock: '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zm0 2.6a6.9 6.9 0 1 0 0 13.8 6.9 6.9 0 0 0 0-13.8z"/><path d="M10.9 7h2.2v4.4l3 1.8-1.1 1.9-4.1-2.5z"/>',
  bars: '<path d="M3 13h3.4v8H3zM8.2 5h3.4v16H8.2zM13.4 9.5h3.4V21h-3.4zM18.6 15H22v6h-3.4z"/>',
  desk: '<path d="M2 11h20v2.6h-2V21h-2.6v-7.4H6.6V21H4v-7.4H2zM5 4.2 10.6 2l2 4.6-2.2.9-.5-1.2-3 1.2V10H5z"/>',
  bed: '<path d="M2 5h2.6v7.4H22V20h-2.6v-2.6H4.6V20H2zM6 7.4h5.4c1 0 1.6.6 1.6 1.6v2.2H6z"/>',
  window: '<path fill-rule="evenodd" d="M4 3h16v15.4H4zM6.4 5.4v4.4h4.4V5.4zM13.2 5.4v4.4h4.4V5.4zM6.4 12.2V16h4.4v-3.8zM13.2 12.2V16h4.4v-3.8zM2 19.6h20V22H2z"/>',
  mirror: '<path fill-rule="evenodd" d="M7 2h10v20H7zM9.2 4.2v15.6h5.6V4.2zM10 9.6l3.6-3.8v2.2L10 11.8zM10 13.4l3.6-3.8v2L10 15.6z"/>',
  floor: '<path fill-rule="evenodd" d="M5.4 7h13.2l3 10H2.4zM7.2 9.2 5.4 14.8h13.2l-1.8-5.6z"/><path d="M9 11h6l.6 2H8.4zM3 18.4h1.6V21H3zM6.4 18.4H8V21H6.4zM9.8 18.4h1.6V21H9.8zM13 18.4h1.6V21H13zM16.2 18.4h1.6V21h-1.6zM19.4 18.4H21V21h-1.6z"/>',
  right: '<path d="M8 2.5h2.2v8h.8V3.5h2.2v7h.8V5h2.2v11c0 3.5-1.8 5.5-5 5.5H9.5c-2.2 0-3.3-1-4.2-3L3 13.2l2-1 2.2 2.3V4H8z"/>',
};

export const OVER = ['feed', 'wash', 'dry', 'brush', 'light', 'radio', 'turn', 'talk'];
export const PERIODS = ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'evening', 'night'];
export const UNDER = [...PERIODS, 'story', 'over', 'left', 'right'];

export const shape = (id) => svg(`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SHAPES[id]}</svg>`);

/** A row of them → { element, set(id, { lit, chosen }), isLit(id) }. */
export function createRow(ids) {
  const nodes = Object.fromEntries(ids.map((id) => [id, make('span', { class: 'segment', 'data-segment': id }, [shape(id)])]));
  return {
    element: make('div', { class: 'segments', 'aria-hidden': 'true' }, Object.values(nodes)),
    set(id, { lit, chosen = false }) {
      nodes[id].classList.toggle('lit', lit);
      nodes[id].classList.toggle('chosen', chosen);
    },
    isLit: (id) => nodes[id].classList.contains('lit'),
  };
}
