#!/usr/bin/env bun
/** Hand look: shots under shots/look-*.png, and forearms that never reach the edge of the screen, and hands that fade out without them. */
import { readFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

/** Without forearms: how solid the last pixel of a hand may be, past its wrist (0.61 is a round corner of the heel, looked at). */
const HARDEST = 0.65;

const h = await launch({ only: ['look'], query: 'renderer=classic' });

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
  for (const step of [0, 2, 1]) {
    const size = await h.game((game, step) => (game.pipeline.setDensity(step), game.time.advance(0), game.pipeline.pixel.size), step);
    if (step !== 1) await h.shot(`look-pixel-${size}`); // 1: back to the default
  }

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

  // Without forearms: every game pose fades out at the wrist, wherever the hand is, at every density.
  await place(idle);
  const withArms = await h.shot('look-forearms-on');
  await h.game((game) => (game.handLook.setForearms(false), game.time.advance(0)));
  await h.shot('look-forearms-off');
  const fade = await h.game(async (game) => {
    const { GAME_POSES } = await import(`${location.origin}/src/input/gamePoses.js`);
    const { pipeline, camera } = game;
    const V = camera.position.constructor;
    const half = (h) => { // half float → number
      const e = (h >> 10) & 31;
      const m = h & 1023;
      return (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024));
    };
    const worst = [];
    let walks = 0;
    let shown = 0;
    let armPixels = 0;
    for (const [step, size] of pipeline.steps.entries()) {
      pipeline.setDensity(step);
      const [w, hh] = pipeline.sizes.hand;
      const data = new Uint16Array(w * hh * 4);
      for (const pose of Object.values(GAME_POSES))
        for (const x of [-22, 4, 22])
          for (const [y, z] of [[7, 12], [7, -14], [20, 0], [24, -20]])
            for (const side of ['left', 'right']) {
              const other = game.hands[side === 'left' ? 'right' : 'left'];
              other.aim(new V(400, 0, 0));
              other.snap();
              const hand = game.hands[side];
              hand.setPose(pose);
              hand.aim(pose.id === 'rest' ? new V(side === 'left' ? -22 : 22, 3, 16) : new V(x, y, z)); // it only rests
              hand.snap();
              pipeline.render();
              pipeline.renderer.readRenderTargetPixels(pipeline.handsTarget, 0, 0, w, hh, data);
              const screen = (p) => p.clone().project(camera);
              const down = hand.material.uniforms.uWristDown.value;
              const a = screen(hand.wrist);
              const b = screen(hand.wrist.clone().add(down));
              const d = [((b.x - a.x) * w) / 2, ((b.y - a.y) * hh) / 2]; // one cm, in pixels
              const start = [((a.x + 1) * w) / 2, ((a.y + 1) * hh) / 2];
              const unit = Math.hypot(...d);
              // Every pixel past the wrist, as wide as the heel, whose next pixel toward the elbow is empty:
              // how solid is the end of the hand?
              const g = (px, py) => {
                if (px < 0 || py < 0 || px >= w || py >= hh) return 1; // cut by the screen: no end of the hand
                const i = (py * w + px) * 4;
                return half(data[i + 3]) > 0.5 ? half(data[i + 1]) : 0;
              };
              const [ux, uy] = [d[0] / unit, d[1] / unit];
              let hardest = 0;
              let ends = 0;
              const reach = Math.ceil(6 * unit);
              for (let py = Math.floor(start[1] - reach); py <= start[1] + reach; py++)
                for (let px = Math.floor(start[0] - reach); px <= start[0] + reach; px++) {
                  const [rx, ry] = [px + 0.5 - start[0], py + 0.5 - start[1]];
                  const past = (rx * ux + ry * uy) / unit;
                  if (past < 0.5 || Math.abs(rx * uy - ry * ux) > 4 * unit) continue;
                  if (px < 0 || py < 0 || px >= w || py >= hh || g(px, py) === 0 || g(px + Math.round(ux), py + Math.round(uy)) > 0) continue;
                  ends++;
                  hardest = Math.max(hardest, g(px, py));
                }
              if (!ends) continue;
              walks++;
              worst.push([+hardest.toFixed(2), pose.id, size, side, x, y, z]);
              for (let i = 0; i < data.length; i += 4) if (half(data[i + 3]) > 0.5 && half(data[i + 1]) > 0.99) shown++;
            }
    }
    pipeline.setDensity(1);
    // Of the arm's mesh nothing is left but the wrist.
    for (const side of ['left', 'right']) {
      const { position } = game.hands[side].forearm.object.geometry.attributes;
      const p = new V();
      for (let i = 0; i < position.count; i++) if (p.fromBufferAttribute(position, i).distanceTo(game.hands[side].wrist) > 6) armPixels++;
    }
    worst.sort((a, b) => b[0] - a[0]);
    return { walks, worst: worst.slice(0, 6), middle: worst[worst.length >> 1][0], shown, armPixels };
  });
  check(fade.walks > 400 && fade.worst[0][0] <= HARDEST, `without forearms the hand fades to nothing, ${fade.walks} hands, the last pixels ${fade.middle} solid at the median, at most ${JSON.stringify(fade.worst)}`);
  check(fade.shown > 0 && fade.armPixels === 0, 'the hands stay solid, no arm is left');
  await h.game((game) => game.handLook.setForearms(true));
  await place(idle);
  const back = await h.shot('look-forearms-on-again');
  check(readFileSync(withArms).equals(readFileSync(back)), 'forearms come back as they were');
} finally {
  await h.close();
}
console.log('check-look ok');
