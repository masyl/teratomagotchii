/**
 * The hand cursor's 'control' context: outside the main view, a pointer over a web control turns
 * the cursor into its own hand in the 'pointer' pose (index fingertip under the pointer); off the
 * controls, and anywhere on the stage (small views included), it mirrors the main model again.
 * One rule of the cursor's context API (HandCursor.setContext), mounted by mountUI.
 */

/** ARIA roles of interactive widgets. */
const ROLES = [
  'button',
  'link',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'spinbutton',
  'tab',
  'option',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'combobox',
  'listbox',
  'searchbox',
  'textbox',
  'treeitem',
];

/** What counts as a web control (an element, or its nearest ancestor, matching this). */
export const CONTROL_SELECTOR = [
  'button',
  'a[href]',
  'area[href]',
  'input:not([type=hidden])',
  'select',
  'textarea',
  'summary',
  '[contenteditable]:not([contenteditable=false])',
  ...ROLES.map((role) => `[role=${role}]`),
  '[tabindex]:not([tabindex^="-"])',
].join(', ');

/** Leaving a control for less than this (ms), crossing the gap to the next one, keeps the context. */
const GRACE = 120;

/** Disabled controls (or inside a disabled fieldset, or aria-disabled) do not count. */
const disabled = (el) => el.matches(':disabled') || !!el.closest('[aria-disabled=true]');

/**
 * The control `target` is, or is in (a label counts as the control it is tied to: `for` or wrapping
 * it); null when there is none or it is disabled.
 */
export function controlAt(target) {
  if (!(target instanceof Element)) return null;
  const control = target.closest(CONTROL_SELECTOR) ?? target.closest('label')?.control ?? null;
  return control && !disabled(control) ? control : null;
}

/**
 * Keep the 'control' context on the hand cursor in step with the pointer: { pose: 'pointer',
 * hotspot: 'index_tip' } over a control outside `app.container`, cleared elsewhere. While a button
 * is held the context stays as it was when pressed (a slider dragged off its track keeps pointing);
 * leaving a control waits GRACE ms, so crossing the gaps of a button grid does not flicker back to
 * the main model. Touch input is ignored (the hand cursor does not show for it). Returns dispose().
 */
export function watchControls(app) {
  const cursor = app.handCursor;
  const stage = app.container;
  let timer = 0;
  const show = (target) => {
    const control = target instanceof Node && !stage.contains(target) ? controlAt(target) : null;
    clearTimeout(timer);
    if (control) cursor.setContext('control', { pose: 'pointer', hotspot: 'index_tip' });
    else if (cursor.getContext('control')) timer = setTimeout(() => cursor.setContext('control', null), GRACE);
  };
  const onOver = (event) => {
    if (event.pointerType === 'touch' || event.buttons) return;
    show(event.target);
  };
  const onUp = (event) => {
    if (event.pointerType === 'touch') return;
    show(document.elementFromPoint(event.clientX, event.clientY) ?? event.target);
  };
  const listeners = [
    ['pointerover', onOver],
    ['pointerup', onUp],
    ['pointercancel', onUp],
  ];
  for (const [type, fn] of listeners) window.addEventListener(type, fn, { capture: true, passive: true });
  return () => {
    clearTimeout(timer);
    for (const [type, fn] of listeners) window.removeEventListener(type, fn, { capture: true });
    cursor.setContext('control', null);
  };
}
