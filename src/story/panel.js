import { el } from './window.js';

/**
 * The test panel of the acts (docs/STORY.md part 9.5): the last section of the debug panel. It reads and changes the story through
 * its door only (`game.story`), and the time of day through `game.clock`. A block is made again only when what it shows is new,
 * so that a press is never lost. Reasons and sentences come from the story, in its own words.
 */

/** What a rule waits for depends on the world, which tells nobody: looked at again this often, s. */
const EVERY = 0.25;

export function createPanel(game, story) {
  const { i18n, clock } = game;
  const host = document.querySelector('#hud [data-ui="debug"] .scroll');
  if (!host) return { update() {}, refresh() {} }; // the HUD's stub has no panel
  const t = (key, vars) => i18n.t(key, vars);
  const root = el('section', 'story-panel', 'story-panel');
  host.append(root);
  const blocks = [];
  let refused = '';

  /** get() → plain data; draw(data) → nodes. */
  function block(ui, titleKey, get, draw) {
    const node = el('div', 'story-panel-block', `panel-block-${ui}`);
    root.append(node);
    let last;
    blocks.push(() => {
      const data = get();
      const now = JSON.stringify([data, i18n.lang]);
      if (now === last) return;
      last = now;
      const title = el('h2', '');
      title.textContent = t(titleKey);
      node.replaceChildren(title, ...draw(data));
    });
  }
  function text(content, ui) {
    const node = el('p', '', ui);
    node.textContent = content;
    return node;
  }
  function button(ui, label, onClick, { pressed, disabled = false, data = {} } = {}) {
    const node = el('button', '', ui);
    node.textContent = label;
    node.disabled = disabled;
    Object.assign(node.dataset, data);
    if (pressed !== undefined) node.setAttribute('aria-pressed', String(pressed));
    node.addEventListener('click', () => {
      const answer = onClick();
      refused = answer?.ok === false ? answer.why ?? answer.refused.map(({ why }) => why).join(' ') : '';
      refresh();
    });
    return node;
  }
  function choices(...buttons) {
    const node = el('div', 'choices many');
    node.append(...buttons);
    return node;
  }

  block('act', 'panel.act', story.act, ({ phase, story: name, beats }) => [
    text(t(`panel.phase.${phase}`, { name }), 'panel-phase'),
    ...(beats.length ? [choices(...beats.map((beat) => button('panel-tick', `${beat.done ? '[x]' : '[ ]'} ${beat.text || beat.name}`, () => story.tick(beat.name, !beat.done), { pressed: beat.done, data: { beat: beat.name } })))] : []),
    choices(
      button('panel-resolve', t('panel.resolve'), story.resolve, { disabled: phase !== 'stage' }),
      button('panel-end', t('story.endAct'), story.endAct, { disabled: phase !== 'epilogue' }),
      button('panel-give-up', t('story.giveUp'), story.giveUp, { disabled: phase !== 'stage' }),
    ),
  ]);
  block('begin', 'panel.begin', () => [story.stories(), story.act().phase], ([stories, phase]) =>
    stories.length
      ? [
          choices(
            ...stories.map(({ name, text: title, plays }) =>
              button('panel-begin', t(plays ? 'panel.plays' : 'panel.notPlayed', { name: title || name, n: plays }), () => story.begin(name), { disabled: phase !== 'open', data: { story: name } }),
            ),
          ),
        ]
      : [text(t('panel.noStory'))],
  );
  block('time', 'panel.time', clock.period, (period) => [
    choices(...clock.periods.map(({ id, at }) => button(`panel-time-${id}`, t(`time.${id}`), () => clock.setTime(...at), { pressed: period === id })), button('panel-next', t('panel.next'), story.nextPeriod)),
  ]);
  block('back', 'panel.back', () => null, () => [
    choices(button('panel-back-act', t('panel.back.act'), () => story.rollback('act')), button('panel-back-line', t('panel.back.line'), () => story.rollback('line'))),
  ]);
  block('reset', 'panel.reset', () => null, () => [
    choices(
      button('panel-reset-played', t('panel.reset.played'), () => story.reset('played')),
      button('panel-reset-session', t('panel.reset.session'), () => story.reset('session')),
      button('panel-reset-story', t('panel.reset.story'), () => story.load('')),
      ...Object.entries(story.texts).map(([name, content]) => button('panel-load', t('panel.load', { name }), () => story.load(content), { data: { load: name } })),
    ),
  ]);
  const note = text('', 'panel-refused');
  note.className = 'note';
  root.append(note);
  block('why', 'panel.why', () => story.why(), (list) =>
    list.length
      ? list.map(({ name, kind, ok, because, missing }) => {
          const reasons = [because && because !== 'when' && t(`panel.why.${because}`), missing && t('panel.why.when', { what: missing }), ok && t('panel.why.ok')].filter(Boolean);
          const node = text(t('text.pair', { label: `${name} (${t(`panel.kind.${kind}`)})`, value: reasons.join(' · ') }), 'panel-why-one');
          node.dataset.rule = name;
          node.classList.toggle('on', ok);
          return node;
        })
      : [text(t('panel.why.none'))],
  );
  block('layers', 'panel.layers', story.layers, (layers) =>
    [...layers].reverse().map(({ name, on, language, sentences, kind }) => {
      const label = t('panel.layer', { name: language ? `${name} (${language})` : name, n: sentences });
      return kind === 'story' ? choices(button('panel-layer', label, () => story.tell(`${name} is ${on ? 'Off' : 'On'}.`), { pressed: on, data: { layer: name } })) : text(label);
    }),
  );

  function refresh() {
    for (const draw of blocks) draw();
    note.textContent = refused;
  }

  let queued = false;
  /** Once what is happening in the story is over. */
  function soon() {
    if (queued || !game.hud.debugOpen) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      refresh();
    });
  }
  for (const name of ['lang', 'clock', 'scene']) game.events.on(name, soon);

  let left = 0;
  return {
    refresh: soon,
    update(dt) {
      if (!game.hud.debugOpen) return void (left = 0);
      left -= dt;
      if (left > 0) return;
      left = EVERY;
      refresh();
    },
  };
}
