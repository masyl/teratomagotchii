import { launch } from './lib/harness.mjs';
const phone = process.argv[2] === 'phone', q = process.argv[3] ?? '';
const h = await launch({ size: phone ? [390,844] : [1280,800], phone, near: true, query: 'fresh=1&fast=1&' + q });
try {
  await h.game((g) => { const W='f'.repeat(256); const D=[['snail',-28,-22,8],['skull',32,-28,-10],['strawberry',2,57,0],['moon',62,22,0],['goldfish',-60,25,12],['comet',120,10,0],['beetle',160,20,0],['ghost',200,0,0],['rainbow',240,20,0]];
    g.gotchii.tattoo(D.map(([design,az,el,turn],i)=>({id:'t'+i,kind:'tattoo',design,at:[az,el],turn,size:1.8,wear:0,left: W}))); g.time.advance(1); });
  const n = phone ? 'p' : 'd';
  await h.shot('t-'+n+'-wide');
  await h.game((g) => { g.near.look(); g.time.advance(2); });
  await h.shot('t-'+n+'-near');
  if (!phone) for (let i=0;i<2;i++) { await h.game((g) => { for (let k=0;k<2;k++){g.near.around(1); g.time.advance(2);} }); await h.shot('t-'+n+'-near'+(i+1)); }
} finally { await h.close(); }
