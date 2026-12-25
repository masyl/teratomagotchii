/**
 * The fixed things of the places (docs/VIEWS.md part 16, museum): those of the room of this game itself, taken out of it and put on the table. The room is not to be seen here, so nothing
 * of it is missing anywhere. What is larger than the table can hold stands there smaller, and its size is the true one.
 */
import * as THREE from 'three';

/** Nothing is wider or higher than this there, cm. */
const MOST = { wide: 34, high: 24 };

const onOff = (set) => [{ id: 'off', does: () => set(false) }, { id: 'on', does: () => set(true) }];

/** → [{ id, nameKey, file, home, nodes: what it is made of there, turn: degrees that bring its front to the player, states }] */
function listOf(game) {
  const { room, link } = game;
  const root = room.part().group;
  const [desk, bed, window] = ['desk', 'bed', 'window'].map((name) => room.part(name));
  const light = (name) => onOff((on) => room.lights.set(name, on));
  const plant = (water, grown) => () => (window.plant.set({ water, grown }, true), link.control('plant', { water, grown }));
  return [
    { id: 'desk-lamp', nameKey: 'object.lamp', file: 'src/scene/defs/deskProps.js', home: 'desk', nodes: [desk.lamp.group], states: light('lamp') },
    { id: 'desk-radio', nameKey: 'object.radio', file: 'src/scene/defs/deskProps.js', home: 'desk', nodes: [desk.radio.group], states: onOff((on) => link.control('set', `Radio is ${on ? 'On' : 'Off'}.`)) },
    { id: 'nightlamp', nameKey: 'object.nightlamp', file: 'src/room/nightstand.js', home: 'bed', nodes: [bed.nightlamp.group], states: light('nightstand') },
    { id: 'ceiling-bulb', nameKey: 'object.bulb', file: 'src/room/furniture.js', home: 'desk', nodes: [root.getObjectByName('ceiling-bulb')], states: light('bulb') },
    { id: 'telly', nameKey: 'object.telly', file: 'src/room/telly.js', home: 'floor', nodes: [room.part('telly').group], states: onOff((on) => link.control('set', `Television is ${on ? 'On' : 'Off'}.`)) },
    { id: 'plant', nameKey: 'object.plant', file: 'src/room/plant.js', home: 'window', nodes: [window.plant.object3D], states: [{ id: 'young', does: plant(0.6, 0) }, { id: 'thirsty', does: plant(0, 0.5) }, { id: 'grown', does: plant(1, 1) }] },
    // The frame and the curtains; what is behind the panes is the whole of the outside.
    { id: 'window', nameKey: 'object.window', file: 'src/room/shell.js', home: 'window', nodes: root.getObjectByName('window').children.filter((node) => node.isMesh && node.name !== 'outside') },
    { id: 'door', nameKey: 'object.door', file: 'src/room/door.js', home: 'floor', nodes: [root.getObjectByName('door')] },
    { id: 'mirror', nameKey: 'object.mirror', file: 'src/room/wardrobe.js', home: 'mirror', nodes: [root.getObjectByName('mirror')] },
    { id: 'wardrobe', nameKey: 'object.wardrobe', file: 'src/room/wardrobe.js', home: 'mirror', nodes: [root.getObjectByName('wardrobe')], turn: 180 },
    ...['calendar', 'plate'].map((id) => ({ id, nameKey: `object.${id}`, file: `src/closeups/wall${id === 'plate' ? 'Plate' : 'Calendar'}.js`, home: 'desk', nodes: [...room.spot(id).group.children] })),
  ];
}

/** → [{ id, nameKey, file, home, body, scale, states }], each body standing by itself, its front to +Z */
export function createFixtures(game) {
  return listOf(game).filter(({ nodes }) => nodes.length).map(({ nodes, turn = 0, ...more }) => {
    const all = new THREE.Group().add(...nodes);
    // One thing by itself: without its place in the room. What is of several pieces keeps theirs.
    if (nodes.length === 1) (nodes[0].position.set(0, 0, 0), nodes[0].rotation.set(0, 0, 0));
    all.rotation.y = THREE.MathUtils.degToRad(turn);
    all.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(all);
    const [w, h] = [box.max.x - box.min.x, box.max.y - box.min.y];
    all.position.sub(box.getCenter(new THREE.Vector3()));
    const scale = Math.min(1, MOST.wide / w, MOST.high / h);
    const body = new THREE.Group().add(all);
    body.scale.setScalar(scale);
    return { ...more, body, scale };
  });
}
