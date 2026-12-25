// The room, as text alone (docs/VIEWS.md part 10): Toma and his hands, the clock, the five places and their marks.
// The code says with it which hand holds what, how many are free, and the period of the day.
Room World {
    Toma has Hands 2.
    Right Hand has Text "the right hand".
    Left Hand has Text "the left hand".

    // ─── The clock. A new game sets it to the player's own ───
    Clock has Date "2026-12-24", has Hour 20, has Minute 30.

    // ─── The places. A mark is where something lies, and never moves: the middle is for Gotchii, the spare ones for what is brought along ───
    Desk is a Place,
        has Text "the desk",
        has Description "Toma's desk, against the wall. A lamp bends over the middle of it, where Gotchii sits. Books, a pot of pencils and a cactus stand at the back. A calendar hangs on the wall over it.",
        has Refusal "The desk stays where it is."
    Desk Middle is a Mark of the Desk.
    Desk Spare One is a Mark of the Desk.
    Desk Spare Two is a Mark of the Desk.
    Desk Spare Three is a Mark of the Desk.

    Bed is a Place,
        has Text "the bed",
        has Words "duvet",
        has Description "Toma's bed, in the corner, under a thick duvet with a hollow in the middle. A nightstand with a small lamp stands beside the pillow.",
        has Refusal "The bed stays where it is."
    Bed Middle is a Mark of the Bed.
    Bed Spare One is a Mark of the Bed.
    Bed Spare Two is a Mark of the Bed.
    Bed Spare Three is a Mark of the Bed.

    Window is a Place,
        has Text "the window",
        has Words "windowsill, sill",
        has Description "The window, with a sill deep enough to sit on. A geranium stands there. Outside, wet roofs, a wire with birds on it, and nobody.",
        has Refusal "The window stays where it is."
    // Where things lie there, when that is not the place's own name.
    Window Middle is a Mark of the Window, has Text "the windowsill".
    Window Spare One is a Mark of the Window.
    Window Spare Two is a Mark of the Window.
    Window Spare Three is a Mark of the Window.

    Mirror is a Place,
        has Text "the mirror",
        has Words "wardrobe",
        has Description "The tall mirror on the open door of the wardrobe, over a trunk, half covered with stickers. A bank of fog lies on the glass from edge to edge; under it the glass is clear.",
        has Refusal "The mirror stays where it is."
    Mirror Middle is a Mark of the Mirror, has Text "the trunk".
    Mirror Spare One is a Mark of the Mirror.
    Mirror Spare Two is a Mark of the Mirror.
    Mirror Spare Three is a Mark of the Mirror.

    Floor is a Place,
        has Text "the rug",
        has Words "floor, door, rug by the door",
        has Description "The rug by the door, worn thin in the middle, with a cushion and a small TV beside it. A line of light comes in under the door.",
        has Refusal "The rug stays where it is."
    Floor Middle is a Mark of the Floor.
    Floor Spare One is a Mark of the Floor.
    Floor Spare Two is a Mark of the Floor.
    Floor Spare Three is a Mark of the Floor.

    Toma is at the Desk.

    // ─── Going from place to place. What the hands hold comes along, and so does he, whoever or whatever brought Toma there.
    // What lies at another place is out of reach: the code sees to it, for every Action (docs/STORY.md rule 18) ───
    Going To The Desk is an Action, has Text "Go to the desk", has Words "go, walk",
        has Telling "You go to the desk, Gotchii with you.",
        has Refusal "You are there already."
        when { Toma goes to the Desk. Toma is not at the Desk. }
        then { Toma is at the Desk. }
    Going To The Bed is an Action, has Text "Go to the bed", has Words "go, walk",
        has Telling "You go to the bed, Gotchii with you.",
        has Refusal "You are there already."
        when { Toma goes to the Bed. Toma is not at the Bed. }
        then { Toma is at the Bed. }
    Going To The Window is an Action, has Text "Go to the window", has Words "go, walk",
        has Telling "You go to the window, Gotchii with you.",
        has Refusal "You are there already."
        when { Toma goes to the Window. Toma is not at the Window. }
        then { Toma is at the Window. }
    Going To The Mirror is an Action, has Text "Go to the mirror", has Words "go, walk",
        has Telling "You go to the mirror, Gotchii with you.",
        has Refusal "You are there already."
        when { Toma goes to the Mirror. Toma is not at the Mirror. }
        then { Toma is at the Mirror. }
    Going To The Floor is an Action, has Text "Go to the rug", has Words "go, walk",
        has Telling "You go down to the rug by the door, Gotchii with you.",
        has Refusal "You are there already."
        when { Toma goes to the Floor. Toma is not at the Floor. }
        then { Toma is at the Floor. }
    Following To The Desk
        when { Toma is at the Desk. Gotchii is not on the Desk. }
        then { Gotchii is on the Desk. }
    Following To The Bed
        when { Toma is at the Bed. Gotchii is not on the Bed. }
        then { Gotchii is on the Bed. }
    Following To The Window
        when { Toma is at the Window. Gotchii is not on the Window. }
        then { Gotchii is on the Window. }
    Following To The Mirror
        when { Toma is at the Mirror. Gotchii is not on the Mirror. }
        then { Gotchii is on the Mirror. }
    Following To The Floor
        when { Toma is at the Floor. Gotchii is not on the Floor. }
        then { Gotchii is on the Floor. }
    Out Of Reach has Refusal "You cannot get to … from here."

    // ─── Putting down, away from the desk ───
    Putting Down On The Bed is an Action, has Text "Put … on the bed", has Words "put, put down, put … down, drop, leave, release",
        has Telling "You put … on the bed.",
        has Refusal "You do not hold …."
        when { Toma puts Something on the Bed. It is a Prop. Toma holds It. }
        then { Toma does not hold It. It is on the Bed. Toma releases It. It lands. }
    Putting Down On The Window is an Action, has Text "Put … on the windowsill", has Words "put, put down, put … down, drop, leave, release",
        has Telling "You put … on the windowsill.",
        has Refusal "You do not hold …."
        when { Toma puts Something on the Window. It is a Prop. Toma holds It. }
        then { Toma does not hold It. It is on the Window. Toma releases It. It lands. }
    Putting Down On The Mirror is an Action, has Text "Put … on the trunk", has Words "put, put down, put … down, drop, leave, release",
        has Telling "You put … on the trunk.",
        has Refusal "You do not hold …."
        when { Toma puts Something on the Mirror. It is a Prop. Toma holds It. }
        then { Toma does not hold It. It is on the Mirror. Toma releases It. It lands. }
    Putting Down On The Floor is an Action, has Text "Put … on the rug", has Words "put, put down, put … down, drop, leave, release",
        has Telling "You put … on the rug.",
        has Refusal "You do not hold …."
        when { Toma puts Something on the Floor. It is a Prop. Toma holds It. }
        then { Toma does not hold It. It is on the Floor. Toma releases It. It lands. }

    // Whether the daylight is let in at the window. Nobody in here changes it; the address does (`daylight=0`), and a story may.
    Daylight is On.
    Daylight Seen Out has Telling "No daylight comes in at the window."
        when { Toma looks around. Daylight is Off. }

    // The weather: "fair", "rain" or "storm". Nobody in here changes it; the pixel 3D says what is heard of it (src/views/three/tools.js), and a story may.
    Window has Weather "fair".
    Rain Heard has Telling "Rain runs down the window."
        when { Toma looks around. Window has Weather "rain". }
    Storm Heard has Telling "A storm shakes the window. Somewhere behind the roofs it thunders."
        when { Toma looks around. Window has Weather "storm". }
    Rain Seen has Telling "It is raining."
        when { Toma looks at the Pane. Window has Weather "rain". }
    Storm Seen has Telling "Outside there is a storm."
        when { Toma looks at the Pane. Window has Weather "storm". }

    // The thermostat, beside the door: whole degrees, 10 to 30. It is on no picture but the pixel 3D's, as the bulb is on few.
    Thermostat has Degrees 20,
        has Text "the thermostat",
        has Words "heating, temperature, degrees",
        has Description "A round dial beside the door, yellow from many fingers. The pipes knock when it is turned.",
        has Refusal "It is screwed to the wall."
    Turning It Warmer is an Action, has Text "Turn the thermostat up", has Words "turn up, turn … up, warmer, raise",
        has Telling "A degree warmer. Somewhere a pipe knocks.",
        has Refusal "It goes no higher than thirty."
        when { Toma raises the Thermostat. Thermostat has Degrees less than 30. }
        then { Thermostat has Degrees 1 more. }
    Turning It Cooler is an Action, has Text "Turn the thermostat down", has Words "turn down, turn … down, cooler, lower",
        has Telling "A degree cooler. The pipes go quiet.",
        has Refusal "It goes no lower than ten."
        when { Toma lowers the Thermostat. Thermostat has Degrees at least 11. }
        then { Thermostat has Degrees 1 less. }
    Warm In Here has Telling "It is very warm in here."
        when { Toma looks around. Thermostat has Degrees at least 25. }
    Cold In Here has Telling "It is cold in here."
        when { Toma looks around. Thermostat has Degrees less than 16. }

    Bulb is Lit,
        has Text "the bulb",
        has Description "A bare bulb on a long cord, high over the desk. It is too far up to touch.",
        has Refusal "The bulb is too far up."
    Bulb Seen Lit has Telling "It is lit."
        when { Toma looks at the Bulb. Bulb is On. }
    Bulb Seen Out has Telling "It is out."
        when { Toma looks at the Bulb. Bulb is Off. }

    // ─── Time makes him no worse: hungry, dirty, tangled and tired he gets by what happens to him, and that is for a story to say, or for what is
    // done to him. A wet skin dries, and inside out he rests: each time the clock goes to the next period (`Sleeping On`, desk.story) … ───
    Drying Off
        when { Period ends. }
        then { Gotchii loses Wetness 1. }

    // … and by the moment while no story is loaded: fifteen seconds of the time that runs then.
    Drying By Itself
        when { A Moment passes. }
        then { Gotchii loses Wetness 0.25. }
    Resting
        when { A Moment passes. Gotchii is Inside Out. }
        then { Gotchii loses Fatigue 0.25. }

    // ─── What Toma does with time (the clock goes to the next period, and that is all), with a story, and with where it wants him. What each of them does is done by the code ───
    Waiting has Text "Wait a few hours", has Words "wait, let time pass, sleep, z",
        has Telling "You wait a few hours.",
        has Refusal "Not now. The clock stands still until the story is over."
    Ending The Act has Text "End the act",
        has Refusal "No story is over yet."
    Giving Up has Text "Give up",
        has Telling "You leave the story there.",
        has Refusal "There is no story to leave just now."
    Staying has Text "Stay here", has Words "stay, stay here",
        has Telling "You stay where you are.",
        has Refusal "Nobody asks you to go anywhere."

    It Is Dawn has Telling "The window turns grey. It is dawn."
        when { Toma waits. Clock has Period "dawn". }
    It Is Morning has Telling "Somebody runs water downstairs. It is morning."
        when { Toma waits. Clock has Period "morning". }
    It Is Noon has Telling "The light is flat and white. It is noon."
        when { Toma waits. Clock has Period "noon". }
    It Is Afternoon has Telling "The sun gets as far as the floor. It is afternoon."
        when { Toma waits. Clock has Period "afternoon". }
    It Is Dusk has Telling "The roofs go blue. It is dusk."
        when { Toma waits. Clock has Period "dusk". }
    It Is Evening has Telling "The windows across the street light up. It is evening."
        when { Toma waits. Clock has Period "evening". }
    It Is Night has Telling "The house goes quiet. It is night."
        when { Toma waits. Clock has Period "night". }
}

Room World In French {
    Right Hand has Text "la main droite".
    Left Hand has Text "la main gauche".

    Desk has Text "le bureau",
        has Description "Le bureau de Toma, contre le mur. Une lampe se penche sur le milieu, là où Gotchii est assis. Des livres, un pot de crayons et un cactus au fond. Un calendrier est accroché au mur, juste au-dessus.",
        has Refusal "Le bureau reste où il est."
    Bed has Text "le lit",
        has Words "couette",
        has Description "Le lit de Toma, dans le coin, sous une grosse couette creusée au milieu. Une table de nuit avec une petite lampe se trouve à côté de l'oreiller.",
        has Refusal "Le lit reste où il est."
    Window has Text "la fenêtre",
        has Words "rebord, rebord de la fenêtre",
        has Description "La fenêtre, avec un rebord assez profond pour s'y asseoir. Un géranium y est posé. Dehors, des toits mouillés, un fil avec des oiseaux, et personne.",
        has Refusal "La fenêtre reste où elle est."
    Mirror has Text "le miroir",
        has Words "garde-robe",
        has Description "Le grand miroir sur la porte ouverte de la garde-robe, au-dessus d'un coffre, à moitié couvert d'autocollants. La vitre est embuée d'un bord à l'autre; plus bas, elle est claire.",
        has Refusal "Le miroir reste où il est."
    Floor has Text "le tapis",
        has Words "plancher, porte, tapis près de la porte",
        has Description "Le tapis près de la porte, usé au milieu, avec un coussin et une petite télé à côté. Un trait de lumière passe sous la porte.",
        has Refusal "Le tapis reste où il est."

    Going To The Desk has Text "Aller au bureau", has Words "aller, va, marcher, marche",
        has Telling "Tu vas au bureau, Gotchii avec toi.",
        has Refusal "Tu y es déjà."
    Going To The Bed has Text "Aller au lit", has Words "aller, va, marcher, marche",
        has Telling "Tu vas au lit, Gotchii avec toi.",
        has Refusal "Tu y es déjà."
    Going To The Window has Text "Aller à la fenêtre", has Words "aller, va, marcher, marche",
        has Telling "Tu vas à la fenêtre, Gotchii avec toi.",
        has Refusal "Tu y es déjà."
    Going To The Mirror has Text "Aller au miroir", has Words "aller, va, marcher, marche",
        has Telling "Tu vas au miroir, Gotchii avec toi.",
        has Refusal "Tu y es déjà."
    Going To The Floor has Text "Aller sur le tapis", has Words "aller, va, marcher, marche",
        has Telling "Tu vas t'asseoir sur le tapis près de la porte, Gotchii avec toi.",
        has Refusal "Tu y es déjà."
    Out Of Reach has Refusal "D'ici, tu ne peux pas atteindre …."
    Window Middle has Text "le rebord de la fenêtre".
    Mirror Middle has Text "le coffre".
    Putting Down On The Bed has Text "Poser … sur le lit", has Words "poser, pose, mettre, mets, lâcher, lâche, laisser, laisse",
        has Telling "Tu poses … sur le lit.",
        has Refusal "Tu ne tiens pas …."
    Putting Down On The Window has Text "Poser … sur le rebord de la fenêtre", has Words "poser, pose, mettre, mets, lâcher, lâche, laisser, laisse",
        has Telling "Tu poses … sur le rebord de la fenêtre.",
        has Refusal "Tu ne tiens pas …."
    Putting Down On The Mirror has Text "Poser … sur le coffre", has Words "poser, pose, mettre, mets, lâcher, lâche, laisser, laisse",
        has Telling "Tu poses … sur le coffre.",
        has Refusal "Tu ne tiens pas …."
    Putting Down On The Floor has Text "Poser … sur le tapis", has Words "poser, pose, mettre, mets, lâcher, lâche, laisser, laisse",
        has Telling "Tu poses … sur le tapis.",
        has Refusal "Tu ne tiens pas …."

    Daylight Seen Out has Telling "La lumière du jour n'entre pas par la fenêtre."
    Rain Heard has Telling "La pluie coule sur la vitre."
    Storm Heard has Telling "Un orage secoue la fenêtre. Quelque part derrière les toits, il tonne."
    Rain Seen has Telling "Il pleut."
    Storm Seen has Telling "Dehors, c'est l'orage."

    Thermostat has Text "le thermostat",
        has Words "chauffage, température, degrés",
        has Description "Un cadran rond à côté de la porte, jauni par bien des doigts. Les tuyaux cognent quand on le tourne.",
        has Refusal "Il est vissé au mur."
    Turning It Warmer has Text "Monter le thermostat", has Words "monter, monte, plus chaud, chauffer, chauffe",
        has Telling "Un degré de plus. Quelque part, un tuyau cogne.",
        has Refusal "Il ne va pas plus haut que trente."
    Turning It Cooler has Text "Baisser le thermostat", has Words "baisser, baisse, plus frais",
        has Telling "Un degré de moins. Les tuyaux se taisent.",
        has Refusal "Il ne va pas plus bas que dix."
    Warm In Here has Telling "Il fait très chaud ici."
    Cold In Here has Telling "Il fait froid ici."

    Bulb has Text "l'ampoule",
        has Description "Une ampoule nue au bout d'un long fil, haut au-dessus du bureau. Trop haut pour la toucher.",
        has Refusal "L'ampoule est trop haute."
    Bulb Seen Lit has Telling "Elle est allumée."
    Bulb Seen Out has Telling "Elle est éteinte."

    Waiting has Text "Attendre quelques heures", has Words "attendre, attends, laisser passer le temps, dormir",
        has Telling "Tu attends quelques heures.",
        has Refusal "Pas maintenant. L'horloge est arrêtée jusqu'à la fin de l'histoire."
    Ending The Act has Text "Finir l'acte",
        has Refusal "Aucune histoire n'est encore finie."
    Giving Up has Text "Abandonner",
        has Telling "Tu laisses l'histoire là.",
        has Refusal "Il n'y a pas d'histoire à quitter pour le moment."
    Staying has Text "Rester ici", has Words "rester, reste, rester ici",
        has Telling "Tu restes où tu es.",
        has Refusal "Personne ne te demande d'aller ailleurs."

    It Is Dawn has Telling "La fenêtre devient grise. C'est l'aube."
    It Is Morning has Telling "Quelqu'un fait couler l'eau en bas. C'est le matin."
    It Is Noon has Telling "La lumière est plate et blanche. Il est midi."
    It Is Afternoon has Telling "Le soleil arrive jusqu'au plancher. C'est l'après-midi."
    It Is Dusk has Telling "Les toits deviennent bleus. C'est le crépuscule."
    It Is Evening has Telling "Les fenêtres s'allument de l'autre côté de la rue. C'est le soir."
    It Is Night has Telling "La maison se tait. C'est la nuit."
}
Room World In French speaks "fr".
