/**
 * The stations along the dial, by id: those of the text (`Jazz is a Station`, src/story/world/radio.story) and of the music (styles/index.js), in the same
 * order; scripts/check-desk-told.mjs holds the three against each other. Without the music and without imports, for whoever only has to know where on the dial one is.
 */
export const STATIONS = ['jazz', 'rock', 'bossa', 'funk', 'lofi'];
/** The place of a station along the dial, 0..1, and the station that is at a place, or nearest to it. */
export const placeOf = (id) => (STATIONS.indexOf(id) + 0.5) / STATIONS.length;
export const stationAt = (dial) => STATIONS[Math.min(STATIONS.length - 1, Math.floor(Math.max(0, dial) * STATIONS.length))];
/** Where the volume knob stands at the start, 0..1. There the radio is as loud as its styles say. */
export const VOLUME = 0.6;
