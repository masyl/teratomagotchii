/** What can be done now, put in order for a list that is read from its beginning (docs/VIEWS.md part 9): by the thing it is done with or to. */
import { where } from '../../game/read.js';
import { parse, thingId, verbId } from '../../story/lang.js';

const same = (a, b) => Boolean(a && b) && thingId(a) === thingId(b);

/** What things are used from where they stand: carrying them off is rarer, and is folded away. */
const VESSELS = ['Basin', 'Bowl', 'Jar', 'Pillow'];

/**
 * state → { asked: what answers the story that wants him somewhere, end: the end of the act, groups: [{ id, hand?, thing?, entries, more? }] }, in this order:
 *   held-right, held-left   what each hand holds, and all that is done with it: putting it down comes last
 *   gotchii, here           him; then the things of the place, those of one thing side by side
 *   go, self                other places; what is about Toma alone
 *   look                    around, and at Gotchii; `more`: at every other thing, and what is rarer (taking a vessel, the thermostat), for a list of its own
 * An entry is one of `state.actions` with the `thing` it stands under, or null. Each sentence is there once: it is all that a view can ask for.
 */
export function groupsOf(state) {
  const found = new Map(['asked', 'end', 'held-right', 'held-left', 'gotchii', 'here', 'go', 'self', 'look', 'more'].map((id) => [id, []]));
  const seen = new Set();
  const put = (id, action, thing = null) => found.get(id).push({ ...action, thing });
  const handOf = (thing) => (thing ? where(state, thing)?.hand : undefined);

  for (const action of state.actions) {
    if (seen.has(action.sentence)) continue;
    seen.add(action.sentence);
    const fact = parse(action.sentence).statements[0];
    const verb = verbId(fact.verb);
    const thing = action.with ?? action.object ?? fact.object;
    if (verb === 'look around') put('look', action);
    else if (verb === 'look at') put(same(thing, 'Gotchii') ? 'look' : 'more', action);
    else if (action.name === 'Ending The Act') put('end', action);
    else if (action.name === 'Staying' || (verb === 'go to' && same(thing, state.asked))) put('asked', action);
    else if (verb === 'go to') put('go', action);
    // The world lets a hand take what the other one holds, and nothing comes of it.
    else if (verb === 'take' && handOf(thing)) continue;
    else if (handOf(thing)) put(`held-${handOf(thing)}`, action, thing);
    else if (same(thing, 'Thermostat') || (verb === 'take' && [...VESSELS, 'Gotchii'].some((one) => same(one, thing)))) put('more', action);
    else if (same(thing, 'Gotchii')) put('gotchii', action, thing);
    else if (thing && state.texts[thing]) put('here', action, thing);
    else put('self', action);
  }

  const isLook = ({ sentence }) => /^Toma looks /.test(sentence);
  const isPut = ({ sentence }) => /^Toma puts /.test(sentence);
  const byThing = (entries) => [...new Set(entries.map(({ thing }) => thing))].flatMap((thing) => entries.filter((entry) => entry.thing === thing));
  const groups = [];
  for (const hand of ['right', 'left']) {
    const entries = found.get(`held-${hand}`);
    groups.push({ id: `held-${hand}`, hand, thing: state.hands[hand], entries: [...entries.filter((entry) => !isPut(entry)), ...entries.filter(isPut)] });
  }
  groups.push({ id: 'gotchii', thing: 'Gotchii', entries: found.get('gotchii') }, { id: 'here', entries: byThing(found.get('here')) });
  groups.push({ id: 'go', entries: found.get('go') }, { id: 'self', entries: found.get('self') }, { id: 'look', entries: found.get('look'), more: [...found.get('more').filter(isLook), ...found.get('more').filter((entry) => !isLook(entry))] });
  return { asked: found.get('asked'), end: found.get('end'), groups: groups.filter(({ entries, more }) => entries.length || more?.length) };
}
