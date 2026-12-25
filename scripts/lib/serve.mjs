/**
 * A game that runs in a terminal, given to pages on the same machine (docs/VIEWS.md part 9): the built game over HTTP, and the link of part 7.2 over a
 * WebSocket at /link. It listens on this machine alone and answers only a page that it served itself: another site that is open in the same browser gets
 * nothing, not even under a name that was made to point here. What is not the protocol closes the socket.
 */
import { existsSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { VIEWS } from '../../src/views/index.js';

export const PORT = 5211;
/** Every so many seconds time goes on by itself, while a page is attached and no story is loaded (docs/VIEWS.md part 5.1). */
const PULSE = 15;
/** The longest message, bytes: a whole story is one. */
const LONGEST = 1 << 20;
/** What a page may ask for beside what Toma does. The pulse is for whoever holds the game: here. */
const CONTROLS = ['lang', 'open', 'close', 'reset', 'tell', 'back', 'set'];

/** Those that a view with a picture of its own says how something is with: plain data, which the game itself looks at. */
const SAYS = ['tattoos', 'hair', 'ink', 'warmth', 'paper', 'photo', 'plant', 'pane', 'lies', 'body'];

const isText = (value) => typeof value === 'string';
/** The three things that can be asked, each with what else its message may hold, and how it is asked of the game. */
const ASKED = {
  do: { also: ['hand', 'at'], fits: ({ do: said, hand, at = null }) => isText(said) && typeof at === 'object' && [undefined, null, 'left', 'right'].includes(hand), ask: (core, { do: said, hand = null, at = null }, by) => core.do(said, { hand, at, by }) },
  report: { also: ['hand'], fits: ({ report, hand }) => Array.isArray(report) && report.every(isText) && [undefined, null, 'left', 'right'].includes(hand), ask: (core, { report, hand = null }, by) => core.report(report, { hand, by }) },
  control: {
    also: ['arg'],
    fits: ({ control, arg }) => (SAYS.includes(control) && arg !== undefined && arg !== null) || (CONTROLS.includes(control) && (control === 'close' ? arg === undefined || arg === null : isText(arg))),
    ask: (core, { control, arg }, by) => core.control(control, arg, { by }),
  },
};

/** A message of a page → { id, ask(core) }, or null when it is not one of the protocol. */
function read(message) {
  if (!isText(message)) return null;
  let asked;
  try {
    asked = JSON.parse(message);
  } catch {
    return null;
  }
  if (!asked || typeof asked !== 'object' || !Number.isSafeInteger(asked.id)) return null;
  const { id, by = null } = asked;
  if (by !== null && !(isText(by) && Object.hasOwn(VIEWS, by))) return null;
  const [name, ...others] = Object.keys(ASKED).filter((each) => Object.hasOwn(asked, each));
  if (!name || others.length) return null;
  const { also, fits, ask } = ASKED[name];
  if (!Object.keys(asked).every((key) => ['id', 'by', name, ...also].includes(key)) || !fits(asked)) return null;
  return { id, ask: (core) => ask(core, asked, by) };
}

/**
 * core: what createCore gives; dist: the directory of a build; port: 0 for a free one; pulse: every so many seconds, for a check.
 * → { url, port, stop() }. Throws when the port is taken.
 */
export function serve({ core, dist, port = PORT, pulse = PULSE }) {
  const home = resolve(dist);
  const pages = new Set();
  /** The page that is asking, and the number of what it asks, while the game answers. */
  let asking = null;

  function fileOf(pathname) {
    let path;
    try {
      path = resolve(home, `.${decodeURIComponent(pathname === '/' ? '/index.html' : pathname)}`);
    } catch {
      return null;
    }
    return path.startsWith(home + sep) && existsSync(path) ? Bun.file(path) : null;
  }

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port,
    async fetch(request, { port: own }) {
      const no = (status) => new Response('', { status });
      const host = request.headers.get('host');
      if (![`localhost:${own}`, `127.0.0.1:${own}`].includes(host)) return no(403);
      if (request.method !== 'GET') return no(405);
      const { pathname } = new URL(request.url);
      if (pathname === '/link') {
        // A page asks first whether there is a link here at all (src/host/links/remote.js).
        if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return Response.json({ link: true }, { headers: { 'cache-control': 'no-store' } });
        if (request.headers.get('origin') !== `http://${host}`) return no(403);
        return server.upgrade(request) ? undefined : no(400);
      }
      const file = fileOf(pathname);
      if (!file || !(await file.exists())) return no(404);
      return new Response(file, { headers: { 'cache-control': 'no-cache' } });
    },
    websocket: {
      maxPayloadLength: LONGEST,
      open(socket) {
        pages.add(socket);
        socket.send(JSON.stringify({ hello: core.state() }));
      },
      message(socket, message) {
        const asked = read(message);
        if (!asked) return socket.close(1008, 'not the protocol');
        asking = { socket, id: asked.id };
        try {
          asked.ask(core);
        } catch (err) {
          console.error('[ttg] a page asked for something that failed:', err);
          socket.close(1011, 'it failed');
        } finally {
          asking = null;
        }
        return undefined;
      },
      close: (socket) => void pages.delete(socket),
    },
  });

  // Every turn goes to every page; the number of what was asked only to the page that asked, since each counts its own.
  const off = core.on((turn) => {
    const { socket, id } = asking ?? {};
    asking = null;
    const text = JSON.stringify({ turn });
    for (const page of pages) page.send(page === socket ? JSON.stringify({ turn, re: id }) : text);
  });

  let last = performance.now();
  const clock = setInterval(() => {
    const now = performance.now();
    const seconds = Math.min((now - last) / 1000, 2 * pulse);
    last = now;
    if (pages.size && !core.play.hasStory()) core.control('pulse', seconds);
  }, pulse * 1000);

  return {
    url: `http://localhost:${server.port}/`,
    port: server.port,
    stop() {
      clearInterval(clock);
      off();
      server.stop(true);
    },
  };
}

/** Whether there is a build to serve. */
export const isBuilt = (dist) => existsSync(join(dist, 'index.html'));
