/**
 * The story language (docs/STORY.md part 2): text → statements, and statements → text.
 * Pure JavaScript: nothing of the game, no page.
 *
 * A statement is one of
 *   { kind: 'fact', subject, verb, object, not, value, compare, change }   object is null and value undefined when absent
 *     and, when it says where (rule 17), prep ('in', 'on' or 'at') and where, the third thing
 *   { kind: 'rule', name, when: [facts], then: [facts] }                  either is empty when it is not written
 *   { kind: 'layer', name, statements: [facts and rules] }
 * and each carries `line`, `column` (from 1) and `text`, the piece of source it was read from.
 *
 * `verb` is always given in the third person and never denied ("You do not hold" → verb "holds", not: true),
 * so that whoever receives a fact sees one form only. For the same reason `is Off` is given as `is On`, not: true
 * (rule 13), and written back as `is Off`.
 *
 * A text that ends like a sentence (`"Come on."`) ends the one it is in when another thing follows.
 * What is said of a rule can stand before its `when`, commas between (rule 15): it gives the facts, then the rule.
 * A rule may end after its `when` (rule 16): whether it is a Beat, which alone may, is for the engine to say.
 * `X is a Beat of Y` is one fact with the verb `is Beat of`, and `X is a Mark of Y` one with `is Mark of`: the only verbs with a capital in them.
 */

const COMPARATORS = ['more than', 'less than', 'at least', 'at most'];
const ARTICLES = new Set(['the', 'a', 'an']);
/** Rule 17: what can come between the second thing and the one that says where. */
const WHERE = ['in', 'on', 'at'];
/** The two verbs with a capital in them, by the thing they are written with. */
const OF = {
  beat: { label: 'is Beat of', missing: 'the name of a story has to come after `a Beat of`' },
  mark: { label: 'is Mark of', missing: 'the name of a place has to come after `a Mark of`' },
};

// ─── Words ────────────────────────────────────────────────────────────────────────────────────────

/** First words of a verb that have no other form: helpers, past forms, adverbs, places. */
const FIXED = new Set(
  (
    'can could will would shall should may might must was were had did been ' +
    'held went said told gave took came saw knew made kept left lost found felt met ran sat stood slept woke ate fell ' +
    'heard wrote spoke broke became began brought bought thought taught sent spent built meant led hid ' +
    'always never often sometimes also still just now once in on at under over near behind beside between with without from to of for'
  ).split(' '),
);
/** Third persons that the general rule would read wrongly. */
const IRREGULAR = {
  is: 'is', are: 'is', am: 'is', be: 'is', has: 'have', does: 'do',
  aches: 'ache', caches: 'cache', focuses: 'focus', quizzes: 'quiz', unties: 'untie', shoes: 'shoe',
};
const THIRD = { is: 'is', have: 'has', do: 'does', focus: 'focuses', quiz: 'quizzes' };

/** The one form that stands for a verb's first word: holds → hold, washes → wash, carries → carry. */
function plain(word) {
  if (Object.hasOwn(IRREGULAR, word)) return IRREGULAR[word];
  if (FIXED.has(word)) return word;
  if (word.endsWith('ies')) return word.length > 4 ? `${word.slice(0, -3)}y` : word.slice(0, -1);
  if (/(ss|sh|ch|x|zz|o)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 2 && /[^siu]s$/.test(word)) return word.slice(0, -1);
  return word;
}

/** hold → holds. A form that is already right, or that has no third person, is left alone. */
function third(word) {
  const base = plain(word);
  if (Object.hasOwn(THIRD, base)) return THIRD[base];
  if (base !== word || FIXED.has(word) || /[^e]ed$/.test(word)) return word;
  const made = /(s|sh|ch|x|z|o)$/.test(word) ? `${word}es` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
  return plain(made) === base ? made : word;
}

/** The lowercase words of a sentence → the verb: { id, label, not }; label '' when only articles were there. */
function readVerb(written) {
  let not = false;
  let words = [];
  for (const raw of written) {
    let word = raw.toLowerCase();
    if (ARTICLES.has(word)) continue;
    if (word === 'cannot') word = "can't";
    if (word.endsWith("n't")) {
      not = true;
      word = { "can't": 'can', "won't": 'will', "shan't": 'shall', "ain't": 'is' }[word] ?? word.slice(0, -3);
    } else if (word === 'not') {
      not = true;
      continue;
    }
    words.push(word);
  }
  // "does not hold" is the denial of "holds"; "does" alone is a verb of its own.
  if (not && words.length > 1 && (words[0] === 'does' || words[0] === 'do')) words = words.slice(1);
  if (!words.length) return { id: '', label: '', not };
  const rest = words.slice(1);
  return { id: [plain(words[0]), ...rest].join(' '), label: [third(words[0]), ...rest].join(' '), not };
}

/** Remembers what a function of one text answers: the same few words are looked at again and again. */
export function remember(fn) {
  const known = new Map();
  return (label) => {
    let id = known.get(label);
    if (id === undefined) {
      if (known.size > 5000) known.clear();
      known.set(label, (id = fn(label)));
    }
    return id;
  };
}

/** The identity of a verb, however it is conjugated. */
export const verbId = remember((label) => readVerb(String(label).trim().split(/\s+/)).id);

/** The verb after "make somebody …": hold, be on, have. */
export function verbBase(label) {
  const words = label.split(' ');
  const base = plain(words[0]);
  return [base === 'is' ? 'be' : base, ...words.slice(1)].join(' ');
}

/** A verb denied, as one would say it: is not on, does not hold, can not swim. */
function denied(label) {
  const [first, ...rest] = label.split(' ');
  const base = plain(first);
  const own = base === 'is' || FIXED.has(first) || (base === first && third(first) === first);
  return [...(own ? [first, 'not'] : ['does', 'not', base]), ...rest].join(' ');
}

/** A name as it is shown: single spaces, no article in front. */
function cleanName(label) {
  const words = String(label).normalize('NFC').trim().split(/\s+/);
  while (words.length > 1 && ARTICLES.has(words[0].toLowerCase())) words.shift();
  return words.join(' ');
}

/** The identity of a thing: case and spaces do not count. */
export const thingId = remember((label) => cleanName(label).toLowerCase());

/** The changes of one letter (added, left out, replaced, swapped with its neighbour) between two words. */
function distance(a, b) {
  let before = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

/** The known word closest to this one when it looks like a slip of the pen, else undefined. */
export function nearest(word, known) {
  const mine = word.toLowerCase();
  let best;
  let least = mine.length < 3 ? 0 : mine.length < 6 ? 1 : 2;
  for (const label of known) {
    const other = label.toLowerCase();
    if (other === mine || Math.abs(other.length - mine.length) > least) continue;
    const far = distance(mine, other);
    if (far < least || (far === least && best === undefined && far > 0)) {
      best = label;
      least = far;
    }
  }
  return best;
}

// ─── Text → tokens ────────────────────────────────────────────────────────────────────────────────

const LETTER = /\p{L}/u;
const SPACE = /\s+/y;
const NUMBER = /-?\d+(?:\.\d+)?(?![\p{L}\p{M}\d_])/uy;
const WORD = /[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*(?:['’](?=\p{L})[\p{L}\p{M}\p{N}_]+)*/uy;

/** Where the text that opens at `from` closes, and what it says. An apostrophe between two letters does not close it. */
function readText(source, from) {
  const quote = source[from];
  let value = '';
  for (let i = from + 1; i < source.length; i++) {
    const c = source[i];
    if (c === '\\' && /["'\\]/.test(source[i + 1] ?? '')) {
      value += source[++i];
    } else if (c === quote && !(c === "'" && LETTER.test(source[i - 1]) && LETTER.test(source[i + 1] ?? ''))) {
      return { value, end: i + 1 };
    } else {
      value += c;
    }
  }
  return null;
}

function tokenize(source, fail) {
  const starts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
  let row = 0;
  const tokens = [];
  const add = (type, start, end, value) => {
    while (row + 1 < starts.length && starts[row + 1] <= start) row++;
    const token = { type, value, start, end, line: row + 1, column: start - starts[row] + 1 };
    tokens.push(token);
    return token;
  };
  const match = (pattern, at) => {
    pattern.lastIndex = at;
    return pattern.exec(source)?.[0];
  };

  let i = 0;
  while (i < source.length) {
    const c = source[i];
    let found;
    if ((found = match(SPACE, i))) {
      if (/\n[^\n]*\n/.test(found)) add('blank', i, i + found.length);
      i += found.length;
    } else if (source.startsWith('//', i)) {
      const end = source.indexOf('\n', i);
      i = end < 0 ? source.length : end;
    } else if (source.startsWith('/*', i)) {
      const end = source.indexOf('*/', i + 2);
      if (end < 0) fail(add('lost', i, source.length), 'this comment is never closed: end it with */');
      i = end < 0 ? source.length : end + 2;
    } else if (c === '"' || c === "'") {
      const text = readText(source, i);
      if (!text) fail(add('lost', i, source.length), `this text is never closed: end it with ${c}`);
      else add('text', i, text.end, text.value);
      i = text ? text.end : source.length;
    } else if ('.,{}'.includes(c)) {
      add(c, i, ++i);
    } else if ((found = match(NUMBER, i))) {
      add('number', i, i + found.length, found);
      i += found.length;
    } else if ((found = match(WORD, i))) {
      add('word', i, i + found.length, found.normalize('NFC').replaceAll('’', "'"));
      i += found.length;
    } else {
      const sign = String.fromCodePoint(source.codePointAt(i));
      add('sign', i, i + sign.length, sign);
      i += sign.length;
    }
  }
  add('end', source.length, source.length);
  return tokens;
}

// ─── Tokens → statements ──────────────────────────────────────────────────────────────────────────

const isCapital = (token) => token.type === 'word' && /^[\p{Lu}\p{Lt}]/u.test(token.value);
const isDigits = (token) => token.type === 'word' && /^\p{N}/u.test(token.value);
const isLower = (token) => token.type === 'word' && !isCapital(token) && !isDigits(token);
const isArticle = (token) => token.type === 'word' && ARTICLES.has(token.value.toLowerCase());
const isEnd = (token) => ['.', ',', 'blank', '}', 'end'].includes(token.type);

/** A token as named in a message. */
function shown(token) {
  if (token.type === 'text') return 'this text';
  if (token.type === 'end') return 'the end';
  if (token.type === 'blank') return 'this empty line';
  return `\`${token.value ?? token.type}\``;
}

/** What is wrong with a sign the language does not have. */
function strange(token) {
  if (/[“”«»‘’]/.test(token.value)) return `${shown(token)} is not a quote the language knows: write text between straight quotes, "like this"`;
  if (token.value === '-') return 'a hyphen cannot be used here: write the words of a name apart, as in `Desk Lamp`';
  return `${shown(token)} has no meaning in the language: it uses only words, numbers, quotes, periods, commas and braces`;
}

function createReader(source, errors) {
  const fail = (token, message) => errors.push({ line: token.line, column: token.column, message });
  const tokens = tokenize(source, fail);
  let at = 0;
  const peek = (ahead = 0) => tokens[Math.min(at + ahead, tokens.length - 1)];
  const next = () => tokens[at < tokens.length - 1 ? at++ : at];
  /** Leaves the sentence; caught by the group that is being read. */
  const stop = (token, message) => {
    throw { wrong: true, token, message: token.type === 'sign' ? strange(token) : message };
  };
  const slice = (from) => source.slice(from.start, tokens[at - 1].end);
  const spot = (token) => ({ line: token.line, column: token.column });

  /** A name. A whole number belongs to it only at the start of a sentence, before a verb or a brace (`Episode 2 is Off.`). */
  function readThing(first) {
    const words = [];
    const start = peek();
    while (isCapital(peek()) || (words.length && isDigits(peek()))) {
      if (peek().value.includes("'")) stop(peek(), `a name cannot have an apostrophe (${shown(peek())}): say \`Desk belongs to Toma\` rather than \`Toma's Desk\``);
      words.push(next().value);
    }
    while (words.length > 1 && ARTICLES.has(words[0].toLowerCase())) words.shift();
    if (words.length === 1 && ARTICLES.has(words[0].toLowerCase())) stop(start, `\`${words[0]}\` alone is not a name: a thing has to follow it, written with a capital letter`);
    if (first && words.length && peek().type === 'number' && /^\d+$/.test(peek().value) && (isLower(peek(1)) || peek(1).type === '{')) words.push(next().value);
    return words.join(' ');
  }

  /** Whether `when {` or `then {` comes here, after any empty lines. */
  function opensRule() {
    const ahead = beyond();
    if (peek(ahead).type !== 'word' || !['when', 'then'].includes(peek(ahead).value)) return false;
    let brace = ahead + 1;
    while (peek(brace).type === 'blank') brace++;
    return peek(brace).type === '{';
  }

  /** What is said of the subject, up to the comma or the end. */
  function readFact(subject, from) {
    const written = [];
    const start = peek();
    let compare;
    const comparator = () => {
      const pair = `${peek().value} ${peek(1).value}`;
      return isLower(peek()) && isLower(peek(1)) && COMPARATORS.includes(pair) ? pair : undefined;
    };
    const truth = () => ['true', 'false'].includes(peek().value) && peek().type === 'word' && isEnd(peek(1));
    while (isLower(peek()) && !opensRule() && !truth() && !(comparator() && peek(2).type === 'number')) written.push(next().value);
    if (['and', 'but', 'or'].includes(written[0])) stop(start, `leave out \`${written[0]}\`: the comma is enough, and the verb comes right after it`);
    const verb = readVerb(written);
    if (!verb.label) stop(peek(), `a verb is missing after \`${subject}\`: write one in lowercase, as in \`${subject} is Happy.\``);

    let object = null;
    if (isCapital(peek())) {
      let { line } = peek();
      object = readThing(false);
      // Rule 16: `Lights Out is a Beat of Tuck Him In.` Rule 19: `Desk Left is a Mark of the Desk.`
      const of = verb.id === 'is' && peek().type === 'word' && peek().value === 'of' ? OF[object.toLowerCase()] : null;
      if (of) {
        next();
        while (isLower(peek()) && isArticle(peek())) next();
        if (!isCapital(peek())) stop(peek(), of.missing);
        verb.label = of.label;
        ({ line } = peek());
        object = readThing(false);
      }
      // `Lamp is Lit` and, on the next line, `Wake when { … }`: the period was forgotten.
      const last = tokens[at - 1];
      if (last.line > line && opensRule()) stop(last, `is a period missing before ${shown(last)}? A name that comes right before \`when\` or \`then\` has to be on one line`);
    } else if (isDigits(peek())) stop(peek(), `${shown(peek())} cannot start a name: a thing starts with a capital letter`);

    // Rule 17: `Toma puts the Brush on the Desk.`
    let place = null;
    if (object && verb.id !== 'is' && isLower(peek()) && WHERE.includes(peek().value)) {
      let ahead = 1;
      while (isLower(peek(ahead)) && isArticle(peek(ahead))) ahead++;
      if (isCapital(peek(ahead))) {
        const prep = next().value;
        for (; ahead > 1; ahead--) next();
        place = { prep, where: readThing(false) };
      }
    }

    if ((compare = comparator())) {
      next();
      next();
      if (peek().type !== 'number') stop(peek(), `a number has to come after \`${compare}\``);
    }
    let value;
    let change;
    if (peek().type === 'number') {
      value = Number(next().value) || 0;
      if (isLower(peek()) && ['more', 'less'].includes(peek().value)) {
        if (compare) stop(peek(), `a sentence cannot both compare (\`${compare}\`) and change (\`${peek().value}\`) a number`);
        change = next().value;
      }
    } else if (peek().type === 'text') value = next().value;
    else if (truth()) value = next().value === 'true';

    const after = peek();
    // `Toma says "Come on." Lamp is Lit.`: the period inside the quotes ends the sentence too, as in print.
    const closed = typeof value === 'string' && /[.!?…]$/.test(value) && isCapital(after);
    if (!isEnd(after) && !closed && !opensRule()) {
      if (after.type === '{') stop(after, 'a brace comes only after the name of a layer, after `when` or after `then`; is a period missing before the name?');
      if (after.type === 'lost') throw { wrong: true, silent: true };
      if (isLower(after) && object) stop(after, `the sentence should have ended after \`${object}\`: put a period before the next sentence, or a comma before another verb`);
      stop(after, `the sentence should have ended before ${shown(after)}: is a period missing?`);
    }
    // Rule 13: `Off` is `not On`.
    const off = verb.label === 'is' && object?.toLowerCase() === 'off';
    return { kind: 'fact', subject, verb: verb.label, object: off ? 'On' : object, not: verb.not !== off, value, compare, change, ...place, ...spot(from), text: slice(from) };
  }

  /** { … }, already standing on the brace. */
  function readGroup(where) {
    const open = next();
    const list = readList(where);
    if (peek().type === '}') next();
    else fail(open, 'this brace is never closed: add a `}` at the end of the group');
    return list;
  }

  /** The next token that is not an empty line, without moving. */
  const beyond = () => {
    let ahead = 0;
    while (peek(ahead).type === 'blank') ahead++;
    return ahead;
  };

  /** From `when`, or from `then` for a rule that has no `when`. After its `when` a rule may end, as a sentence does. */
  function readRule(name, from) {
    const part = (word) => {
      at += beyond();
      if (peek().type !== '{') stop(peek(), `a group in braces has to come after \`${word}\`: \`${word} { … }\``);
      const open = peek();
      const wrong = errors.length;
      const list = readGroup(word);
      if (!list.length && errors.length === wrong) fail(open, `the \`${word}\` of \`${name}\` is empty: it needs at least one sentence`);
      return list;
    };
    const when = next().value === 'when' ? part('when') : null;
    if (!when) return { kind: 'rule', name, when: [], then: part('then'), ...spot(from), text: slice(from) };
    const comma = peek(beyond()).type === ',';
    const after = peek(beyond() + (comma ? 1 : 0));
    if (!comma && (['.', '}', 'end'].includes(after.type) || isCapital(after) || (isLower(after) && isArticle(after)))) return { kind: 'rule', name, when, then: [], ...spot(from), text: slice(from) };
    if (comma) at += beyond() + 1;
    at += beyond();
    if (!(peek().type === 'word' && peek().value === 'then')) stop(peek(), `the rule \`${name}\` has a \`when\` but no \`then { … }\` after it`);
    next();
    const then = part('then');
    return { kind: 'rule', name, when, then, ...spot(from), text: slice(from) };
  }

  /** One sentence (several facts when commas keep the subject), one rule or one layer. */
  function readStatement(where, list) {
    const from = peek();
    while (isLower(peek()) && isArticle(peek())) next();
    if (!isCapital(peek())) stop(peek(), `a sentence has to start with a thing, written with a capital letter (here it starts with ${shown(peek())})`);
    const name = readThing(true);
    const ahead = beyond();
    const sign = peek(ahead);
    if (sign.type === '{') {
      at += ahead;
      const statements = readGroup('layer');
      if (where === 'layer') return fail(from, `the layer \`${name}\` is inside another one: layers are piled, not nested`);
      if (where !== 'top') return fail(from, `a \`${where}\` holds only sentences, not the group \`${name}\``);
      return list.push({ kind: 'layer', name, statements, ...spot(from), text: slice(from) });
    }
    const addRule = () => {
      at += beyond();
      const rule = readRule(name, from);
      if (where !== 'top' && where !== 'layer') return fail(from, `a \`${where}\` holds only sentences, not the rule \`${name}\``);
      return list.push(rule);
    };
    if ((sign.type === 'word' && sign.value === 'when') || opensRule()) return addRule();
    if (isEnd(peek())) stop(from, `\`${name}\` alone says nothing: a verb has to follow, in lowercase`);
    if (!isLower(peek())) stop(peek(), `a verb, in lowercase, has to come between \`${name}\` and ${shown(peek())}`);
    list.push(readFact(name, from));
    while (peek().type === ',') {
      const comma = next();
      if (opensRule()) break;
      if (isCapital(peek())) stop(peek(), `after a comma comes another verb for \`${name}\`: to speak of another thing, end the sentence with a period`);
      if (peek().type === 'number') stop(comma, 'a comma cannot be inside a number: write 0.7, with a period');
      if (!isLower(peek())) stop(peek(), `after a comma comes another verb for \`${name}\``);
      list.push(readFact(name, peek()));
    }
    if (peek().type !== '.' && opensRule()) return addRule();
    if (peek().type === '.') next();
  }

  /** After a mistake: on to the end of the sentence, over any group that belongs to it. */
  function recover() {
    while (!['.', 'blank', '}', 'end'].includes(peek().type)) {
      if (next().type !== '{') continue;
      for (let depth = 1; depth && peek().type !== 'end'; ) {
        const { type } = next();
        depth += type === '{' ? 1 : type === '}' ? -1 : 0;
      }
      const ahead = peek(beyond());
      if (ahead.type !== ',' && ahead.value !== 'then') return;
      at += beyond();
    }
  }

  function readList(where) {
    const list = [];
    for (;;) {
      const { type } = peek();
      if (type === 'end' || (type === '}' && where !== 'top')) return list;
      if (type === '.' || type === 'blank' || type === 'lost') {
        next();
      } else if (type === '}') {
        fail(next(), 'this `}` closes nothing: there is no `{` before it');
      } else {
        try {
          readStatement(where, list);
        } catch (err) {
          if (!err.wrong) throw err;
          if (!err.silent && err.token.type !== 'lost') fail(err.token, err.message);
          recover();
        }
      }
    }
  }

  return { readList, readThing, peek, next };
}

/** Text → { statements, errors: [{ line, column, message }] }. Never throws; what could be read is given beside the errors. */
export function parse(text) {
  const errors = [];
  const statements = createReader(String(text ?? ''), errors).readList('top');
  errors.sort((a, b) => a.line - b.line || a.column - b.column);
  return { statements, errors };
}

/** The name when the text is a thing alone (`the Desk Lamp`), else null. */
export function parseThing(text) {
  const errors = [];
  const { readThing, peek, next } = createReader(String(text ?? ''), errors);
  const skip = (test) => {
    while (test(peek())) next();
  };
  skip((token) => token.type === 'blank' || (isLower(token) && isArticle(token)));
  let name;
  try {
    name = readThing(false);
  } catch {
    return null;
  }
  if (name && peek().type === 'number' && /^\d+$/.test(peek().value)) name += ` ${next().value}`;
  skip((token) => token.type === 'blank' || token.type === '.');
  return name && !errors.length && peek().type === 'end' ? name : null;
}

// ─── Statements → text ────────────────────────────────────────────────────────────────────────────

/** A number written out, without exponent. */
function digits(number) {
  const written = String(number || 0);
  const [, sign, whole, part = '', power] = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(written) ?? [];
  if (power === undefined) return written;
  const all = whole + part;
  const point = whole.length + Number(power);
  if (point <= 0) return `${sign}0.${'0'.repeat(-point)}${all}`;
  return sign + all.padEnd(point, '0');
}

function quoted(text) {
  const quote = text.includes('"') ? "'" : '"';
  const safe = text.replace(/\\(?=["'\\]|$)/g, '\\\\');
  if (quote === '"') return `"${safe}"`;
  return `'${safe.replace(/'/g, (sign, i) => (LETTER.test(safe[i - 1] ?? '') && LETTER.test(safe[i + 1] ?? '') ? sign : "\\'"))}'`;
}

/** One fact as one line, with its period. */
export function sentence({ subject, verb, object, prep, where, not, value, compare, change }) {
  if (not && object && verbId(verb) === 'is' && thingId(object) === 'on') return sentence({ subject, verb, object: 'Off', value, compare, change });
  const words = [subject, not ? denied(verb) : verb];
  if (object) words.push(object);
  if (where) words.push(prep, where);
  if (compare) words.push(compare);
  if (typeof value === 'string') words.push(quoted(value));
  else if (typeof value === 'number') words.push(digits(value));
  else if (value !== undefined) words.push(String(value));
  if (change) words.push(change);
  return `${words.join(' ')}.`;
}

/** Statements → canonical text: one sentence a line, rules and layers as indented groups. */
export function serialize(statements, indent = '') {
  const inner = `${indent}    `;
  const group = (list, pad) => (list.length ? `{\n${serialize(list, `${pad}    `)}${pad}}` : '{ }');
  let text = '';
  let last;
  for (const statement of statements) {
    // An empty line sets each rule and each layer apart.
    if (last && (last !== 'fact' || statement.kind !== 'fact')) text += '\n';
    last = statement.kind;
    if (statement.kind === 'fact') text += `${indent}${sentence(statement)}\n`;
    else if (statement.kind === 'layer') text += `${indent}${statement.name} ${group(statement.statements, indent)}\n`;
    else {
      text += `${indent}${statement.name}\n`;
      if (statement.when.length) text += `${inner}when ${group(statement.when, inner)}\n`;
      if (statement.then.length || !statement.when.length) text += `${inner}then ${group(statement.then, inner)}\n`;
    }
  }
  return text;
}
