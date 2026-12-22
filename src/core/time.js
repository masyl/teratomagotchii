/**
 * Game time. `step(dt)` runs every update once, `render()` draws; the frame loop (main.js) calls
 * frame(dt), checks call advance(seconds), which works while paused too.
 */
export function createTime({ step, render }) {
  const tick = (dt) => {
    time.now += dt;
    step(dt);
  };
  const time = {
    now: 0,
    paused: false,
    pause: () => void (time.paused = true),
    resume: () => void (time.paused = false),
    /** Run `seconds` of game time now in equal steps of about `stepSeconds`, then draw once. */
    advance(seconds, stepSeconds = 1 / 60) {
      const n = seconds > 0 ? Math.max(1, Math.round(seconds / stepSeconds)) : 0;
      for (let i = 0; i < n; i++) tick(seconds / n);
      render();
    },
    /** One frame of the loop: `dt` real seconds (0 is used while paused). */
    frame(dt) {
      try {
        tick(time.paused ? 0 : Math.min(dt, 1 / 20));
      } finally {
        render(); // a broken update never blanks the page
      }
    },
  };
  return time;
}
