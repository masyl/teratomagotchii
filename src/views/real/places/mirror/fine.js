/** How finely small shapes are cut at this level: so many turns or steps at `full`, fewer on a phone. */
export const fine = (kit) => {
  const { dense } = kit.level;
  const k = dense >= 1 ? 1 : dense >= 0.6 ? 0.78 : 0.42;
  return (n) => Math.max(n > 4 ? 4 : 1, Math.round(n * k));
};
