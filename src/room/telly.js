import * as THREE from 'three';
import { is } from '../game/read.js';
import { repaint } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';
import { DISPLAY } from './corner.js';

/**
 * The small TV on the floor and the game in its console (ARCHITECTURE §10.5): a ball between a hand and a round thing with hair, one button
 * each. The hand is the player's, in his skin colour, with his controller; the other is Gotchii's, with what he really mashes on his.
 */

/** Every number of the game; s. */
const RULES = {
  /** The ball's first way over, shorter at every return, down to the last. */
  flight: 1.25,
  faster: 0.94,
  fastest: 0.68,
  /** A button swings for so long, and does nothing for so long after it was pressed. */
  swing: 0.1,
  again: 0.4,
  /** The ball can be met so long before and after it is there: by the player, and by him, who does not look at the screen. */
  reach: [0.11, 0.15],
  serve: 0.9,
  missed: 1,
  points: 3,
  over: 4,
  /** The title comes back after so long without his controller, or without a button of the player's. */
  wait: 6,
  idle: 14,
};
/** Pictures per second. */
const RATE = 12;
/** The light of a full white screen, in three's units at 1 cm. */
const LIGHT = 26;
const TINT = '#a9c2ff';
/** Switched off, the picture shrinks to a line and is gone, s. */
const COLLAPSE = 0.3;

const [W, H] = DISPLAY;
const C = { sky: '#22327a', dusk: '#4a5fc0', ground: '#b0935a', ball: '#fff6a0', him: '#ef8fa4', hair: '#2a1730', white: '#ffffff', dim: '#45549c', pad: '#e8e4da' };
/** What is drawn, 1 character = 1 texel. */
const PICTURES = {
  hand: ['.h.h.', '.hhh.', 'hhhh.', '.hhh.'],
  swing: ['..hhh', '.hhhh', '.hhh.', '.hhh.'],
  him: ['k.k.k', '.ggg.', 'gwgwg', 'ggggg', '.ggg.'],
  hisSwing: ['.k.k.', '.ggg.', 'wgwgg', 'ggggg', 'ggg..'],
  pad: ['ppppppp', 'pkppkpp', 'pp...pp'],
};
const INK = { g: C.him, k: C.hair, w: C.white, p: C.pad };

export function createTelly(game) {
  const { events, link } = game;
  /** The lit side of the hands' colour: the darkest too stands out from the sky. */
  const inkOf = (c) => (c === 'h' ? game.skin.shades.light : INK[c]);
  events.on('skin', () => (shown = -1));
  const rng = mulberry32(517);
  const light = new THREE.SpotLight(TINT, 0, 170, 1.35, 1, 1); // only to the front
  light.name = 'telly-light';

  let parts = null; // of the model (corner.js): { screen, consoleLight }, both materials
  let phase = 'title'; // 'title', 'wait' (for his controller), 'serve', 'fly', 'missed', 'over'
  let time = 0; // in the phase
  let clock = 0;
  let shown = -1; // the picture that is on the screen
  let level = 0; // how much light it gives, 0..1
  let dim = 1;
  let going = 0; // what is left of the picture after it was switched off, s
  let quiet = 0; // since the player's last button
  let ball = { to: 1, u: 0, flight: RULES.flight };
  // Of the player, and of him: the points, how long each still swings, and until his button does something again.
  const score = [0, 0];
  const swing = [0, 0];
  const rest = [0, 0];

  let on = is(link.state, 'Television is On');
  const isOn = () => on;
  const isHere = () => Boolean(game.scenes.current?.def.telly);
  const say = (what, by) => events.emit('act', { id: 'telly', what, ...(by !== undefined && { by: by ? 'gotchii' : 'player' }) });
  const enter = (next) => ([phase, time] = [next, 0]);
  const plays = () => ['serve', 'fly', 'missed'].includes(phase);
  /** His controller lies in front of him. */
  const ready = () => !!game.objects?.get('controller-2')?.own.inFront?.();

  function start() {
    for (const list of [score, swing, rest]) list.fill(0);
    ball = { to: 1, u: 0, flight: RULES.flight };
    say('start');
    enter('serve');
  }

  /** A button of `by`: 0 the player's, 1 his. */
  function press(by) {
    if (by === 0) quiet = 0;
    if (plays()) {
      if (rest[by] > 0) return;
      swing[by] = RULES.swing;
      rest[by] = RULES.again;
    } else if (by === 0 && (phase !== 'over' || time > 1)) {
      if (ready()) start();
      else if (phase !== 'wait') {
        say('wait');
        enter('wait');
      }
    }
  }
  events.on('act', ({ id, what, by }) => {
    if (what === 'press' && id.startsWith('controller') && isOn() && isHere()) press(by === 'player' ? 0 : 1);
  });

  function miss(by) {
    const other = 1 - by;
    score[other]++;
    if (score[other] < RULES.points) {
      say('point', other);
      enter('missed');
      return;
    }
    say(other ? 'lose' : 'win', other);
    enter('over');
    game.gotchii?.cheer?.(other === 1);
  }

  function fly(dt) {
    ball.u += dt / ball.flight;
    const late = (ball.u - 1) * ball.flight;
    const reach = RULES.reach[ball.to];
    if (late >= -reach && swing[ball.to] > 0) {
      say(ball.to ? 'back' : 'hit', ball.to);
      ball = { to: 1 - ball.to, u: 0, flight: Math.max(RULES.fastest, ball.flight * RULES.faster) };
    } else if (late > reach) miss(ball.to);
  }

  function step(dt) {
    time += dt;
    quiet += dt;
    if (phase !== 'title' && (!isHere() || quiet > RULES.idle)) enter('title');
    if (plays() && !ready()) {
      say('wait');
      enter('wait');
    }
    if (phase === 'wait') {
      if (ready()) start();
      else if (time > RULES.wait) enter('title');
    } else if (phase === 'over' && time > RULES.over) enter('title');
    else if (phase === 'serve' && time > RULES.serve) {
      say(ball.to ? 'hit' : 'back');
      enter('fly');
    } else if (phase === 'missed' && time > RULES.missed) {
      ball = { to: 1 - ball.to, u: 0, flight: RULES.flight }; // who missed serves
      enter('serve');
    } else if (phase === 'fly') fly(dt);
    for (const list of [swing, rest]) for (const i of [0, 1]) list[i] = Math.max(0, list[i] - dt);
  }

  /** The top left of the ball, two texels wide. */
  function ballAt() {
    const u = phase === 'title' ? 1 - Math.abs(((clock * 0.6) % 2) - 1) : ball.u;
    const way = phase !== 'title' && ball.to === 0 ? 1 - u : u;
    return [4.5 + way * (W - 11), 8 - 5.5 * 4 * u * (1 - u)];
  }

  function draw(put) {
    if (!isOn()) {
      const half = Math.round((going / COLLAPSE) * W * 0.5);
      put(0, 0, '#0c0e18', W, H);
      put(W / 2 - half, H / 2, C.white, half * 2, 1);
      return;
    }
    const blink = Math.floor(clock * 3) % 2 === 0;
    const picture = (name, x, y, scale = 1) => PICTURES[name].forEach((row, j) => [...row].forEach((c, i) => c !== '.' && put(Math.round(x) + i * scale, Math.round(y) + j * scale, inkOf(c), scale, scale)));
    put(0, 0, phase === 'over' && blink ? C.dusk : C.sky, W, H);
    put(0, H - 2, C.ground, W, 2);
    if (phase === 'over') {
      const his = score[1] >= RULES.points;
      picture(his ? 'him' : 'hand', W / 2 - 5, H - 2 - (his ? 10 : 8) - (blink ? 2 : 0), 2);
      return;
    }
    const hop = swing.map((left) => (left > 0 ? 1 : 0));
    picture(hop[0] ? 'swing' : 'hand', hop[0], H - 6 - hop[0]);
    if (phase === 'wait') {
      if (blink) picture('pad', W - 8, H - 7);
      return;
    }
    picture(hop[1] ? 'hisSwing' : 'him', W - 5 - hop[1], H - 7 - hop[1]);
    if (phase === 'title') {
      if (blink) picture('pad', W / 2 - 3, 2);
    } else {
      // The points, in from both sides.
      for (let i = 0; i < RULES.points; i++) {
        put(1 + i * 3, 1, i < score[0] ? inkOf('h') : C.dim, 2, 2);
        put(W - 3 - i * 3, 1, i < score[1] ? C.him : C.dim, 2, 2);
      }
      if (phase === 'missed') return;
    }
    put(...ballAt().map(Math.round), C.ball, 2, 2);
  }

  /** The screen, and its light, which jumps with every picture. */
  function show() {
    const on = isOn();
    level = on ? (phase === 'over' ? 0.95 : 0.72) + 0.2 * (rng() - 0.5) + (swing[0] || swing[1] ? 0.15 : 0) : 0;
    if (!parts) return;
    light.intensity = LIGHT * level;
    parts.screen.emissiveIntensity = on || going > 0 ? dim : 0;
    parts.consoleLight.emissive.set(on ? '#ff5a3c' : '#3a1512');
    if (on || going > 0) repaint(parts.screen.emissiveMap, { draw });
  }

  function set(to) {
    if (on === !!to) return;
    on = !!to;
    going = on ? 0 : COLLAPSE;
    enter('title');
    shown = -1;
    events.emit('telly', { on });
  }

  return {
    light,
    /** Whether it is on: the game's (docs/VIEWS.md part 6.1), which follows a change made here; emits 'telly'. */
    get on() {
      return isOn();
    },
    set,
    /** How much light its screen gives now, 0..1. */
    get level() {
      return level;
    },
    /** How the game stands: `score` [the player's, his], `ball` { to: 0 | 1, u: how far, flight: s, at: its corner on the screen, texels }. */
    get game() {
      return { phase, score: [...score], ball: { ...ball, at: ballAt() } };
    },
    /** How much of the screen's own light the eye takes, which got used to the dark (scene/index.js): it is never blinding. */
    see(share) {
      dim = share;
      if (parts?.screen.emissiveIntensity) parts.screen.emissiveIntensity = dim;
    },
    /** The model is there. */
    attach(model) {
      parts = model;
      show();
    },
    /** → whether its light changed. */
    update(dt) {
      if (!isOn() && going <= 0 && level === 0) return false;
      clock += dt;
      if (isOn()) step(dt);
      else going = Math.max(0, going - dt);
      const picture = Math.floor(clock * RATE);
      if (picture === shown && (isOn() || going > 0)) return false;
      shown = picture;
      show();
      return true;
    },
    /** The sound of its knob: a hand did it. */
    click: () => say(isOn() ? 'on' : 'off'),
  };
}
