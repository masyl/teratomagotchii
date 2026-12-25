/**
 * What this place shows of the shared game beside its things (docs/REALROOM.md part 8, floor). The game's words have no names for these yet (docs/VIEWS.md part 16: "not
 * taken over from the 3D"), so the names are only here.
 *
 *   flags.telly { on }              the small TV
 *   flags.door  { feet: [x, x] }    whoever stands behind the door: where, cm from its middle; null: that foot is in the air or further on
 *   flags.plate { temperature }     what the thermostat shows, °C
 */
export const factsOf = ({ flags = {}, lamp, bulb, hour = 12 }) => ({
  telly: Boolean(flags.telly?.on), feet: flags.door?.feet ?? [null, null], temperature: Math.round(flags.plate?.temperature ?? 20), lamp: Boolean(lamp), hour, bulb: Boolean(bulb),
});
