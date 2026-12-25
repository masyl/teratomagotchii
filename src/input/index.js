import { GrabSystem } from './GrabSystem.js';
import { createAim } from './aim.js';
import { createHolds } from './holds.js';
import { bindKeys } from './keys.js';
import { SIDES, createModes } from './modes.js';
import { createSeparation } from './separation.js';
import { createSources, fullIntent } from './sources.js';

/** Controls (ARCHITECTURE §7): hand sources, control modes and the grab system. */
export function createControls(game) {
  const modes = createModes(game);
  const holds = createHolds(game);
  const grabs = new GrabSystem(game, { modes, holds, aim: createAim(game) });
  const separation = createSeparation(game, { holds, grabs });
  grabs.lift = separation.lift;
  const inputs = createSources({ game, modes, pairHeld: holds.pair });
  const { player, idle, script } = inputs;

  const players = { left: player('left'), right: player('right') };
  const resting = idle();
  /** What setSource put on a hand, or null for the mode's default. */
  const chosen = { left: null, right: null };
  const sourceOf = (side) => chosen[side] ?? (['both', side].includes(modes.effective) ? players[side] : resting);

  /** The things held by the hands the player drives; when those are empty, everything held. */
  const drivenHolds = () => {
    const mine = holds.all().filter((hold) => hold.sides.some((side) => sourceOf(side).kind === 'player'));
    return mine.length ? mine : holds.all();
  };

  const controls = {
    get mode() {
      return modes.mode;
    },
    get effectiveMode() {
      return modes.effective;
    },
    get forced() {
      return modes.forced;
    },
    setMode: modes.set,
    cycleMode: modes.cycle,
    forceMode: modes.force,
    sources: { player, idle, script },
    setSource(side, source) {
      if (!SIDES.includes(side)) throw new Error(`Unknown hand "${side}"`);
      chosen[side] = source ?? null;
    },
    sourceOf: (side) => sourceOf(side).kind,
    holding: (side) => holds.of(side)?.it ?? null,
    /** What this hand would act on if the button went down now, or is acting on: an interactable or null. */
    target: (side) => grabs.targets[side],
    /** What the thing in this hand is pressed on now: an interactable or null (a hand that only passes over it: null). */
    working: (side) => grabs.workOf(side),
    /** Where on it the pointer is: a point or null. */
    workingAt: (side) => grabs.workAt(side),
    /** Where this bare hand is pressed on the table now: a point or null. */
    touching: (side) => grabs.onTable[side],
    /** The spot of the bare table that this hand is over: a point or null. */
    over: (side) => (grabs.spots[side]?.it ? null : (grabs.spots[side]?.point ?? null)),
    /** Where what this hand holds would go if it were put down now: { it, x, z, yaw } or null. */
    landing: (side) => grabs.landings[side],
    /** The hands `sides` shake: they cannot do that with `it` now (`why`, as in the event `refuse`). */
    refuse: (it, sides, why) => grabs.refuse(it, sides, why),
    /**
     * Puts a thing into the hand `side` at once; what that hand holds goes down first. `appears()` is called when it does: the thing may be nowhere until then.
     * `side` 'both': into the two hands. → whether it is in the hand: without room for what it holds the hand keeps that, and shakes.
     */
    give(it, side, appears) {
      const sides = side === 'both' ? [...SIDES] : [side];
      for (const each of sides) {
        const hold = holds.of(each);
        if (hold && !grabs.release(hold)) return false;
      }
      grabs.tasks = grabs.tasks.filter((task) => !task.sides.some((each) => sides.includes(each)));
      appears?.();
      grabs.grab(it, sides);
      return true;
    },
    /** Put down near where it is, or at `spot`. Without room for it the hand keeps it; `force`: it lets go all the same (a reset, which lays it down). */
    drop(which, { force = false, spot } = {}) {
      for (const hold of holds.all()) if (which === 'all' || hold.sides.includes(which)) grabs.release(hold, { force, spot });
    },
    /** What a press of these hands at that point of the picture (CSS px) would do: { kind, it, hands, places }, as in GrabSystem's `decide`. */
    foresee({ x, y }, sides) {
      const { clientWidth, clientHeight } = game.pipeline.renderer.domElement;
      return grabs.foresee(game.pointer.ray((x / clientWidth) * 2 - 1, 1 - (y / clientHeight) * 2), sides);
    },
    get isBusy() {
      return grabs.isBusy;
    },
    /** The game has it in that hand: at once, whatever it held is let go, what another hand holds goes over. */
    entrust: (it, side) => grabs.entrust(it, side),
    /** Whatever the hands were about to do is off, and a button that is down is no new press (a cut to another place). */
    forget() {
      if (grabs.intents) grabs.stand(grabs.intents, grabs.kinds);
    },
    action() {
      if (game.closeups?.current) return game.closeups.act();
      const able = drivenHolds().filter((hold) => hold.it.onAction);
      // Nothing to do with what the player's hand has: then with what the other one has.
      for (const hold of able.length ? able : holds.all()) grabs.act(hold);
    },
    state: () => ({
      mode: modes.mode,
      effectiveMode: modes.effective,
      forced: modes.forced && { ...modes.forced },
      sources: { left: sourceOf('left').kind, right: sourceOf('right').kind },
      holding: { left: holds.of('left')?.it.id ?? null, right: holds.of('right')?.it.id ?? null },
      targets: { left: grabs.targets.left?.id ?? null, right: grabs.targets.right?.id ?? null },
      heldBack: separation.state(),
      spread: inputs.spread,
    }),
    update(dt) {
      inputs.poll();
      const kinds = {};
      const intents = {};
      for (const side of SIDES) {
        const source = sourceOf(side);
        kinds[side] = source.kind;
        intents[side] = fullIntent(source.sample(dt, { side, game }));
      }
      if (game.closeups?.current) {
        // The hands are in there (ARCHITECTURE §10.2), and hold nothing.
        grabs.stand(intents, kinds);
        Object.assign(grabs.targets, game.closeups.drive(dt, grabs.groups()));
      } else grabs.update(dt, intents, kinds);
    },
    lateUpdate(dt) {
      if (!game.closeups?.current) separation.update(dt);
      grabs.steady(dt);
      holds.update(dt);
    },
  };
  game.events.on('rightclick', () => controls.cycleMode());
  bindKeys(controls, () => drivenHolds().forEach((hold) => grabs.release(hold)));
  return controls;
}
