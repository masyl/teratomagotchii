#!/usr/bin/env bun
/**
 * The game of a terminal and its pages (docs/VIEWS.md parts 9 and 13): what the server lets in and what it refuses, a story told to its end by typing and
 * by the page's own buttons in turn, in both sizes and languages, the terminal stopped and started again, and what is saved. The terminal is a real one:
 * what is typed in it is typed. Its saved game is in a directory of its own, never the player's. Shots: shots/live-*.png.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createCore } from '../src/game/core.js';
import { lines } from '../src/views/shared/told.js';
import { agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { reference, TODAY, VISITOR } from './lib/playthrough.mjs';
import { serve } from './lib/serve.mjs';
import { stories, world } from './lib/texts.mjs';

const root = resolve(import.meta.dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'ttg-live-'));
const PATIENCE = 15000;

async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}
async function until(what, fn) {
  const end = Date.now() + PATIENCE;
  for (;;) {
    const found = await fn();
    if (found) return found;
    if (Date.now() > end) throw new Error(`waited in vain for ${typeof what === 'function' ? what() : what}`);
    await new Promise((done) => setTimeout(done, 20));
  }
}
const plain = (value) => JSON.parse(JSON.stringify(value));

// ─── The server alone ───

/** A page without a browser: what it hears, and why its socket was closed. */
async function client(url, { origin = new URL(url).origin, host } = {}) {
  const socket = new WebSocket(`${url.replace('http', 'ws')}link`, { headers: { ...(origin && { Origin: origin }), ...(host && { Host: host }) } });
  const heard = [];
  const it = { socket, heard, closed: null, isOpen: false, ask: (message) => socket.send(typeof message === 'string' || message instanceof Uint8Array ? message : JSON.stringify(message)) };
  socket.onmessage = ({ data }) => heard.push(JSON.parse(data));
  socket.onopen = () => (it.isOpen = true);
  socket.onerror = () => {};
  socket.onclose = ({ code }) => (it.closed = code);
  await until('an answer of the server', () => heard.length || it.closed !== null);
  return it;
}
/** What a raw request gets: no client tidies its path or its names up. → the status */
const raw = (port, text) =>
  new Promise((done, fail) => {
    const socket = connect(port, '127.0.0.1', () => socket.write(text));
    let got = '';
    socket.on('data', (data) => (got += data));
    socket.on('error', fail);
    socket.on('close', () => done(got));
  });
const get = (port, path, host = `localhost:${port}`) => raw(port, `GET ${path} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`);

{
  const dist = join(temp, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<title>the page</title>');
  writeFileSync(join(dist, 'assets/a.js'), 'export {};');
  writeFileSync(join(temp, 'secret.txt'), 'the secret');
  mkdirSync(join(temp, 'dist-other'));
  writeFileSync(join(temp, 'dist-other/secret.txt'), 'the secret');
  const core = createCore({ world, stories, today: TODAY });
  const server = serve({ core, dist, port: 0, pulse: 0.05 });
  const { url, port } = server;
  try {
    await check('the files of the build, and nothing beside it', async () => {
      assert.match(await get(port, '/?link=1&view=told'), /^HTTP\/1.1 200[\s\S]*the page/);
      assert.match(await get(port, '/assets/a.js'), /200[\s\S]*javascript/);
      for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/%2e%2e%2fsecret.txt', '/assets/..%2f..%2fsecret.txt', '/..%2fdist-other/secret.txt', '/%', '/%00', '/assets', '/none.js']) {
        const got = await get(port, path);
        assert(/^HTTP\/1.1 4\d\d/.test(got) && !got.includes('the secret'), `${path}: ${got.slice(0, 80)}`);
      }
      assert.match(await raw(port, `POST / HTTP/1.1\r\nHost: localhost:${port}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`), /^HTTP\/1.1 405/);
    });

    await check('this machine alone', async () => {
      const others = Object.values(networkInterfaces()).flat().filter(({ family, internal }) => family === 'IPv4' && !internal).map(({ address }) => address);
      for (const address of others) {
        const isThere = await new Promise((done) => {
          const socket = connect({ port, host: address, timeout: 2000 }, () => (socket.destroy(), done(true)));
          socket.on('error', () => done(false));
          socket.on('timeout', () => (socket.destroy(), done(false)));
        });
        assert.equal(isThere, false, 'the network can reach it');
      }
      return `${others.length} other addresses tried`;
    });

    await check('only a page that it served', async () => {
      const page = await client(url);
      assert.deepEqual(page.heard, [{ hello: plain(core.state()) }]);
      page.socket.close();
      const numbers = await client(`http://127.0.0.1:${port}/`);
      assert.equal(numbers.isOpen, true);
      numbers.socket.close();
      const strangers = [{ origin: null }, { origin: 'null' }, { origin: 'https://teratomagotchii.helpinghands.dev' }, { origin: `http://localhost:${port + 1}` }, { origin: `https://localhost:${port}` }, { origin: `http://localhost.evil.test:${port}` }, { origin: `http://evil.test:${port}`, host: `evil.test:${port}` }];
      for (const stranger of strangers) {
        const { heard, isOpen } = await client(url, stranger);
        assert.deepEqual([heard, isOpen], [[], false], JSON.stringify(stranger));
      }
      assert.match(await get(port, '/', `evil.test:${port}`), /^HTTP\/1.1 403/);
      assert.match(await get(port, '/link', `evil.test:${port}`), /^HTTP\/1.1 403/);
    });

    await check('every page hears every turn, and only the one that asked its number', async () => {
      const [a, b] = [await client(url), await client(url)];
      core.control('open', 'visitor');
      a.ask({ id: 7, by: 'told', do: 'Toma takes the Sponge.', hand: 'left' });
      await until('the turn', () => a.heard.length > 2 && b.heard.length > 2);
      const [turn, same] = [a.heard.at(-1), b.heard.at(-1)];
      assert.deepEqual([turn.re, turn.turn.by, turn.turn.hand, turn.turn.ok], [7, 'told', 'left', true]);
      assert.deepEqual(same, { turn: turn.turn });
      assert.deepEqual(turn.turn.state, plain(core.state()));
      b.ask({ id: 7, control: 'reset', arg: 'nothing' });
      b.ask({ id: 8, report: ['Toma pokes Lamp.'], hand: 'left' });
      await until('two refusals', () => b.heard.at(-1).re === 8);
      assert.deepEqual(b.heard.slice(-2).map(({ re, turn: { ok, kind, by } }) => [re, ok, kind, by]), [[7, false, 'control', null], [8, false, 'report', null]]);
      core.do('Toma puts the Sponge on the Desk.');
      await until('a turn of the terminal', () => a.heard.at(-1).turn.sentence.startsWith('Toma puts'));
      assert.equal('re' in a.heard.at(-1), false);
      a.socket.close();
      b.socket.close();
    });

    await check('what is not the protocol closes the socket and changes nothing', async () => {
      const was = core.state();
      const strange = ['', 'hello', '[]', 'null', '7', new Uint8Array([1, 2]), {}, { id: 1 }, { do: 'Toma waits.' }, { id: 'a', do: 'Toma waits.' }, { id: 1, do: 5 }, { id: 1, do: 'Toma waits.', hand: 'third' }, { id: 1, do: 'Toma waits.', by: 'terminal' }, { id: 1, do: 'Toma waits.', by: 'constructor' }, { id: 1, do: 'Toma waits.', control: 'close' }, { id: 1, do: 'Toma waits.', more: 1 }, { id: 1, report: 'Toma holds Ball.' }, { id: 1, report: [1] }, { id: 1, control: 'pulse', arg: 15 }, { id: 1, control: 'save' }, { id: 1, control: 'open' }, { id: 1, control: 'tell', arg: { a: 1 } }, { id: 1, control: 'lang', arg: 'fr', hand: 'left' }];
      for (const message of strange) {
        const page = await client(url);
        page.ask(message);
        await until(`the end of a page that says ${JSON.stringify(message)}`, () => page.closed !== null);
        assert.deepEqual([page.closed, page.heard.length], [1008, 1], JSON.stringify(message));
      }
      const page = await client(url);
      page.ask({ id: 1, control: 'open', arg: 'x'.repeat(2 << 20) });
      await until('the end of a page that says too much', () => page.closed !== null);
      assert.equal(core.state(), was);
      return `${strange.length + 1} ways`;
    });

    await check('time goes on by itself while a page is there and no story is loaded', async () => {
      const heard = [];
      const off = core.on(({ sentence, by }) => heard.push([sentence, by].join()));
      const pause = () => new Promise((done) => setTimeout(done, 300));
      const page = await client(url);
      await pause();
      assert.deepEqual(heard, [], 'a story holds it');
      core.control('close');
      await until('a pulse', () => page.heard.at(-1).turn?.sentence === 'pulse');
      page.socket.close();
      await until('the page to be gone', () => page.closed !== null);
      await pause();
      const count = heard.length;
      await pause();
      assert.equal(heard.length, count, 'nobody is there');
      assert.equal(heard.filter((each) => each === 'pulse,').length, count - 1);
      off();
    });
  } finally {
    server.stop();
  }
}

// ─── The terminal, a real one ───

{
  const { NODE_ENV: _, ...env } = process.env;
  const { status, stderr } = spawnSync('bun', ['run', 'build'], { cwd: root, env, encoding: 'utf8' });
  assert.equal(status, 0, `build failed: ${stderr}`);
}

/** bun scripts/tell.mjs --serve in a terminal of its own; at its first prompt. */
async function terminal({ save, port = 0, args = [] }) {
  const it = { text: '' };
  const decoder = new TextDecoder();
  const child = Bun.spawn(['bun', 'scripts/tell.mjs', ...args, '--serve', '--port', String(port), '--save', save], {
    cwd: root,
    terminal: { cols: 400, rows: 50, data: (_, data) => (it.text += decoder.decode(data, { stream: true }).replaceAll('\r', '')) },
  });
  it.ended = child.exited;
  it.kill = () => child.kill('SIGKILL');
  /** All that comes after `from`, once the prompt is there again. */
  it.after = (from, has = '') =>
    until(
      () => `${JSON.stringify(has)} in the terminal, which says ${JSON.stringify(it.text.slice(from))}`,
      () => {
        const told = it.text.slice(from);
        return told.includes(has) && told.endsWith('\n\n> ') && told.length > 2 ? told : null;
      },
    );
  it.write = (text) => child.terminal.write(text);
  it.type = (text) => {
    const from = it.text.length;
    it.write(`${text}\n`);
    return it.after(from + text.length);
  };
  it.quit = (word = 'quit') => {
    child.terminal.write(`${word}\n`);
    return child.exited;
  };
  await until(() => `the first prompt; there is ${it.text}`, () => it.text.endsWith('\n\n> ') || child.exitCode !== null);
  assert.equal(child.exitCode, null, it.text);
  it.url = /http:\/\/localhost:\d+\//.exec(it.text)[0];
  it.port = Number(new URL(it.url).port);
  return it;
}

/** VISITOR as it is typed. */
const TYPED = {
  en: ['say wait', 'take sponge', 'dip sponge in basin', 'wash gotchii', 'wash gotchii', 'put sponge', 'take towel', 'dry gotchii', 'dry gotchii', 'put towel', 'say hold still', 'take spoon', 'dip spoon in bowl', 'feed gotchii', 'dip spoon in bowl', 'feed gotchii', 'put spoon', 'take brush', 'brush gotchii', 'brush gotchii', 'put brush', 'end'],
  fr: ['dire attends', "prendre l'éponge", "tremper l'éponge dans la bassine", 'laver gotchii', 'laver gotchii', "poser l'éponge", 'prendre la serviette', 'sécher gotchii', 'sécher gotchii', 'poser la serviette', 'dire mais tiens', 'prendre la cuillère', 'plonger la cuillère dans le bol', 'nourrir gotchii', 'plonger la cuillère dans le bol', 'nourrir gotchii', 'poser la cuillère', 'prendre la brosse', 'brosser gotchii', 'brosser gotchii', 'poser la brosse', 'finir'],
};
/** The spaces that do not break, before a French sign, are the page's own. */
const log = async (h, frame = h.page) => (await frame.locator('.told [role="log"]').innerText()).replaceAll('\u00a0', ' ');
const stateOf = (h) => h.ttg((ttg) => ttg.link.state);
const states = ({ time: { date, hour, minute }, lang }) => {
  const [year, month, day] = date.split('-').map(Number);
  return reference(VISITOR, { lang, today: new Date(year, month - 1, day, hour, minute) });
};
/** What the terminal, the page and the game alone say is one and the same. */
async function same(h, wanted, where) {
  const { facts, act, time, hands } = await stateOf(h);
  assert.deepEqual({ facts, act, time, hands }, plain({ facts: wanted.facts, act: wanted.act, time: wanted.time, hands: wanted.hands }), where);
}
/** Steps `from` to `to` of the story, typed when `isTyped(i)`, else in the page; both sides tell each of them. */
async function play(h, tty, all, { from, to, isTyped, touch = false }) {
  const { lang } = all[0];
  for (let i = from; i < to; i++) {
    const count = (await stateOf(h)).turn;
    const printed = tty.text.length;
    if (isTyped(i)) await tty.type(TYPED[lang][i]);
    else await drive(h, 'told', VISITOR, { from: i, to: i + 1, touch });
    const turn = await until(`"${VISITOR.steps[i]}" in the page`, () => h.page.evaluate((n) => window.heard.find((each) => each.turn === n), count + 1));
    const told = lines(turn, null);
    assert(turn.ok && told.length, `${VISITOR.steps[i]}: ${turn.why}`);
    assert.equal(turn.by, isTyped(i) ? null : 'told');
    await tty.after(printed, told.join('\n'));
    await until(`the page to tell it`, async () => (await log(h)).replace(/\n+/g, '\n').includes(told.join('\n')));
    await same(h, all[i + 1], `after "${VISITOR.steps[i]}"`);
    await agrees(h, 'told');
  }
}
/** Keeps the turns that the page hears. */
const listen = (h) => h.ttg((ttg) => (window.heard = [], void ttg.link.on((turn) => window.heard.push(turn))));
const notice = (h) => h.page.locator('[data-ui="lost"]');
/** Of the errors in the page, only that nobody answers. */
function unreached(h) {
  const others = h.errors.filter((each) => !/WebSocket connection to 'ws:\/\/localhost:\d+\/link' failed/.test(each));
  assert.deepEqual(others, []);
  h.errors.length = 0;
}
const open = new Set();
const start = async (options) => {
  const tty = await terminal(options);
  open.add(tty);
  return tty;
};

try {
  // ─── Wide, in English; the terminal is stopped in the middle ───
  {
    const save = join(temp, 'wide/save.json');
    let tty = await start({ save, args: ['visitor'] });
    const h = await launch({ url: tty.url, view: 'told', query: 'link=1&fast=1' });
    try {
      let all;
      await check('it says where the page is, and the page plays its game', async () => {
        assert.match(tty.text, /^The game is also at http:\/\/localhost:\d+\/\?link=1\n/);
        assert.match(tty.text, /Your hands are free\./);
        assert.equal(await h.ttg((ttg) => [ttg.link.kind, typeof ttg.link.core].join()), 'remote,undefined');
        assert.equal(await h.ttg(({ link }) => [link.state, link.state.facts, link.state.act.beats].every(Object.isFrozen)), true);
        const state = await stateOf(h);
        all = states(state);
        await same(h, all[0], 'at the start');
        await agrees(h, 'told');
        await listen(h);
      });
      const half = 11;
      await check('typed and pressed in turn, to the half', async () => {
        await play(h, tty, all, { from: 0, to: half, isTyped: (i) => i % 2 === 0 });
        assert.equal(await h.page.evaluate(() => window.heard.every((turn) => Object.isFrozen(turn) && Object.isFrozen(turn.state.facts) && Object.isFrozen(turn.telling))), true);
        await h.shot('live-wide');
      });
      await check('a refusal is told on both sides, and what is half typed stays', async () => {
        const from = tty.text.length;
        assert.match(await tty.type('wash gotchii'), /You need the sponge/);
        await until('the refusal in the page', async () => /You need the sponge/.test((await log(h)).split('\n').slice(-3).join()));
        tty.write('look at br');
        const turn = await h.ttg((ttg) => ttg.link.do('Toma feeds Gotchii.'));
        assert.equal(turn.ok, false);
        await tty.after(from, turn.refusal);
        assert.match(await tty.type('ush'), /A flat wooden brush/);
        await same(h, all[half], 'after two refusals');
      });
      await check('the terminal stops: the page says so, and refuses', async () => {
        const facts = (await stateOf(h)).facts;
        tty.kill();
        await tty.ended;
        await notice(h).waitFor();
        assert.match(await notice(h).innerText(), /The terminal has stopped/);
        await h.page.locator('[data-do="Toma pokes Lamp."]').click();
        await h.ttg((ttg) => ttg.views[0].settled());
        assert.match(await log(h), /> Put the lamp out\n+The terminal has stopped\.[^\n]*$/);
        await h.page.keyboard.press('l');
        assert.deepEqual([(await stateOf(h)).facts, await h.ttg((ttg) => ttg.page.get('lang'))], [facts, 'en']);
        await until('a second try', () => h.errors.length > 1);
        assert.equal(await notice(h).count(), 1);
        await h.shot('live-lost');
      });
      await check('it is started again: the page is back by itself, in the same game', async () => {
        await h.page.evaluate(() => (window.isOld = true));
        tty = await start({ save, port: tty.port });
        assert.match(tty.text, /^Your saved game goes on\. `--fresh` starts a new one\.\nThe game is also at/);
        assert.match(tty.text, /Story: Make him presentable\.\n[\s\S]*Done: Wash him clean\./);
        await until('the page to be loaded anew', () => h.page.evaluate(() => !window.isOld && Boolean(window.__ttg?.ready)).catch(() => false));
        await h.ready();
        unreached(h);
        assert.equal(await notice(h).count(), 0);
        await same(h, all[half], 'after the terminal was stopped');
        assert.match(await log(h), /Story: Make him presentable/);
        await listen(h);
      });
      await check('to the end of the act, the other way round', async () => {
        await play(h, tty, all, { from: half, to: VISITOR.steps.length, isTyped: (i) => i % 2 === 0 });
        assert.equal((await stateOf(h)).act.phase, 'open');
        assert.deepEqual(readdirSync(join(temp, 'wide')), ['save.json']);
        assert.equal(JSON.parse(readFileSync(save, 'utf8')).format, 2);
      });
      await check('starting over from the page menu, and leaving', async () => {
        const from = tty.text.length;
        await h.page.locator('[data-ui="page-menu-open"]').click();
        await h.page.locator('[data-menu="reset"]').click();
        await h.page.locator('[data-menu="reset"]').click();
        await tty.after(from, 'On the desk:');
        assert.match(await tty.type('say'), /1\. Wait\. Is that somebody on the stairs\?/);
        assert.equal(await tty.quit(), 0);
        await notice(h).waitFor();
        unreached(h);
      });
    } finally {
      await h.page.goto('about:blank');
      h.errors.splice(0, h.errors.length, ...h.errors.filter((each) => !/WebSocket connection to/.test(each)));
      await h.close();
    }
  }

  // ─── A phone, with fingers, in French ───
  {
    const tty = await start({ save: join(temp, 'phone.json'), args: ['visitor', '--lang', 'fr'] });
    const h = await launch({ url: tty.url, view: 'told', query: 'link=1&fast=1', size: [390, 844], phone: true });
    try {
      await check('a phone, in French: pressed and typed in turn, the whole story', async () => {
        assert.match(tty.text, /^Le jeu est aussi à l’adresse http/);
        assert.equal(await h.ttg((ttg) => ttg.page.get('lang')), 'fr', 'the page takes the language of the game');
        await listen(h);
        await play(h, tty, states(await stateOf(h)), { from: 0, to: VISITOR.steps.length, isTyped: (i) => i % 2 === 1, touch: true });
        await h.shot('live-phone');
      });
      await check('the language is changed in the page: the terminal reads and tells in it', async () => {
        const from = tty.text.length;
        await h.page.locator('[data-ui="page-menu-open"]').tap();
        await h.page.locator('[data-menu="lang-en"]').tap();
        await tty.after(from, "Toma's desk");
        assert.match(await tty.type('take the brush'), /You take the brush\./);
        assert.match(await tty.type('do'), /What you can do:/);
        await h.page.locator('[data-menu="done"]').tap();
      });
      await check('it leaves: the phone says so', async () => {
        assert.equal(await tty.quit(), 0);
        await notice(h).waitFor();
        const box = await notice(h).boundingBox();
        assert(box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));
        await h.shot('live-phone-lost');
        await h.page.goto('about:blank');
        unreached(h);
      });
    } finally {
      await h.close();
    }
  }

  // ─── Two views beside the terminal, no story ───
  {
    const save = join(temp, 'panes.json');
    writeFileSync(save, '{ "format": 9 }');
    const tty = await start({ save });
    const h = await launch({ url: tty.url, view: 'told,top', query: 'link=1&fast=1' });
    try {
      await check('a saved game that cannot be read is put aside', () => {
        assert.match(tty.text, /^The saved game cannot be read\./);
        assert.equal(existsSync(`${save}.unread`), true);
      });
      await check('two panes of the terminal’s game', async () => {
        assert.deepEqual(await h.ttg((ttg) => [ttg.link.kind, ...ttg.panes.map((pane) => pane.__ttg.link.kind)]), ['remote', 'parent', 'parent']);
        await tty.type('take towel');
        await until('the towel in a hand', async () => (await stateOf(h)).hands.right === 'Towel');
        await agrees(h, 'told');
        await agrees(h, 'top');
        const from = tty.text.length;
        await h.page.frameLocator('.panes iframe').first().locator('[data-do="Toma takes Brush."]').click();
        await tty.after(from, 'You take the brush.');
        assert.deepEqual((await stateOf(h)).hands, { left: 'Brush', right: 'Towel' });
        await agrees(h, 'told');
        await agrees(h, 'top');
        await h.shot('live-panes');
      });
      await check('a story is begun and taken away from the page menu: the terminal tells it', async () => {
        const frame = h.page.frameLocator('.panes iframe').first();
        const choose = async (id) => {
          await frame.locator('[data-ui="page-menu-open"]').click();
          await frame.locator(`[data-menu="${id}"]`).click();
        };
        let from = tty.text.length;
        await choose('story-visitor');
        await tty.after(from, 'On the desk:');
        assert.match(await tty.type('say 2'), /1\. Wait\. Is that somebody/);
        await tty.type('2');
        await until('the story in the page', async () => (await stateOf(h)).act.phase === 'stage');
        await agrees(h, 'top');
        from = tty.text.length;
        await choose('story-none');
        await frame.locator('[data-menu="story-none"]').click();
        await tty.after(from, 'On the desk:');
        assert.deepEqual([(await stateOf(h)).act.phase, (await stateOf(h)).lines], ['open', []]);
      });
      await check('both panes say that it stopped, once', async () => {
        assert.equal(await tty.quit(), 0);
        await notice(h).waitFor();
        assert.equal(await notice(h).count(), 1);
        await h.shot('live-panes-lost');
        await h.page.goto('about:blank');
        unreached(h);
      });
    } finally {
      await h.close();
    }
  }

  // ─── The room in 3D, which opens by itself ───
  {
    const tty = await start({ save: join(temp, 'room.json') });
    const h = await launch({ url: tty.url, query: 'link=1' });
    try {
      await check('the 3D plays the terminal’s game: the lamp from both sides', async () => {
        await h.game((game) => game.time.advance(0.5));
        assert.deepEqual(await h.game((game) => [game.link.kind, game.scenes.lampOn, game.debug.errors]), ['remote', true, []]);
        await tty.type('poke lamp');
        await until('the lamp out in the room', () => h.game((game) => !game.scenes.lampOn));
        const from = tty.text.length;
        await h.game((game) => game.debug.click('lamp'));
        await until('the lamp lit in the game', async () => (await stateOf(h)).facts.includes('Lamp is On.'));
        await until('the terminal to tell it', () => tty.text.length > from);
        assert.equal(await h.game((game) => game.scenes.lampOn), true);
        await until('him as he is', () => h.game((game) => Math.abs(game.gotchii.care.hunger - Number(/Gotchii has Hunger (\d+(?:\.\d+)?)/.exec(game.link.state.facts.join(' '))[1])) < 0.02));
        assert.equal(await tty.quit(), 0);
        await notice(h).waitFor();
        await h.page.goto('about:blank');
        unreached(h);
      });
    } finally {
      await h.close();
    }
  }

  // ─── Care, over the terminal: a wash by hand ───
  {
    const core = createCore({ world, stories, today: TODAY });
    core.control('set', 'Gotchii has Dirt 0.9, has Wetness 0.');
    const asked = [];
    core.on(({ kind, sentence, ok }) => kind === 'do' && asked.push([sentence, ok]));
    const server = serve({ core, dist: join(root, 'dist'), port: 0, pulse: 1000 });
    const h = await launch({ url: server.url, view: '3d', query: 'link=1&mode=right' });
    try {
      await check('a wash by hand in the room of a page is a deed of the terminal, and he gets cleaner all along (link=1)', async () => {
        const at = (target) => h.game((game, target) => game.debug.screenOf(target), target);
        const wait = (seconds) => h.game((game, s) => void game.time.advance(s), seconds);
        const down = async ({ x, y }) => {
          await h.page.mouse.move(x, y);
          await wait(0.5);
          await h.page.mouse.down();
        };
        for (const target of ['sponge', 'basin']) {
          await down(await at(target));
          await wait(0.1);
          await h.page.mouse.up();
          await wait(0.8);
        }
        await until('the sponge is wet', () => core.state().facts.includes('Sponge has Water 4.'));
        const { x, y } = await at('gotchii');
        const seen = [];
        await down({ x, y });
        for (let i = 1; i <= 168; i++) {
          await h.page.mouse.move(x + Math.sin((i / 60) * 14) * 14, y + Math.cos((i / 60) * 9) * 6);
          seen.push(await h.game((game) => (game.time.advance(1 / 60), game.gotchii.care.dirt)));
        }
        await h.page.mouse.up();
        await wait(1);
        const steps = seen.slice(1).map((dirt, i) => seen[i] - dirt);
        assert(Math.min(...steps) > -1e-6 && Math.max(...steps) < 0.012, `all along: ${Math.min(...steps)} to ${Math.max(...steps)}`);
        assert.deepEqual(asked, [['Toma takes Sponge.', true], ['Toma dips Sponge in Basin.', true], ['Toma washes Gotchii.', true], ['Toma washes Gotchii.', true]]);
        const dirt = () => Number(/Gotchii has Dirt ([\d.]+)\.(?:\n|$)/.exec(core.state().facts.join('\n'))[1]);
        await until('the rest of it is reported', async () => Math.abs(dirt() - (await h.game((game) => (game.time.advance(0.3), game.gotchii.care.dirt)))) < 0.011);
        assert(dirt() < 0.4, `${dirt()}`);
        return `${dirt()}`;
      });
      await check('what the terminal puts down and takes shows in the hands of the room; what a hand takes there stays in it while the time runs (link=1)', async () => {
        const hands = () => h.game((game) => (game.time.advance(0.2), JSON.stringify(['left', 'right'].map((side) => game.controls.holding(side)?.id ?? null))));
        assert.equal(await hands(), '[null,"sponge"]');
        assert(core.do('Toma puts Sponge on Desk.').ok && core.do('Toma takes Brush.', { hand: 'left' }).ok);
        await until('the brush in the left hand', async () => (await hands()) === '["brush",null]');
        const { x, y } = await h.game((game) => game.debug.screenOf('towel'));
        await h.page.mouse.move(x, y);
        await h.game((game) => void game.time.advance(0.5));
        await h.page.mouse.down();
        // A turn of somebody else comes while the taking is under way.
        core.do('Toma pokes Lamp.');
        await h.game((game) => void game.time.advance(0.1));
        await h.page.mouse.up();
        for (let i = 0; i < 10; i++) {
          const now = await hands();
          assert(['["brush",null]', '["brush","towel"]'].includes(now), now);
        }
        await until('the towel in the terminal', () => core.state().hands.right === 'Towel');
        assert.equal(await hands(), '["brush","towel"]');
        assert.deepEqual(await h.game((game) => game.debug.errors), []);
      });
    } finally {
      await h.close();
      server.stop();
    }
  }

  // ─── Time, over the terminal: once, in the room alone and beside the text ───
  for (const view of ['3d', '3d,told']) {
    const core = createCore({ world, stories, today: TODAY });
    const reports = [];
    core.on(({ kind, sentence }) => kind === 'report' && reports.push(sentence));
    core.control('set', 'Gotchii has Hunger 0.1, has Dirt 0.1, has Tangle 0.1, has Fatigue 1, has Wetness 1, is Inside Out.');
    core.control('set', 'Gotchii has Fatigue 1.'); // falling asleep took half of it
    // (The check says the pulses itself.)
    const server = serve({ core, dist: join(root, 'dist'), port: 0, pulse: 1000 });
    const h = await launch({ url: server.url, view, query: 'link=1' });
    try {
      await check(`inside out he rests once, and the rest of time does its own once too (link=1, view=${view})`, async () => {
        const room = (fn, arg) => h.page.evaluate(({ source, given }) => (0, eval)(`(${source})`)(window.__game ?? window.__ttg.panes[0].__game, given), { source: String(fn), given: arg });
        await room((game) => (game.time.advance(3), game.say.flush()));
        const numbers = () => Object.fromEntries(['Hunger', 'Dirt', 'Tangle', 'Fatigue', 'Wetness'].map((what) => [what, Number(new RegExp(`Gotchii has ${what} ([\\d.]+)\\.(?:\\n|$)`).exec(core.state().facts.join('\n'))[1])]));
        const before = numbers();
        assert.deepEqual([before.Fatigue, await room((game) => [game.link.kind, game.gotchii.flipped])], [1, [view === '3d' ? 'remote' : 'parent', true]]);
        reports.length = 0;
        for (let i = 1; i <= 3; i++) {
          const { turn } = core.control('pulse', 15);
          await until('the pulse in the room', () => room((game, n) => game.link.state.turn >= n, turn));
          await room((game) => game.time.advance(15.1, 1 / 30));
          const shown = await room((game) => game.gotchii.care.fatigue);
          assert(Math.abs(numbers().Fatigue - (1 - 0.25 * i)) < 1e-9 && Math.abs(shown - (1 - 0.25 * i)) < 0.0051, `${i}: ${numbers().Fatigue} in the game, ${shown} in the room`);
        }
        const [after, shown] = [numbers(), await room((game) => ({ Hunger: game.gotchii.care.hunger, Dirt: game.gotchii.care.dirt, Tangle: game.gotchii.care.tangle, Wetness: game.gotchii.wet }))];
        for (const [what, rate] of Object.entries({ Hunger: 0.0125, Dirt: 0.01042, Tangle: 0.00893, Wetness: -0.25 })) {
          const to = before[what] + rate * 3;
          assert(Math.abs(after[what] - to) < 0.0051 && Math.abs(shown[what] - to) < 0.0101, `${what}: ${after[what]}, ${shown[what]} in the room, not ${to}`);
        }
        assert.deepEqual(reports, [], 'the room says nothing back');
        return JSON.stringify(after);
      });
    } finally {
      await h.close();
      server.stop();
    }
  }

  await check('it says why it cannot begin', () => {
    const run = (...args) => {
      const { status, stderr } = spawnSync('bun', ['scripts/tell.mjs', ...args], { cwd: root, encoding: 'utf8', input: '' });
      return `${status} ${stderr}`;
    };
    assert.match(run('--fresh'), /^1 bun scripts\/tell\.mjs \[story/);
    assert.match(run('--serve', '--port', 'x'), /^1 "x" is no port/);
    const taken = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response('') });
    try {
      assert.match(run('--serve', '--save', join(temp, 'taken.json'), '--port', String(taken.port)), /^1 Port \d+ is taken already/);
    } finally {
      taken.stop(true);
    }
  });
} finally {
  for (const tty of open) tty.kill();
  rmSync(temp, { recursive: true, force: true });
}
console.log('views live ok');
