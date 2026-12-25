/**
 * The story for who plays with a keyboard or a screen reader (docs/STORY.md part 9.8). Everywhere else Tab and Space are the hands' keys;
 * while a button of the story has the focus they are its own: Tab goes round the story's buttons, Space and Enter press, Escape gives the
 * keys back to the hands. What happens is also written in a live region that nobody sees, which a screen reader speaks.
 */

const KEPT = 8;

export function createAccess() {
  const live = document.createElement('div');
  live.className = 'story-live';
  live.setAttribute('data-ui', 'story-live');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'false');
  document.querySelector('#hud').append(live);

  const roots = [];
  const buttons = () => [...new Set(roots.flatMap((root) => [...(root.matches('button') ? [root] : []), ...root.querySelectorAll('button')]))].filter((button) => !button.disabled && button.offsetParent);
  const isIn = (root) => root.contains(document.activeElement);

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !e.target.closest('button')) return;
    if (e.code === 'Escape') e.target.blur();
    if (!['Tab', 'Space', 'Enter'].includes(e.code)) return;
    e.stopPropagation();
    if (e.code !== 'Tab') return;
    e.preventDefault();
    const all = buttons();
    all[(all.indexOf(e.target) + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
  }
  addEventListener('pointerdown', (e) => roots.some(isIn) && !roots.some((root) => root.contains(e.target)) && document.activeElement.blur(), true);

  return {
    /** The buttons in this element take part, or this button, in the order the elements are given. */
    join(root) {
      roots.push(root);
      root.addEventListener('keydown', onKey);
      // Pressed with a key, the button keeps the focus: the HUD takes it away at a click.
      root.addEventListener('click', (e) => e.detail === 0 && e.stopPropagation());
    },
    /** Changes what is in an element; the focus stays in it, or in the story when nothing there can have it. */
    redraw(root, draw) {
      const ui = isIn(root) && document.activeElement.getAttribute('data-ui');
      const had = isIn(root);
      draw();
      if (!had) return;
      const all = buttons();
      const own = all.filter((button) => root.contains(button));
      (own.find((button) => ui && button.getAttribute('data-ui') === ui) ?? own[0] ?? all.find((button) => roots.find((each) => each.contains(root))?.contains(button)) ?? all[0])?.focus();
    },
    speak(text) {
      const line = document.createElement('p');
      line.textContent = text;
      live.append(line);
      while (live.childElementCount > KEPT) live.firstElementChild.remove();
    },
  };
}
