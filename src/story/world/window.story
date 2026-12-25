// The window, as text alone (docs/VIEWS.md part 10): what lies on the sill.
Window World {
    // Where each thing is at home on the sill.
    Mister belongs at Window Right.
    Handfan belongs at Window Back Left.
    Magnifier belongs at Window Left.
    Globe belongs at Window Front Right.
    Window Right is a Mark of the Window.
    Window Back Left is a Mark of the Window.
    Window Left is a Mark of the Window.
    Window Front Right is a Mark of the Window.

    Mister is a Prop, is on the Window,
        has Text "the plant mister",
        has Words "mister, sprayer, spray bottle",
        has Description "A white plant mister with a red trigger and a leaf on its label. It is for the geranium.",
        has Refusal "It stays where it is."

    Handfan is a Prop, is on the Window,
        has Text "the hand fan",
        has Words "fan, hand fan, ventilator",
        has Description "A small battery fan on a round foot. Its blades are blue, one of them has a nick.",
        has Refusal "It stays where it is."

    Magnifier is a Prop, is on the Window,
        has Text "the magnifying glass",
        has Words "magnifying glass, lens, glass",
        has Description "A magnifying glass with a brass ring and a wooden handle. Whatever is under it is suddenly somebody.",
        has Refusal "It stays where it is."

    Globe is a Prop, is on the Window,
        has Text "the snow globe",
        has Words "snow globe, snowball",
        has Description "A snow globe on a brass foot. In it stands a tiny house like this one, with its light on.",
        has Refusal "It stays where it is."

    // At its place for good. How it is: src/game/plant.js.
    Geranium belongs at Window Far Right.
    Window Far Right is a Mark of the Window.
    Geranium is on the Window,
        has Text "the geranium",
        has Words "geranium, plant, flower",
        has Description "A geranium in a clay pot. It came in from outside, and does not say what it is like there.",
        has Refusal "It stays where it is. Plants do not like to be carried about."
    Geranium Seen Thirsty has Telling "Its leaves hang. It wants water."
        when { Toma looks at the Geranium. Geranium is Thirsty. }
    Geranium Seen Flowering has Telling "It is in flower, red as anything."
        when { Toma looks at the Geranium. Geranium is Flowering. }
    Watering is an Action, has Text "Water the geranium with the mister", has Words "water, spray, mist",
        has Telling "Pshht, pshht, pshht. The drops run down the leaves into the pot, and the earth goes dark.",
        has Refusal "You need the plant mister in your hand."
        when { Toma mists the Geranium. Toma holds the Mister. }

    // The glass. The fog on it, and what is drawn in it: src/game/pane.js.
    Pane belongs at Window Back Middle.
    Window Back Middle is a Mark of the Window.
    Pane is at the Window,
        has Text "the window glass",
        has Words "window glass, window pane, panes, window",
        has Description "Cold glass, with the street behind it. Whatever breathes or sprays on it fogs it up.",
        has Refusal "It is part of the window."
    Pane Seen Fogged has Telling "It is fogged, as if somebody were waiting for a finger."
        when { Toma looks at the Pane. Pane is Fogged. Pane is not Drawn On. }
    Pane Seen Drawn On has Telling "Somebody has drawn in the fog. It will be gone in a few minutes."
        when { Toma looks at the Pane. Pane is Drawn On. }
    Fogging is an Action, has Text "Fog the window with the mister", has Words "fog, spray, mist",
        has Telling "Pshht, from one side to the other. The street is gone behind the fog.",
        has Refusal "You need the plant mister in your hand."
        when { Toma mists the Pane. Toma holds the Mister. }
    Drawing In The Fog is an Action, has Text "Draw Gotchii in the fog", has Words "draw, draw on, finger, write",
        has Telling "The glass squeaks under your finger. One big eye, one small one, three tufts. He looks at it for a long time.",
        has Refusal "The glass has to be fogged first, and one hand free."
        when { Toma draws on the Pane. Pane is Fogged. Toma has Free Hands at least 1. }

    // ─── What they do. The pixel 3D does it by the second and with its own hands: it says none of the deeds on him, only the switch and the shaking ───
    Misting is an Action, has Text "Mist Gotchii", has Words "mist, spray",
        has Telling "Pshht. He blinks in a fine cool cloud, and every hair of his has a drop on it.",
        has Refusal "You need the plant mister in your hand."
        when { Toma mists Gotchii. Toma holds the Mister. Gotchii is not Wrapped. }
        then { Gotchii gains Wetness 0.25, loses Warmth 0.3. }

    Starting The Fan is an Action, has Text "Turn the hand fan on", has Words "turn on, turn … on, switch on, switch … on, press",
        has Telling "It starts to hum. His hair leans away from it.",
        has Refusal "Take it in your hand first."
        when { Toma pokes the Handfan. Toma holds the Handfan. Handfan is Off. }
        then { Handfan is On. }
    Stopping The Fan is an Action, has Text "Turn the hand fan off", has Words "turn off, turn … off, switch off, switch … off, press",
        has Telling "The blades come to rest, one by one.",
        has Refusal "Take it in your hand first."
        when { Toma pokes the Handfan. Toma holds the Handfan. Handfan is On. }
        then { Handfan is Off. }
    Handfan is Off.
    Fan Seen Running has Telling "It is running."
        when { Toma looks at the Handfan. Handfan is On. }
    Fanning is an Action, has Text "Fan Gotchii dry", has Words "fan, blow, blow on, dry",
        has Telling "You hold the wind on him. He shuts his eyes, and his hair stands back.",
        has Refusal "You need the hand fan in your hand, and running."
        when { Toma fans Gotchii. Toma holds the Handfan. Handfan is On. Gotchii is not Wrapped. }
        then { Gotchii loses Wetness 0.35, loses Warmth 0.3. }

    Studying is an Action, has Text "Look at Gotchii through the magnifying glass", has Words "study, magnify, examine",
        has Telling "Through the glass his skin is a country with hills, and one eye as large as the moon looks back.",
        has Refusal "You need the magnifying glass in your hand."
        when { Toma studies Gotchii. Toma holds the Magnifier. }

    Shaking The Globe is an Action, has Text "Shake the snow globe", has Words "shake",
        has Telling "It snows on the tiny house. Gotchii watches every flake down to the ground.",
        has Refusal "Take it in your hand first."
        when { Toma shakes the Globe. Toma holds the Globe. }
}

Window World In French {
    Geranium has Text "le géranium",
        has Words "géranium, plante, fleur",
        has Description "Un géranium dans un pot de terre cuite. Il vient de dehors, et ne dit pas comment c'est là-bas.",
        has Refusal "Il reste où il est. Les plantes n'aiment pas qu'on les promène."
    Geranium Seen Thirsty has Telling "Ses feuilles pendent. Il a soif."
    Geranium Seen Flowering has Telling "Il est en fleur, d'un beau rouge."
    Watering has Text "Arroser le géranium au vaporisateur", has Words "arroser, arrose, vaporiser, vaporise",
        has Telling "Pschitt, pschitt, pschitt. Les gouttes coulent des feuilles jusque dans le pot, et la terre devient foncée.",
        has Refusal "Il te faut le vaporisateur à plantes en main."
    Pane has Text "la vitre",
        has Words "vitre, fenêtre, carreau",
        has Description "Une vitre froide, et la rue derrière. Tout ce qui souffle ou vaporise dessus l'embue.",
        has Refusal "Elle fait partie de la fenêtre."
    Pane Seen Fogged has Telling "Elle est embuée, comme si elle attendait un doigt."
    Pane Seen Drawn On has Telling "Quelqu'un a dessiné dans la buée. Dans quelques minutes, il n'en restera rien."
    Fogging has Text "Embuer la vitre au vaporisateur", has Words "embuer, embue, vaporiser, vaporise",
        has Telling "Pschitt, d'un bord à l'autre. La rue disparaît derrière la buée.",
        has Refusal "Il te faut le vaporisateur à plantes en main."
    Drawing In The Fog has Text "Dessiner Gotchii dans la buée", has Words "dessiner, dessine, écrire, écris, doigt",
        has Telling "La vitre crisse sous ton doigt. Un gros œil, un petit, trois touffes. Il le regarde longtemps.",
        has Refusal "Il faut d'abord embuer la vitre, et garder une main libre."
    Mister has Text "le vaporisateur à plantes",
        has Words "vaporisateur, vaporisateur à plantes",
        has Description "Un vaporisateur blanc à gâchette rouge, avec une feuille sur l'étiquette. C'est pour le géranium.",
        has Refusal "Il reste où il est."
    Handfan has Text "le ventilateur à main",
        has Words "ventilateur, éventail",
        has Description "Un petit ventilateur à piles sur un pied rond. Ses pales sont bleues, et l'une d'elles est ébréchée.",
        has Refusal "Il reste où il est."
    Magnifier has Text "la loupe",
        has Words "loupe, verre grossissant",
        has Description "Une loupe à l'anneau de laiton, au manche de bois. Ce qui passe dessous devient tout à coup quelqu'un.",
        has Refusal "Elle reste où elle est."
    Globe has Text "la boule à neige",
        has Words "boule à neige, boule de verre",
        has Description "Une boule à neige sur un pied de laiton. Il y a dedans une toute petite maison comme celle-ci, la lumière allumée.",
        has Refusal "Elle reste où elle est."

    Misting has Text "Vaporiser Gotchii", has Words "vaporiser, vaporise, asperger, asperge",
        has Telling "Pchht. Il cligne des yeux dans un nuage frais, une goutte au bout de chaque cheveu.",
        has Refusal "Il te faut le vaporisateur à plantes en main."
    Starting The Fan has Text "Allumer le ventilateur à main", has Words "allumer, allume",
        has Telling "Il se met à ronronner. Les cheveux de Gotchii se couchent de l'autre côté.",
        has Refusal "Prends-le d'abord en main."
    Stopping The Fan has Text "Éteindre le ventilateur à main", has Words "éteindre, éteins",
        has Telling "Les pales s'arrêtent, l'une après l'autre.",
        has Refusal "Prends-le d'abord en main."
    Fan Seen Running has Telling "Il tourne."
    Fanning has Text "Sécher Gotchii au ventilateur", has Words "souffler, souffle, ventiler, ventile, éventer, évente",
        has Telling "Tu tiens le vent sur lui. Il ferme les yeux, les cheveux en arrière.",
        has Refusal "Il te faut le ventilateur à main, allumé."
    Studying has Text "Regarder Gotchii à la loupe", has Words "étudier, étudie, examiner, examine à la loupe",
        has Telling "Dans la loupe, sa peau est un pays de collines, et un œil grand comme la lune te regarde.",
        has Refusal "Il te faut la loupe en main."
    Shaking The Globe has Text "Secouer la boule à neige", has Words "secouer, secoue",
        has Telling "Il neige sur la toute petite maison. Gotchii suit chaque flocon jusqu'au sol.",
        has Refusal "Prends-la d'abord en main."
}
Window World In French speaks "fr".
