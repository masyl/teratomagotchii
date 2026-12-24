/** A French sign keeps to its word at the end of a line. */
export const unbroken = (text) => text.replace(/ ([»?!:;])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

/** What the told view says itself. The same keys in both languages. */
export const STRINGS = {
  en: {
    title: 'Tera Tōma Gotchii, told',
    log: 'What happens',
    offers: 'What Toma can say: {lines}',
    canEnd: 'The act can end when you want.',
    quoted: '“{text}”',
    asked: 'The story asks you to come here: {place}',
    lines: 'Say',
    story: 'The story: {name} ({done} of {of})',
    do: 'Do',
    'held.right': '{thing}, in your right hand',
    'held.left': '{thing}, in your left hand',
    go: 'Go elsewhere',
    self: 'You',
    look: 'Look',
    more: 'Look at a thing…',
    now: 'Now',
    keys: 'Keys: arrows from button to button, Enter to press. O: views and stories. L: language. V: vision.',
  },
  fr: {
    title: 'Tera Tōma Gotchii, racontée',
    log: 'Ce qui se passe',
    offers: 'Ce que Toma peut dire : {lines}',
    canEnd: 'L’acte peut finir quand tu veux.',
    quoted: '« {text} »',
    asked: 'L’histoire te demande de venir ici : {place}',
    lines: 'Dire',
    story: 'L’histoire : {name} ({done} sur {of})',
    do: 'Faire',
    'held.right': '{thing}, dans ta main droite',
    'held.left': '{thing}, dans ta main gauche',
    go: 'Aller ailleurs',
    self: 'Toi',
    look: 'Regarder',
    more: 'Regarder une chose…',
    now: 'En ce moment',
    keys: 'Touches : les flèches vont d’un bouton à l’autre, Entrée appuie. O : vues et histoires. L : langue. V : vision.',
  },
};
