#!/usr/bin/env bun
/**
 * The formula of his skin on the graphics card (docs/BODY.md part 3.8, src/body/card.js) says what the one in JS says: positions within 0.1 mm, on every shape, with every kind of stroke, a
 * cast, holes and lids from sealed to wide open, held, and inside out. And where there is no card, or it is lost, he goes on without it.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const game = await launch({ view: 'told' });
try {
  const all = await game.page.evaluate(async () => {
    const { createBody, settle, tidy } = await import('/src/body/index.js');
    const { SHAPES } = await import('/src/body/first/index.js');
    const { cardOf } = await import('/src/body/card.js');
    const asked = performance.now();
    while (!cardOf()) {
      if (performance.now() - asked > 20000) throw new Error('no card');
      await new Promise((go) => setTimeout(go, 5));
    }
    const made = performance.now() - asked;
    const strokes = (n) => Array.from({ length: n }, (_, i) => [
      { do: 'pull', at: [(i * 77) % 180, ((i * 31) % 120) - 60], depth: 20, reach: 6, core: 0.2, by: [Math.sin(i) * 0.6, Math.cos(i * 2) * 0.6, Math.sin(i * 3) * 0.6] },
      { do: 'press', at: [-((i * 53) % 180), ((i * 41) % 120) - 60], depth: 30, reach: 8, core: 0.5, along: [Math.sin(i), 1, Math.cos(i)], amount: i % 4 ? 0.12 : -0.12 },
      { do: 'turn', at: [(i * 29) % 180, 20], depth: 10, reach: 7, core: 0.1, about: [0.3, 1, Math.sin(i)], angle: 14 },
      { do: 'pull', at: [-((i * 37) % 180), 40], depth: 5, reach: 5, core: 0, by: [0.5, 0.3, -0.4], broad: [2, 1, 0] },
    ][i % 4]);
    const more = (recipe, n) => ({ ...recipe, flesh: { ...recipe.flesh, strokes: [...recipe.flesh.strokes, ...strokes(n)] } });
    const open = (recipe, to) => ({ ...recipe, parts: recipe.parts.map((part) => (part.open === undefined ? part : { ...part, open: to })) });
    const cases = Object.entries(SHAPES).flatMap(([name, recipe]) => [
      [name, recipe, {}], [`${name}, held`, recipe, { lying: false }], [`${name}, inside out`, recipe, { inside: true }],
      ...[0, 0.05, 0.09, 0.3, 1].map((to) => [`${name}, all open ${to}`, open(recipe, to), {}]),
      [`${name}, 30 strokes more`, more(recipe, 30), {}],
    ]);
    cases.push(['a cast', settle(more(SHAPES.round, 60)), {}]);
    const rows = [];
    for (const [name, recipe, how] of cases) {
      // From another shape of the same parts, as when he is shaped.
      const like = createBody({ ...recipe, flesh: { ...recipe.flesh, sag: 1.3 } }, how);
      // What is asked beside his mesh: spots of the skin all over him, and the same ones 0 … 40 % deep.
      const [some, deep] = [500, 40];
      const make = () => Float32Array.from({ length: some * 6 }, (_, k) => {
        const [i, a, isDeep] = [Math.floor(k / 3) % some, k % 3, k >= some * 3];
        const [y, r] = [1 - (2 * i + 1) / some, i * 2.399963];
        return [Math.cos(r) * Math.sqrt(1 - y * y), y, Math.sin(r) * Math.sqrt(1 - y * y)][a] * (isDeep ? 1 - ((i % 9) + 1) / 9 * (deep / 100) : 1);
      });
      if (like.told('some', make)) throw new Error('it is known before it was asked');
      const [a, b] = [0, 1].map(() => like.mesh({ rows: 36, fine: 2, thickness: false }));
      const [byPage, byCard] = [0, 1].map(() => createBody(tidy(recipe), { ...how, like }));
      byPage.fit(a);
      byCard.fit(b, cardOf());
      if (!b.web || b.way) throw new Error(`${name}: the page did it`);
      const drawn = new Uint8Array(a.count);
      for (let i = 0; i < a.web.drawn; i += 3) if (a.index[i] !== a.index[i + 1]) for (let k = 0; k < 3; k++) drawn[a.index[i + k]] = 1;
      const row = { name, off: 0, look: 0, turned: 0, stretched: 0, size: Math.abs(byPage.measured.numbers[3] / byCard.measured.numbers[3] - 1), where: '', turns: [] };
      for (let i = 0; i < a.count; i++) {
        if (!drawn[i]) continue;
        const [p, q] = [a, b].map(({ position, normal }) => [...position.subarray(i * 3, i * 3 + 3), ...normal.subarray(i * 3, i * 3 + 3)]);
        const off = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        // On the very edge of a cap that is too tight a rounding decides on which side it is, in JS too.
        if (i >= a.web.spots && byPage.caps.some(({ dir, cos }) => Math.abs(dir.reduce((sum, v, k) => sum + v * a.globe[i * 3 + k], 0) - cos) < 1e-6)) continue;
        if (!(off <= row.off)) Object.assign(row, { off, where: i < a.web.spots ? 'ball' : byPage.caps[a.web.first.findLastIndex((from) => from <= i)].id });
        row.look = Math.max(row.look, Math.abs(a.wall[i] - b.wall[i]), Math.abs(a.rim[i] - b.rim[i]));
        const turned = (Math.acos(Math.min(1, p[3] * q[3] + p[4] * q[4] + p[5] * q[5])) * 180) / Math.PI;
        if (i < a.web.spots) row.turns.push(turned);
        if (i < a.web.spots) row.stretched = Math.max(row.stretched, Math.abs(a.stretch[i * 2] - b.stretch[i * 2]), Math.abs(a.stretch[i * 2 + 1] - b.stretch[i * 2 + 1]));
      }
      const told = byCard.told('some', make);
      const points = make();
      row.told = 0;
      for (let i = 0; i < some * 2; i++) {
        const d = [0, 1, 2].map((k) => points[i * 3 + k]);
        const long = Math.hypot(...d);
        const at = byPage.many(d.map((v) => v / long), i < some ? 0 : (1 - long) * 100, [0, 0, 0]);
        row.told = Math.max(row.told, Math.hypot(...at.map((v, k) => v - told[i * 3 + k])));
      }
      row.turns.sort((x, y) => x - y);
      row.turned = [0.5, 0.99, 1].map((k) => +row.turns[Math.min(row.turns.length - 1, Math.floor(row.turns.length * k))].toFixed(2));
      delete row.turns;
      rows.push(row);
    }
    // Asked a picture ahead: his mesh is still the one before until then, his parts go elsewhere, and what was asked in between does not count.
    let early = 0;
    // (A triangle that a patch covers is only one spot of it three times.)
    const compare = (a, b, { caps }) => {
      // Not the very edge of a cap that is too tight, as above.
      const isEdge = (v) => v >= a.web.spots * 3 && caps.some(({ dir, cos }) => Math.abs(dir.reduce((sum, w, k) => sum + w * a.globe[v + k], 0) - cos) < 1e-6);
      for (let i = 0; i < a.web.drawn; i++) if (a.index[i - (i % 3)] !== a.index[i - (i % 3) + 1] && !isEdge(a.index[i] * 3)) for (let k = 0, v = a.index[i] * 3; k < 3; k++) early = Math.max(early, Math.abs(a.position[v + k] - b.position[v + k]));
    };
    for (const recipe of Object.values(SHAPES)) {
      const to = (by) => tidy({ ...recipe, flesh: { ...recipe.flesh, sag: 1 + by / 20 }, parts: recipe.parts.map((part) => (part.kind === 'eye' ? { ...part, at: [part.at[0] + by, part.at[1]] } : part)) });
      const like = createBody(to(0));
      const [a, b] = [0, 1].map(() => like.mesh({ rows: 36, fine: 2, thickness: false }));
      const before = b.globe.slice();
      const [other, next] = [2, 5].map((by) => createBody(to(by), { like }));
      for (const one of [next, other, next]) one.ask(b, cardOf());
      if (before.some((v, i) => v !== b.globe[i])) throw new Error('ahead: his mesh is another one already');
      next.fit(b, cardOf());
      createBody(to(5), { like }).fit(a);
      compare(a, b, next);
      other.fit(b, cardOf());
      createBody(to(2), { like }).fit(a);
      compare(a, b, other);
    }
    // How long: a slider that moves, at High.
    const times = {};
    for (const [name, recipe] of [['round', SHAPES.round], ['round with 30 strokes more', more(SHAPES.round, 30)]]) {
      let body = createBody(recipe);
      const mesh = body.mesh({ rows: 56, fine: 3, thickness: false });
      for (const [who, card] of [['page', null], ['card', cardOf()]]) {
        const ms = [];
        for (let i = 0; i < 9; i++) {
          body = createBody({ ...recipe, flesh: { ...recipe.flesh, sag: 1 + i * 0.1 } }, { like: body });
          await new Promise((go) => setTimeout(go, 4));
          const at = performance.now();
          body.fit(mesh, card);
          ms.push(performance.now() - at);
        }
        times[`${name}, ${who}`] = +ms.sort((x, y) => x - y)[4].toFixed(1);
      }
    }
    // Gone in the middle of it: the page goes on by itself.
    const body = createBody(SHAPES.round);
    const [mesh, same] = [0, 1].map(() => body.mesh({ rows: 14, fine: 1, thickness: false }));
    const card = cardOf();
    card.dispose();
    const next = createBody({ ...SHAPES.round, flesh: { ...SHAPES.round.flesh, sag: 2 } }, { like: body });
    next.fit(mesh, card);
    createBody(next.recipe, { like: body }).fit(same);
    const lost = { off: mesh.position.reduce((most, v, i) => Math.max(most, Math.abs(v - same.position[i])), 0), again: cardOf() };
    return { made, rows, early, times, lost };
  });
  if (process.argv.includes('--all')) for (const row of all.rows) console.log(JSON.stringify(row));
  const worst = (key) => all.rows.reduce((a, b) => (b[key] > a[key] ? b : a));
  assert(all.rows.every(({ off, look, size }) => off < 0.01 && look < 0.03 && size < 1e-4), JSON.stringify([worst('off'), worst('look'), worst('size')]));
  console.log(`ok  the card has every spot where the page has it: ${all.rows.length} shapes, ${(worst('off').off * 10).toFixed(4)} mm at most (${worst('off').name}, ${worst('off').where})`);
  assert(all.rows.every(({ told }) => told < 0.01), JSON.stringify(worst('told')));
  console.log(`ok  and what is asked beside his mesh, on his skin and in him: ${(worst('told').told * 10).toFixed(4)} mm at most (${worst('told').name})`);
  assert(all.rows.every(({ turned }) => turned[1] < 3), JSON.stringify(all.rows.filter(({ turned }) => turned[1] >= 3)));
  console.log(`ok  and its normals, of 99 % of the spots: ${Math.max(...all.rows.map(({ turned }) => turned[1]))}° at most`);
  assert(all.early < 0.01, `ahead: ${all.early} cm`);
  console.log(`ok  asked a picture ahead he is the same, his parts moved too: ${(all.early * 10).toFixed(4)} mm at most`);
  assert(all.lost.off < 1e-6 && all.lost.again === null, JSON.stringify(all.lost));
  console.log(`ok  a card that is lost is not missed`);
  console.log(`    made in ${Math.round(all.made)} ms; ms for another shape at High: ${JSON.stringify(all.times)}`);
} finally {
  await game.close();
}
