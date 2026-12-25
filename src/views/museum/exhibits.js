/**
 * What the museum shows (docs/VIEWS.md part 16, museum), made from the game's own lists: every thing of `objects.all` (src/objects/index.js), the tools that come from the menu "Hair and tattoos", the
 * sheets of the tattoos, the tufts, the fixed things of the room (fixtures.js). A new object is in it by itself.
 */
import { PHOTO_NAMES } from '../../game/photos.js';
import { BLANK } from '../../game/sheet.js';
import * as THREE from 'three';
import { PALETTE } from '../../palette.js';
import { STRINGS as GAME } from '../../i18n/strings.js';
import { DESIGNS } from '../../game/tattoos.js';
import { TATTOOS } from '../../tattoos/strings.js';
import { createFixtures } from './fixtures.js';
import { STRINGS } from './strings.js';
import { statesOf } from './states.js';

/** In this order on the table. What has another category comes before the last one. */
const THEMES = ['washing', 'brushing', 'hair', 'feeding', 'care', 'comfort', 'play', 'dress', 'photo', 'note', 'tattoo', 'room'];

/** Which file an object is defined in: the modules themselves say so. One that has it by itself goes before one that has a list with it. */
const FILES = import.meta.glob('../../objects/*.js', { eager: true });
const isDef = (value) => Boolean(value && typeof value === 'object' && typeof value.id === 'string' && typeof value.build === 'function');
/** Every definition that a module of src/objects gives, by id → its file. */
export const DEFINED = new Map();
for (const inList of [true, false]) {
  for (const [path, module] of Object.entries(FILES)) {
    for (const value of Object.values(module)) {
      for (const def of inList ? (Array.isArray(value) ? value : []) : [value]) if (isDef(def)) DEFINED.set(def.id, `src/objects/${path.split('/').at(-1)}`);
    }
  }
}

/** Not on the table, and why. */
export const LEFT_OUT = {
  tattoopull: 'two fingers that pull: it has no body of its own',
  figures: 'the shadow puppets are shadows that hands throw on the blanket: there is nothing that could lie here',
};

const words = { en: { ...GAME.en, ...TATTOOS.en, ...STRINGS.en }, fr: { ...GAME.fr, ...TATTOOS.fr, ...STRINGS.fr } };
const nameIn = (key) => ({ en: words.en[key] ?? key, fr: words.fr[key] ?? key });
const numbered = ({ en, fr }, n) => ({ en: `${en} ${n}`, fr: `${fr} ${n}` });

const PLACES = ['desk', 'bed', 'window', 'mirror', 'floor'];
function whereOf(def) {
  if (def.of) return [`museum.where.${def.of}`];
  if (def.made) return [`museum.where.${def.made}`];
  return PLACES.includes(def.home) ? ['museum.where.home', `scene.${def.home}`] : ['museum.where.unknown'];
}

const _box = new THREE.Box3();
const _one = new THREE.Box3();
/** What is to be seen of a body: { box, in the frame of `root`; triangles }. */
export function measure(root) {
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  _box.makeEmpty();
  let triangles = 0;
  const visit = (node) => {
    if (!node.visible) return;
    if (node.isMesh && node.layers.isEnabled(0)) {
      const { geometry } = node;
      const count = geometry.index?.count ?? geometry.attributes.position.count;
      triangles += (Math.min(count, geometry.drawRange.count) / 3) * (node.isInstancedMesh ? node.count : 1);
      if (node.isInstancedMesh) node.computeBoundingBox();
      else if (!geometry.boundingBox) geometry.computeBoundingBox();
      _box.union(_one.copy(node.isInstancedMesh ? node.boundingBox : geometry.boundingBox).applyMatrix4(matrix.multiplyMatrices(back, node.matrixWorld)));
    }
    node.children.forEach(visit);
  };
  visit(root);
  return { box: _box.clone(), triangles: Math.round(triangles) };
}

/** A thing of the game (`objects.all`): the game lays it down, and a hand can take it. */
function thing(game, it, more) {
  const { objects, link } = game;
  const { def } = it;
  const ownOf = (state) => (typeof state?.own === 'function' ? state.own(game) : state?.own);
  const lay = (spot, state) => {
    const own = ownOf(state);
    const isPhoto = def.made === 'photo';
    // What the game does not know of it takes away: so it hears of a photo as when the camera makes one, and of another one in its place first that it is gone.
    if (isPhoto) link.control('photo', { name: PHOTO_NAMES[Number(it.id.slice(6)) - 1], isGone: true });
    objects.put(it, { ...spot, yaw: 0 }, own);
    if (isPhoto) game.events.emit('made', { id: it.id });
    // And it is the game that has the marks on the paper.
    if (it.id === 'paper') link.control('paper', own?.marks ?? BLANK);
  };
  return {
    id: it.id, it, theme: def.made ?? def.category ?? 'other', name: nameIn(it.nameKey), where: whereOf(def), file: DEFINED.get(it.id) ?? 'src/objects/index.js', half: it.footprint.half, states: statesOf(it.id),
    object3D: it.object3D, body: it.body, canTake: true, ...more,
    get isHere() {
      return objects.list.includes(it);
    },
    bring: lay,
    takeAway: () => objects.takeAway(it),
    be(state, spot) {
      lay(spot, state);
      if (state.says) link.control('set', state.says);
      state.does?.(it);
    },
    show: (pose) => it.body.userData.show?.({ flags: it.flags, charge: it.charge, hold: null, lies: null, width: it.def.grab.width ?? 0, time: game.time.now, ...it.own.view?.(), ...pose }),
  };
}

/** What the game has in no list of things: a body of the same builder on the table. `take`: how the game puts the real one into the hand. */
function stand(game, { body, half, take = null, ...more }) {
  const object3D = new THREE.Group().add(body);
  object3D.name = more.id;
  const { box } = measure(object3D);
  const rest = -box.min.y;
  const its = game.interactables;
  // So that it has a grid of pixels of its own, and a shadow, as the things have; no hand takes it.
  const it = { id: more.id, kind: 'exhibit', object3D, pickRadius: Math.max(...box.getSize(new THREE.Vector3()).toArray()) / 2, grab: null, touch: null, heldBy: [], meets: () => false };
  let isHere = false;
  return {
    it, object3D, body, rest, half: half ?? [(box.max.x - box.min.x) / 2, (box.max.z - box.min.z) / 2], canTake: Boolean(take), take, ...more, states: more.states ?? statesOf(more.id),
    get isHere() {
      return isHere;
    },
    bring({ x, z }) {
      object3D.position.set(x, rest, z);
      object3D.quaternion.identity();
      if (isHere) return;
      isHere = true;
      game.world.add(object3D);
      its.add(it);
    },
    takeAway() {
      if (!isHere) return;
      isHere = false;
      object3D.removeFromParent();
      its.remove(it.id);
    },
    be: (state) => state.does?.(),
    show: (pose) => body.userData.show?.({ ...pose, ...(pose.time === 'runs' && { time: game.time.now }) }),
  };
}

/** A sheet of paper and its like, laid flat. */
function flat(body) {
  const group = new THREE.Group().add(body);
  body.rotation.x = -Math.PI / 2;
  group.userData.show = body.userData.show;
  return group;
}

/** → every exhibit, in its order on the table */
export function createExhibits(game) {
  const { objects } = game;
  const all = objects.all.map((it) => {
    const [, n] = /-(\d+)$/.exec(it.id) ?? [];
    return thing(game, it, n && (it.def.made || it.def.of) ? { name: numbered(nameIn(it.nameKey), n) } : {});
  });

  for (const it of Object.values(objects.hairTools.all)) {
    all.push(stand(game, { id: it.id, body: it.def.build(), name: nameIn(it.nameKey), theme: 'hair', where: ['museum.where.hair'], file: DEFINED.get(it.id), take: () => objects.hairTools.take(it.id) }));
  }

  const { tattoopaper: paper, tattoosponge: sponge } = objects.tattooTools.all;
  for (const design of DESIGNS) {
    const body = paper.def.build();
    const look = { design, turn: 0, isOnHim: false };
    body.userData.show(look);
    all.push(stand(game, {
      id: `tattoo-${design}`, body: flat(body), theme: 'tattoo', name: nameIn(`tattoos.${design}`), where: ['museum.where.hair'], file: 'src/tattoos/pixels.js',
      take: () => objects.tattooTools.take(paper.id) && (paper.own.show(look), true),
    }));
  }
  const wet = sponge.def.build();
  wet.userData.show({ flags: { wet: true }, charge: 1 });
  all.push(stand(game, { id: sponge.id, body: wet, theme: 'tattoo', name: nameIn(sponge.nameKey), where: ['museum.where.hair'], file: 'src/objects/tattooTools.js', take: () => objects.tattooTools.take(sponge.id) }));

  for (const [id, wool] of [['tuft', false], ['tuft-wool', true]]) {
    const tuft = objects.tufts.sample(wool);
    if (!wool) tuft.material.color.set(PALETTE.hair); // (his, when he is there)
    all.push(stand(game, { id, body: new THREE.Group().add(tuft), theme: 'hair', name: nameIn(`object.${id}`), where: ['museum.where.tuft'], file: 'src/objects/tufts.js' }));
  }

  for (const { nameKey, home, ...more } of createFixtures(game)) all.push(stand(game, { ...more, theme: 'room', name: nameIn(nameKey), where: ['museum.where.home', `scene.${home}`] }));

  const place = ({ theme }) => (THEMES.includes(theme) ? THEMES.indexOf(theme) : THEMES.length);
  return all.map((each, i) => [each, i]).sort(([a, i], [b, j]) => place(a) - place(b) || a.theme.localeCompare(b.theme) || i - j).map(([each]) => each);
}
/** The name of a theme, of a new one too. */
export const themeKey = (theme) => (STRINGS.en[`museum.theme.${theme}`] ? `museum.theme.${theme}` : 'museum.theme.other');
