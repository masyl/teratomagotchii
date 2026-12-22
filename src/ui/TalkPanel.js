import './helper.css';
import { h, nextId, rangeField, section, toggleField } from './dom.js';
import { MAX_LINE } from '../anim/HelpingHand.js';
import { EYE_PLACES, EYE_TUNING, PUPIL_MODES, eyeOptions } from '../anim/GooglyEyes.js';
import { WPM } from '../anim/wordTimeline.js';
import { poseLabel } from './labels.js';

/** Preset lines: a label and the line (a function of the app for the live ones). */
const PRESETS = [
  {
    label: 'Read the pose',
    line: (app) => {
      // The pose on the stage: a capture or the live camera pose is not registered under its id.
      const pose = app.poseController?.pose ?? app.getPose(app.settings.pose);
      return `${poseLabel(pose)}. ${pose.description ?? ''}`.trim();
    },
  },
  { label: 'Say hello', line: () => "Hi! I'm your helping hand. Point at anything, and I'll tag along." },
  { label: 'A tip', line: () => 'Tip: press B for bye bye, S to shake it off, or Esc to go all floppy.' },
];

/**
 * The "Talk" panel section: a line to say (text area, Ctrl/⌘ + Enter says it), "Say it" and "Stop",
 * preset lines (the current pose's name and description, a hello, a tip) said at once, the reading
 * speed (settings.talkWpm, words per minute; a line being read speeds up or slows down where it
 * is), and the googly eyes: their switch (settings.googlyEyes) and, under it, their options
 * (eyesGroup: where they sit, the pupils, the fine-tuning), dimmed while they are off. The helping
 * hand reads it in its speech bubble (app.helpingHand.say). In two-handed mode both hands are yours
 * and nobody talks: the section is disabled, with a hint. Null without a helping hand.
 */
export function talkSection(app) {
  const helper = app.helpingHand;
  if (!helper) return null;

  const textId = nextId('talk');
  const text = h('textarea', {
    id: textId,
    class: 'bb-talk-text',
    rows: 3,
    maxlength: String(MAX_LINE),
    placeholder: 'Something for the helping hand to say…',
    spellcheck: 'true',
  });
  text.value = "Hi! I'm your helping hand. Point at anything, and I'll tag along.";
  const say = (line) => {
    helper.say(line);
  };
  const sayButton = h('button', { type: 'button', class: 'bb-btn bb-btn--ink', onclick: () => say(text.value) }, 'Say it');
  const stopButton = h('button', { type: 'button', class: 'bb-btn', disabled: true, onclick: () => helper.hush() }, 'Stop');
  text.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      say(text.value);
    }
  });

  const presets = PRESETS.map(({ label, line }) =>
    h(
      'button',
      {
        type: 'button',
        class: 'bb-btn bb-talk-preset',
        onclick: () => {
          text.value = line(app);
          say(text.value);
        },
      },
      label,
    ),
  );

  const speed = rangeField({
    label: 'Reading',
    min: WPM.min,
    max: WPM.max,
    step: 10,
    value: app.settings.talkWpm ?? WPM.default,
    format: (v) => `${v} wpm`,
    oninput: (v) => app.setSetting('talkWpm', v),
  });

  // Googly eyes on the beak while it talks (settings.googlyEyes, remembered per viewer).
  const eyes = toggleField({
    label: 'Googly eyes',
    wide: true,
    checked: app.settings.googlyEyes !== false,
    onchange: (v) => {
      app.setSetting('googlyEyes', v);
      if (v) helper.previewEyes();
    },
  });
  const eyeOptionsGroup = eyesGroup(app, helper);

  const note = h('p', { class: 'bb-hint bb-hint--below bb-talk-note' });
  const sync = () => {
    const two = app.settings.twoHanded === true;
    const on = app.settings.helper !== false && !two;
    sayButton.disabled = !on;
    for (const b of presets) b.disabled = !on;
    stopButton.disabled = !helper.talking;
    text.disabled = two;
    note.textContent = two ? 'Both hands are yours: switch Two hands off (H) to talk.' : 'Switch the helping hand on to talk.';
    note.hidden = on;
  };
  helper.onTalk(sync);
  app.on('settings', ({ key, value }) => {
    if (key === 'helper' || key === 'twoHanded') sync();
    else if (key === 'talkWpm') speed.set(value);
    else if (key === 'googlyEyes') eyes.set(value !== false);
  });
  sync();

  return section(
    'Talk',
    { hint: '⌘/Ctrl + Enter', className: 'bb-talk' },
    h('div', { class: 'bb-field bb-field--stack' }, h('label', { class: 'bb-field-label', for: textId }, 'Line'), text),
    h('div', { class: 'bb-actions' }, sayButton, stopButton),
    h('div', { class: 'bb-talk-presets', role: 'group', 'aria-label': 'Preset lines' }, presets),
    speed.el,
    eyes.el,
    eyeOptionsGroup,
    note,
  );
}

/** Signed u for the position offsets: "+4 u", "−3 u", "0 u". */
const signedU = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} u`;

/**
 * The googly eyes' options, a compact group under their switch: where they sit (settings.googlyPlace,
 * a select of EYE_PLACES), the pupils (googlyPupils: Wobbly · Still · Follow), and the fine-tuning
 * (googlyAlong and googlyAcross in u of the hand at rest, googlySize, googlySpacing in u). Every
 * control goes through app.setSetting and follows the settings (the URL, Reset). Dimmed and disabled
 * while the eyes are off. The eyes only show while the hand talks, so touching a control (a change,
 * or pressing a slider) shows them: the helper says a short line, or keeps the line it is saying up
 * a little longer (helper.previewEyes), for as long as the controls are being touched.
 */
function eyesGroup(app, helper) {
  const { settings } = app;
  const preview = () => helper.previewEyes();

  const placeId = nextId('eyes-place');
  const place = h(
    'select',
    {
      id: placeId,
      class: 'bb-select',
      onchange: () => {
        app.setSetting('googlyPlace', place.value);
        preview();
      },
    },
    Object.entries(EYE_PLACES).map(([id, { label }]) => h('option', { value: id }, label)),
  );
  const placeField = h('div', { class: 'bb-field bb-field--select' }, h('label', { class: 'bb-field-label', for: placeId }, 'Place'), place);

  const pupilsLabel = nextId('eyes-pupils');
  const pupilButtons = Object.entries(PUPIL_MODES).map(([id, label]) =>
    h(
      'button',
      {
        type: 'button',
        class: 'bb-seg-btn',
        dataset: { pupils: id },
        'aria-pressed': 'false',
        onclick: () => {
          if (settings.googlyEyes === false) return;
          app.setSetting('googlyPupils', id);
          preview();
        },
      },
      label,
    ),
  );
  const pupilsField = h(
    'div',
    { class: 'bb-field bb-field--select' },
    h('span', { class: 'bb-field-label', id: pupilsLabel }, 'Pupils'),
    h('div', { class: 'bb-seg', role: 'group', 'aria-labelledby': pupilsLabel }, pupilButtons),
  );

  const range = (key, label, format) =>
    rangeField({
      label,
      ...EYE_TUNING[key],
      value: eyeOptions(settings)[RANGE_OPTION[key]],
      format,
      oninput: (v) => {
        app.setSetting(key, v);
        preview();
      },
    });
  const ranges = {
    googlyAlong: range('googlyAlong', 'Along', signedU),
    googlyAcross: range('googlyAcross', 'Across', signedU),
    googlySize: range('googlySize', 'Size', (v) => `${Math.round(v * 100)} %`),
    googlySpacing: range('googlySpacing', 'Spacing', (v) => `${v} u`),
  };
  ranges.googlyAlong.input.title = 'Toward the fingertips (+) or the wrist (−)';
  ranges.googlyAcross.input.title = 'Toward the pinky (+) or the thumb (−)';
  // Pressing a slider without moving it shows the eyes too.
  for (const field of Object.values(ranges)) field.input.addEventListener('pointerdown', () => settings.googlyEyes !== false && preview());

  const el = h('div', { class: 'bb-eyes', role: 'group', 'aria-label': 'Googly eyes options' }, placeField, pupilsField, ...Object.values(ranges).map((f) => f.el));

  const show = () => {
    const o = eyeOptions(settings);
    const off = settings.googlyEyes === false;
    place.value = o.place;
    place.disabled = off;
    for (const b of pupilButtons) {
      b.setAttribute('aria-pressed', String(b.dataset.pupils === o.pupils));
      b.setAttribute('aria-disabled', String(off));
    }
    for (const [key, field] of Object.entries(ranges)) {
      field.set(o[RANGE_OPTION[key]]);
      field.input.disabled = off;
    }
    el.classList.toggle('bb-eyes--off', off);
  };
  app.on('settings', ({ key }) => {
    if (key === 'googlyEyes' || key.startsWith('googly')) show();
  });
  show();
  return el;
}

/** The eyeOptions field each fine-tuning setting shows. */
const RANGE_OPTION = { googlyAlong: 'along', googlyAcross: 'across', googlySize: 'size', googlySpacing: 'spacing' };
