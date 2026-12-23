/** Room, objects and Gotchii: drawn into tScene and tSceneDepth. */
export const WORLD_LAYER = 0;
/** Hands and forearms: drawn on the same pixel grid, into the tHands contract (ARCHITECTURE §5). */
export const HANDS_LAYER = 1;
/** What gets the outline, only while its silhouette is drawn (Marks.js). */
export const MARK_LAYER = 2;
/** An open close-up: its panel, its object and its own lights, drawn instead of the room, which stays behind it (ARCHITECTURE §10.2). */
export const CLOSEUP_LAYER = 3;
