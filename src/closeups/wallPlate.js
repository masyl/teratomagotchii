import { box, group, panel } from '../scene/parts.js';
import { print, textWidth } from '../util/pixelFont.js';
import { pixelTexture, repaint, worldMaterial } from '../util/pixelTexture.js';
import { hangOnWall } from './onWall.js';

/**
 * The thermostat with the light switches on the wall beside the door, at `room.spot('plate')` (ARCHITECTURE §10.1). It shows what is:
 * the temperature, and which switches are up. A touch opens its close-up (defs/plate.js).
 */

const SIZE = [11, 16];
const SCREEN = [16, 9]; // texels
const CM = 0.5;

export function createWallPlate(game) {
  const { room, events } = game;
  const paint = {
    draw(put) {
      const text = String(room.temperature);
      put(0, 0, '#3a1f16', ...SCREEN);
      print(put, text, 2, 2, '#ffb45c');
      put(3 + textWidth(text), 2, '#ffb45c', 2, 2);
    },
  };
  const texture = pixelTexture({ size: SCREEN, ...paint });
  const lit = worldMaterial({ map: texture, color: '#000000', emissive: '#ffffff' });
  lit.emissiveMap = texture;

  const front = panel(SIZE, '#d8cfb8', { at: [0, 0, 1.25] });
  const switches = ['bulb', 'lamp'].map((name, i) => {
    const at = [i ? 2.4 : -2.4, -4.2, 1.4];
    const rocker = box([2.6, 4.4, 1], '#f1ead6', { at });
    const pilot = worldMaterial({ color: '#000000' });
    return { name, rocker, pilot, lamp: box([0.9, 0.9, 0.3], pilot, { at: [at[0], -1, 1.4] }) };
  });
  const root = group(
    'plate',
    box([...SIZE, 1.2], '#a89d84', { at: [0, 0, 0.6] }),
    front,
    box([SCREEN[0] * CM + 0.8, SCREEN[1] * CM + 0.8, 0.4], '#3a2b2a', { at: [0, 4, 1.3] }),
    panel(SCREEN.map((n) => n * CM), lit, { at: [0, 4, 1.55] }),
    ...switches.flatMap(({ rocker, lamp }) => [rocker, lamp]),
  );

  function show() {
    for (const { name, rocker, pilot } of switches) {
      const on = room.lights.get(name);
      rocker.rotation.x = on ? -0.25 : 0.25;
      pilot.emissive.set(on ? '#2a1712' : '#ff8a3c');
    }
  }
  events.on('light', show);
  events.on('temperature', () => repaint(texture, paint));
  show();
  hangOnWall(game, { id: 'plate', root, front, size: SIZE });
}
