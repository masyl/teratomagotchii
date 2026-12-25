// The bed, as text alone (docs/VIEWS.md part 10): what lies on it for the night, and the lamp beside it.
// What is put on Gotchii lies at the place where he sits as well: the code says so with it. When Toma goes away it stays there.
Bed World {
    // Where each thing is at home on the bed.
    Blanket belongs at Bed Front Right.
    Nightstand Lamp belongs at Bed Far Right.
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
        has Refusal "You need the blanket in your hand."
        when { Toma puts the Blanket on Gotchii. Toma holds the Blanket. Gotchii is not Inside Out. }
        then { Toma does not hold the Blanket. Blanket is on Gotchii. Toma releases the Blanket. Blanket lands. }
    Covering The Ball is an Action, has Text "Put the blanket over Gotchii", has Words "put, cover, wrap, lay",
        has Telling "You spread the blanket over all of him. It goes up and down, slowly.",
        has Refusal "You need the blanket in your hand."
        when { Toma puts the Blanket on Gotchii. Toma holds the Blanket. Gotchii is Asleep. }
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
    // While no story is loaded, tucked in he gets tired more slowly than time goes by.
    Dozing
        when { A Moment passes. Gotchii is Tucked In. }
        then { Gotchii loses Fatigue 0.0625. }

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
        has Refusal "Il te faut la couverture en main."
    Covering The Ball has Text "Mettre la couverture sur Gotchii", has Words "mettre, mets, poser, pose, couvrir, couvre, envelopper, enveloppe",
        has Telling "Tu étends la couverture sur lui tout entier. Elle monte et descend, lentement.",
        has Refusal "Il te faut la couverture en main."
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
}
Bed World In French speaks "fr".
