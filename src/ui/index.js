import { Hud } from './Hud.js';
import './hud.css';
import './compact.css';

/** The HUD and its debug panel (ARCHITECTURE §11): DOM inside #hud, reading `game` and its events only. */
export function createHud(game) {
  return new Hud(game, document.querySelector('#hud'));
}
