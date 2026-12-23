/**
 * The floor plan of Toma's bedroom, cm (ARCHITECTURE §10.1). The room's frame is the desk's: y = 0 is the table top,
 * Gotchii's home is the origin, −Z is the wall behind the desk, −X the wall with the window, +X the wall with the door.
 */

export const ROOM = { minX: -125, maxX: 95, minZ: -43, maxZ: 260, floorY: -72, topY: 168 };

/**
 * Each wall has a frame of its own: `at` is its origin, on the wall at the height of the table top; +X runs along it (to
 * the right for who looks at it), +Y up, +Z into the room. `turn`: degrees about the vertical.
 */
export const WALLS = {
  desk: { at: [0, 0, ROOM.minZ], turn: 0, from: ROOM.minX, to: ROOM.maxX }, // its x is the room's x
  door: { at: [ROOM.maxX, 0, 0], turn: -90, from: ROOM.minZ, to: ROOM.maxZ }, // the room's z
  bed: { at: [0, 0, ROOM.maxZ], turn: 180, from: -ROOM.maxX, to: -ROOM.minX }, // −x
  window: { at: [ROOM.minX, 0, 0], turn: 90, from: -ROOM.maxZ, to: -ROOM.minZ }, // −z
};

/** The opening of the window in its wall's frame, and how deep the wall is there. */
export const WINDOW = { x: [-82, 24], y: [10, 118], deep: 18 };
/** The door, in its wall's frame: its middle, how wide and high it is, and the gap under its leaf, which was sawn off for a carpet that is gone. */
export const DOOR = { x: 34, width: 74, height: 200, gap: 7 };

/** What stands on the floor: [least x, greatest x], [least z, greatest z], and its top. */
export const FURNITURE = {
  desk: { x: [-60, 60], z: [-43, 21], top: 0 },
  bed: { x: [-124, -36], z: [60, 260], top: -20 },
  nightstand: { x: [-33, 6], z: [224, 260], top: -20 },
  wardrobe: { x: [20, 94], z: [205, 260], top: 124 },
  rug: { x: [26, 74], z: [24, 104], top: -71.4 },
  smalltv: { x: [75, 95], z: [69, 105], top: -41 },
  trunk: { x: [-27, 44], z: [155, 200], top: -46 },
  radiator: { x: [-124, -115], z: [-8, 48], top: -6 },
};

/** Places on a wall for what other packages mount there: the middle, in the wall's frame, and the room there is for it. */
export const SPOTS = {
  /** Over the desk, between the pencils and the radio: it shows in the desk's front view on every screen. */
  calendar: { wall: 'desk', at: [5.5, 11], size: [12, 16] },
  /** Beside the door, on the side of its handle, 100 cm over the floor: the middle of the desk's look to the right. */
  plate: { wall: 'door', at: [-20, 28], size: [13, 18] },
};

/** The bare bulb on its long cord, over the front of the desk. */
export const BULB = [6, 88, 20];
/** The desk lamp: `position` is the middle of its shade's opening, over the table. Its light in the room and on the hands. */
export const LAMP = { position: [-10, 24, -6], target: [1, 0, 0], angle: 48, penumbra: 0.6, tint: '#ffd9a2' };

/** The lamp on the nightstand: `position` is its bulb, in the middle of the shade. On the hands it shines from there to all sides below. */
export const NIGHT_LAMP = { position: [-21, 0, 245], target: [-21, -9, 245], angle: 175, penumbra: 0.5, tint: '#ffc88c' };

/**
 * The mirror on the leaf of the wardrobe that is folded back: the middle of the glass at the height of the trunk's top, facing the
 * desk; the width of the glass and of the leaf; from where to where the glass goes, up from there.
 */
export const MIRROR = { at: [1.5, FURNITURE.trunk.top, 203.3], width: 32, leaf: 37, y: [-18, 150] };
