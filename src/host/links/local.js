/** The link of the page that holds the game (docs/VIEWS.md part 7.2). by: who asks, when a call does not say. */
export function createLocalLink(core, { by = null } = {}) {
  return {
    kind: 'local',
    core,
    ready: Promise.resolve(core.state()),
    get state() {
      return core.state();
    },
    do: async (sentence, options = {}) => core.do(sentence, { by, ...options }),
    report: async (sentences, options = {}) => core.report(sentences, { by, ...options }),
    control: async (name, arg, options = {}) => core.control(name, arg, { by, ...options }),
    on: (fn) => core.on(fn),
  };
}
