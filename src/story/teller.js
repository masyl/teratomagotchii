/**
 * The game told, a line typed and a few lines answered (docs/TOLD.md part 9), in the manner of the old text adventures: what a prompt in a
 * terminal shows, and what the checks play. No page, no terminal: text in, lines of text out, and nothing depends on when.
 *
 * What the commands do to things is not known here. An Action of the world is found by its name (`Text`), by its `Words`, by the verb of its
 * sentence, or by `use`: so an Action that a story adds can be typed at once.
 */
import { parse, remember, sentence, thingId, verbBase } from './lang.js';
import { STRINGS } from '../i18n/strings.js';
import { turnTo } from '../core/month.js';
import { dayIn, monthIn } from './today.js';

/** What the teller itself says. The same keys in both languages. */
export const TOLD = {
  en: {
    hint: 'Type what you want to do, or `do` for a list. `help` says more.',
    list: 'What you can do:',
    lines: 'What Toma can say:',
    noLines: 'Toma has nothing to say just now.',
    here: 'On {place}: {things}.',
    nothing: 'nothing',
    holds: 'You hold {things}.',
    free: 'Your hand is free.',
    bothFree: 'Your hands are free.',
    asked: 'The story asks you to come here: {text}. You can go, or stay.',
    says: '{who}: “{text}”',
    quote: 'Say: “{text}”',
    story: 'Story: {text}.',
    beat: 'To do: {text}.',
    done: 'Done: {text}.',
    count: 'Done: {text}. {done} of {of}.',
    canEnd: 'The act can end when you want: `end`.',
    noStory: 'No story is under way.',
    notOver: 'The story is not over yet. `beats` says what is left, `give up` leaves it.',
    isOver: 'The story is over already. `end` ends the act.',
    ended: 'The act is over. Time moves on: {period}.',
    trouble: '(The story asked for something that cannot be here: {text}.)',
    unknown: 'I do not know how to “{text}”.',
    noThing: 'There is no “{text}” here.',
    which: 'Which one?',
    what: 'What? You can:',
    useless: 'That would do nothing.',
    cannot: 'You cannot do that now.',
    noNumber: 'There is no number {number} in the last list.',
    menuBeats: 'Hear where the story is',
    menuHelp: 'Help',
    menuQuit: 'Stop playing',
    bye: 'Goodbye.',
    page: '{title}. Today is {today}.',
    circled: 'Circled: {days}.',
    days: 'Type a day of this month, 1 to {last}, or another date. `next month` ({after}) and `last month` ({before}) turn the page.',
    noDay: 'There is no “{text}” on the calendar.',
    nextMonth: 'next month, next page, month after',
    lastMonth: 'last month, previous month, month before, previous page',
    help: [
      'Type a command, or the number of something in the last list. Nothing is in a hurry.',
      'do: the list of all that can be done now. 0 does the same.',
      'look: what is around you. look at the brush: one thing.',
      'take the brush, put the brush, use the brush on Gotchii, or just: brush Gotchii.',
      'say: what Toma can say. Give its number, or the first words of it.',
      'beats: where the story is. end: end the act. give up: leave the story. wait: the clock goes on a few hours, and nothing else does.',
      'calendar: the page of the month. turn the calendar to 30, or to December 30: that day.',
      'help: this. quit: stop.',
    ],
    commands: { do: 'do, actions, menu', say: 'say, talk', beats: 'beats, story', end: 'end, end the act', giveUp: 'give up', help: 'help', quit: 'quit, exit, bye' },
    use: 'use',
    between: 'in, into, on, onto, at, to, with, over, beside, against, near, off, from',
    him: 'him, he',
    it: 'it',
  },
  fr: {
    hint: 'Écris ce que tu veux faire, ou `faire` pour avoir une liste. `aide` en dit plus.',
    list: 'Ce que tu peux faire :',
    lines: 'Ce que Toma peut dire :',
    noLines: 'Toma n’a rien à dire pour le moment.',
    here: 'Sur {place} : {things}.',
    nothing: 'rien',
    holds: 'Tu tiens {things}.',
    free: 'Ta main est libre.',
    bothFree: 'Tes mains sont libres.',
    asked: 'L’histoire te demande de venir ici : {text}. Tu peux y aller, ou rester.',
    says: '{who} : « {text} »',
    quote: 'Dire : « {text} »',
    story: 'Histoire : {text}.',
    beat: 'À faire : {text}.',
    done: 'Fait : {text}.',
    count: 'Fait : {text}. {done} sur {of}.',
    canEnd: 'L’acte peut finir quand tu veux : `finir`.',
    noStory: 'Aucune histoire n’est en cours.',
    notOver: 'L’histoire n’est pas finie. `étapes` dit ce qui reste, `abandonner` la quitte.',
    isOver: 'L’histoire est déjà finie. `finir` termine l’acte.',
    ended: 'L’acte est fini. Le temps passe : {period}.',
    trouble: '(L’histoire a demandé quelque chose qui ne peut pas être ici : {text}.)',
    unknown: 'Je ne sais pas « {text} ».',
    noThing: 'Il n’y a pas de « {text} » ici.',
    which: 'Lequel ?',
    what: 'Quoi ? Tu peux :',
    useless: 'Ça ne ferait rien.',
    cannot: 'Tu ne peux pas faire ça maintenant.',
    noNumber: 'Il n’y a pas de numéro {number} dans la dernière liste.',
    menuBeats: 'Entendre où en est l’histoire',
    menuHelp: 'Aide',
    menuQuit: 'Arrêter de jouer',
    bye: 'Au revoir.',
    page: '{title}. Aujourd’hui, c’est le {today}.',
    circled: 'Encerclés : {days}.',
    days: 'Écris un jour de ce mois, de 1 à {last}, ou une autre date. `mois suivant` ({after}) et `mois précédent` ({before}) tournent la page.',
    noDay: 'Il n’y a pas de « {text} » au calendrier.',
    nextMonth: 'mois suivant, prochain mois, mois prochain, page suivante',
    lastMonth: 'mois précédent, mois dernier, mois passé, page précédente',
    help: [
      'Écris une commande, ou le numéro de quelque chose dans la dernière liste. Rien ne presse.',
      'faire : la liste de tout ce qui peut être fait maintenant. 0 fait de même.',
      'regarder : ce qui t’entoure. regarder la brosse : une seule chose.',
      'prendre la brosse, poser la brosse, utiliser la brosse sur Gotchii, ou simplement : brosser Gotchii.',
      'dire : ce que Toma peut dire. Donne son numéro, ou ses premiers mots.',
      'étapes : où en est l’histoire. finir : finir l’acte. abandonner : quitter l’histoire. attendre : l’horloge avance de quelques heures, et rien d’autre.',
      'calendrier : la page du mois. mettre le calendrier au 30, ou au 30 décembre : ce jour-là.',
      'aide : ceci. quitter : arrêter.',
    ],
    commands: { do: 'faire, fais, actions, menu', say: 'dire, dis, parler', beats: 'étapes, histoire', end: 'finir, fin, finir l’acte', giveUp: 'abandonner', help: 'aide', quit: 'quitter, arrêter' },
    use: 'utiliser, utilise',
    between: 'dans, sur, à, au, avec, contre, côté, près, de',
    him: 'lui, il',
    it: 'ça',
  },
};

/** The Actions of the code that are commands of their own here. */
const BELOW = new Set(['Ending The Act', 'Giving Up']);
/** The Action that is there for every day: it opens the page of the month. */
const TURNING = 'Turning The Calendar';
const ARTICLES = new Set(['the', 'a', 'an', 'le', 'la', 'les', 'l', 'un', 'une', 'du', 'de', 'des', 'd']);
/** The words of what was typed, however it was written: no capitals, accents, articles nor punctuation. */
const wordsOf = remember((text) =>
  (String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('œ', 'oe').match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => !ARTICLES.has(word)),
);
const listOf = (text) => text.split(',').map((one) => one.trim()).filter(Boolean);
const startsWith = (words, start) => start.every((word, i) => words[i] === word);
const same = (a, b) => a.length === b.length && startsWith(a, b);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** What the teller says in a language: say(key, values), and tell, for a text that may end with its own point and does not get a second one. */
function speaker(lang) {
  const say = (key, values = {}) => TOLD[lang][key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
  return { say, tell: (key, values) => say(key, values).replace(/([.!?…])\./g, '$1') };
}

/** What came of something, in lines: `telling` as play.js gives it. nameOf: the name of whoever speaks. */
export function tellLines(telling, { lang = 'en', nameOf = (name) => name } = {}) {
  const words = TOLD[lang];
  const { say, tell } = speaker(lang);
  return telling.flatMap((entry) => {
    const { kind, text } = entry;
    if (kind === 'told') return [text];
    if (kind === 'said') return [say('says', { who: nameOf(entry.who), text })];
    if (kind === 'story') return [tell('story', { text }), ...entry.beats.map((beat) => tell(beat.done ? 'done' : 'beat', beat))];
    if (kind === 'beat') return [tell('count', entry)];
    if (kind === 'resolved') return [text];
    if (kind === 'ended') return [say('ended', { period: STRINGS[lang][`time.${entry.period}`].toLowerCase() })];
    if (kind === 'asked') return [say('asked', { text })];
    if (kind === 'trouble') return [say('trouble', { text })];
    return [text, say('here', { place: entry.name, things: entry.things.join(', ') || words.nothing }), entry.holds.length ? say('holds', { things: entry.holds.join(', ') }) : entry.hands > 1 ? words.bothFree : words.free];
  });
}

/** play: what createPlay gives, its story laid over it already. → { start(), enter(text), isOver }; both give lines of text. */
export function createTeller(play, { lang = 'en' } = {}) {
  const words = TOLD[lang];
  const { say } = speaker(lang);
  /** The English commands work in every language. */
  const commands = Object.fromEntries(Object.keys(words.commands).map((id) => [id, [...listOf(words.commands[id]), ...listOf(TOLD.en.commands[id])].map(wordsOf)]));
  const uses = [...listOf(words.use), ...listOf(TOLD.en.use)].map(wordsOf);
  const between = new Set([...listOf(words.between), ...listOf(TOLD.en.between)].flatMap(wordsOf));
  const him = new Set([...listOf(words.him), ...listOf(TOLD.en.him)].flatMap(wordsOf));
  const it = new Set([...listOf(words.it), ...listOf(TOLD.en.it)].flatMap(wordsOf));

  /** What the numbers stand for: [{ label, run }]. */
  let last = [];
  /** The lines that were on offer when last told. */
  let offered = '';
  /** The thing last named, which `it` stands for. */
  let lastThing = null;
  let isOver = false;
  /** The page of the calendar that was told last, by a day of its month, until something else is typed; and while that is being answered. */
  let page = null;
  let turned = null;

  function list(title, items) {
    last = items;
    return [title, ...items.map(({ label }, i) => `${i + 1}. ${label}`)];
  }

  // ─── What came of it, in lines ───

  const told = (telling) => tellLines(telling, { lang, nameOf: play.nameOf });

  /** The lines that Toma can say, when they are others than those last told. */
  function newLines() {
    const now = JSON.stringify(play.lines());
    if (now === offered) return [];
    offered = now;
    return play.lines().length ? lines() : [];
  }
  function lines() {
    offered = JSON.stringify(play.lines());
    const items = play.lines().map(({ name, text }) => ({ label: text || name, run: () => answer(play.say(name)) }));
    return items.length ? list(words.lines, items) : [words.noLines];
  }
  const answer = ({ ok, refusal, telling }) => (ok ? [...told(telling), ...(telling.some(({ kind }) => kind === 'resolved') ? [words.canEnd] : []), ...newLines()] : [refusal || words.cannot]);

  // ─── The commands that are not about things ───

  function beats() {
    const { phase, text, story, ending, beats: all } = play.act();
    if (phase === 'open') return [words.noStory];
    return [...told([{ kind: 'story', text: text || story, beats: all.map((beat) => ({ ...beat, text: beat.text || beat.name })) }]), ...(phase === 'epilogue' ? [ending || text || story, words.canEnd] : [])];
  }
  function end() {
    const { phase } = play.act();
    return phase === 'epilogue' ? answer(play.endAct()) : [phase === 'open' ? words.noStory : words.notOver];
  }
  function giveUp() {
    const { phase } = play.act();
    return phase === 'stage' ? answer(play.giveUp()) : [phase === 'open' ? words.noStory : words.isOver];
  }
  function quit() {
    isOver = true;
    return [words.bye];
  }

  /** Everything that can be done now. An Action that can be done to several things is one entry, which opens a list of its own. */
  function menu(title = words.list) {
    const items = [];
    const open = new Map();
    const names = new Map(play.deeds().map(({ name, text }) => [name, text]));
    // The end of the act and giving up have their place below.
    for (const each of play.actions().filter(({ name }) => !BELOW.has(name))) {
      const item = each.day ? { label: each.day, run: () => month() } : { label: each.text, run: () => answer(play.do(each.sentence, { by: each.name })) };
      if (!each.object) items.push(item);
      else if (open.has(each.name)) open.get(each.name).push(item);
      else {
        const group = [item];
        open.set(each.name, group);
        const label = names.get(each.name) || each.name;
        items.push({ label, group, run: () => list(words.what, group) });
      }
    }
    const { phase } = play.act();
    const own = [
      ...play.lines().map(({ name, text }) => ({ label: say('quote', { text: text || name }), run: () => answer(play.say(name)) })),
      ...(phase === 'open' ? [] : [{ label: words.menuBeats, run: beats }]),
      ...(phase === 'epilogue' ? [{ label: STRINGS[lang]['story.endAct'], run: end }] : []),
      ...(phase === 'stage' ? [{ label: STRINGS[lang]['story.giveUp'], run: giveUp }] : []),
      { label: words.menuHelp, run: () => words.help },
      { label: words.menuQuit, run: quit },
    ];
    return list(title, [...own.slice(0, play.lines().length), ...items.map((item) => (item.group?.length === 1 ? item.group[0] : item)), ...own.slice(play.lines().length)]);
  }

  // ─── The calendar ───

  const canTurn = () => play.actions().some(({ name }) => name === TURNING);
  /** The days of a month, so that a number that is typed next is one of them. */
  const offer = (days) => (last = days.map(({ id, text }) => ({ label: text, run: () => turn(id) })));
  const daysOf = (id) => monthIn(lang, play.time().date, id).cells.filter(({ own }) => own);
  function turn(id) {
    const done = play.do(turnTo(id));
    if (done.ok) offer(daysOf(id));
    return answer(done);
  }
  /** The page of a month in words: what day it is, what is circled; then a number that is typed is a day of it. id: any day of it. */
  function month(id = turned ?? play.time().date) {
    const { date } = play.time();
    // Not from here, or not now: the game says why.
    if (!canTurn()) return turn(date);
    const { title, before, after } = monthIn(lang, date, id);
    const days = daysOf(id);
    page = id;
    offer(days);
    return [
      say('page', { title: capital(title), today: dayIn(lang, date) }),
      say('circled', { days: days.filter(({ word }) => word).map(({ day, word }) => `${day} ${word}`).join(', ') }),
      say('days', { last: days.length, before: before.title, after: after.title }),
    ];
  }
  /** The names of the months, in the game's language and in English. */
  const months = [lang, 'en'].map((one) => Array.from({ length: 12 }, (_, i) => wordsOf(new Date(2026, i, 1, 12).toLocaleDateString(one, { month: 'long' }))[0]));
  const isAsked = (key, typed) => [...listOf(words[key]), ...listOf(TOLD.en[key])].some((one) => same(wordsOf(one), typed));
  /** `30`, `December 30`, `30 décembre 2027`, a month alone, or nothing: the page as it is. A month without its year is the nearest one of that name. */
  function toDay(typed) {
    if (!typed.length) return month();
    const from = turned ?? play.time().date;
    const beside = monthIn(lang, from);
    if (isAsked('nextMonth', typed)) return month(beside.after.id);
    if (isAsked('lastMonth', typed)) return month(beside.before.id);
    if (!canTurn()) return turn(from);
    const found = { month: [], day: [], year: [], other: [] };
    for (const word of typed) {
      const at = months.map((all) => all.indexOf(word)).find((i) => i >= 0);
      const number = Number(/^(\d+)(?:st|nd|rd|th|er)?$/.exec(word)?.[1]);
      if (at !== undefined) found.month.push(at);
      else found[number >= 1 && number <= 31 ? 'day' : number >= 1000 && number <= 9999 ? 'year' : 'other'].push(number);
    }
    const [y, m] = from.split('-').map(Number);
    const [at = m - 1] = found.month;
    const [year = y + Math.round((m - 1 - at) / 12)] = found.year;
    const isDate = !found.other.length && [found.month, found.day, found.year].every(({ length }) => length < 2) && (found.month.length || !found.year.length);
    const days = isDate ? daysOf(`${year}-${String(at + 1).padStart(2, '0')}-01`) : [];
    if (isDate && !found.day.length) return month(days[0].id);
    const there = days.find(({ day }) => day === found.day[0]);
    return there ? turn(there.id) : [say('noDay', { text: typed.join(' ') })];
  }

  // ─── What is done to things ───

  /** What can be named here, with the words for each. */
  const callable = () => play.things().map(({ name, text, words: others }) => ({ name, calls: [name, text, ...listOf(others)].map(wordsOf) }));
  /** The things that these words may mean: one, several, or none. all: those of `callable`. */
  function named(typed, all) {
    if (!typed.length) return [];
    if (typed.length === 1 && it.has(typed[0]) && lastThing) return [lastThing];
    if (typed.length === 1 && him.has(typed[0])) return ['Gotchii'];
    const exact = all.filter(({ calls }) => calls.some((call) => same(call, typed)));
    return (exact.length ? exact : all.filter(({ calls }) => calls.some((call) => typed.every((word) => call.includes(word))))).map(({ name }) => name);
  }

  /** The ways to type an Action: { before, after }, the words around its blank. */
  function phrases({ text, words: others, verb }) {
    return [text, ...listOf(others), ...(verb ? [verb] : [])].filter(Boolean).map((phrase) => {
      const [before, after = ''] = phrase.split('…');
      return { before: wordsOf(before), after: wordsOf(after) };
    });
  }

  /** What was taken apart once, by its sentences. */
  const apart = new Map();
  /** Every Action, taken apart: { name, verb, object (null when none), open (for any thing), where, prep, tools: [names that have to be held] }. */
  const deeds = () =>
    play.deeds().map((each) => {
      const id = [each.deed, ...each.needs].join(' ');
      if (!apart.has(id)) apart.set(id, takeApart(each));
      return { ...each, ...apart.get(id) };
    });
  function takeApart(each) {
    const [deed] = parse(each.deed).statements;
    const needs = each.needs.flatMap((need) => parse(need).statements);
    const tools = needs.filter((need) => !need.not && need.verb === 'holds' && need.object !== 'Nothing').map(({ object }) => object);
    return { verb: each.name === TURNING ? null : verbBase(deed.verb), object: deed.object, open: thingId(deed.object ?? '') === 'something', where: deed.where, tools, fact: deed };
  }

  /** What was typed after the verb → { things: the two names, wrong: what is no thing here, unclear: [names] }. */
  function readThings(typed, all = callable()) {
    const parts = [[]];
    // `the lamp on the nightstand` is one thing: the longest name that has such a word in it and stands here is taken whole.
    const linked = all.flatMap(({ calls }) => calls.filter((call) => call.some((word) => between.has(word)))).sort((a, b) => b.length - a.length);
    for (let i = 0; i < typed.length; ) {
      const whole = linked.find((call) => startsWith(typed.slice(i), call));
      if (whole) parts.at(-1).push(...whole);
      else if (between.has(typed[i])) parts.push([]);
      else parts.at(-1).push(typed[i]);
      i += whole?.length ?? 1;
    }
    const found = parts.filter((part) => part.length).map((part) => ({ part, names: named(part, all) }));
    if (found[0]?.names.length === 1) [lastThing] = found[0].names;
    return { things: found.map(({ names }) => names[0]), wrong: found.find(({ names }) => !names.length)?.part, unclear: found.find(({ names }) => names.length > 1)?.names, startsBetween: parts.length > 1 && !parts[0].length };
  }

  const isThing = (a, b) => Boolean(a && b) && thingId(a) === thingId(b);
  /** Whether an Action is what was asked, with these one or two things. */
  function fits(each, [first, second], startsBetween) {
    if (first && !each.object) return false;
    // `wash with the sponge`, `put in the basin`: only the second one is named.
    if (startsBetween && !second && !each.open && !isThing(first, each.object)) return isThing(first, each.where) || each.tools.some((tool) => isThing(tool, first));
    if (first && !each.open && !isThing(first, each.object)) return false;
    return !second || isThing(second, each.where) || each.tools.some((tool) => isThing(tool, second));
  }

  /** Does the first of these Actions that can be done now, or says why the first cannot. listed(): all that can be done, when the caller has asked for it already. */
  function perform(asked, thing, listed = play.actions) {
    const sentences = asked.map((each) => ({ each, text: sentence(each.open ? { ...each.fact, object: thing } : each.fact) }));
    const able = sentences.length > 1 ? listed() : [];
    if (sentences[0].each.name === TURNING) return month();
    const { each, text } = sentences.find((one) => able.some(({ name, sentence: now }) => name === one.each.name && now === one.text)) ?? sentences.find((one) => play.reaches(one.text)) ?? sentences[0];
    return answer(play.do(text, { by: each.name }));
  }

  /** `use the brush on Gotchii`, `use the lamp`. */
  function use(typed) {
    const { things: [first, second], wrong, unclear } = readThings(typed);
    if (wrong) return [say('noThing', { text: wrong.join(' ') })];
    if (unclear) return choose(unclear, (name) => use([...wordsOf(name)]));
    const own = deeds().filter(({ open }) => !open);
    if (!first) return menu();
    const isTool = ({ tools, object }) => tools.some((tool) => isThing(tool, first)) || isThing(object, first);
    const asked = own.filter((each) => (second ? isTool(each) && (isThing(each.object, second) || isThing(each.where, second)) : isTool(each)));
    return asked.length ? perform(asked) : [words.useless];
  }
  const choose = (names, run) => list(words.which, names.map((name) => ({ label: capital(play.nameOf(name)), run: () => run(name) })));

  /** A verb and its things → lines, or null when the verb is nobody's. */
  function command(typed) {
    const all = deeds();
    const found = [];
    for (const each of all) {
      for (const { before, after } of phrases(each)) {
        const least = before.length + after.length;
        if (!least || typed.length < least || !startsWith(typed, before) || !same(typed.slice(typed.length - after.length), after)) continue;
        found.push({ each, least, rest: typed.slice(before.length, typed.length - after.length) });
      }
    }
    found.sort((a, b) => b.least - a.least);
    if (found[0]?.each.name === TURNING) return toDay(found[0].rest.filter((word) => !between.has(word)));
    let refused = null;
    const near = found.length ? callable() : [];
    // All that can be done, asked for once: nothing happens until the end of this.
    let able = null;
    const listed = () => (able ??= play.actions());
    for (const { least } of found) {
      const level = found.filter((one) => one.least === least).map((one) => ({ ...one, ...readThings(one.rest, near) }));
      const right = level.filter(({ each, things, wrong, unclear, startsBetween }) => !wrong && !unclear && fits(each, things, startsBetween));
      // `put` alone asks what, rather than dip the sponge; `look` alone is whole.
      const asks = right.filter(({ each, things }) => each.open && !things.length);
      if (asks.length && !right.some(({ each }) => !each.object)) return ask(asks.map(({ each }) => each));
      const whole = right.filter(({ each, things }) => !each.open || things.length);
      // `go` alone asks where.
      const several = whole.filter(({ each, things }) => each.object && !things.length && listed().some(({ name }) => name === each.name));
      if (new Set(several.map(({ each }) => each.object)).size > 1) return ask(several.map(({ each }) => each));
      if (whole.length) return perform([...new Set(whole.map(({ each }) => each))], whole[0].things[0], listed);
      const { wrong, unclear, each } = level[0];
      if (unclear) refused ??= choose(unclear, (name) => perform([each], name));
      else refused ??= [wrong ? say('noThing', { text: wrong.join(' ') }) : words.useless];
    }
    return refused;
  }
  /** `take`, and nothing after it: what these Actions can be done to. */
  function ask(all) {
    const [{ name }] = all;
    const items = play.actions().filter((each) => all.some((one) => one.name === each.name)).map((each) => ({ label: each.text, run: () => answer(play.do(each.sentence, { by: each.name })) }));
    if (items.length === 1) return items[0].run();
    if (items.length) return list(words.what, items);
    const refusal = String(play.engine.value(name, 'Refusal') ?? '…');
    return [refusal.includes('…') ? words.cannot : refusal];
  }

  /** `say hold still`: the line that begins so, or has these words. */
  function speak(typed) {
    const all = play.lines().map(({ name, text }) => ({ name, calls: [wordsOf(text), wordsOf(name)] }));
    const found = all.filter(({ calls }) => calls.some((call) => startsWith(call, typed)));
    return found.length === 1 ? answer(play.say(found[0].name)) : lines();
  }

  /** One line typed → the lines that answer it. */
  function enter(text) {
    if (isOver) return [];
    const typed = wordsOf(text);
    [turned, page] = [page, null];
    if (!typed.length || same(typed, ['0'])) return menu();
    if (typed.length === 1 && /^\d+$/.test(typed[0])) {
      const item = last[Number(typed[0]) - 1];
      if (item) return item.run();
      return last.length ? [say('noNumber', { number: typed[0] })] : menu();
    }
    const is = (id) => commands[id].some((one) => same(one, typed));
    if (is('do')) return menu();
    if (is('beats')) return beats();
    if (is('end')) return end();
    if (is('giveUp')) return giveUp();
    if (is('help')) return words.help;
    if (is('quit')) return quit();
    const start = (starts) => starts.find((one) => startsWith(typed, one));
    const using = start(uses);
    if (using) return use(typed.slice(using.length));
    const done = command(typed);
    if (done) return done;
    // With the page open, a date alone is enough.
    if (isAsked('nextMonth', typed) || isAsked('lastMonth', typed) || (turned && typed.some((word) => months.flat().includes(word)))) return toDay(typed);
    const saying = start(commands.say);
    if (saying) return typed.length > saying.length ? speak(typed.slice(saying.length)) : lines();
    return [say('unknown', { text: String(text).trim() }), ...menu()];
  }

  return {
    /** What is told before anything is typed: what he sees, what the story told as it was opened (`telling`), what he can say. */
    start(telling = []) {
      const { telling: seen } = play.do('Toma looks around.');
      return told([...seen, ...telling]).concat(words.hint, newLines());
    },
    enter,
    get isOver() {
      return isOver;
    },
  };
}
