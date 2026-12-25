# Tera Tōma Gotchii: design intent

This file is the source of truth for what the owner asked. Parts 1, 2, 4, 6, 8 and 10 are his words,
copied verbatim (spelling included). Parts 3, 5, 7, 9 and 11 list the decisions made for the prototype that he has
not confirmed. How the prototype is built is in [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. The owner's request (verbatim)

Let's create a prototype for a game.

Name: Tera Tōma Gotchii (aka teratomagotchii)

Cast:
* Toma – The protagonist: A shy recluse young adult dealing with isolation. He has undiscolsed handicaps and difformities. (gender unknown, probably fluid or asex)
* Gotchii – His pet teratoma.

Story:
* The game begins after Toma (you) had an operation to remove a life treatening Teratoma.
* During the operation, the doctors are surprised to realise that the Teratoma seems to be complex enough to stay alive once removed.
* Toma, suffering from loneliness, decides to keep him and bring him home as a pet, that he calls Gotchi
* The doctors inform him that they cannot tell for how long his Teratoma will live (back story: which is what his mother was told during his birth, because he had congenital malformations himself)
* It is unclear how sentient Gotchi is ... and it will remain ambiguous.
* Gochii becomes Toma's salvation in a life that has always been difficult and in a world that is often cruel.

Gameplay Concept:
* Casual Episodic Mini Games
* 3D bu PIxelated low-res stylized rendering
* Control with a pair of hands seen in front of you (including forearms), but the rest fades out.
* First person view point and we never see ourselves
* Mostly stationnary. Player movements are few and are scripted (look around, behing, on the sides). The player do not move around the level by himself.
* The central object of interest is the Terratoma Gochi, usually right in front of us.
* The scene in front is treated as a sort of 3 wall theater scene, depicting various places in Tomas bedroom.
* The scene changes according to which mini-game is played.
* Moving from place to place is actually a cut/fade-in-and-out
* You control the pair of hands to manipulate the elements present in the scene to interact with Gotchii
* The game plays as sequences of guided mini-games, sometimes chained one after the other with specific items to use with Gotchii.
* The state of Gotchii and Toma is usually changed by playing the mini-game.
* As the parallel to tamagotchi's, in this game you have to care about the states of the pet and yourself to progress. Neglecting one impacts the other negativelly.
* Other cas member are implied but never seen. You interact through indirect means: messages, letters, voice/naration, narative, photos, paperwork, etc.

Themes:
* Grossness, weird, awkward, disgust, mild body horrors
* Funny, Humour, Absurd, Surreal.
* Schnizophrenia, mental health, Growth, medical care
* Mutual Care, Co-dependence, Nursing, Birth, Young parenthood

For the prototype, recuperate the 3d "Hands" project that we have already built for Helping Hands.
But dont bother keeping both projects in sync. It's a strong base, but TeraTomaGotchii will take the concept elsewhere.

I like the look and style of the hands in White Knuckle: https://store.steampowered.com/app/3195790/White_Knuckle/
But I would make the rest of the scene much more low res. Unsure about the exact rendering method for the scene. A mix of a simple 3d scene, with low-colors pixelated objects would be nice.

Make the default rendering color deficient could imply that Toma has color blindness issues. His actual world would be color, but he sees it toned down. Changing his vision could be a strong gaming element)

Use the same 3d rendering engine as used in my Infinite Side Quest (but no code from the game)

## 2. The owner's answers (verbatim)

Q: Which first mini-game should the prototype show?
A: "Sandbox (because we don't have all the mechanic constraints decided) but put enough usable objects for washing, care, feeding, brushing. No story elements yet, we need to pin down the visual style and manipulaton gameplay first. Botchii has blotched of hair."

Q: How should the player control the pair of hands?
A: "Switching how hands are controlled will be a gameplay element. Even with hands having a mind of their own (Toma had an emispherectomy and has a split brain). The initial implement should have left dominant, right dominant, or both at same time. Grabbing objects might force one mode or another, and some objects could support both one hand and both hand grabbing."

Q: How gross should Gotchii look in this first version?
A: "Mostly Cute but gradually gets grosser if not cared for. I would like him to be reversible like a Popple. He can rest/sleep when he is flipped outside in."

Q: Which language for the game's text?
A: "Both, switchable" (English and French).

## 3. Decisions he has not confirmed (all provisional)

Everything below was chosen to get a working sandbox. Each is easy to change and none is the
owner's word.

1. **Spelling in code.** The request writes the pet's name several ways. Code and text use
   `Gotchii` (identifier `gotchii`), `Toma`, and the title "Tera Tōma Gotchii".
2. **Engine.** three.js (Infinite Side Quests' default engine; Hands already uses it). No code and
   no file of that game was read.
   The owner on 2026-12-24: "I'm surprised that you are still using three js. I had asked at the start of the project to use PlayCanvas, the engine used in the
   Infinite Side Quest game. Can you validate this decision for both 3D modes and then create this alternate renderer." That game depends on both, three.js as its
   default; this choice was never put to him and should have been. PlayCanvas becomes a second renderer for both 3D views (tracks `pc-pixel`, `pc-real`).
3. **The one scene** is Toma's desk top: a table against the back wall, two side walls, a lamp.
4. **Pixel size.** See parts 4 and 5.
5. **Hand look.** Flat fill in the skin colour (parts 4 and 5), three dithered tones, a one-pixel dark outline, a slight tint
   from the scene's light, forearms that dissolve in a dither toward the bottom of the screen.
6. **Control modes.** Left dominant: the pointer drives the left hand and the right hand rests.
   Right dominant: the mirror. Both: one pointer drives both hands, one on each side of it; the
   wheel (or a two-finger pinch) changes the gap between them. Keys 1, 2, 3 and Tab, or a right click.
7. **What a press does.** Holding is a toggle: a press on an object picks it up and it stays in
   the hand; a press on a free spot (or Q) puts it down. A press on Gotchii with an empty hand: a
   short press pokes, a press that moves strokes, a long still press squishes. In Both, with two empty
   hands, a short press lifts him instead.
8. **Forced modes.** A two-hand object picked up in a one-hand mode switches the game to Both while
   it is held, then back. Gotchii is lifted with two hands only. A hand that holds something keeps
   it when the mode changes.
9. **Flipping Gotchii inside-out**: while he is held in two hands, the action key (F or Space) or
   the on-screen action button. Inside-out he is a smooth ball that breathes slowly and recovers
   rest.
10. **Care states** (four, 0 = fine, 1 = worst): hunger, dirt, tangle, fatigue. What happens to him
    changes them, time never makes them worse (part 81). "Grossness" is derived from them and drives the look. Toma has no meters yet.
11. **Gotchii's look**: a lumpy blob in the player's skin colour with two unequal eyes, a small mouth, one tooth and three
    blotches of hair. Neglect adds grime, bumps, a sallow tint, matted hair, drool and droopy lids.
12. **Objects**: sponge and basin of water (washing), towel (care), bowl of mush and spoon
    (feeding), brush (brushing). One hand: sponge, spoon, brush. Two hands: basin. Either: towel,
    bowl.
13. **Toma's default vision** is a toned-down, red-green-weak view. The other modes are full
    colour, protan, deutan, tritan and monochrome. Key V.
14. **No physics engine**: held things follow the hand, released things fall straight down onto the
    table.
15. **Sound.** Ambiences (parts 4 and 5) and sound effects (parts 10 and 11).

## 4. The owner's clarification, 2026-12-22 (verbatim)

Clarification on the pixel size difference.

* The pixel size between the hands and the scene should always be the same.
* I did not mean that they need to be different between mobile vs desktop
* For our experimentation, add a singlle button to switch between 5 different pixel density
* Add some ambient sound settings: Rain, Storm, Birds chirping, Muffled TV in the background, Soft fan noise
* Make the hands beige by default
* Add a button for a skin color picker. IT changes the default skin on you and Gotchii (he's made from you after all)

## 5. Decisions taken from the clarification, 2026-12-22 (all provisional)

1. **The five densities** are 2, 3, 4, 6 and 9 CSS px per pixel. The game starts at 3. One button in the
   bar goes around them and shows the size; key P does the same. The choice is remembered.
   *2026-12-24, the owner: "add the 1px mode for tge 3d pixel version": a sixth, 1 CSS px per pixel, comes before 2.*
2. **Ambient sounds** can be mixed: each of the five is its own on/off, with one volume for all. They are
   synthesised, with no audio files. All are off at the start; the choice is remembered. A browser lets
   sound start only after a first click, touch or key.
3. **Beige** is `#e2c4a0`. The picker offers eight presets (beige, porcelain, sand, honey, chestnut, umber,
   ebony, and Gotchii's first pink) and any other colour.
4. **One skin colour** for the hands and for Gotchii: his skin starts beige too, and his signs of neglect
   are shifts from the picked colour.

## 6. The owner's next batches, 2026-12-22 (verbatim, each line added when it is built)

* Add a toggle for the forearms. When off, the hand fade out to nothing.
* Desktop: right click changes the hand from left, right and both.
* Add a faint 1px wide effect around the object that will be acted upon
* Make the desk lamp taller, casting light down on the table.
* Touching the lamp turns it on of off.
* The room ambiant light should be faint, with an additional light from the celing above 3k arm 30watt bulb.

## 7. Decisions taken for those batches (all provisional)

1. **Forearms.** A button in the bar, or key B. They are on at the start and the choice is remembered. The
   switch is instant. When off, each hand dissolves in the same dither as the forearms did, from 3 cm inside its heel to
   3.5 cm past the wrist; a hand seen from its heel dissolves toward the bottom of its outline instead.
2. **Right click.** Anywhere on the scene it goes left, right, both and around, exactly as Tab: at the moment
   the button goes down, without grabbing, touching or putting down anything, and not while a held object locks the mode.
   On a Mac, Control and a click does the same. With a menu open, it only closes the menu, as any click.
3. **Outline.** One pixel of the game (its size follows the density), a half-transparent warm white line around the whole
   silhouette. "Will be acted upon" is what a click would do at that moment: the thing to grab, to touch, or to use the held
   tool on. Where a click would do nothing there is no outline, for example the sponge held over the brush. The hands always
   stay in front of the line. It is always on; there is no setting for it. A finger has no hover: on a touch screen the line stays on what
   lies under the last touch.
4. **Desk lamp.** Its foot stays in the back left corner; the arm goes 30 cm up and carries the head over the table,
   24 cm above it, behind and to the left of Gotchii. The pool covers the middle of the table; the hands are lit as they pass
   under it and a little darker outside it. The view is tilted up by about 3 degrees, so that the head shows below the bar.
5. **Room light.** "3k arm 30watt bulb" is read as a warm 3000 K, 30 W incandescent bulb: a bare bulb on a cord, over the
   front of the table. It is above the picture, so only its light shows. The room around is faint and slightly cool, the
   corners go dark, and the lamp's pool is the brightest place. The hands take the bulb's hue and are darker away from the lamp;
   dark skins are darkened less, on the hands and on Gotchii, so that they stay readable.
6. **Touching the lamp.** A click or a tap on its head, with a free hand, turns it off or on; one finger pokes the shade. It has the
   outline of any other target, it cannot be picked up, and it does not react to a hand that holds something. The light
   changes at once. It is lit at the start and the choice is remembered.

## 8. The owner's request of 2026-12-22, evening (verbatim)

Add in browser persistence for the game state, using the browser db.
Add a "Reset" menu with choices for [Gotchii] and [Scene] (including the sounds)
And put the game in "auto-update" mode to reload the game when a new version is built/released.
Do this before your next build/release

## 9. Decisions taken for that request (all provisional)

1. **What is remembered.** Gotchii's states, whether he is wet, inside-out and asleep, and where he sits; where each object
   lies, and whether the sponge is wet and the spoon full. The lamp and the player's choices were already remembered.
   Something in the hand when the page closes is found lying on the table.
2. **Time away does not count.** Gotchii's states go on from where they were left; he does not get hungry while the game is closed.
3. **Reset menu.** A button at the right end of the bar, or key R. "Gotchii": clean, fed, combed, rested, dry, right side out, back at his
   starting place. "Scene": every object back at its place, the sponge dry and the spoon empty, the lamp lit, the ambiences off, the sound effects and the footsteps on and the volume at its
   default. Each acts at once, without asking. The objects leave the hands with "Scene"; Gotchii stays where he is. The player's own choices
   (language, vision, hands, pixel size, skin, forearms) are never reset.
4. **Auto-update.** An open game looks for a new version every 30 seconds and when its tab shows again. When there is one it waits until the hand is at rest,
   shows "Updating…" for about a second, saves and reloads, without asking, also while the player holds something (it is still in the hand then).
   It can be switched off in the debug panel, which also shows the version; it is on by default and "Reset" does not change it.

## 10. The owner's sound requests, 2026-12-22 (verbatim, each line added when it is built)

* Sounds for objects when you grab them from the table or put them down
* Sounds when you use the objects with each others
* Sounds when using objects on Gotchii
* A cheap rigidy desk radio you can turn on or off, that plays a selection of 5 instrumental stations: smooth jazz, rock, bossa nova, funk. Create a cheap music generator for each style, should never repeat.
* footstep comming in and out at random interval between 3 and 7 minutes (as if one of his parent is walking around) the house

## 11. Decisions taken for those requests (all provisional)

1. **Picked up and put down.** Each thing sounds like what it is made of: the sponge squishes, the towel rustles, the brush taps like wood, the
   spoon clinks, the bowl knocks like enamel, the basin knocks hollow and its water sloshes, Gotchii gives a soft fleshy squeak. Putting
   down is louder the harder it lands. No two are exactly alike.
2. **On or off.** One switch, "Sound effects", under the ambiences in the sound menu, for all of them. They are on at the start, the choice is
   remembered, and "Reset › Scene" switches them on again. The one volume is for everything. They start with the first click, touch or key,
   as the ambiences do.
3. **Objects with each other.** Two uses exist: the sponge in the basin (a splash, then water running off and dripping when it comes out) and the
   spoon in the bowl (a clink and a wet scoop, then the mush letting go). The drops that keep falling from a wet sponge in the hand are
   silent after that, so that holding it is not a constant patter. Other pairs do nothing to each other, so they make no sound.
4. **On Gotchii.** The wet sponge scrubs with suds, the towel rubs, the brush strokes through his hair with its bristles, for as long as they move on
   him; faster is louder. A spoonful is slurped and chewed. A dry sponge, the brush on bare skin and an empty spoon make no
   sound; the towel on a dry Gotchii and the brush in combed hair do, since they still rub.
5. **Hands on Gotchii** are part of it. A poke gives a short squeak, stroking a soft rub with a coo now and then, a long press and a squeeze
   small strained squeaks that go on, slower after a while, until the hand lets go. His voice is lower and hoarse when he is neglected, and
   muffled when he is inside-out. It stays open whether it is a voice or air pressed out of him.
6. **Turning inside-out** creaks like stretched rubber, higher and higher, and ends with a pop. **The lamp** clicks when it is touched, a little lower
   for off than for on.
7. **The desk radio** takes the place of the cassette player at the back of the desk: a small cream plastic radio that leans on a missing foot, with
   a bent antenna, tape on a corner and a broken slat. "Rigidy" is read as rickety. Touching it opens its close-up (part 19);
   it has the outline of any target, cannot be picked up, and a hand that holds something does not work it. It
   can also be worked from the sound menu. Its switch and knobs click, which follows "Sound effects"; its music does not.
8. **The music** is made up while it plays: tempo, key, chords, sections and melody are drawn anew for each piece, and no game is like another. A
   piece lasts two to three minutes and ends; the next one starts after a breath. There is no announcer.
   The five stations, in the order of the dial: smooth jazz, rock, bossa nova, funk, and lo-fi hip hop, which was added as the fifth since the list names four.
   Between two stations there is static with a whistle, and a short burst of it when the sound menu changes the station. Each goes on broadcasting while another one plays, or while the radio is
   off: coming back finds it further on. "Never repeat" is read as: no two stretches of a few bars are the same. A riff or a run of chords does come back
   within a piece, with changes, as in any song.
9. **It stays as it was left**: on or off, the station and its volume are saved with the game, and "Reset › Scene" turns it off, at the first station.
   After a reload the music starts again with the first click or key, somewhere in another piece.
10. **The footsteps.** An adult walks somewhere else in the house: steps come from far away, get louder and clearer, cross from one side to the other, and
   fade away. Sometimes they stop near the door for a few seconds, then go on or turn back; nobody ever comes in. They are thuds
   through walls and floor, with a creak of the boards now and then. Each walk has another way, pace and length (about a quarter to two thirds of a minute).
   Gotchii does not react to them.
11. **When.** 3 to 7 minutes of real time, drawn anew each time, from the start of one walk to the start of the next; the first one as long after the first
   click, touch or key. Pausing the game does not stop them, and a reload starts the wait again.
12. **Their switch**, "Footsteps in the house", is under "Sound effects" in the sound menu. They are on at the start, since they belong to the house; the choice is
   remembered, and "Reset › Scene" switches them on again. The volume is for them too.

## 12. The owner's words on placement, 2026-12-22 (verbatim)

> Object collisions and overlap is not really adressed at the moment.
> And I dont want us to create a full physics simulation.
>
> But we need to fix:
>
> * Objects should not overlap and merge into each others (including hands)
> * When taking or placing objects, they should not just pile up. Instead the game should guide
>   object to a surface placement that makes sense or place the object in relation to the other
>   objects that make sense.
> * The place where an object would be "auto-placed" other than the surface could be hinted at
>   using just a faint outline of when the object will be placed/used.
> * as for the surface itself, I would adopt some king of invisiblle grid system when occupied grid
>   squares are "occupied" to simplify the job of placing objects in a crowded area.

> I would still like to have physics involved for many game elements (ex.: Dropping a jar of
> candies on the table). But I dont want physics to be part of the gameplay unless its intended.

> Make sure it has a debug mode button to toggle the grid visibility

## 13. Decisions taken for placement (all provisional)

The concept is in [PLACEMENT.md](PLACEMENT.md). What the build settles on top of it:

1. **Squares of 3.8 cm**, so that a whole number of them fits the desk. Things at the start stand on whole squares; most moved by a centimetre or two for it.
2. **A click on something that the held thing has no use for** puts it down beside that thing (it did nothing before). A tool on Gotchii,
   the sponge on the basin and the spoon on the bowl still are uses, and nothing is dropped. The lamp and the radio still do nothing then.
3. **Long things lie straight**, along the table or toward the player, with a small lean when there is room for it.
4. **Never out of sight.** A place where the thing would be hidden behind another one, or would hide it, or that is out of the picture on this
   screen, is passed over while there is another.
5. **No room**: the hand keeps the thing and shakes for a moment. With the things of the desk this hardly ever happens. What came out of a slot (the spoon out of the bowl) goes back there then.
6. **Resets.** "Gotchii" puts him back at his place, and what lies there moves aside. "Scene" puts every object back; Gotchii stays where he is unless he sits on
   one of their places, then he goes back to his.
7. **His hair** may hang a little over what lies beside him.
8. **A use comes before a place** (slots, P.2). The same click can mean "use it there" and "leave it there". It uses the thing as long as that does something; a full
   spoon, a soaked sponge, or the towel on a dry Gotchii stays there. Beside the bowl or the basin, on the table, a click always leaves it. `Q` always does.
9. **The hint of a use** stays the line around the thing that is used on (the bowl, Gotchii); the line around the held thing's own shape is kept for the places
   where it will stay. Both at once would be hard to read.
10. **What lies in something joins it**: a sponge left in the water is soaked, a spoon left in the mush comes out full, and both go along when the basin or the bowl is carried.
11. **The towel over Gotchii** changes nothing for him; it leaves his face free and slips off when he turns inside-out.
12. **The brush beside him** lies on the table, handle to the player, when there is room on that side.
13. **Hands pass before or over things** (separation, P.3), never through them, and never push anything. The hand stays under the pointer, so it looks a little larger there, as if lifted.
14. **The resting hand makes room**: while the other hand works in front of it, it draws back toward the player.
15. **A hand that works tilts up** around the point of contact: the spoon goes into the bowl over its rim, and the hand is no longer in the table.
16. **Forearms** are left out: they may still pass over or through a thing. So is hair, which is soft.
17. **Set down, not dropped.** While it puts a thing down, a hand turns up a little and lifts it 2 cm at most, never aside, even if it then touches a neighbour for an instant.

## 14. Objects ahead of their places, 2026-12-23

The owner's words (verbatim):

> The rooms, objects and interactions can be parallelized with the rest of the work queue.

Decisions taken (all provisional):

1. **Tried on the desk.** An object whose place is not built yet can be put on the desk, from the address or from the debug panel, and taken away again. It is not there otherwise.
2. **"Reset › Scene" keeps it there**, in its first state: who puts an object there to try it does not want to lose it. The debug panel takes it away.
3. **No room**: the panel says so, and nothing on the desk moves for it.

### 14.1 Blanket, 2026-12-23

From SCENES.md: "Cover, tuck in, hide under, make a nest. Two hands spread it." "Draped over him he settles; fully covered and inside-out he sleeps deeper. Pulled off suddenly: a startled squeak."

Decisions taken (all provisional):

1. **One hand drapes it, two hands cover him.** Inside-out he has no face to leave free, so one hand covers him too.
2. **Under it he is out of reach** of the tools; he can still be poked and carried through it.
3. **Suddenly** = 15 cm away from him within half a second.
4. **Fatigue** falls 1.6 times faster when he is covered and inside-out. Draped, it changes only how he behaves, because fatigue only falls inside-out.

### 14.2 Pillow, 2026-12-23

From SCENES.md: "A seat, a wall, a gentle squash." "Sat on it he is higher and calmer. Pressed on him (gently) he flattens and springs back." With the blanket: "A fort or a nest: Gotchii inside is hidden from the room, the surest sleep."

Decisions taken (all provisional):

1. **Pointing at him with the pillow in the hands presses it on him.** To put him on it, he is lifted onto it.
2. **Too hard** = pressed for longer than 2.4 s.
3. **The nest** is made by covering him while he sits on the pillow. Fatigue falls 2.2 times faster there, against 1.6 under the blanket alone.
4. **A wall** is not built: nothing pushes or leans on things yet.
5. **On a phone** the pillow goes under him, since the desk has no room for both.

### 14.3 Hot-water bottle, 2026-12-23

From SCENES.md: "Warmth. It is Toma's own, for his pains." "Held against him he leans into it and goes pinker. Too long: he sweats (dirt ↑)." With the blanket: "The warmth lasts much longer."

Decisions taken (all provisional):

1. **Too long** = about 8 s held against him: 3 to be as warm as he gets, then 5. He leans away from it then.
2. **Under the blanket he never gets too warm**: it can be left there.
3. **The bottle does not cool**: nothing in the game could fill it again.
4. **How warm he is passes by itself** and is only seen, until warmth is a state of his.
5. **Pinker also means patches on his cheeks**, of another lightness: Toma's eyes hardly see the pink.

### 14.4 Plush rabbit, 2026-12-23

From SCENES.md: "An old one-eared plush: company, puppet, rival." "Placed beside him he leans on it. Wiggled at him it is play; left on top of him he sulks."

Decisions taken (all provisional):

1. **Puppet** = in the hand it turns to him, and the button makes it talk: a squeak of its old squeaker and a nod. Near him he answers.
2. **Wiggling** needs no button: the hand moves to and fro near him. It tires him like the ball does, at most 2 % a second.
3. **A click on him sits it on his head**; there it is the rival. He sulks and shrugs, and cannot get rid of it by himself.
4. **Rival** goes no further: he is not jealous of a rabbit that is stroked or carried away.
5. **His sulk is a posture**: lower, lids half shut, eyes elsewhere. No drawn emotion.

### 14.5 Music box, 2026-12-23

From SCENES.md: "A wind-up lullaby; it runs down." "Wound and set down, he sways; his eyes droop as it slows." With the pillow: "Under the pillow the tune is muffled: quieter, sleepier." The table says "1, the other hand winds it".

Decisions taken (all provisional):

1. **Winding** is the action button: the free hand comes, turns the crank twice and goes back. Three times and the spring is full. It must be empty.
2. **It plays as soon as it is wound**, in the hand too, and cannot be stopped before the spring is down, about 75 s from full.
3. **One tune**, made up by rule: no known lullaby, always the same one, because it is on its drum.
4. **Fatigue** falls while it plays, awake too: a full spring takes off about 0.2 net of what he gains meanwhile.
5. **It does not put him to sleep**: he still sleeps only inside-out.

### 14.6 Flashlight, 2026-12-23

From SCENES.md: "A beam in the dark: shadows, peeking inside him." "On him: his pupils follow, he squints. Through him from behind: a pink glow and the shadow of something inside." With the blanket: "A lit tent; shadow puppets on the blanket with the free hand."

Decisions taken (all provisional):

1. **It aims by itself**: in the hand it turns to him when he is near, and laid down beside or behind him it points at him. Behind him is where the light goes through.
2. **Held right against him** it goes into him too, from any side.
3. **What is inside** is a curled dark shape with a few small hard specks. It turns slowly and stretches now and then. What it is, is not said.
4. **The dark** is the room's: no bulb, no lamp, no daylight. In a lit room the glow is faint. The game has no switch for the bulb on the screen yet.
5. **Shadow puppets** are figures one can recognise: part 41.3.
6. **No real shadows**: his shadow in the tent and the hand's shadow on the blanket are painted; a hand throws none on the table, on the wall or on him.

## 15. The rubber ball, 2026-12-23

The words it was built from (docs/SCENES.md, 5.1):

> Rolled to him, he bumps it back or rolls after it. Bounced on him: an indignant squeak.

Decisions taken (all provisional):

1. **Three ways to let go**: a click on the table puts it down; a click while the hand moves fast throws it; the action button rolls it to him.
2. **He chooses** by himself between sending it back and rolling after it, about half and half. Too tired, or inside-out, he only takes the bump.
3. **Rolling after it he goes over once**, head over heels, and stops as near as he has a clear way to. Where the desk has no room he strains toward it and stays.
4. **It never leaves the table**: a rail that nobody sees sends it back. Under the door comes with the place on the floor.
5. **It moves nothing.** PLACEMENT.md says the ball is meant to knock things; that waits for the staged physics (P.4).
6. **Playing tires him** a little, and does nothing else yet: mood does not exist.
7. **It floats** in the basin, and comes out as dry as it went in.

## 16. The bedroom, 2026-12-23

The owner's words (verbatim, 2026-12-22; the whole request is in [ROOM.md](ROOM.md)):

> As we create more scene, we will need a coherent model for the whole bedroom. Make sure it has a
> wall with a door, and a wall with a window.

Decisions taken for release R.1 (all provisional):

1. **A small room**, 2.2 by 3 metres under a 2.4 m ceiling. From the desk, the window is on the left and the door on the right; the bed stands
   along the window wall, the nightstand beside its pillow, the wardrobe next to that, the rug by the door.
2. **The window left the wall behind the desk**, since the room has one window and it is in a wall of its own. The shelf and the corkboard moved from the old
   side walls to the wall of the desk; a planet poster and two small drawings joined them. The desk now ends in the view, with drawers and side boards under it.
3. **The view of the desk is the same**: the same eye, the same looks to the sides, the same light on the table and on Gotchii.
4. **The curtains are open** on roofs; what is seen there and the light that comes in follow the time of day (§20).
5. **The bulb stays over the desk**, on a long cord, with its 30 W: the far end of the room, with the bed, is quite dark.
6. **Two free places on the walls**: for the calendar, low over the desk between the pencils and the radio; for the thermostat and the light switches, beside the door on the side
   of its handle.
7. **The bulb can be switched**, but nothing on the screen does it yet; "Reset › Scene" lights it.

## 17. The markers, 2026-12-23

The words they were built from (docs/SCENES.md, parts 4 and 5.1):

> Draw on paper, on the photos, on him.

> Draw on him: it is funny, and it is dirt that must be washed off.

Decisions taken (all provisional):

1. **Four markers in a rubber band**, one object: blue, red, green, black. The action button opens the next one.
2. **Paper is an object of its own**, a few sheets; the photos come with the camera. In the hand, its button takes a new sheet. The old drawing is gone.
3. **Ink is dirt**: it raises his dirt by how much of him is covered, by a half at most. Only the wet sponge takes it off, where it rubs, and he is not clean while some is left.
4. **It stays inside-out**: turned, he hides it, and it is there when he comes back.
5. **He squirms** and makes small sounds under the tip. Whether he likes it stays open; mood does not exist yet.

## 18. The game controllers, 2026-12-23

The words they were built from (docs/SCENES.md, parts 4 and 5.1):

> Play the old console; a second controller is "his".

> Put the second controller in front of him: he mashes it, sometimes he wins.

Decisions taken (all provisional):

1. **Two objects**: the player's, terracotta with a petrol and a cream button, and his, olive with a pink and a pale blue one, with bite marks and what is left of its cable. Our own colours, and the console's too (petrol): they are to remind of no product that was sold.
2. **Each takes both hands.** So his is put down in front of him first, then the player takes the other.
3. **He has no hands**: a stub of him shoots out and hits the buttons, mostly left and right in turn. He looks at it, more or less.
4. **He plays by himself**, in bouts, and more when the player plays too. It tires him; when he is worn out he leaves it.
5. **Nobody wins yet**, and the buttons only click: that waits for the console and the small TV.

## 19. Close-ups, and the radio from close by, 2026-12-23

The owner's words (verbatim, from his request of 2026-12-22):

> An object closeup scene typically does not include Gotchii. The hands are there and the hands interact with the object in finer details.

> A more complexe radio should alsos have a closeup

> A closeup scene should be like a modal overlay that covers about 80%

Decisions taken (all provisional):

1. **A box on the wall of the picture.** The panel is a framed shadow box with the object on a shelf inside; the room goes on around it, dimmed. It comes up from below and goes down again.
2. **Touching the desk radio only opens the close-up.** The switch, the tuning and the volume are there. The sound menu still has the radio and its next station.
3. **What is in the hands is put down first.** Without room for it, the close-up does not open. With a tool in the hand, a touch of the radio still does nothing.
4. **"Reset › Scene" closes it**, and puts the radio off, on the first station, at 60 %. After a reload the room is there, not the close-up.
5. **The tuning knob** goes over the whole scale in one and a half turns. Between the stations there is static with a whistle; let go near one, it slips into place. It can be turned around, or dragged to the side.
6. **The volume knob** is the radio's own, besides the volume of the game. At the start it is at 60 %, as loud as the radio was before.
7. **The scale says JAZZ, ROCK, BOSSA, FUNK, LO-FI** in both languages, as printed on the thing itself. The line in the corner is translated.
8. **On an upright screen** the radio is another, taller layout of the same parts, so that each is large enough for a finger.
9. **Its sorry state**: tape on a corner, a crooked slat, a bent antenna, a folded paper for the missing foot.

## 20. Daylight and the time of day, 2026-12-23

The owner's words (verbatim, 2026-12-22; the whole request is in [ROOM.md](ROOM.md)):

> Once we have a full bedroom with windows. We should have lighting from the outside, depending on
> the time of day. Add daylight source and a time selector. In the time selector, show day period
> names  (ex.: dawn) along with clock time

Decisions taken for release R.2 (all provisional):

1. **The game starts at the device's date and time** and runs at real speed. Set to another time, it keeps that distance from the device's clock, so it
   also goes on while the game is closed. "This device's time" in the selector, or "Reset › Scene", goes back.
2. **The periods are the same all year**: dawn from 5:00, morning from 7:00, noon from 11:00, afternoon from 14:00, dusk from 17:00, evening from 19:00, night from
   22:00. The date changes neither them nor the light, so a December afternoon is as light as one in June.
3. **A jump stays on the same day**, forward or back: dawn 6:10, morning 9:00, noon 12:00, afternoon 15:30, dusk 18:00, evening 20:30, night 23:00.
4. **The sun shines straight in** from dawn to dusk, and the shape of the panes moves over the desk and the walls: on Gotchii in the morning and in the afternoon, on the
   left end of the desk at noon, on the wall behind him at dusk. A real window never has it all day; this one shows the hour.
5. **The room's own lights stay as they were set** by day too: the bulb and the desk lamp do not follow the hour. From 21:00 to 5:00 nothing comes in from outside, and the light is
   the one the desk had before.
6. **The weather is what is heard**: section 39.
7. **The hour changes nothing else yet**: Gotchii does not get sleepy at night.
8. **English shows 6:10 AM, French 6 h 10.**
9. **The date is on the wall calendar** (part 23). The bar has the period and the time; the debug panel has all of it, and whether it is the device's.

## 21. Going from place to place, 2026-12-23

The owner's words (verbatim, 2026-12-22; the whole requests are in [SCENES.md](SCENES.md) and [ROOM.md](ROOM.md)):

> What could be 5 other scenes, from his bedroom, where he could interact with Gotchii ?

> As we create more scene, we will need a coherent model for the whole bedroom.

Decisions taken for release 0.1 (all provisional):

1. **A button in the bar, beside the time**, names the place and lists the others; `G` goes to the next one, `Shift+G` to the one before.
2. **While the desk is the only place the button is not there** (hidden, not disabled): it would take room on a phone and do nothing. It comes by itself with the second place.
3. **Every place is open from the start.**
4. **The change is a cut through black**, not a walk through the room.
5. **Gotchii always comes along**, as he is, and sits at the middle of the new place, also when he was in the hands.
6. **So does what the hands hold** (part 29). Everything else stays.
7. **The game remembers the place** over a reload. "Reset › Scene" does not leave it.

## 22. The objects of each place, 2026-12-23

The owner's words (verbatim, 2026-12-22; the whole request is in [SCENES.md](SCENES.md)):

> From all of this, build a release track for the 5 other scenes with starter objects.
> Followed by gradual additions to each scenes.

Decisions taken for release 0.2 (all provisional):

1. **Every object belongs to one place** and is only there. The six care objects belong to the desk.
2. **They wait as they were left**: a wet sponge is still wet, a moved brush is where it was put, also after a reload.
3. **What lies on Gotchii stays behind** (the towel, the blanket): it lies where he sat.
4. **"Reset › Scene" puts back the objects of the place one is at**, not those of the others. The lights, the sounds and the time are the whole room's, as before.
5. **No new states** (warmth, mood) come with the places: release 0.3 is left out until he decides.

## 23. The wall calendar, 2026-12-23

The owner's words (verbatim, from his request of 2026-12-22):

> Then add a new type of scene with a calendar on the wall. An object closeup scene typically does
> not include Gotchii. The hands are there and the hands interact with the object in finer details.

> Tapping the days before the current date sporting an X, and a few days circled with a word or two.

> Tapping on a day sets the current game date to that day.

Decisions taken (all provisional):

1. **It hangs over the desk**, between the pencils and the radio, so it is in view without looking aside. It is too small to read there, but its page is the real one.
2. **The page is the month of the game's date.** Days of the month before and after fill the first and the last week, paler; a tap on one of them turns the page. There are no arrows for the months.
3. **The day itself** has a yellow ground, so that it can be told from the days to come. It gets no X.
4. **The circled days** are the same every month: the 2nd "Rent", the 6th "Pills", the 11th "Mom: nights", the 16th "Checkup", the 20th "Parcel", the 25th "His bath" (Loyer, Pilules, Maman : nuit, Suivi, Colis, Son bain).
5. **Only the date changes**: the time of day stays, and so does everything else in the game.
6. **The week begins on Sunday** in both languages, as on calendars in Quebec.
7. **Its picture** is a smiling molar with a hole in it, from the drugstore that gives it away. On a wide screen the picture is beside the page, on an upright one over it.

## 24. The instant camera, 2026-12-23

The words it was built from (docs/SCENES.md, parts 4 and 5; the first two are from the request for this release):

> frame Gotchii with both hands, press: a flash, he blinks; a photo comes out and develops in the hand, showing him as he is right now

> photos are small objects that are kept (saved, with a sensible limit) and can be put down

> Take his portrait; the photo develops in the hand.

> Portraits kept and stuck on the mirror: a record of how he was cared for

Decisions taken (all provisional):

1. **The photo develops in the camera first.** The camera takes both hands, so the photo stands in its slot, in front of the player; with the camera put down it goes in one hand and develops there. It takes 14 seconds, less when shaken.
2. **It is what the lens sees**, 32 by 32 pixels, with everything that stands around him, lit by the flash. The hands and the camera are not in it. Toma's colour-blind eyes see it like everything else.
3. **Twelve photos.** Then there is no film until one is thrown away, which takes two presses. The game never throws one away by itself, and no reset does.
4. **They can be piled**, and the camera piles them by itself when the next picture is taken.
5. **A flash is not nice**: he blinks, squints and jerks back. Mood does not exist yet. Inside-out, or under the blanket, he does not mind.
6. **Anything can be photographed** with the button; pointing at him is what frames him.
7. **The markers write on it**, on the white border and on the picture. It cannot be wiped.

## 25. The thermostat and the light switches, 2026-12-23

The owner's words (verbatim, from his request of 2026-12-22):

> A similar implementation of the object closeup scene for the thermostat and light switches combo
> make a lot of sense to flip the room lights on/off and change the room temperatur

Decisions taken (all provisional):

1. **One old plate beside the door** holds both. It is not in view from the desk: one looks to the right.
2. **Looking to the sides is now for the player**, with a button in each lower corner and the keys ← and →. Until now only the debug panel did it, and the plate could not have been reached. It follows
   his "Player movements are few and are scripted (look around, behing, on the sides)": three fixed views, no free camera.
3. **Two switches**: the bulb on the ceiling and the desk lamp, each with its sign over it. Touching the lamp itself still works. The daylight has no switch.
4. **A switch that is off glows** a little, to be found in the dark.
5. **The thermostat** has a dial to turn and a button on each side of it, from 10 to 30 °C by whole degrees, 20 °C at the start, always in °C.
6. **The temperature does nothing yet**: neither Gotchii nor the room feels it.
7. **"Reset › Scene"** lights both and goes back to 20 °C.

## 26. The plant mister, 2026-12-23

The words it was built from (docs/SCENES.md, parts 4 and 5, and the request for this release):

> A fine spray: on the plant, on him, on the glass.

> A fine spray dampens him: good before combing, good when hot.

> the plant mister (trigger = action; a fine spray on him, on things)

Decisions taken (all provisional):

1. **One pull, one puff.** The button and Space spray anywhere; a press on him sprays him, and again twice a second while it is held.
2. **Damp, not wet**: the spray stops at a little over half of what a bath gives, and washes nothing off, neither dirt nor ink.
3. **Damp hair combs half as fast again.** Soaking wet it does not, so the towel comes before the brush.
4. **He does not love it in his face**: he blinks and draws back a little. It is not a fright.
5. **It takes his heat** (the pink and the sweat of the hot-water bottle), which exists; his warmth and his mood do not yet.
6. **It never runs out.** Filling it at the basin can come with the window and its plant.
7. **It wets the sponge**, a little with each puff. The towel and the paper do not mind it.

### 26.1 The hand fan

The words it was built from (docs/SCENES.md, parts 4 and 5, and the request for this release):

> A small battery fan: breeze, dry, cool.

> Dries him without rubbing and cools him; his hair streams. Too long and he is cold.

> A cool mist: the fastest way to bring a fever down

> the hand fan (dries and cools; his hair streams; blows light things about)

Decisions taken (all provisional):

1. **A switch, not a trigger**: it runs until it is switched off, in the hand or on its foot, and stays on after a reload.
2. **It turns by itself** to him, or to something light, near the place the player points at.
3. **Dry in nine seconds** in the full wind. The towel is still faster.
4. **Damp, he cools three times as fast.** That is the cool mist: first the mister, then the fan, or the mister into the wind.
5. **Light things** are the paper, the photos and the ball. They go to a free place farther on, never off the desk. A mess, but nothing is lost.
6. **He does not mind it**: he squints and leans. "Too long and he is cold" waits for his warmth.

### 26.2 The magnifying glass

The words it was built from (docs/SCENES.md, parts 4 and 5, and the request for this release):

> Look closely; in sunlight it makes a hot bright spot.

> Shows what is too small to see: pores, a flea, a tiny second face. In the sun: too hot, he flinches.

> A burning spot: scorch a mark on paper, pop a bubble. Never on him for long

> the magnifying glass (shows what is too small to see; a hot bright spot in daylight if `room.lights` daylight is on main)

Decisions taken (all provisional):

1. **It shows drawn pictures**, one for each kind of thing, not the scene drawn larger: the game has one pixel size.
2. **The second face** is on his right cheek as the player sees it, low down. It blinks and looks out. It does nothing else.
3. **The flea** is there from a little dirt on; it cannot be caught yet (that is for the tweezers).
4. **The sun is the room's own**: only where it really falls through the panes, so in the morning and in the afternoon. Not from the lamp, the bulb or the flashlight.
5. **It hurts him a little**: he flushes and jerks away every couple of seconds. Nothing stays on him.
6. **A scorch is drawn in the darkest ink** and is kept like a line of the markers. The desk and the other things take no mark.

### 26.3 The snow globe

The words it was built from (docs/SCENES.md, parts 4 and 5, and the request for this release):

> Shake and watch; a tiny house like theirs.

> He watches the snow fall and calms down.

> It blows light things about: a mess, or a game.

> the snow globe (shake with one or two hands and watch)

Decisions taken (all provisional):

1. **It is shaken by moving it to and fro**, there is no button. Carried calmly, the snow stays down.
2. **Both hands make a storm**, one hand less of one; the snow falls as long after either.
3. **He watches when it snows within reach of his eyes**, in the hand or on the table. He is not pulled out of it by the shaking.
4. **It rests him a little**, less than the music box does, and only while it snows.
5. **The fan stirs the snow**, though no wind gets through glass: a game. The globe is too heavy to be blown away.
6. **Somebody lives in the house.** Only the magnifying glass shows them.

## 27. The bed, 2026-12-23

The words it was built from (the owner's, verbatim, 2026-12-22; then docs/SCENES.md part 3):

> What could be 5 other scenes, from his bedroom, where he could interact with Gotchii ?

> **The bed.** Seen from the pillows: the duvet as the floor of the set, the headboard wall behind us is never seen, the foot of the bed and the room's far wall in front.

Decisions taken (all provisional):

1. **It is one bed**, the one the room had: a patchwork duvet with a few stars, a foot board, and at its foot a comic, face down, and one sock.
2. **All the things of the bed are there from the start**, around Gotchii; the space before him stays free.
3. **No light was added.** At night the bulb is far away and the bed is dim. The eye gets used to it: the bed is drawn brighter than its light alone would make it, the hands darker than at the
   desk. The lamp on the nightstand has been a light since (part 47).
4. **There is no separate night for the bed**: it is the room at night, and with its lights off when they are off.
5. **The window is seen along its wall**, from the pillow; the curtain on the side of the bed was drawn farther aside for it.
6. **The bed can be visited at any hour**, and nothing there depends on the time yet.

## 28. The wardrobe mirror, 2026-12-23

The words it was built from (docs/SCENES.md; the first is the owner's, from part 1, the others are the plan's, parts 3 and 5):

> What could be 5 other scenes, from his bedroom, where he could interact with Gotchii ?

> The open wardrobe door carries a tall mirror, half covered with stickers and photos, fogged where our face would be. It shows Gotchii and the hands, never Toma.

> Dressing up, grooming, portraits, identity.

> Warm bulb light, the mirror doubling Gotchii.

> A photo that would include Toma: it comes out fogged where he stands.

Decisions taken (all provisional):

1. **The mirror really reflects**: Gotchii's back, both hands with what they hold, the desk far behind with its lamp, in the light of the hour. It is not a picture.
2. **The fog has no shape**: a bank from edge to edge over the height of his head (part 54). What is in front of it stays clear.
3. **The open door is folded back all the way**, beside the opening, so that the glass faces us and the open wardrobe shows next to it.
4. **An old trunk is the table**, before the mirror. The wardrobe became a little narrower to make room.
5. **On the glass**: small invented stickers and photos along the edges, among them a photo that is turned round, with a star over it, and an X-ray of Gotchii. None shows a person (part 54).
6. **The eye gets used to the dark there**: the bulb is far away, so the picture is brightened. The lights themselves are the same.
7. **The camera lives there now**, beside him. The photos the player takes can be stuck on the mirror (part 30); the mirror is ready for the hat, the sock, the comb and the scissors, which are not built.

## 29. Carrying things from place to place, 2026-12-23

The words it was built from ([SCENES.md](SCENES.md), parts 5.3 and 6; a plan, not yet confirmed by the owner):

> A few objects may be carried through a cut, one per hand, and used where they are not at home: the flashlight (any scene, once the lamp is off), the blanket (bed → floor), the camera (anywhere), the plush rabbit (anywhere Gotchii needs courage), the mister (window → mirror).

> Carrying one object per hand through a cut

Decisions taken (all provisional):

1. **Everything can be carried**, not only the five of the plan. A rule for a few would have to be explained; this one is what one expects of a hand.
2. **Two-handed things too** (the basin, the pillow, the camera), with what is in them: a sponge in the water, a photo in the camera.
3. **Gotchii comes by himself, as before**: out of the hands, at the middle of the place. On the pillow in the hands he gets off, and the pillow comes. What lies on him stays behind.
4. **What is put down at another place stays there** and is missing at home until it is fetched. The game remembers it.
5. **"Reset › Scene" sends it home**, whether one is where it lies or where it belongs, also when it is in the hand. A photo has no home and stays.
6. **A place that has no room left for it** (another screen, for instance) sends it home by itself; nothing is ever lost.
7. **Nothing in the bar says so**: the thing is simply still in the hand.

## 30. Photos on the mirror, 2026-12-23

The words it was built from ([SCENES.md](SCENES.md), parts 5.2 and 6; a plan, not yet confirmed by the owner):

> Write and draw on the developed photo; stick it on the mirror.

> Portraits kept and stuck on the mirror: a record of how he was cared for

Decisions taken (all provisional):

1. **Seven places, along the edges of the glass.** The middle stays free for Gotchii's image and the fog. A photo goes to the nearest free place; there is no free choice of the spot.
2. **They go over the old stickers and photos**, which are still there when one is taken off. Only the photo that is turned round is never covered.
3. **No tape is asked for**: a photo sticks by itself, and comes off whole.
4. **"Reset › Scene" leaves them up**, as it leaves every photo. A full mirror takes no eighth: the photo goes on the trunk.
5. **They can be written on where they hang.**

## 31. The jar of candies, 2026-12-23

The owner's words (verbatim, 2026-12-22):

> I would still like to have physics involved for many game elements (ex.: Dropping a jar of
> candies on the table). But I dont want physics to be part of the gameplay unless its intended.

Decisions taken (all provisional):

1. **It stands on the desk from the start**, at the back left beside the books; on a phone, at the back right beside the radio.
2. **An open jar**, without a lid, with twelve round striped candies of six colours that also differ in lightness.
3. **It spills only on purpose**: with the button "Let it fall", or thrown. Put down, or let go of with Q, it always stands. That is how "unless its intended" is read here.
4. **It does not break.** It lies on its side until it is picked up, with a few candies left in it; at most eight fall out.
5. **The candies are things to pick up one by one**, not only for show: each ends on a square of its own, can go back into the jar, or be given to him.
6. **He eats a candy**, and it stills very little hunger. It is not bad for him. An eaten candy comes back with "Reset › Scene".
7. **Nothing on the desk is moved or knocked over by them.** A candy that rolls against Gotchii he feels as a soft bump, no more.
8. **What was taken out of a slot** (the spoon out of the bowl) may go back there when the table is full.

## 32. The rug by the door, 2026-12-23

The words it was built from (docs/SCENES.md; the first is the owner's, from part 1, the others are the plan's, parts 3 and 5):

> What could be 5 other scenes, from his bedroom, where he could interact with Gotchii ?

> Low view, sitting on the floor: the rug, the bottom of the door with its gap, a floor cushion, the old game console and its small TV at the side.

> Play, and everything that comes from the house: footsteps stop here, notes slide under the door.

> The bulb overhead, a line of light under the door, the TV's flicker.

Decisions taken (all provisional):

1. **The door was sawn short**: the gap under it is 7 cm high, more than a real door has. It must show as a line of light at the largest pixels on a phone, and a ball has to fit under it.
2. **The hallway light is always on**, day and night, whatever the switches of the room say. Somebody out there leaves it on.
3. **The rug moved** a little into the room, so that there are bare boards between it and the door: what comes from under the door arrives there.
4. **The TV stands beside the door**, on a crate with the console in it, turned to Gotchii and Toma.
5. **The eye gets used to the dark** there, as on the bed.

### The small TV and its game, 2026-12-23

The words it was built from (docs/SCENES.md, parts 4, 5 and 6; a plan, not yet confirmed by the owner):

> Play the old console; a second controller is "his".

> The console only runs with the TV on; its glow is the scene's second light.

> A two-player game inside the game

Decisions taken (all provisional):

1. **A ball between two players**, one button each, three points: a hand against a round thing with hair. No words on the screen, so that it needs no translation and can be read at the largest pixels.
2. **Gotchii really plays**: what counts is when he hits his controller. He is given a little more time than the player, because he does not look at the screen. He wins now and then.
3. **When he wins he bobs up and babbles; when he loses he sags.** Nothing else depends on it.
4. **The TV is off at first**, and "Reset › Scene" puts it out. It keeps burning when one goes elsewhere.

## 33. The wool hat, 2026-12-23

The words of the plan the owner approved (SCENES.md, verbatim):

> A toque. Two hands put it on him properly.
>
> On properly, he is warm and proud. Pulled down over his eyes he freezes, then falls asleep.

Decisions taken (all provisional):

1. **The number of hands decides, not where one points.** Two hands put it on right; one hand can only pull it down over his eyes.
2. **Proud is a posture**: he sits a little taller and calmer. No expression says so (section 1: every reaction can also be only a reflex).
3. **He freezes for 3.5 seconds**, breath held, then he sleeps. He rests half as fast as inside-out, so inside-out stays the better rest.
4. **A poke wakes him**, and then he freezes again.
5. **His mouth stays free** under it, so he can be fed blind.
6. **He keeps it on** when we go to another place. Turning inside-out throws it off.
7. **One size of hat, one colour**: brick red with a cream band and a bobble.

## 34. The sock, 2026-12-23

The words of the plan the owner approved (SCENES.md, verbatim):

> A sleeping bag, a costume, or a puppet on the other hand.
>
> He fits inside: a sleeping bag for the inside-out rest, or a costume with his eyes out of the hole in the toe.

Decisions taken (all provisional):

1. **Which way he is turned decides**: right side out it is a costume, inside-out a sleeping bag. There is nothing to choose.
2. **The hole is there from the start**, and large enough for both eyes. His mouth is covered: he cannot be fed or washed in it.
3. **The sleeping bag rests him 1.5 times as fast**, a little less than the blanket.
4. **The hot-water bottle goes in with him**, only into the sleeping bag; its cap looks out.
5. **Hat and sock go together** as a costume. For now a photo of it is a photo like any other.
6. **Turning him throws it off.**
7. **The puppet** is part 41.7.

## 35. The game on a phone, 2026-12-23

There are no words of the owner's for this; the controls were gone through with fingers at 390 x 844 and 844 x 390. Decisions taken (all provisional):

1. **Held sideways, the bar shows icons without words**: neither the place nor the time of day is written there, only in their menus. In exchange the bar is one row, and the lamp, the calendar and the radio are free.
2. **Held sideways, the action button is at the lower right**, beside the arrow, under the thumb, not in the middle of the table.
3. **The debug panel leaves the lowest row free** on a phone. It has no button of its own there: it opens with `?hud=1` in the address, or with H on a keyboard.
4. **A close-up leaves a strip free under it** on an upright phone, 42 px high, to tap beside it with the thumb, and takes nearly the whole width instead.

## 36. The comb, 2026-12-23

The words of the plan the owner approved (SCENES.md, verbatim):

> A fine comb: partings and styles where the brush only untangles.
>
> After brushing, the comb sets a style (parted, spiked, flat). Before brushing it snags.

Decisions taken (all provisional):

1. **The button chooses the style**, and says which it is: "Comb: parting", "Comb: spikes", "Comb: flat".
2. **Each blotch of hair is combed by itself**, so he can have a parting on top and spikes at the side.
3. **It snags as long as his hair is more than a little tangled.** That costs him a jerk, never harm; the brush is the way out.
4. **A style stays** until something undoes it: water when he drips, the brush, a hat, or hair that gets matted. Damp hair (the plant mister) takes it faster.
5. **A hat leaves hat hair**: the hair under it lies flat until it is brushed or washed.
6. **"Reset › Gotchii" gives him his own hair back**; "Reset › Scene" does not touch it.

## 37. The hair scissors, 2026-12-23

The words of the plan the owner approved (SCENES.md, verbatim):

> Cut his hair blotches. It grows back, slowly, not always where it was.
>
> Trim a blotch of hair. Cut hair falls on him and around (dirt ↑) and has to be cleaned up.
>
> Cut eye holes; the costume now fits. It cannot be undone.

Decisions taken (all provisional):

1. **They cut hair, and wool, and nothing else.** On his skin they snip in the air: he cannot be hurt.
2. **Each snip takes about half of the length** where they are, so a haircut has a shape and can go wrong.
3. **Ten minutes to grow back.** About a third of the locks cut to the skin comes up a little beside its patch, and stays there until "Reset › Gotchii".
4. **Cleaning up**: wipe the table with a bare hand, or go over it with the sponge, the towel or the brush. What falls on him is ordinary dirt, for the sponge. What lies beside him does him nothing.
5. **The knots in what is cut off go with it.** That is the reward.
6. **Two eye holes in the hat with one cut.** Then he looks out of it instead of freezing. In the game nothing undoes it; "Reset › Scene", which is the first state by definition, brings a new hat.
7. **The sock cannot be cut**: it has its hole already.

## 38. The ball and the gap under the door, 2026-12-23

The words it was built from ([SCENES.md](SCENES.md), part 5.2; a plan, not yet confirmed by the owner):

> Rolled under the door it is gone. Later, footsteps, and it rolls back.

Decisions taken (all provisional):

1. **It has to be thrown** at the door (or pressed on the gap, the section "The door by the rug"), past Gotchii and what lies there, fast enough and low. Too slow, it stays on the rug as before; too high, it knocks on the door and comes back.
2. **"Later" is about a minute** at the rug. Whoever leaves the place or the game finds it back soon after returning.
3. **Nobody is seen but two feet in the light.** Steps come to the door, stop, and the ball rolls in, to Gotchii. Without the footsteps (switched off) it still comes back.
4. **It is never lost**: "Reset › Scene" fetches it at once.

## 39. The windowsill and the weather, 2026-12-23

The words it was built from (the owner's, verbatim, 2026-12-22; then docs/SCENES.md parts 3 and 6):

> What could be 5 other scenes, from his bedroom, where he could interact with Gotchii ?

> **The windowsill.** A deep sill with the window behind it; the street, the weather and the birds are outside. The ambient sounds (rain, storm, birds) belong to this view.

> weather that follows the ambient sounds

Decisions taken (all provisional):

1. **The sill goes out over the radiator**, for there to be room for him and for things: a blue-grey board, seen from the desk too.
2. **The weather is chosen with the sounds**, in the sound menu, for the whole room: there is no other control. Rain takes the sun away, a storm most of the light, at every place. With both on it is a storm.
3. **Three birds on a wire** across the street when they are heard, by day and not in a storm. They do not come to the sill. He watches them: part 43.
4. **Lightning is far away and soft**, twice in half a second. Its thunder: part 42.
5. **Two things grow there**: a red geranium in a clay pot, and the stone of an avocado on toothpicks. The stone needs nothing and changes nothing; the geranium needs water (part 44).
6. **The street is not seen**, only the roofs and the upper windows: his room is high up.
7. **The mister, the fan, the magnifying glass and the snow globe are there from the start.** The sun falls on the sill all day, so the hot spot can be found there: it stands behind everything, and the glass throws it back on what is looked at, a little below the glass, where it is seen.

## 40. Fog on the window, 2026-12-23

The words it was built from ([SCENES.md](SCENES.md), part 5.2; a plan, not yet confirmed by the owner):

> Fog the pane; draw on it with a finger; Gotchii watches the drops run.

Decisions taken (all provisional):

1. **Only the plant mister fogs it**, not breath, rain or cold.
2. **An empty hand draws**; the finger has one width. With another thing in the hand a press puts it down as before.
3. **The fog stays about four minutes**, and only dries while one is at the window. A drawing is kept when the game is closed.
4. **Drops wipe the drawing here and there.** They come from thick fog and from drawing.
5. **He only looks.** The fog changes nothing in how he feels.

## 41. What the objects still lacked, 2026-12-23

The words of the plan (docs/SCENES.md parts 4 and 5.1) that had no code yet, each built in a release of its own. Decisions taken (all provisional):

### 41.1 The ball and the pillow

> Rolled to him, he bumps it back or rolls after it.

1. **On the pillow he always sends it back**: he does not get off his seat for a ball.

### 41.2 The music box can be stopped

> the music box cannot be stopped early (let a touch on its lid or crank stop it, smallest reading)

1. **A finger on the crank stops it**, and the spring keeps what is left. A second touch lets it go on, and winding it does too. The box has no lid, so the crank is the only place.
2. **The hand that holds the box cannot stop it**: that takes the other hand, or setting the box down.

### 41.3 Shadow puppets

> shadow puppets on the blanket with the free hand

1. **Three figures**: a rabbit, a dog, a cat. The free hand takes the pose by itself in the beam; a click gives the next one. Any other hand in the beam throws the shadow it has.
2. **It is the hand's real outline**, moving with the fingers, but it falls a little differently than light would: smaller than life, near the middle, and as if the light came from near the player's eyes. Thrown truly it is larger than he is, and a smear.
3. **The hand stands lower than where the player points**, so that it does not hide the blanket.
4. **The dog has an eye**, a hole that the hand does not have.
5. **They talk** while the button is held or the hand moves: ears fold, a jaw drops, and Toma does a whispered voice. Gotchii laughs under the blanket.

### 41.4 The pillow as a wall

> A seat, a wall, a gentle squash.

The plan does not say what the wall is for. The reading taken:

1. **The button stands the pillow on its long edge**, and lays it flat again. It goes right against Gotchii, on his left, his right or behind him, whichever is nearest to where the player points. Never before him: it would hide him. On the free duvet it can stand anywhere.
2. **He leans on it and settles**, half as much as he can.
3. **It shelters him on its side**: spray, wind and the beam of the flashlight from there do not reach him, and the ball comes back off it. From above, everything does.
4. **He does not sit on it while it stands**, and it does not squash him.

### 41.5 The fort

> A fort or a nest: Gotchii inside is hidden from the room, the surest sleep.

1. **The nest** is the blanket over him on the lying pillow; **the fort** is the blanket over him and the standing pillow beside or behind him.
2. **Both are the surest sleep**: he rests as fast in the one as in the other.
3. **It is closed all around.** The light and the shadow puppets work on it as on the blanket alone.
4. **To take it apart**, the blanket comes first. The pillow under it cannot be pulled out.

### 41.6 Tucked in

> Cover, tuck in, hide under, make a nest. Two hands spread it.

1. **It takes the blanket around him and a free hand**: a touch low on his left side tucks that end in, one on the right the other. The blanket closes under his chin, his face stays out.
2. **With both in, he is at his most settled** while awake: he snuggles once, his lids drop, and he gets a little less tired by himself. He does not fall asleep of it.
3. **He can still be fed.**
4. **Lifting him undoes it**, and so does taking the blanket.

### 41.7 The sock puppet

> A sleeping bag, a costume, or a puppet on the other hand.
>
> A puppet on one hand talks to Gotchii while the other hand works: the split-brain hands as two characters.
>
> One hand as a character (the first use of a hand with its own mind)

1. **The button puts the sock on the hand that holds it.** From then on that hand does what it wants, and the player has the other one, with everything it can do. The button takes the sock off again; so does putting it down.
2. **Its character**: talkative and nosy, friendly to Gotchii. It says something, waits for his answer, nibbles at him, looks at the player now and then, and watches what the other hand does to him.
3. **It does no harm and no work**: it neither takes, moves nor cares for anything. It makes room for the player's hand.
4. **Its voice** is Toma's, high and through his teeth, without words. No text.
5. **Its face**: two buttons that do not match, and the hole in the toe for a nose.
6. **Under the blanket, inside-out, asleep or with the hat over his eyes**, Gotchii does not see it, and it stays quiet.
7. **With the hands in "both"**, the puppet still has a hand of its own; the mode comes back when it is off.
8. **It is not saved**, like everything in a hand: after a reload the sock lies on the trunk. So it has no parameter in the address either.

## 42. Lightning and thunder, 2026-12-23

No words of the owner for this one beyond "Storm" among the ambient sounds. Decisions taken (all provisional):

1. **They are one event.** The flash first, the thunder one to three seconds later. No thunder without a flash, no flash without its thunder.
2. **The nearer, the sooner and the louder.** The flash looks the same every time.
3. **It is heard at every place**, also where the window is not in view.
4. **The thunder stops with the picture**: with the game in a hidden tab the rain and the wind go on without it.

## 43. Gotchii watches the birds, 2026-12-23

The words it was built from ([SCENES.md](SCENES.md), part 6, stage 3; a plan, not yet confirmed by the owner):

> Gotchii watches them; they leave if a hand moves fast

Decisions taken (all provisional):

1. **Only his eyes go to them**, up over his head: they are behind him, and he does not turn around.
2. **Now and then**, for some seconds at a time, a little more than half of the time. What you do near him comes first.
3. **It is a wide sweep or a waving hand that scares them**, not a tap and not reaching for something. They stay away for some 10 to 20 seconds.
4. **They stay on the wire across the street.** The plan has them on the outer sill; that is not built.
5. **It changes nothing in how he feels**, and there is no new sound.

## 44. The geranium and the mister, 2026-12-23

The words it was built from ([SCENES.md](SCENES.md), part 5.2; a plan, not yet confirmed by the owner):

> The plant grows over the days; one more living thing to keep.

Decisions taken (all provisional):

1. **The geranium is the plant.** The avocado stone stays scenery.
2. **Only the plant mister waters it**, and water is all it needs: no light, no warmth, no earth.
3. **Its days are those of the game's clock**, which goes on while the game is closed. Moving the calendar ahead ages it, moving it back does nothing.
4. **Water every two days or so, a week to full size.** Then it has five stems and four flowers, and stays so.
5. **It never dies.** Without water it hangs, fades and waits; a few puffs stand it up again, and nothing it grew is lost.
6. **He does not notice it**, and it changes nothing in how he feels.

## 45. The furniture stands in the way of the daylight, 2026-12-23

No words of the owner for this one: a fault of the light, from the reports on the room. Decisions taken (all provisional):

1. **Only the big furniture**: the desk, the bed, the trunk, the nightstand and the wardrobe with its open door. Gotchii, the hands and the objects throw no shadow; they keep the soft dark spot under them.
2. **Only the daylight**, and the lamp on the nightstand (part 47). The bulb and the desk lamp shine as before.
3. **Under the desk it is dim, not black**: what the room throws back is still there.

## 46. The door by the rug, 2026-12-23

The words of the plan the owner approved (SCENES.md, verbatim):

> Other people are implied only: footsteps, a note, a tray, a voice through the door.
>
> Play, and everything that comes from the house: footsteps stop here, notes slide under the door.
>
> The door: the footsteps stop here, the ball comes back, a note slides under. The house answers; the first indirect contact with a parent.

Decisions taken (all provisional):

1. **Two feet in the light** are all that is ever seen of whoever it is. Which parent it is stays open.
2. **While we sit on the rug, every walk through the house stops at the door.** From the other places it is as before.
3. **The ball** can also be sent under the door from the hand, with a press on the gap (section 38 has the rest). With the footsteps switched off somebody comes for it all the same, without a sound: only the feet are seen.
4. **A note comes with a little more than half of the visits**, and at most six lie about. Whoever brings back the ball brings none.
5. **What the notes say**, eight in all: Sleep well / Dors bien, Soup at 6 / Soupe 6 h, Too loud / Trop fort, Is he ok? / Il va bien?, Kisses / Bisous, Thank you / Merci, Knock knock / Toc toc, Love you / Je t’aime. They
   know about Gotchii, and do not say his name. They come at random: none answers what happens in the game.
6. **We can knock, and nobody answers.** We cannot write back yet.
7. **What a held note says stands over the button too**, because at the largest pixels its letters cannot be read.
8. **"Reset › Scene" removes the notes**, unlike the photos: those we made ourselves.

## 47. The lamp on the nightstand, and the light on the hands, 2026-12-23

No words of the owner for this one: two faults of the light, from the reports on the room. Decisions taken (all provisional):

1. **It is lit at the start**, like the bulb and the desk lamp, and again after Reset › Scene. So the bed is a warm, readable corner at night; with all three off it is as dark as before.
2. **It is switched where it stands**: a touch, from the bed, in the look to the right. The plate beside the door keeps its two switches.
3. **It lights its corner only.** At the desk, the rug and the mirror nothing of it arrives.
4. **It became a proper bedside lamp**: a cloth shade on a turned foot, a little larger than the shape it was.
5. **The hands are as bright as what lies beside them**, at every place and hour. In a dark room they are dark, and only just light enough to tell the fingers apart.

## 48. Where a thing is that was carried off, 2026-12-23

No words of the owner for this one: a fault that every report on the objects named. Decisions taken (all provisional):

1. **The place menu answers it**: under a place stands what lies there and is not from there. What is at home is not listed, nor what is in the hands. No map, no list of everything.
2. **A thing that goes home by itself is announced once**, in a line in the upper left corner, for six seconds, with its name and its place. What a reset of the player sends home is not: he asked for it.
3. **Photos and notes are not listed.** They have no place of their own.

## 49. Room on the phone for what is carried, 2026-12-23

No words of the owner for this one: a fault that every report on the objects named. Measured first, with everything at home at 390x844: two carried things found no room on the desk at all, the basin, bowl, spoon, brush and
pillow none on the sill, and the basin and the bowl none on the bed. Decisions taken (all provisional):

1. **On an upright screen the spoon is at home on the bowl**: at first standing in the mush, full; since a new game begins with an empty spoon, lying across the rim. That alone gives the desk its room. On a wide screen it lies on the table as before.
2. **Five things stand a little elsewhere in the upright layout**: the bowl changes sides with the jar, so that the spoon's handle does not cover the radio; the bottle on the bed; the fan and the mister on the sill. Gotchii stays where he was.
3. **No footprint was made smaller**: each is about as large as the thing that is drawn.
4. **What still does not fit is left so**: the pillow with the paper or the magnifying glass on the phone's desk, and the basin at several places. The hand keeps it.

## 50. The story layer, 2026-12-24

The owner's words are in [STORY.md](STORY.md) (the language, the stage, the act), [TOLD.md](TOLD.md) (the game told in text), [CAST.md](CAST.md) and [CONDITIONS.md](CONDITIONS.md), each where it applies. Among them:

> as long as the interchange format that is kept is always in that simplified text syntax

> each act happens during a moment of the day, but time does not really pass.

> the game has a graphical experience, but also could be played fully only in text.

Decisions taken (all provisional), besides those in these documents:

1. **No story by itself**: one loads only with `story=…` in the address, or from the test panel.
2. **The list of beats keeps clear of the desk lamp** on upright phones and tablets: the first thing the bedtime story asks for is to put it out.
3. **On an upright phone Toma's window and "Think aloud" stand above the action button**: in French, and with the longest labels in English, the two were over each other.
4. **What a story asks for goes with it**: taken away, or replaced by another, its "Go to: …" goes too.

## 51. One game, four views, 2026-12-24

The owner's words:

> Now, I want you to complete the decoupling of the visual 3d experience from the contol of the game loop and story mechanics, so that we can have 3 UI layer working side by side for the same game:
>
> 1. The terminal text adventure mode
> 2. The current pixelated 3D models
> 3. A 2D top-down pixel art style like Link to the Past 
> 4. A experimental 2d monochrome LCD tamagochi style UI (low pixel resolution, but a bigger screen area than the originall, with many of the external controls on a skewmorphic plastic shell around the fake device. With dialogs outside the sceen, as if they appeard with sound.

He writes 3 and lists 4: all four are built, one release after another. The contract, its decisions and what only he can decide are in [VIEWS.md](VIEWS.md) (parts 2 and 15).

Decisions taken for the first release (all provisional):

1. **The told view comes first**, in the page, with a button for everything Toma can do or say. The view from above and the device say what they will be.
2. **Two hands in a page, one in the terminal.**
3. **`wait` moves the clock** to the next period of the day, and that alone: Gotchii gets no worse by it (part 81). A story that is under way refuses it.
4. **The page menu begins the stories**, by the names they give themselves. One that cannot be played to its end in text yet is listed as coming.
5. **The told view puts what is held first**, with all that can be done with it; what can only be looked at is folded under one button, but for Gotchii. The keys follow the thing they were on.

Decisions taken for the game that runs in the terminal and in the page at once (all provisional):

1. **The terminal holds the game**: closed, the page can only wait for it. The page says so, and goes on by itself when it is back.
2. **It is saved in a file of its own**, apart from the games of the browser, and a saved game goes on with its story until `--fresh`.
3. **Both tell everything**, refusals too, whoever asked. One language for both, changed in the page.
4. **This machine only**: nobody on the network, and no other site in the browser, can reach it.

Decisions taken for the device (all provisional):

1. **It is a cream slab like a home medical device**, with a strip of surgical tape that says TOMA. On a phone it stands upright, the controls under the screen; on a phone held sideways they are at both sides of it, under the thumbs.
2. **The screen has 96 × 64 dots**, and shows Gotchii, the things of the place and Toma's hands as he sees them himself, up to the wrist, the fingers away from him. Never Toma himself.
3. **Nothing is told on the screen** but the name of what the dial is on. What is said comes out of the speaker, one bubble after the other, each with its sound; the story is a note stuck beside the device.
4. **Dial, then Do.** What is likeliest is ready at once; Select goes through the rest.
5. **What stands on the shell is a short way**: everything can be done with the dial, Select and Do too. A slider goes from place to place, a wheel with the stations printed on it is the radio.
6. **Each control moves as such a part does**: grips of rubber that stay pressed in while the hand is full, a switch that slides, a lever, a crank with a ratchet, a button that stays down, a plate behind the holes of the speaker. Each has a word printed under it, a click and a key.
7. **A control shows how things are and keeps nothing.** It moves by itself when a story moves what it stands for, and springs back when it may not go.
8. **The crank is time**: once round is the next part of the day, or the end of the act. While a story holds the time it is folded in.

The view from above is in part 52.

Decisions taken for the room in 3D as a view of the same game (all provisional):

1. **The three-line button at the end of its bar** opens the menu of the other views, as the key O does.
2. **What is done in one view shows in the others**: the lamp, the bulb, the radio, how Gotchii is, inside out, the time, the story and what Toma says. What lies on the desk and what the hands hold does not yet.
3. **A story asks, and he can say no**: beside "Go to: Bed" there is "Stay". The question waits, also when the page is opened again.
4. **The end of an act costs what its story says**, in the room as in the other views, and nothing else (part 81).
5. **Every game begins with a Gotchii who needs care**, whatever the view: hungry, dirty, tangled, a little tired.
6. **Only the view that is in use is heard** when several are side by side.

Decisions taken for going from place to place in every view (all provisional):

1. **Toma goes to a place, and Gotchii is with him**, always. He cannot be left behind.
2. **What is held comes along and can be put down there.** What was left at another place cannot be reached from here, and the game says so.
3. **The room in 3D follows**: going elsewhere in another view makes it go dark and light up again at that place, as its own button does.
4. **To go anywhere answers a story that asks**, not only to go where it asked.
5. **Starting a story over brings them back to where it begins.** "Start over" without a story leaves them where they are.
6. **On the windowsill, on the trunk**: things lie on what is there, not "on the window" or "on the mirror".

Decisions taken for time as one thing in every view (all provisional):

1. **There is one hour**, the game's: the bar, the daylight, the calendar and the text show it, the view from above and the device its part of the day. Without a story it goes with the device's clock; under a story it stands still.
2. **Time makes him no worse**, with a story or without (part 81). A wet skin dries, he rests inside out and cut hair grows back, by the same rule in every view.
3. **A page that is out of sight does nothing to him.** Its clock is right again as soon as it is seen.
4. **The time selector moves the clock alone.**
5. **A story that is taken away leaves its hour**, and time runs on from there.
6. **The speed buttons of the debug panel are gone**; its +1 min and +5 min stay.

Decisions taken for care as sentences (all provisional):

1. **What a hand does to Gotchii in the room is the same deed as in the other views**: each full second of rubbing is one wash, one drying or one brushing, a spoonful is one meal. Between two of them his looks go on changing under the hand, as before.
2. **What was begun counts**: when the sponge leaves in the middle of a wash, what it did stays. Less than a sixth of a second of it is lost.
3. **A dip is good for four washes**, as in the text; before, it lasted 10 seconds.
4. **What does nothing says why**: a dry sponge, an empty spoon, a brush on him inside out. It is said once each time the tool comes to him.
5. **Turned inside out he is much less tired at once**, and the rest comes with time. While a story holds the time, only the first.
6. **"Start over" puts Gotchii back to how a game begins**, in every view. The reset menu of the room is as it was: "Scene" leaves him as he is, "Gotchii" makes him clean and fed.

Decisions taken for the hands and the things of the desk as one game (all provisional):

1. **There is one sponge, one towel, one brush and one spoon.** What one view takes, the hand holds in every view; where it is put down, it lies in every view; wet and full go along.
2. **What Toma holds he still holds** when the game is opened again, in the room too, where it used to be laid down.
3. **The spoon is empty at the start.** On an upright phone it lies across the bowl, because the desk has no room beside it.
4. **When the game says no, the hand does not close**: it shakes, and Toma says why.
5. **Where exactly on the table a thing lies** stays each view's own.

## 52. From above, only his hands, 2026-12-24

The owner's words:

> After testing, I find the topdown view is somewhat problematic for a very important aspectnof the game.
> The game is supposed to be "first person", which has major implications from a storyline point of view. The player is supposed to no know what Toma actually looks like... and use his imagination to build an image on him in his mind.
> Showing the whole room as the scene does not really work. The scene should be toodown, but keep the visual style. you should still have a ssimilar "placement grid" mechanic as the 3d version
> And we only see his hands.

What follows from it, for the whole game: nothing ever shows or tells what Toma looks like. Only his hands and forearms are seen, in the skin that the player chose.

How the view is, is contracted in [VIEWS.md](VIEWS.md) part 11, and built in three releases (its part 14.3). With the first one the desk is whole, and the room that he walked through is gone. The other places have their ground, a strip of their wall, their squares and Gotchii; what else stands there and the calendar's page come with the second one (until then a press on the calendar reads it), the bed's things with the third. Decisions taken for it (all provisional):

1. **One place at a time, close by**: the desk's top from edge to edge, a strip of the wall behind it. The bed, the windowsill, the trunk before the mirror and the rug the same way. No room, no walking: from place to place is a short darkness, as in 3D.
2. **The style stays**: the same sixteen colours, dark outlines, dots for shades, lamplight, paper on the wall, letters. Things are drawn larger and richer, all in one size of pixel.
3. **Gotchii is more than twice as large as before**, so that his hunger, dirt, knots and tiredness are read from his looks.
4. **The two hands are the cursor**, with their forearms from the bottom edge. The fingertips point; the palm stays below and outside, the tool lies under the hand with its working end out, and a hand never comes over Gotchii's face.
5. **The same squares as in 3D**, by the same rules: nothing on anything else, the nearest free place, slots first (the spoon in the bowl, the sponge in the water, the towel over him), a faint outline only where a slot or a use waits.
6. **Where a thing lies is this view's own**, and is found again after a reload. What was put down in another view lies near its usual place.
7. **Two layouts**, a wide one and an upright one for the phone, as in 3D. On a phone on its side the picture slides with the hand.
8. **The words and the buttons are beside the picture, never on what the hands do.** The one exception is the box of words on a phone on its side.
9. **Everything the scene shows answers**: what is only there to be seen has a line of its own. The calendar comes off the wall into the hand, and a day can be chosen as in 3D.
10. **The keys are those of the 3D** but for two: the arrows take the hand from thing to thing (this view has no looks to the sides), and Tab goes through the buttons of the page.
11. **A finger that drags has the hand above it**, so that it does not cover what the hand does. A drag carries; only a tap puts down.
12. **The mirror is fogged from edge to edge above**, a level bank without a shape in it. It shows Gotchii and the tips of the hands. The poster and the photos show no person.
13. **The story is a leaf pinned to the wall**, with a box for each thing to do.
14. **On Gotchii the bare hand does three things**: a short touch pokes him, held still it presses him flat, moving it strokes him. With a tool, moving rubs: the dirt, the water or the knots go little by little under it, and each full second counts once.
15. **What has no room is not put down.** The hand shakes, keeps the thing, and the panel says so.
16. **Lamp, radio, calendar and pictures are pressed on the wall itself.** Books, pencils, the cactus and the like have a line that only this view has.
17. **A drag near the lower edge brings the hand down to the finger**, so that what lies there can be reached on a phone.

With the second release the other places are whole and the calendar has its page. Decided with it (provisional too):

18. **The mirror shows Gotchii from behind**, since he sits with his face to the hand; of a hand that comes close, its fingertips and no more. Everything above that is fog.
19. **Each place has its own light**: the sun comes from behind over the windowsill, from one side elsewhere; at night the street lies cold on the sill and there is a line of light under the door.
20. **What stands around** (the geranium, the handle of the window, the small television, the cushion, the photos of Gotchii, the wardrobe, the foot of the bed) cannot be moved and says a line when it is touched. The television is off here.

## 53. The calendar, from above, 2026-12-24

> when in topdown view, I can't reach the calendar

Decisions taken (all provisional):

1. **The calendar is a thing of every view**: looked at from the desk, it says what day it is and which day is circled, today or next. It cannot be taken. Its days are turned in the room in 3D, and from above once that view has its page (part 52, 9). In the text and the terminal they are turned as well: see 4 to 7.
2. **One list of circled days** for the picture and the words, so that no two views say another day.
3. **The posters and notes, the bin and the laundry basket have a line of their own**, from wherever Toma is. Nothing can be done with them yet.
4. **A day is chosen the same way everywhere**: from the desk, any day, forward or back. Only the date changes; the hour stays, and nothing about Gotchii changes by the days that are skipped.
5. **While there is a story, the day is the story's.** The calendar can still be read, and says no in words when a day is pressed. In the room in 3D a day could be chosen then until now.
6. **In the text the page is folded under one button**, so the list stays short on a phone. The month before and the one after can be looked at without changing the day.
7. **On the device the calendar shows the number of the day**, and can be turned to the next circled day, no other: a whole month cannot be read on its dots.
8. **From above the calendar comes off the wall into the hand** when it is pressed, large enough for a finger on every day. It is always lit, also in the dark. It stays there after a day was chosen, and goes back on its nail with a press beside it.

## 54. Nothing of Toma in the mirror, 2026-12-24

The owner's words (all of them in part 52):

> The player is supposed to no know what Toma actually looks like... and use his imagination to build an image on him in his mind.
> And we only see his hands.

Decisions taken (all provisional):

1. **A bank of fog without a shape** lies over the upper part of the glass, from edge to edge. Its lower edge is soft and hangs unevenly, not the same on both sides. It is the same wherever Toma sits, and in a photo.
2. **Gotchii and the hands are before it** and stay clear, also when they are held up. Under the bank the dark end of the room can still be seen; the desk with its lamp, which was beside the old fog, cannot.
3. **The family photo is gone.** It showed the hair, skin and coats of two grown-ups and the body of a small one, a star over his face or not. In its place hangs a photo turned round, its back to us, with the star over it. Who is on it stays open.
4. **The X-ray is Gotchii's**: a round lump with a tooth, and a second one beside it. A tooth alone could have been Toma's.
5. **His clothes hang in covers**, all of one size, over shut boxes: no coat, length, colour or shoe is seen.
6. **Kept, since they show nobody**: the house, the sea, the stickers (the eye is a printed one with a green lid), the planet, the landscape and the blank notes on the walls.

## 55. A realistic Gotchii, and one body for every view, 2026-12-24

The owner's words:

> in parallel, start work on a super realistic rendering for gotchii. A model that would be the "most detailed and accurate" in full resolution and could even be used for ray-tracing rendering or RTX. it would be the one from which the other representations are down-scaled from. hair and flesh should feel real. this implies a new 3D-Realism view.

> The current Gotchii representation is too cute and symetrical by default. the naked Gotchii should be more jumbled and body parts like eyes and mouth should be under developped by default. The final concept will be that Toma can actually reshape him a little every day... push an eye high on his head, squeeze himmto be taller, shape ears (like playdough with a little more constraints). thos will be the prototype phase after the 3D  realism) He also has extra body parts, hair and orifices than can more around when reshaping. Toma will also cloth him, apply make up, draw with pens or apply kids tatoos. Finally, he will alsonhave the option to accessorize him with jewelery and plug in random small objects on him like a mr. potato head. Tona has a potato head tou, with parts he can use

> one stretchy skin. Orifices can be added or sceales back. Body parts like teeth, bones, eyes, etc are positionned according to coordinates like points on a globle and how deep they are inset. parts can also be outside or inside him on a "gradient". Closer to 100% meaning near the center inside. Closer to 0% mean on the surface.

> He is maleable only when in deep sleep and hot. You need to put him to sleep and under a lamp or use a source of heat source like a hot water bag or hot pad. but as you stretch and shape him he starts waking up.

> he can sleep in any configuration and be awake in any configuration.

On new parts:

> slowly by themselves, and resorb by themselves. The cycle of comming and going parts will be a gameplay element you can learn to affect/control

On the first clay pictures:

> the first image i see are too irregular. The sweet spot we need to target is closer the big sqeeze toys you can buy at dollar stores. A sort of middle ground between those filled with gel and those filled with starch.

On the shapes made after that, and on the half-open eye:

> Yes, that's it

> Good enough for now. We can tweak it later

What he chose among offered answers, and the contract that follows: [BODY.md](BODY.md) parts 1.2 and 2 to 8.

Decisions taken (all provisional):

1. **He is stored as what was done to him**: a list of soft strokes on a filled ball. Each keeps his volume and cannot push the skin through itself. Old strokes are put together so that he stays small to save.
2. **A hole is a patch of the one skin that goes inside**, never a gap in it. So it can be opened and sealed as often as one likes, and what is drawn beside it stays.
3. **Three first days**: slumped, upright, spread out. Their outlines are approved. In each the open eye, the sealed one, the slit, the odd tooth, the nail, the scar and the hair ended up elsewhere.
4. **Between gel and starch, in numbers**: a poke springs back within a third of a second and wobbles late; a long press leaves about half its dent, which fills in some ten seconds.
5. **The realistic view is called "3D realism" (« Réalisme 3D »)**, his own word for it. It shows him alone on the desk, and nothing is played there yet.
6. **It is drawn with WebGL2**, which every browser has, on phones too; the newest way (WebGPU) is still missing in some.
7. **Shaping, being hot, waking by being shaped, parts that come and go**: written down as rules with numbers to try (BODY.md part 5), none of it built. Sleep and inside out become two things there; today they are one.

## 56. What the desk still lacked as text, 2026-12-24

No new words of the owner. It is release W3 of [VIEWS.md](VIEWS.md) part 14.3, and serves what he asked for in part 51: one game in every view.

Decisions taken (all provisional):

1. **A night inside out is a whole night.** When a part of the day goes by while he is inside out, he is rested, however tired he was. Turning him gives the first half at once, as before.
2. **Damp hair comes undone half as fast again**, in every view: wash him, dry him a little, then brush. Dripping wet or dry it is as before.
3. **The station is the same in every view.** Changed anywhere, it is another one everywhere, and each has its words. In the room the needle still goes between two stations; whoever comes back finds it on the nearest one.
4. **How loud the radio is, is a taste like the volume**, not part of the game: a new game leaves it.
5. **The music is heard in every view**, in the text too: whoever turns the radio on hears it. With several views side by side one radio plays, that of the view in use.
6. **The jar of candies is one jar in every view.** A candy is given with a free hand, takes a quarter of what a spoonful does, and counts as feeding him, also for a story. In the other views the jar stays where it is and does not tip over.
7. **An empty jar stays empty** until "Reset › Scene", as in the room.

## 57. The five places, realistic, 2026-12-24

The owner's words:

> start building the 3D Realist Scenes in parallel

Decisions taken (all provisional), contract in [REALROOM.md](REALROOM.md):

1. **The scenes are the five places of the one bedroom**: desk, bed, window, rug by the door, wardrobe mirror. Same plan, things, places and colours as in the 3D, but as the real objects.
2. **Everything is code**: no photograph, model or texture file from anywhere.
3. **Light is worked out in the room itself**, with its bounces, when a place loads; a lamp that is switched changes it at once.
4. **The eye gets used to dark and bright**, so that midnight can be seen and noon does not blind, but night stays darker than day.
5. **The mirror shows no Toma**: the room, and a bank of fog without a shape, as in the 3D.
6. **Realistic hands come later.** The things are made so that they can be taken then.
7. **The eye minds the sun** at the desk, the window and the rug, as a photograph is exposed for the sunny part; not at the bed and the mirror, where no sun lies near him.
8. **The materials were judged on one corner of the desk** with a thing of each, by lamp and in the morning sun. It is for the workshop only: no player gets there.

## 58. Near him for fine work, 2026-12-24

The owner's words:

> When doing closeup work on gotchi, like cutting hair, brushing hair, drawing on him, the camera should be closer to him to make the interaction more precise and not be bothered by the rest of the scene.

Decisions taken (all provisional), contract in [ARCHITECTURE.md](ARCHITECTURE.md) §10.7:

1. **The room's own camera comes near**, by itself, as soon as a tool for fine work is over him. It is not a panel: he and everything on him go on.
2. **The tools are the brush, the comb, the scissors and the markers.** Tried and left in the wide view: the sponge and the towel (the hand lies over them, and they go to and fro to the basin) and the magnifying glass (it is a view from near itself).
3. **The picture never moves during a stroke.** A stroke that begins in the wide view is finished there.
4. **He is turned on his mat** when one goes around him, in eight steps; the camera stays before him.
5. **The rest of the room is dark and out of reach** meanwhile, and the other hand is out of the picture.
6. **From near a line is a third as wide, and a snip takes a lock or two.** The brush and the comb still work on a whole patch of hair.
7. **Step back** (a button, or Esc) goes back with the tool still in the hand. It comes near again when the tool leaves him and comes back. A switch in the rendering menu puts all of it off.

## 59. Hair: grow, shave, cream, 2026-12-24

The owner, verbatim:

> A button to grow hair, shave them or add hair cream to ass growth spots, as the next feature.

Read as: hair cream to add growth spots, that is, new places where hair grows.

Decisions taken (all provisional):

1. **One button, "Hair", three entries**, and a small one that gives him back his own hair.
2. **Grow is a press, not a tool.** Four presses take him from the length he has today to three times as long. That is the end: the button says "As long as it gets".
3. **Long hair may cover part of his larger eye, never the smaller one.** He always looks out.
4. **Hair by itself grows back to its first length only.** What was grown longer stays until it is cut.
5. **The razor and the tube live nowhere.** They come into the hand from the menu and are gone when put away. They are not among the things of the room, and nothing is cluttered by them.
6. **The razor leaves stubble**, only where it goes. He holds very still while it is in his hair, and it tickles where there is none. It never hurts him.
7. **A dab of cream is cold, and takes a few seconds.** Rubbed, it goes faster. A new patch is small and short at first. Beside a patch the cream makes it larger, inside it thicker.
8. **Not in his eyes, not in his mouth**, and twelve patches are the most.
9. **The three patches he is born with are as they were**, to the pixel.
10. In French the button is « Cheveux ».
11. **The camera comes near with the razor and with the tube**, as with the scissors (§58). They do the same from near as from afar. Escape first steps back, then puts the tool away.

## 60. Gotchii seen in 3D realism, 2026-12-24

No new words of the owner: it is what he asked for in part 55, on the site for the first time.

Decisions taken (all provisional), contract in [BODY.md](BODY.md) part 7:

1. **The three first days are all there**, for the owner to choose from (one of them first, the others in a menu: part 63). The choice changes this view alone.
2. **Three lights**: the desk lamp, daylight, a lamp behind him. The lamp stands low on the side, so that pores and folds show.
3. **The view only looks.** What is done to him in the other views shows here: dirt, water, tangles, tiredness, inside out. A poke or a press here squeezes him and has no part in the game.
4. **The way Toma sees is laid over it at two fifths**, so that skin keeps the colours that the view was made for. Full colour is one key away (V), as everywhere.
5. **He looks at the pointer now and then**, and mostly elsewhere: nothing says whether he notices.
6. **He lies on the desk with more than half of his width**, as a soft toy that gives way, and goes round over it. His approved outline above that is as it was.
7. **His hair is sparse**, turns out of a whorl and lets the skin show through; on fair skin it is a light brown. **The slit has round corners and a line that is not ruled.**
8. **Upright keeps his lean and the mild hollow at his side**, since that is the shape the owner approved. A fresh pair of eyes would fill the hollow, for it can be read as a waist under a head: that would be a new shape and waits for his word.

## 61. The bar on a phone, and the tasks out of the way, 2026-12-24

The owner's words:

> quick fixes: When on mobile, all the buttons take up too much space. reorganize the toolbar to only take the top of the screen. And the tasks to do should collapse back into a smaller footpring or in the toolbar when interacting with the scene to prevent blocking the view

Decisions taken (all provisional):

1. **One row at the top**: the hand that is on, the place, the two arrows to look aside, "Think aloud", the tasks, and "More" ("Plus"). The rest is in a drawer under "More". A larger window keeps the bar it had.
2. **What is used while playing is in the row**, what is set once in a while is in the drawer: the hour, the vision, the language, the pixels, the forearms, the sound, the skin, the hair, the rendering, starting over and the views.
3. **The tasks fold at the first press on the room, at every size**, into a button with their count. They come back by that button, and once by themselves when the story is resolved. A task done lights the button for a moment.
4. **Two things stay low**: what Toma says, and the button of the thing in his hands, which is under the thumb there. On a phone a press on the room shuts the open window of what he says.

## 62. Gotchii in his realistic room, 2026-12-24

The owner's words, of the scenes and of how they come to the site:

> start building the 3D Realist Scenes in parallel

> remember to release what you finish at every new features. Its a prototype, not a released app with users

Decisions taken (all provisional), contract in [REALROOM.md](REALROOM.md) part 2.1:

1. **The view opens in the room**, at the place where the game has him, in the light that is there: the hour, the lamp, the bulb. The simple desk with its three lights stays one press away, on the button that was the light's.
2. **A place comes in when it works**, not when it is finished.
3. **Going to another place is the same deed as in every view**, so all views go along. It is the only thing that this view does in the game.
4. **A device for which the room is too much** gets the simple desk, and says so.

## 63. One Gotchii first in 3D realism, 2026-12-24

The owner's words:

> I now have a kid that is starting to play with the game. I would like you to add a 3D realism gotchi configuration that is similar, or the same as the first one we have in the pixel 3d render. By default, show this one. And put the jumbled one under a menu.

A few minutes later, which goes before the first:

> the slumped config is a better default middle ground

Decisions taken (all provisional), contract in [BODY.md](BODY.md) part 7.2:

1. **He opens as Slumped for everybody**, also where another was chosen while the three buttons were there to be tried. What is chosen from now on is kept.
2. **The others are behind one button, "Other shapes" (« Autres formes »)**, and a choice closes the menu. The one like the pixel Gotchii is the second there, after Slumped.
3. **The keys 1, 2 and 3 go on working** without the menu, and 4 is the round one.
4. **"Round" (« Rond »)** is that one: the outline, eyes, mouth, tooth and hair of the pixel 3D, by its own numbers, in real skin and hair (BODY.md part 2.6). A child plays with him, so he is healthy: no scar, nail, bone or tooth out of place, clean eyes, no red edges.

## 64. Water tattoos for kids, 2026-12-24

The owner's words:

> lets design a bunch of kids tattoos, the kind that you apply to the skin with water and peeling it out. You get random tatoos from a tatoo collection folder. multiple pages. you decide where to put them in close up mode. cleaning him removes the tatoo.  queue this for after the realist 3d. tatoos have a realist and 2d pixel version. start with the realist ones. a choice of 24 tatoos. multiple at once allowed.

Decisions taken (all provisional), contract in [TATTOOS.md](TATTOOS.md):

1. **24 designs of our own**, one hand and one set of inks for all, each with a joke; four pages of six: beasts, space, tough, odd and sweet. The skull and the dagger are cartoons, no blood.
2. **The folder is the game's, not a view's.** Six different ones in a new game, a pack of three different ones for each day of the game that had none yet. Turning the calendar back and forth gives nothing twice, turning it on to a day that was not there yet does bring a pack; days that nobody played bring nothing afterwards.
3. **Doubles are kept and counted.** What one does not have is a grey outline with its name.
4. **Starting over leaves the folder as it is**: it is a collection. Only a new game has a new one.
5. **The folder lies over the picture of 3D realism**, behind the button "Tattoos" (« Tatouages »). The other views do not show it yet.
6. **On him with water, one thing at a time**: where it goes, rub it wet, pull the paper off. Each step has a moving picture, so that nobody has to read. The sponge is the pointer. Through the paper one sees the picture the right way round, as it will be on him.
7. **The tattoo leaves its pocket when the paper is off.** Until then ✕ puts it back.
8. **Who does it well gets a whole one**: at nine tenths wet the paper drinks the rest. Dry holes come only to who pulls it off early, rags only to who tears it off with a jerk. A spoiled one counts too, and washes off.
9. **What glows needs no charging**: at night, with the lamps off, the moon and the ghost shine. Foil and glitter move their light when one goes round him.
10. **Hair keeps the paper off him**: on his hair a tattoo holds only between the hairs. In this view he always has his usual hair, so shaving does not help there yet.
11. **Washing takes it off in any view**, three or four times over him, in the pixel 3D only where the sponge rubs; water alone and the days only make it dull. Starting over leaves those on him where they are. At most 24 at once.

## 65. Turning Gotchii round, 2026-12-24

The owner's words:

> after that, ability to turn Gotchii on it axis to allow grooming and examination of 360 degree

Decisions taken (all provisional), contract in [ARCHITECTURE.md](ARCHITECTURE.md) part 10.7:

1. **He is turned on his mat, any angle**, by two round arrows beside him: a tap is a step, holding goes on. The keys ← and → do the same.
2. **A loupe beside him brings the player near with empty hands**, to look at every side of him, poke and stroke him. A tool can come and go meanwhile.
3. **Left is left**: the left arrow takes his face to the left of the picture. Before, it was the player who went round him to the left.
4. **One press on his face brings it back.**
5. **Dragging beside him turns him too**, and he swings on a little. On him everything stays as it was: a press pokes, strokes or works. The empty room around him did nothing before, so nothing is lost.
6. **He stays as he was turned** while one goes on grooming, also from farther away. When the spoon comes, or he is taken up, he turns his face round himself.
7. **From behind he makes a small sound now and then**, and tries to look round.

## 66. Hair removal cream, 2026-12-24

The owner's words:

> add another hair cream but for epilation, it removes hair from a spot and does not grow anymore.
>
> after that, ability to turn Gotchii on it axis to allow grooming and examination of 360 degree

Decisions taken on the first sentence (all provisional), contract in [ARCHITECTURE.md](ARCHITECTURE.md) 9.12:

1. **A second tube beside the first**, used in the same way, blue where the hair cream is rose. In the menu each has its colours before its name.
2. **A dab makes a spot of 12 degrees bald**, as wide as the razor reaches: three to six dabs for each of the patches he is born with.
3. **For good means against everything that grows**, the hair cream too, which says so in words. Only what the player asks for by name brings it back: "His own hair back" and Reset › Gotchii.
4. **It is cold and it tickles; it never hurts.** Nothing of it makes him dirty.
5. **On bare skin it works in advance.** Not on his eyes, not on his mouth.

## 67. The game as an app, 2026-12-24

The owner's words:

> Add the PWA metadata to the app. high priority. and add a relevant icon

Decisions taken (all provisional):

1. **The icon is Gotchii's face** as the pixel 3D has it, drawn on a grid of 64 before the violet wall of the bedroom.
2. **On the home screen it is called Gotchii**; the whole name stays in the title and in the manifest.
3. **Metadata only, no service worker**: nothing is kept for playing without a network, and nothing stands between an open game and the next release.

## 68. Put to bed, in every view, 2026-12-24

From the owner's plan for one game with several views side by side (part 51). Provisional, until he says otherwise:

- "Tuck him in" can be played from its first line to its end by typing or by buttons, like in the room: the lamp, the bed, the blanket around him, one end after the other.
- Taken to another place he leaves the blanket behind, where he sat.
- Inside out nothing can be tucked in: the blanket goes over all of the ball.
- The lamp on the nightstand belongs to the game now, not to the settings: it is as it was left in every view, and Start over lights it.

## 69. Speed of the realistic places, 2026-12-24

Asked for the places in 3D realism: the first one under 3 s, a change under 1.5 s, back at the last one at once, and no black page while one waits.

Decisions taken (all provisional):

1. **The last places stay as they were**, two of them on a computer, one on a phone.
2. **The first picture has a quicker light**, nearly the same; in the next half minute it gets as fine as before, without anything to be seen of it.
3. **While one waits the old picture stays, darker**, with the words over it. At the very first there is a plain warm brown.
4. **A picture that was made simpler comes back by itself**: tried after ten seconds without a late picture, and four times later each time that it did not hold. Nothing is said about it, only when it gets simpler.

## 70. Bald in every view, 2026-12-24

Follows from the owner's hair removal cream (part 66) and his one game with several views (part 51). Provisional, until he says otherwise:

- When not one hair is left on Gotchii, every view knows it: the text says so and he seems rather proud of it, from above and on the device his head shines.
- Brushing him then is a deed like any other. There is nothing to brush, he purrs all the same, and a story that wants him brushed goes on.
- Starting over does not give him his hair back; "His own hair back" and Reset › Gotchii do.

## 71. What keeps him company at the bed, in every view, 2026-12-24

From the owner's plan for one game with several views side by side (part 51). Provisional, until he says otherwise:

- In text too he can be given the hot-water bottle and the plush rabbit beside him, sit on the pillow, and hear the music box; the flashlight goes on and off.
- Where no seconds go by, the lullaby lasts for three more things that Toma does, and each makes him a little less tired. In the 3D it plays for as long as its spring.
- Taken along, he leaves all of it at the bed.
- The pillow is not carried in text: it takes both hands.

## 72. What looked worst at the realistic places, 2026-12-24

Repairs of the places in 3D realism after a hard look at them, one release each. Decisions taken (all provisional):

1. **In the sun the picture is made for him**: his skin keeps its colour, and what lies in the shade gets darker for it.
2. **In the window at night the room is a soft glow** and nothing in it can be made out; of what stands on the sill nothing is in the glass, as he is not. The town outside stays what one looks at.
3. **In the mirror he is seen in his own light**: the glass throws the lamps back on him, so his back has its colour, its hair and its dirt there.
4. **One goes all the way round him, at every place**, at nearly the same distance. What stands between fades away, walls and the leaf of the mirror too; its shadow stays. The front view of a place is as it was built, with things before him.
5. **A ladybird sleeps on the sill under the magnifying glass** (another where the glass lies on an upright screen): the glass shows what is too small to see, twice as large. In 3D realism only; it does nothing.

## 73. The pixel tattoos, 2026-12-24

The owner's words (the whole of it in part 64):

> tatoos have a realist and 2d pixel version. start with the realist ones.

Decisions taken (all provisional), contract in [TATTOOS.md](TATTOOS.md) part 7:

1. **Each is drawn anew by hand on 16 × 16 pixels**, from the same joke; what does not fit is left out (the rocket stands upright, the snail's window has four panes).
2. **They are seen on him in the pixel 3D**, where they were put on in 3D realism. They are put on in 3D realism alone.
3. **They lie in his skin**, in its light and in Toma's eyes, but a third brighter than their inks, so that one knows them by lamplight.
4. **With 24 on him the folder says so before one begins**, with a picture.

## 74. 3D realism begins low, 2026-12-24

The owner:

> The 3D realism should start on lower graphics setting to load on phones and tablets.
>
> Add a Graphics screen for the resolution and toggles for various costly rendering techniques. The default setting should be a lower ppi. And include 3 level of details for the models/mesh

> after adding the graphics settings, run the browser tests at lower graphic settings to keep the test/biild velocity

> a low setting should be more like 50k

(the last of the triangles of a whole picture: place, room, things and Gotchii together.)

Decisions taken (all provisional):

1. **Everybody begins at Low**, computers too: one spot to a CSS px, small textures, sharp-edged shadows, light that does not bounce, little hair.
2. **It never goes above what was chosen**, only below when pictures are late, and back.
3. **When something fails it tries once more simply, then the simple desk, then it says in words what went wrong**, short enough to be read out.
4. **A start that did not come to its picture makes the next one the lowest of all**, and says so.
5. **The Graphics screen** has a button of its own at the top right: Low, Medium, High, the resolution, model detail, textures, nine switches, "Adjust by itself", and "Back to Low". On a phone it covers the lower half, so that one sees on him what a switch does.

6. **At Low a whole place has at most 50 000 triangles**, whatever shape he has: the room, its things and he, with what is behind the camera. Of them he has up to 19 500, what lies round him 18 000 to 23 000, the room the rest.
7. **On a first visit the place is shown before it is finished**: he and everything in it stand there after half the time, things without their pattern and glass not at all, and the rest comes in the next seconds. A bar under the words shows how far it is.

## 75. Only the hands, 2026-12-24

The owner's words (22:15):

> Let's do some clean up: Remove the toggle and code for the forearms. we will only keep the hands

This replaces his toggle for the forearms (part 6, part 7.1) and the forearms in every later part, the view from above among them (part 52). Decisions taken (all provisional):

1. **In the pixel 3D** the hands look as they did with the toggle off, for every player, also one who had never switched it. Key B does nothing there now.
2. **From above** each hand ends just behind the wrist, in dots, and its shadow with it.
3. **On the device's screen** the hand came down on an arm from the top edge. It is a hand alone now, its outline broken off at the wrist.

## 76. He is put to bed from above, 2026-12-24

From the owner's words on the view from above (part 52). Provisional, until he says otherwise:

1. **The blanket goes round his head and leaves his face free**, with an end hanging down on each side. One hand can do it, or both.
2. **Each end is drawn in under his chin with one press on it.** When both are in, his lids come down to half.
3. **Curled up inside out, he is covered whole**, and there is nothing to tuck in.
4. **The blanket is green and white checks in this view too**, as the words say.
5. **The bottle and the rabbit** are laid beside him with one press, and he is warm and pinker by the bottle.
6. **One press on the pillow puts him on it**, one on its edge takes him off.
7. **The music box has its crank**: a press winds it, stops the tune, lets it go on. It plays the same lullaby as in the room.
8. **The flashlight shines ahead of the hand.** It never throws a shadow of anybody.

## 77. Tattoos put on in the pixel 3D, 2026-12-24

The owner's words are those of part 1 of [TATTOOS.md](TATTOOS.md): "You get random tatoos from a tatoo collection folder. multiple pages. you decide where to put them in close up mode."

Decisions taken (all provisional), contract in TATTOOS.md part 8:

1. **The folder is in the menu of his hair**, now "Hair and tattoos": where he is groomed, not one more button.
2. **The paper lies on him before it is pressed on**, white with the picture faintly through it, and follows the hand.
3. **A press lays it.** One can turn him and the paper until then.
4. **The sponge that wets it is the one of the desk**, but wet without the basin, and at every place: he can be tattooed in bed too.
5. **It is pulled off toward the hand**, from the far corner, so that the hand does not lie over what it uncovers.

## 78. A candy, and the pictures from above gone over, 2026-12-24

Decisions taken (all provisional):

1. **The jar from above is glass and shows the candies that are left.** One press on it gives Gotchii one.
2. **The hands are rounder**, with sinews, folds over the joints and a narrower wrist; nothing behind the wrist, as in part 75.
3. **The trunk has two old labels on its lid**, a mountain and a boat. They tell nothing about Toma.

## 79. Tattoos in the flat views, 2026-12-24

The owner's words are those of part 1 of [TATTOOS.md](TATTOOS.md): "tatoos have a realist and 2d pixel version."

Decisions taken (all provisional), contract in TATTOOS.md part 9:

1. **The views from above, LCD and told show what he wears**; one puts tattoos on in the two 3D views.
2. **They lie flat and whole on the small pictures**, wherever round him they are, as long as that is his front.
3. **On the device each has a small drawing of its own**, nine dots wide: made smaller by a rule, none could be told from another.
4. **The text describes what is on the paper**, for who has no picture, and says goodbye by name to one that is washed off. Left and right are the player's.
5. **Inside out, his tattoos are where only he can see them**: from above and on the device they are gone until he is turned back.

## 80. PlayCanvas as a second engine, 2026-12-24

The owner: "I'm surprised that you are still using three js. I had asked at the start of the project to use PlayCanvas, the engine used in the Infinite Side Quest game. Can you validate this decision for both 3D modes and then create this alternate renderer."

Decisions taken (all provisional), contract in ARCHITECTURE §5.1:

1. **PlayCanvas draws both 3D views** when the address says `engine=playcanvas`. three.js stays the default until it was tried on a real phone.
2. **The rooms and things go on being described with three.js's data classes**, so everything is written once. PlayCanvas does all the drawing; its own lights and shadows are not used, because they cannot make this picture.
3. **A player chooses the engine for both views at once**, in the menu "Rendering" of the room and in the Graphics screen of 3D realism. The page is loaded again then: only a page that begins with an engine has nothing of the other one.
4. **Where PlayCanvas cannot draw, three.js does, at once**, and one line says so. It is tried again when the player chooses it again, or in a new tab.

## 81. His condition: by what happens to him, not by time, 2026-12-24

The owner, 2026-12-24, 23:45:

> Completely remove the game mechanic that worsens gotchia condition as time passes.
>
> The worstening will be trigerred by events or storyline, not by passing time.
>
> add a toggle or selector in the menus to set the current physical condition (instead of time)

Decisions taken (all provisional):

1. **No passing of time makes him hungrier, dirtier, more tangled or more tired**: not seconds, not a period, not the end of an act, not a chosen hour or day, not time away. There is no switch for it.
2. **A story still makes him worse where it says so**, and so does what is done to him: a marker, cut hair that falls on him, a game, a hot-water bottle held against him too long.
3. **What is no worsening goes on with time**: a wet skin dries, he rests inside out and a little tucked in, cut hair grows back.
4. **The way his hair was done stays** until something undoes it (part of the comb, above). Cut hair beside him no longer makes him dirtier while it lies there.
5. **"Let time pass" is gone from the bar.** In words "Wait a few hours" is still there, and moves the clock alone; so does the crank of the device.
6. **The selector is called "Gotchii's condition"** (« État de Gotchii »). It has four steps for all of him: "Well cared for", "A little neglected", "Neglected", "In a sorry state" (« Bien soigné », « Un peu négligé », « Négligé », « Dans un sale état »);
   below them hunger, dirt, tangles and fatigue one by one: none, some, a lot. The step he is at is marked, none when he is between two.
7. **In the pixel 3D it is a button of its own beside the time**, a heart, with the key E; in the told view, from above and on the device it is in the menu "Views". 3D realism shows nothing of his condition and has none.
8. **"Neglected" is dirtier and more tangled than it is hungry and tired**, so that each step looks different in every view.
9. **It works during a story too.** A task that is done stays done; the next ones ask of him what they always did.

## 82. What is so of him is the game's, in every view, 2026-12-25

The owner, 2026-12-25, 00:15:

> Yea, make sure that things like the state of his hair has a way to be in the shared state even if they are rendered differently or not even rendered everywhere. Also, as the game improves how we keep the gameplay equivalent between views, there will be less and less of this state data that is used in only one view. For example, the rendering of the pixel vs realism 3d views might not share the same model, but they will soon have to.

Decisions taken (all provisional), contract in VIEWS.md parts 6.3 and 6.4:

1. **His hair is kept where his tattoos are**: which patches, how long each lock is, where he is bald, how it is combed. The pixel 3D draws from it and keeps nothing of it for itself.
2. **As long as nobody has done anything to his hair, each of the shapes of 3D realism keeps the hair it has**: those shapes are approved. From the first cut or combing on, his patches are where the game has them, on whichever shape, with that shape's own kind of hair; "His own hair back" gives the shape its own again.
3. **Water, knots and the brush undo a style whatever view they happen in.** Washing him in words does it too.
4. **The text knows what is plain to see**: bald, bald in places, shaved, shaved in places, cut short, long, and how it is combed.
5. **What he wears goes with him in every view**: the wool hat, on right or down over his eyes, and the big sock. In the sock nothing reaches him: he has to be taken out of it to be washed, dried, brushed or fed, in words too. Under the hat over his
   eyes he sleeps, and in the sock inside out he sleeps deeper, whatever view is shown.
6. **What is drawn on him with a marker is on him in the views that can draw it**, and any sponge takes it off: that of the 3D where it goes, that of the other views all over, clean after two washes.
7. **How warm he is, is a number of the game**, which the bottle, the blanket and the sock work on in every view; the text says "still warm" when the bottle is gone and he is not cold yet.
8. **There is no scarf**: what there is to wear is the hat and the sock.
9. **Whatever a hand can take lies in every view where it is**, and is taken, carried and put down in each of them; what it does comes view by view after that.
10. **What a tool does by the second in the hands of the pixel 3D is one deed in the other views**, with about the same outcome. A drawing made there is always Gotchii's face on the paper and a star on him; which marker is open, how the comb combs, whether the
    fan runs and what is drawn are the same everywhere.
11. **A photo is one thing for every view**: twelve at most, kept with their pictures by the game, and no reset takes one away. Taken where there is no lens, it is a plain picture of Gotchii, drawn so that nobody can take him for Toma: flat, two unlike eyes, one tooth.
12. **The basin, the bowl, the jar and the pillow are carried in every view**, each in one hand, though the 3D takes some of them with two: so both can go along, or one of them and a sponge. From above a press on the jar still gives a candy and one on the pillow still seats him; the action button takes them.
13. **The geranium lives in the game**, by its clock, whichever view is open: dry after three days, watered with the mister, in flower after some days with water. Looking away does it no harm, as before; only the clock counts.
14. **The small TV is on or off for the whole game**, switched with a free hand by the rug. The game against him in its console, and its score, stay in the pixel 3D: nothing of a match is kept there either once it is over.
15. **The fog on the window and the drawing in it are one glass for all views.** It dries by the clock in about five minutes, also while nobody looks. Words and the view from above fog all of the glass at once and draw Gotchii's face; only the pixel 3D has a finger that draws anything.
16. **The weather is one for all views.** The rain and the storm of the menu Sound in the pixel 3D make it; the other views show it and tell it, silently. Without them it is fair.
17. **The thermostat is the room's in every view**, a degree at a time in words. It still does nothing to Gotchii.
18. **What Toma puts down lies at the same point of the table in the pixel 3D and from above.** A screen without room for it there shows it on the nearest free squares and leaves the game as it is. What nobody has touched lies where each view has always had it.
19. **What lies in what is plain to see**, in words too: the sponge in the basin, the towel on Gotchii. What is in a thing that Toma carries comes along.
20. **The pillow stands or lies in every view**, and the fort comes of it by itself: the pillow up on its edge against him and the blanket over him. With an end of the blanket tucked in under his chin it is no fort.
21. **What comes out of his pocket is in his hand in every view**: the razor, the two creams, a water tattoo. Every view can put it away; only the pixel 3D takes it out, since it alone has something to do with it so far. A water tattoo in the hand of a saved game is back in the folder.
22. **Gotchii is picked up and put down in every view.** In the hand he is still at his place, held up over it; what can be done to him is done there too. He stays in the hand on the way to another place and after a reload. On the device, Do on him still strokes first; picking him up is the wheel of a hand, or Select.
23. **Cut hair is swept away in every view**, with one deed for the whole place and a free hand for it. A cut in words lets three tufts fall.
24. **The notes from under the door are read, and thrown away, in every view** where Toma is with them. Somebody still brings them only while the pixel 3D shows the rug. One that was thrown away and comes again is unread.
25. **Whether the daylight is let in belongs to the game**, and has no control yet, as before: only the address (`daylight=0`) and a story change it.

## 83. One body in the pixel 3D too, 2026-12-25

The owner, 2026-12-25, 00:25:

> i'd like you to build an attempt at replacing the model we use in the pixel 3d world with one that uses the same model at the realist one. We already have a reference configuration that matches the pixel model. The difference would be in the shaders and the polygon count. ask me questions to narrow down the specs. Is the polygon count dynamic in any way? how do you adjust it for various levels of complexity ?

His answers:

- **Skin**: "Smooth, pixel shading". No facets, a rounder body with better eyelids and mouth, about 10 000 to 15 000 triangles for the skin, still with the pixel colours and dots.
- **Hair**: "Realistic hair, fewer". The hairs of the realistic model, thicker and far fewer, in pixel shading; the hair tools are adapted. (A release of its own.)
- **Movement**: "Soft squeeze toy". The softer, slower material of the realistic model, between gel and starch, the same feel in both 3D views.
- **Shapes**: "Round. to me, The other shapes are just examples of different configurations of the same configurable system ... am I wrong ?" He is right: a shape is a recipe (BODY.md part 2), and the pixel 3D takes any.

Decisions taken (all provisional), contract in BODY.md part 7.7:

1. **It is an attempt beside the old one**: the menu "Rendering" has "Gotchii in the pixel 3D: As before / Shared model". "As before" stays the default until the owner has played the other one. A change loads the page again.
2. **How many triangles he has is chosen, not automatic**: low, medium, high, for a skin of 4 000, 12 000 or 30 000; medium is the default. They are shared out over him, finer at lids and lips. The menu says how many he has now, hair and all.
3. **His stains, his marker drawings and his tattoos stay as sharp at every one of these**: they do not depend on the triangles.
4. **His lids and the way his eyes move are those he had**, over the round eye of the shared model.
5. **His mouth opens less wide than before**: as wide as the skin round it leaves room for.
6. **Inside out he is smooth and soft too**, from the same model, with the knot and the folds he had. His mouth is only a seam there.
7. **His hair is that of the realistic model with few and thick strands**: 270 at medium as he is born, darker and denser than a newborn's, in the same three tufts, so that he is the same Gotchii from across the room. The level of detail says how many. Every tool and every style works on it as on the other. Long hair falls to both sides of the larger eye, and may cover half of it.
8. **Any other recipe is cared for as the round one is**: the hand reaches him to his real edge, the spoon finds a mouth wherever it is, and the blanket is as large as he is. The hole of the sock stays where the face of the round one is.

## 84. A bare stage to edit him on, 2026-12-25

The owner, 2026-12-25, 00:40:

> I'd like to have a bare editor stage where I have access to all the UI controls to change the configuration of Gotchii in real-time. ask me questions to narrow it down

What he chose among offered answers:

- **The controls**: "Sliders and direct handles": a panel with every setting, and one can click a part to select it, drag it, turn it. The sliders first, the handles in the release after.
- **The picture**: "Both, side by side": the realistic and the pixel version next to each other, or one of them alone with a switch; the pixel half once the pixel 3D uses the shared model.
- **A configuration that he likes**: "Save under a name", a list of his own beside Slumped, Round, Upright and Spread out; and "Use it in the game": the edited one becomes the one of the game, in every view that can draw him. Export and import were offered and not chosen: they are left out.
- **Also under control**: "Condition and mood" (hunger, dirt, tangled hair, tiredness, wet, asleep, inside out), "Movement feel" (how soft, slow and wobbly the material is, and a button to poke him), "Light and background" (lamp, daylight, from behind, plain colours, skin tone), "Detail and graphics" (polygon count, number of hairs, texture size, wireframe, time per picture).
- Of the shapes: "just examples of different configurations of the same configurable system".

Decisions taken (all provisional), contract in VIEWS.md part 16 (editor):

1. **It is a view like the others**, last in the menu "Views", "Editor" (« Éditeur »). Him alone on a plain ground; the panel is at the right, on a phone it is the lower half, and he stays in sight.
2. **Nothing that is done here touches the game before "Use it in the game"** is pressed. Then 3D realism shows him at once, and the pixel 3D when its "Shared model" is on. "Put the former one back" goes back, up to three times, and then every view has its own again. Reset never changes it. What was done to his hair in the game stays on the patches that are still there.
3. **Every row has a slider, a number, and the name that the field has in the recipe, small**; an arrow gives back what it was in the one he was begun from.
4. **"Taller", "Wider", "Deeper", "Leans" and "Twisted" are each one stroke** over all of him, seen in the list of strokes with the others.
5. **While a slider moves he follows it** (part 86). What pushes one part into another is said, and he goes back to the last that was good. Where a lid folds over the skin beside it, that is said too, and he stays so: on a round one with large eyes nearly every pull does it.
6. **A saved one is deleted only after a question.** What is being edited is there again after a reload.
7. **How soft, slow and wobbly he is belongs to him**: it is saved with his name and used in the game with him, in both 3D views. His condition, the light, the background, the tone and the detail are only how one looks at him here: they are kept in the browser, and never go into the game.
8. **Hunger** colours his skin in the editor as in the pixel 3D; 3D realism in the game does not show hunger.
9. **What cannot be changed there**: the ink that a recipe can have on the skin (`marks`; the tattoos of the game are another thing) and strokes that were melted together (`cast`), which happens from the 49th on.

## 85. A museum and a zoo, 2026-12-25

> also, queue work for a zoo and a museum for game objects (zoo and museum in game dev lingo. The museum show all objects in a row on a sort of infinite table. And the zoo is a series of thematic stages that showcase object combinations with gotchii so that you can play with and test without being bothered by other objects or a busy context/scene. accessible through the menua

The museum is built, in the pixel 3D and by a switch in 3D realism (VIEWS.md part 16, museum), and so is the zoo (part 16, zoo). Decisions taken (all provisional):

1. **Two entries at the end of the menu "Views"**: "Museum" (« Musée ») and "Zoo".
2. **Bare**: a table, even light, nobody there, no story and no passing event.
3. **Nothing done there touches the saved game.** It has a game of its own in memory that is gone on leaving.
4. **The game's own objects and hands**, never copies, and the list is the game's own: a new object is there by itself.
5. **One row, by theme**, with a sign for each theme and a card for each object; after the last one comes the first.
6. **First one looks** (turn it, come nearer, see its states), and the hands come with "Take it".
7. **In the zoo the hands are there from the start**: it is to play with. A stage has what is of one kind (washing, light and shadow, …) and nothing else, a list says what can be tried, and a tick what has happened, so that one sees what is still untested.
8. **"Start again" goes back at once**, and what was added by hand is gone with it.

## 86. A change of his body is instant, 2026-12-25

The owner, 2026-12-25, about "Rebuilding him after a change", a line in the plan for the editor:

> Lets talk about what you said : "Rebuilding him after a change". I find this to be a very suspicious fact... which hints at technical choices you might have made that are less than ideal. I would have expected all changes to be instanteneous and not really require any long rebuild times life 1 our 2 second ... what is it that requires "rebuilding" ?

Asked whether changes of his body become instant before the handles in the picture are built:

> yes. instant first

What follows (provisional), contract in BODY.md part 3.7:

1. **A changed recipe is in the next picture**, as fine as he is: no coarse one that is swapped for a fine one.
2. **In the game the same**: what will shape him by hand goes the same way.
3. **What may come a moment later, softly**: how thick he is for light that goes through him, the shade under him and in his folds.
4. **Hairs stay the same hairs**: they go along with the skin; only what is changed about the hair itself grows again.
5. **At Medium and High he keeps up at 30 pictures a second or more**, in 3D realism and in the pixel 3D, and is never coarser while he is dragged. The graphics card works out his skin (BODY.md part 3.8).
6. **One picture behind the hand, when pictures come late**: while a drag goes on and its pictures are more than 25 ms apart, the editor shows what was asked one picture ago, so that the card and the page work side by side. That made about 21 a second into 30 at High with both renderings. The first change, the last one, and all of it where it is quick enough, are in the next picture. To be changed if he would rather have it the other way round.

## 87. Hands on him in the editor, 2026-12-25

Of part 84: "Sliders and direct handles", and "one can click a part to select it, drag it, turn it". Decisions taken (all provisional), contract in VIEWS.md part 16 (editor):

1. **A click chooses, a drag moves.** With a mouse one drag does both; a finger takes only the part that is chosen already, so that one can go round him from wherever one begins.
2. **The part stays under the hand**, on his skin; beside him it goes along his edge. Another part in its way is not pushed: it slides round that.
3. **The ring round a part turns it**; Delete takes it away, Alt with a drag leaves a copy behind. On a phone both are buttons of the panel.
4. **Whatever a hand does is one step back**, and the panel shows it while it is done. What is chosen in the panel is marked on him, and he turns until it is seen.
5. **Two knobs beside the ring**: to the lower right his part grows with the way from its middle, to the lower left down is deeper, by as much as the hand goes. What can only lie on the skin (a mouth, an opening, a scar) has no depth.
6. **Three tools for his bare skin**, in a bar under the picture: "Pull", "Press" and "Turn", as in the list of strokes; "Choose" is without one. One drag is one stroke, from where the hand took him, and joins that list. Pull: the skin stays under the hand. Press: down presses in, up draws out. Turn: to the right is with the clock.
7. **The line round the hand** is where a stroke does half of what it does in its middle. The wheel over him makes it larger or smaller, or "−" and "+" in the bar. Beside him the wheel comes nearer as before, and a drag goes round him.
8. **While a hand holds him the picture does not move**; when it lets go it is laid round him as he is then.
9. **Both renderings beside each other** (part 84: "Both, side by side") from the start, with a switch: "Both", "3D realism", "Pixel 3D". They turn together, and a hand on either works on both. On an upright phone the realistic one is above.
10. **The pixel one has its own light** for each of the three, and the ground in the colour that was chosen. "Asleep" does not show on it: in the pixel 3D he sleeps inside out.
11. **The pixel one has the hair of the recipe here**, in its own thick strands. In the game the pixel 3D keeps the hair that the game knows (`state.hair`), whoever he is.
