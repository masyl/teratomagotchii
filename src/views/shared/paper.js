/** The look of a page of text: its colours, seen as Toma sees them, on the element that holds it. */
import { seen } from './vision.js';

const COLOURS = { ground: '#120f16', panel: '#221b2a', line: '#5a4a63', ink: '#f3ece6', soft: '#b9a9b4', accent: '#e8b96a', pressed: '#3b2e47' };

/** Sets `--ground`, `--ink` and the others on `element`, and again when the vision changes → off. */
export function paper(element, page) {
  const paint = () => {
    for (const [name, hex] of Object.entries(COLOURS)) element.style.setProperty(`--${name}`, seen(hex, page.get('vision')));
  };
  paint();
  return page.on(({ key }) => key === 'vision' && paint());
}
