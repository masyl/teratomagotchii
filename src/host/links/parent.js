/** The link of a pane: that of the page it is in, on the same site (docs/VIEWS.md part 7.2). What it hears stops when the pane goes. */
export function createParentLink(parent, { by = null } = {}) {
  const above = () => parent.__ttg.link;
  const offs = new Set();
  addEventListener('pagehide', () => offs.forEach((off) => off()));
  return {
    kind: 'parent',
    core: undefined,
    ready: above().ready,
    get state() {
      return above().state;
    },
    do: (sentence, options = {}) => above().do(sentence, { by, ...options }),
    report: (sentences, options = {}) => above().report(sentences, { by, ...options }),
    control: (name, arg, options = {}) => above().control(name, arg, { by, ...options }),
    on(fn) {
      const stop = above().on(fn);
      const off = () => {
        stop();
        offs.delete(off);
      };
      offs.add(off);
      return off;
    },
  };
}
