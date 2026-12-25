/**
 * The menu "Hair and tattoos" (ARCHITECTURE §9.12, §11): grow his hair, the razor, the cream, the cream that takes it off for good, his own hair back, and the folder of water tattoos
 * (docs/TATTOOS.md part 8). C opens it, and while it is open 1 to 6 are its entries.
 * What cannot be done now is off, and the line under the heading says why.
 */
const ENTRIES = ['grow', 'shave', 'cream', 'remover', 'own'];

/** Which entry is which thing of a hand. */
const TOOLS = { shave: 'razor', cream: 'cream', remover: 'remover' };

/** `hud`: the Hud, whose button this is. → the button with its menu */
export function hairMenu(hud, icon) {
  const { game } = hud;
  // (The stubs of the checks have none of it.)
  const groom = () => game.gotchii.groom;
  const tools = () => game.objects.hairTools;
  /** Why he is not to be groomed now; asked only while the menu shows. */
  const why = () => (hud.menu === 'hair' ? groom()?.why : null);
  const inHand = (id) => tools()?.current === id;

  /** A tool into the hand, or out of it. It is used on what lies under the menu. */
  const tool = (id) => () => {
    if (inHand(id)) tools().putAway();
    else if (!tools().take(id)) return;
    hud.close();
  };
  const does = {
    grow: () => groom().grow(),
    shave: tool('razor'),
    cream: tool('cream'),
    remover: tool('remover'),
    own() {
      groom().own();
      game.store.save();
    },
  };
  const isOff = {
    grow: () => !groom() || !!why() || groom().isLongest,
    // What is in the hand can always be put away.
    shave: () => !tools() || (!inHand('razor') && !!why()),
    cream: () => !tools() || (!inHand('cream') && !!why()),
    remover: () => !tools() || (!inHand('remover') && !!why()),
    own: () => !groom() || groom().isOwn,
  };
  const says = {
    grow: () => (groom()?.isBald ? 'hair.none' : groom()?.isLongest ? 'hair.longest' : 'hair.grow'),
    shave: () => (inHand('razor') ? 'hair.shave.away' : 'hair.shave'),
    cream: () => (inHand('cream') ? 'hair.cream.away' : 'hair.cream'),
    remover: () => (inHand('remover') ? 'hair.remover.away' : 'hair.remover'),
    // It is the only way back from there, so it says so.
    own: () => (groom()?.bald?.length ? 'hair.own.bald' : 'hair.own'),
  };
  const buttons = ENTRIES.map((id, i) => {
    const button = hud._button(`hair-${id}`, {
      text: () => hud._t(says[id]()),
      name: () => hud._t('text.key', { label: hud._t(says[id]()), key: i + 1 }),
      ...(TOOLS[id] && { pressed: () => inHand(TOOLS[id]) }),
      onClick: does[id],
    });
    hud._bind(() => isOff[id](), (off) => (button.disabled = off));
    return button;
  });
  buttons.at(-1).classList.add('apart', 'small');

  const folder = hud._button('hair-tattoos', {
    text: () => game.tattooing?.label ?? '',
    name: () => hud._t('text.key', { label: game.tattooing?.label ?? '', key: 6 }),
    onClick: () => game.tattooing.open(),
  });

  const heading = document.createElement('header');
  heading.append(hud._text('h2', () => hud._t('hair.label')), hud._button('hair-close', { name: () => hud._t('debug.close'), onClick: () => hud.setMenu(null) }, icon('close')));
  const note = hud._text('p.note', () => (why() ? hud._t(`hair.no.${why()}`) : ''));
  note.setAttribute('role', 'status');
  hud._bind(() => !why(), (none) => (note.hidden = none));

  // Before the hands' keys (input/keys.js), whose 1, 2 and 3 are the hands.
  addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea, [popover]')) return;
      if (e.code === 'KeyC') hud.menu === 'hair' ? hud.close() : hud.setMenu('hair');
      if (hud.menu !== 'hair') return;
      const which = Number(/^(?:Digit|Numpad)([1-6])$/.exec(e.code)?.[1]);
      if (!which) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const id = ENTRIES[which - 1];
      if (!id) return void game.tattooing.open();
      if (!isOff[id]()) does[id]();
      hud.refresh();
    },
    true,
  );
  const pop = hud._popover('hair', { name: () => hud._t('text.key', { label: hud._t('hair.label'), key: 'C' }), children: [icon('hair')] }, heading, note, ...buttons, folder);
  // Lit while one of its tools is in the hand.
  const [opener] = pop.children;
  hud._bind(() => !!tools()?.current, (on) => opener.classList.toggle('in-use', on));
  return pop;
}
