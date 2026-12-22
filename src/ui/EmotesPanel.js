import { TILE_BORDER } from '../render/ViewTiles.js';
import './emotes.css';
import { h, section, toggleField } from './dom.js';
import { thumbImage } from './thumbs.js';

/**
 * Focus in a control that takes typing (a text or number field, a select's type-ahead, a textarea,
 * editable content): shortcuts stand aside. Switches, sliders and buttons never use letter or digit
 * keys, so the shortcuts keep working after one is clicked. Shared with PoseSetsPanel's keys.
 */
export const isTyping = (target) =>
  target instanceof Element &&
  ((target instanceof HTMLElement && target.isContentEditable) ||
    !!target.closest('input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=color]):not([type=file]):not([type=image]):not([type=hidden]), select, textarea'));

/**
 * The "Emotes" panel section: one button per emote (pressed while it plays; pressing it again
 * blends it out) and its letter key, and the Ragdoll switch (Escape toggles it). While an emote
 * whose hotspot floats plays (the wave, the shake) or the ragdoll is on, the stage gets
 * `bb-emote-float` / `bb-ragdoll` and the hotspot dot steps aside: the hand moves around the click
 * point, which stays where the pose put it. While an emote draws or the ragdoll is on, it also gets
 * `bb-motion-active` and the pose details step back (emotes.css). Emotes with `listed: false`
 * belong to a pose (its `motion`: a letter's or a sign's movement) and are not shown.
 */
export function emotesSection(app) {
  const controller = app.emoteController;
  // Emotes frame themselves in the free part of the main view (EmoteController._fit).
  controller.coverage = () => stageCoverage(app);
  const toggle = (id) => {
    if (controller.playing === id) app.stopEmote();
    else app.playEmote(id);
  };

  const listed = app.emotes.filter((emote) => emote.listed !== false);
  const buttons = listed.map((emote) => {
    const key = (emote.key ?? '').toUpperCase();
    return h(
      'button',
      {
        type: 'button',
        class: 'bb-emote',
        dataset: { emote: emote.id },
        'aria-pressed': 'false',
        'aria-keyshortcuts': key || null,
        title: `${emote.description ?? emote.label}${key ? ` (${key})` : ''}`,
        onclick: () => toggle(emote.id),
      },
      thumbImage('emotes', emote),
      h('span', { class: 'bb-emote-label' }, emote.label),
      key ? h('kbd', { class: 'bb-emote-key', 'aria-hidden': 'true' }, key) : null,
    );
  });

  const keys = listed.map((e) => (e.key ?? '').toUpperCase()).filter(Boolean);
  const ragdoll = toggleField({
    label: 'Ragdoll (Esc)',
    wide: true,
    checked: !!app.settings.ragdoll,
    onchange: (v) => app.setSetting('ragdoll', v),
  });
  ragdoll.input.setAttribute('aria-keyshortcuts', 'Escape');
  const el = section(
    'Emotes',
    { hint: `${keys.join(' ')} · Esc` },
    h('div', { class: 'bb-emotes', role: 'group', 'aria-label': 'Emotes' }, buttons),
    h('div', { class: 'bb-toggles' }, ragdoll.el),
  );

  const sync = () => {
    const playing = controller.playing;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.emote === playing));
    const emote = app.emotes.find((e) => e.id === playing);
    app.container.classList.toggle('bb-emote-float', !!emote && (emote.hotspot ?? 'float') === 'float');
    // The pose details step back while an emote draws over the stage or the hand hangs limp.
    app.container.classList.toggle('bb-motion-active', !!emote?.overlays?.length || !!app.settings.ragdoll);
  };
  app.on('emote', ({ phase }) => {
    if (phase === 'start' || phase === 'end') sync();
  });
  sync();

  // Touch has no hover: a one-finger drag is what flaps the limp hand, so while the ragdoll is on
  // it must not also orbit the camera off its preset (two fingers still pinch and pan).
  const touches = app.controls?.touches;
  const oneFinger = touches?.ONE;
  const syncRagdoll = () => {
    ragdoll.set(app.settings.ragdoll);
    app.container.classList.toggle('bb-ragdoll', !!app.settings.ragdoll);
    if (touches) touches.ONE = app.settings.ragdoll ? null : oneFinger;
    sync();
  };
  app.on('settings', ({ key }) => {
    if (key === 'ragdoll') syncRagdoll();
  });
  syncRagdoll();

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (isTyping(event.target)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      app.setSetting('ragdoll', !app.settings.ragdoll);
      return;
    }
    const emote = listed.find((e) => e.key && e.key.toLowerCase() === event.key.toLowerCase());
    if (!emote) return;
    event.preventDefault();
    toggle(emote.id);
  });

  return el;
}

/**
 * What covers the main view, for emote framing (EmoteController.coverage): the small views
 * (`opaque`: they hide what runs under them), the pose name (`text`: dimmed, still drawn over the
 * stage while an emote plays) and the rest of the pose details (`faded`: gone meanwhile). CSS px
 * from the stage canvas's top-left.
 */
function stageCoverage(app) {
  const canvas = app.renderer.domElement;
  const origin = canvas.getBoundingClientRect();
  const opaque = [];
  const text = [];
  const faded = [];
  const box = (r) => (r.width > 0 && r.height > 0 ? { x0: r.left - origin.left, y0: r.top - origin.top, x1: r.right - origin.left, y1: r.bottom - origin.top } : null);
  const tiles = app.views.slice(1).map(({ rect }) => rect);
  if (tiles.length) {
    // One column, gaps and frame borders included.
    const x0 = Math.min(...tiles.map((r) => r.x)) - TILE_BORDER;
    const y0 = Math.min(...tiles.map((r) => r.y)) - TILE_BORDER;
    const x1 = Math.max(...tiles.map((r) => r.x + r.width)) + TILE_BORDER;
    const y1 = Math.max(...tiles.map((r) => r.y + r.height)) + TILE_BORDER;
    opaque.push({ x0, y0, x1, y1 });
  }
  const details = app.container.querySelector('.bb-details');
  if (details && !details.hidden) {
    const name = details.querySelector('.bb-details-name');
    if (name && !name.hidden) {
      // The name's ink, not its line box: a range around its text.
      const range = document.createRange();
      range.selectNodeContents(name);
      const r = box(range.getBoundingClientRect());
      if (r) text.push(r);
    }
    const meta = details.querySelector('.bb-details-meta');
    const r = meta && !meta.hidden ? box(meta.getBoundingClientRect()) : null;
    if (r) faded.push(r);
  }
  return { width: canvas.clientWidth, height: canvas.clientHeight, opaque, text, faded };
}
