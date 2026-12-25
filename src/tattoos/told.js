/**
 * The water tattoos on him in words (docs/TATTOOS.md part 9): which ones, roughly where, and when one is there or gone. It says what is so and is no fact of the
 * text: no story can ask for it. Pure: no DOM.
 */
import { SPOTS } from '../game/tattoos.js';
import { TATTOOS } from './strings.js';

/** What is seen on each, for who has no picture. The same keys in both languages. */
export const PICTURES = {
  en: {
    snail: 'a snail at home, the light on and the chimney smoking', bat: 'a bat, upside down, drinking cherry juice through a straw', goldfish: 'a goldfish in a bag that leaks, and he has noticed',
    trex: 'a dinosaur with a sticking plaster and a lollipop for being brave', cat: 'a cat with its back up, because of a duckling', beetle: 'a beetle with a smile on its back',
    planet: 'a planet that keeps its ring up like a hoop', rocket: 'a rocket, and the captain is a chicken', moon: 'a moon asleep in a nightcap', comet: 'a comet that shouts for joy',
    saucer: 'a flying saucer lifting a cow, who goes on chewing', robot: 'a robot with a daisy on his tin head', anchor: 'an anchor in a swim ring', heart: 'a heart with very strong arms',
    skull: 'a skull with a bow and one gold tooth', die: 'a die on fire, and a marshmallow over it', lightning: 'a bolt of lightning in a mood, with a plug', dagger: 'a dagger through a doughnut',
    tooth: 'a tooth with wings, and a gap in its own teeth', eyeball: 'an eyeball out for a walk in rubber boots', strawberry: 'a strawberry in sunglasses',
    mushroom: 'a mushroom who lifts his cap: one hair', rainbow: 'a rainbow, and a cloud that puts out its tongue', ghost: 'a ghost whose socks do not match',
  },
  fr: {
    snail: 'un escargot chez lui, lumière allumée et cheminée qui fume', bat: 'une chauve-souris, la tête en bas, qui boit du jus de cerise à la paille', goldfish: 'un poisson rouge dans un sac qui fuit, et il s’en est aperçu',
    trex: 'un dinosaure avec un pansement et une sucette pour son courage', cat: 'un chat qui fait le gros dos à cause d’un caneton', beetle: 'un scarabée avec un sourire sur le dos',
    planet: 'une planète qui fait tourner son anneau comme un cerceau', rocket: 'une fusée, et c’est une poule qui commande', moon: 'une lune endormie en bonnet de nuit', comet: 'une comète qui crie de joie',
    saucer: 'une soucoupe volante qui enlève une vache, et la vache continue de mâcher', robot: 'un robot avec une marguerite sur sa tête en fer-blanc', anchor: 'une ancre dans une bouée', heart: 'un cœur aux très gros bras',
    skull: 'un crâne avec une boucle et une dent en or', die: 'un dé en feu, et une guimauve au-dessus', lightning: 'un éclair de mauvaise humeur, avec une fiche électrique', dagger: 'une dague à travers un beigne',
    tooth: 'une dent ailée à qui il manque une dent', eyeball: 'un œil en promenade dans des bottes de pluie', strawberry: 'une fraise en lunettes de soleil',
    mushroom: 'un champignon qui lève son chapeau : un seul cheveu', rainbow: 'un arc-en-ciel, et un nuage qui tire la langue', ghost: 'un fantôme aux chaussettes dépareillées',
  },
};
export const WORDS = {
  en: {
    quoted: '“{name}”', and: ' and ', half: ' (half of it)', hardly: ' (hardly there any more)',
    top: 'on top of his head', under: 'under his belly', back: 'on his back', left: 'on his side, to your left', right: 'on his side, to your right',
    forehead: 'on his forehead', cheekLeft: 'on his cheek, to your left', cheekRight: 'on his cheek, to your right', nose: 'in the middle of his face', belly: 'on his belly',
    one: 'His tattoo: {all}.', some: 'His tattoos: {all}.', many: 'He has {count} tattoos: {all}.', full: 'He has {count} tattoos and is running out of skin: {all}.',
    inside: 'He is inside out, so his tattoos are where only he can see them.',
    put: '{name} is {where} now: {picture}.', gone: 'Washed off: {names}. {tail}',
    tail0: 'The sponge got the last flake.', tail1: 'For a moment the water had a picture in it.', tail2: 'He looks at the spot where it was.',
  },
  fr: {
    quoted: '« {name} »', and: ' et ', half: ' (à moitié)', hardly: ' (il n’en reste presque rien)',
    top: 'sur le dessus de sa tête', under: 'sous son ventre', back: 'dans son dos', left: 'sur son côté, à ta gauche', right: 'sur son côté, à ta droite',
    forehead: 'sur son front', cheekLeft: 'sur sa joue, à ta gauche', cheekRight: 'sur sa joue, à ta droite', nose: 'au milieu de son visage', belly: 'sur son ventre',
    one: 'Son tatouage : {all}.', some: 'Ses tatouages : {all}.', many: 'Il a {count} tatouages : {all}.', full: 'Il a {count} tatouages et bientôt plus de peau : {all}.',
    inside: 'Il est à l’envers : ses tatouages sont là où lui seul peut les voir.',
    put: '{name} est maintenant {where} : {picture}.', gone: 'Le lavage a eu raison de {names}. {tail}',
    tail0: 'L’éponge a eu le dernier morceau.', tail1: 'Un instant, il y a eu une image dans l’eau.', tail2: 'Il regarde l’endroit où c’était.',
  },
};
/** Up to so many are described, more are only named; from so many on he is full. */
const DESCRIBED = 3;
const FULL = 12;

const say = (lang, key, values = {}) => Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, () => value), WORDS[lang][key]);
const named = (lang, { design }) => say(lang, 'quoted', { name: TATTOOS[lang][`tattoos.${design}`] });
const listed = (lang, all) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')}${say(lang, 'and')}${all.at(-1)}`);

/** Roughly where a place [az, el] of the globe is → the key of its words. */
export function whereOf([azimuth, el]) {
  const az = ((((azimuth + 180) % 360) + 360) % 360) - 180;
  if (el > 55) return 'top';
  if (el < -55) return 'under';
  if (Math.abs(az) > 125) return 'back';
  if (Math.abs(az) > 65) return az < 0 ? 'left' : 'right';
  if (el > 20) return 'forehead';
  if (el < -32) return 'belly';
  if (Math.abs(az) > 18) return az < 0 ? 'cheekLeft' : 'cheekRight';
  return 'nose';
}
/** How much of it is there. */
function restOf(lang, { left }) {
  const rest = [...left].reduce((sum, spot) => sum + parseInt(spot, 16), 0) / (15 * SPOTS * SPOTS);
  return rest < 0.3 ? say(lang, 'hardly') : rest < 0.7 ? say(lang, 'half') : '';
}

/** What he wears now, in one line; '' for nothing. on: `state.tattoos.on`. */
export function wearing(on, lang, isInsideOut = false) {
  if (!on?.length) return '';
  if (isInsideOut) return say(lang, 'inside');
  const words = on.length > DESCRIBED ? named : (_, one) => PICTURES[lang][one.design];
  const all = on.map((one) => `${say(lang, whereOf(one.at))}, ${words(lang, one)}${restOf(lang, one)}`).join(lang === 'fr' ? ' ; ' : '; ');
  return say(lang, on.length === 1 ? 'one' : on.length <= DESCRIBED ? 'some' : on.length < FULL ? 'many' : 'full', { count: on.length, all });
}
/** What became of them between two turns, in lines: each that is new on him, then all that were washed off. */
export function changed(before, on, lang) {
  const has = (list, { id }) => list.some((one) => one.id === id);
  const gone = (before ?? []).filter((one) => !has(on ?? [], one));
  return [
    ...(on ?? []).filter((one) => !has(before ?? [], one)).map((one) => say(lang, 'put', { name: named(lang, one), where: say(lang, whereOf(one.at)), picture: PICTURES[lang][one.design] })),
    ...(gone.length ? [say(lang, 'gone', { names: listed(lang, gone.map((one) => named(lang, one))), tail: say(lang, `tail${Number(gone[0].id.slice(1)) % 3}`) })] : []),
  ];
}
