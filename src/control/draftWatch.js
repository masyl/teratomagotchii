/**
 * Notices that a pose editor's draft changed without an onDraft event: the capture panel writes
 * each live camera frame into the draft in place, so a control method reading the draft (Shape's
 * sliders, Blend's puck) keeps a copy of the angles it last saw and compares it each frame.
 *
 *   const seen = new DraftWatch();
 *   seen.take(draft);              // after every read of the draft, and every write of one's own
 *   if (seen.changed(draft)) …     // another draft object, or any angle differs
 */
export class DraftWatch {
  constructor() {
    this.draft = null;
    /** The facing's three angles, then every joint's, as last taken. */
    this.values = [];
  }

  /** Remember `draft`'s facing and joint angles as they are now. */
  take(draft) {
    this.draft = draft;
    const values = this.values;
    values.length = 0;
    if (!draft) return;
    for (let k = 0; k < 3; k++) values.push(draft.root?.[k] ?? 0);
    for (const name in draft.joints) {
      const a = draft.joints[name];
      for (let k = 0; k < 3; k++) values.push(a[k] ?? 0);
    }
  }

  /** True if `draft` is not the one taken, or any of its angles moved since. */
  changed(draft) {
    if (draft !== this.draft) return true;
    if (!draft) return false;
    const values = this.values;
    let i = 0;
    for (let k = 0; k < 3; k++) if ((draft.root?.[k] ?? 0) !== values[i++]) return true;
    for (const name in draft.joints) {
      const a = draft.joints[name];
      for (let k = 0; k < 3; k++) if ((a[k] ?? 0) !== values[i++]) return true;
    }
    return i !== values.length;
  }
}
