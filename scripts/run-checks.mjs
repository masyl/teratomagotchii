#!/usr/bin/env bun
/**
 * Every check, one after another, and a table of how each went (ARCHITECTURE §2):
 *
 *   bun run check:all                 the self-tests, the build, the smoke test, then each scripts/check-*.mjs
 *   bun run check:all ball smoke      these only
 *
 * What fails runs once more at the end, alone: other tracks load the machine, and a check that depends on time can fail from
 * that. The table keeps the two apart: "pass" at the first run, "pass, 2nd run", "FAIL" both times. What each one printed is in
 * shots/checks/<name>.log (the second run in <name>.2.log). Exit code 1 when one failed twice.
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const logs = join(root, 'shots', 'checks');
mkdirSync(logs, { recursive: true });

const ALL = [
  ['rig', ['run', 'check:rig']],
  ['control', ['run', 'check:control']],
  ['build', ['run', 'build']],
  ['smoke', ['run', 'smoke']],
  // A new check script is found by its name.
  ...readdirSync(join(root, 'scripts')).sort().flatMap((file) => {
    const name = /^check-(.+)\.mjs$/.exec(file)?.[1];
    return name ? [[name, [`scripts/${file}`]]] : [];
  }),
];
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !ALL.some(([known]) => known === name));
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(', ')}. There are: ${ALL.map(([name]) => name).join(', ')}`);
  process.exit(1);
}

let child;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => (child?.kill(signal), process.exit(1)));

/** @returns {Promise<{ ok: boolean, seconds: number, held: boolean }>} held: the harness waited for the machine */
function run(name, args, log) {
  const start = Date.now();
  let held = false;
  return new Promise((done) => {
    const out = createWriteStream(join(logs, log));
    child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (data) => {
        held ||= String(data).includes('[harness] machine at');
        out.write(data);
      });
    }
    child.on('close', (code) => {
      out.end();
      done({ ok: code === 0, seconds: Math.round((Date.now() - start) / 1000), held });
    });
  });
}

const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const rows = [];
for (const [name, args] of ALL.filter(([known]) => !asked.length || asked.includes(known))) {
  process.stdout.write(`${name.padEnd(14)}`);
  const first = await run(name, args, `${name}.log`);
  rows.push({ name, args, first });
  console.log(`${first.ok ? 'pass' : 'FAIL'}  ${time(first.seconds)}`);
}
for (const row of rows.filter(({ first }) => !first.ok)) {
  process.stdout.write(`${row.name.padEnd(14)}again, alone: `);
  row.second = await run(row.name, row.args, `${row.name}.2.log`);
  console.log(`${row.second.ok ? 'pass' : 'FAIL'}  ${time(row.second.seconds)}`);
}

console.log('\n| Check | Result | Time |\n| --- | --- | --- |');
for (const { name, first, second } of rows) {
  const result = first.ok ? 'pass' : second.ok ? 'pass, 2nd run' : 'FAIL';
  const times = [first, second].filter(Boolean).map(({ seconds, held }) => time(seconds) + (held ? ' (waited for the machine)' : ''));
  console.log(`| ${name} | ${result} | ${times.join(', ')} |`);
}
const bad = rows.filter(({ first, second }) => !first.ok && !second.ok);
console.log(`\n${rows.length - bad.length} of ${rows.length} pass`);
process.exitCode = bad.length ? 1 : 0;
