import './duets.css';
import { h, section } from './dom.js';

/** Tags that flag a duet on its button (docs/TAGS.md, "Flags"). */
const FLAGS = ['rude', 'sensitive'];

/**
 * The "Two hands" panel section: one button per two-hand emote (app.duets.list, src/duets), played
 * by our hand and the helping hand together (app.playDuet). A button is pressed while its duet
 * plays; pressing it again sends both hands home. A flagged duet (`rude`) shows its flag, inked like
 * the pose details' flags. In two-handed mode both hands are yours (the hint says so). Null without
 * duets or a helping hand.
 */
export function duetsSection(app) {
  const duets = app.duets;
  if (!duets || !app.helpingHand) return null;

  const toggle = (id) => {
    if (duets.playing === id) app.stopDuet();
    else app.playDuet(id).catch((error) => console.error(error));
  };
  const buttons = duets.list.map((duet) => {
    const flag = FLAGS.find((tag) => duet.tags?.includes(tag));
    return h(
      'button',
      {
        type: 'button',
        class: 'bb-duet',
        dataset: { duet: duet.id },
        'aria-pressed': 'false',
        title: duet.description ?? duet.label,
        onclick: () => toggle(duet.id),
      },
      h('span', { class: 'bb-duet-label' }, duet.label),
      flag ? h('span', { class: 'bb-duet-flag' }, flag) : null,
    );
  });

  const sync = () => {
    const playing = duets.playing;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.duet === playing));
  };
  app.on('duet', ({ phase }) => {
    if (phase === 'start' || phase === 'end') sync();
  });
  sync();

  const el = section(
    'Two hands',
    { hint: 'with the helping hand', className: 'bb-duets-sec' },
    h('div', { class: 'bb-duets', role: 'group', 'aria-label': 'Two-hand emotes' }, buttons),
  );
  const hint = el.querySelector('.bb-sec-head .bb-hint');
  const showMode = () => (hint.textContent = app.settings.twoHanded === true ? 'with both your hands' : 'with the helping hand');
  app.on('settings', ({ key }) => {
    if (key === 'twoHanded') showMode();
  });
  showMode();
  return el;
}
