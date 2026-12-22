import { h, nextId } from './dom.js';
import { TEXTURES, textureName } from '../render/gloveTexture.js';

const LABELS = { icon: 'Outline Icon', felt: 'Felt Muppet', hairy: 'Hairy Muppet' };

/**
 * A "Material" switch (Outline Icon · Felt Muppet · Hairy Muppet) for one glove setting: `key` is 'texture' (your
 * hand: the Look section) or 'helperTexture' (the helping hand's costume). Goes through
 * app.setSetting and follows the setting from anywhere (URL, code). `waits(settings)` true dims it
 * (aria-disabled: the focus stays) while it does nothing, re-checked on every settings event.
 */
export function textureField(app, key, { label = 'Material', waits = null } = {}) {
  const { settings } = app;
  const labelId = nextId('texture');
  const buttons = TEXTURES.map((id) =>
    h(
      'button',
      {
        type: 'button',
        class: 'bb-seg-btn',
        dataset: { texture: id },
        'aria-pressed': 'false',
        onclick: () => button(id).getAttribute('aria-disabled') !== 'true' && app.setSetting(key, id),
      },
      LABELS[id],
    ),
  );
  const button = (id) => buttons.find((b) => b.dataset.texture === id);
  const el = h(
    'div',
    { class: 'bb-field bb-field--select bb-texture' },
    h('span', { class: 'bb-field-label', id: labelId }, label),
    h('div', { class: 'bb-seg', role: 'group', 'aria-labelledby': labelId }, buttons),
  );
  const show = () => {
    const value = textureName(settings[key]);
    const off = waits?.(settings) === true;
    for (const b of buttons) {
      b.setAttribute('aria-pressed', String(b.dataset.texture === value));
      b.setAttribute('aria-disabled', String(off));
    }
    el.classList.toggle('bb-field--off', off);
  };
  app.on('settings', show);
  show();
  return el;
}
