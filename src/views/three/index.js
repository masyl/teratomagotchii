/**
 * View 2, the room in 3D (docs/VIEWS.md part 7): the game of src/main.js in the page. For now it plays a game of its own and only carries the link; every
 * change of view loads the page anew, and that is what frees it.
 */
import { start } from '../../main.js';

export async function mount({ root, link, page, settings, store }) {
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  const hud = document.createElement('div');
  hud.id = 'hud';
  root.append(canvas, hud);
  const game = await start({ canvas, link, page, settings, store });
  return {
    unmount() {
      game.time.pause();
      canvas.remove();
      hud.remove();
    },
    plan: () => null,
    settled: async () => {},
    shown: () => [],
  };
}
