/**
 * Pose and emote thumbnails: what `npm run thumbs` renders (src/render/Thumbnailer.js) and the
 * panel shows (src/ui/thumbs.js). Plain data, so the node scripts can read it too.
 *
 * Every thumbnail has the same scale and stroke: FRAME u across its SIZE px square, so a fist is
 * smaller than a splayed hand, as on the icon grid. Each is centred on its own ink. Changing any
 * of these numbers makes every thumbnail stale (`npm run check:thumbs` says so): re-run the script.
 */
export const THUMB_SPEC = {
  /** PNG side in px: 2× the largest button thumbnail (~96 px), crisp on 3× phones at 64 px. */
  size: 192,
  /**
   * World units across the square: the widest emote (bye bye's mark frame and both arc pairs, ~171 u)
   * fits; the largest pose (~122 u) fills about 70 % of it.
   */
  frame: 176,
  /** Ink width in u: a touch heavier than the stage's 6 u, a clear ~2.5 px line at 64 px. */
  stroke: 7,
  /** Emotes are snapshots of the clip played over this pose. */
  emoteBase: 'pointer',
};

/** Where the files live, under public/ (served at the site root). */
export const THUMB_DIR = 'thumbs';

/** 'poses' | 'emotes' and an id → the file's path relative to public/ and to the site root. */
export const thumbPath = (kind, id) => `${THUMB_DIR}/${kind}/${id}.png`;

/**
 * The moment of an emote its thumbnail shows: `thumb` (s) if the clip names one, else its poster
 * (the reduced-motion still, chosen as its most readable frame).
 */
export const emoteThumbTime = (emote) => emote.thumb ?? emote.poster ?? emote.duration / 2;
