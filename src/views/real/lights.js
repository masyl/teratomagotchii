/**
 * The lights that he can be seen in (docs/BODY.md 7.1): the lamp on the desk, a grey day, the lamp behind him. A light is values for the uniforms of
 * common.js, how bright the picture is made (`exposure`), and what the room behind him looks like (`wall`: linear colours, low and high; `panes`: how bright its window is).
 */
export const LIGHTS = {
  lamp: {
    uLampAt: [-20, 25, 8], uLampColour: [2.6, 2.12, 1.55], uLampWide: 5, uWindowTo: [0.82, 0.38, -0.42], uWindowColour: [0.115, 0.14, 0.185],
    exposure: 0.8, wall: [[0.0075, 0.006, 0.006], [0.016, 0.0125, 0.011]], panes: 0.55,
  },
  day: {
    uLampAt: [14, 30, 22], uLampColour: [0.98, 0.98, 0.94], uLampWide: 14, uWindowTo: [0.75, 0.55, 0.36], uWindowColour: [0.84, 0.92, 1.02],
    exposure: 0.95, wall: [[0.035, 0.032, 0.03], [0.105, 0.1, 0.095]], panes: 1,
  },
  behind: {
    uLampAt: [-9, 19, -24], uLampColour: [2.6, 2.1, 1.5], uLampWide: 4, uWindowTo: [0.82, 0.38, 0.12], uWindowColour: [0.105, 0.125, 0.165],
    exposure: 1.4, wall: [[0.004, 0.0034, 0.0034], [0.0075, 0.006, 0.006]], panes: 0.55,
  },
};
export const lightOf = (name) => (Object.hasOwn(LIGHTS, name) ? name : 'lamp');
