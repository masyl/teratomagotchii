/**
 * Which way Gotchii sits on his mat, and what turns him (ARCHITECTURE §10.7): a step, a button or a key that is held, a swing that runs out, his
 * face. The only owner of that angle; `gotchii.turnTo` puts it on him, once per frame. Everything goes by `dt`.
 */

const TAU = 2 * Math.PI;
/** A short press turns him so far; it is short up to here, s. */
const STEP = Math.PI / 4;
const SHORT = 0.25;
/** Held, he goes round so fast, rad/s, and is up to that so fast, 1/s. */
const RATE = 1.9;
const EAGER = 9;
/** How fast he comes to where he is to be, 1/s. */
const COMES = 9;
/** By himself: how fast he comes round, rad/s, and how often he shifts his weight on the way, s. */
const SHUFFLE = { rate: 3, every: 0.17 };
/** How fast he follows the hand that swings him, 1/s, and how fast he swings at most, rad/s. */
const TAKES = 14;
const SWING = 9;
/** How fast a swing runs out, 1/s, and when it is over, rad/s. */
const DRAG = 3.2;
const OVER = 0.03;

export function createTurn(game) {
  let yaw = 0;
  /** Where he is to come to, or null. */
  let goal = null;
  let speed = 0;
  let way = 0; // of what is held
  let heldFor = 0;
  let from = 0;
  let own = false; // he comes round by himself
  let shifts = 0;
  let pulled = null; // rad in this frame, while he is dragged

  const turn = {
    /** rad, 0: his face to the player, + his face to the right. It goes on past a full turn. */
    get yaw() {
      return yaw;
    },
    /** The same in degrees, −179 … 180. */
    get degrees() {
      const d = Math.round((yaw * 360) / TAU) % 360;
      return (d > 180 ? d - 360 : d <= -180 ? d + 360 : d) || 0; // (not −0)
    },
    get isMoving() {
      return !!way || goal !== null || speed !== 0 || pulled !== null;
    },
    get isDragged() {
      return pulled !== null;
    },
    /** A hand has hold of him, moves him by so much, and lets him go: he swings on. */
    grab() {
      way = speed = pulled = 0;
      goal = null;
    },
    pull(by) {
      if (pulled !== null) pulled += by;
    },
    release: () => void (pulled = null),
    /** By so much, softly: the wheel. */
    by(rad) {
      goal = (goal ?? yaw) + rad;
      own = false;
      way = speed = 0;
    },
    /** Pressed: he goes that way until `letGo`; one that was short is a step. */
    press(to) {
      from = goal ?? yaw;
      way = Math.sign(to);
      heldFor = 0;
      goal = pulled = null;
      own = false;
    },
    letGo() {
      if (!way) return;
      if (heldFor < SHORT) {
        goal = from + way * STEP;
        speed = 0;
      }
      way = 0;
    },
    step(to) {
      goal = (goal ?? yaw) + to * STEP;
      own = false;
      way = speed = 0;
    },
    /** His face to the player again, the short way round, by his own little shuffle. */
    face() {
      const front = Math.round(yaw / TAU) * TAU;
      if ((own && goal !== null) || Math.abs(front - (goal ?? yaw)) < 1e-3) return;
      own = true;
      pulled = null;
      goal = front;
      way = speed = 0;
    },
    /** At once. */
    reset() {
      yaw = way = speed = 0;
      goal = pulled = null;
      game.gotchii.turnTo?.(0);
    },
    /** `still`: a tool is on him, and he stays as he is until it is off. */
    update(dt, still) {
      if (still) {
        speed = 0;
        if (pulled) pulled = 0;
      } else if (pulled !== null) {
        yaw += pulled;
        if (dt > 0) speed += (Math.max(-SWING, Math.min(SWING, pulled / dt)) - speed) * (1 - Math.exp(-TAKES * dt));
        pulled = 0;
      } else if (way) {
        heldFor += dt;
        speed += (way * RATE - speed) * (1 - Math.exp(-EAGER * dt));
        yaw += speed * dt;
      } else if (goal !== null && own && !game.page.fast) {
        const most = SHUFFLE.rate * dt;
        yaw += Math.max(-most, Math.min(most, goal - yaw));
        if (yaw === goal) goal = null;
        shifts -= dt;
        if (shifts < 0) {
          shifts = SHUFFLE.every;
          game.gotchii.shuffle?.();
        }
      } else if (goal !== null) {
        yaw += (goal - yaw) * (game.page.fast ? 1 : 1 - Math.exp(-COMES * dt));
        if (Math.abs(goal - yaw) < 1e-3) [yaw, goal] = [goal, null];
      } else if (speed) {
        yaw += speed * dt;
        speed *= Math.exp(-DRAG * dt);
        if (Math.abs(speed) < OVER) speed = 0;
      }
      game.gotchii.turnTo?.(yaw);
    },
  };
  return turn;
}
