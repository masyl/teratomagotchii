import { launch } from './lib/harness.mjs';
for (const [size, phone] of [[[1280,800],false],[[390,844],true]]) {
  const h = await launch({ size, phone, near: true, query: 'fresh=1&fast=1' });
  try {
    const m = () => h.game((game) => {
      const px = game.pipeline.pixel.size, c = game.gotchii.center();
      // 3.6 cm across at three places on the front
      const at = (az, el) => { const d = Math.PI/180, r = 7; const p = (a,e)=>[c.x+r*Math.sin(a*d)*Math.cos(e*d), c.y+r*Math.sin(e*d), c.z+r*Math.cos(a*d)*Math.cos(e*d)];
        const h=14.7, s=(a,b)=>{const A=game.debug.screenOf(p(...a)),B=game.debug.screenOf(p(...b));return +(Math.hypot(A.x-B.x,A.y-B.y)/px).toFixed(1)};
        return [s([az-h,el],[az+h,el]), s([az,el-h],[az,el+h])]; };
      return { px, front: at(0,20), low: at(0,-20), side: at(45,20), top: at(0,60), near: game.near.state() };
    });
    await h.game((g) => g.time.advance(1));
    console.log(size, JSON.stringify(await m()));
    await h.shot('m-' + size[0]);
    await h.game((g) => { g.near.look(); g.time.advance(2); });
    console.log(size, JSON.stringify(await m()));
    await h.shot('m-near-' + size[0]);
  } finally { await h.close(); }
}
