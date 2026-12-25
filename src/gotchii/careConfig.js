/**
 * Every number of Gotchii's care (ARCHITECTURE §9.1), in one place. ALL PROVISIONAL: chosen to get a
 * sandbox going, none of them decided by the owner. No imports, so scripts can read it too.
 * States go from 0 (fine) to 1 (worst); times are seconds.
 */
export const CARE = {
  /** Rise per second while he is right side out: a few minutes to full. */
  rise: { hunger: 1 / 300, dirt: 1 / 360, tangle: 1 / 420, fatigue: 1 / 480 },

  /** Inside-out he rests. */
  insideOut: {
    /** Speed of hunger, dirt and tangle, as a share of `rise`. */
    riseFactor: 0.25,
    /** Fall of fatigue per second. */
    recovery: 1 / 60,
    /** Seconds of the turn itself. */
    turn: 1.5,
    /** Seconds after the turn before he counts as asleep. */
    settle: 1,
  },

  wet: {
    /** Drying by itself, per second. */
    drying: 1 / 60,
    /** Damp, between these two, his hair comes undone this many times faster under the brush (`Brushed Damp` of src/story/world/desk.story) and sets faster under the comb. */
    eases: { from: 0.04, to: 0.6, times: 1.5 },
  },

  grossness: {
    /** Share of each state; the sum is 1. */
    weights: { hunger: 0.25, dirt: 0.35, tangle: 0.2, fatigue: 0.2 },
    /** Time constant of the smoothing. */
    smoothing: 2,
  },

  /** What lies over him, or against him (comfort.js). */
  comfort: {
    by: {
      /**
       * `settles`: how calm he gets, 0..1. `soothes`: what it would do per second to states he does not have yet (docs/SCENES.md §5.1):
       * handed to gotchii.soothe, which changes nothing.
       */
      blanket: { settles: 0.85, soothes: { warmth: 1 / 60, mood: 1 / 120 } },
      bottle: { settles: 0.45, soothes: {} },
      pillow: { settles: 0.5, soothes: { mood: 1 / 120 } },
    },
    /** How fast he settles, and comes out of it, 1/s. */
    settling: 0.9,
    waking: 1.6,
    /** Fatigue falls this many times faster inside-out. */
    rest: { covered: 1.6, nest: 2.2 },
    /**
     * The hot-water bottle. How warm he gets and how fast, 1/s, with it held against him, under his blanket, and beside him within `near` cm;
     * how fast he cools, bare and under the blanket. Too warm for `bearable` s, he sweats: `sweat` is what it adds to his dirt, 1/s.
     */
    warmth: {
      held: { to: 1, rate: 0.35 }, under: { to: 0.8, rate: 0.12 }, beside: { to: 0.4, rate: 0.06 }, near: 13,
      cools: 1 / 25, coolsCovered: 1 / 240,
      hot: 0.9, bearable: 5, sweat: 1 / 90, lean: 0.22,
      soothes: 1 / 30,
    },
    /**
     * The plush rabbit. Beside him, within `near` cm, middle to middle, it is company: he leans on it (`lean`) and settles. On his head
     * it is a rival: he sulks, and shrugs every so many seconds.
     */
    rabbit: { near: 15, lean: 0.11, settles: 0.4, soothes: { mood: 1 / 120 }, played: { mood: 1 / 40 }, onTop: { mood: -1 / 60 }, shrugs: [3.5, 7] },
    /** The blanket around his head with both ends tucked in under his chin: he settles, his lids are heavy, and a little fatigue goes by itself, 1/s. */
    tuck: { settles: 1, lids: 0.45, rests: 1 / 240 },
    /**
     * The pillow stood up beside or behind him, its middle within `near` cm of his and at most `aside` along it: he leans on it and settles. Wind, spray and
     * light from that side, within the angle of `cosine` and not from more than `above` cm over his middle, do not reach him.
     */
    wall: { near: 13, aside: 4.5, lean: 0.16, settles: 0.5, soothes: { mood: 1 / 120 }, above: 10, cosine: 0.72 },
    /**
     * The music box while it plays. He settles and sways with it (`sway`: how far he leans, once each way in two bars); his lids come down as it slows, `droop` at full
     * speed and at the end. His fatigue falls by `rests` a second, awake too, and `muffled` times that, and sleepier, with the box under the pillow.
     */
    music: { settles: 0.55, sway: 0.075, droop: [0.22, 0.8], rests: 1 / 200, muffled: 1.6, soothes: { mood: 1 / 90 } },
    /** The snow globe while it snows in it and he sees it: he settles, and is a little less tired, per second. */
    snow: { settles: 0.6, rests: 1 / 300, soothes: { mood: 1 / 60 } },
    /**
     * The flashlight. It goes through him where it comes from behind: from none to all of it between these two places of it to him (1: before
     * him, −1: behind him). `least`: how much of a light in his face he minds in a lit room.
     */
    light: { through: [0.05, -0.45], least: 0.6, soothes: { mood: 1 / 90 } },
    /** The pillow pressed on him too hard, per second. */
    tooHard: { mood: -1 / 30 },
  },

  /**
   * What he wears (dress.js). A hat, on right: he settles, and holds himself this much taller; it is warm (hooks: warmth, mood). Over his
   * eyes he holds still, lower by `crouch`, for `freezes` s, then he sleeps: his fatigue falls by `rests` a second.
   */
  dress: {
    hat: { settles: 0.35, taller: 0.045, soothes: { warmth: 1 / 60, mood: 1 / 90 } },
    /** In the sock: calmer, warm (hooks); in it as in a sleeping bag he rests `rest` times faster. `outfit`: with the hat on right, his mood (a hook). */
    sock: { settles: 0.75, costume: 0.2, rest: 1.5, soothes: { warmth: 1 / 60, mood: 1 / 120 } },
    outfit: 1 / 60,
    crouch: 0.06, freezes: 3.5,
    doze: { settles: 0.8, rests: 1 / 120 },
  },

  /** What a care gesture does: the state it changes, or `said` when the text has it (src/story/world/desk.story), and how his body answers at that point. */
  kinds: {
    wash: { said: true, insideOut: true, dent: 0.7, sway: 1.5 },
    dry: { said: true, insideOut: true, dent: 0.7, sway: 1.5 },
    feed: { said: true, insideOut: false, dent: 0.35, sway: 0, chew: 1.5 },
    brush: { said: true, insideOut: false, dent: 0.35, sway: 4 },
    /** A candy, which the text does not have yet: he eats it all the same. */
    treat: { as: 'feed', lowers: 'hunger', insideOut: false, dent: 0.35, sway: 0, chew: 1.5 },
    /** The comb: only a little of the tangle goes; what it sets is in `hair`. */
    comb: { lowers: 'tangle', insideOut: false, dent: 0.25, sway: 2 },
    /** Cut hair falls on him; the rest is in `scissors`. */
    cut: { raises: 'dirt', insideOut: false, dent: 0.12, sway: 2.5 },
    /** Play costs him: it raises a state. */
    play: { raises: 'fatigue', insideOut: false, dent: 0, sway: 0 },
    /** A marker: how much dirt comes of it is in `ink`. */
    draw: { raises: 'dirt', insideOut: false, dent: 0.25, sway: 1.6 },
    /** A fine spray: it never gets him wetter than damp, and washes nothing off. */
    air: { lowers: 'wet', insideOut: true, dent: 0, sway: 0 },
    mist: { raises: 'wet', most: 0.55, insideOut: true, dent: 0.3, sway: 1 },
  },

  /**
   * The style that the comb sets. With more tangle than `snags` it catches in it instead: every `every` s it tugs, `tug` of the tangle comes out, he
   * jerks. `sets`: of a blotch, per second of combing. `holds`, `firm` (combed damp), `soaked`, `tangled`: seconds until it is gone. `brush`: what a second of the
   * brush takes of it. `hat`: hat hair, per second, and at most.
   */
  hair: {
    snags: 0.3, every: 0.7, tug: 0.012, kick: 0.9, snagged: { mood: -1 / 40 }, lowers: 0.04, soothes: { mood: 1 / 60 },
    sets: 0.7, holds: 480, firm: 1800, soaked: 5, tangled: 60, brush: 0.8, hat: { rate: 1 / 8, most: 0.6 },
  },

  /**
   * The hair scissors. One snip shortens the locks within `reach` degrees to `leaves` of their length, `least` at the shortest. Of what comes off (1: a patch of
   * hair; from near they reach only `fine` degrees), `dirt` falls on him, `tangle` goes with it; short hair gets tangled as much slower as it is short, `slowest` at the least. It grows back in `grows` s, and
   * of the locks cut to the skin a `share` comes up `from` … `to` degrees outside its patch. `litter`: the dirt of each tuft that lies near him, per second.
   */
  scissors: { reach: 15, fine: 7.5, leaves: 0.55, least: 0.1, dirt: 0.06, tangle: 0.35, slowest: 0.2, grows: 600, strays: { share: 0.3, from: 5, to: 20 }, litter: 1 / 5000 },

  /** Marker on his skin: the dirt of each inked triangle, and the most that all of it makes. No washing brings his dirt under it. */
  ink: { each: 0.0016, most: 0.5 },

  /** One puff of the plant mister, all of it on him: how wet it makes him, how much of his heat it takes, how he jerks back from it in his face. */
  mist: { wet: 0.1, cools: 0.14, kick: 1.1, soothes: { warmth: -0.05 } },

  /**
   * The wind of the hand fan, all of it on him, per second: how much it dries him, how much of his heat it takes, and how many times that while he is
   * damp; how far he leans with it, how much he squints. Too much of it will make him cold, once he has a warmth.
   */
  blow: { dries: 1 / 9, cools: 1 / 9, damp: 3, lean: 0.1, squint: 0.55, soothes: { warmth: -1 / 40 } },

  /** The sun through the magnifying glass, all of it on one spot of him, per second: his heat rises, and every `after` s he jerks away from it. */
  burn: { heats: 0.4, after: 0.5, again: 1.4, kick: 4.6, soothes: { warmth: 1 / 6, mood: -1 / 12 } },

  /** How hard he answers a hand. Dents in cm, kicks in spring units per second. */
  reactions: {
    poke: { dent: 2.4, width: 0.08, hold: 0.09, kick: 1.5, recoil: 1.1 },
    stroke: { dent: 0.55, width: 0.2, hold: 0.12, lean: 0.07 },
    press: { dent: 2.9, width: 0.17, hold: 0.12, flatten: 0.14 },
    grab: { kick: 1.8, droop: 0.07 },
    /** Narrowest and widest he gets between two hands, as a share of his own width. */
    squeeze: { min: 0.56, max: 1.18 },
    /** Something soft pressed on him from above: how much of his height goes, gently and too hard, and how he springs back. */
    squash: { gentle: 0.3, hard: 0.4, spring: 5 },
    startle: { kick: 6, sway: 3 },
    landing: { perSpeed: 0.07, max: 8 },
    /** A flash in his eyes: how he jerks back, how long he squints, 1/s, and what it would do to his mood (there is none yet). */
    dazzle: { kick: 1.2, squint: 0.9, mood: -0.05 },
    /** Something hits him: `perSpeed` of its speed, cm/s, up to `max`; `answer`: how he jerks back at it. */
    hit: { dent: 2.2, width: 0.09, hold: 0.09, perSpeed: 0.02, max: 2.2, answer: 3.4 },
    /** He mashes what lies before him: a stub of him shoots out to it, this far to one side and down, degrees, this far out, cm (`dent`). */
    mash: { aside: 13, down: -26, dent: -4.6, width: 0.02, hold: 0.09, lean: 0.9, bob: 0.7 },
    /** The end of a game: he bobs up, or sags. */
    cheer: { up: 5, down: 2.2 },
    /** He rolls over the table after something: once around when it is farther than `around` cm, cm/s, and never quicker than `least` s. */
    roll: { speed: 26, least: 0.7, around: 9, dizzy: 1.6 },
  },
};
