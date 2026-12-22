import { STRINGS } from '../i18n/strings.js';
import { icon } from './icons.js';

const MODES = ['left', 'right', 'both'];
const SIDES = ['left', 'right'];
const CARE = ['hunger', 'dirt', 'tangle', 'fatigue'];
const LOOKS = ['left', 'front', 'right'];
const SPEEDS = [0, 1, 10, 60];
const SKIPS = { '1m': 60, '5m': 300 };

/** el('div.row', { id: 'x' }, child, …) → element. */
function el(spec, props = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag);
  node.className = classes.join(' ');
  for (const [name, value] of Object.entries(props)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/**
 * The DOM is built once. Everything that changes is a binding: a getter and the place its value
 * goes, written only when the value is new, so a frame costs nothing and never disturbs a click or
 * a drag. `data-ui` names each control for the checks.
 */
export class Hud {
  constructor(game, root) {
    this.game = game;
    this.bindings = { bar: [], panel: [] };
    this.group = this.bindings.bar;
    root.append(this._bar(), this._actionButton());
    this.group = this.bindings.panel;
    this.panel = this._panel();
    root.append(this.panel);

    // A click must not leave the focus on a control: Space and Tab are the hands' keys.
    root.addEventListener('pointerdown', (e) => e.target.closest('button') && e.preventDefault());
    root.addEventListener('click', () => document.activeElement?.blur());
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => this._key(e));
    for (const name of ['lang', 'mode', 'vision', 'grab', 'release', 'flip', 'pixel']) game.events.on(name, () => this.refresh());
    this.setDebug(game.settings.get('hud'));
  }

  setDebug(open) {
    this.debugOpen = !!open;
    this.panel.hidden = !this.debugOpen;
    this.refresh();
  }

  refresh() {
    this._write(this.bindings.bar);
    if (this.debugOpen) this._write(this.bindings.panel);
  }

  update() {
    this.refresh();
  }

  // --- Bindings ---

  _write(bindings) {
    for (const b of bindings) {
      const value = b.get();
      if (value === b.last) continue;
      b.last = value;
      b.put(value);
    }
  }

  _bind(get, put) {
    this.group.push({ get, put, last: undefined });
  }

  /** An element whose text is `get()`. */
  _text(spec, get) {
    const node = el(spec);
    this._bind(get, (v) => (node.textContent = v));
    return node;
  }

  _attr(node, name, get) {
    this._bind(get, (v) => node.setAttribute(name, v));
  }

  _t(key, vars) {
    return this.game.i18n.t(key, vars);
  }

  /** "Label: value", with the language's own punctuation. */
  _pair(labelKey, value) {
    return this._t('text.pair', { label: this._t(labelKey), value });
  }

  _button(ui, { text, name, pressed, onClick }, ...children) {
    const button = el('button', { type: 'button', 'data-ui': ui }, ...children);
    if (text) button.append(this._text('span.label', text));
    if (name) {
      this._attr(button, 'title', name);
      this._attr(button, 'aria-label', name);
    }
    if (pressed) this._attr(button, 'aria-pressed', () => String(pressed()));
    button.addEventListener('click', onClick);
    return button;
  }

  // --- What the game says ---

  /** What a press of the action button acts on: Gotchii first, else a held thing with an action. */
  _actionTarget() {
    const held = SIDES.map((side) => this.game.controls.holding(side)).filter((it) => it?.onAction);
    return held.find((it) => it.id === 'gotchii') ?? held[0] ?? null;
  }

  _flipLabel() {
    return this._t(this.game.gotchii.flipped ? 'action.unflip' : 'action.flip');
  }

  /** Why the mode is locked, '' when it is not. */
  _forcedText() {
    const { forced } = this.game.controls;
    if (!forced) return '';
    const id = forced.reason?.startsWith('grab:') ? forced.reason.slice(5) : null;
    const it = id && this.game.interactables.get(id);
    if (!it) return this._t('mode.locked');
    const inSentence = `held.${id}`;
    return this._t('mode.forced', { name: this._t(inSentence in STRINGS.en ? inSentence : it.nameKey) });
  }

  // --- Always visible ---

  _bar() {
    const { game } = this;
    const modes = el('div.group.modes', { role: 'group' }, ...MODES.map((mode) => this._modeButton(mode, `mode-${mode}`, icon(mode))));
    this._attr(modes, 'aria-label', () => this._t('mode.label'));
    this._bind(() => !!game.controls.forced, (locked) => modes.classList.toggle('locked', locked));

    const lock = el('div.lock', { role: 'status', 'data-ui': 'forced' }, icon('lock'), this._text('span', () => this._forcedText()));
    this._bind(() => !game.controls.forced, (free) => (lock.hidden = free));

    const vision = this._button(
      'vision',
      {
        text: () => this._t(`vision.${game.vision.mode}`),
        name: () => this._t('text.key', { label: this._pair('vision.label', this._t(`vision.${game.vision.mode}`)), key: 'V' }),
        onClick: () => game.vision.cycle(),
      },
      icon('eye'),
    );
    const lang = this._button(
      'lang',
      {
        name: () => this._t('text.key', { label: this._pair('lang.label', this._t(`lang.${game.i18n.lang}`)), key: 'L' }),
        onClick: () => this._nextLang(),
      },
      ...game.i18n.langs.map((id) => {
        const code = el('span.code', {}, id.toUpperCase());
        this._bind(() => game.i18n.lang === id, (on) => code.classList.toggle('on', on));
        return code;
      }),
    );
    return el('div.bar', {}, el('div.hands', {}, modes, lock), el('div.group', {}, vision, lang));
  }

  _modeButton(mode, ui, ...children) {
    const { game } = this;
    const button = this._button(
      ui,
      {
        text: () => this._t(`mode.${mode}`),
        name: () => this._t('text.key', { label: this._t(`mode.${mode}`), key: MODES.indexOf(mode) + 1 }),
        pressed: () => game.controls.effectiveMode === mode,
        onClick: () => game.controls.setMode(mode),
      },
      ...children,
    );
    this._bind(() => !!game.controls.forced, (locked) => (button.disabled = locked));
    return button;
  }

  _actionButton() {
    const { game } = this;
    const button = this._button('action', {
      text: () => (this._actionTarget()?.id === 'gotchii' ? this._flipLabel() : this._t('action.use')),
      onClick: () => game.controls.action(),
    });
    button.classList.add('action');
    this._bind(() => !this._actionTarget(), (none) => (button.hidden = none));
    return button;
  }

  _nextLang() {
    const { i18n } = this.game;
    i18n.setLang(i18n.langs[(i18n.langs.indexOf(i18n.lang) + 1) % i18n.langs.length]);
  }

  // --- Debug panel ---

  _panel() {
    const { game } = this;
    const t = (key) => () => this._t(key);
    const percent = (v) => this._t('unit.percent', { n: Math.round(v * 100) });

    const section = (titleKey, ...rows) => el('section', {}, this._text('h2', t(titleKey)), ...rows);
    const row = (labelKey, ...children) => el('div.row', {}, this._text('span.name', t(labelKey)), ...children);
    const choices = (...buttons) => el('div.choices', {}, ...buttons);

    /** A labelled range; without `set` it only shows its value. */
    const slider = (ui, labelKey, { min = 0, max = 1, step = 0.01, get, set, show = percent }) => {
      const input = el('input', { type: 'range', min, max, step, 'data-ui': ui });
      input.disabled = !set;
      this._attr(input, 'aria-label', t(labelKey));
      let dragging = false;
      input.addEventListener('pointerdown', () => (dragging = true));
      for (const name of ['pointerup', 'pointercancel', 'change', 'blur']) input.addEventListener(name, () => (dragging = false));
      input.addEventListener('change', () => input.blur());
      input.addEventListener('input', () => {
        set(Number(input.value));
        this.refresh();
      });
      // The value under a drag is the player's; the binding catches up when it ends.
      this._bind(
        () => (dragging ? input.value : String(Math.round(get() / step) * step)),
        (v) => {
          if (!dragging) input.value = v;
        },
      );
      return row(labelKey, input, this._text('output', () => show(get())));
    };

    const side = (id) =>
      el(
        'div.side',
        { 'data-ui': `side-${id}` },
        this._text('strong', t(`hand.${id}`)),
        this._text('span', () => this._pair('debug.source', this._t(`source.${game.controls.sourceOf(id)}`))),
        this._text('span', () => {
          const it = game.controls.holding(id);
          return this._pair('debug.holding', this._t(it ? it.nameKey : 'debug.nothing'));
        }),
      );

    const close = this._button('debug-close', { name: () => this._t('text.key', { label: this._t('debug.close'), key: 'H' }), onClick: () => this.setDebug(false) }, icon('close'));

    return el(
      'aside.panel',
      { 'data-ui': 'debug' },
      el('header', {}, this._text('h1', t('debug.title')), close),
      el(
        'div.scroll',
        {},
        section(
          'debug.controls',
          choices(...MODES.map((mode) => this._modeButton(mode, `debug-mode-${mode}`))),
          el('div.sides', {}, ...SIDES.map(side)),
        ),
        section(
          'debug.gotchii',
          el('p', {}, this._text('span', () => this._t(game.gotchii.asleep ? 'gotchii.asleep' : 'gotchii.awake'))),
          ...CARE.map((state) =>
            slider(`care-${state}`, `care.${state}`, { get: () => game.gotchii.care[state], set: (v) => game.gotchii.setCare({ [state]: v }) }),
          ),
          slider('care-wet', 'care.wet', { get: () => game.gotchii.wet, set: (wet) => game.gotchii.setCare({ wet }) }),
          slider('care-grossness', 'care.grossness', { get: () => game.gotchii.grossness }),
          row(
            'debug.speed',
            choices(
              ...SPEEDS.map((n) =>
                this._button(`speed-${n}`, {
                  text: () => this._t('unit.times', { n }),
                  pressed: () => game.gotchii.timeScale === n,
                  onClick: () => (game.gotchii.timeScale = n),
                }),
              ),
            ),
          ),
          row(
            'debug.skip',
            choices(
              ...Object.entries(SKIPS).map(([id, seconds]) =>
                this._button(`skip-${id}`, { text: t(`debug.skip.${id}`), onClick: () => game.gotchii.neglect(seconds) }),
              ),
            ),
          ),
          choices(
            this._button('flip', { text: () => this._flipLabel(), onClick: () => game.gotchii.flip() }),
            this._button('reset', { text: t('debug.reset'), onClick: () => this._reset() }),
          ),
        ),
        section(
          'vision.label',
          el(
            'div.choices.three',
            {},
            ...game.vision.modes.map((mode) =>
              this._button(`vision-${mode}`, {
                text: t(`vision.${mode}`),
                pressed: () => game.vision.mode === mode,
                onClick: () => game.vision.set(mode),
              }),
            ),
          ),
          slider('pixel-hand', 'debug.pixel.hand', {
            min: 1,
            max: 8,
            step: 1,
            get: () => game.pipeline.pixel.hand,
            set: (hand) => game.pipeline.setPixelScale({ hand }),
            show: (n) => this._t('unit.px', { n }),
          }),
          slider('pixel-scene', 'debug.pixel.scene', {
            min: 1,
            max: 6,
            step: 1,
            get: () => game.pipeline.pixel.sceneFactor,
            set: (sceneFactor) => game.pipeline.setPixelScale({ sceneFactor }),
            show: (n) => this._t('unit.times', { n }),
          }),
        ),
        section(
          'debug.look',
          choices(...LOOKS.map((look) => this._button(`look-${look}`, { text: t(`debug.look.${look}`), onClick: () => this._look(look) }))),
        ),
        section(
          'lang.label',
          choices(
            ...game.i18n.langs.map((id) =>
              this._button(`lang-${id}`, { text: t(`lang.${id}`), pressed: () => game.i18n.lang === id, onClick: () => game.i18n.setLang(id) }),
            ),
          ),
        ),
      ),
    );
  }

  _reset() {
    this.game.objects.reset();
    this.game.gotchii.reset();
  }

  async _look(name) {
    try {
      await this.game.scenes.look(name);
    } catch (err) {
      console.warn(`[ttg] look "${name}" failed`, err);
    }
  }

  _key(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyV') this.game.vision.cycle();
    else if (e.code === 'KeyL') this._nextLang();
    else if (e.code === 'KeyH') this.setDebug(!this.debugOpen);
  }
}
