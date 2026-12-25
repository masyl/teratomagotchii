# The bedroom, daylight and close-ups

One model for the whole bedroom, light from outside that follows the time of day, and a new kind
of scene: the object close-up. Part 1 holds the owner's words. Parts 2 to 5 are the reading of
them and the release order; part 6 lists what he has not decided, with the default in force.
The places and objects are in [SCENES.md](SCENES.md); how things are built is in
[ARCHITECTURE.md](ARCHITECTURE.md).

## 1. The owner's request (verbatim, 2026-12-22)

"As we create more scene, we will need a coherent model for the whole bedroom. Make sure it has a
wall with a door, and a wall with a window.

Once we have a full bedroom with windows. We should have lighting from the outside, depending on
the time of day. Add daylight source and a time selector. In the time selector, show day period
names  (ex.: dawn) along with clock time

Then add a new type of scene with a calendar on the wall. An object closeup scene typically does
not include Gotchii. The hands are there and the hands interact with the object in finer details.

Tapping the days before the current date sporting an X, and a few days circled with a word or two.

Tapping on a day sets the current game date to that day.

A similar implementation of the object closeup scene for the thermostat and light switches combo
make a lot of sense to flip the room lights on/off and change the room temperatur

A more complexe radio should alsos have a closeup

A closeup scene should be like a modal overlay that covers about 80%"

## 2. One bedroom

- The bedroom is one room with one floor plan: four walls, a floor, a ceiling with the bulb. One
  wall has the door, another wall has the window. The room is built once.
- Every place of [SCENES.md](SCENES.md) (desk, bed, care corner, windowsill, wardrobe mirror, rug
  by the door) is a spot in that room with its own view. A scene is a camera position and a set of
  objects in the same room, not a separate three-wall set. What one view shows behind or beside
  its subject is what really stands there: from the desk, a look to one side shows the window
  wall, a look to the other shows the door wall.
- The floor plan is written in ARCHITECTURE.md with the position of each place, the door, the
  window, the wall calendar, the thermostat with the light switches (beside the door), and the
  furniture that is only seen from afar until its scene exists (bed, wardrobe, rug).
- Lights belong to the room, not to a scene: the ceiling bulb, the desk lamp, and the daylight.

## 3. Daylight and the time of day

- The game has a clock: a date and a time. It starts at the device's date and time and runs at
  real speed. It is saved with the game.
- Light comes in through the window: its colour, strength and angle follow the clock, and so does
  what is seen through the pane (sky colour, dark at night). At night the room has only its own
  lights.
- A time selector in the bar shows the period name with the clock time, for instance
  "Dawn · 6:10", and lets the player jump to a period. Periods: night, dawn, morning, noon,
  afternoon, dusk, evening.
- This replaces release 6.2 of SCENES.md ("Night and day for the whole room, driven by the
  window").

## 4. Object close-ups

- A close-up is a kind of scene for one object. It opens over the room as a modal panel covering
  about 80 % of the view; the room stays visible and dimmed around it.
- Gotchii is not in a close-up. The hands are, and they work on the object in finer detail than
  in a place: a single day of a calendar, one switch, a knob.
- Touching the object in the room opens its close-up. It closes with a tap outside the panel, a
  close control, or Escape.
- The same framework serves every close-up; a close-up declares its object, its parts and what
  each part does.

**The wall calendar.** One month page. The days before the current game date carry an X. A few
days are circled with a word or two (appointments and small events, EN and FR). Tapping a day sets
the game date to that day; the X marks follow. Not while there is a story: then the day is the
story's, and the calendar says so (since 2026-12-24, in every view: VIEWS.md part 10.2).

**The thermostat and the light switches.** One wall plate beside the door: switches that flip the
room's lights on and off, and a thermostat that changes the room temperature. The temperature is
a state of the room, shown on the thermostat.

**The radio.** A more complex radio than the one on the desk: power, a tuning dial
across the five stations, a volume knob, worked with the fingers.

## 5. Release order

One release per line, each live as soon as it works.

| Release | What |
| --- | --- |
| R.1 (released 2026-12-23) | **The bedroom**: one room model with the door wall and the window wall; the desk place sits in it and its side looks show the real room. Its plan: ARCHITECTURE.md §10.1. |
| R.2 (released 2026-12-23) | **Daylight and time**: the game clock, the light through the window by time of day, the time selector with period names and clock time. ARCHITECTURE.md §4 (the clock) and §10.1 (the daylight). The debug panel shows the clock with its date (released 2026-12-23). The furniture stands in the way of the daylight (released 2026-12-23). The lamp on the nightstand is a light, and the hands have the light of their place (released 2026-12-23). |
| C.1 (released 2026-12-23) | **Close-ups and the calendar**: the calendar on the wall and its close-up. ARCHITECTURE.md §10.2. |
| C.2 (released 2026-12-23) | **Thermostat and light switches**: the wall plate and its close-up; lights on and off, room temperature; two buttons to look to the sides. ARCHITECTURE.md §10.1 and §10.2. |
| C.3 | **The radio close-up**: power, tuning, volume. **Released 2026-12-23.** |

Order with the other tracks: placement P.2 and P.3, then R.1, R.2, scenes stage 0 (changing
place, objects per scene), C.1, C.2, C.3, the bed, placement P.4.

The bar on a phone (one row and a drawer) and the tasks that fold, done 2026-12-24: DESIGN.md part 61, ARCHITECTURE.md §11 and §16.

## 6. Names the tracks share

These are built by different tracks at the same time. Whoever builds one first keeps these names
and writes the full contract in ARCHITECTURE.md; the others use them.

| Name | What | Built by |
| --- | --- | --- |
| `game.clock` | The game's date and time: `now()` (a Date), `set(date)`, `setTime(hours, minutes)`, `period()` (`night`, `dawn`, `morning`, `noon`, `afternoon`, `dusk`, `evening`), event `clock`. Reads the game's own clock, which runs at the device's pace and stands still under a story (VIEWS.md part 5.1); URL option `clock=<ISO date-time>` for the checks. | On main (room track, with R.2): `src/core/clock.js` |
| `game.room` | The one bedroom: its floor plan, the wall spots (`room.spot('calendar')`, `room.spot('plate')`), its lights (`room.lights.get(name)`, `room.lights.set(name, on)`, names `bulb`, `lamp`, `daylight`, `nightstand`; event `light`), `room.temperature` (°C, saved, event `temperature`). | On main: `src/room/index.js` (temperature: `src/room/temperature.js`) |
| `game.closeups` | The close-up scenes: `register(def)`, `open(id)`, `close()`, `current`, events `closeup:open` and `closeup:close`. Released: the contract is ARCHITECTURE.md §10.2. | Close-ups track |
| `game.near` | The camera near Gotchii while a tool for fine work is on him, or to look at him with empty hands: `on`, `amount`, `stepBack()`, `closer()`, `look()`, `around(±1)`, `face()`, `turned`, event `near`. A tool asks for it with `closeWork` in its definition. Released 2026-12-24: the contract is ARCHITECTURE.md §10.7. | Near view track |
| `spawn=<object ids>` | URL option and a list in the debug panel that put an object of a place not built yet on the desk, so it can be tried. | Objects track, first release |

## 7. Not decided by the owner (default in force)

1. Does the clock run by itself? Default: yes, at real speed, from the device's date and time.
2. Does "Reset › Scene" touch the clock? Default: yes, back to the device's date and time, and
   the room temperature back to its default.
3. What does the room temperature do? Default: nothing yet beyond being shown; it is a documented
   hook for Gotchii's warmth, which waits on question 1 of SCENES.md part 7.
4. Which lights do the switches drive? Default: two switches, the ceiling bulb and the desk lamp;
   touching the lamp itself still works.
5. Does touching the desk radio still switch it on and off directly? Default: no, touching it
   opens the close-up, and power, tuning and volume are there.
6. What do the circled days say? Default: invented by the worker in the tone of DESIGN.md
   (appointments, a parent's shift, a delivery), the same days each month page: the 2nd rent, the 6th pills,
   the 11th Mom's night shift, the 16th a checkup, the 20th a parcel, the 25th his bath.
7. Does the game date do anything else yet? Default: no; it drives the X marks only.
