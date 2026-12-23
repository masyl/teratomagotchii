import { birds } from './birds.js';
import { fan } from './fan.js';
import { rain } from './rain.js';
import { storm } from './storm.js';
import { tv } from './tv.js';

/** The ambiences in the order of the menu. `gain` balances their loudness against each other. */
export const AMBIENCES = [
  { id: 'rain', build: rain, gain: 0.55 },
  { id: 'storm', build: storm, gain: 0.6 },
  { id: 'birds', build: birds, gain: 1 },
  { id: 'tv', build: tv, gain: 0.24 },
  { id: 'fan', build: fan, gain: 0.45 },
];
