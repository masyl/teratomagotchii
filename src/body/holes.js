import { RADIUS, along, angle, clamp, cross, dirOf, dot, frameAt, lerp, length, minus, ramp, smooth, times, unit } from './globe.js';
import { KINDS, LIDDED, sunkOf } from './parts.js';

/**
 * Where the one skin leaves the ball (docs/BODY.md part 4): it dives into a hole, comes up over an eye as its lids, stands up round a tooth.
 * Each of them is a round patch of the globe, its cap. Inside the cap the same skin is led another way; outside it nothing moves, and at its edge
 * both agree. So a hole can be opened and sealed as often as one likes: the skin stays one ball, and all that sticks to it keeps its place.
 *
 * In a cap `t` goes from 0 (the bottom of the hole) over RIM (its edge) to 1 (the plain skin).
 */
export const RIM = 0.55;
/** Under this much `open` the hole itself goes away. */
const SEALED = 0.12;
/** Between the eye and what lies on it, cm. */
const GAP = 0.03;
/** From how far behind the middle of an eye its lids are laid on it, of its size. */
const BEHIND = 0.85;
/** How far out the skin rises to a lid, of the eye with its lid; and how softly. */
const WIDE = 1.95;
const SOFTLY = 0.8;
/** A sealed one is pressed into him: it lies so much lower (of its size), and the skin goes over it much more broadly. */
const PRESSED = { lower: 1.0, softly: 2.6 };

const slitOf = (part) => ({ half: part.size, gape: part.gape, curve: part.curve ?? 0 });

/**
 * Where a part sits, before he lies down → { middle, out, across, up, wide, high }: near the skin, straight under its place on it, so that an eye stays behind
 * its lids and a tooth in its gum however the flesh was dragged; from twice its size down, with the flesh around it. wide, high: how far the skin is drawn out there.
 */
export function seat({ dir, east, north, sunk, size }, flesh) {
  const at = flesh.move(times(dir, RADIUS));
  const [x, y] = [east, north].map((side) => minus(flesh.move(times(unit(along(dir, side, 1e-3)), RADIUS)), at));
  const out = unit(cross(x, y));
  const [wide, high] = [x, y].map((v) => clamp(length(v) / (RADIUS * 1e-3), 0.5, 2.5));
  const up = unit(along(y, out, -dot(y, out)));
  const deep = ramp(size, 2 * size, sunk);
  const straight = along(at, out, -sunk);
  const middle = deep > 0 ? along(times(straight, 1 - deep), flesh.move(times(dir, RADIUS - sunk)), deep) : straight;
  return { at, middle, out, up, across: cross(up, out), wide, high };
}

/** The caps of a recipe's parts; `flesh`: createFlesh(). None for what lies too deep to touch the skin. */
export function createCaps(parts, flesh, inside, calm = 0) {
  const caps = parts.flatMap((part) => {
    const kind = KINDS[part.kind];
    const dir = dirOf(part.at);
    const { east, north } = frameAt(dir, part.turn ?? 0);
    const cap = { id: part.id, part, dir, east, north, open: clamp(part.open ?? 0), size: part.size };
    if (kind.hole) {
      const { half, gape, curve } = slitOf(part);
      return [{ ...cap, type: 'hole', half, gape, curve, deep: part.deep, lip: part.lip, reach: Math.max(half * 1.95, half + 3.2 * part.lip, (gape * 0.5) / RIM + part.lip) }];
    }
    if (inside) return [];
    const sunk = sunkOf(part);
    if (kind.lids && sunk >= LIDDED * part.size && sunk < part.size) {
      const lid = part.lid ?? 0.12;
      const { at, middle, out, wide, high } = seat({ dir, east, north, sunk, size: part.size }, flesh);
      const ball = part.size + GAP;
      // The skin is laid on the ball as seen from a point well behind its middle. So that lids are as wide as the eye, however far the skin is
      // drawn out there: where on the plain skin their edge comes from.
      const behind = along(middle, out, -BEHIND * ball);
      const before = dot(minus(at, behind), out);
      const from = (lateral) => (before * lateral) / (Math.sqrt(1 - lateral * lateral) + BEHIND);
      return [{
        ...cap, type: 'lids', half: from(0.86) / wide, gape: (2 * from(0.8)) / high, curve: ((part.curve ?? 0) * wide) / high, lid, uneven: 1 - calm, ball, middle, behind, out,
        reach: ((part.size + lid) * WIDE) / clamp(Math.min(wide, high), 0.75, 1.35), lip: lid,
      }];
    }
    if (kind.collar && sunk < part.size * 0.9) {
      const wide = Math.max(0.25, Math.sqrt(Math.max(0, 1 - (sunk / part.size) ** 2))) * part.size * 0.62;
      return [{ ...cap, type: 'collar', wide, high: kind.collar * part.size, reach: wide * 3 }];
    }
    return [];
  }).map((cap) => ({ ...cap, wants: cap.reach, cos: 0, angle: 0 }));
  // Where two of them would lie over each other, as he is drawn out, each gives way as far as it can.
  const angleOf = (cap) => Math.asin(Math.min(0.95, cap.reach / RADIUS));
  const leastOf = (cap) => (cap.type === 'collar' ? cap.wide * 1.8 : cap.half * 1.3);
  caps.forEach((a, i) => {
    for (const b of caps.slice(i + 1)) {
      const room = angle(a.dir, b.dir) / (angleOf(a) + angleOf(b));
      if (room < 1) for (const cap of [a, b]) cap.reach = Math.max(cap.reach * room * 0.999, Math.min(cap.reach, leastOf(cap)));
    }
  });
  // One that had no more to give, between two others: then the other one gives the rest.
  caps.forEach((a, i) => {
    for (const b of caps.slice(i + 1)) for (const [cap, other] of [[a, b], [b, a]]) {
      const free = angle(a.dir, b.dir) * 0.999 - angleOf(other);
      if (free > 0 && free < angleOf(cap)) cap.reach = Math.max(RADIUS * Math.sin(free), Math.min(cap.reach, leastOf(cap)));
    }
  });
  // Lids that had to give nearly all of theirs get back what a hole beside them can still spare: they stand higher over the skin.
  const least = (cap, k = 1.3) => Math.asin(Math.min(0.95, (cap.half * k) / RADIUS));
  for (const lids of caps) for (const hole of caps) {
    if (lids.type !== 'lids' || hole.type !== 'hole' || angleOf(lids) > least(lids, 1.45)) continue;
    // No more than they want, and nothing of what a third one has.
    const free = Math.min(angleOf({ reach: Math.max(lids.wants, lids.reach) }), angle(lids.dir, hole.dir) * 0.999 - least(hole), ...caps.filter((one) => one !== lids && one !== hole).map((one) => angle(lids.dir, one.dir) * 0.999 - angleOf(one)));
    if (free >= angle(lids.dir, hole.dir) - angleOf(hole)) [lids.reach, hole.reach] = [RADIUS * Math.sin(free), hole.half * 1.3];
  }
  for (const cap of caps) {
    cap.angle = angleOf(cap);
    cap.cos = Math.cos(cap.angle);
  }
  return caps;
}

/** The lip: how high the skin stands at `u` (0 at the edge of the hole, 1 at the edge of the cap), of its height. */
const roll = (u) => 2.5 * Math.sin(Math.PI * u) * (1 - u) * (1 - u);

/** How round the corners of a slit are; and how far its line wanders, of its half. */
const CORNERS = { soft: 0.03, round: 0.19, one: 1.03 ** 0.19 };
const WANDERS = 0.022;

/** Two heights, the greater, without an edge where they meet. */
const over = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};

/** A sealed one leaves a seam, as fine as a crease: how wide and how deep, cm. */
const SEAM = { wide: 0.08, deep: 0.05 };

/** For the same formula on the graphics card (card.js). */
export const NUMBERS = { RIM, SEALED, BEHIND, SOFTLY, PRESSED, CORNERS, WANDERS, SEAM };

/** What the skin is at a spot of a cap, beside its place: `wall` 0 outer skin … 1 lining, `rim` 1 on the edge of a hole, up to 0.7 on the seam of a sealed one. */
export const look = { wall: 0, rim: 0 };

/** The skin at the unit vector (dx, dy, dz) of the globe, in `cap` → out, cm, before he lies down. */
export function throughCap(cap, dx, dy, dz, flesh, out) {
  const { east, north, dir, reach } = cap;
  const x = RADIUS * (dx * east[0] + dy * east[1] + dz * east[2]);
  const y = RADIUS * (dx * north[0] + dy * north[1] + dz * north[2]);
  const rho = Math.hypot(x, y);
  const t = Math.min(1, rho / reach);
  const c = rho > 1e-9 ? x / rho : 1;
  const s = rho > 1e-9 ? y / rho : 0;
  look.wall = 0;
  look.rim = 0;
  /** A spot of the resting ball from its place in the cap's plane and its height over the skin. */
  const lay = (px, py, high) => {
    const pz = Math.sqrt(Math.max(1e-6, RADIUS * RADIUS - px * px - py * py));
    const k = 1 + high / RADIUS;
    for (let a = 0; a < 3; a++) out[a] = (east[a] * px + north[a] * py + dir[a] * pz) * k;
    return flesh.move(out);
  };
  if (cap.type === 'collar') {
    const ring = Math.exp(-(((rho - cap.wide) / (0.5 * cap.wide)) ** 2));
    look.rim = ring;
    return lay(x, y, cap.high * ring * (1 - ramp(0.75, 1, t)));
  }
  // It opens in two steps: the skin over it draws together into the slit, then that much of it sinks away.
  const lids = cap.type === 'lids';
  const k = ramp(0, lids ? SEALED / 2 : SEALED, cap.open);
  const sink = lids ? ramp(SEALED / 2, SEALED, cap.open) : k;
  const half = cap.half * lerp(0.8, 1, Math.sqrt(cap.open));
  const high = Math.max(0.012, (cap.gape / 2) * cap.open);
  // A slit is nowhere ruled: its corners are round, and its edges wander a little, both together, for they lie on each other when it shuts.
  const sr = lids ? s : (s * CORNERS.one) / (s * s + CORNERS.soft) ** CORNERS.round;
  const edgeX = half * c;
  const edgeY = high * sr;
  const bow = (px) => half * (cap.curve * ((px / half) ** 2 - 0.5) + (lids ? 0 : WANDERS * (Math.sin((px / half) * 2.9 + 0.7) + 0.55 * Math.sin((px / half) * 6.1 + 2.1))));
  const outside = t >= RIM;
  const u = outside ? (t - RIM) / (1 - RIM) : 0;
  const w = smooth(u);
  // Between the edge of the hole and the plain skin.
  const near = outside ? 1 : t / RIM;
  /** With little skin round it, it is wider than the ring that makes it: then the skin goes from its edge straight out, or it would lie over itself. */
  const isTight = cap.half > (lids ? 0.6 : 0.7) * reach;
  const outward = (from, way) => {
    const [to, end] = [way * reach, way * reach * (1 - RIM)];
    return from + (0.5 * u * (1 - u) ** 2 + u * u * (3 - 2 * u)) * (to - from) + (u ** 3 - u * u) * end;
  };
  const qx = lerp(x, isTight && outside ? outward(edgeX, c) : lerp(edgeX * near, x, w), k);
  const qy = lerp(y, isTight && outside ? outward(edgeY + bow(edgeX), s) : lerp(edgeY * near + bow(edgeX * near), y, w), k);
  look.wall = sink * (outside ? 0.55 * (1 - ramp(0, 0.3, u)) : lerp(1, 0.55, ramp(0.8, 1, t / RIM)));
  const seam = (1 - k) * Math.exp(-(((y - bow(x)) / SEAM.wide) ** 2)) * (1 - ramp(0.7, 1.05, Math.abs(x) / half));
  // The red of a lip goes up over its round.
  look.rim = Math.max(k * Math.exp(-(((t - RIM) / (outside && !lids ? 0.15 : 0.07)) ** 2)), 0.7 * seam);

  if (cap.type === 'hole') {
    // Fuller below than above, fullest in the middle, and with small folds that run into it.
    if (outside) {
      const full = (1.22 - 0.3 * s) * (0.62 + 0.38 * s * s) * (1 + 0.035 * Math.sin(c * 11 + 1.3) + 0.03 * Math.sin(c * 23 + s * 2));
      return lay(qx, qy, k * cap.lip * full * roll(u) - SEAM.deep * seam);
    }
    const b = (1 - t / RIM) * (Math.PI / 2);
    const [sin, cos] = [Math.sin(b), Math.cos(b)];
    // Behind its edge it widens: room for what is put into it.
    const inX = half * lerp(1, 1.12, smooth(sin)) * cos * c;
    const inY = lerp(high, Math.max(high, half * 0.62), smooth(sin)) * cos * sr;
    return lay(lerp(x, inX, k), lerp(y, inY + bow(half * cos * c), k), -k * cap.deep * sin - SEAM.deep * seam);
  }

  // The lids. The ball under them stays a ball however the flesh was drawn, so they are laid on it where he is now.
  const { behind, middle, ball } = cap;
  // No ring: the lower lid is thinner than the upper one, both thin out toward the corners, and the two corners are unlike.
  const thins = lerp(0.6, 0.92, 0.5 + 0.5 * s) * (1 - (c > 0 ? 0.42 : 0.2) * c ** 4);
  const lid = cap.lid * lerp(1, thins, cap.uneven * k);
  const push = (away) => {
    lay(qx, qy, 0);
    const d = minus(out, behind);
    const far = length(d);
    for (let a = 0; a < 3; a++) d[a] /= far;
    const m = BEHIND * ball * dot(cap.out, d);
    /** From behind the eye along d to the ball of that size round its middle. */
    const upTo = (size) => m + Math.sqrt(m * m + size * size - (BEHIND * ball) ** 2);
    const raised = over(far, upTo(ball + lid) - PRESSED.lower * ball * (1 - k), lerp(PRESSED.softly, SOFTLY, k) * ball);
    const plain = lerp(raised, far, ramp(lerp(0.2, 0.6, k), 1, t));
    // With little skin round them they come down late, and never through the ball.
    const high_ = isTight ? Math.max(plain, over(far, upTo(ball + 0.6 * lid), 0.2 * ball) - 0.6 * lid * ramp(0.85, 1, t)) : plain;
    return { d, to: lerp(high_ - SEAM.deep * seam, upTo(ball), away) };
  };
  if (outside) {
    // Round at the edge, from the ball up to the top of the lid.
    const { d, to } = push(Math.sqrt(Math.max(0, 1 - ramp(0, 0.26, u))) * (1 - Math.min(1, u / 0.26) ** 2) * k);
    for (let a = 0; a < 3; a++) out[a] = behind[a] + d[a] * to;
    return out;
  }
  // Under the lids: from their edge round the ball to behind it. While they close, half way between that pocket and what fills the slit.
  const flat = push(k);
  if (!sink) {
    for (let a = 0; a < 3; a++) out[a] = behind[a] + flat.d[a] * flat.to;
    return out;
  }
  /** From the middle of the eye to where the skin over a spot of the slit lies on the ball. */
  const onBall = (px, py) => {
    lay(px, py, 0);
    const e = unit(minus(out, behind));
    const m = BEHIND * ball * dot(cap.out, e);
    return unit(along(minus(behind, middle), e, m + Math.sqrt(m * m + ball * ball * (1 - BEHIND * BEHIND))));
  };
  // Behind the eye: straight across from the middle of the slit, wherever on the ball that is.
  if (!cap.back) {
    cap.back = times(onBall(0, bow(0)), -1);
    const right = onBall(half, bow(half));
    cap.right = unit(along(right, cap.back, -dot(right, cap.back)));
    cap.above = unit(cross(cap.right, cap.back));
  }
  const { back } = cap;
  const from = onBall(edgeX, edgeY + bow(edgeX));
  const whole = Math.acos(clamp(dot(from, back), -1, 1));
  // Toward its middle the pocket is round, however narrow the slit.
  const round = along(times(cap.right, c), cap.above, s);
  const slit = unit(along(from, back, -dot(from, back)));
  const side = unit(along(times(round, 1 - smooth(t / RIM)), slit, smooth(t / RIM)));
  const turn = (t / RIM) * whole;
  for (let a = 0; a < 3; a++) {
    const pocket = middle[a] + (back[a] * Math.cos(turn) + side[a] * Math.sin(turn)) * ball;
    out[a] = lerp(behind[a] + flat.d[a] * flat.to, pocket, sink);
  }
  return out;
}
