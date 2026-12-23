#!/usr/bin/env bun
/**
 * Headless load of the game with a console-error check and a screenshot (ARCHITECTURE §2):
 *
 *   bun run smoke                                  every package real → shots/smoke.png
 *   bun run smoke --only gotchii,objects        these real, all others stubs
 *   bun run smoke --stub hud                    these stubs
 *   bun run smoke --query "lang=fr&px=4" --size 390x844 --shot narrow
 *   bun run smoke --eval "game.debug.click('sponge'); return game.state().controls"
 *
 * With every package real it also draws a frame in both renderers and with every switch of the rendering menu, so a change
 * that breaks the stable renderer (ARCHITECTURE §15) shows here, and checks that texel shading is off when nothing asks for it.
 *
 * --eval (repeatable) is the body of `async (game) => { … }`: its value is printed as JSON; a throw
 * or `false` fails the run. Exit code 1 on any page error, console error or failed eval.
 */
import { launch } from './lib/harness.mjs';

const args = { only: [], stub: [], query: '', size: [1280, 800], evals: [], shot: 'smoke' };
const argv = process.argv.slice(2);
while (argv.length) {
  const option = argv.shift();
  const value = argv.shift();
  if (value === undefined) throw new Error(`${option} needs a value`);
  if (option === '--only' || option === '--stub') args[option.slice(2)] = value.split(',').filter(Boolean);
  else if (option === '--query' || option === '--shot') args[option.slice(2)] = value;
  else if (option === '--size') args.size = value.split('x').map(Number);
  else if (option === '--eval') args.evals.push(value);
  else throw new Error(`Unknown option ${option}`);
}

/** In the page: a frame of every way to draw. → what is wrong, as texts. */
const drawAll = (game) => {
  const { pipeline, handLook, scenes } = game;
  const { stable } = pipeline;
  const wrong = [];
  const kept = stable.settings();
  if (!/[?&]texels=/.test(location.search) && kept.texels.length) wrong.push(`texel shading is on by default: ${kept.texels}`);
  const draw = (name, id) => {
    const { data } = game.debug.pixels();
    if (pipeline.rendererId !== id) wrong.push(`${name}: fell back to ${pipeline.rendererId}`);
    if (new Set(new Uint32Array(data.buffer)).size < 20) wrong.push(`${name}: the picture is empty`);
    pipeline.setRenderer(id);
  };
  const both = (name) => {
    for (const id of pipeline.renderers) {
      pipeline.setRenderer(id);
      draw(`${id}, ${name}`, id);
    }
  };
  both('as it starts');
  const { marked } = pipeline;
  for (const it of game.interactables.list()) {
    pipeline.marked = [it.object3D];
    draw(`stable, ${it.id} outlined`, 'stable');
  }
  pipeline.marked = marked;
  for (const name of ['dither', 'fine', 'texelObjects', 'texelHands', 'texelGotchii']) {
    const was = stable.options[name];
    stable.set(name, !was);
    draw(`stable, ${name} ${!was}`, 'stable');
    stable.set(name, was);
  }
  const { forearms } = handLook;
  handLook.setForearms(!forearms);
  both(`forearms ${!forearms}`);
  handLook.setForearms(forearms);
  const { lampOn } = scenes;
  scenes.setLamp(!lampOn);
  both(`lamp ${!lampOn}`);
  scenes.setLamp(lampOn);
  pipeline.setRenderer(kept.id);
  return wrong;
};

try {
  const h = await launch(args);
  try {
    console.log(`loaded: ${JSON.stringify(await h.game((game) => game.loaded))}`);
    for (const body of args.evals) {
      try {
        const value = await h.game(`async (game) => { ${body}\n}`);
        console.log(JSON.stringify(value));
        if (value === false) h.errors.push(`eval returned false: ${body}`);
      } catch (err) {
        h.errors.push(`eval failed: ${body}\n${err.message}`);
      }
    }
    console.log(await h.shot(args.shot));
    if (!args.only.length && !args.stub.length) {
      const wrong = await h.game(drawAll);
      h.errors.push(...wrong);
      if (!wrong.length) console.log('both renderers draw, with every switch');
    }
  } finally {
    await h.close();
  }
  console.log('smoke ok');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
