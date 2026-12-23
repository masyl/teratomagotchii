/**
 * For the checks of the light, in the page: `await h.game(installProbe)`, then `probe.at([x, y, z], normal)` in the room's plan → the light
 * that falls there, linear [r, g, b] of a white surface: a small sheet is put there and looked at from 2 cm before it.
 */
export async function installProbe(game) {
  const url = (path) => performance.getEntriesByType('resource').map((e) => e.name).find((name) => new URL(name).pathname.endsWith(path));
  const THREE = await import(url('/three.module.js') ?? url('/three.js'));
  const { worldMaterial } = await import('/src/util/pixelTexture.js');
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), worldMaterial());
  const camera = new THREE.PerspectiveCamera(10, 1, 1.9, 2.1);
  const pixels = new Float32Array(64);
  window.probe = {
    THREE,
    at(point, normal = [0, 1, 0]) {
      const { renderer } = game.pipeline;
      const { group } = game.room;
      const p = group.localToWorld(new THREE.Vector3(...point));
      const n = new THREE.Vector3(...normal).normalize().transformDirection(group.matrixWorld);
      sheet.position.copy(p);
      sheet.lookAt(p.clone().add(n));
      camera.position.copy(p).addScaledVector(n, 2);
      camera.up.set(...(Math.abs(n.y) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
      camera.lookAt(p);
      camera.updateMatrixWorld();
      game.world.add(sheet);
      const { background } = game.world;
      game.world.background = null;
      renderer.setRenderTarget(target);
      renderer.render(game.world, camera);
      renderer.readRenderTargetPixels(target, 0, 0, 4, 4, pixels);
      renderer.setRenderTarget(null);
      game.world.background = background;
      game.world.remove(sheet);
      return [...pixels.slice(20, 23)];
    },
    /** Its strength. */
    light: (...at) => probe.at(...at).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0),
  };
}
