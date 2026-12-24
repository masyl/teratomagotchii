# Conditions

What Toma and Gotchii live with, and how it shows in the game. The owner's words, spoken on
2026-12-23, with what follows for the story language ([STORY.md](STORY.md), [CAST.md](CAST.md)).
Nothing here is built.

## 1. Gotchii is Toma

> Gotchii is an extension or a reflection of Toma. Being a teratoma, it is genetically the same, and
> having been removed from him as the beginning of the story through like a life-threatening growth
> that had to be removed from him. [...] it makes sense that they share a lot of their condition in
> terms of health. For example, if Toma has a problem of eczema and skin rashes, it just makes sense
> that Gotchii has similar conditions.

> people that live with a lot of disabilities and health conditions often have a challenge to
> maintain a healthy relationship with themselves and keep the care that they need [...] Gotchii
> becomes a manifestation of himself in front of him, meaning that we can address questions of
> difficulty with health without having the protagonist being the one that we show on screen.

Caring for Gotchii is Toma caring for himself, seen from outside. This is the theme of the game.

## 1b. Two healths, each his own (a precision from the owner)

> While Gotchii is a visual manifestation, it's more of a symbolic mechanic. [...] Gotchii and Toma
> still both have their own health independent of each other's. They could often be in sync [...]
> but they could also sometimes not be in sync. And one would foreshadow what would happen to the
> other. Let's say if you have a cold, if you don't try to do preventive measures, Gotchii will get
> the cold. If Gotchii is puking [...] there's a good chance you're gonna get this if you don't
> start maybe wearing a mask or cleaning your hands

> it becomes sort of a dynamic where one affects the others, and the best situation is when both
> are healthy, and both address their condition as they appear

- Toma and Gotchii each have their own conditions. Often the same, not always.
- What one has, the other may catch at the next seam, unless something was done about it (a mask,
  washed hands). So what one has foretells the other, and prevention is play.
- The good state is both well, each condition seen to as it comes.

## 1c. Nothing is cured

> basically none of the conditions that he's going to have are going to be curable in any ways. They
> might just come and pass. [...] for gameplay purposes [...] he would not have all of them at the
> same time, but he potentially has all of them.

> by default, his vision is fairly bad and changing, meaning he just doesn't see the correct colors.
> And his vision might sometimes go a little bit blurry. [...] if he takes pills, it could affect his
> visions. If he puts in eye drops, it does help. But at some point, vision problems come back.

- A condition is never gone for good. Care eases it for a time; it comes back.
- So no story may end on a cure. An ending is "eased", "over for now", "he got through today".
- His sight is one of them, and the picture itself shows it: colours that are off, a blur that comes
  and goes; drops help for a while, pills change it.

## 2. Conditions come and go

> the game would cycle through different conditions that either Toma or Gotchii are experiencing
> during that day or during that act. And they could be fairly random. Meaning that a story could be
> agnostic to what health problems you have, or some stories could be dependent on you having a
> specific condition.

- A condition is on for an act or a day, and changes at the seams, like everything that happens to
  Gotchii (CAST.md part 8). It may come by chance: nobody caused it, as in life.
- A story may ignore the conditions of the day, or ask for one.

## 3. A condition changes how the game plays

> if you have tremors in your hand, it would be an interesting gameplay element to try to do tasks
> as you shake

> Toma had epileptic seizures, and he had to have [an operation that separates the two halves of the
> brain], so that Toma is actually what is called a split brain patient. This opens up the funny
> game mechanic where sometimes his left hand does not obey him; it has a mind of its own.

(The session's note: the operation that gives a split brain is a corpus callosotomy, which cuts the
bridge between the two halves; a hemispherectomy removes or disconnects one half. The hand that acts
by itself is known after it as the alien hand. The game already has a hand with a mind of its own:
the sock puppet, SCENES.md 4.3.)

## 4. On the screen: the opposite of power-ups

> in the typical game, as you progress, the screen or your HUD will show you the upgrades, the stats
> going up, the special powers you get. In the case of this game, it's a little bit silly. [...] what
> you see appear on screen would be probably indicators that you are currently having a health issue
> that affects your gameplay.

## 5. In the language (the session's sketch)

The code makes what a condition does (a hand that shakes, a hand that disobeys, a rash on his skin).
The story says who has it and when, and may ask for it:

```
Tremors is a Condition.
Split Brain is a Condition.

Shaky Morning
    when { Toma ends the Day. }
    then { Toma has Tremors. Gotchii has Tremors. }

The Soup
    is a Line, has Text "Soup. With these hands. Great."
    when { Toma has Tremors. Bowl is on the Desk. }
```

## 6. A condition is a detour, never a difficulty (decided by the owner)

> I don't think that the tremor or the hand that does not obey what you want would actually make the
> game more difficult. But it could be more of a funny or an interesting detour. Let's say if you
> have tremors, whenever you pick an object, it could randomly drop to the table. [...] But it's not
> really of any real consequence. Because you'd have the time to finish the task anyway. It's not a
> game about pressure or having dexterity.

> if a player is playing the game through even a screen reader, he could simply be informed that he
> has dropped the brush and he has to pick it up again.

- A condition never asks for skill or speed, and never makes a task fail. It adds an event: the
  brush drops, pick it up again.
- What a condition does is an event that can be told in words, not a wobble to fight with the hand.

## 7. Playable without sight (a rule of the whole game)

> The extreme to which the accessibility of the game will have to be maintained goes far in my mind.
> Meaning that if somebody is blind, I would like them to also be able to play the game.

- Everything that happens must be sayable in a sentence, and everything the player can do must be
  reachable without seeing or pointing.
- The story language already works that way (the session's note): the world is sentences
  (`Toma holds the Brush.`), what happens is a sentence for a moment (`Brush lands.`), what Toma can
  say is a list of lines, a story's progress is its beats. A screen reader can be given exactly that
  text, in the player's language. What is missing is on the side of the hands: taking, using and
  putting down by keys or by a list, which the main track would build.

How catching one from the other would be written:

```
He Catches My Cold
    when { Toma ends the Act. Toma has a Cold. Toma does not wear the Mask. }
    then { Gotchii has a Cold. }

Drops Wear Off
    when { Toma ends the Day. }
    then { Toma has Blurry Sight. }
```
