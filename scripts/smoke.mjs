#!/usr/bin/env node
/**
 * Headless load of the game with a console-error check and a screenshot (ARCHITECTURE §2):
 *
 *   npm run smoke                                  every package real → shots/smoke.png
 *   npm run smoke -- --only gotchii,objects        these real, all others stubs
 *   npm run smoke -- --stub hud                    these stubs
 *   npm run smoke -- --query "lang=fr&hand=4" --size 390x844 --shot phone
 *   npm run smoke -- --eval "game.debug.click('sponge'); return game.state().controls"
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
  } finally {
    await h.close();
  }
  console.log('smoke ok');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
