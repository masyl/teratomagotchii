import './control.css';
import { h } from './dom.js';
import { ShapeControls } from './ShapeControls.js';
import { TipsTool } from './TipsTool.js';
import { BlendPad } from './BlendPad.js';

/**
 * The control methods, in switch order (docs/research/improvements/08-control-methods.md). Each
 * is a lens on the one editor draft: choosing one changes the panel controls and the main view's
 * handles, never an angle.
 */
export const CONTROL_METHODS = [
  {
    id: 'joints',
    label: 'Joints',
    name: 'Joints: every joint’s flex, spread and twist',
    description: 'Every joint’s flex, spread and twist: the sliders below, or the rotation rings on the bones (Look › Bones).',
  },
  {
    id: 'shape',
    label: 'Shape',
    name: 'Shape: curl and spread whole fingers',
    description: 'Curl & spread (synergies): each slider moves joints together, like a hand does. Detail they do not describe is kept.',
  },
  {
    id: 'tips',
    label: 'Tips',
    name: 'Tips: drag the fingertips',
    description: 'Fingertip IK: drag a fingertip handle in the view and its finger bends to follow, within its limits. Esc cancels.',
  },
  {
    id: 'blend',
    label: 'Blend',
    name: 'Blend: mix four poses on a pad',
    description: 'Pose blend: drag the puck between four poses; on a corner the hand is that pose. Where the puck starts, the pose keeps its own detail.',
  },
];

/**
 * "Control" at the top of Edit pose: a segmented switch between the control methods
 * (settings.controlMethod, URL `control=`), the chosen method's controls, and the joint sliders —
 * in place for Joints, in a "Joint values" disclosure for the others (the exact layer stays one
 * click away). Every method edits the same draft through the pose editor (draft +
 * app.setPose(draft, { animate: false })), so switching mid-edit loses nothing. Mounted by mountUI.
 */
export class ControlPanel {
  constructor(app, editor) {
    this.app = app;
    this.editor = editor;
    /** The methods with controls of their own: { setActive(on), el }. */
    this.methods = { shape: new ShapeControls(app, editor), tips: new TipsTool(app, editor), blend: new BlendPad(app, editor) };
    this.method = null;

    this.buttons = CONTROL_METHODS.map((m) =>
      h(
        'button',
        {
          type: 'button',
          class: 'bb-seg-btn',
          dataset: { method: m.id },
          'aria-pressed': 'false',
          'aria-label': m.name,
          title: m.description,
          onclick: () => app.setSetting('controlMethod', m.id),
        },
        m.label,
      ),
    );
    this.description = h('p', { class: 'bb-hint bb-control-desc' });
    this.values = h(
      'details',
      { class: 'bb-digit bb-joint-values' },
      h('summary', {}, h('span', { class: 'bb-chevron', 'aria-hidden': 'true', html: '<svg viewBox="0 0 10 10" width="10" height="10"><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' }), 'Joint values', h('span', { class: 'bb-hint' }, 'exact')),
    );
    this.el = h(
      'div',
      { class: 'bb-control' },
      h(
        'div',
        { class: 'bb-control-row' },
        h('span', { class: 'bb-field-label', id: 'bb-control-label' }, 'Control'),
        h('div', { class: 'bb-seg', role: 'group', 'aria-labelledby': 'bb-control-label' }, this.buttons),
      ),
      this.description,
      Object.values(this.methods).map((m) => m.el),
      this.values,
    );
    editor.jointsEl.before(this.el);

    app.on('settings', ({ key, value }) => {
      if (key === 'controlMethod') this.show(value);
    });
    this.show(app.settings.controlMethod);
  }

  /** Show method `id` (an unknown one is Joints). */
  show(id) {
    if (!CONTROL_METHODS.some((m) => m.id === id)) id = 'joints';
    if (this.app.settings.controlMethod !== id) this.app.settings.controlMethod = id;
    if (id === this.method) return;
    this.method = id;
    const def = CONTROL_METHODS.find((m) => m.id === id);
    for (const b of this.buttons) b.setAttribute('aria-pressed', String(b.dataset.method === id));
    this.description.textContent = def.description;
    // The joint sliders: in place for Joints, behind the "Joint values" disclosure otherwise.
    if (id === 'joints') this.el.after(this.editor.jointsEl);
    else this.values.append(this.editor.jointsEl);
    this.values.hidden = id === 'joints';
    for (const [key, method] of Object.entries(this.methods)) method.setActive(key === id);
  }
}

/** Mount the control switch into the pose editor (one line in mountUI). */
export function mountControlPanel(app, editor) {
  return new ControlPanel(app, editor);
}
