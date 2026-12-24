/**
 * The link to a game that runs in a terminal (docs/VIEWS.md parts 7.2 and 9): track `live` builds it. Until then it has the shape of the others and no
 * game behind it: `ready` is refused, and the host says so to the player.
 */
export function createRemoteLink(_url, _options = {}) {
  const none = () => Promise.reject(new Error('the link to a terminal is not built yet'));
  const ready = none();
  ready.catch(() => {});
  return { kind: 'remote', core: undefined, ready, state: null, do: none, report: none, control: none, on: () => () => {} };
}
