import { ORDER, POSE_GLSL } from '../common.js';

/**
 * What lives in the one skin from frame to frame (docs/BODY.md part 10, body-parts): a lid slides down over its eye and up again, it is lifted by the wet bulge
 * of the eye that looks about under it, a sealed eye rolls under its skin, a slit draws together and lets go. No point is made anew for it: it is one flow of the
 * shape at rest, a formula like the pose and taken before it, so that whatever goes through poseBody (skin, lashes, a line of wet) goes along.
 *
 * livingOf(at) → { uniform, count, set(id, state) }     the same one for all that is drawn of one body in one picture
 * POSE_LIVING_GLSL                                      POSE_GLSL whose poseBody() lives; poseStill() is the pose alone. Needs the define LIVING and the uniform uLiving
 * withLiving(create)                                    makes any skin or hair of part 8 live, as it is: puts the formula into its vertex shaders
 */
export const MOST = 6;
const ROWS = 6;
/** The edge of a hole in its cap, as in src/body/holes.js. */
const RIM = 0.55;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The points of the skin on the ring `t` of a part's cap, against the clock from its right: [[x, y, z], …]. */
export function ringOf(body, id, t = RIM, count = 48) {
  const dirsOf = ({ caps }) => {
    const cap = caps.find((one) => one.id === id);
    if (!cap) return null;
    const dirs = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const [x, y] = [t * cap.reach * Math.cos(a), t * cap.reach * Math.sin(a)];
      const z = Math.sqrt(Math.max(1e-6, 49 - x * x - y * y));
      for (let k = 0; k < 3; k++) dirs[i * 3 + k] = (cap.east[k] * x + cap.north[k] * y + cap.dir[k] * z) / 7;
    }
    return dirs;
  };
  if (!body.caps.some((one) => one.id === id)) return null;
  const flat = body.told(`ring ${id} ${t} ${count}`, dirsOf) ?? body.many(dirsOf(body), 0);
  return Array.from({ length: count }, (_, i) => Array.from(flat.subarray(i * 3, i * 3 + 3)));
}

/** A direction from the middle of an eye as a point of a plane: flat in the middle of its front, and nothing breaks before its very back. */
export const flatOf = (part, point) => {
  const d = minus(point, part.position);
  const r = Math.hypot(...d);
  const [x, y, z] = [part.across, part.up, part.out].map((axis) => dot(d, axis) / r);
  return [x / (1 + z), y / (1 + z), r];
};

/** What an eye looks out of: its corners, how high its upper and lower edge go between them (x, y on that plane), and how large the ball under it is, cm. */
export function openingOf(body, part) {
  const ring = ringOf(body, part.id, RIM, 64)?.map((p) => flatOf(part, p));
  if (!ring) return null;
  const left = ring.reduce((a, b) => (b[0] < a[0] ? b : a));
  const right = ring.reduce((a, b) => (b[0] > a[0] ? b : a));
  let [upper, lower, up, down] = [0, 0, 0, 0];
  for (const [x, y] of ring) {
    const u = (x - left[0]) / (right[0] - left[0]);
    const k = Math.sqrt(Math.max(0, 4 * u * (1 - u)));
    if (k < 0.4) continue;
    const off = y - (left[1] + (right[1] - left[1]) * u);
    // Least squares, for the half above the chord and the half under it.
    if (off > 0) [upper, up] = [upper + off * k, up + k * k];
    else [lower, down] = [lower - off * k, down + k * k];
  }
  return { left, right, upper: up ? upper / up : 0, lower: down ? lower / down : 0, ball: Math.min(...ring.map(([, , r]) => r)) - 0.012 };
}

/** A healthy eye that stands wide open is too large for the skin round it to be drawn over it: its lids slide out from under that skin (eye.js). */
export const hasOwnLids = (body, part) => (body.recipe.surface?.calm ?? 0) > 0.5 && part.open > 0.8;

const livesOf = (body) => (body.inside ? [] : body.parts.filter((part) => (part.kind === 'eye' && part.seen === 'half') || ['mouth', 'orifice'].includes(part.kind)).filter(({ id }) => body.caps.some((cap) => cap.id === id)).slice(0, MOST));

const known = new WeakMap();
/** was: the one of the same parts on another shape of him: what is drawn with that one goes on with this one. */
export function livingOf({ body, shared }, was = null) {
  if (!known.has(shared)) known.set(shared, new WeakMap());
  const bodies = known.get(shared);
  if (bodies.has(body)) return bodies.get(body);
  const values = was?.uniform.value ?? new Float32Array(MOST * ROWS * 4);
  const rows = new Map();
  const lives = livesOf(body);
  lives.forEach((part, i) => {
    const row = values.subarray(i * ROWS * 4, (i + 1) * ROWS * 4);
    rows.set(part.id, { part, row });
    if (part.kind === 'eye') {
      const { left, right, upper, lower, ball } = openingOf(body, part);
      // How far it is shut, and where it looks, is told by itself.
      row.set([...part.position, 1, ...part.across, row[7], ...part.up, ball, row[12], row[13], row[14], row[15] || 0.6, left[0], left[1], right[0], right[1], upper, lower, 0.3, part.open > 0.12 && !hasOwnLids(body, part) ? 1 : 0]);
    } else {
      const ring = ringOf(body, part.id);
      const half = Math.hypot(...minus(ring[0], ring[24])) / 2;
      const middle = [0, 1, 2].map((a) => (ring[0][a] + ring[24][a]) / 2);
      const across = minus(ring[0], ring[24]).map((v) => v / (2 * half));
      const up = cross(part.out, across);
      const long = Math.hypot(...up);
      row.set([...middle, 2, ...across, row[7], ...up.map((v) => v / long), half, dot(minus(ring[12].map((v, a) => (v + ring[36][a]) / 2), middle), up), 0, 0, 0]);
    }
  });
  const living = {
    ...(was?.worn && { worn: true }),
    uniform: was?.uniform ?? { value: values }, count: lives.length, ids: lives.map(({ id }) => id),
    /** An eye: { shut 0 … 1, look: [x, y] on its plane, lift: cm, wide: rad }. A slit: { part: −0.6 … 0.8 of its opening more }. */
    set(id, { shut, look, lift, wide, part }) {
      const row = rows.get(id)?.row;
      if (!row) return;
      if (shut !== undefined) row[7] = shut;
      if (part !== undefined) row[7] = part;
      if (look) row.set(look, 12);
      if (lift !== undefined) row[14] = lift;
      if (wide !== undefined) row[15] = wide;
    },
  };
  bodies.set(body, living);
  return living;
}

/** Before all that is drawn follows him onto another shape → false: other parts of him live there, and all of it has to be made. */
export function carryLiving(shared, from, to) {
  const was = livingOf({ body: from, shared });
  const its = livesOf(to);
  if (its.length !== was.count || its.some(({ id }, i) => id !== was.ids[i])) return false;
  livingOf({ body: to, shared }, was);
  return true;
}

/** The two edges of the lids at `x` as they are now: upper, lower. corners, heights: rows 4 and 5. Used by the skin's points and by the shade on the eye. */
export const EDGES_GLSL = /* glsl */ `
vec3 lidEdges(float x, vec4 corners, vec4 heights) {
  float u = clamp((x - corners.x) / (corners.z - corners.x), 0.0, 1.0);
  float k = sqrt(max(0.0, 4.0 * u * (1.0 - u)));
  float chord = mix(corners.y, corners.w, u);
  float upper = chord + heights.x * k;
  float lower = chord - heights.y * k;
  return vec3(upper, lower, mix(lower, upper, heights.z));
}
`;

const LIVING_GLSL = /* glsl */ `
uniform vec4 uLiving[${MOST * ROWS}];
${EDGES_GLSL}
vec3 livingPoint(vec3 p) {
  for (int i = 0; i < LIVING; i++) {
    vec4 middle = uLiving[i * ${ROWS}];
    vec4 across = uLiving[i * ${ROWS} + 1];
    vec4 up = uLiving[i * ${ROWS} + 2];
    vec4 now = uLiving[i * ${ROWS} + 3];
    vec3 q = p - middle.xyz;
    float r = length(q);
    if (middle.w < 1.5) {
      float ball = up.w;
      if (r > ball * 2.3 || r < 0.01) continue;
      vec3 d = vec3(dot(q, across.xyz), dot(q, up.xyz), dot(q, cross(across.xyz, up.xyz))) / r;
      if (d.z < -0.55) continue;
      vec2 s = d.xy / (1.0 + d.z);
      float near = (1.0 - smoothstep(1.5, 2.2, r / ball)) * smoothstep(-0.5, -0.1, d.z);
      vec4 heights = uLiving[i * ${ROWS} + 5];
      if (heights.w > 0.5) {
        vec3 edge = lidEdges(s.x, uLiving[i * ${ROWS} + 4], heights);
        float shut = across.w * near;
        // Above the line where they meet the skin goes down, under it up: most at the edge, nothing far from it.
        if (s.y > edge.z) s.y -= shut * (edge.x - edge.z) * (1.0 - smoothstep(0.0, 0.9, s.y - edge.x));
        else s.y += shut * (edge.z - edge.y) * (1.0 - smoothstep(0.0, 0.6, edge.y - s.y));
      }
      float way = length(s - now.xy) * 2.0;
      r += now.z * near * (1.0 - smoothstep(0.3 * now.w, 1.5 * now.w, way));
      float k = dot(s, s);
      vec3 e = vec3(2.0 * s, 1.0 - k) / (1.0 + k);
      p = middle.xyz + r * (across.xyz * e.x + up.xyz * e.y + cross(across.xyz, up.xyz) * e.z);
    } else {
      float half_ = up.w;
      if (r > half_ * 1.6) continue;
      float x = dot(q, across.xyz) / half_;
      float bow = now.x * (1.0 - x * x);
      float y = dot(q, up.xyz) - bow;
      float z = dot(q, cross(across.xyz, up.xyz));
      float k = across.w * exp(-y * y / 0.16 - z * z / 0.8) * (1.0 - smoothstep(0.5, 1.1, abs(x)));
      p += up.xyz * (y * k);
    }
  }
  return p;
}
`;

/** A text with POSE_GLSL in it, or with one that was made of it (that of the hair): its poseBody() lives first, and poseTurn() and poseNormal() with it. */
const alive = (text) => text.replace('vec3 poseBody(', 'vec3 poseStill(').replace('vec3 poseTurn(', `${LIVING_GLSL}vec3 poseBody(vec3 p) {\n  return poseStill(livingPoint(p));\n}\nvec3 poseTurn(`);
export const POSE_LIVING_GLSL = alive(POSE_GLSL);

/** create: createSkin or createHair of part 8 → the same, living. */
export const withLiving = (create) => (at) => {
  const made = create(at);
  const living = livingOf(at);
  if (living.count) made.object.traverse(({ material, userData, renderOrder }) => {
    if (material && renderOrder === ORDER.skin) living.worn = true;
    for (const one of [material, userData.shade]) {
      if (!one?.vertexShader?.includes('vec3 poseBody(') || one.uniforms.uLiving) continue;
      one.vertexShader = alive(one.vertexShader);
      one.uniforms = { ...one.uniforms, uLiving: living.uniform };
      one.defines = { ...one.defines, LIVING: living.count };
      one.needsUpdate = true;
    }
  });
  return made;
};
