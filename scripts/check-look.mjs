#!/usr/bin/env node
/** Hand look: shots under shots/look-*.png, and forearms that never reach the edge of the screen. */
import { launch } from './lib/harness.mjs';

const h = await launch({ only: ['look'], query: 'hand=3&scene=3' });

/** Put the hands: { left, right: { pose, root, aim } }; a side left out goes far below the table. */
const place = (hands) =>
  h.game((game, hands) => {
    for (const side of ['left', 'right']) {
      const { pose = '__idle', root = null, aim = [side === 'left' ? -300 : 300, 0, 0], grasp = null } = hands[side] ?? {};
      const hand = game.hands[side];
      hand.setPose(pose === '__idle' ? window.__idle : pose);
      hand.setFacing(root);
      hand.setGrasp(grasp);
      hand.aim(game.camera.position.clone().fromArray(aim));
      hand.snap();
    }
    game.time.advance(1);
  }, hands);

const check = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) h.errors.push(text);
};

try {
  // The stub controls set the hands every frame: from here the check alone drives them.
  await h.game((game) => {
    game.controls.update = () => {};
    game.controls.lateUpdate = () => {};
    window.__idle = {
      id: 'look-idle',
      root: [-52, 14, 0],
      hotspot: 'palm_center',
      joints: {
        thumb_cmc: [12, 0, 0],
        index_mcp: [12, 0, 0], index_pip: [22, 0, 0], index_dip: [10, 0, 0],
        middle_mcp: [16, 0, 0], middle_pip: [26, 0, 0], middle_dip: [12, 0, 0],
        ring_mcp: [20, 0, 0], ring_pip: [30, 0, 0], ring_dip: [14, 0, 0],
        pinky_mcp: [22, 0, 0], pinky_pip: [32, 0, 0], pinky_dip: [16, 0, 0],
      },
    };
  });

  const idle = { left: { aim: [-14, 7, 6] }, right: { aim: [14, 7, 6] } };
  await place(idle);
  await h.shot('look-idle');

  await place({
    left: { pose: 'fist', root: [-50, 0, 0], aim: [-12, 10, 8] },
    right: { pose: 'fist', aim: [12, 12, 8] },
  });
  await h.shot('look-fist');
  await place({ left: { pose: 'splayed', aim: [-13, 12, 6] }, right: { pose: 'pointer', root: [-50, 10, 0], aim: [6, 14, 4] } });
  await h.shot('look-poses');
  await place({ left: { pose: 'palm-up', aim: [-13, 8, 8] }, right: { pose: 'pinching', root: [-60, 20, -40], aim: [11, 10, 8] } });
  await h.shot('look-palm-pinch');

  // The stub sphere (radius 7, at 0, 7, -2): the left hand passes behind it, the right one before it.
  await place({ left: { aim: [-6, 9, -14] }, right: { aim: [6, 9, 8] } });
  await h.shot('look-occlusion');
  // Wholly behind it: only what sticks out may show.
  const hidden = await h.game((game) => {
    const gl = game.pipeline.renderer.getContext();
    const at = game.debug.screenOf([0, 7, 5]);
    const [w, hh] = game.pipeline.sizes.hand;
    const pixel = () => {
      game.pipeline.render();
      const out = new Uint8Array(4);
      gl.readPixels(Math.round((at.x / innerWidth) * w), Math.round((1 - at.y / innerHeight) * hh), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
      return [...out].slice(0, 3);
    };
    const put = (aim) => {
      game.hands.right.aim(game.camera.position.clone().fromArray(aim));
      game.hands.right.snap();
      return pixel();
    };
    const { uDepthBias } = game.hands.right.material.uniforms;
    const out = { without: put([300, 0, 0]), behind: put([0, 6, -13]) };
    uDepthBias.value = 25; // cm: the hand is about 20 behind the front of the sphere
    out.biased = put([-1, 9, -13]);
    uDepthBias.value = 0;
    out.before = put([0, 12, 8]);
    return out;
  });
  check(String(hidden.without) === String(hidden.behind), `a hand behind the sphere is hidden ${JSON.stringify(hidden)}`);
  check(String(hidden.without) !== String(hidden.biased), 'uDepthBias brings it forward');
  check(String(hidden.without) !== String(hidden.before), 'a hand before the sphere shows');

  await place({ left: { aim: [-25, 3, 9] }, right: { aim: [24, 3, 5] } });
  await h.shot('look-corners');
  await place({ left: { aim: [-6, 20, 14] }, right: { aim: [7, 18, 16] } });
  await h.shot('look-centre');
  await place({ left: { aim: [10, 6, 4] }, right: { aim: [-2, 12, 10] } });
  await h.shot('look-crossed');

  await place(idle);
  await h.game((game) => (game.handLook.setLight({ tint: '#ff8fd0' }), game.time.advance(0)));
  await h.shot('look-pink');
  await h.game((game) => (game.handLook.setLight({ tint: '#ffe9d6', direction: [-1, 0.2, 0.3] }), game.time.advance(0)));
  await h.shot('look-side-light');
  await h.game((game) => game.handLook.setLight({ direction: [-0.4, 0.8, 0.45] }));
  for (const hand of [2, 4]) {
    await h.game((game, hand) => (game.pipeline.setPixelScale({ hand }), game.time.advance(0)), hand);
    await h.shot(`look-pixel-${hand}`);
  }
  await h.game((game) => game.pipeline.setPixelScale({ hand: 3 }));

  // Wherever the hand is, its forearm changes no pixel on the border of the screen.
  const sweep = await h.game((game) => {
    const gl = game.pipeline.renderer.getContext();
    const [w, hh] = game.pipeline.sizes.hand;
    const read = (on) => {
      for (const side of ['left', 'right']) game.hands[side].forearm.object.visible = on;
      game.pipeline.render();
      const out = new Uint8Array(w * hh * 4);
      gl.readPixels(0, 0, w, hh, gl.RGBA, gl.UNSIGNED_BYTE, out);
      return out;
    };
    for (const side of ['left', 'right']) game.hands[side].rig.mesh.visible = false;
    const base = read(false);
    const bad = [];
    let places = 0;
    let least = Infinity;
    for (const pose of [window.__idle, 'fist', 'palm-down', 'splayed'])
      for (const x of [-40, -24, -8, 8, 24, 40])
        for (const y of [2, 14, 26, 34])
          for (const z of [-25, -8, 8, 18, 30]) {
            for (const side of ['left', 'right']) {
              const hand = game.hands[side];
              hand.setPose(pose);
              hand.aim(game.camera.position.clone().set(x, y, z));
              hand.snap();
            }
            const now = read(true);
            let border = 0;
            let seen = 0;
            for (let i = 0; i < now.length; i += 4) {
              if (now[i] === base[i] && now[i + 1] === base[i + 1] && now[i + 2] === base[i + 2]) continue;
              const px = (i / 4) % w;
              const py = Math.floor(i / 4 / w);
              seen++;
              if (px === 0 || py === 0 || px === w - 1 || py === hh - 1) border++;
            }
            places++;
            if (border) bad.push([pose.id ?? pose, x, y, z, border]);
            if (Math.abs(x) < 10 && y === 14 && z === -8) least = Math.min(least, seen);
          }
    for (const side of ['left', 'right']) game.hands[side].rig.mesh.visible = true;
    return { places, bad, least };
  });
  check(sweep.bad.length === 0, `forearms dissolve before the screen edge at ${sweep.places} places ${JSON.stringify(sweep.bad.slice(0, 5))}`);
  check(sweep.least > 500, `forearms show when the hands are mid-scene (${sweep.least} px at least)`);
} finally {
  await h.close();
}
console.log('check-look ok');
