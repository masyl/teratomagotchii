#!/usr/bin/env bun
/**
 * Every check, one after another, and a table of how each went (ARCHITECTURE §2):
 *
 *   bun run check:all                 the self-tests, the build, the smoke test, then each scripts/check-*.mjs
 *   bun run check:all ball smoke      these only
 *   bun run check:all --jobs 2        two side by side (what fails still runs again alone)
 *
 * What fails runs once more at the end, alone: other tracks load the machine, and a check that depends on time can fail from
 * that. The table keeps the two apart: "pass" at the first run, "pass, 2nd run", "FAIL" both times. What each one printed is in
 * shots/checks/<name>.log (the second run in <name>.2.log). Exit code 1 when one failed twice.
 *
 * A check that runs longer than LIMIT is stopped, with its browser, and counts as failed: "timed out". TTG_CHECK_LIMIT=<minutes> for another limit.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const logs = join(root, 'shots', 'checks');
mkdirSync(logs, { recursive: true });

/** The parts of check-integration.mjs, each a check of its own here. */
const PARTS = [.../const PARTS = \{\n([\s\S]*?)\n\};/.exec(readFileSync(join(root, 'scripts/check-integration.mjs'), 'utf8'))[1].matchAll(/^ {2}(\w+):/gm)].map(([, part]) => part);
/** What a check leaves out unless it is asked for. */
const WHOLE = { time: ['--whole'], update: ['--whole'], playcanvas: ['--whole'] };
const ALL = [
  ['rig', ['run', 'check:rig']],
  ['control', ['run', 'check:control']],
  ['build', ['run', 'build']],
  ['smoke', ['run', 'smoke']],
  // A new check script is found by its name.
  ...readdirSync(join(root, 'scripts')).sort().flatMap((file) => {
    const name = /^check-(.+)\.mjs$/.exec(file)?.[1];
    if (name === 'integration') return PARTS.map((part) => [`integration-${part}`, [`scripts/${file}`, '--part', part]]);
    return name ? [[name, [`scripts/${file}`, ...(WHOLE[name] ?? [])]]] : [];
  }),
];
const asked = process.argv.slice(2);
const at = asked.indexOf('--jobs');
const jobs = at < 0 ? 1 : Number(asked.splice(at, 2)[1]) || 1;
const unknown = asked.filter((name) => !ALL.some(([known]) => known === name));
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(', ')}. There are: ${ALL.map(([name]) => name).join(', ')}`);
  process.exit(1);
}

/** The longest that one check may take, ms: several times what the slowest one needs. */
const LIMIT = (Number(process.env.TTG_CHECK_LIMIT) || 30) * 60000;
/** What the harness may wait for the machine at one launch: it does not count. */
const MACHINE_WAIT = 10 * 60000;

/** This process and all it has started (Chrome is in a process group of its own). */
function family(pid) {
  const all = execFileSync('ps', ['-axo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\n').map((line) => line.trim().split(/\s+/).map(Number));
  const found = [pid];
  for (const one of found) found.push(...all.filter(([, parent]) => parent === one).map(([own]) => own));
  return found;
}

/** Stops a check and its browser at once: one that hangs may not answer to anything softer. */
function stop(pid) {
  for (const one of family(pid)) {
    try {
      process.kill(one, 'SIGKILL');
    } catch {
      // It has ended by itself.
    }
  }
}

const children = new Set();
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const { pid } of children) stop(pid);
    process.exit(1);
  });
}

/** @returns {Promise<{ ok: boolean, seconds: number, held: boolean, late: boolean }>} held: the harness waited for the machine; late: stopped at the limit */
function run(name, args, log) {
  const start = Date.now();
  let held = false;
  let late = false;
  return new Promise((done) => {
    const out = createWriteStream(join(logs, log));
    const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    children.add(child);
    const { pid } = child;
    let end = start + LIMIT;
    const watch = setInterval(() => {
      if (late || Date.now() < end) return;
      late = true;
      out.write(`\n[run-checks] timed out after ${time(Math.round((Date.now() - start) / 1000))}\n`);
      stop(pid);
    }, 1000);
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (data) => {
        if (String(data).includes('[harness] machine at')) {
          held = true;
          end += MACHINE_WAIT;
        }
        out.write(data);
      });
    }
    child.on('close', (code) => {
      children.delete(child);
      clearInterval(watch);
      out.end();
      done({ ok: code === 0 && !late, late, seconds: Math.round((Date.now() - start) / 1000), held });
    });
  });
}

const said = ({ ok, late }) => (ok ? 'pass' : late ? 'FAIL, timed out' : 'FAIL');
const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const rows = [];
const todo = ALL.filter(([known]) => !asked.length || asked.includes(known));
await Promise.all(Array.from({ length: jobs }, async () => {
  for (let next = todo.shift(); next; next = todo.shift()) {
    const [name, args] = next;
    const first = await run(name, args, `${name}.log`);
    rows.push({ name, args, first });
    console.log(`${name.padEnd(22)}${said(first)}  ${time(first.seconds)}`);
  }
}));
for (const row of rows.filter(({ first }) => !first.ok)) {
  process.stdout.write(`${row.name.padEnd(22)}again, alone: `);
  row.second = await run(row.name, row.args, `${row.name}.2.log`);
  console.log(`${said(row.second)}  ${time(row.second.seconds)}`);
}

console.log('\n| Check | Result | Time |\n| --- | --- | --- |');
for (const { name, first, second } of rows) {
  const result = first.ok ? 'pass' : second.ok ? 'pass, 2nd run' : said(second);
  const times = [first, second].filter(Boolean).map(({ seconds, held }) => time(seconds) + (held ? ' (waited for the machine)' : ''));
  console.log(`| ${name} | ${result} | ${times.join(', ')} |`);
}
const bad = rows.filter(({ first, second }) => !first.ok && !second.ok);
console.log(`\n${rows.length - bad.length} of ${rows.length} pass`);
process.exitCode = bad.length ? 1 : 0;
