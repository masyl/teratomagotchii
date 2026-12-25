/** Hears when three's objects are disposed of, and can stop hearing all of them at once, without keeping any alive. */
export function createWatch() {
  const heard = new WeakMap();
  const all = new Set();
  const gone = new FinalizationRegistry((ref) => all.delete(ref));
  function off(object) {
    const one = heard.get(object);
    if (!one) return;
    heard.delete(object);
    all.delete(one.ref);
    object.removeEventListener('dispose', one.hear);
  }
  return {
    /** forget(object): once, when it goes. */
    on(object, forget) {
      if (heard.has(object)) return;
      const ref = new WeakRef(object);
      const hear = ({ target }) => (off(target), forget(target));
      heard.set(object, { ref, hear });
      all.add(ref);
      gone.register(object, ref);
      object.addEventListener('dispose', hear);
    },
    off,
    dispose() {
      for (const ref of [...all]) {
        const object = ref.deref();
        if (object) off(object);
      }
      all.clear();
    },
  };
}
