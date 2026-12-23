/**
 * In the page: on an upright screen the jar of candies is put away. For the checks that try the things of another place on the desk (`places: ['desk']`),
 * two or three at a time: with the jar in the last free corner of a phone's desk there is no room for them all, and the hands keep the last one
 * (scripts/check-reach.mjs has the jar there).
 */
export function withoutJar(game) {
  const jar = game.objects.get('jar');
  if (innerWidth > innerHeight || !jar) return;
  delete game.scenes.current.spawns.jar;
  jar.def.home = 'nowhere';
  game.objects.unspawn('jar');
}
