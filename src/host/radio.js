/**
 * The desk radio for the views that have no sound package of their own (docs/VIEWS.md part 8): one player for a page, however many panes it has. It plays
 * while the radio is on, at the station that the game has, and is silent while the view in use is one that plays it itself (the 3D). The music is loaded
 * the first time that it is to be heard; there is no three.js in it.
 */
import { is, value } from '../game/read.js';

/** isElsewhere(): the view in use plays it itself. → { follow, state } */
export function createHouseRadio({ link, page, settings, isElsewhere }) {
  /** { engine, radio } once it is loaded; the promise of it before that. */
  let player = null;
  let loading = null;

  const wanted = () => Boolean(link.state) && is(link.state, 'Radio is On') && !isElsewhere();

  /** Makes what is heard follow the game, the settings and the pane in use. No browser plays before the first gesture: until then it does nothing. */
  function follow() {
    if (!player) {
      if (!wanted() || navigator.userActivation?.hasBeenActive === false) return;
      loading ??= import('../sound/radio/alone.js')
        .then(({ createAlone }) => {
          player = createAlone({ settings, link });
          follow();
        })
        .catch((err) => {
          console.warn('[ttg] the radio cannot be heard:', err);
          loading = null;
        });
      return;
    }
    const { engine, radio } = player;
    radio.set(is(link.state, 'Radio is On'));
    radio.tune(value(link.state, 'Radio', 'Station'));
    radio.setVolume(page.get('radiovolume'));
    engine.setVolume(page.get('mute') ? 0 : page.get('volume'));
    const now = wanted() ? radio.playing() : [];
    if (now.length || engine.state !== 'none') engine.play(now);
  }

  link.on(follow);
  page.on(follow);
  return {
    follow,
    /** For the checks. */
    state: () => ({ isLoaded: Boolean(player), context: player?.engine.state ?? 'none', level: player?.engine.level() ?? 0, peak: player?.engine.peak() ?? 0, station: player?.radio.station ?? null, last: player?.radio.notes.at(-1)?.station ?? null }),
  };
}
