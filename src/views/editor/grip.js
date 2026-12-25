import { applyPose, createBody, poseFrame } from '../../body/index.js';
import { along, cross, dirOf, dot, minus, times, unit, walk } from '../../body/globe.js';

/**
 * What a hand on a picture of him has to know (handles.js), for either of the two pictures.
 * of() → null, or { body, numbers: of his pose, inside, size: [wide, high], aim(x, y) → { from, way }, see(point) → [x, y] }, all in the body's frame and in shares of the picture.
 */
export function createGrip(of) {
  /** The last line that was asked for, at rest. */
  let line = null;
  return {
    hit(x, y) {
      const now = of();
      if (!now) return null;
      const { from, way } = now.aim(x, y);
      const met = now.body.hit(from, way, now.numbers);
      return met && now.body.at(met.dir);
    },
    where(id) {
      const now = of();
      const part = now?.body.part(id);
      return part ? now.see(applyPose([...(part.surface ?? part.position)], now.numbers)) : null;
    },
    /**
     * Where a part is in the picture, for handles.js: { at: shares of it; r: its size, of the height; turn: where its up points, rad, 0 to the right and down is more; isBefore: it is on this
     * side of him; isDeep: nothing of it is seen on his skin }; with isExact also isSeen: nothing of him is before it.
     */
    seat(id, { isExact = false } = {}) {
      const now = of();
      const part = now?.body.part(id);
      if (!part) return null;
      const { body, numbers, aim, see, size } = now;
      const { position, out, up } = poseFrame(part, numbers);
      const { from } = aim(0.5, 0.5);
      const way = minus(position, from);
      const [at, above] = [see(position), see(along(position, up, 0.5))];
      const aspect = size[0] / size[1];
      const beside = see(along(position, unit(cross(way, [0, 1, 0])), part.size));
      const its = { at, r: Math.abs(beside[0] - at[0]) * aspect, turn: Math.atan2(above[1] - at[1], (above[0] - at[0]) * aspect), isBefore: dot(out, unit(way)) < 0.05, isDeep: ['under', 'deep'].includes(part.seen) };
      if (isExact) {
        const met = body.hit(from, way, numbers);
        its.isSeen = !met || met.away > Math.hypot(...way) - part.size * 1.2 - 0.6;
      }
      return its;
    },
    /**
     * What a hand takes hold of there, as he is now, or null: { dir, normal: of the skin, at rest; high: how much of the height of the picture a cm is there; by(x, y): how far the hand
     * has gone since, side on, cm of his flesh }.
     */
    grab(x, y) {
      const now = of();
      if (!now) return null;
      const { body, numbers, aim, see, size } = now;
      const { from, way } = aim(x, y);
      const met = body.hit(from, way, numbers);
      if (!met) return null;
      const { position, dir } = met;
      const ahead = aim(0.5, 0.5).way;
      const deep = dot(minus(position, from), ahead);
      const large = body.measured.numbers[3];
      return {
        dir, normal: body.at(dir).normal,
        high: (Math.abs(see(along(position, unit(cross(ahead, [0, 1, 0])), 1))[0] - see(position)[0]) * size[0]) / size[1],
        by(x_, y_) {
          const to = aim(x_, y_);
          return times(minus(along(to.from, to.way, deep / dot(to.way, ahead)), position), 1 / large);
        },
      };
    },
    /** A line round a place of the globe on his skin as it is now, so many cm off through the air: shares of the picture. */
    round(place, cm) {
      const now = of();
      if (!now) return [];
      const { body, numbers, see } = now;
      const dir = place.length === 2 ? dirOf(place) : place;
      const key = `${dir} ${cm}`;
      if (line?.key !== key || line.of !== body) {
        // Under the skin by a little: over a hole as if it were sealed.
        const at = (one) => body.many(one, 1);
        const middle = at(dir);
        const off = (p) => Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]);
        const points = Array.from({ length: 28 }, (_, i) => {
          let [last, was] = [middle, 0];
          for (let k = 1; k <= 24; k++) {
            const next = at(walk(dir, (i / 28) * 360, Math.min(21, k * cm * 0.22)));
            const far = off(next);
            if (far >= cm) return Array.from(last, (v, a) => v + ((next[a] - v) * (cm - was)) / (far - was));
            [last, was] = [next, far];
          }
          return Array.from(last);
        });
        line = { key, of: body, points };
      }
      return line.points.map((p) => see(applyPose([...p], numbers)));
    },
    /** Him as he is now without one of his parts, for as long as a hand takes that over his skin → (x, y) → the place of the globe there, a unit vector; beside him: at his edge, the nearest way to his middle. */
    held(id) {
      const { body: { recipe, measured }, inside } = of();
      const bare = createBody({ ...recipe, parts: recipe.parts.filter((part) => part.id !== id) }, { inside, measured });
      const met = ([x, y]) => {
        const { aim, numbers } = of();
        const { from, way } = aim(x, y);
        return bare.hit(from, way, numbers)?.dir ?? null;
      };
      return (x, y) => {
        let on = met([x, y]);
        if (on) return on;
        const { see, numbers } = of();
        const middle = see(applyPose([0, bare.box.most[1] * 0.47, 0], numbers));
        let [near, off] = [0, 1];
        for (let i = 0; i < 9; i++) {
          const k = (near + off) / 2;
          const here = met(middle.map((v, a) => v + ([x, y][a] - v) * k));
          if (here) [near, on] = [k, here];
          else off = k;
        }
        return on;
      };
    },
  };
}
