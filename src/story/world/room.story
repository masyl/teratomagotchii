// The room, as text alone (docs/VIEWS.md part 10): Toma and his hands, the clock and what time does to Gotchii, the five places and their marks.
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
        has Description "Toma's desk, against the wall. A lamp bends over the middle of it, where Gotchii sits. Books, a pot of pencils and a cactus stand at the back.",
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
    Window Middle is a Mark of the Window.
    Window Spare One is a Mark of the Window.
    Window Spare Two is a Mark of the Window.
    Window Spare Three is a Mark of the Window.

    Mirror is a Place,
        has Text "the mirror",
        has Words "wardrobe",
        has Description "The tall mirror on the open door of the wardrobe, over a trunk, half covered with stickers. Where a face would be, the glass is fogged.",
        has Refusal "The mirror stays where it is."
    Mirror Middle is a Mark of the Mirror.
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

    Bulb is Lit,
        has Text "the bulb",
        has Description "A bare bulb on a long cord, high over the desk. It is too far up to touch.",
        has Refusal "The bulb is too far up."
    Bulb Seen Lit has Telling "It is lit."
        when { Toma looks at the Bulb. Bulb is On. }
    Bulb Seen Out has Telling "It is out."
        when { Toma looks at the Bulb. Bulb is Off. }

    // ─── What a period of the day does, each time the clock goes to the next one. A story that says `Getting Hungry is Off.` stops it ───
    Getting Hungry
        when { Period ends. }
        then { Gotchii gains Hunger 0.15. }
    Getting Dirty
        when { Period ends. }
        then { Gotchii gains Dirt 0.1. }
    Getting Tangled
        when { Period ends. }
        then { Gotchii gains Tangle 0.1. }
    Getting Tired
        when { Period ends. Gotchii is not Inside Out. }
        then { Gotchii gains Fatigue 0.15. }
    Drying Off
        when { Period ends. }
        then { Gotchii loses Wetness 1. }

    // ─── While no story is loaded, time runs: a moment is fifteen seconds of it ───
    Ageing
        when { A Moment passes. Gotchii is not Inside Out. }
        then { Gotchii gains Hunger 0.05, gains Dirt 0.04167, gains Tangle 0.03571, gains Fatigue 0.03125, loses Wetness 0.25. }
    Ageing Inside Out
        when { A Moment passes. Gotchii is Inside Out. }
        then { Gotchii gains Hunger 0.0125, gains Dirt 0.01042, gains Tangle 0.00893, loses Wetness 0.25. }
    Resting
        when { A Moment passes. Gotchii is Inside Out. }
        then { Gotchii loses Fatigue 0.25. }

    // ─── What Toma does with time, with a story, and with where it wants him. What each of them does is done by the code ───
    Waiting has Text "Let time pass", has Words "wait, let time pass, sleep, z",
        has Telling "You let the time go by.",
        has Refusal "Not now. Time waits until the story is over."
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
        has Description "Le bureau de Toma, contre le mur. Une lampe se penche sur le milieu, là où Gotchii est assis. Des livres, un pot de crayons et un cactus au fond.",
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
        has Description "Le grand miroir sur la porte ouverte de la garde-robe, au-dessus d'un coffre, à moitié couvert d'autocollants. Là où il y aurait un visage, la vitre est embuée.",
        has Refusal "Le miroir reste où il est."
    Floor has Text "le tapis",
        has Words "plancher, porte, tapis près de la porte",
        has Description "Le tapis près de la porte, usé au milieu, avec un coussin et une petite télé à côté. Un trait de lumière passe sous la porte.",
        has Refusal "Le tapis reste où il est."

    Bulb has Text "l'ampoule",
        has Description "Une ampoule nue au bout d'un long fil, haut au-dessus du bureau. Trop haut pour la toucher.",
        has Refusal "L'ampoule est trop haute."
    Bulb Seen Lit has Telling "Elle est allumée."
    Bulb Seen Out has Telling "Elle est éteinte."

    Waiting has Text "Laisser passer le temps", has Words "attendre, attends, laisser passer le temps, dormir",
        has Telling "Tu laisses passer le temps.",
        has Refusal "Pas maintenant. Le temps attend que l'histoire soit finie."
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
