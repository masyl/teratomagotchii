import { BODIES, DETAILS, bodyOf, detailOf } from '../gotchii/model.js';
import { STRINGS } from '../i18n/strings.js';
import { DEFAULT_ENGINE, ENGINE_NAMES, engineFor } from '../render/engine.js';
import { compact, twoHomes } from './compact.js';
import { icon } from './icons.js';
import { sideButtons } from './sides.js';
import { wordsHeld } from './words.js';
import { hairMenu } from './hairMenu.js';
import { conditionMenu } from './conditionMenu.js';
import { thingsAt, wentHome } from './whereabouts.js';

const MODES = ['left', 'right', 'both'];
const SIDES = ['left', 'right'];
const CARE = ['hunger', 'dirt', 'tangle', 'fatigue'];
const LOOKS = ['left', 'front', 'right'];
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
    this.menu = null;
    this.menuBoxes = {};
    /** What is unfolded of the bar of a compact window: 'tools' (the drawer), 'modes' (the three hands), or null. */
    this.shelf = null;
    this.updating = false;
    this.group = this.bindings.bar;
    const bar = this._bar();
    new ResizeObserver(() => root.style.setProperty('--bar', `${bar.offsetHeight}px`)).observe(bar); // the panel starts under it
    root.append(bar, this._actionButton(), this._notice(), wordsHeld(this));
    const turns = sideButtons(this, icon);
    root.append(...turns, wentHome(this));
    for (const turn of turns) twoHomes(turn, bar.querySelector('.aside'));
    for (const place of bar.querySelectorAll('.place')) twoHomes(place, this.near);
    this.group = this.bindings.panel;
    this.panel = this._panel();
    root.append(this.panel);

    // A click must not leave the focus on a control: Space and Tab are the hands' keys.
    root.addEventListener('pointerdown', (e) => e.target.closest('button') && e.preventDefault());
    // (The colour input keeps it while its picker is open.)
    root.addEventListener('click', () => document.activeElement?.type !== 'color' && document.activeElement?.blur());
    // A press elsewhere closes the popover; on the scene it does nothing more (a held thing stays held).
    addEventListener(
      'pointerdown',
      (e) => {
        if (!(this.menu || this.shelf) || e.target.closest('.pop')) return;
        if (e.target.closest({ tools: '.tools, [data-ui="tools"]', modes: '.modes' }[this.shelf] ?? null)) return void (this.menu && this.setMenu(null));
        this.close();
        if (!root.contains(e.target)) e.stopPropagation();
      },
      true,
    );
    // A dismissed colour picker leaves its input focused: the next key takes the focus off it.
    addEventListener('keydown', () => document.activeElement?.type === 'color' && document.activeElement.blur(), true);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => this._key(e));
    addEventListener('resize', () => this.menu && this.setMenu(this.menu)); // (a phone that is turned)
    // The keys 1 2 3 choose a hand too.
    game.events.on('mode', () => this.shelf === 'modes' && this.close());
    // The page's own list is in the drawer: with the key O it opens there too, and once it is closed the drawer goes with it.
    root.addEventListener('beforetoggle', (e) => compact.on && e.newState === 'open' && this.setShelf('tools'), true);
    root.addEventListener('toggle', (e) => e.newState === 'closed' && this.shelf && !this.menu && this.close(), true);
    compact.watch(() => this.close());
    for (const name of ['lang', 'mode', 'vision', 'grab', 'release', 'flip', 'pixel', 'renderer', 'sound', 'radio', 'skin', 'clock']) game.events.on(name, () => this.refresh());
    game.events.on('update', () => ((this.updating = true), this.refresh()));
    this.setDebug(game.settings.get('hud'));
  }

  setDebug(open) {
    this.debugOpen = !!open;
    this.panel.hidden = !this.debugOpen;
    this.refresh();
  }

  /** Open the popover 'place', 'time', 'sound', 'skin', 'render' or 'reset', or null: one at a time. */
  setMenu(id) {
    this.menu = id;
    if (id) this.shelf = compact.on && this.tools.contains(this.menuBoxes[id]) ? 'tools' : null;
    this.refresh();
    if (id || this.shelf === 'tools') this.game.events.emit('bar');
    if (!id) return document.activeElement?.blur();
    // How low it starts, for its height (hud.css).
    const box = this.menuBoxes[id];
    box.style.setProperty('--from', `${Math.round(box.getBoundingClientRect().top)}px`);
    box.scrollTop = 0;
  }

  /** Unfold 'tools' or 'modes' of the bar, one at a time, or null: fold it. Only in a compact window. */
  setShelf(id) {
    this.shelf = compact.on ? id : null;
    this.setMenu(null);
  }

  /** Whatever is open of the bar. */
  close() {
    this.setShelf(null);
  }

  refresh() {
    this._write(this.bindings.bar);
    if (this.debugOpen) this._write(this.bindings.panel);
  }

  update() {
    compact.check();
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

  _row(labelKey, ...children) {
    return el('div.row', {}, this._text('span.name', () => this._t(labelKey)), ...children);
  }

  /** A labelled range; without `set` it only shows its value. */
  _slider(ui, labelKey, { min = 0, max = 1, step = 0.01, get, set }) {
    const input = el('input', { type: 'range', min, max, step, 'data-ui': ui });
    input.disabled = !set;
    this._attr(input, 'aria-label', () => this._t(labelKey));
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
    return this._row(labelKey, input, this._text('output', () => this._t('unit.percent', { n: Math.round(get() * 100) })));
  }

  // --- What the game says ---

  /** What a press of the action button acts on: Gotchii first, else a held thing with an action. */
  _actionTarget() {
    const { controls } = this.game;
    const mine = (side) => (controls.sourceOf(side) === 'player' ? 0 : 1);
    const held = [...SIDES].sort((a, b) => mine(a) - mine(b)).map((side) => controls.holding(side)).filter((it) => it?.onAction);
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
    this._bind(() => this.shelf === 'modes', (open) => modes.classList.toggle('open', open));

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
    const density = this._button(
      'density',
      {
        text: () => this._t('unit.px', { n: game.pipeline.pixel.size }),
        name: () => this._t('text.key', { label: this._pair('pixel.label', this._t('unit.px', { n: game.pipeline.pixel.size })), key: 'P' }),
        onClick: () => game.pipeline.cycleDensity(),
      },
      icon('pixels'),
    );
    const rest = this._button('tools', { name: () => this._t('tools.label'), onClick: () => this.setShelf(this.shelf === 'tools' ? null : 'tools') }, icon('tools'));
    this._attr(rest, 'aria-expanded', () => String(this.shelf === 'tools'));
    /** The row of a compact window (compact.css): what moves into it is there only then (twoHomes). */
    this.near = el('div.near', {}, el('div.aside'));
    this.far = el('div.far', {}, rest);
    this.tools = el('div.tools', {}, el('div.group.time', {}, ...this._place(), this._time(), conditionMenu(this, icon)), el('div.group', {}, vision, lang), el('div.group', {}, density, this._sound(), this._skin(), hairMenu(this, icon), this._render(), this._resets(), game.page.menu()));
    this._bind(() => compact.on && this.shelf !== 'tools', (shut) => (this.tools.hidden = shut));
    return el('div.bar', {}, el('div.hands', {}, modes, lock), this.near, this.far, this.tools);
  }

  /** A button that opens the popover `data-ui="<id>-menu"` under it. */
  _popover(id, { name, children }, ...menu) {
    const button = this._button(id, { name, onClick: () => this.setMenu(this.menu === id ? null : id) }, ...children);
    button.setAttribute('aria-haspopup', 'true');
    this._attr(button, 'aria-expanded', () => String(this.menu === id));
    const box = el('div.menu', { role: 'group', 'data-ui': `${id}-menu` }, ...menu);
    this.menuBoxes[id] = box;
    this._attr(box, 'aria-label', () => this._t(`${id}.label`));
    this._bind(() => this.menu !== id, (closed) => (box.hidden = closed));
    return el('div.pop', {}, button, box);
  }

  /** Two icons of which one shows: the first while `get()` is true. */
  _eitherIcon(get, onName, offName) {
    const [on, off] = [icon(onName), icon(offName)];
    this._bind(get, (yes) => {
      on.toggleAttribute('hidden', !yes);
      off.toggleAttribute('hidden', yes);
    });
    return [on, off];
  }

  /** "6:10 AM" or "6 h 10", after the language. */
  _clockTime(hours, minutes) {
    const h = this._t('time.hours') === '12' ? hours % 12 || 12 : hours;
    return this._t(hours < 12 ? 'time.am' : 'time.pm', { h, mm: String(minutes).padStart(2, '0') });
  }

  /** "Dawn · 6:10 AM". */
  _timeNow() {
    const { clock } = this.game;
    const now = clock.now();
    return this._t('time.now', { period: this._t(`time.${clock.period()}`), time: this._clockTime(now.getHours(), now.getMinutes()) });
  }

  /** The period with the clock time; its menu jumps to one, or goes back to the device's time: the clock alone, nothing comes of it for him. */
  _time() {
    const { clock } = this.game;
    const says = () => this._timeNow();
    const isDark = () => ['night', 'evening'].includes(clock.period());
    const jumps = clock.periods.map(({ id, at }) =>
      this._button(
        `time-${id}`,
        { text: () => this._t(`time.${id}`), pressed: () => clock.period() === id, onClick: () => clock.setTime(...at) },
        this._text('span.at', () => this._clockTime(...at)),
      ),
    );
    return this._popover(
      'time',
      { name: () => this._pair('time.label', says()), children: [...this._eitherIcon(isDark, 'moon', 'sun'), this._text('span.label', says)] },
      this._text('h2', () => this._pair('time.label', says())),
      el('div.periods', {}, ...jumps, this._button('time-device', { text: () => this._t('time.device'), pressed: () => clock.isDevice, onClick: () => clock.reset() })),
    );
  }

  /** Where we are; its menu goes to another place. Nothing while there is only one. */
  _place() {
    const { scenes } = this.game;
    const places = scenes.list();
    if (places.length < 2) return [];
    const says = () => this._t(`scene.${scenes.heading}`);
    const goes = places.map((id) =>
      this._button(`place-${id}`, {
        text: () => this._t(`scene.${id}`),
        pressed: () => scenes.heading === id,
        onClick: () => {
          this.setMenu(null); // it is in the picture
          if (scenes.heading !== id) scenes.goTo(id);
        },
      }),
    );
    goes.forEach((button, i) => button.append(thingsAt(this, places[i])));
    const place = this._popover(
      'place',
      { name: () => this._t('text.key', { label: this._pair('place.label', says()), key: 'G' }), children: [icon('place'), this._text('span.label', says)] },
      this._text('h2', () => this._t('place.label')),
      ...goes,
    );
    place.classList.add('place');
    return [place];
  }

  /** The key: the next place, or the one before. Not from a close-up. */
  _nextPlace(step) {
    const { scenes, closeups } = this.game;
    if (closeups?.current || scenes.list().length < 2) return;
    scenes.next(step);
  }

  _sound() {
    const { sound } = this.game;
    const effects = this._button('sound-effects', { text: () => this._t('sound.effects'), pressed: () => sound.effects, onClick: () => sound.setEffects(!sound.effects) });
    const { radio, footsteps } = sound;
    const steps = this._button('sound-footsteps', { text: () => this._t('sound.footsteps'), pressed: () => footsteps.on, onClick: () => footsteps.toggle() });
    const station = () => this._t(`radio.${radio.station}`);
    const tuner = el(
      'div.tuner.apart',
      {},
      this._button('sound-radio', { text: () => this._t('sound.radio'), pressed: () => radio.on, onClick: () => radio.toggle() }),
      this._button('sound-station', { text: station, name: () => this._t('radio.next', { name: station() }), onClick: () => radio.next() }, icon('next')),
    );
    const on = () => [...sound.active, ...(radio.on ? ['radio'] : []), ...(sound.effects ? ['effects'] : []), ...(footsteps.on ? ['footsteps'] : [])];
    return this._popover(
      'sound',
      {
        name: () => this._pair('sound.label', on().map((id) => this._t(`sound.${id}`)).join(', ') || this._t('sound.none')),
        children: this._eitherIcon(() => on().length > 0, 'sound', 'muted'),
      },
      this._text('h2', () => this._t('sound.label')),
      ...sound.ambiences.map((id) =>
        this._button(`sound-${id}`, { text: () => this._t(`sound.${id}`), pressed: () => sound.isOn(id), onClick: () => sound.toggle(id) }),
      ),
      tuner,
      effects,
      steps,
      this._slider('sound-volume', 'sound.volume', { get: () => sound.volume, set: (v) => sound.setVolume(v) }),
    );
  }

  _skin() {
    const { skin } = this.game;
    const current = el('span.chip');
    this._bind(() => skin.hex, (hex) => (current.style.background = hex));
    const swatches = skin.tones.map(({ id, hex }) => {
      const button = this._button(`skin-${id}`, { name: () => this._t(`skin.${id}`), pressed: () => skin.tone === id, onClick: () => skin.set(id) });
      button.classList.add('swatch');
      button.style.background = hex;
      return button;
    });
    const custom = el('input.swatch', { type: 'color', 'data-ui': 'skin-custom' });
    for (const name of ['title', 'aria-label']) this._attr(custom, name, () => this._t('skin.custom'));
    this._bind(() => skin.hex, (hex) => (custom.value = hex));
    this._bind(() => skin.tone === 'custom', (own) => custom.classList.toggle('on', own));
    custom.addEventListener('input', () => skin.set(custom.value));
    custom.addEventListener('change', () => custom.blur());
    return this._popover(
      'skin',
      { name: () => this._pair('skin.label', this._t(`skin.${skin.tone}`)), children: [current] },
      this._text('h2', () => this._pair('skin.label', this._t(`skin.${skin.tone}`))),
      el('div.swatches', {}, ...swatches),
      el('label.own', {}, this._text('span', () => this._t('skin.custom')), custom),
    );
  }

  /** The buttons of the pixel sizes, small to large, and of the renderers, in the bar's menu and in the debug panel. */
  _densities(ui) {
    const { pipeline } = this.game;
    const sizes = pipeline.steps.map((size, step) => ({ size, step })).sort((a, b) => a.size - b.size);
    return sizes.map(({ size, step }) =>
      this._button(`${ui}-${step + 1}`, {
        text: () => this._t('unit.px', { n: size }),
        pressed: () => pipeline.pixel.step === step,
        onClick: () => pipeline.setDensity(step),
      }),
    );
  }

  _renderers(ui) {
    const { pipeline } = this.game;
    return pipeline.renderers.map((id) =>
      this._button(`${ui}-${id}`, { text: () => this._t(`renderer.${id}`), pressed: () => pipeline.rendererId === id, onClick: () => pipeline.setRenderer(id) }),
    );
  }

  /** What draws the 3D views, here and in the view `real`: another one loads the page anew. */
  _engines(ui) {
    const { page } = this.game;
    return ENGINE_NAMES.map((id) => this._button(`${ui}-${id}`, { text: () => this._t(`engine.${id}`), pressed: () => engineFor(page.get('engine')) === id, onClick: () => page.shared.draw(id) }));
  }

  /** What a choice does, or why it is not the one that draws. */
  _aboutEngine() {
    const chosen = this.game.page.get('engine');
    return this._t(chosen !== DEFAULT_ENGINE && engineFor(chosen) !== chosen ? 'engine.fell' : 'engine.what');
  }

  /** By the canvas itself, not by the setting. */
  _drawnBy() {
    return this._t('engine.draws', { name: this.game.pipeline.renderer.domElement.dataset.engine });
  }

  _render() {
    const { pipeline } = this.game;
    const { stable } = pipeline;
    const now = () => [this._t(`renderer.${pipeline.rendererId}`), this._t('unit.px', { n: pipeline.pixel.size })].join(', ');
    /** A switch that only the stable renderer has. */
    const own = (id, get, set) => {
      const button = this._button(`render-${id}`, { text: () => this._t(`render.${id}`), pressed: get, onClick: () => set(!get()) });
      this._bind(() => pipeline.rendererId !== 'stable', (off) => (button.disabled = off));
      return button;
    };
    const note = this._text('p.note', () => this._t('render.stableOnly'));
    this._bind(() => pipeline.rendererId === 'stable', (yes) => (note.hidden = yes));
    return this._popover(
      'render',
      { name: () => this._pair('render.label', now()), children: [icon('grid')] },
      el('header', {}, this._text('h2', () => this._t('render.label')), this._button('render-close', { name: () => this._t('debug.close'), onClick: () => this.setMenu(null) }, icon('close'))),
      this._text('h2', () => this._t('renderer.label')),
      el('div.choices', {}, ...this._renderers('render')),
      this._text('h2', () => this._t('pixel.label')),
      el('div.choices', {}, ...this._densities('render-density')),
      note,
      own('dither', () => stable.options.dither, (on) => stable.set('dither', on)),
      own('fine', () => stable.options.fine, (on) => stable.set('fine', on)),
      own('texels', () => stable.texels, (on) => stable.setTexels(on)),
      this._button('render-near', { text: () => this._t('near.label'), pressed: () => this.game.settings.get('near'), onClick: () => this.game.near.set(!this.game.near.enabled) }),
      this._text('h2', () => this._t('engine.label')),
      el('div.choices', {}, ...this._engines('render-engine')),
      this._text('p.note', () => this._aboutEngine()),
      ...this._bodies(),
    );
  }

  /** Which body Gotchii is drawn from, how fine, and with how many triangles now; another one loads the page anew. */
  _bodies() {
    const { game } = this;
    const { settings, page } = game;
    const choice = (key, id, now) => this._button(`render-${key}-${id}`, { text: () => this._t(`gotchii.${key}.${id}`), pressed: () => now() === id, onClick: () => now() !== id && page.shared.model(key, id) });
    const fine = el('div.choices', {}, ...Object.keys(DETAILS).map((id) => choice('detail', id, () => detailOf(settings))));
    this._bind(() => bodyOf(settings) !== 'shared', (hidden) => (fine.hidden = hidden));
    let counted = '';
    // (Counted only while somebody looks.)
    const many = () => (counted = this.menu === 'render' ? new Intl.NumberFormat(this._t('time.hours') === '12' ? 'en' : 'fr').format(game.gotchii.triangles ?? 0) : counted);
    return [
      this._text('h2', () => this._t('gotchii.body.label')),
      el('div.choices', {}, ...BODIES.map((id) => choice('body', id, () => bodyOf(settings)))),
      fine,
      this._text('p.note', () => this._t('gotchii.triangles', { n: many() })),
    ];
  }

  _resets() {
    const choice = (id) =>
      this._button(`reset-${id}`, {
        text: () => this._t(`reset.${id}`),
        name: () => this._pair(`reset.${id}`, this._t(`reset.${id}.what`)),
        onClick: () => {
          this.game.reset[id]();
          this.close(); // what changed is under it on a small screen
        },
      });
    return this._popover(
      'reset',
      { name: () => this._t('text.key', { label: this._t('reset.label'), key: 'R' }), children: [icon('reset')] },
      this._text('h2', () => this._t('reset.label')),
      choice('gotchii'),
      choice('scene'),
    );
  }

  _modeButton(mode, ui, ...children) {
    const { game } = this;
    const inBar = ui === `mode-${mode}`;
    const button = this._button(
      ui,
      {
        text: () => this._t(`mode.${mode}`),
        name: () => this._t('text.key', { label: this._t(`mode.${mode}`), key: MODES.indexOf(mode) + 1 }),
        pressed: () => game.controls.effectiveMode === mode,
        onClick: () => {
          // The one hand that shows in a compact bar unfolds the others.
          if (compact.on && inBar && this.shelf !== 'modes') return this.setShelf('modes');
          game.controls.setMode(mode);
          if (this.shelf === 'modes') this.close();
        },
      },
      ...children,
    );
    this._bind(() => !!game.controls.forced, (locked) => (button.disabled = locked));
    if (inBar) this._bind(() => (compact.on ? this.shelf === 'modes' : null), (open) => (open === null ? button.removeAttribute('aria-expanded') : button.setAttribute('aria-expanded', open)));
    return button;
  }

  _actionButton() {
    const { game } = this;
    const button = this._button('action', {
      text: () => (this._actionTarget()?.id === 'gotchii' ? this._flipLabel() : this._t(this._actionTarget()?.actionKey ?? 'action.use')),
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
    const { stable } = game.pipeline;
    const t = (key) => () => this._t(key);

    const section = (titleKey, ...rows) => el('section', {}, this._text('h2', t(titleKey)), ...rows);
    const row = (labelKey, ...children) => this._row(labelKey, ...children);
    const slider = (...args) => this._slider(...args);
    const choices = (...buttons) => el('div.choices', {}, ...buttons);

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
            'debug.skip',
            choices(
              ...Object.entries(SKIPS).map(([id, seconds]) =>
                this._button(`skip-${id}`, { text: t(`debug.skip.${id}`), onClick: () => game.gotchii.pass(seconds) }),
              ),
            ),
          ),
          choices(
            this._button('flip', { text: () => this._flipLabel(), onClick: () => game.gotchii.flip() }),
            this._button('debug-reset', { text: t('debug.reset'), onClick: () => this._reset() }),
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
        ),
        section(
          'pixel.label',
          choices(...this._densities('density')),
        ),
        section(
          'renderer.label',
          choices(...this._renderers('renderer')),
          ...Object.keys(stable.options).map((name) =>
            choices(this._button(`stable-${name}`, { text: t(`stable.${name}`), pressed: () => stable.options[name], onClick: () => stable.set(name, !stable.options[name]) })),
          ),
          this._text('p.note', () => this._drawnBy()),
        ),
        section(
          'stable.texelSize',
          choices(
            ...stable.texelSizes.map((n) =>
              this._button(`texel-${n}`, {
                text: () => this._t('unit.times', { n: n.toLocaleString(game.i18n.lang) }),
                pressed: () => stable.texelSize === n,
                onClick: () => (stable.texelSize = n),
              }),
            ),
          ),
        ),
        section(
          'debug.look',
          choices(...LOOKS.map((look) => this._button(`look-${look}`, { text: t(`debug.look.${look}`), onClick: () => this._look(look) }))),
        ),
        section(
          'debug.placement',
          choices(this._button('grid', { text: t('debug.grid'), pressed: () => game.grid.on, onClick: () => game.grid.set(!game.grid.on) })),
        ),
        this._toTry(section),
        section(
          'debug.clock',
          el(
            'p.clock',
            { 'data-ui': 'clock' },
            this._text('span', () => game.i18n.date(game.clock.now(), { dateStyle: 'full' })),
            this._text('span', () => this._timeNow()),
            this._text('span', () => this._t(game.clock.isDevice ? 'time.device' : 'debug.clock.set')),
          ),
        ),
        section(
          'lang.label',
          choices(
            ...game.i18n.langs.map((id) =>
              this._button(`lang-${id}`, { text: t(`lang.${id}`), pressed: () => game.i18n.lang === id, onClick: () => game.i18n.setLang(id) }),
            ),
          ),
        ),
        section(
          'update.version',
          el('p.version', { 'data-ui': 'version' }, game.updater.version),
          choices(
            this._button('auto-update', { text: t('update.auto'), pressed: () => game.updater.on, onClick: () => game.updater.set(!game.updater.on) }),
          ),
        ),
      ),
    );
  }

  /** The objects whose own place is not built yet: each goes on the desk, or away again. */
  _toTry(section) {
    const { objects } = this.game;
    const list = objects.toTry ?? []; // (the stub has none)
    const here = (id) => objects.toTry.find((it) => it.id === id).here;
    let full = false;
    const note = this._text('p.note', () => (!list.length ? this._t('debug.spawn.none') : full ? this._t('debug.spawn.full') : ''));
    const buttons = list.map(({ id, nameKey }) =>
      this._button(`spawn-${id}`, {
        text: () => this._t(nameKey),
        pressed: () => here(id),
        onClick: () => (here(id) ? ((full = false), objects.unspawn(id)) : (full = !objects.spawn(id))),
      }),
    );
    return section('debug.spawn', el('div.choices.many', {}, ...buttons), note);
  }

  /** Shows for the moment before the game reloads itself. */
  _notice() {
    const node = this._text('p.notice', () => (this.updating ? this._t('update.notice') : ''));
    node.setAttribute('data-ui', 'updating');
    node.setAttribute('role', 'status');
    return node;
  }

  _reset() {
    this.game.gotchii.reset();
    this.game.objects.reset();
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
    else if (e.code === 'KeyP') this.game.pipeline.cycleDensity();
    else if (e.code === 'KeyR') (this.menu === 'reset' ? this.close() : this.setMenu('reset'));
    else if (e.code === 'KeyG') this._nextPlace(e.shiftKey ? -1 : 1);
    else if (e.code === 'Escape') this.close();
    else if (e.code === 'KeyH') this.setDebug(!this.debugOpen);
  }
}
