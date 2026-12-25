import { KINDS, LIMITS } from '../../body/index.js';
import { RADIUS, dirOf, length, placeOf } from '../../body/globe.js';

/**
 * THE TABLE of the editor: every field of a recipe (docs/BODY.md part 2) that has a control in the panel. The limits are those of the recipe itself; a field that a kind of
 * part gets later (`more` in src/body/parts.js) shows up by itself, and one line here gives it its names, its step and its unit. Pure: no page, no three.js.
 *
 * A field: { key, name (of WORDS), from, to, step, unit, words (a list to choose from, in the place of a range), none (what is shown while it is not set; null: nothing), get(of), set(of, value) → a new one }
 */

/** By the name that a field has in the recipe: [English, French, step, unit, what holds while it is not set (null: it is left out)]. */
export const WORDS = {
  sag: ['Sag', 'Affaissement', 0.05, 'cm', 0],
  az: ['Round him', 'Autour de lui', 1, '°'],
  el: ['Up and down', 'Haut et bas', 1, '°'],
  depth: ['Depth', 'Profondeur', 0.5, '%', 0],
  size: ['Size', 'Taille', 0.02, 'cm'],
  turn: ['Turned', 'Tourné', 1, '°', 0],
  grown: ['Grown', 'Développé', 0.02, '', 1],
  reach: ['Reach', 'Portée', 0.5, 'cm'],
  core: ['Moves as one', 'D’un bloc', 0.02, '', 0],
  byX: ['To his left', 'Vers sa gauche', 0.1, 'cm'],
  byY: ['Up', 'Vers le haut', 0.1, 'cm'],
  byZ: ['Forward', 'Vers l’avant', 0.1, 'cm'],
  alongAz: ['Way round', 'Sens, autour', 1, '°'],
  alongEl: ['Way up', 'Sens, hauteur', 1, '°'],
  amount: ['Amount', 'Force', 0.01, ''],
  angle: ['Angle', 'Angle', 1, '°'],
  broad: ['Longer one way', 'Allongé', 0.05, '×', 1],
  broadAz: ['Long way round', 'Allongé, autour', 1, '°', 0],
  broadEl: ['Long way up', 'Allongé, hauteur', 1, '°', 0],
  open: ['Open', 'Ouvert', 0.01, '', 0],
  lid: ['Lid', 'Paupière', 0.01, 'cm', 0.12],
  iris: ['Iris', 'Iris', 0, '', 'grey'],
  wide: ['Iris size', 'Taille de l’iris', 0.01, '', null],
  pupil: ['Pupil', 'Pupille', 0.01, '', null],
  cloud: ['Clouded', 'Voilé', 0.02, '', 0],
  aimX: ['Looks aside', 'Regard de côté', 1, '°', 0],
  aimY: ['Looks up', 'Regard en haut', 1, '°', 0],
  curve: ['Curve', 'Courbe', 0.02, '', 0],
  gape: ['Gape', 'Béance', 0.02, 'cm'],
  deep: ['Deep', 'Creux', 0.05, 'cm'],
  lip: ['Lip', 'Lèvre', 0.01, 'cm'],
  tooth: ['A tooth in it', 'Une dent dedans', 0.02, '', null],
  shape: ['Form', 'Forme', 0, '', null],
  length: ['Length', 'Longueur', 0.05, 'cm'],
  thick: ['Thickness', 'Épaisseur', 0.02, ''],
  comb: ['Combed to', 'Peigné vers', 1, '°'],
  dark: ['Dark', 'Foncé', 0.02, '', 0],
  stand: ['Stands up', 'Dressé', 0.02, '', 0],
  stitches: ['Stitches', 'Points', 1, '', 0],
  age: ['Age', 'Âge', 0.02, '', 1],
  bend: ['Bend', 'Pli', 0.02, '', 0],
  what: ['What', 'Quoi', 0, '', 'bead'],
  how: ['How', 'Comment', 0, '', null],
  mottle: ['Mottled', 'Marbré', 0.02, '', 0],
  veins: ['Veins', 'Veines', 0.02, '', 0],
  calm: ['Healthy', 'En santé', 0.02, '', 0],
  mole: ['Size', 'Taille', 0.01, 'cm'],
  taller: ['Taller', 'Plus haut', 0.01, ''],
  wider: ['Wider', 'Plus large', 0.01, ''],
  deeper: ['Deeper', 'Plus profond', 0.01, ''],
  leansX: ['Leans aside', 'Penche de côté', 0.1, 'cm'],
  leansZ: ['Leans forward', 'Penche en avant', 0.1, 'cm'],
  twisted: ['Twisted', 'Tordu', 1, '°'],
  soft: ['Soft', 'Mou', 0.05, '×', 1],
  slow: ['Slow', 'Lent', 0.05, '×', 1],
  wobble: ['Wobbly', 'Tremblant', 0.05, '×', 1],
  hunger: ['Hungry', 'Affamé', 0.02, '', 0],
  dirt: ['Dirty', 'Sale', 0.02, '', 0],
  tangle: ['Hair in knots', 'Cheveux emmêlés', 0.02, '', 0],
  tired: ['Tired', 'Fatigué', 0.02, '', 0],
  wet: ['Wet', 'Mouillé', 0.02, '', 0],
  triangles: ['Triangles of his skin', 'Triangles de sa peau', 500, '', null],
  hairs: ['Hairs at most, his down too', 'Cheveux au plus, avec le duvet', 100, '', null],
};
/** The words of the lists. */
export const CHOICES = {
  brown: ['Brown', 'Brun'], grey: ['Grey', 'Gris'], green: ['Green', 'Vert'], blue: ['Blue', 'Bleu'], milk: ['Milky', 'Laiteux'], black: ['Black', 'Noir'],
  peg: ['Peg', 'Cheville'], molar: ['Molar', 'Molaire'], shard: ['Shard', 'Éclat'], knob: ['Knob', 'Bosse'], splinter: ['Splinter', 'Écharde'], rib: ['Rib', 'Côte'], flat: ['Flat', 'Plat'], curl: ['Curled', 'Recourbé'],
  button: ['Button', 'Bouton'], bead: ['Bead', 'Perle'], coin: ['Coin', 'Pièce'], pea: ['Pea', 'Pois'], marble: ['Marble', 'Bille'], screw: ['Screw', 'Vis'], ear: ['Ear', 'Oreille'], hat: ['Hat', 'Chapeau'], nose: ['Nose', 'Nez'], plugged: ['Plugged in', 'Enfoncé'], swallowed: ['Swallowed', 'Avalé'],
};
export const KIND_NAMES = {
  eye: ['Eye', 'Œil'], mouth: ['Mouth', 'Bouche'], orifice: ['Opening', 'Orifice'], tooth: ['Tooth', 'Dent'], bone: ['Bone', 'Os'], nail: ['Nail', 'Ongle'], hair: ['Hair', 'Cheveux'], scar: ['Scar', 'Cicatrice'], thing: ['Thing', 'Objet'],
  pull: ['Pull', 'Tirer'], press: ['Press', 'Presser'], turn: ['Turn', 'Tordre'], mole: ['Mole', 'Grain de beauté'],
};

const two = (v) => Math.round(v * 100) / 100 + 0;
const field = (key, range, more = {}) => {
  const [, , step = 0.01, unit = '', none = null] = WORDS[more.name ?? key] ?? [];
  const isList = typeof range[0] !== 'number';
  return {
    key, name: more.name ?? key, step, unit, none, ...(isList ? { words: range } : { from: range[0], to: range[1] }),
    get: (of) => of[key],
    set(of, value) {
      const { [key]: _, ...rest } = of;
      return value === undefined ? rest : { ...rest, [key]: value };
    },
    ...more,
  };
};
/** For what is no part of the recipe (stage.js). */
export const plainField = field;
/** One of a list of numbers. */
const nth = (key, i, name, range) => field(key, range, { name, raw: `${key}[${i}]`, get: (of) => of[key]?.[i], set: (of, value) => ({ ...of, [key]: of[key].map((v, k) => (k === i ? value : v)) }) });
const place = [nth('at', 0, 'az', [-180, 180]), nth('at', 1, 'el', [-90, 90])];
/** A direction as two angles; how long it is stays. */
const toward = (key, names) => [0, 1].map((i) => field(key, i ? [-90, 90] : [-180, 180], {
  name: names[i],
  get: (of) => (of[key] ? two(placeOf(of[key])[i]) : undefined),
  set(of, value) {
    const old = of[key] ?? [0, 1, 0];
    const to = placeOf(old);
    // Straight up there is no way round: it is kept beside, on the way there.
    const angles = [0, 1].map((k) => (k === i ? value : to[k]));
    if (i === 0 && Math.abs(angles[1]) > 89) angles[1] = Math.sign(angles[1]) * 89;
    return { ...of, [key]: dirOf(angles).map((v) => v * length(old)) };
  },
}));
const broad = [
  field('broad', LIMITS.broad, { name: 'broad', get: (of) => (of.broad ? two(length(of.broad)) : undefined), set: (of, value) => (value === undefined || value <= 1 ? (({ broad: _, ...rest }) => rest)(of) : { ...of, broad: (of.broad ?? [0, 1, 0]).map((v) => (v / length(of.broad ?? [0, 1, 0])) * value) }) }),
  ...toward('broad', ['broadAz', 'broadEl']).map((one) => ({ ...one, when: (of) => Boolean(of.broad) })),
];
/** More than this nobody pulls with a slider, cm. */
const PULL = 16;

/** The fields of one stroke. */
export const strokeFields = (stroke) => [
  ...(stroke.do === 'pull' ? ['byX', 'byY', 'byZ'].map((name, i) => nth('by', i, name, [-PULL, PULL])) : []),
  ...(stroke.do === 'press' ? [field('amount', [-LIMITS.press, LIMITS.press]), ...toward('along', ['alongAz', 'alongEl'])] : []),
  ...(stroke.do === 'turn' ? [field('angle', [-LIMITS.turn, LIMITS.turn]), ...toward('about', ['alongAz', 'alongEl'])] : []),
  ...place, field('depth', [0, 100]), field('reach', [LIMITS.reach[0], 40]), field('core', LIMITS.core), ...broad,
];
/** The fields of one part, by its kind. */
export function partFields({ kind }) {
  const { most, sizes, more } = KINDS[kind];
  return [...place, ...(most ? [field('depth', [0, most])] : []), field('size', sizes), field('turn', [-180, 180]), field('grown', [0, 1]), ...(kind === 'eye' ? [field('curve', [-0.8, 0.8])] : []), ...Object.entries(more).map(([key, range]) => field(key, range))];
}
export const feelFields = ['soft', 'slow', 'wobble'].map((key) => field(key, LIMITS.feel));
export const surfaceFields = ['mottle', 'veins', 'calm'].map((key) => field(key, [0, 1]));
export const moleFields = [0, 1, 2].map((i) => field(String(i), [[-180, 180], [-90, 90], [0.02, 0.6]][i], { name: ['az', 'el', 'mole'][i], get: (of) => of[i], set: (of, value) => of.map((v, k) => (k === i ? value : v)) }));

/** Strokes that a plain slider makes, one for each, known by `made`: over all of him. */
const PLAIN = {
  taller: { range: [-0.8, 0.8], stroke: { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [0, 1, 0], amount: 0 }, get: ({ amount }) => -amount, set: (stroke, v) => ({ ...stroke, amount: -v }) },
  wider: { range: [-0.8, 0.8], stroke: { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [1, 0, 0], amount: 0 }, get: ({ amount }) => -amount, set: (stroke, v) => ({ ...stroke, amount: -v }) },
  deeper: { range: [-0.8, 0.8], stroke: { do: 'press', at: [0, 0], depth: 100, reach: 40, along: [0, 0, 1], amount: 0 }, get: ({ amount }) => -amount, set: (stroke, v) => ({ ...stroke, amount: -v }) },
  leansX: { made: 'leans', range: [-8, 8], stroke: { do: 'pull', at: [0, 90], depth: 10, reach: 20, core: 0.2, by: [0, 0, 0] }, get: ({ by }) => by[0], set: (stroke, v) => ({ ...stroke, by: [v, 0, stroke.by[2]] }) },
  leansZ: { made: 'leans', range: [-8, 8], stroke: { do: 'pull', at: [0, 90], depth: 10, reach: 20, core: 0.2, by: [0, 0, 0] }, get: ({ by }) => by[2], set: (stroke, v) => ({ ...stroke, by: [stroke.by[0], 0, v] }) },
  twisted: { range: [-150, 150], stroke: { do: 'turn', at: [0, 90], depth: 20, reach: 2 * RADIUS, core: 0.1, about: [0, 1, 0], angle: 0 }, get: ({ angle }) => angle, set: (stroke, v) => ({ ...stroke, angle: v }) },
};
/** Of the whole flesh: `sag`, and the plain ones. */
export const fleshFields = [field('sag', LIMITS.sag), ...Object.entries(PLAIN).map(([name, { made = name, range, stroke, get, set }]) => field(name, range, {
  none: 0,
  get: ({ strokes }) => (strokes.some((one) => one.made === made) ? two(get(strokes.find((one) => one.made === made))) : undefined),
  set(flesh, value = 0) {
    const old = flesh.strokes.find((one) => one.made === made);
    const next = { ...set(old ?? stroke, value), made };
    const isNothing = next.amount === 0 || next.angle === 0 || next.by?.every((v) => v === 0);
    if (!old) return isNothing ? flesh : { ...flesh, strokes: [...flesh.strokes, next] };
    return { ...flesh, strokes: isNothing ? flesh.strokes.filter((one) => one !== old) : flesh.strokes.map((one) => (one === old ? next : one)) };
  },
}))];
