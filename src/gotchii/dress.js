import { damp } from '../util/math.js';
import { CARE } from './careConfig.js';

/**
 * What Gotchii wears, and what he makes of it (ARCHITECTURE §9.10), read from the slots in every frame. Worn right, a hat makes him
 * settle; pulled over his eyes he holds still, and then he sleeps. The numbers are in careConfig.js, `dress`.
 */
export function createDress(game) {
  const { slots } = game;
  const worn = (slot) => {
    const it = slots.guest(`gotchii.${slot}`);
    return it && !it.falling ? it : null;
  };
  /** Seconds that he has seen nothing. */
  let dark = 0;

  const dress = {
    /** Any piece of it is on him, or on its way. */
    get any() {
      return ['hat', 'eyes'].some((slot) => slots.guest(`gotchii.${slot}`));
    },
    /** 0..1: how far a hat is on, whichever way, and whether it is on right. */
    hat: 0,
    proud: 0,
    /** Something is over his eyes: he sees nothing. */
    blind: false,
    /** 0..1: he holds still; 0..1: he sleeps. */
    frozen: 0,
    doze: 0,
    /** He sleeps under it, right side out. */
    get dozing() {
      return dress.blind && dark >= CARE.dress.freezes;
    },
    get settles() {
      return Math.max(dress.dozing ? CARE.dress.doze.settles : 0, CARE.dress.hat.settles * dress.proud);
    },
    /** Fatigue that goes by itself, per second. */
    get rests() {
      return dress.dozing ? CARE.dress.doze.rests : 0;
    },
    /** `say(how)`: what he does at that moment. */
    update(dt, { soothe, say }) {
      const right = worn('hat');
      const down = worn('eyes');
      const blind = !!down;
      dress.hat = damp(dress.hat, right || down ? 1 : 0, 14, dt);
      dress.proud = damp(dress.proud, right ? 1 : 0, 2, dt);
      if (blind && !dress.blind) say('freeze');
      if (!blind && dress.blind) say('peek');
      dress.blind = blind;
      const slept = dress.dozing;
      dark = blind ? dark + dt : 0;
      if (dress.dozing && !slept) say('doze');
      dress.frozen = damp(dress.frozen, blind && !dress.dozing ? 1 : 0, blind ? 9 : 5, dt);
      dress.doze = damp(dress.doze, dress.dozing ? 1 : 0, 1.4, dt);
      if (right || down) for (const [state, rate] of Object.entries(CARE.dress.hat.soothes)) if (right || state === 'warmth') soothe({ state, amount: rate * dt, by: (right ?? down).id });
    },
    /** Something touched him: he holds still again before he sleeps on. */
    wake: () => void (dark = 0),
  };
  return dress;
}
