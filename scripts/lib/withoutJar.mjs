/**
 * In the page: on an upright screen the jar of candies is put away. For the checks of objects whose own place is not built yet: they are tried on the desk
 * only for now, two or three at a time, and need the last free corner of a phone's desk, where the jar stands (with it there the second one lands behind Gotchii).
 */
export function withoutJar(game) {
  const jar = game.objects.get('jar');
  if (innerWidth > innerHeight || !jar) return;
  delete game.scenes.current.spawns.jar;
  jar.def.home = 'nowhere';
  game.objects.unspawn('jar');
}
