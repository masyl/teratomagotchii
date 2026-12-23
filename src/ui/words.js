/**
 * What stands on a thing in a hand, when it can be read (`own.words`: a string key; the notes, ARCHITECTURE §10.5): once more over the action
 * button, because the letters on it are too small for the largest pixels.
 */
export function wordsHeld(hud) {
  const { game } = hud;
  const node = hud._text('p.notice.words', () => {
    const key = hud.updating ? null : ['right', 'left'].map((side) => game.controls?.holding(side)?.own?.words).find(Boolean);
    return key ? hud._t(key) : '';
  });
  node.setAttribute('data-ui', 'words');
  node.setAttribute('role', 'status');
  return node;
}
