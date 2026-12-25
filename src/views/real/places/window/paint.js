/**
 * Old oil paint, laid on many times and never scraped (docs/REALROOM.md part 8, window): it has cracked into scales, and scales have come off, down to the coat
 * under it and at last to the wood. `other` of the tile says how loose a scale is; how many are gone is said by the place on the thing.
 */
export const SCALES = {
  name: 'scales', cm: [36, 36], px: [1024, 1024],
  glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 36.0;
  float hairs = rough(q * vec2(5.0, 260.0), ivec2(5, 260), 3, 3);
  float slow = rough(q * vec2(5.0, 8.0), ivec2(5, 8), 4, 5);
  vec2 bent = q + 0.010 * vec2(bumps(q * 23.0, ivec2(23), 31), bumps(q * 23.0, ivec2(23), 37)) + 0.0035 * vec2(bumps(q * 90.0, ivec2(90), 41), bumps(q * 90.0, ivec2(90), 43));
  // Scales of two sizes, longer along the grain.
  vec4 a = cells(bent * vec2(17.0, 30.0), ivec2(17, 30), 9, 0.95), b = cells(bent * vec2(46.0, 74.0), ivec2(46, 74), 13, 1.0);
  float patch_ = rough(q * vec2(4.0, 7.0), ivec2(4, 7), 5, 17);
  // Where one is gone, its neighbours go: loose by patches, then by scale; a little higher in the middle, so that the edge of a hole follows the crack.
  float loose = 0.42 + 0.62 * patch_ + 0.22 * (a.z - 0.5) + 0.16 * (b.z - 0.5) + 0.10 * min(a.w, 0.3) + 0.05 * rough(q * 120.0, ivec2(120), 2, 19);
  float crack = (1.0 - smoothstep(0.004, 0.020, a.w)) * smoothstep(0.08, 0.42, patch_ + 0.35 * (a.z - 0.5)) * (0.4 + 0.6 * a.z);
  float fine = scratches(q * 16.0, ivec2(16), 13, 0.45, 0.0, 6.28, 0.010);
  float long_ = scratches(q * vec2(5.0, 7.0), ivec2(5, 7), 23, 0.5, 0.0, 0.9, 0.006);
  s.tint = vec3(0.965 + 0.05 * slow + 0.025 * hairs - 0.03 * fine) * (1.0 - 0.38 * crack);
  s.tint = mix(s.tint, vec3(1.18), 0.5 * long_);
  s.rough = 0.40 + 0.16 * slow + 0.05 * hairs + 0.16 * fine + 0.2 * long_ + 0.2 * crack;
  s.high = 0.0034 * hairs + 0.006 * slow - 0.014 * crack - 0.002 * fine - 0.005 * long_;
  s.deep = 1.0 - 0.5 * crack;
  s.other = clamp(loose, 0.0, 1.0);
}`,
};

/**
 * For `make('paint', { ...PAINT, … })`. gone: GLSL for how much has come off at this spot, 0 nothing … 1 all; uUnder: the coat below; uWood: the wood.
 * `scar` is there for `more`, GLSL after it: x how much of the top coat is gone, y of the lower one.
 */
export const PAINT = ({ gone = '0.0', more = '' } = {}) => ({
  tile: SCALES, age: [0, 0.35, 0.35, 0.12],
  own: 'uniform vec3 uWood; uniform float uPaneAt, uFloor; uniform vec3 uPaneSpan; uniform vec4 uGlobe, uLens;',
  surface: `
    float gone = ${gone};
    float at0 = at.form.a, line_ = 0.0025 * vAway * 0.03 + 0.006;
    vec2 scar = vec2(smoothstep(-line_, line_, at0 - (0.96 - gone * 0.72)), smoothstep(-line_, line_, at0 - (1.10 - gone * 0.66)));
    // The coat ends in a step: its thickness catches the light on one side and is dark on the other.
    vec2 e = vec2(0.030, 0.0);
    vec2 slope = vec2(texture(uForm, (at.cm + e.xy) / uTile).a - at0, texture(uForm, (at.cm + e.yx) / uTile).a - at0);
    float rim0 = smoothstep(0.030, 0.0, abs(at0 - (0.96 - gone * 0.72))), rim1 = smoothstep(0.030, 0.0, abs(at0 - (1.10 - gone * 0.66)));
    tilt += clamp(slope * 9.0, -0.6, 0.6) * max(rim0, rim1 * 0.8);
    vec4 grain = clouds(at.cm * vec2(0.035, 1.0), 3.1);
    vec3 wood_ = uWood * (0.55 + 0.75 * grain.r) * (0.8 + 0.4 * at.fine.b);
    s.tint = mix(s.tint, uUnder * (0.82 + 0.25 * at.fine.g), scar.x);
    s.tint = mix(s.tint, wood_, scar.y);
    // Dirt gathers along the edge.
    s.tint *= 1.0 - 0.45 * rim0 * scar.x - 0.35 * rim1 * scar.y;
    s.rough = mix(mix(s.rough, 0.55, scar.x), 0.78, scar.y);
    tilt.y += 0.35 * (grain.b - 0.5) * scar.y;
    ${more}`,
});
