import * as THREE from 'three';
import { clamp, lerp } from '../../util/math.js';
import { worldMaterial } from '../../util/pixelTexture.js';
import { LID, GAZE_LIMIT, createDrool } from '../face.js';
import { makeAnchor } from '../shape.js';
import { opened } from './make.js';

/**
 * What sits in the shared body, for the pixel 3D (docs/BODY.md part 7.7): from the parts of his recipe, whichever they are. An eye is a plain ball in its socket with a lid
 * of its own that comes out from under the skin's; a mouth is a hole of the skin (skin.js opens it) with a tongue and its tooth. The same interface as face.js.
 */

const DEG = Math.PI / 180;
const FORWARD = new THREE.Vector3(0, 0, 1);
/** No two eyes do the same: how much one droops, degrees, and how late it follows, 1/s. */
const UNLIKE = [{ droop: 0, lag: 1.1 }, { droop: 9, lag: 2.3 }];
const IRIS = { brown: '#5a3518', grey: '#6d7a80', green: '#55703a', blue: '#4a78a8', milk: '#b9c0c4', black: null };
const SEEN = ['outside', 'on', 'half'];

export function createSharedFace(shape, body, tones) {
  const group = new THREE.Group();
  const lidMaterial = worldMaterial();
  lidMaterial.flatShading = false;
  const smooth = (how) => Object.assign(worldMaterial(how), { flatShading: false });
  const white = smooth({ color: '#f7f1e6', emissive: '#3a3634' });
  const black = worldMaterial({ color: '#121212' }); // neutral: a tint turns into stray pixels once posterised
  const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const enamel = worldMaterial({ color: '#fbf3d6', emissive: '#3d3a2c' });
  const v = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const cap = (radius, angle, material) => new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 4, 0, Math.PI * 2, 0, angle).rotateX(Math.PI / 2), material);

  const eyesOf = () => body.parts.filter(({ kind, open, seen }) => kind === 'eye' && open > 0 && SEEN.includes(seen));
  const makeEyes = () => eyesOf().map((part, i) => {
    const { size, iris = 'black', wide = 0.72, pupil: share = 0.5 } = part;
    const eye = new THREE.Group();
    const pupil = new THREE.Group();
    pupil.name = 'pupil';
    if (IRIS[iris]) pupil.add(cap(size * 1.012, wide * 0.95, smooth({ color: IRIS[iris] })));
    pupil.add(cap(size * 1.02, IRIS[iris] ? wide * share : wide * 0.97, black));
    const shine = new THREE.Mesh(new THREE.BoxGeometry(size * 0.36, size * 0.36, 0.2), glint);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(size * 1.03, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), lidMaterial);
    lid.rotation.order = 'ZXY';
    lid.rotation.z = -Math.sign(part.dir[0]) * LID.roll * DEG;
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16), white), pupil, shine, lid);
    group.add(eye);
    return { part: { ...part }, eye, pupil, shine, lid, radius: size, larger: 1, ...UNLIKE[i % 2], gaze: new THREE.Vector3(0, 0.45, 0.9).normalize() };
  });

  // Whatever hard thing his recipe has besides, where it looks out: plain solids.
  const solid = new THREE.IcosahedronGeometry(1, 1);
  const FORMS = { tooth: [0.5, 0.42, 1], bone: [0.4, 0.4, 1], nail: [0.6, 1, 0.16], thing: [1, 1, 0.3] };
  const COLOURS = { tooth: '#fbf3d6', bone: '#e6dcc2', nail: '#d9a98f', thing: '#3f6aa0' };
  const thingsOf = () => body.parts.filter(({ kind, seen }) => FORMS[kind] && SEEN.includes(seen));
  const makeThings = () => thingsOf().map((part) => {
    const seat = new THREE.Group();
    const thing = new THREE.Mesh(solid, worldMaterial({ color: COLOURS[part.kind] }));
    thing.scale.set(...FORMS[part.kind]).multiplyScalar(part.size);
    seat.add(thing);
    group.add(seat);
    return { part: { ...part }, seat, thing };
  });

  const mouthsOf = () => body.caps.filter((it) => it.part.kind === 'mouth').map((it) => {
    const part = body.part(it.id);
    const surface = body.at(it.dir, 1e-6);
    return { part: { position: surface.position, out: surface.normal, up: part.up }, asIs: { half: it.half, gape: it.gape, open: it.open, reach: it.reach }, curve: it.curve, deep: it.deep, at: part.tooth };
  });
  const makeMouths = () => mouthsOf().map((its) => {
    const seat = new THREE.Group();
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), smooth({ color: '#b8455c' }));
    seat.add(tongue);
    const tooth = its.at === undefined ? null : new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.4), enamel);
    if (tooth) seat.add(tooth);
    group.add(seat);
    return { ...its, seat, tongue, tooth };
  });
  let [eyes, things, mouths, own, made] = [[], [], [], null, ''];
  const mouthAnchor = makeAnchor(new THREE.Vector3(0, 0, 1));
  /** As a word, what meshes he has: when it is the same they go along with the parts. */
  const wordOf = () => JSON.stringify([eyesOf().map(({ id, iris, wide, pupil }) => [id, iris, wide, pupil]), thingsOf().map(({ id, kind }) => [id, kind]), body.caps.map(({ id, part }) => [id, part.kind, part.tooth === undefined])]);
  /** → whether they are other meshes than before. */
  function become(next) {
    body = next;
    own = body.parts.find(({ kind }) => kind === 'mouth');
    // Without a mouth he is fed where it would be.
    if (own) mouthAnchor.dir.set(...own.dir);
    else mouthAnchor.dir.set(0.07, 0.1, 1).normalize();
    const word = wordOf();
    const isOther = word !== made;
    made = word;
    if (isOther) {
      for (const seat of [...eyes.map(({ eye }) => eye), ...things.map((it) => it.seat), ...mouths.map((it) => it.seat)]) {
        group.remove(seat);
        seat.traverse(({ geometry }) => geometry !== solid && geometry?.dispose());
      }
      [eyes, things, mouths] = [makeEyes(), makeThings(), makeMouths()];
      return true;
    }
    eyesOf().forEach((part, i) => {
      const it = eyes[i];
      Object.assign(it, { part: { ...part }, larger: part.size / it.radius });
      it.lid.rotation.z = -Math.sign(part.dir[0]) * LID.roll * DEG;
    });
    thingsOf().forEach((part, i) => {
      things[i].part = { ...part };
      things[i].thing.scale.set(...FORMS[part.kind]).multiplyScalar(part.size);
    });
    mouthsOf().forEach((its, i) => Object.assign(mouths[i], its));
    return false;
  }
  become(body);
  const drool = createDrool(shape, group);

  return {
    group,
    mouthAnchor,
    become,
    update(dt, { fatigue, hunger, lids, wide, open, hooded = false, masked = false, goals, skinTint, time, visible }) {
      shape.mouth = masked ? 0 : open;
      group.visible = visible;
      shape.surface(mouthAnchor);
      if (!visible) return;
      lidMaterial.color.copy(skinTint).multiplyScalar(0.92);
      eyes.forEach((e, i) => {
        const goal = goals[i % goals.length];
        shape.seat(e.part, e.eye, e.radius * e.larger * 0.1 * wide);
        if (hooded) e.eye.visible = false;
        e.eye.scale.multiplyScalar(e.larger * (1 + 0.03 * wide));
        e.gaze.lerp(goal, 1 - Math.exp(-e.lag * dt)).normalize();
        v.copy(e.gaze).applyQuaternion(inverse.copy(e.eye.quaternion).invert());
        const angle = v.angleTo(FORWARD);
        if (angle > GAZE_LIMIT) v.lerp(FORWARD, 1 - GAZE_LIMIT / angle).normalize();
        e.pupil.quaternion.copy(turn.setFromUnitVectors(FORWARD, v));
        // The glint stays up and left of the pupil's middle.
        e.shine.position.set(v.x - 0.26, v.y + 0.3, v.z).normalize().multiplyScalar(e.radius * 1.02);
        e.shine.quaternion.copy(e.pupil.quaternion);
        const rest = lerp(LID.open, LID.tired + e.droop, clamp(fatigue ** 1.3)) - 14 * wide;
        e.lid.rotation.x = lerp(rest, LID.shut, clamp(lids[i % lids.length])) * DEG;
        e.shine.visible = Math.asin(e.shine.position.y / (e.radius * 1.02)) + 0.2 < -e.lid.rotation.x;
      });
      for (const { part, seat } of things) shape.seat(part, seat);
      for (const m of mouths) {
        shape.seat(m.part, m.seat);
        if (masked) m.seat.visible = false;
        const { half, high } = opened(m.asIs, shape.mouth);
        m.tongue.visible = high > 0.55;
        m.tongue.scale.set(half * 0.62, high * 0.5, 0.55);
        m.tongue.position.set(-0.08 * half, -high * 0.62, -0.62);
        if (!m.tooth) continue;
        const x = m.at * half;
        // Down from the upper lip, a little behind it.
        const lip = high * Math.sqrt(1 - m.at * m.at) + half * m.curve * (m.at * m.at - 0.5);
        m.tooth.visible = high > 0.25;
        m.tooth.scale.setScalar(clamp(high * 1.5, 0.45, 1) * Math.min(1, half / 1.1));
        m.tooth.position.set(x, lip - 0.22, -0.18);
        m.tooth.rotation.z = 0.12;
      }
      drool({ hunger, open, masked: masked || !own, time, size: 1, from: own?.at });
    },
  };
}
