/** s after which leaving the page is no longer taken for a change of mind: he was waited for, and did not come. */
const PATIENCE = 12;

/**
 * Notes that a start of the view `real` is under way, and that it came to its picture. A page that a phone ends because it took too much says nothing: the note is still
 * there the next time. kept: what the record has of it, how many starts in a row did not end well; keep(count | undefined): into the record.
 */
export function createStartNote({ kept, keep }) {
  const before = Number.isInteger(kept) && kept > 0 ? kept : 0;
  let began = null;
  let count = before;
  const note = {
    /** So many starts before this one did not come to their picture. */
    before,
    begin() {
      began = performance.now();
      keep(count + 1);
    },
    end() {
      if (began === null) return;
      began = null;
      count = 0;
      keep(undefined);
    },
    forget: () => keep(undefined),
    /** The page is left before the picture was there: soon, and it says nothing about this device. */
    leave() {
      if (began !== null && performance.now() - began < PATIENCE * 1000) keep(count || undefined);
      began = null;
      removeEventListener('pagehide', note.leave);
    },
  };
  addEventListener('pagehide', note.leave);
  return note;
}
