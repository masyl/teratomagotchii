# The cast

Who is around Toma and Gotchii, and how the game lets them in. The owner's words, spoken on
2026-12-23, with what follows from them for the story language ([STORY.md](STORY.md)). Nothing here
is built unless it says so. (Kept in a file of its own while part 9 of STORY.md is being built.)

## 1. Never seen

> I want to keep the gameplay loop around the relationship between Gotchii and Toma. [...] it would
> be an interesting challenge and maybe an interesting concept that we never really see the other
> cast members in the flesh, meaning that we would never see them animated. Or at least never their
> actual faces. [...] instead, we could maybe see photos in some situations, and interaction with
> these other cast members would always be indirect.

> if we take his mom, we could potentially hear her walking around the house. We could maybe
> sometimes interact with her as she opens the door of the room to say a few things or hand out
> stuff, but we would actually never see her. All we would see is maybe the door opening slightly or
> the light of the rest of the house coming in [...] and then hearing her voice.

- Nobody but Toma (his hands) and Gotchii is ever drawn alive. No face, no animated body.
- The others reach him indirectly: steps in the house, the door ajar and the light of the house
  coming in, a voice, a thing handed in or left, a note, a photo.
- The room already has some of it: the footsteps that stop at the door, the note that slides under,
  the ball that comes back (SCENES.md 5.2).

## 2. Their voices

> the voices of the other characters would always be that sort of chittering like we have in Animal
> Crossing or in the voice of the adults in Charlie Brown. So basically, sounds we do not have to
> translate in any ways. We can handle the translation of all the stories in a very cheap manner,
> but I don't see myself doing recordings for all these stories. It would [make] the cost of
> producing stories way too high.

- A voice is a sound of the game, made by it like every other sound (no recording, no audio file):
  a babble with the rhythm of speech, the same in every language.
- What they say is read and fully understood (decided by the owner): the words are on the screen,
  as text; the chatter only says who is talking and makes it feel alive.

> every cast member have their words really well understood. It's just a device to signify [...]
> who is talking, and create some sort of noise to make the thing feel more natural.

> We could generate something interesting in terms of a chit chat generator [...] we can generate
> different voices according to a whole slew of parameters that you play with to change the pace
> and type of chatter that comes out of one character or the other. So that we get an infinite
> permutation of how they speak.

- So a voice is a handful of numbers given to a chatter generator, and those numbers are facts of
  the cast member, set in the story text: `Mom has Pitch 0.3, has Pace 0.5, has Roughness 0.2.`
  A new voice is a new line of text.
- So a story costs its text and nothing else, and translating it is translating text.
- Each cast member has a voice of their own to be told apart by (how high, how fast, how rough).

## 3. A cast member costs little, and may pass

> This also lowers the barrier of having temporary cast members created for story purposes and then
> discarding them. The cost of having a new character is just essentially storylines and a few
> images. And then we can move on.

A cast member is text, a voice and a few pictures. One may be made for a single story and never
come back.

## 4. They come through his things

> like 99% of the time [...] through the typical means used by somebody who is stuck in his bedroom
> almost all of the time [...] his computer, his phone, messages, [...] receiving letters. It could
> be through a CB. It could be through a radio, listening to radio hosts [...] you have your
> favorite podcast that you listen to. Well, that person becomes a character in the story.

> Even if the dialogue is not really interactive, you still can hear them. [...] some stories where
> you send a message to the podcast host, and in the next podcast episode, there's a mention of what
> you said. So that indirection means that a lot of the other cast members manifest themselves
> through the objects that he has access to, such as the radio, his phone

- The cast is met through props: the phone, the computer, letters, a CB, the radio, a podcast.
  The door (part 1) is the rare case.
- So a prop is also a channel: owning the radio is what lets its host into the story, which is the
  same idea as a short that needs the radio to be offered (STORY.md part 8).
- Some are only heard (a radio host). Some answer, later and indirectly: what Toma sends comes back
  in the next broadcast, the next letter.
- A reply that comes later is a thing the language already does: sending leaves a fact, and a rule
  of a later day reads it.

## 5. In the language (the session's sketch)

`<Anyone> says "text".` exists already (STORY.md part 5). What is to add is who they are and how
they sound, and the few indirect ways they act:

```
Mom is of the Cast, has Pitch 0.3, has Pace 0.5, has Roughness 0.2.

Supper
    when { Clock has Period "dusk". Toma is at the Desk. }
    then { Door is Ajar. Mom says "Supper is outside your door, love." Tray is at the Door. }
```

A cast member heard through a prop, and an answer that comes back another day:

```
Rex is of the Cast, has Pitch 0.7, has Pace 0.9, speaks through the Radio.

Write To Rex
    is a Line, has Text "I'm going to tell Rex about you."
    when { Radio is On. Toma has a Phone. }
    then { Toma wrote to Rex. }

Rex Answers
    when { Toma wrote to Rex. Radio is On. Clock has Period "evening". }
    then { Rex says "…and a listener writes that his pet turned itself inside out. Kid, same." }
```

## 6. Talking with them

> In many situation, the dialogue is actually like a normal dialogue. Let's say his mom comes in and
> she offers him [...] a batch of cookies, he can say yes, he'd like some. Or he's not hungry [...]
> and that would affect whether the cookies show up in the room or not.

> If it's a phone call, yes, that would actually use the same sort of dialogue mechanic. If it's an
> SMS message, then it's different in a way, but it still serve as a way to exchange dialogues, just
> not really in real time.

- Toma answers the cast with lines, the same way he talks to himself: the lines on offer are his
  possible replies, and what he picks has its effect in the world (the cookies are there, or not).
- At the door and on the phone, it is a conversation as it happens. By messages, it is the same
  exchange spread over time: he sends, the answer comes later.
- Nothing is typed, here as everywhere (STORY.md, "No writing asked of the player").

The language holds a conversation as it is: what a cast member says leaves a fact, and Toma's
replies are lines that wait for it.

```
Cookies
    when { Clock has Period "afternoon". Toma is at the Desk. }
    then { Door is Ajar. Mom says "I made cookies. Want some?" Mom offers Cookies. }

Yes Please
    is a Line, has Text "Yes! Leave them by the door?"
    when { Mom offers Cookies. }
    then { Mom says "They're still warm." Cookies are at the Door. Mom does not offer Cookies. }

Not Hungry
    is a Line, has Text "I'm not hungry."
    when { Mom offers Cookies. }
    then { Mom says "…All right, love." Mom does not offer Cookies. }
```

An offer waits as long as it takes (it follows from the rule of time below): the door stays ajar
and his mother waits until Toma answers. Saying nothing is an answer only when the player picks
it: a story that wants silence to be possible offers it as a line.

To settle: whether a message exchange shows on the phone's own close-up or in Toma's window.

## 7. Time does not hurry the player (a rule of the whole game)

> I hope that a lot of kids playing would be themselves dealing with handicap, meaning that their
> gameplay sessions might be slower because they use input devices, or they use text to speech, or
> they use different ways to look at the screen [...] So any kind of game mechanics that requires
> like time sensitive stuff, where the player needs to hurry, I would consider them to be very,
> very much optional.

> the only time limit that matters would be whether you have enough time in the day to go through
> the stories, but at some point, the stories have to expire because the next day is going to happen.

> each act happens during a moment of the day, but time does not really pass. If the act happens at
> 10:15 and there happens to be a clock in the room, it will be 10:15 until the story needs it to
> move along.

- During an act the game's time stands still. It moves when the story says so, and when the act
  ends.
- Nothing in a story waits on the player's speed: no countdown, no offer that lapses, no line that
  goes away because he was slow. A mechanic against the clock is an exception a story must ask for,
  and one a player can do without.
- Gotchii's condition does not worsen by itself with time (decided by the owner): "the initial
  mechanic of Gotchii's condition worsening was just shallow prototyping. I do believe that the
  actual condition of Gotchii should change only through either player actions or the story moving
  along."
- The one limit is the day itself: what was not played by its end is autoplayed (STORY.md part 8).

## 8. What happens to Gotchii between acts

> between acts we sort of randomize a little bit what could happen to Gotchii, or have some sort of
> cause and effect depending on what has happened in the previous sessions. Let's say you forgot to
> feed him during an act, Gotchii's hunger would rise, and if you don't feed him for a day, then he
> would go very hungry and impact his health. But the actual trigger is always transitioning between
> one act or the other, or one day or the other.

- His condition moves at the seams: when an act ends, when a day ends. Never while the player plays.
- What moves it is cause and effect from what was done or not done, and a little chance.
- These are rules of the world, in story text, so they can be read and tuned like the rest:

```
He Was Not Fed
    when { Toma ends the Act. Gotchii is not Fed. }
    then { Gotchii gains Hunger 0.2. }

A Day Without Food
    when { Toma ends the Day. Gotchii has Hunger more than 0.8. }
    then { Gotchii loses Health 0.1. }
```

Being built with the act: the two moments, `gains` and `loses`, and `Gotchii is Fed`. Not yet:
chance (a rule that happens only some of the time), and `Health`, which waits for the care corner.
