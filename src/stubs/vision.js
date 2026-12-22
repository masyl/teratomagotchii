/** Stub vision: the mode is kept and announced, the picture is not changed. */
const MODES = ['toma', 'full', 'protan', 'deutan', 'tritan', 'mono'];

export function createVision({ settings, events }) {
  const stored = settings.get('vision');
  const vision = {
    modes: MODES,
    mode: MODES.includes(stored) ? stored : 'toma',
    set(mode) {
      if (!MODES.includes(mode) || mode === vision.mode) return;
      vision.mode = mode;
      settings.set('vision', mode);
      events.emit('vision', { mode });
    },
    cycle: () => vision.set(MODES[(MODES.indexOf(vision.mode) + 1) % MODES.length]),
    chunk: { uniforms: {}, glsl: 'vec3 visionLook(vec3 color) { return color; }' },
    update() {},
  };
  return vision;
}
