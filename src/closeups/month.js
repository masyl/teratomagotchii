/** The month page (core/month.js), with the picture that hangs over it. */
export * from '../core/month.js';

/** The molar on the picture over the page: # tooth, + its shade, o eye, m mouth, c a hole. */
const TOOTH = [
  '..####....####..', '.######..#####+.', '#############c++', '############cc++', '##############++', '###oo#####oo##++', '###oo#####oo##++', '##############++',
  '###m#######m##++', '.###mmmmmmm##++.', '.#####mmm####++.', '.############++.', '..##########++..', '..#####..###++..', '..####....##++..', '..###......#++..', '...##......#+...',
];
export const TOOTH_SIZE = [16, 17];
const TOOTH_COLORS = { '#': '#f4ecd8', '+': '#c9b99a', o: '#2c2022', m: '#8c3f4b', c: '#5b4238' };
export function drawTooth(put, x, y, scale) {
  TOOTH.forEach((row, j) => [...row].forEach((c, i) => TOOTH_COLORS[c] && put(x + i * scale, y + j * scale, TOOTH_COLORS[c], scale, scale)));
}
