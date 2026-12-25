// The rug by the door, as text alone (docs/VIEWS.md part 10): what lies there to play with.
Floor World {
    // Where each thing is at home on the rug.
    Ball belongs at Floor Front Right.
    Markers belongs at Floor Front Left.
    Paper belongs at Floor Left.
    Controller belongs at Floor Right.
    Controller Two belongs at Floor Back Left.
    Floor Front Right is a Mark of the Floor.
    Floor Front Left is a Mark of the Floor.
    Floor Left is a Mark of the Floor.
    Floor Right is a Mark of the Floor.
    Floor Back Left is a Mark of the Floor.

    Ball is a Prop, is on the Floor,
        has Text "the rubber ball",
        has Words "rubber ball",
        has Description "A rubber ball, small enough for one hand. It remembers every wall of this room.",
        has Refusal "It stays where it is."

    Markers is a Prop, is on the Floor,
        has Text "the markers",
        has Words "marker, pens, felt pens",
        has Description "Four markers in a rubber band: blue, red, green and black.",
        has Refusal "They stay where they are."

    Paper is a Prop, is on the Floor,
        has Text "the paper",
        has Words "sheets of paper, sheet, drawing",
        has Description "A few loose sheets with faint lines, as in a school notebook.",
        has Refusal "It stays where it is."

    Controller is a Prop, is on the Floor,
        has Text "the game controller",
        has Words "gamepad",
        has Description "The game controller of the small TV. The buttons are worn shiny.",
        has Refusal "It stays where it is."
    Controller Two is a Prop, is on the Floor,
        has Text "the other game controller",
        has Words "other controller, second controller, other gamepad",
        has Description "The second game controller. A corner of it is bitten off. This one is his.",
        has Refusal "It stays where it is."

    // ─── The small TV beside the door. The game in its console is the 3D's (src/room/telly.js) ───
    Television belongs at Floor Far Right.
    Floor Far Right is a Mark of the Floor.
    Television is at the Floor, is Off,
        has Text "the small TV",
        has Words "television, tv, set, screen, telly",
        has Description "A small old TV on a crate, with a game console in the crate. It gets one channel, and that one only when somebody holds the antenna.",
        has Refusal "It stays on its crate."
    By The Television has Telling "The small TV flickers beside the door."
        when { Toma looks around. Toma is at the Floor. Television is On. }
    Television Seen On has Telling "It is on. A ball flies to and fro, and nobody has touched a button."
        when { Toma looks at the Television. Television is On. }
    Television Seen Off has Telling "It is off."
        when { Toma looks at the Television. Television is Off. }
    Switching The Television Off is an Action, has Text "Turn the small TV off", has Words "turn off, turn … off, switch off, switch … off, touch, poke",
        has Telling "Clunk. The picture shrinks to a line, and is gone.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes the Television. Toma has Free Hands at least 1. Television is On. }
        then { Television is Off. }
    Switching The Television On is an Action, has Text "Turn the small TV on", has Words "turn on, turn … on, switch on, switch … on, touch, poke",
        has Telling "Clunk. It hums, then the screen lights up. Gotchii moves closer.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes the Television. Toma has Free Hands at least 1. Television is Off. }
        then { Television is On. }

    // ─── What they do ───
    Rolling The Ball is an Action, has Text "Roll the rubber ball to Gotchii", has Words "roll, throw, play ball",
        has Telling "It rolls up to him and stops at his belly. He looks at it, then pushes it back into your hand.",
        has Refusal "You need the rubber ball in your hand."
        when { Toma rolls the Ball. Toma holds the Ball. }

    // One marker is open at a time, and that is the one that writes. What it draws is kept by the code (src/game/ink.js, sheet.js).
    Markers has Colour "blue".
    Opening The Red One is an Action, has Text "Open the red marker", has Words "open red, red",
        has Telling "The cap comes off with a pop. Red.",
        has Refusal "Take them in your hand first."
        when { Toma opens the Markers. Toma holds the Markers. Markers has Colour "blue". }
        then { Markers has Colour "red". }
    Opening The Green One is an Action, has Text "Open the green marker", has Words "open green, green",
        has Telling "The cap comes off with a pop. Green.",
        has Refusal "Take them in your hand first."
        when { Toma opens the Markers. Toma holds the Markers. Markers has Colour "red". }
        then { Markers has Colour "green". }
    Opening The Black One is an Action, has Text "Open the black marker", has Words "open black, black",
        has Telling "The cap comes off with a pop. Black.",
        has Refusal "Take them in your hand first."
        when { Toma opens the Markers. Toma holds the Markers. Markers has Colour "green". }
        then { Markers has Colour "black". }
    Opening The Blue One is an Action, has Text "Open the blue marker", has Words "open blue, blue",
        has Telling "The cap comes off with a pop. Blue.",
        has Refusal "Take them in your hand first."
        when { Toma opens the Markers. Toma holds the Markers. Markers has Colour "black". }
        then { Markers has Colour "blue". }
    Drawing On Paper is an Action, has Text "Draw on the paper", has Words "draw, write",
        has Telling "You draw him, more or less. He looks at the sheet, then at you, then at the sheet.",
        has Refusal "You need the markers in your hand."
        when { Toma draws on the Paper. Toma holds the Markers. }
    Drawing On Him is an Action, has Text "Draw a star on Gotchii", has Words "draw, draw on",
        has Telling "The felt squeaks over his skin. A star, more or less. He squints to see it.",
        has Refusal "You need the markers in your hand, and him right side out and bare."
        when { Toma draws on Gotchii. Toma holds the Markers. Gotchii is not Inside Out. Gotchii is not Wrapped. }
        then { Gotchii gains Dirt 0.02. }
    Changing The Sheet is an Action, has Text "Take a fresh sheet of paper", has Words "turn over, turn page, new sheet, fresh sheet",
        has Telling "The drawing goes under the others. A fresh sheet lies on top.",
        has Refusal "There is nothing on this one yet."
        when { Toma changes the Paper. Paper is Drawn On. }
        then { Paper is not Drawn On. }
    Paper Seen Drawn On has Telling "Somebody has drawn on the top one."
        when { Toma looks at the Paper. Paper is Drawn On. }
}

Floor World In French {
    Ball has Text "la balle de caoutchouc",
        has Words "balle",
        has Description "Une balle de caoutchouc, assez petite pour une main. Elle se souvient de tous les murs de cette chambre.",
        has Refusal "Elle reste où elle est."
    Markers has Text "les marqueurs",
        has Words "marqueur, crayons feutres, feutres",
        has Description "Quatre marqueurs dans un élastique : bleu, rouge, vert et noir.",
        has Refusal "Ils restent où ils sont."
    Paper has Text "le papier",
        has Words "feuille, feuilles, dessin",
        has Description "Quelques feuilles volantes aux lignes pâles, comme dans un cahier d'école.",
        has Refusal "Il reste où il est."
    Controller has Text "la manette de jeu",
        has Words "manette",
        has Description "La manette de la petite télé. Les boutons sont polis par l'usure.",
        has Refusal "Elle reste où elle est."
    Controller Two has Text "l'autre manette de jeu",
        has Words "autre manette, deuxième manette",
        has Description "La deuxième manette. Il lui manque un coin, mordu. Celle-là est à lui.",
        has Refusal "Elle reste où elle est."

    Television has Text "la petite télé",
        has Words "télé, télévision, téléviseur, écran",
        has Description "Une vieille petite télé sur une caisse, avec une console de jeu dans la caisse. Elle capte une seule chaîne, et seulement si quelqu'un tient l'antenne.",
        has Refusal "Elle reste sur sa caisse."
    By The Television has Telling "La petite télé scintille à côté de la porte."
    Television Seen On has Telling "Elle est allumée. Une balle va et vient, et personne n'a touché un bouton."
    Television Seen Off has Telling "Elle est éteinte."
    Switching The Television Off has Text "Éteindre la petite télé", has Words "éteindre, éteins, toucher, touche",
        has Telling "Clac. L'image se réduit à une ligne, puis plus rien.",
        has Refusal "Ta main est prise. Pose d'abord ce que tu tiens."
    Switching The Television On has Text "Allumer la petite télé", has Words "allumer, allume, toucher, touche",
        has Telling "Clac. Elle bourdonne, puis l'écran s'allume. Gotchii s'approche.",
        has Refusal "Ta main est prise. Pose d'abord ce que tu tiens."

    Rolling The Ball has Text "Faire rouler la balle vers Gotchii", has Words "rouler, roule, lancer, lance, jouer balle",
        has Telling "Elle roule jusqu'à lui et s'arrête contre son ventre. Il la regarde, puis la repousse dans ta main.",
        has Refusal "Il te faut la balle de caoutchouc en main."
    Opening The Red One has Text "Ouvrir le marqueur rouge", has Words "ouvrir rouge, ouvre rouge, rouge",
        has Telling "Le bouchon saute. Rouge.",
        has Refusal "Prends-les d'abord en main."
    Opening The Green One has Text "Ouvrir le marqueur vert", has Words "ouvrir vert, ouvre vert, vert",
        has Telling "Le bouchon saute. Vert.",
        has Refusal "Prends-les d'abord en main."
    Opening The Black One has Text "Ouvrir le marqueur noir", has Words "ouvrir noir, ouvre noir, noir",
        has Telling "Le bouchon saute. Noir.",
        has Refusal "Prends-les d'abord en main."
    Opening The Blue One has Text "Ouvrir le marqueur bleu", has Words "ouvrir bleu, ouvre bleu, bleu",
        has Telling "Le bouchon saute. Bleu.",
        has Refusal "Prends-les d'abord en main."
    Drawing On Paper has Text "Dessiner sur le papier", has Words "dessiner, dessine, écrire, écris",
        has Telling "Tu le dessines, à peu près. Il regarde la feuille, puis toi, puis la feuille.",
        has Refusal "Il te faut les marqueurs en main."
    Drawing On Him has Text "Dessiner une étoile sur Gotchii", has Words "dessiner, dessine",
        has Telling "Le feutre crisse sur sa peau. Une étoile, à peu près. Il louche pour la voir.",
        has Refusal "Il te faut les marqueurs en main, et lui à l'endroit, découvert."
    Changing The Sheet has Text "Prendre une feuille neuve", has Words "tourner, tourne, feuille neuve, nouvelle feuille",
        has Telling "Le dessin passe sous les autres. Une feuille neuve est sur le dessus.",
        has Refusal "Il n'y a encore rien sur celle-ci."
    Paper Seen Drawn On has Telling "Quelqu'un a dessiné sur celle du dessus."
}
Floor World In French speaks "fr".
