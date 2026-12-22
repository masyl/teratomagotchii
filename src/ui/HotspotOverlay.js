import * as THREE from 'three';
import { h } from './dom.js';

const MARK = `
<svg viewBox="-20 -20 40 40" width="40" height="40" focusable="false">
  <g stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.9">
    <path d="M0,-17 V-10 M0,10 V17 M-17,0 H-10 M10,0 H17" />
  </g>
  <g stroke="#16141C" stroke-width="1.5" stroke-linecap="round">
    <path d="M0,-17 V-10 M0,10 V17 M-17,0 H-10 M10,0 H17" />
  </g>
  <circle r="5.5" fill="#FF4F9A" stroke="#16141C" stroke-width="2.5" />
</svg>`;

const _v = new THREE.Vector3();

/**
 * The pink hotspot marker over the stage. Repositioned after every rendered frame from
 * poseController.getHotspotWorld() projected through the camera, so it follows transitions and the
 * zoom. Also exposes the last projected position in stage CSS pixels (`px`).
 */
export class HotspotOverlay {
  constructor(app) {
    this.app = app;
    this.px = { x: 0, y: 0, visible: false };
    this.el = h('div', { class: 'bb-hotspot', 'aria-hidden': 'true', html: MARK });
    app.container.append(this.el);
    this._listeners = new Set();
    app.on('frame', () => this.update());
    app.on('resize', () => this.update());
    app.on('settings', ({ key }) => {
      if (key === 'showHotspot') this.update();
    });
    this.update();
  }

  /** fn({ x, y, visible }) after each reposition. */
  onMove(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  update() {
    const { camera, container, poseController, settings } = this.app;
    if (!poseController.hotspot) return;
    poseController.getHotspotWorld(_v).project(camera);
    const x = ((_v.x + 1) / 2) * container.clientWidth;
    const y = ((1 - _v.y) / 2) * container.clientHeight;
    const inView = _v.x >= -1 && _v.x <= 1 && _v.y >= -1 && _v.y <= 1;
    this.px.x = x;
    this.px.y = y;
    this.px.visible = inView;
    this.el.style.transform = `translate(${x}px, ${y}px)`;
    this.el.hidden = !settings.showHotspot || !inView;
    for (const fn of this._listeners) fn(this.px);
  }
}
