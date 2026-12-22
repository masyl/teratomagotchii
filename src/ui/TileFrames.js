import { h } from './dom.js';
import { VIEW_LABELS, VIEW_NAMES } from './labels.js';
import { tileLabel } from '../render/ViewTiles.js';

/** Frame border, CSS px: the view is drawn inside it (ViewTiles' TILE_BORDER). */
const BORDER = 2;

/**
 * The frames of the small views: a focusable button over each view's rect on the stage, with a
 * mono label chip sized to the tile (none on the smallest; the tile's camera keeps the hand below
 * it). Clicking one (or Enter / Space) swaps it with the main view. Positioned from app.views after
 * every resize and whenever the tiles make room for the hand ('tiles'), relabelled on 'view';
 * hidden with settings.tiles off or while the tiles have no room.
 */
export class TileFrames {
  constructor(app) {
    this.app = app;
    this.el = h('div', { class: 'bb-tiles', role: 'group', 'aria-label': 'Other views' });
    this.buttons = [];
    app.container.append(this.el);
    app.on('resize', () => this.update());
    app.on('tiles', () => this.update());
    app.on('view', () => this.update());
    app.on('settings', ({ key }) => {
      if (key === 'tiles') this.update();
    });
    this.update();
  }

  update() {
    const views = this.app.views.slice(1);
    this.el.hidden = this.app.settings.tiles === false || !views.length;
    if (views.length) this.el.dataset.label = tileLabel(views[0].rect.width + 2 * BORDER)?.name ?? 'none';
    while (this.buttons.length < views.length) {
      const index = this.buttons.length;
      const label = h('span', { class: 'bb-tile-label', 'aria-hidden': 'true' });
      const button = h('button', { type: 'button', class: 'bb-tile', onclick: () => this._swap(index) }, label);
      button.label = label;
      this.buttons.push(button);
      this.el.append(button);
    }
    views.forEach((view, i) => {
      const button = this.buttons[i];
      const { x, y, width, height } = view.rect;
      Object.assign(button.style, {
        left: `${x - BORDER}px`,
        top: `${y - BORDER}px`,
        width: `${width + 2 * BORDER}px`,
        height: `${height + 2 * BORDER}px`,
      });
      button.dataset.view = view.name;
      button.label.textContent = VIEW_LABELS[view.name] ?? view.name;
      const name = VIEW_NAMES[view.name] ?? view.name;
      button.setAttribute('aria-label', `${name}: show in the main view`);
      button.title = `${VIEW_LABELS[view.name] ?? view.name}: show in the main view`;
    });
  }

  _swap(index) {
    const view = this.app.views[index + 1];
    if (view) this.app.setView(view.name, { animate: true });
  }
}
