/** What PlayCanvas's own scene has that ours has not, on a scene of about the size of the realistic desk: only what each costs, not how it would look. */
import {
  AppBase, AppOptions, CameraComponentSystem, CameraFrame, Color, Entity, LightComponentSystem, PIXELFORMAT_RGBA16F, RenderComponentSystem, SHADOW_PCF3_32F, SHADOW_PCF5_32F, SHADOW_PCSS_32F,
  StandardMaterial, WebglGraphicsDevice, createGraphicsDevice,
} from 'playcanvas';

window.__gains = async ({ w, h, deviceType = 'webgl2', isClustered = false }) => {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const device = deviceType === 'webgl2' ? new WebglGraphicsDevice(canvas, { antialias: false, alpha: false }) : await createGraphicsDevice(canvas, { deviceTypes: [deviceType], antialias: false, alpha: false });
  const app = new AppBase(canvas);
  const options = new AppOptions();
  Object.assign(options, { graphicsDevice: device, componentSystems: [RenderComponentSystem, CameraComponentSystem, LightComponentSystem], devtools: false });
  app.init(options);
  app.autoRender = false;
  device.setResolution(w, h);
  app.scene.ambientLight = new Color(0.05, 0.05, 0.06);
  app.scene.clusteredLightingEnabled = isClustered;
  const materials = Array.from({ length: 24 }, (_, i) => {
    const m = new StandardMaterial();
    m.diffuse = new Color(0.4 + 0.02 * i, 0.4, 0.3);
    m.gloss = 0.4;
    m.update();
    return m;
  });
  for (let i = 0; i < 190; i++) {
    const one = new Entity();
    one.addComponent('render', { type: i % 3 ? 'sphere' : 'torus', castShadows: true, receiveShadows: true });
    for (const it of one.render.meshInstances) it.material = materials[i % 24];
    one.setLocalPosition(((i * 7) % 20) - 10, Math.floor(i / 40) * 0.8, ((i * 13) % 17) - 9);
    app.root.addChild(one);
  }
  const floor = new Entity();
  floor.addComponent('render', { type: 'plane' });
  floor.render.meshInstances[0].material = materials[0];
  floor.setLocalScale(60, 1, 60);
  app.root.addChild(floor);
  const camera = new Entity();
  camera.addComponent('camera', { clearColor: new Color(0, 0, 0), fov: 40, nearClip: 0.5, farClip: 100 });
  camera.setLocalPosition(0, 10, 24);
  camera.lookAt(0, 0, 0);
  app.root.addChild(camera);
  const lamp = new Entity();
  lamp.addComponent('light', { type: 'spot', intensity: 3, range: 60, outerConeAngle: 50, innerConeAngle: 30, castShadows: true, shadowResolution: 1024, shadowType: SHADOW_PCF3_32F });
  lamp.setLocalPosition(-6, 14, 4);
  lamp.lookAt(0, 0, 0);
  lamp.rotateLocal(90, 0, 0); // a light looks down its own -y
  app.root.addChild(lamp);
  app.start();
  const frame = new CameraFrame(app, camera.camera);
  frame.rendering.renderFormats = [PIXELFORMAT_RGBA16F];
  const pixel = new Uint8Array(4);
  let turn = 0;
  const cost = async (set) => {
    set();
    const [cpu, all] = [[], []];
    for (let i = 0; i < 70; i++) {
      const from = performance.now();
      lamp.setLocalPosition(-6 + 0.01 * Math.sin((turn += 0.1)), 14, 4);
      app.update(1 / 60);
      app.render();
      const mid = performance.now();
      if (device.gl) device.gl.readPixels(0, 0, 1, 1, device.gl.RGBA, device.gl.UNSIGNED_BYTE, pixel);
      else await device.wgpu.queue.onSubmittedWorkDone();
      if (i > 9) cpu.push(mid - from), all.push(performance.now() - from);
      if (i % 10 === 0) await new Promise((r) => setTimeout(r)); // programs that come late
    }
    const middle = (list) => list.sort((a, b) => a - b)[30];
    return [+middle(cpu).toFixed(2), +middle(all).toFixed(2)];
  };
  const plain = () => {
    frame.enabled = false;
    lamp.light.shadowType = SHADOW_PCF3_32F;
    frame.ssao.type = 'none';
    frame.taa.enabled = frame.bloom.enabled = false;
  };
  const framed = (more) => () => {
    plain();
    frame.enabled = true;
    more();
    frame.update();
  };
  const out = { device: device.deviceType, isClustered, pictures: {} };
  for (const [name, set] of Object.entries({
    'straight to the canvas, soft shadow 3x3': plain, 'shadow 5x5': () => (plain(), (lamp.light.shadowType = SHADOW_PCF5_32F)), 'shadow PCSS': () => (plain(), (lamp.light.shadowType = SHADOW_PCSS_32F)),
    'its chain of passes, nothing on': framed(() => {}), '+ ambient occlusion': framed(() => (frame.ssao.type = 'lighting')), '+ TAA': framed(() => (frame.taa.enabled = true)),
  })) try { out[name] = await cost(set); app.render(); out.pictures[name] = canvas.toDataURL('image/png'); } catch (error) { out[name] = String(error).slice(0, 160); }
  out.drawCalls = app.stats?.drawCalls?.total ?? null;
  out.triangles = app.stats?.frame?.triangles ?? null;
  app.destroy();
  return out;
};
window.__game = { ready: true };
