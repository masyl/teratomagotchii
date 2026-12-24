/** What the two sheets of the device share: its unit, and the light, which comes from the upper left over everything alike. */
/** n dots of the screen, as a length. */
export const u = (n) => `calc(var(--u) * ${n})`;
export const RAISED = `inset ${u(0.25)} ${u(0.3)} ${u(0.2)} rgb(255 255 255 / 0.65), inset ${u(-0.25)} ${u(-0.35)} ${u(0.4)} rgb(70 50 20 / 0.3)`;
export const SUNK = `inset ${u(0.35)} ${u(0.6)} ${u(0.8)} rgb(60 42 14 / 0.5), inset ${u(-0.2)} ${u(-0.3)} ${u(0.25)} rgb(255 255 255 / 0.55), ${u(0.15)} ${u(0.25)} 0 rgb(255 255 255 / 0.6), ${u(-0.12)} ${u(-0.15)} 0 rgb(80 60 30 / 0.25)`;
