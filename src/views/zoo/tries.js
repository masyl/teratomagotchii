/**
 * What can be tried in the zoo, a row each: the interactions of docs/SCENES.md parts 5.1 and 5.2 and the first care objects. No imports, so scripts read it too.
 *
 *   of     the row of SCENES.md it is of, word for word as in its first column; none: of the care objects, which came before that list
 *   uses   the things (or tools, or the place of a stage, or `sun` for one with an hour) it takes: it is on every stage that has them all
 *   on     [event of `game.events`, (what it says, game) → whether that is it]: it has happened
 *   is     (game) → whether it is so now, asked in every step
 */
const slot = (game, id) => game.objects.get(id)?.slot ?? '';
const has = (game, fact) => game.link.state.facts.some((line) => line.startsWith(fact));
const act = (id, ...whats) => ['act', (e) => e.id === id && whats.includes(e.what)];
const felt = (...hows) => ['felt', ({ how }) => hows.includes(how)];
const care = (kind, more = () => true) => ['care', (e, game) => e.kind === kind && more(e, game)];
const runs = (game) => Boolean(game.objects.get('handfan')?.setting?.());

export const TRIES = [
  // ─── The first care objects ───
  { id: 'soak', uses: ['sponge', 'basin'], en: 'Dip the sponge in the basin', fr: 'Trempe l’éponge dans la bassine', on: ['dip', (e) => e.id === 'sponge' && e.dipped] },
  { id: 'wash', uses: ['sponge', 'basin'], en: 'Wash him with the wet sponge', fr: 'Lave-le avec l’éponge mouillée', on: care('wash') },
  { id: 'dry', uses: ['towel'], en: 'Dry him with the towel', fr: 'Sèche-le avec la serviette', on: care('dry') },
  { id: 'float', uses: ['ball', 'basin'], en: 'Put the ball in the water: it floats', fr: 'Mets la balle dans l’eau : elle flotte', is: (game) => slot(game, 'ball') === 'basin.water' },
  { id: 'scoop', uses: ['spoon', 'bowl'], en: 'Fill the spoon in the bowl', fr: 'Remplis la cuillère dans le bol', on: ['dip', (e) => e.id === 'spoon' && e.dipped] },
  { id: 'feed', uses: ['spoon', 'bowl'], en: 'Feed him with the full spoon', fr: 'Fais-le manger avec la cuillère pleine', on: care('feed', (e) => e.tool === 'spoon') },
  { id: 'treat', uses: ['jar'], en: 'Give him a candy from the jar', fr: 'Donne-lui un bonbon du pot', on: care('feed', (e) => e.tool === 'candy') },
  { id: 'spill', uses: ['jar'], en: 'Tip the jar: candies roll out', fr: 'Penche le pot : des bonbons roulent dehors', on: ['spill', () => true] },
  { id: 'brush', uses: ['brush'], en: 'Brush his hair', fr: 'Brosse ses poils', on: care('brush') },
  { id: 'shave', uses: ['razor'], en: 'Shave him (menu “Hair and tattoos”)', fr: 'Rase-le (menu « Cheveux et tatouages »)', is: (game) => has(game, 'Gotchii is Shaved') },
  { id: 'cream', uses: ['cream'], en: 'Rub in the hair cream: hair comes up', fr: 'Fais pénétrer la crème à poils : il en pousse', on: felt('sprout') },
  { id: 'remover', uses: ['remover'], en: 'Rub in the removal cream: hair falls off', fr: 'Fais pénétrer la crème dépilatoire : les poils tombent', on: felt('shed') },
  { id: 'tattoo', uses: ['tattoo'], en: 'Lay a tattoo on him, wet it, peel the paper off', fr: 'Pose un tatouage sur lui, mouille-le, décolle le papier', is: (game) => game.link.state.tattoos.on.length > 0 },

  // ─── SCENES.md 5.1: on him ───
  { id: 'cape', of: 'Blanket', uses: ['blanket'], en: 'Drape the blanket around him', fr: 'Mets la doudou autour de lui', is: (game) => slot(game, 'blanket') === 'gotchii.top' },
  { id: 'tuck', of: 'Blanket', uses: ['blanket'], en: 'Tuck both ends in under his chin', fr: 'Rentre les deux bouts sous son menton', is: (game) => game.gotchii.tucked },
  { id: 'cover', of: 'Blanket', uses: ['blanket'], en: 'Cover all of him (two hands, or inside out)', fr: 'Couvre-le au complet (à deux mains, ou à l’envers)', is: (game) => slot(game, 'blanket') === 'gotchii.cover' },
  { id: 'whisk', of: 'Blanket', uses: ['blanket'], en: 'Pull it off suddenly: he squeaks', fr: 'Arrache-la d’un coup : il couine', on: felt('startle') },
  { id: 'sit', of: 'Pillow', uses: ['pillow'], en: 'Sit him on the pillow', fr: 'Assois-le sur l’oreiller', is: (game) => game.interactables.get('gotchii')?.slot === 'pillow.seat' },
  { id: 'squash', of: 'Pillow', uses: ['pillow'], en: 'Press the pillow on him: he springs back', fr: 'Presse l’oreiller sur lui : il rebondit', on: felt('spring') },
  { id: 'wall', of: 'Pillow', uses: ['pillow'], en: 'Stand it on its edge beside him: he leans on it', fr: 'Mets-le debout à côté de lui : il s’y appuie', is: (game) => Boolean(game.gotchii.wall) },
  { id: 'warm', of: 'Hot-water bottle', uses: ['bottle'], en: 'Hold the hot-water bottle against him', fr: 'Tiens la bouillotte contre lui', on: felt('warm') },
  { id: 'sweat', of: 'Hot-water bottle', uses: ['bottle'], en: 'Much too long: he sweats', fr: 'Bien trop longtemps : il transpire', is: (game) => game.gotchii.sweat > 0.3 },
  { id: 'company', of: 'Plush rabbit', uses: ['rabbit'], en: 'Set the rabbit beside him: he leans on it', fr: 'Assois le lapin à côté de lui : il s’y appuie', is: (game) => game.gotchii.company },
  { id: 'wiggle', of: 'Plush rabbit', uses: ['rabbit'], en: 'Wiggle the rabbit at him: he plays', fr: 'Agite le lapin devant lui : il joue', on: care('play', (e) => e.tool === 'rabbit') },
  { id: 'sulk', of: 'Plush rabbit', uses: ['rabbit'], en: 'Leave it on his head: he sulks', fr: 'Laisse-le sur sa tête : il boude', on: felt('sulk') },
  { id: 'lull', of: 'Music box', uses: ['musicbox'], en: 'Wind the music box and set it down: he sways', fr: 'Remonte la boîte à musique et pose-la : il se balance', is: (game) => game.gotchii.lull > 0.3 },
  { id: 'crank', of: 'Music box', uses: ['musicbox'], en: 'Stop it with a finger, and let it go on', fr: 'Arrête-la du doigt, puis laisse-la jouer', on: act('musicbox', 'stop') },
  { id: 'squint', of: 'Flashlight', uses: ['flashlight'], en: 'Shine in his face: he squints', fr: 'Éclaire son visage : il plisse les yeux', is: (game) => game.gotchii.glare > 0.3 },
  { id: 'glow', of: 'Flashlight', uses: ['flashlight'], en: 'Shine through him from behind: he glows', fr: 'Éclaire-le par-derrière : il devient rose', is: (game) => game.gotchii.glow > 0.3 },
  { id: 'damp', of: 'Mister', uses: ['mister'], en: 'Spray him: he is damp, and draws back', fr: 'Vaporise-le : il est humide, et recule', on: felt('mist') },
  { id: 'pores', of: 'Magnifying glass', uses: ['magnifier'], en: 'Look at his skin through the magnifying glass', fr: 'Regarde sa peau à la loupe', is: (game) => game.objects.get('magnifier')?.shows().id === 'gotchii' },
  { id: 'found', of: 'Magnifying glass', uses: ['magnifier'], en: 'Find the tiny second face', fr: 'Trouve le minuscule deuxième visage', on: act('magnifier', 'found') },
  { id: 'fan', of: 'Hand fan', uses: ['handfan'], en: 'Blow on him: he dries, his hair streams', fr: 'Souffle sur lui : il sèche, ses poils volent', on: felt('blow') },
  { id: 'snow', of: 'Snow globe', uses: ['globe'], en: 'Shake the globe before him: he watches the snow', fr: 'Brasse la boule devant lui : il regarde la neige', is: (game) => game.gotchii.snow > 0.3 },
  { id: 'hat', of: 'Wool hat', uses: ['hat'], en: 'Put the hat on him, with two hands', fr: 'Mets-lui la tuque, à deux mains', is: (game) => slot(game, 'hat') === 'gotchii.hat' },
  { id: 'eyes', of: 'Wool hat', uses: ['hat'], en: 'Pull it down over his eyes: he freezes, then dozes', fr: 'Tire-la sur ses yeux : il fige, puis somnole', is: (game) => game.gotchii.dozing },
  { id: 'costume', of: 'Sock', uses: ['sock'], en: 'Put him in the sock: a costume', fr: 'Mets-le dans le bas : un costume', is: (game) => slot(game, 'sock') === 'gotchii.sock' },
  { id: 'bag', of: 'Sock', uses: ['sock'], en: 'The same inside out: a sleeping bag', fr: 'La même chose à l’envers : un sac de couchage', is: (game) => slot(game, 'sock') === 'gotchii.bag' },
  { id: 'style', of: 'Comb', uses: ['comb'], en: 'Comb him: a style stays', fr: 'Peigne-le : une coiffure reste', is: (game) => game.gotchii.hair.some(({ set }) => set > 0.5) },
  { id: 'snag', of: 'Comb', uses: ['comb'], en: 'Comb him tangled: it snags', fr: 'Peigne-le tout emmêlé : ça accroche', on: felt('snag') },
  { id: 'trim', of: 'Scissors', uses: ['scissors'], en: 'Cut his hair: it falls on him and around', fr: 'Coupe ses poils : ils tombent sur lui et autour', on: care('cut') },
  { id: 'sweep', of: 'Scissors', uses: ['scissors'], en: 'Sweep the cut hair off the table with the hand', fr: 'Balaie de la main les poils coupés', on: act('tufts', 'sweep') },
  { id: 'photo', of: 'Camera', uses: ['camera'], en: 'Take a picture of him, with two hands: he blinks', fr: 'Prends-le en photo, à deux mains : il cligne des yeux', on: felt('dazzle') },
  { id: 'ink', of: 'Markers', uses: ['markers'], en: 'Draw on him', fr: 'Dessine sur lui', on: care('draw') },
  { id: 'bump', of: 'Rubber ball', uses: ['ball'], en: 'Roll the ball to him: he bumps it back', fr: 'Roule la balle vers lui : il la renvoie', on: felt('bump') },
  { id: 'bounce', of: 'Rubber ball', uses: ['ball'], en: 'Bounce it on him: he squeaks', fr: 'Fais-la rebondir sur lui : il couine', on: felt('bounce') },

  // ─── SCENES.md 5.2: on another object ───
  { id: 'nest', of: 'Blanket + pillow', uses: ['blanket', 'pillow'], en: 'Cover him on the pillow: a nest', fr: 'Couvre-le sur l’oreiller : un nid', is: (game) => game.gotchii.nested },
  { id: 'fort', of: 'Blanket + pillow', uses: ['blanket', 'pillow'], en: 'Cover him beside the standing pillow: a fort', fr: 'Couvre-le près de l’oreiller debout : un fort', is: (game) => Boolean(game.gotchii.fort) },
  { id: 'tent', of: 'Blanket + flashlight', uses: ['blanket', 'flashlight'], en: 'Put the lit flashlight under his blanket: a tent', fr: 'Glisse la lampe allumée sous sa doudou : une tente', is: (game) => Boolean(game.objects.get('flashlight')?.tents()) },
  { id: 'figures', of: 'Blanket + flashlight', uses: ['blanket', 'flashlight'], en: 'With the free hand: a rabbit, a dog, a cat', fr: 'Avec la main libre : un lapin, un chien, un chat', on: ['act', ({ what }) => ['figure', 'figure-rabbit', 'figure-dog', 'figure-cat', 'rabbit', 'dog', 'cat'].includes(what)] },
  { id: 'keeps', of: 'Hot-water bottle + blanket or sock', uses: ['bottle', 'blanket'], en: 'The bottle under his blanket: warm for much longer', fr: 'La bouillotte sous sa doudou : chaud bien plus longtemps', is: (game) => slot(game, 'bottle') === 'gotchii.under' },
  { id: 'pocket', of: 'Hot-water bottle + blanket or sock', uses: ['bottle', 'sock'], en: 'The bottle in the sleeping bag with him', fr: 'La bouillotte dans le sac de couchage avec lui', is: (game) => slot(game, 'bottle') === 'gotchii.pocket' },
  { id: 'muffled', of: 'Music box + pillow', uses: ['musicbox', 'pillow'], en: 'The music box under the pillow: muffled', fr: 'La boîte à musique sous l’oreiller : en sourdine', on: ['act', (e) => e.id === 'musicbox' && e.what === 'note' && Boolean(e.muffled)] },
  { id: 'holds', of: 'Mister + comb', uses: ['mister', 'comb'], en: 'Spray his hair, then comb it: the style sets faster', fr: 'Vaporise ses poils, puis peigne-les : ça prend plus vite', on: care('comb', (e, game) => game.gotchii.wet > 0.04) },
  { id: 'mistwind', of: 'Hand fan + mister', uses: ['handfan', 'mister'], en: 'Spray in the wind of the fan: a cool mist', fr: 'Vaporise dans le vent du ventilateur : une brume fraîche', on: ['felt', ({ how }, game) => how === 'mist' && runs(game)] },
  { id: 'flutter', of: 'Hand fan + cut hair, snow globe, paper', uses: ['handfan', 'paper'], en: 'Blow the paper off its place', fr: 'Fais partir le papier au vent', on: ['act', ({ what }) => what === 'flutter'] },
  { id: 'blizzard', of: 'Hand fan + cut hair, snow globe, paper', uses: ['handfan', 'globe'], en: 'Blow on the globe: its snow rises', fr: 'Souffle sur la boule : sa neige se lève', is: (game) => runs(game) && game.objects.get('globe')?.snows().falling > 0.1 },
  { id: 'outfit', of: 'Hat + sock', uses: ['hat', 'sock'], en: 'Hat and sock together: a full outfit', fr: 'La tuque et le bas ensemble : la tenue complète', is: (game) => slot(game, 'hat') === 'gotchii.hat' && slot(game, 'sock') === 'gotchii.sock' },
  { id: 'holes', of: 'Scissors + sock or hat', uses: ['scissors', 'hat'], en: 'Cut eye holes in the hat', fr: 'Découpe des trous pour les yeux dans la tuque', on: act('hat', 'cut') },
  { id: 'doodle', of: 'Camera + markers', uses: ['camera', 'markers'], en: 'Draw on the photo once its picture is there', fr: 'Dessine sur la photo une fois l’image venue', on: ['draw', ({ on }) => String(on).startsWith('photo')] },
  { id: 'puppet', of: 'Sock + hand', uses: ['sock'], en: 'Wear the sock on the hand: it talks to him', fr: 'Enfile le bas sur la main : il lui parle', on: act('sock', 'say') },
  { id: 'sheet', uses: ['markers', 'paper'], en: 'Draw on the paper', fr: 'Dessine sur le papier', on: ['draw', ({ on }) => on === 'paper'] },
  { id: 'scrub', uses: ['markers', 'sponge', 'basin'], en: 'Wash the marker off him', fr: 'Lave le marqueur sur lui', on: care('wash', (e, game) => game.gotchii.ink > 0) },
  // ─── What needs a place of the room ───
  { id: 'fog', of: 'Mister + window glass', uses: ['mister', 'window'], en: 'Spray the window: the glass fogs up', fr: 'Vaporise la fenêtre : la vitre s’embue', is: (game) => (game.interactables.get('pane')?.state().fogged ?? 0) > 0.005 },
  { id: 'finger', of: 'Mister + window glass', uses: ['mister', 'window'], en: 'Draw in the fog with a finger', fr: 'Dessine du doigt dans la buée', on: ['draw', (e) => e.on === 'pane'] },
  { id: 'drop', of: 'Mister + window glass', uses: ['mister', 'window'], en: 'Spray one spot until a drop runs: he watches it', fr: 'Vaporise au même endroit jusqu’à ce qu’une goutte coule : il la suit des yeux', is: (game) => game.interactables.get('pane')?.state().running > 0 },
  { id: 'plant', of: 'Mister + plant (window prop)', uses: ['mister', 'window'], en: 'Water the plant: it stands up again', fr: 'Arrose la plante : elle se redresse', on: act('plant', 'perk') },
  { id: 'burn', of: 'Magnifying glass + sunlight', uses: ['magnifier', 'sun'], en: 'Gather the sun on him: he flinches', fr: 'Concentre le soleil sur lui : il tressaille', on: felt('burn') },
  { id: 'scorch', of: 'Magnifying glass + sunlight', uses: ['magnifier', 'paper', 'sun'], en: 'Gather the sun on the paper: it scorches', fr: 'Concentre le soleil sur le papier : ça roussit', on: ['scorch', () => true] },
  { id: 'mirror', of: 'Camera + mirror', uses: ['camera', 'mirror'], en: 'Take a photo of him before the mirror: only fog where you would be', fr: 'Prends une photo de lui devant le miroir : que de la brume à ta place', on: act('camera', 'shutter') },
  { id: 'gap', of: 'Rubber ball + door gap (floor)', uses: ['ball', 'floor'], en: 'Roll the ball under the door', fr: 'Fais rouler la balle sous la porte', on: act('ball', 'under') },
  { id: 'back', of: 'Rubber ball + door gap (floor)', uses: ['ball', 'floor'], en: 'Wait: somebody sends it back', fr: 'Attends : quelqu’un la renvoie', on: act('ball', 'back') },
  { id: 'telly', of: 'Controller + small TV (floor prop)', uses: ['controller', 'floor'], en: 'Turn the small TV on', fr: 'Allume la petite télé', on: ['telly', (e) => e.on] },
  { id: 'mash', of: 'Controller', uses: ['controller-2', 'floor'], en: 'Put the second controller in front of him: he mashes it', fr: 'Pose la deuxième manette devant lui : il pianote dessus', on: ['act', (e) => e.what === 'press' && e.by === 'gotchii'] },
  { id: 'game', of: 'Controller + small TV (floor prop)', uses: ['controller', 'controller-2', 'floor'], en: 'With the TV on, press your button: a game against him', fr: 'La télé allumée, appuie sur ton bouton : une partie contre lui', on: act('telly', 'start') },
];

/** Rows of SCENES.md that no stage has yet, and why: word for word as in their first column. */
export const WAITS = {
  thermometer: { of: 'Thermometer', why: 'no such object yet' },
  stethoscope: { of: 'Stethoscope', why: 'no such object yet' },
  gauze: { of: 'Gauze', why: 'no such object yet' },
  ointment: { of: 'Ointment', why: 'no such object yet' },
  tweezers: { of: 'Tweezers', why: 'no such object yet' },
  clippers: { of: 'Nail clippers', why: 'no such object yet' },
  'rabbit-gauze': { of: 'Plush rabbit + gauze', why: 'waits for the gauze' },
  'rabbit-stethoscope': { of: 'Plush rabbit + stethoscope, thermometer', why: 'waits for both' },
  'ointment-gauze': { of: 'Ointment + gauze', why: 'waits for both' },
  'tweezers-magnifier': { of: 'Tweezers + magnifying glass', why: 'waits for the tweezers' },
  'clippers-dish': { of: 'Clippers or tweezers + kidney dish (nightstand prop)', why: 'waits for all three' },
  'scissors-gauze': { of: 'Scissors + gauze', why: 'waits for the gauze' },
  'markers-gauze': { of: 'Markers + gauze', why: 'waits for the gauze' },
};

/** What can be tried with these things: the rows whose things are all there. */
export const triesWith = (ids) => TRIES.filter(({ uses }) => uses.every((id) => ids.includes(id)));
/** All that a row of stages.js has for them; `here`: the things that stand there now. */
export const hasOf = ({ things, tools = [], place, hour }, here = Object.keys(things)) => [...here, ...tools, ...(place ? [place] : []), ...(hour ? ['sun'] : [])];
