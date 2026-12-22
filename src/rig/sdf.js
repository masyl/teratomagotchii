/**
 * Signed distance field of the bind-pose glove, built from spec.js (hand frame, units u).
 *
 * Parts: a glove palm (rounded rectangle with a rounder heel, extruded with a fully rounded rim and
 * a softly domed back), round cones for every visible bone segment. Each finger root and the thumb
 * melt into the palm with a smooth union; different fingers meet with a hard union, and each finger
 * is trimmed half a gap short of its neighbours so touching fingers keep a thin slot: the mesher
 * never joins two fingers' surfaces (no webbing when one finger moves without its neighbour).
 */
import { BONES, FINGERS, PALM } from './spec.js';

/** Glove shaping on top of spec.PALM, plus the blend radii. */
export const GLOVE = {
  /** 2D corner radii of the palm outline: the heel is a wide rounded U like the reference SVG. */
  corners: { topThumb: 8, topPinky: 9, heelThumb: 20, heelPinky: 27 },
  /**
   * The back (and, less, the palm side) bulge to the PALM thickness at `center` and thin out toward
   * the rim; radius [x, y below the centre, y above it] — tighter above, so the knuckles are no
   * thicker than the fingers.
   */
  dome: { center: [-1, 31], radius: [36, 44, 31], backDrop: 2.5, palmDrop: 1.2 },
  /**
   * Smooth-union radii (u): finger roots into the palm, the thumb metacarpal into the palm (the
   * fleshy thenar), the thumb phalanges into palm + thenar (the crotch).
   */
  k: { finger: 6, thenar: 9, thumb: 4 },
};

const BIG = 1e9;

/** Group ids used internally (part ids are palm 0, thumb 1, index 2 … pinky 5). */
const G_PALM = 0;
const G_THENAR = 1;
const G_THUMB = 2;
const G_FINGER = 3; // index; middle 4, ring 5, pinky 6
const GROUPS = 7;
const GROUP_PART = [0, 1, 1, 2, 3, 4, 5];

/** Cone record layout in the packed array. */
const C_STRIDE = 12;

function packCone(out, o, a, b, r1, r2) {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  out[o] = a[0];
  out[o + 1] = a[1];
  out[o + 2] = a[2];
  out[o + 3] = bax;
  out[o + 4] = bay;
  out[o + 5] = baz;
  out[o + 6] = l2;
  out[o + 7] = rr;
  out[o + 8] = l2 - rr * rr;
  out[o + 9] = 1 / l2;
  out[o + 10] = r1;
  out[o + 11] = r2;
}

/** Exact round cone (Inigo Quilez): spheres r1 at a and r2 at b joined by their tangent cone. */
function roundCone(c, o, x, y, z) {
  const pax = x - c[o];
  const pay = y - c[o + 1];
  const paz = z - c[o + 2];
  const bax = c[o + 3];
  const bay = c[o + 4];
  const baz = c[o + 5];
  const l2 = c[o + 6];
  const rr = c[o + 7];
  const a2 = c[o + 8];
  const il2 = c[o + 9];
  const t = pax * bax + pay * bay + paz * baz;
  const u = t - l2;
  const qx = pax * l2 - bax * t;
  const qy = pay * l2 - bay * t;
  const qz = paz * l2 - baz * t;
  const x2 = qx * qx + qy * qy + qz * qz;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(u) * a2 * u * u * l2 > k) return Math.sqrt(x2 + u * u * l2) * il2 - c[o + 11];
  if (Math.sign(t) * a2 * t * t * l2 < k) return Math.sqrt(x2 + t * t * l2) * il2 - c[o + 10];
  return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - c[o + 10];
}

/** Polynomial smooth min: adds at most k/4 of material where a and b are within k. */
function smin(a, b, k) {
  const h = k - Math.abs(a - b);
  if (h <= 0) return a < b ? a : b;
  const m = a < b ? a : b;
  return m - (h * h) / (4 * k);
}

export class HandSDF {
  /**
   * @param {object} [options]
   * @param {number} [options.gap] Width (u) of the slot kept between touching fingers. The mesher
   *   needs it a little wider than its grid spacing to keep the fingers apart.
   */
  constructor({ gap = 1.6 } = {}) {
    this.gap = gap;
    const segs = [];
    for (const def of BONES) {
      const s = def.segment;
      if (!s || s.hidden) continue;
      let group;
      if (def.part === 'thumb') group = def.name === 'thumb_cmc' ? G_THENAR : G_THUMB;
      else group = G_FINGER + FINGERS.indexOf(def.part);
      segs.push({ group, s });
    }
    this.cones = new Float64Array(segs.length * C_STRIDE);
    this.groupCones = Array.from({ length: GROUPS }, () => []);
    this.groupBox = new Float64Array(GROUPS * 6);
    for (let g = 0; g < GROUPS; g++) {
      this.groupBox.set([BIG, BIG, BIG, -BIG, -BIG, -BIG], g * 6);
    }
    segs.forEach(({ group, s }, i) => {
      packCone(this.cones, i * C_STRIDE, s.from, s.to, s.r0, s.r1);
      this.groupCones[group].push(i * C_STRIDE);
      const box = this.groupBox;
      for (const [p, r] of [[s.from, s.r0], [s.to, s.r1]]) {
        for (let a = 0; a < 3; a++) {
          box[group * 6 + a] = Math.min(box[group * 6 + a], p[a] - r);
          box[group * 6 + 3 + a] = Math.max(box[group * 6 + 3 + a], p[a] + r);
        }
      }
    });
    this.groupConeList = this.groupCones.map((l) => Int32Array.from(l));
    const k = GLOVE.k;
    this.groupK = new Float64Array([0, k.thenar, k.thumb, ...FINGERS.map(() => k.finger)]);

    // Palm constants.
    this.pc = PALM.center;
    this.phx = PALM.half[0] + PALM.radius;
    this.phy = PALM.half[1] + PALM.radius;
    this.phz = PALM.half[2];
    this.pr = PALM.radius;
    const c = GLOVE.corners;
    // Quadrants: +x is the pinky side, +y the finger side.
    this.corner = { tr: c.topPinky, br: c.heelPinky, tl: c.topThumb, bl: c.heelThumb };
    const d = GLOVE.dome;
    this.dome = {
      cx: d.center[0],
      cy: d.center[1],
      irx: 1 / d.radius[0],
      iryLow: 1 / d.radius[1],
      iryHigh: 1 / d.radius[2],
      back: d.backDrop,
      front: d.palmDrop,
    };
    const [cx, cy] = this.pc;
    const hz = this.phz + this.pr;
    this.groupBox.set([cx - this.phx, cy - this.phy, -hz, cx + this.phx, cy + this.phy, hz], G_PALM * 6);

    /** Raw and trimmed per-group distances of the last distance() call (BIG when culled). */
    this.raw = new Float64Array(GROUPS);
    this.trimmed = new Float64Array(GROUPS);
  }

  /** Axis-aligned bounds of the surface, padded for blends and the mesher. */
  bounds(pad = 3) {
    const min = [BIG, BIG, BIG];
    const max = [-BIG, -BIG, -BIG];
    for (let g = 0; g < GROUPS; g++) {
      for (let a = 0; a < 3; a++) {
        min[a] = Math.min(min[a], this.groupBox[g * 6 + a] - pad);
        max[a] = Math.max(max[a], this.groupBox[g * 6 + 3 + a] + pad);
      }
    }
    return { min, max };
  }

  /** Glove palm: 2D rounded rectangle (per-corner radii), extruded with a rounded rim and a dome. */
  palm(x, y, z) {
    const px = x - this.pc[0];
    const py = y - this.pc[1];
    const c = this.corner;
    const r = py > 0 ? (px > 0 ? c.tr : c.tl) : px > 0 ? c.br : c.bl;
    const qx = Math.abs(px) - this.phx + r;
    const qy = Math.abs(py) - this.phy + r;
    const ox = qx > 0 ? qx : 0;
    const oy = qy > 0 ? qy : 0;
    const d2 = Math.min(Math.max(qx, qy), 0) + Math.sqrt(ox * ox + oy * oy) - r;

    const dm = this.dome;
    const u = (x - dm.cx) * dm.irx;
    const v = (y - dm.cy) * (y > dm.cy ? dm.iryHigh : dm.iryLow);
    const bu = 1 - u * u;
    const bv = 1 - v * v;
    const bump = bu > 0 && bv > 0 ? bu * bv : 0;
    const hz = this.phz - (z > 0 ? dm.back : dm.front) * (1 - bump);

    const R = this.pr;
    const wx = d2 + R;
    const wy = Math.abs(z) - hz;
    const ex = wx > 0 ? wx : 0;
    const ey = wy > 0 ? wy : 0;
    return Math.min(Math.max(wx, wy), 0) + Math.sqrt(ex * ex + ey * ey) - R;
  }

  /**
   * Mesher field: palm ∪ each part, smooth into the palm. Fingers are first trimmed by a plane
   * half a gap from their bisector with each neighbour, so touching fingers keep a thin slot.
   */
  distance(x, y, z) {
    const raw = this.raw;
    const trimmed = this.trimmed;
    const box = this.groupBox;
    const P = this.palm(x, y, z);
    raw[0] = P;
    trimmed[0] = P;
    let d = P;
    for (let g = 1; g < GROUPS; g++) {
      const o = g * 6;
      const dx = Math.max(box[o] - x, 0, x - box[o + 3]);
      const dy = Math.max(box[o + 1] - y, 0, y - box[o + 4]);
      const dz = Math.max(box[o + 2] - z, 0, z - box[o + 5]);
      const lb = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const k = this.groupK[g];
      // A part farther than the palm by k cannot change the smooth union; far from everything, skip too.
      if (lb >= P + k || lb >= d + 2 * k + 4) {
        raw[g] = BIG;
        trimmed[g] = BIG;
        continue;
      }
      const list = this.groupConeList[g];
      let v = BIG;
      for (let i = 0; i < list.length; i++) {
        const c = roundCone(this.cones, list[i], x, y, z);
        if (c < v) v = c;
      }
      raw[g] = v;
      if (g === G_THENAR) {
        trimmed[g] = v;
        const s = smin(P, v, k);
        if (s < d) d = s;
      }
    }

    const half = this.gap * 0.5;
    // Thumb phalanges: a small blend into palm + thenar (the crotch).
    if (raw[G_THUMB] < BIG) {
      trimmed[G_THUMB] = raw[G_THUMB];
      d = smin(d, raw[G_THUMB], GLOVE.k.thumb);
    }
    for (let g = G_FINGER; g < GROUPS; g++) {
      let f = raw[g];
      if (f >= BIG) continue;
      if (g > G_FINGER && raw[g - 1] < BIG) f = Math.max(f, half - (raw[g - 1] - raw[g]) * 0.5);
      if (g < GROUPS - 1 && raw[g + 1] < BIG) f = Math.max(f, half - (raw[g + 1] - raw[g]) * 0.5);
      trimmed[g] = f;
      const s = smin(P, f, this.groupK[g]);
      if (s < d) d = s;
    }
    return d;
  }

  /**
   * Owning part id of a surface point (palm 0, thumb 1, index 2 … pinky 5): the nearest (trimmed)
   * primitive, except the floor of a slot between two fingers, which belongs to the palm.
   */
  part(x, y, z) {
    this.distance(x, y, z);
    const raw = this.raw;
    const floor = this.gap * 0.8;
    for (let g = G_FINGER; g < GROUPS - 1; g++) {
      if (raw[g] < BIG && raw[g + 1] < BIG && Math.abs(raw[g] - raw[g + 1]) < floor) return 0;
    }
    const t = this.trimmed;
    let best = 0;
    let bestD = t[0];
    for (let g = 1; g < GROUPS; g++) {
      if (t[g] < bestD) {
        bestD = t[g];
        best = g;
      }
    }
    return GROUP_PART[best];
  }

  /**
   * Distance to one part's (trimmed) primitives at the last distance() call (thumb: metacarpal and
   * phalanges), BIG where that part was culled.
   */
  partDistance(part) {
    const t = this.trimmed;
    if (part === 0) return t[0];
    if (part === 1) return Math.min(t[G_THENAR], t[G_THUMB]);
    return t[G_FINGER + part - 2];
  }

  /**
   * Gradient by a tetrahedral difference (4 samples), written to `out`; returns the field value
   * estimated from the same samples.
   */
  gradient(x, y, z, out, e = 0.02) {
    const d1 = this.distance(x + e, y - e, z - e);
    const d2 = this.distance(x - e, y - e, z + e);
    const d3 = this.distance(x - e, y + e, z - e);
    const d4 = this.distance(x + e, y + e, z + e);
    const s = 1 / (4 * e);
    out[0] = (d1 - d2 - d3 + d4) * s;
    out[1] = (-d1 - d2 + d3 + d4) * s;
    out[2] = (-d1 + d2 - d3 + d4) * s;
    return (d1 + d2 + d3 + d4) * 0.25;
  }
}
