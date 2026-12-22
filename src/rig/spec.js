/**
 * Bind-pose definition of the hand rig. Everything else (skeleton, mesh, capsule fallback, poses)
 * is derived from this file.
 *
 * Units are icon-grid units (u). The reference SVG hands are drawn on a 120 × 140 u grid with a
 * 6 u stroke, so a 16 u finger here reads as a 16 u finger there.
 *
 * Hand frame (bind pose): origin at the wrist centre, +Y toward the fingertips, +X toward the
 * pinky, +Z out of the back of the hand. It is a right hand, so with +Z toward the camera the thumb
 * sits on screen-left (the classic pointer-cursor view).
 */

export const FINGERS = ['index', 'middle', 'ring', 'pinky'];
export const DIGITS = ['thumb', ...FINGERS];

/** Written to the `partId` vertex attribute and the G-buffer. Background is -1. */
export const PART_IDS = { palm: 0, thumb: 1, index: 2, middle: 3, ring: 4, pinky: 5 };

/**
 * Rounded box: the outer half extents are `half + radius`, so the palm is 60 × 62 × 21 u (the
 * reference glove's palm is 60 u wide). The skinned rig shapes it further toward a glove palm
 * (rounder heel, back domed toward this thickness at the centre) — see GLOVE in sdf.js.
 */
export const PALM = {
  center: [-1, 29, 0],
  half: [22, 23, 2.5],
  radius: 8,
};

/**
 * base:    metacarpal base, near the wrist (inside the palm)
 * mcp:     knuckle joint centre (inside the top of the palm)
 * splay:   bind-pose spread in degrees, + toward the thumb (same sign as the `spread` angle)
 * lengths: [MCP→PIP, PIP→DIP, DIP→tip-cap centre]
 * radii:   [at MCP, at PIP, at DIP, at tip cap]; segments are round cones between these
 */
export const FINGER_SPECS = {
  index: { base: [-19, 10, 0], mcp: [-23.2, 57.5, 0], splay: 8, lengths: [18, 11, 7.6], radii: [7.8, 7.6, 7.4, 7.3] },
  middle: { base: [-6, 10, 0], mcp: [-7.5, 58, 0], splay: 2, lengths: [22, 13.5, 10], radii: [7.9, 7.7, 7.5, 7.5] },
  ring: { base: [6, 10, 0], mcp: [7.9, 56.5, 0], splay: -5, lengths: [20, 12.5, 8.8], radii: [7.5, 7.3, 7.1, 6.9] },
  pinky: { base: [17, 10, 0], mcp: [22, 53, 0], splay: -12, lengths: [15, 9, 6.6], radii: [6.6, 6.4, 6.2, 6.2] },
};

/**
 * The thumb lies flat at bind (nail toward +Z), parallel to the palm and a little palmar of its
 * mid-plane, pointing up and out to screen-left. Its metacarpal (cmc→mcp) is buried in the palm as
 * the fleshy thenar; the phalanges come free of the palm at the crotch.
 * lengths: [CMC→MCP (metacarpal, mostly the fleshy thenar), MCP→IP, IP→tip-cap centre]
 * radii:   [at CMC, at MCP, at IP, at tip cap]
 */
export const THUMB_SPEC = {
  cmc: [-19, 10, -6],
  direction: [-0.636, 0.772, 0],
  lengths: [22, 10.5, 8.5],
  radii: [9.5, 8.2, 7.7, 7.3],
};

/**
 * Joint angle limits in degrees, [min, max] for [flex, spread, twist].
 *   flex   + curls toward the palm (palmar), − hyperextends
 *   spread + swings toward the thumb side (radial) — for the thumb that is away from the index
 *   twist  + rotates about the bone's own long axis (right-hand rule about +Y)
 * Limits are advisory: the editor clamps to them, the rig does not.
 */
export const JOINT_LIMITS = {
  cmc: [[-5, 30], [-6, 6], [-10, 10]],
  mcp: [[-25, 100], [-30, 30], [-20, 20]],
  pip: [[-5, 115], [-8, 8], [-10, 10]],
  dip: [[-15, 90], [-8, 8], [-10, 10]],
  thumb_cmc: [[-30, 80], [-60, 60], [-70, 70]],
  thumb_mcp: [[-25, 80], [-15, 15], [-30, 30]],
  thumb_ip: [[-25, 95], [-10, 10], [-15, 15]],
};

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));

function splayDir(deg) {
  const r = (deg * Math.PI) / 180;
  return [-Math.sin(r), Math.cos(r), 0];
}

/**
 * Bones in hierarchy order (parents first). Each has:
 *   name, parent, part, head (hand frame), dir (bind +Y axis, hand frame),
 *   limits ([flex, spread, twist] ranges, or null for the fixed `hand` bone),
 *   segment: the round cone this bone carries at bind { from, to, r0, r1, hidden }.
 *     `hidden` segments (metacarpals inside the palm) are for skin weighting only, not surface.
 * Every bone's bind frame has +Y = dir, +Z = hand +Z (dorsal), +X = Y × Z.
 */
function buildBones() {
  const bones = [
    { name: 'hand', parent: null, part: 'palm', head: [0, 0, 0], dir: [0, 1, 0], limits: null, segment: null },
  ];

  const t = THUMB_SPEC;
  const tDir = norm(t.direction);
  const tMcp = add(t.cmc, scale(tDir, t.lengths[0]));
  const tIp = add(tMcp, scale(tDir, t.lengths[1]));
  const tTip = add(tIp, scale(tDir, t.lengths[2]));
  bones.push(
    { name: 'thumb_cmc', parent: 'hand', part: 'thumb', head: t.cmc, dir: tDir, limits: JOINT_LIMITS.thumb_cmc,
      segment: { from: t.cmc, to: tMcp, r0: t.radii[0], r1: t.radii[1] } },
    { name: 'thumb_mcp', parent: 'thumb_cmc', part: 'thumb', head: tMcp, dir: tDir, limits: JOINT_LIMITS.thumb_mcp,
      segment: { from: tMcp, to: tIp, r0: t.radii[1], r1: t.radii[2] } },
    { name: 'thumb_ip', parent: 'thumb_mcp', part: 'thumb', head: tIp, dir: tDir, limits: JOINT_LIMITS.thumb_ip,
      segment: { from: tIp, to: tTip, r0: t.radii[2], r1: t.radii[3] } },
  );

  for (const f of FINGERS) {
    const s = FINGER_SPECS[f];
    const dir = splayDir(s.splay);
    const pip = add(s.mcp, scale(dir, s.lengths[0]));
    const dip = add(pip, scale(dir, s.lengths[1]));
    const tip = add(dip, scale(dir, s.lengths[2]));
    bones.push(
      { name: `${f}_cmc`, parent: 'hand', part: 'palm', head: s.base, dir: norm(sub(s.mcp, s.base)), limits: JOINT_LIMITS.cmc,
        segment: { from: s.base, to: s.mcp, r0: 0, r1: 0, hidden: true } },
      { name: `${f}_mcp`, parent: `${f}_cmc`, part: f, head: s.mcp, dir, limits: JOINT_LIMITS.mcp,
        segment: { from: s.mcp, to: pip, r0: s.radii[0], r1: s.radii[1] } },
      { name: `${f}_pip`, parent: `${f}_mcp`, part: f, head: pip, dir, limits: JOINT_LIMITS.pip,
        segment: { from: pip, to: dip, r0: s.radii[1], r1: s.radii[2] } },
      { name: `${f}_dip`, parent: `${f}_pip`, part: f, head: dip, dir, limits: JOINT_LIMITS.dip,
        segment: { from: dip, to: tip, r0: s.radii[2], r1: s.radii[3] } },
    );
  }
  return bones;
}

export const BONES = buildBones();
export const BONE_MAP = new Map(BONES.map((b) => [b.name, b]));

/** Joints a pose may set (every bone but the fixed `hand`). */
export const JOINTS = BONES.filter((b) => b.limits).map((b) => b.name);

/**
 * Named surface points, as { bone, offset, normal } in that bone's local frame. Poses pick one as
 * their hotspot (the "cursor point").
 *   offset: the point on the primitive surface (capsules and box of CapsuleRig), rigid on `bone`.
 *   normal: the outward direction the point sits along, seen from the bone axis. HandRig casts
 *           from the axis along it onto the glove (whose knuckles and palm are fuller than the
 *           primitives) and skins the point like the surface there, so it follows a cupping palm
 *           or a bending knuckle; see computeMarkerSkin in skinning.js.
 */
function buildMarkers() {
  const m = {};
  const t = THUMB_SPEC;
  const up = [0, 1, 0];
  const dorsal = [0, 0, 1];
  const palmar = [0, 0, -1];
  m.thumb_tip = { bone: 'thumb_ip', offset: [0, t.lengths[2] + t.radii[3], 0], normal: up };
  m.thumb_pad = { bone: 'thumb_ip', offset: [0, t.lengths[2] * 0.6, -t.radii[2] * 0.97], normal: palmar };
  m.thumb_knuckle = { bone: 'thumb_mcp', offset: [0, 0, t.radii[1]], normal: dorsal };
  for (const f of FINGERS) {
    const s = FINGER_SPECS[f];
    m[`${f}_tip`] = { bone: `${f}_dip`, offset: [0, s.lengths[2] + s.radii[3], 0], normal: up };
    m[`${f}_pad`] = { bone: `${f}_dip`, offset: [0, s.lengths[2] * 0.6, -s.radii[2] * 0.97], normal: palmar };
    m[`${f}_knuckle`] = { bone: `${f}_mcp`, offset: [0, 0, s.radii[0]], normal: dorsal };
    m[`${f}_pip_knuckle`] = { bone: `${f}_pip`, offset: [0, 0, s.radii[1]], normal: dorsal };
  }
  const halfZ = PALM.half[2] + PALM.radius;
  m.palm_center = { bone: 'hand', offset: [PALM.center[0], PALM.center[1] + 2, -halfZ], normal: palmar };
  m.back_center = { bone: 'hand', offset: [PALM.center[0], PALM.center[1] + 2, halfZ], normal: dorsal };
  // Derived markers, { between: [a, b] }: the midpoint of two others, wherever they are (no bone of
  // their own, not on the surface). The pinch point: between the thumb and index pads.
  m.pinch = { between: ['thumb_pad', 'index_pad'] };
  return m;
}

export const MARKERS = buildMarkers();
