/**
 * Where the things are that were carried off (ARCHITECTURE §11): in the place menu, under each place, those that are there and do not belong
 * there; and a line in the corner, once, when one went home because it found no room.
 */
/** How long the line stays, s of game time: the picture is still coming out of the dark for the first moment. */
const SAID = 6;

const list = (things, name) => things.map(name).join(', ');

/** The second line of a place's button; empty while nothing strange is there. Read only while the menu is open. */
export function thingsAt(hud, place) {
  const { game } = hud;
  const node = hud._text('span.things', () => {
    if (hud.menu !== 'place') return '';
    const there = (game.objects.away?.() ?? []).filter(({ at }) => at === place); // (the stub has none)
    return there.length ? hud._t('place.also', { names: list(there, ({ nameKey }) => hud._t(nameKey)) }) : '';
  });
  node.dataset.ui = `things-${place}`;
  return node;
}

export function wentHome(hud) {
  const { game } = hud;
  let gone = [];
  let until = 0;
  game.events.on('home', (it) => {
    if (game.time.now >= until) gone = [];
    gone = [...gone.filter(({ id }) => id !== it.id), it];
    until = game.time.now + SAID;
  });
  const node = hud._text('p.says', () => {
    if (game.time.now >= until || game.closeups?.current) return '';
    // One for which there was room after all, or that was fetched since, is not there.
    const there = gone.filter(({ id, to }) => (game.objects.placeOf?.(id) ?? to) === to);
    return there.length ? hud._t('place.home', { names: list(there, ({ nameKey, to }) => hud._t('place.thing', { name: hud._t(nameKey), place: hud._t(`scene.${to}`) })) }) : '';
  });
  node.dataset.ui = 'went-home';
  node.setAttribute('role', 'status');
  return node;
}
