// The bed, as text alone (docs/VIEWS.md part 10): what lies on it for the night, and the lamp beside it.
// What is put on Gotchii lies at the place where he sits as well: the code says so with it. When Toma goes away it stays there.
Bed World {
    // Where each thing is at home on the bed.
    Blanket belongs at Bed Front Right.
    Nightstand Lamp belongs at Bed Far Right.
    Pillow belongs at Bed Back Right.
    Bottle belongs at Bed Front Left.
    Rabbit belongs at Bed Left.
    Musicbox belongs at Bed Back Left.
    Flashlight belongs at Bed Right.
    Bed Back Right is a Mark of the Bed.
    Bed Front Left is a Mark of the Bed.
    Bed Left is a Mark of the Bed.
    Bed Back Left is a Mark of the Bed.
    Bed Right is a Mark of the Bed.
    Bed Front Right is a Mark of the Bed.
    Bed Far Right is a Mark of the Bed.

    // ─── The blanket ───
    Blanket is a Prop, is on the Bed,
        has Text "the blanket",
        has Words "wool blanket, cover",
        has Description "A small wool blanket in green checks, pilled, folded in three. It has been on this bed longer than Gotchii has.",
        has Refusal "The blanket stays around him."
    Blanket Seen On Him has Telling "It is around Gotchii."
        when { Toma looks at the Blanket. Blanket is on Gotchii. Gotchii is not Tucked In. }
    Blanket Seen Tucked has Telling "It is around Gotchii, both ends tucked in under his chin."
        when { Toma looks at the Blanket. Gotchii is Tucked In. }
    Seen Covered has Telling "The blanket is around him."
        when { Toma looks at Gotchii. Blanket is on Gotchii. Gotchii is not Tucked In. }
    Seen Tucked In has Telling "He is tucked in up to the chin, and blinks slowly."
        when { Toma looks at Gotchii. Gotchii is Tucked In. }

    Covering is an Action, has Text "Put the blanket around Gotchii", has Words "put, cover, wrap, lay",
        has Telling "You lay the blanket over his head and down his back. Only his face looks out.",
        has Refusal "You need the blanket in your hand, and nothing on him."
        when { Toma puts the Blanket on Gotchii. Toma holds the Blanket. Gotchii is not Inside Out. Hat is not on Gotchii. Sock is not on Gotchii. }
        then { Toma does not hold the Blanket. Blanket is on Gotchii. Toma releases the Blanket. Blanket lands. }
    Covering The Ball is an Action, has Text "Put the blanket over Gotchii", has Words "put, cover, wrap, lay",
        has Telling "You spread the blanket over all of him. It goes up and down, slowly.",
        has Refusal "You need the blanket in your hand, and nothing on him."
        when { Toma puts the Blanket on Gotchii. Toma holds the Blanket. Gotchii is Asleep. Hat is not on Gotchii. Sock is not on Gotchii. }
        then { Toma does not hold the Blanket. Blanket is on Gotchii. Toma releases the Blanket. Blanket lands. }

    // ─── Tucked in: an end at each side, by a free hand ───
    Tucked has Refusal "That end is tucked in already."
    Tucking The Left End is an Action, has Text "Tuck in the left end of the blanket", has Words "tuck, tuck in, tuck left, tuck in left, tuck left end, tuck in left end, tuck blanket in left, tuck blanket in on left",
        has Telling "You draw the left end across the front of him and push it in under his chin.",
        has Refusal "The blanket has to be around him first, and one of your hands free."
        when { Toma tucks the Blanket at the Left. Blanket is on Gotchii. Toma has Free Hands at least 1. Gotchii is not Inside Out. Left End is not Tucked. }
        then { Left End is Tucked. }
    Tucking The Right End is an Action, has Text "Tuck in the right end of the blanket", has Words "tuck, tuck in, tuck right, tuck in right, tuck right end, tuck in right end, tuck blanket in right, tuck blanket in on right",
        has Telling "You draw the right end across the front of him and push it in under his chin.",
        has Refusal "The blanket has to be around him first, and one of your hands free."
        when { Toma tucks the Blanket at the Right. Blanket is on Gotchii. Toma has Free Hands at least 1. Gotchii is not Inside Out. Right End is not Tucked. }
        then { Right End is Tucked. }
    Tucked In All Around has Telling "He is tucked in. He sinks a little, and his lids go down halfway."
        when { Left End is Tucked. Right End is Tucked. Blanket is on Gotchii. }
        then { Gotchii is Tucked In. }
    // An end that is out, and he is not tucked in any more.
    Left End Out
        when { Gotchii is Tucked In. Left End is not Tucked. }
        then { Gotchii is not Tucked In. }
    Right End Out
        when { Gotchii is Tucked In. Right End is not Tucked. }
        then { Gotchii is not Tucked In. }
    // It is taken off him, he is lifted out of it, he turns, or Toma takes him to another place.
    Uncovered
        when { Blanket is not on Gotchii. }
        then { Left End is not Tucked. Right End is not Tucked. }
    Lifted Out
        when { Gotchii is Held. }
        then { Left End is not Tucked. Right End is not Tucked. }
    Shaken Off has Telling "The blanket slides off him."
        when { Gotchii flips. Blanket is on Gotchii. }
        then { Blanket is not on Gotchii. }
    Blanket Left Behind has Telling "The blanket stays where he sat."
        when { Toma goes to Something. Blanket is on Gotchii. }
        then { Blanket is not on Gotchii. }
    // While no story is loaded, tucked in he rests a little, awake too.
    Dozing
        when { A Moment passes. Gotchii is Tucked In. }
        then { Gotchii loses Fatigue 0.03125. }

    // ─── The lamp on the nightstand ───
    Nightstand Lamp is at the Bed, is Lit,
        has Text "the lamp on the nightstand",
        has Words "bedside lamp, night lamp, nightlight, lamp by the bed, nightstand",
        has Description "A small lamp with a red cloth shade, on the nightstand beside the pillow. It is within reach from the bed.",
        has Refusal "It stays on the nightstand."
    By The Nightlight has Telling "The small lamp on the nightstand is lit."
        when { Toma looks around. Toma is at the Bed. Nightstand Lamp is On. }
    Nightlight Seen Lit has Telling "It is lit."
        when { Toma looks at the Nightstand Lamp. Nightstand Lamp is On. }
    Nightlight Seen Out has Telling "It is out."
        when { Toma looks at the Nightstand Lamp. Nightstand Lamp is Off. }
    Putting The Nightlight Out is an Action, has Text "Put the lamp on the nightstand out", has Words "turn off, turn … off, switch off, switch … off, put out, put … out, touch, poke",
        has Telling "Click. The lamp on the nightstand is out.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes the Nightstand Lamp. Toma has Free Hands at least 1. Nightstand Lamp is On. }
        then { Nightstand Lamp is Off. }
    Putting The Nightlight On is an Action, has Text "Put the lamp on the nightstand on", has Words "turn on, turn … on, switch on, switch … on, light, touch, poke",
        has Telling "Click. The lamp on the nightstand is lit.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes the Nightstand Lamp. Toma has Free Hands at least 1. Nightstand Lamp is Off. }
        then { Nightstand Lamp is On. }

    // ─── What keeps him company: laid beside him, until it is taken or he is somewhere else ───
    Bottle is a Prop, is on the Bed,
        has Text "the hot-water bottle",
        has Words "hot water bottle, water bottle, rubber bottle",
        has Description "Your own hot-water bottle, dark red rubber with ribs, for the bad nights. It is still hot, and it gurgles.",
        has Refusal "It stays with him."
    Rabbit is a Prop, is on the Bed,
        has Text "the plush rabbit",
        has Words "plush, toy rabbit, bunny",
        has Description "An old plush rabbit with one ear left and a blue patch on its side. One eye is a button, the other a different button.",
        has Refusal "It stays with him."
    Laying The Bottle Beside Him is an Action, has Text "Put the hot-water bottle beside Gotchii", has Words "put, lay, warm",
        has Telling "You push the bottle up against him. He goes a little flat on that side, and pink.",
        has Refusal "You need the hot-water bottle in your hand."
        when { Toma puts the Bottle at Gotchii. Toma holds the Bottle. }
        then { Toma does not hold the Bottle. Bottle is at Gotchii. Toma releases the Bottle. Bottle lands. }
    Sitting The Rabbit Beside Him is an Action, has Text "Put the plush rabbit beside Gotchii", has Words "put, sit",
        has Telling "You sit the rabbit down beside him. He looks at it, then leans on it.",
        has Refusal "You need the plush rabbit in your hand."
        when { Toma puts the Rabbit at Gotchii. Toma holds the Rabbit. }
        then { Toma does not hold the Rabbit. Rabbit is at Gotchii. Toma releases the Rabbit. Rabbit lands. }
    Bottle Seen Beside Him has Telling "It lies against Gotchii."
        when { Toma looks at the Bottle. Bottle is at Gotchii. }
    Rabbit Seen Beside Him has Telling "It sits beside Gotchii."
        when { Toma looks at the Rabbit. Rabbit is at Gotchii. }
    Seen Warm has Telling "He is warm and pink."
        when { Toma looks at Gotchii. Gotchii is Warm. }
    Warming Up
        when { Bottle is at Gotchii. }
        then { Gotchii is Warm. }
    Cooling Down
        when { Gotchii is Warm. Bottle is not at Gotchii. }
        then { Gotchii is not Warm. }
    Bottle Left Behind
        when { Toma goes to Something. Bottle is at Gotchii. }
        then { Bottle is not at Gotchii. }
    Rabbit Left Behind
        when { Toma goes to Something. Rabbit is at Gotchii. }
        then { Rabbit is not at Gotchii. }

    // ─── The pillow: too large to carry about in text, but he can sit on it ───
    Pillow is on the Bed, is a Prop,
        has Text "the pillow",
        has Words "cushion",
        has Description "A small striped pillow with a hollow in the middle, just his size."
    Putting Him On The Pillow is an Action, has Text "Put Gotchii on the pillow", has Words "put, sit, lay",
        has Telling "You lift him onto the pillow. He sinks in and lets out a long breath.",
        has Refusal "The pillow has to lie there, flat, without him on it, and one of your hands has to be free."
        when { Toma puts Gotchii on the Pillow. Gotchii is not Held. Gotchii is not on the Pillow. Pillow is not Standing. Toma does not hold the Pillow. Toma has Free Hands at least 1. }
        then { Gotchii is on the Pillow. }
    Taking Him Off The Pillow is an Action, has Text "Take Gotchii off the pillow", has Words "take … off the pillow, lift … off the pillow, take … off, lift … off, lift",
        has Telling "You lift him off the pillow, back into the hollow of the duvet.",
        has Refusal "He has to be on the pillow for that, and one of your hands free."
        when { Toma lifts Gotchii. Gotchii is on the Pillow. Toma has Free Hands at least 1. }
        then { Gotchii is not on the Pillow. }
    Seen On The Pillow has Telling "He sits on the pillow, sunk in up to the middle."
        when { Toma looks at Gotchii. Gotchii is on the Pillow. }
    Off The Pillow
        when { Toma goes to Something. Gotchii is on the Pillow. }
        then { Gotchii is not on the Pillow. }
    // Up on its long edge it is a wall: against him he leans on it, and with the blanket over both it is a fort.
    Standing The Pillow is an Action, has Text "Stand the pillow up", has Words "stand, stand up, raise",
        has Telling "You stand the pillow up on its long edge. It is a wall now.",
        has Refusal "Nothing can be on it or under it for that, and one of your hands has to be free."
        when { Toma stands the Pillow. Pillow is not Standing. Gotchii is not on the Pillow. Musicbox is not under the Pillow. Toma has Free Hands at least 1. }
        then { Pillow is Standing. }
    Laying The Pillow Flat is an Action, has Text "Lay the pillow flat", has Words "lay, lay down, flatten",
        has Telling "You tip the pillow over. It lies flat again.",
        has Refusal "It has to stand for that, and one of your hands has to be free."
        when { Toma lays the Pillow. Pillow is Standing. Toma has Free Hands at least 1. }
        then { Pillow is not Standing. Pillow is not at Gotchii. }
    Standing It Against Him is an Action, has Text "Stand the pillow against Gotchii", has Words "put, stand, lean",
        has Telling "You stand the pillow right against him. He leans on it.",
        has Refusal "You need the pillow in your hand, up on its edge."
        when { Toma puts the Pillow at Gotchii. Toma holds the Pillow. Pillow is Standing. }
        then { Toma does not hold the Pillow. Pillow is at Gotchii. Toma releases the Pillow. Pillow lands. }
    Pillow Seen Standing has Telling "It stands on its long edge."
        when { Toma looks at the Pillow. Pillow is Standing. Pillow is not at Gotchii. }
    Pillow Seen Against Him has Telling "It stands on its long edge, right against Gotchii."
        when { Toma looks at the Pillow. Pillow is Standing. Pillow is at Gotchii. }
    Pillow Left Behind
        when { Toma goes to Something. Pillow is at Gotchii. }
        then { Pillow is not at Gotchii. }
    Fort Built has Telling "The blanket hangs from him to the pillow. It is a fort now, and he is in it."
        when { Blanket is on Gotchii. Pillow is at Gotchii. Left End is not Tucked. Right End is not Tucked. }
        then { Fort is Standing. }
    Fort Without Its Roof
        when { Fort is Standing. Blanket is not on Gotchii. }
        then { Fort is not Standing. }
    Fort Without Its Wall
        when { Fort is Standing. Pillow is not at Gotchii. }
        then { Fort is not Standing. }
    // An end that is tucked in under his chin does not reach the pillow.
    Fort Tucked Left
        when { Fort is Standing. Left End is Tucked. }
        then { Fort is not Standing. }
    Fort Tucked Right
        when { Fort is Standing. Right End is Tucked. }
        then { Fort is not Standing. }
    Seen In The Fort has Telling "He is in a fort: the blanket over him, the pillow for a wall."
        when { Toma looks at Gotchii. Fort is Standing. }

    // ─── The music box: wound, it plays while Toma does three more things. Running: the 3D has its spring go down by the second, and says when it is down. ───
    Musicbox is a Prop, is on the Bed,
        has Text "the music box",
        has Words "musicbox, box, lullaby",
        has Description "A small wooden box without its lid: a brass drum, a comb of steel, a crank. It knows one lullaby.",
        has Refusal "It stays where it is."
    Winding is an Action, has Text "Wind the music box", has Words "wind, wind up, turn, crank, play",
        has Telling "The ratchet clicks. The lullaby begins, thin and clear, and he listens.",
        has Refusal "Winding takes a free hand."
        when { Toma winds the Musicbox. Toma has Free Hands at least 1. }
        // What Toma does counts from here on, this winding too.
        then { Musicbox is Wound. Musicbox is On. Musicbox is not Running. Musicbox has Tunes 4. }
    Wound has Refusal "It is silent. Wind it first."
    Letting It Play is an Action, has Text "Let the music box play on", has Words "start, let go, turn on, turn … on, switch on, touch",
        has Telling "You let go of the crank. The tune goes on where it was.",
        has Refusal "It is silent. Wind it first."
        when { Toma pokes the Musicbox. Musicbox is Wound. Musicbox is Off. }
        then { Musicbox is On. }
    Stopping The Tune is an Action, has Text "Stop the music box", has Words "stop, hold, turn off, turn … off, switch off, touch",
        has Telling "A finger on the crank. The tune stops in the middle of a bar.",
        has Refusal "It is silent. Wind it first."
        when { Toma pokes the Musicbox. Musicbox is On. }
        then { Musicbox is Off. Musicbox is not Running. }
    Lulled
        when { Toma acts. Musicbox is On. Musicbox is not Running. }
        then { Musicbox has Tunes 1 less. Gotchii loses Fatigue 0.03. }
    Run Down has Telling "The lullaby gets slower, and slower, and stops before its last note."
        when { Musicbox has Tunes less than 1. Musicbox is Wound. Musicbox is not Running. }
        then { Musicbox is Off. Musicbox is not Wound. }
    Lullaby Heard has Telling "The music box is playing."
        when { Toma looks around. Musicbox is On. }
    Musicbox Seen Playing has Telling "Its drum turns, and it plays."
        when { Toma looks at the Musicbox. Musicbox is On. }
    Musicbox Seen Stopped has Telling "It is wound, and waits."
        when { Toma looks at the Musicbox. Musicbox is Off. Musicbox is Wound. }

    // ─── The flashlight ───
    Flashlight is a Prop, is on the Bed,
        has Text "the flashlight",
        has Words "torch, light",
        has Description "A red tin flashlight with a cream-coloured head. The switch is stiff.",
        has Refusal "It stays where it is."
    Lighting The Flashlight is an Action, has Text "Turn the flashlight on", has Words "turn on, turn … on, switch on, switch … on, light, press",
        has Telling "Click. A round of yellow light jumps onto the wall. He squints at it.",
        has Refusal "Take it in your hand first."
        when { Toma pokes the Flashlight. Toma holds the Flashlight. Flashlight is Off. }
        then { Flashlight is On. }
    Dousing The Flashlight is an Action, has Text "Turn the flashlight off", has Words "turn off, turn … off, switch off, switch … off, put out, press",
        has Telling "Click. The flashlight is out.",
        has Refusal "Take it in your hand first."
        when { Toma pokes the Flashlight. Toma holds the Flashlight. Flashlight is On. }
        then { Flashlight is Off. }
    Flashlight Seen Lit has Telling "It is on."
        when { Toma looks at the Flashlight. Flashlight is On. }
}

Bed World In French {
    Blanket has Text "la couverture",
        has Words "couverture de laine",
        has Description "Une petite couverture de laine à carreaux verts, toute pelucheuse, pliée en trois. Elle est sur ce lit depuis plus longtemps que Gotchii.",
        has Refusal "La couverture reste autour de lui."
    Blanket Seen On Him has Telling "Elle est autour de Gotchii."
    Blanket Seen Tucked has Telling "Elle est autour de Gotchii, les deux bouts bordés sous son menton."
    Seen Covered has Telling "La couverture est autour de lui."
    Seen Tucked In has Telling "Il est bordé jusqu'au menton, et cligne lentement des yeux."
    Covering has Text "Mettre la couverture autour de Gotchii", has Words "mettre, mets, poser, pose, couvrir, couvre, envelopper, enveloppe",
        has Telling "Tu poses la couverture sur sa tête et le long de son dos. Il n'y a que son visage qui dépasse.",
        has Refusal "Il te faut la couverture en main, et rien sur lui."
    Covering The Ball has Text "Mettre la couverture sur Gotchii", has Words "mettre, mets, poser, pose, couvrir, couvre, envelopper, enveloppe",
        has Telling "Tu étends la couverture sur lui tout entier. Elle monte et descend, lentement.",
        has Refusal "Il te faut la couverture en main, et rien sur lui."
    Tucked has Refusal "Ce bout-là est déjà bordé."
    Tucking The Left End has Text "Border le bout gauche de la couverture", has Words "border, borde, border à gauche, borde à gauche, border le bout gauche, borde le bout gauche, border la couverture à gauche, borde la couverture à gauche",
        has Telling "Tu ramènes le bout gauche devant lui et tu le glisses sous son menton.",
        has Refusal "Il faut d'abord que la couverture soit autour de lui, et qu'une de tes mains soit libre."
    Tucking The Right End has Text "Border le bout droit de la couverture", has Words "border, borde, border à droite, borde à droite, border le bout droit, borde le bout droit, border la couverture à droite, borde la couverture à droite",
        has Telling "Tu ramènes le bout droit devant lui et tu le glisses sous son menton.",
        has Refusal "Il faut d'abord que la couverture soit autour de lui, et qu'une de tes mains soit libre."
    Tucked In All Around has Telling "Il est bien bordé. Il s'enfonce un peu, et ses paupières descendent à moitié."
    Shaken Off has Telling "La couverture glisse et tombe à côté de lui."
    Blanket Left Behind has Telling "La couverture reste là où il était assis."

    Nightstand Lamp has Text "la lampe de chevet",
        has Words "chevet, lampe de la table de nuit, table de nuit, veilleuse",
        has Description "Une petite lampe à l'abat-jour de tissu rouge, sur la table de nuit, à côté de l'oreiller. On l'atteint depuis le lit.",
        has Refusal "Elle reste sur la table de nuit."
    By The Nightlight has Telling "La petite lampe de chevet est allumée."
    Nightlight Seen Lit has Telling "Elle est allumée."
    Nightlight Seen Out has Telling "Elle est éteinte."
    Putting The Nightlight Out has Text "Éteindre la lampe de chevet", has Words "éteindre, éteins, toucher, touche",
        has Telling "Clic. La lampe de chevet est éteinte.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Putting The Nightlight On has Text "Allumer la lampe de chevet", has Words "allumer, allume, toucher, touche",
        has Telling "Clic. La lampe de chevet est allumée.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."

    Bottle has Text "la bouillotte",
        has Words "bouillotte rouge",
        has Description "Ta propre bouillotte, en caoutchouc rouge foncé à côtes, pour les mauvaises nuits. Elle est encore chaude, et elle glougloute.",
        has Refusal "Elle reste avec lui."
    Rabbit has Text "le lapin en peluche",
        has Words "peluche, lapin",
        has Description "Un vieux lapin en peluche à qui il reste une oreille, avec une pièce bleue sur le flanc. Un œil est un bouton, l'autre un autre bouton.",
        has Refusal "Il reste avec lui."
    Laying The Bottle Beside Him has Text "Mettre la bouillotte contre Gotchii", has Words "mettre, mets, poser, pose, réchauffer, réchauffe",
        has Telling "Tu pousses la bouillotte contre lui. Il s'aplatit un peu de ce côté, et rosit.",
        has Refusal "Il te faut la bouillotte en main."
    Sitting The Rabbit Beside Him has Text "Mettre le lapin en peluche à côté de Gotchii", has Words "mettre, mets, asseoir, assieds, poser, pose",
        has Telling "Tu assieds le lapin à côté de lui. Il le regarde, puis s'appuie dessus.",
        has Refusal "Il te faut le lapin en peluche en main."
    Bottle Seen Beside Him has Telling "Elle est contre Gotchii."
    Rabbit Seen Beside Him has Telling "Il est assis à côté de Gotchii."
    Seen Warm has Telling "Il est tout chaud, tout rose."

    Pillow has Text "l'oreiller",
        has Words "oreiller, coussin",
        has Description "Un petit oreiller rayé avec un creux au milieu, juste à sa taille."
    Putting Him On The Pillow has Text "Mettre Gotchii sur l'oreiller", has Words "mettre, mets, asseoir, assieds, poser, pose",
        has Telling "Tu le soulèves et tu le poses sur l'oreiller. Il s'y enfonce avec un long soupir.",
        has Refusal "Il faut que l'oreiller soit posé là, à plat, sans lui dessus, et qu'une de tes mains soit libre."
    Taking Him Off The Pillow has Text "Enlever Gotchii de l'oreiller", has Words "enlever … de l'oreiller, enlève … de l'oreiller, descendre … de l'oreiller, descends … de l'oreiller, enlever, enlève, soulever, soulève, descendre, descends",
        has Telling "Tu l'enlèves de l'oreiller et tu le remets dans le creux de la couette.",
        has Refusal "Il faut qu'il soit sur l'oreiller, et qu'une de tes mains soit libre."
    Seen On The Pillow has Telling "Il est assis sur l'oreiller, enfoncé jusqu'à la taille."
    Standing The Pillow has Text "Mettre l'oreiller debout", has Words "dresser, dresse, redresser, redresse, lever, lève",
        has Telling "Tu mets l'oreiller debout sur son long côté. C'est un mur, maintenant.",
        has Refusal "Rien ne doit être dessus ni dessous, et il te faut une main libre."
    Laying The Pillow Flat has Text "Mettre l'oreiller à plat", has Words "coucher, couche, aplatir, aplatis",
        has Telling "Tu fais basculer l'oreiller. Il est de nouveau à plat.",
        has Refusal "Il faut qu'il soit debout, et qu'une de tes mains soit libre."
    Standing It Against Him has Text "Mettre l'oreiller debout contre Gotchii", has Words "mettre, mets, poser, pose, appuyer, appuie",
        has Telling "Tu mets l'oreiller debout tout contre lui. Il s'y appuie.",
        has Refusal "Il te faut l'oreiller en main, debout sur son côté."
    Pillow Seen Standing has Telling "Il est debout sur son long côté."
    Pillow Seen Against Him has Telling "Il est debout sur son long côté, tout contre Gotchii."
    Fort Built has Telling "La couverture va de lui à l'oreiller. C'est un fort, maintenant, et il est dedans."
    Seen In The Fort has Telling "Il est dans un fort : la couverture par-dessus, l'oreiller comme mur."

    Musicbox has Text "la boîte à musique",
        has Words "boîte, berceuse",
        has Description "Une petite boîte en bois sans couvercle : un cylindre de laiton, un peigne d'acier, une manivelle. Elle connaît une seule berceuse.",
        has Refusal "Elle reste où elle est."
    Winding has Text "Remonter la boîte à musique", has Words "remonter, remonte, tourner, tourne, jouer, joue",
        has Telling "Le cliquet claque. La berceuse commence, grêle et claire, et il écoute.",
        has Refusal "Il faut une main libre pour la remonter."
    Stopping The Tune has Text "Arrêter la boîte à musique", has Words "arrêter, arrête, éteindre, éteins, toucher, touche",
        has Telling "Un doigt sur la manivelle. L'air s'arrête au milieu d'une mesure.",
        has Refusal "Elle se tait. Remonte-la d'abord."
    Wound has Refusal "Elle se tait. Remonte-la d'abord."
    Letting It Play has Text "Laisser jouer la boîte à musique", has Words "laisser jouer, laisse jouer, relancer, relance, toucher, touche",
        has Telling "Tu lâches la manivelle. L'air reprend où il en était.",
        has Refusal "Elle se tait. Remonte-la d'abord."
    Run Down has Telling "La berceuse ralentit, ralentit encore, et s'arrête avant sa dernière note."
    Lullaby Heard has Telling "La boîte à musique joue."
    Musicbox Seen Playing has Telling "Son cylindre tourne, et elle joue."
    Musicbox Seen Stopped has Telling "Elle est remontée, et attend."

    Flashlight has Text "la lampe de poche",
        has Words "torche",
        has Description "Une lampe de poche en fer-blanc rouge, à la tête crème. Son bouton est dur.",
        has Refusal "Elle reste où elle est."
    Lighting The Flashlight has Text "Allumer la lampe de poche", has Words "allumer, allume",
        has Telling "Clic. Un rond de lumière jaune saute sur le mur. Il plisse les yeux.",
        has Refusal "Prends-la d'abord en main."
    Dousing The Flashlight has Text "Éteindre la lampe de poche", has Words "éteindre, éteins",
        has Telling "Clic. La lampe de poche est éteinte.",
        has Refusal "Prends-la d'abord en main."
    Flashlight Seen Lit has Telling "Elle est allumée."
}
Bed World In French speaks "fr".
