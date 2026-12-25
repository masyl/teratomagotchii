/**
 * The link to a game that runs in a terminal, `bun scripts/tell.mjs --serve` (docs/VIEWS.md parts 7.2 and 9): one JSON message each over a WebSocket.
 *
 * ready is refused when the page did not come from such a terminal. When the terminal stops later, the page says so, whatever is asked is refused with
 * the same words, and the page is loaded anew as soon as the terminal answers again: a view holds nothing of the game, so it shows it where it stands.
 */
import { SHARED } from '../../views/shared/strings.js';

/** So long after a failed try comes the next one, ms. */
const AGAIN = 1000;

/** A message, frozen all through, as the game gives its turns. */
const read = (text) => JSON.parse(text, (_, value) => Object.freeze(value));

/** url: ws://<host>/link; by: who asks, when a call does not say. */
export function createRemoteLink(url, { by = null } = {}) {
  const listeners = new Set();
  /** What was asked and has no answer yet: id → { resolve, kind, sentence, by }. */
  const waiting = new Map();
  let state = null;
  let socket = null;
  let count = 0;
  let isLost = false;

  const ready = (async () => {
    const answer = await fetch(url.replace(/^ws/, 'http'), { cache: 'no-store' });
    // Any other server gives a page of its own, or nothing.
    if (!answer.headers.get('content-type')?.includes('json')) throw new Error('no terminal serves this page');
    await answer.body?.cancel();
    return new Promise((resolve, reject) => join(resolve, reject));
  })();
  ready.catch(() => {});

  function join(onHello, onFail) {
    socket = new WebSocket(url);
    let isIn = false;
    socket.addEventListener('message', ({ data }) => {
      const { hello, turn, re } = read(data);
      if (hello) {
        isIn = true;
        state = hello;
        onHello(state);
      } else if (turn) hear(turn, re);
    });
    socket.addEventListener('close', () => (isIn ? lose() : onFail(new Error('the terminal does not answer'))));
  }

  /** The state first, then everybody who listens, then whoever asked. */
  function hear(turn, re) {
    state = turn.state;
    for (const fn of [...listeners]) {
      try {
        fn(turn);
      } catch (err) {
        console.error('[ttg] a listener of the game failed', err);
      }
    }
    waiting.get(re)?.resolve(turn);
    waiting.delete(re);
  }

  function lose() {
    if (isLost) return;
    isLost = true;
    const notice = document.createElement('div');
    notice.setAttribute('role', 'alert');
    notice.dataset.ui = 'lost';
    notice.style.cssText = 'position: fixed; z-index: 10; left: 50%; top: 12px; translate: -50% 0; box-sizing: border-box; width: max-content; max-width: calc(100vw - 24px); padding: 8px 14px; font: 13px/1.4 ui-monospace, Menlo, Consolas, monospace; color: #120f16; background: #f3ece6; pointer-events: none;';
    notice.textContent = SHARED[state.lang]['host.lost'];
    document.body.append(notice);
    for (const [id, { kind, sentence, by: who }] of [...waiting]) hear(gone(kind, sentence, who), id);
    // Not asked for again once it is back: the terminal may have done it already, and says how the game stands.
    const retry = () => setTimeout(() => join(() => location.reload(), retry), AGAIN);
    retry();
  }
  /** What is asked while nobody can answer: refused, like anything that cannot be done now. */
  const gone = (kind, sentence, who) =>
    read(JSON.stringify({ turn: state?.turn ?? 0, kind, by: who, sentence, hand: null, ok: false, why: 'the terminal does not answer', refusal: SHARED[state?.lang ?? 'en']['host.lost'], action: null, telling: [], moments: [], changed: [], happened: [], state }));

  function ask(kind, sentence, { by: who = by, ...message }) {
    const id = (count += 1);
    return new Promise((resolve) => {
      waiting.set(id, { resolve, kind, sentence, by: who });
      if (!isLost && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ id, by: who, ...message }));
      else hear(gone(kind, sentence, who), id);
    });
  }

  return {
    kind: 'remote',
    core: undefined,
    ready,
    get state() {
      return state;
    },
    do: (sentence, { hand, at, by: who } = {}) => ask('do', sentence, { do: sentence, hand, at, by: who }),
    report: (sentences, { hand, by: who } = {}) => ask('report', sentences.join(' '), { report: sentences, hand, by: who }),
    control: (name, arg, { by: who } = {}) => ask('control', name, { control: name, arg, by: who }),
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
