import { createEvents } from '../../core/events.js';
import { createEngine } from '../engine.js';
import { createRadio } from './index.js';

/** The radio without the rest of the sound, for a page whose view does not play it itself (src/host/radio.js). → { engine, radio } */
export function createAlone({ settings, link }) {
  const engine = createEngine();
  const radio = createRadio({ settings, link, events: createEvents() }, () => {});
  return { engine, radio };
}
