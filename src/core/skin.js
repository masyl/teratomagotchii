/** The one skin colour, of the player's hands and of Gotchii, who is made from him (ARCHITECTURE §4). */

const TONES = [
  { id: 'beige', hex: '#e2c4a0' },
  { id: 'porcelain', hex: '#f3dccb' },
  { id: 'sand', hex: '#d9ad82' },
  { id: 'honey', hex: '#c68f5f' },
  { id: 'chestnut', hex: '#9a623d' },
  { id: 'umber', hex: '#6e4229' },
  { id: 'ebony', hex: '#4a2c1e' },
  { id: 'pink', hex: '#e58f98' },
];

/** What is left of red, green and blue: green and blue go first, so a shade is redder than its base. */
const DARK = [0.82, 0.72, 0.73];
const DEEP = [0.58, 0.45, 0.47];
/** How far `light` goes from the base to white. */
const LIGHT = 0.4;

function shadesOf(base) {
  const channels = [1, 3, 5].map((at) => parseInt(base.slice(at, at + 2), 16));
  const hex = (change) => `#${channels.map((v, i) => Math.round(change(v, i)).toString(16).padStart(2, '0')).join('')}`;
  return {
    base,
    light: hex((v) => v + (255 - v) * LIGHT),
    dark: hex((v, i) => v * DARK[i]),
    deep: hex((v, i) => v * DEEP[i]),
  };
}

/** A preset id or '#rrggbb' → { tone, hex }; null for anything else. */
function resolve(value) {
  const text = String(value).toLowerCase();
  const preset = TONES.find(({ id, hex }) => id === text || hex === text);
  if (preset) return { tone: preset.id, hex: preset.hex };
  return /^#[0-9a-f]{6}$/.test(text) ? { tone: 'custom', hex: text } : null;
}

/** Who shows skin reads `shades` when it is built and again on every 'skin' event. */
export function createSkin({ settings, events }) {
  const apply = ({ tone, hex }) => Object.assign(skin, { tone, hex, shades: shadesOf(hex) });
  const skin = {
    tones: TONES,
    /** `idOrHex`: a preset's id or any '#rrggbb'; anything else is ignored. */
    set(idOrHex) {
      const next = resolve(idOrHex);
      if (!next || next.hex === skin.hex) return;
      apply(next);
      settings.set('skin', next.tone === 'custom' ? next.hex : next.tone);
      events.emit('skin', { tone: skin.tone, hex: skin.hex, shades: { ...skin.shades } });
    },
  };
  return apply(resolve(settings.get('skin')) ?? resolve(TONES[0].id));
}
