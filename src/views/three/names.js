/** What the things of the 3D are called in the game: after their ids, 'controller-2' → 'Controller Two'. */
import { parseThing } from '../../story/lang.js';

const ONES = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const capital = (word) => word[0].toUpperCase() + word.slice(1);
/** A number in words, digit by digit from a hundred on: the language keeps figures for values. */
function inWords(digits) {
  const n = Number(digits);
  if (n >= 100) return [...digits].map((d) => ONES[d]).join(' ');
  return n < 20 ? ONES[n] : [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])].join(' ');
}

const names = new Map();
/** The name of an id; null, said once, for what the language cannot write. */
export function nameOf(id) {
  if (!names.has(id)) {
    const words = String(id).match(/\p{L}+|\d+/gu) ?? [];
    const name = words.map((word) => (/^\d/.test(word) ? inWords(word) : capital(word))).join(' ');
    const fits = parseThing(name) === name;
    if (!fits) console.warn(`[ttg] story: "${id}" has no name in the language`);
    names.set(id, fits ? name : null);
  }
  return names.get(id);
}
