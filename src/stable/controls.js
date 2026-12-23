import { icon } from '../ui/icons.js';

/** The renderer's switch: the bar's button, the key R, and a section of the debug panel (ARCHITECTURE §15). */
export function addRendererControls(game) {
  const { hud, pipeline } = game;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) pipeline.cycleRenderer();
  });
  if (!hud.bindings) return; // the stub HUD shows nothing
  try {
    addToHud(game);
  } catch (err) {
    console.error('[ttg] the renderer has no button', err); // the HUD changed: the key still works
  }
}

function addToHud({ hud, pipeline, events, i18n }) {
  const t = (key, vars) => i18n.t(key, vars);
  const now = () => t(`renderer.${pipeline.rendererId}`);

  hud.group = hud.bindings.bar;
  const button = hud._button(
    'renderer',
    {
      name: () => t('text.key', { label: t('text.pair', { label: t('renderer.label'), value: now() }), key: 'R' }),
      pressed: () => pipeline.rendererId === 'stable',
      onClick: () => pipeline.cycleRenderer(),
    },
    icon('grid'),
  );
  const choices = (className, buttons) => {
    const box = document.createElement('div');
    box.className = className;
    box.append(...buttons);
    return box;
  };
  // A group of its own: on a narrow screen it takes a row under the others and pushes nothing aside.
  document.querySelector('#hud .tools').append(choices('group', [button]));

  hud.group = hud.bindings.panel;
  const { options } = pipeline.stable;
  const section = document.createElement('section');
  section.append(
    hud._text('h2', () => t('renderer.label')),
    choices(
      'choices',
      pipeline.renderers.map((id) =>
        hud._button(`renderer-${id}`, { text: () => t(`renderer.${id}`), pressed: () => pipeline.rendererId === id, onClick: () => pipeline.setRenderer(id) }),
      ),
    ),
    ...Object.keys(options).map((name) =>
      choices('choices', [
        hud._button(`stable-${name}`, { text: () => t(`stable.${name}`), pressed: () => options[name], onClick: () => pipeline.stable.set(name, !options[name]) }),
      ]),
    ),
    hud._text('h2', () => t('stable.texelSize')),
    choices(
      'choices',
      pipeline.stable.texelSizes.map((size) =>
        hud._button(`texel-${size}`, { text: () => t('unit.times', { n: size.toLocaleString(i18n.lang) }), pressed: () => pipeline.stable.texelSize === size, onClick: () => (pipeline.stable.texelSize = size) }),
      ),
    ),
  );
  document.querySelector('#hud [data-ui="density-1"]').closest('section').after(section);
  events.on('renderer', () => hud.refresh());
  hud.refresh();
}
