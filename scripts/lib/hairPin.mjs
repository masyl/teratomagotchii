/**
 * His three first patches as numbers: where every corner of their locks is and which colour every triangle of his skin has, in five states.
 * The digests in check-hair.mjs were taken before his hair became a list of patches: at their first length the three never change.
 */
export const pinHair = async (game, picture) => {
  const { gotchii } = game;
  const root = game.interactables.get('gotchii').object3D;
  const hair = root.children.find((o) => o.name === 'hair');
  const skin = root.children[0].children[0];
  const digest = async (array, count) => {
    const text = Array.from(array.subarray(0, count), (v) => (Math.round(v * 500) / 500 + 0).toFixed(3)).join();
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
    return [...bytes.subarray(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  const out = {};
  const read = async (name) => {
    out[name] = [await digest(hair.geometry.attributes.position.array, 30 * 7 * 3), await digest(skin.geometry.attributes.color.array, Infinity)];
    if (!picture) return;
    for (const [renderer, texels] of [['classic', false], ['stable', false], ['stable', true]]) {
      game.pipeline.setRenderer(renderer);
      if (renderer === 'stable') game.pipeline.stable.set('texelGotchii', texels);
      const { data } = game.debug.pixels();
      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
      out[`${name} ${renderer}${texels ? ' texels' : ''}`] = [...bytes.subarray(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  };
  const point = gotchii.center().add({ x: -2, y: 6.6, z: 1.6 });
  await read('calm');
  gotchii.setCare({ tangle: 0.8 });
  game.time.advance(1);
  await read('tangled');
  gotchii.setCare({ tangle: 0, wet: 0.7 });
  game.time.advance(1);
  await read('wet');
  gotchii.setCare({ wet: 0 });
  for (let i = 0; i < 40; i++) (gotchii.blow({ way: { x: 0.8, y: 0, z: 0.6 }, amount: 1, dt: 1 / 60, by: 'handfan' }), game.time.advance(1 / 60));
  await read('wind');
  game.time.advance(2);
  for (let i = 0; i < 20; i++) gotchii.applyCare({ kind: 'comb', amount: 0.1, point, tool: 'comb', style: 'spike' });
  gotchii.trim({ point, by: 'scissors' });
  game.time.advance(1);
  await read('combed and cut');
  return out;
};
