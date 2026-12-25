import { Vector3 } from 'three';
import { openingOf } from '../closeups/stage.js';
import { icon } from '../ui/icons.js';
import './near.css';

/** The size of the arrows that turn him, and their distance to him and to the edge, CSS px. */
const ARROW = { size: 66, gap: 15, edge: 15 };
/** The button to look at him, in the wide view: its size, CSS px, its place from his middle, across the picture, and how far his side is from there, cm. */
const LOOK = { size: 48, at: [9.5, 6.5], him: 7.6 };

/**
 * The buttons of the near view: Step back, with the look and the place of the one that closes a close-up, and Closer in its place after that; beside
 * him the two arrows that turn him, and his face; in the wide view the loupe that brings the player near him with empty hands, and his face while he is turned away.
 */
export function createNearButtons({ i18n, pipeline, camera }, { back, closer, look, turn }) {
  const root = document.querySelector('#hud');
  const make = (ui, className, onClick, ...inside) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.ui = ui;
    button.hidden = true;
    button.append(...inside);
    // The focus stays with the hands: Space and Tab are their keys.
    button.addEventListener('pointerdown', (e) => e.preventDefault());
    button.addEventListener('click', (e) => (button.blur(), onClick(e)));
    root.append(button);
    return button;
  };
  const close = make('near-close', 'closeup-close', back, icon('close'));
  const again = make('near-closer', 'near-closer', closer);
  const loupe = make('near-look', 'near-beside', look, icon('loupe', 3));
  const word = document.createElement('span');
  const face = make('near-face', 'near-beside', () => turn.face(), icon('face', 3), word);
  const arrows = [-1, 1].map((way) => {
    // (A click of no pointer: a key, or what helps somebody to use the page.)
    const button = make(way < 0 ? 'near-left' : 'near-right', 'near-beside near-turn', (e) => !e.detail && turn.step(way), icon(way < 0 ? 'spinLeft' : 'spinRight', 3));
    button.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      button.setPointerCapture(e.pointerId);
      turn.press(way);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(end, () => turn.letGo());
    return button;
  });

  const put = (button, x, y) => Object.assign(button.style, { left: `${Math.round(x)}px`, top: `${Math.round(y)}px` });
  const w = new Vector3();
  /** In the wide view, up and to the right of him, clear of the bar and in the window. */
  function besideHim(at) {
    const [width, height] = pipeline.sizes.css;
    w.set(...LOOK.at, 0).applyQuaternion(camera.quaternion).add(at).project(camera);
    const half = LOOK.size / 2 + 12;
    // Never over him, however small he is in the picture.
    const x = ((w.x + 1) / 2) * width;
    const y = ((1 - w.y) / 2) * height;
    w.set(LOOK.him, 0, 0).applyQuaternion(camera.quaternion).add(at).project(camera);
    const clear = ((w.x + 1) / 2) * width + LOOK.size / 2 + 3;
    const { top } = openingOf([width, height]);
    const within = (n, least, most) => Math.min(most, Math.max(least, n));
    return [within(Math.max(x, clear), half, width - half), within(y, top + half, height - half)].map((n) => Math.round(n / 3) * 3);
  }

  let last = '';
  return {
    /** near, closer, look, turned: what there is to press. at: where he is, world. him: { x, y, r } of him in the picture from near, CSS px, and `low`, how far down there is room. */
    show({ near, closer, look, turned, at, him }) {
      const wide = !near && at;
      const spot = wide && (look || turned) ? besideHim(at) : [];
      const now = [near, closer, look, turned, ...spot, i18n.lang, ...pipeline.sizes.css].join();
      if (now === last) return;
      last = now;
      close.hidden = !near;
      again.hidden = !closer;
      loupe.hidden = !look;
      for (const arrow of arrows) arrow.hidden = !near;
      face.hidden = !turned;
      const { left, top, width } = openingOf(pipeline.sizes.css);
      for (const button of [close, again]) put(button, left + width, top);
      if (look) put(loupe, ...spot);
      // His face is under the loupe there, without its word.
      if (turned && wide) put(face, spot[0], spot[1] + (look ? LOOK.size + 9 : 0));
      word.hidden = !near;
      if (near) {
        // At his sides, or where those are too narrow, under him; his face between them there.
        const { size, gap, edge } = ARROW;
        const [w] = pipeline.sizes.css;
        const aside = him.r + gap + size / 2;
        const fits = aside + size / 2 + edge <= w / 2;
        const y = fits ? him.y : Math.min(him.y + him.r + gap, him.low - size) + size / 2;
        arrows.forEach((arrow, i) => put(arrow, him.x + (i ? 1 : -1) * (fits ? aside : w / 2 - edge - size / 2), y));
        put(face, fits ? him.x + aside : him.x, fits ? y + size + gap : y);
      }
      const name = (button, text) => ['title', 'aria-label'].forEach((attribute) => button.setAttribute(attribute, text));
      const key = (label, key) => i18n.t('text.key', { label: i18n.t(label), key });
      name(close, key('near.back', 'Esc'));
      name(arrows[0], key('near.left', '←'));
      name(arrows[1], key('near.right', '→'));
      name(loupe, i18n.t('near.look'));
      name(face, i18n.t('near.face'));
      word.textContent = i18n.t('near.face');
      again.textContent = closer ? i18n.t('near.closer') : '';
    },
  };
}
