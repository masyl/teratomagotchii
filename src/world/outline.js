/**
 * The faint outline around what each hand would act on (ARCHITECTURE §5, §7.4). The controls decide
 * what that is, the pipeline draws it; this only hands it over, once per frame.
 */
export function createOutline(game) {
  return {
    update() {
      const things = ['left', 'right'].map((side) => game.controls.target(side)).filter(Boolean);
      game.pipeline.marked = [...new Set(things)].map((it) => it.object3D);
    },
  };
}
