import { SHAPES } from '../../body/first/index.js';
import { LIMITS } from '../../body/index.js';
import { addPart, addStroke, kindsToAdd, twicePart, withFeel, withMoles, withPart, withStroke, withSurface, withoutPart, withoutStroke } from './edit.js';
import { feelFields, fleshFields, moleFields, partFields, strokeFields, surfaceFields } from './fields.js';
import { GROUNDS, LIT, PPI, PRESETS, SWITCHES, THREE_STEPS, detailFields, moodFields, nameOf } from './stage.js';
import { LONGEST } from './store.js';

/** The panel of the editor: groups that fold, made from the table (fields.js). It holds nothing of him: what he is, is asked, and what is done is told to `edit`. */

/** In this order, at the bottom of "Start from" his own. */
const STARTS = ['slumps', 'round', 'rises', 'spreads'];

export function make(tag, { text, on = {}, ...rest } = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, given] of Object.entries(rest)) if (given !== false && given !== undefined) node.setAttribute(name, given === true ? '' : given);
  if (text !== undefined) node.textContent = text;
  for (const [type, fn] of Object.entries(on)) node.addEventListener(type, fn);
  node.append(...children);
  return node;
}

/** How a number is written: with as many digits as its step has. */
const written = (value, step) => String(Number(value.toFixed(step % 1 ? 2 : 0)));

/**
 * now(): { recipe, base, from, saved: [{ name, recipe }], refused: { key, why } | null, held: the key of the row whose slider is held, turn: of the camera, canUndo, canRedo }.
 * game: { use, back }: of the game; now() has { body: `state.body`, isUsed } too.
 * look(change of stage.js, { isDragged }): how he is looked at; now() has { stage, stageBase, drawn: { ms, triangles, hairs, size, isReal, pixels: { triangles, size } | null } }; poke(); tones: [{ id, hex }].
 * edit(change: recipe → recipe, { key: of the row, isDragged }); start(name, its recipe); names: { save, rename, remove }; undo, redo, reset; folded(keys that are open).
 * choosing(id | null): a part was chosen, or none any more; marking(i | null): a stroke.
 * → { element, draw(), choose(id | null): the same from outside: its rows are there, isTimed }
 */
export function createPanel({ say, now, edit, start, names, game, look, poke, tones, undo, redo, reset, open, folded, choosing, marking }) {
  const button = (ui, text, press, more = {}) => make('button', { type: 'button', 'data-ui': ui, text, on: { click: press }, ...more });
  const chosen = { parts: null, hair: null, stroke: null, mole: null };
  /** A name that is being given, or a deletion that is asked about: { what: 'rename' | 'delete', name }. */
  let asks = null;
  let typed = '';

  // ─── One field ───
  const OF_HIM = { is: () => now().recipe, was: () => now().base, change: (fn, how) => edit(fn, how) };
  /** How he is looked at is changed as he is, but is no step to go back to. */
  const LOOKED = { is: () => now().stage, was: () => now().stageBase, change: (fn, how) => look(fn(now().stage), how) };
  /** at: the row's own name. read(recipe) → what the field is of; write(recipe, change of that) → recipe. of: the recipe, or the stage. */
  function row(at, field, { read, write, of: source = OF_HIM }) {
    const title = say(`editor.field.${field.name}`);
    const label = title.startsWith('editor.') ? field.key : title;
    const key = `${at}.${field.name}`;
    const put = (value, isDragged = false) => source.change((all) => write(all, (of) => field.set(of, value)), { key, isDragged });
    const was = () => {
      const of = read(source.was());
      return of && (!field.when || field.when(of)) ? field.get(of) : undefined;
    };
    const no = make('p', { class: 'no', role: 'status' });
    const back = button(`editor-back-${key}`, '↺', () => put(was()), { class: 'back', title: say('editor.back'), 'aria-label': `${label}: ${say('editor.back')}` });
    const head = make('label', {}, [make('span', { text: label }), make('small', { text: field.raw ?? field.key })]);
    let inputs;
    if (field.words) {
      const select = make('select', { 'aria-label': label, on: { change: () => (put(select.value), select.blur()) } }, field.words.map((word) => {
        const name = say(`editor.word.${word}`);
        return make('option', { value: word, text: name.startsWith('editor.') ? word : name });
      }));
      inputs = [select];
    } else {
      const slider = make('input', { type: 'range', min: field.from, max: field.to, step: field.step, 'aria-label': label });
      const number = make('input', { type: 'number', min: field.from, max: field.to, step: 'any', inputmode: 'decimal', 'aria-label': `${label}${field.unit ? `, ${field.unit}` : ''}`, title: field.unit });
      slider.addEventListener('input', () => {
        number.value = written(Number(slider.value), field.step);
        put(Number(slider.value), true);
      });
      slider.addEventListener('change', () => {
        put(Number(slider.value));
        slider.blur();
      });
      number.addEventListener('change', () => {
        const value = Number(number.value);
        if (number.value !== '' && Number.isFinite(value)) put(Math.min(field.to, Math.max(field.from, value)));
        else draw();
        number.blur();
      });
      number.addEventListener('keydown', (event) => event.key === 'Enter' && number.blur());
      inputs = [slider, number];
    }
    const node = make('div', { class: 'row', 'data-ui': `editor-row-${key}` }, [head, ...inputs, back, no]);
    return {
      node,
      draw() {
        const of = read(source.is());
        if (!of) return;
        node.hidden = Boolean(field.when && !field.when(of));
        const value = field.get(of);
        const told = value ?? field.none;
        node.toggleAttribute('data-unset', value === undefined || value === null);
        if (field.words) inputs[0].value = told ?? '';
        else {
          const [slider, number] = inputs;
          const isHeld = now().held === key;
          if (!isHeld) slider.value = told ?? (field.from + field.to) / 2;
          if (!isHeld && document.activeElement !== number) number.value = told === null ? '' : written(told, field.step);
          number.placeholder = '–';
        }
        const first = was();
        back.disabled = first === value || (first === undefined && value === field.none);
        const { refused } = now();
        no.textContent = refused?.key === key ? say(`editor.no.${refused.why}`) : '';
      },
    };
  }

  // ─── Groups: each is built again when `of()` says another word, and only drawn when it says the same ───
  const groups = [];
  function group(key, { of = () => '', build }) {
    const inside = make('div');
    const title = make('summary');
    const node = make('details', { 'data-ui': `editor-${key}`, open: open.includes(key) }, [title, inside]);
    node.addEventListener('toggle', () => {
      folded(groups.filter((one) => one.node.open).map((one) => one.key));
      one.draw();
    });
    title.addEventListener('click', () => setTimeout(() => title.blur()));
    let [last, rows] = [null, []];
    const one = {
      key, node,
      draw() {
        title.textContent = say(`editor.group.${key}`);
        if (!node.open) return;
        const word = `${say('editor.title')} ${of()}`;
        // Not under a hand that holds one of its sliders.
        if (word !== last && !(now().held && rows.length)) {
          last = word;
          rows = [];
          inside.replaceChildren(...build((...given) => {
            const made = row(...given);
            rows.push(made);
            return made.node;
          }));
        }
        for (const each of rows) each.draw();
      },
      anew() {
        last = null;
        one.draw();
      },
    };
    groups.push(one);
    return one;
  }
  const chips = (list) => make('div', { class: 'chips' }, list);
  const heading = (key) => make('h3', { text: say(key) });

  const who = group('who', {
    of: () => JSON.stringify([now().isUsed, now().body?.version, now().body?.name, now().from, now().saved.map(({ name }) => name), asks, now().recipe.seed]),
    build() {
      const { from, saved, recipe, body, isUsed } = now();
      const field = make('input', { type: 'text', maxlength: LONGEST, placeholder: say('editor.name'), 'aria-label': say('editor.name'), 'data-ui': 'editor-name', on: { input: () => { typed = field.value; told(); } } });
      const save = button('editor-save', '', () => names.save(typed.trim()) && ((typed = ''), field.blur(), who.anew()));
      const told = () => {
        save.disabled = !typed.trim();
        save.textContent = say(saved.some(({ name }) => name === typed.trim()) ? 'editor.save.over' : 'editor.save');
      };
      field.value = typed;
      field.addEventListener('keydown', (event) => event.key === 'Enter' && save.click());
      told();
      const one = ({ name, recipe: its }) => {
        if (asks?.name === name && asks.what === 'delete') return make('div', { class: 'one' }, [make('span', { text: say('editor.delete.sure', { name }) }), button('editor-delete-yes', say('editor.yes'), () => ((asks = null), names.remove(name))), button('editor-delete-no', say('editor.no'), () => ((asks = null), draw()))]);
        if (asks?.name === name) {
          const other = make('input', { type: 'text', maxlength: LONGEST, value: name, 'aria-label': say('editor.name'), 'data-ui': 'editor-rename-to' });
          const done = () => names.rename(name, other.value.trim()) && ((asks = null), draw());
          other.addEventListener('keydown', (event) => event.key === 'Enter' && done());
          setTimeout(() => other.select());
          return make('div', { class: 'one' }, [other, button('editor-rename-done', say('editor.done'), done)]);
        }
        return make('div', { class: 'one' }, [
          button('editor-mine', name, () => start(name, its), { 'aria-pressed': String(from === name) }),
          button('editor-rename', '✎', () => ((asks = { what: 'rename', name }), draw()), { title: say('editor.rename'), 'aria-label': `${say('editor.rename')}: ${name}` }),
          button('editor-delete', '✕', () => ((asks = { what: 'delete', name }), draw()), { title: say('editor.delete'), 'aria-label': `${say('editor.delete')}: ${name}` }),
        ]);
      };
      return [
        heading('editor.from'),
        chips(STARTS.map((name) => button(`editor-start-${name}`, say(`editor.shape.${name}`), () => start(`first:${name}`, SHAPES[name]), { 'aria-pressed': String(from === `first:${name}`) }))),
        heading('editor.saved'), ...(saved.length ? saved.map(one) : [make('p', { class: 'note', text: say('editor.saved.none') })]),
        chips([field, save]),
        heading('editor.game'),
        make('p', { class: 'note', 'data-ui': 'editor-in-game', text: say(body ? 'editor.game.now' : 'editor.game.none', { name: body?.name ?? say('editor.game.unnamed') }) }),
        chips([button('editor-use', say(isUsed ? 'editor.used' : 'editor.use'), game.use, { disabled: isUsed }), ...(body ? [button('editor-use-back', say('editor.use.back'), game.back)] : [])]),
        make('h3', {}, [`${say('editor.seed')} `, make('small', { text: `seed ${recipe.seed}` })]),
        chips([button('editor-seed', say('editor.seed.new'), () => edit((all) => ({ ...all, seed: Math.floor(Math.random() * 1e6) })))]),
      ];
    },
  });

  group('flesh', {
    of: () => JSON.stringify([now().recipe.flesh.strokes.map((one) => one.do), chosen.stroke]),
    build(line) {
      const { strokes } = now().recipe.flesh;
      if (chosen.stroke >= strokes.length) chosen.stroke = null;
      const i = chosen.stroke;
      const flesh = { read: ({ flesh: of }) => of, write: (recipe, change) => ({ ...recipe, flesh: change(recipe.flesh) }) };
      const one = { read: ({ flesh: of }) => of.strokes[i], write: (recipe, change) => withStroke(recipe, i, change) };
      const add = (what) => {
        const { recipe, i: at } = addStroke(now().recipe, what, now().turn);
        chosen.stroke = at;
        edit(() => recipe);
        marking(at);
      };
      return [
        ...fleshFields.map((field) => line('flesh', field, flesh)),
        heading('editor.strokes'),
        chips(strokes.map((stroke, k) => button(`editor-stroke-${k}`, `${k + 1} ${say(`editor.kind.${stroke.do}`)}`, () => (marking((chosen.stroke = k === i ? null : k)), draw()), { 'aria-pressed': String(k === i) }))),
        chips([...['pull', 'press', 'turn'].map((what) => button(`editor-add-${what}`, `+ ${say(`editor.kind.${what}`)}`, () => add(what))), ...(i === null ? [] : [button('editor-remove-stroke', say('editor.remove'), () => (marking((chosen.stroke = null)), edit((recipe) => withoutStroke(recipe, i))))])]),
        ...(i === null ? [] : strokeFields(strokes[i]).map((field) => line(`stroke-${i}`, field, one))),
      ];
    },
  });

  /** The parts, or only his hair. */
  const partsGroup = (key, isMine, kinds) => {
    const mine = () => now().recipe.parts.filter(isMine);
    group(key, {
      of: () => JSON.stringify([mine().map(({ id, kind }) => [id, kind]), chosen[key]]),
      build(line) {
        const all = mine();
        const part = all.find(({ id }) => id === chosen[key]) ?? null;
        const take = (id) => {
          chosen[key] = id;
          choosing(id);
        };
        const taken = (made) => {
          if (!made) return;
          chosen[key] = made.id;
          edit(() => made.recipe);
          choosing(made.id);
        };
        const isFull = now().recipe.parts.length >= LIMITS.parts;
        const count = {};
        const nameOf = ({ kind }) => {
          count[kind] = (count[kind] ?? 0) + 1;
          return `${say(`editor.kind.${kind}`)}${all.filter((one) => one.kind === kind).length > 1 ? ` ${count[kind]}` : ''}`;
        };
        return [
          chips(all.map((one) => button(`editor-part-${one.id}`, nameOf(one), () => (take(one === part ? null : one.id), draw()), { 'aria-pressed': String(one === part), title: one.id }))),
          ...(isFull ? [make('p', { class: 'note', text: say('editor.full') })] : []),
          ...(part ? [chips([
            button('editor-twice', say('editor.twice'), () => taken(twicePart(now().recipe, part.id, now().turn)), { disabled: isFull }),
            button('editor-remove', say('editor.remove'), () => (take(null), edit((recipe) => withoutPart(recipe, part.id)))),
          ]), ...partFields(part).map((field) => line(part.id, field, { read: ({ parts }) => parts.find(({ id }) => id === part.id), write: (recipe, change) => withPart(recipe, part.id, change) }))] : []),
          heading('editor.add'),
          chips(kinds.map((kind) => button(`editor-add-${kind}`, `+ ${say(`editor.kind.${kind}`)}`, () => taken(addPart(now().recipe, kind, now().turn)), { disabled: isFull }))),
        ];
      },
    });
  };
  partsGroup('parts', ({ kind }) => kind !== 'hair', kindsToAdd);
  partsGroup('hair', ({ kind }) => kind === 'hair', ['hair']);

  group('surface', {
    of: () => JSON.stringify([now().recipe.surface?.moles?.length ?? 0, chosen.mole]),
    build(line) {
      const moles = now().recipe.surface?.moles ?? [];
      if (chosen.mole >= moles.length) chosen.mole = null;
      const i = chosen.mole;
      const add = () => {
        chosen.mole = moles.length;
        edit((recipe) => withMoles(recipe, (all) => [...all, [Math.round(((now().turn + 540 + 40 * (Math.random() - 0.5)) % 360) - 180), Math.round(5 + 35 * Math.random()), 0.15]]));
      };
      return [
        ...surfaceFields.map((field) => line('surface', field, { read: ({ surface }) => surface ?? {}, write: withSurface })),
        heading('editor.moles'),
        chips([...moles.map((_, k) => button(`editor-mole-${k}`, String(k + 1), () => ((chosen.mole = k === i ? null : k), draw()), { 'aria-pressed': String(k === i) })), button('editor-add-mole', `+ ${say('editor.kind.mole')}`, add, { disabled: moles.length >= LIMITS.moles })]),
        ...(i === null ? [] : [chips([button('editor-remove-mole', say('editor.remove'), () => ((chosen.mole = null), edit((recipe) => withMoles(recipe, (all) => all.filter((_, k) => k !== i)))))]), ...moleFields.map((field) => line(`mole-${i}`, field, { read: ({ surface }) => surface?.moles?.[i], write: (recipe, change) => withMoles(recipe, (all) => all.map((one, k) => (k === i ? change(one) : one))) }))]),
      ];
    },
  });

  /** Of the stage: buttons of which one is chosen, or that are on or off. */
  const one = (key, values, name, more = () => ({})) => chips(values.map((value) => button(`editor-${key}-${String(value).replace('#', '')}`, name(value), () => look({ [key]: value }), { 'aria-pressed': String(now().stage[key] === value), ...more(value) })));
  const onOff = (key, isOn, change) => button(`editor-${key}`, say(`editor.stage.${key}`), change, { 'aria-pressed': String(isOn) });
  const flip = (key) => onOff(key, now().stage[key], () => look({ [key]: !now().stage[key] }));
  const whole = { read: (stage) => stage, write: (stage, change) => change(stage), of: LOOKED };
  const swatch = (hex) => ({ class: 'swatch', style: `--of: ${hex}`, 'aria-label': hex, title: hex });
  const picked = (key, value) => make('input', { type: 'color', value, 'data-ui': `editor-${key}-own`, 'aria-label': say('editor.stage.own'), title: say('editor.stage.own'), on: { change: ({ target }) => look({ [key]: target.value }) } });

  group('mood', {
    of: () => JSON.stringify([now().stage.asleep, now().stage.inside]),
    build: (line) => [
      make('p', { class: 'note', text: say('editor.stage.only') }),
      ...moodFields.map((field) => line('stage', field, whole)),
      chips([flip('asleep'), flip('inside')]),
      make('p', { class: 'note', text: say('editor.stage.hunger') }),
    ],
  });
  group('feel', {
    build: (line) => [
      chips([button('editor-poke', say('editor.poke'), poke)]),
      ...feelFields.map((field) => line('feel', field, { read: ({ feel }) => feel ?? {}, write: withFeel })),
    ],
  });
  group('light', {
    of: () => JSON.stringify([now().stage.light, now().stage.ground, now().stage.tone]),
    build() {
      const { ground, tone } = now().stage;
      return [
        heading('editor.stage.light'), one('light', LIT, (name) => say(`editor.light.${name}`)),
        heading('editor.stage.ground'), one('ground', GROUNDS, () => '', swatch), chips([picked('ground', ground)]),
        heading('editor.stage.tone'),
        chips([button('editor-tone-game', say('editor.stage.tone.game'), () => look({ tone: null }), { 'aria-pressed': String(tone === null) }), ...tones.map(({ id, hex }) => button(`editor-tone-${id}`, '', () => look({ tone: hex }), { 'aria-pressed': String(tone === hex), ...swatch(hex) })), picked('tone', tone ?? tones[0].hex)]),
      ];
    },
  });
  /** What the picture is made of now, and how long one takes. */
  const drawn = make('p', { class: 'note', 'data-ui': 'editor-drawn' });
  const detail = group('detail', {
    of: () => JSON.stringify([now().stage.graphics, now().stage.wire]),
    build(line) {
      const { graphics } = now().stage;
      const steps = (key, values, name) => chips(values.map((value) => button(`editor-${key}-${value}`, name(value), () => look({ graphics: { ...graphics, [key]: value } }), { 'aria-pressed': String(graphics[key] === value) })));
      const named = (value) => say(`editor.step.${value}`);
      return [
        drawn,
        heading('editor.stage.graphics'),
        chips(Object.keys(PRESETS).map((name) => button(`editor-graphics-${name}`, named(name), () => look({ graphics: PRESETS[name], triangles: null, hairs: null }), { 'aria-pressed': String(nameOf(graphics) === name) }))),
        heading('editor.stage.models'), steps('models', THREE_STEPS, named),
        ...detailFields.map((field) => line('stage', field, whole)),
        heading('editor.stage.textures'), steps('textures', THREE_STEPS, named),
        heading('editor.stage.ppi'), steps('ppi', PPI, (value) => (value === 'screen' ? named('screen') : String(value))),
        heading('editor.stage.more'),
        chips([flip('wire'), ...SWITCHES.filter((key) => ['shadows', 'soft', 'flesh', 'hair', 'edges'].includes(key)).map((key) => onOff(`on-${key}`, graphics[key], () => look({ graphics: { ...graphics, [key]: !graphics[key] } })))]),
      ];
    },
  });

  const title = make('h2');
  const [undoer, redoer, resetter] = [button('editor-undo', '', undo), button('editor-redo', '', redo), button('editor-reset', '', reset)];
  const told = make('p', { class: 'told', role: 'status', 'data-ui': 'editor-told' });
  const all = make('div', { class: 'all' }, groups.map(({ node }) => node));
  const element = make('section', { class: 'panel', 'data-ui': 'editor-panel' }, [make('header', {}, [title, undoer, redoer, resetter]), told, all]);
  // A press leaves the keys where they were.
  element.addEventListener('click', ({ target }) => target.closest('button')?.blur());

  function draw() {
    const { canUndo, canRedo, isChanged, name, note, refused } = now();
    title.textContent = say('editor.title');
    undoer.textContent = say('editor.undo');
    redoer.textContent = say('editor.redo');
    undoer.disabled = !canUndo;
    redoer.disabled = !canRedo;
    resetter.textContent = say('editor.reset');
    resetter.title = say('editor.reset.what', { name });
    resetter.disabled = !isChanged;
    // What is refused is said at its slider; what has none, here.
    told.textContent = note ?? (refused && !refused.key ? say(`editor.no.${refused.why}`) : '');
    for (const each of groups) each.draw();
    const { ms, triangles, hairs, size, isReal, pixels } = now().drawn;
    drawn.textContent = !triangles ? '' : [
      isReal && say('editor.drawn', { ms: ms === null ? '–' : ms.toFixed(1), triangles, hairs, size: size.join(' × ') }),
      pixels && say('editor.drawn.pixels', { triangles: pixels.triangles, size: pixels.size.join(' × ') }),
    ].filter(Boolean).join('\n');
  }
  function choose(id) {
    const part = now().recipe.parts.find((one) => one.id === id);
    const key = part?.kind === 'hair' ? 'hair' : 'parts';
    if (part && chosen[key] === id) return;
    if (part) chosen[key] = id;
    else chosen.parts = chosen.hair = null;
    draw();
    if (!part) return;
    const { node } = groups.find((one) => one.key === key);
    node.open = true;
    draw();
    all.scrollTop = node.offsetTop - all.offsetTop;
  }
  return { element, draw, choose, set stroke(i) { chosen.stroke = i; }, get isTimed() { return detail.node.open; } };
}
