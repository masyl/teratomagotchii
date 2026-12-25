// The photos of the instant camera, as text alone (docs/VIEWS.md part 10). There are twelve sheets in it. A photo is somewhere once it was taken, and nowhere before, nor a Prop: the code says so (src/game/photos.js).
Photos World {
    Photo One is a Snapshot,
        has Text "the first photo",
        has Words "first photo, first picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Two is a Snapshot,
        has Text "the second photo",
        has Words "second photo, second picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Three is a Snapshot,
        has Text "the third photo",
        has Words "third photo, third picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Four is a Snapshot,
        has Text "the fourth photo",
        has Words "fourth photo, fourth picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Five is a Snapshot,
        has Text "the fifth photo",
        has Words "fifth photo, fifth picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Six is a Snapshot,
        has Text "the sixth photo",
        has Words "sixth photo, sixth picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Seven is a Snapshot,
        has Text "the seventh photo",
        has Words "seventh photo, seventh picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Eight is a Snapshot,
        has Text "the eighth photo",
        has Words "eighth photo, eighth picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Nine is a Snapshot,
        has Text "the ninth photo",
        has Words "ninth photo, ninth picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Ten is a Snapshot,
        has Text "the tenth photo",
        has Words "tenth photo, tenth picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Eleven is a Snapshot,
        has Text "the eleventh photo",
        has Words "eleventh photo, eleventh picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."
    Photo Twelve is a Snapshot,
        has Text "the twelfth photo",
        has Words "twelfth photo, twelfth picture",
        has Description "An instant photo on stiff paper. Gotchii is on it, surprised by the flash.",
        has Refusal "There is no such photo."

    Taking A Picture is an Action, has Text "Take a picture of Gotchii", has Words "take a picture, take photo, photograph, shoot, press",
        has Telling "Click, and a flash. He blinks. A photo slides out at the top, still grey.",
        has Refusal "You need the instant camera in your hand, with film in it. When all twelve photos are taken, tear one up first."
        when { Toma pokes the Camera. Toma holds the Camera. Camera is not Empty. }
    Shaking The Photo is an Action, has Text "Shake …", has Words "shake, wave",
        has Telling "You wave it about, and out of the grey he comes: first the eyes, then the rest.",
        has Refusal "Take it in your hand first."
        when { Toma shakes Something. It is a Snapshot. Toma holds It. It is not Developed. }
        then { It is Developed. }
    Tearing is an Action, has Text "Tear up …", has Words "tear, tear up, rip, rip up, throw away",
        has Telling "Riiip. It is gone, and the camera has one more sheet of film.",
        has Refusal "Take it in your hand first."
        when { Toma tears Something. It is a Snapshot. Toma holds It. }
    Photo One Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo One. Photo One is not Developed. }
    Photo Two Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Two. Photo Two is not Developed. }
    Photo Three Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Three. Photo Three is not Developed. }
    Photo Four Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Four. Photo Four is not Developed. }
    Photo Five Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Five. Photo Five is not Developed. }
    Photo Six Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Six. Photo Six is not Developed. }
    Photo Seven Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Seven. Photo Seven is not Developed. }
    Photo Eight Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Eight. Photo Eight is not Developed. }
    Photo Nine Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Nine. Photo Nine is not Developed. }
    Photo Ten Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Ten. Photo Ten is not Developed. }
    Photo Eleven Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Eleven. Photo Eleven is not Developed. }
    Photo Twelve Seen Grey has Telling "It is still grey. Give it a moment, or a shake."
        when { Toma looks at Photo Twelve. Photo Twelve is not Developed. }
}

Photos World In French {
    Photo One has Text "la première photo",
        has Words "première photo, première image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Two has Text "la deuxième photo",
        has Words "deuxième photo, deuxième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Three has Text "la troisième photo",
        has Words "troisième photo, troisième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Four has Text "la quatrième photo",
        has Words "quatrième photo, quatrième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Five has Text "la cinquième photo",
        has Words "cinquième photo, cinquième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Six has Text "la sixième photo",
        has Words "sixième photo, sixième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Seven has Text "la septième photo",
        has Words "septième photo, septième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Eight has Text "la huitième photo",
        has Words "huitième photo, huitième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Nine has Text "la neuvième photo",
        has Words "neuvième photo, neuvième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Ten has Text "la dixième photo",
        has Words "dixième photo, dixième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Eleven has Text "la onzième photo",
        has Words "onzième photo, onzième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."
    Photo Twelve has Text "la douzième photo",
        has Words "douzième photo, douzième image",
        has Description "Une photo instantanée, sur du papier raide. Gotchii est dessus, surpris par le flash.",
        has Refusal "Il n'y a pas de telle photo."

    Taking A Picture has Text "Prendre Gotchii en photo", has Words "photographier, photographie, prendre en photo, prends en photo, déclencher, déclenche",
        has Telling "Clic, et un flash. Il cligne des yeux. Une photo sort par le haut, encore toute grise.",
        has Refusal "Il te faut l'appareil photo en main, avec du papier dedans. Quand les douze photos sont prises, déchires-en une d'abord."
    Shaking The Photo has Text "Secouer …", has Words "secouer, secoue, agiter, agite",
        has Telling "Tu l'agites, et il sort du gris : d'abord les yeux, puis le reste.",
        has Refusal "Prends-la d'abord en main."
    Tearing has Text "Déchirer …", has Words "déchirer, déchire, jeter, jette",
        has Telling "Criiic. Elle n'est plus là, et l'appareil a une feuille de plus.",
        has Refusal "Prends-la d'abord en main."
    Photo One Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Two Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Three Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Four Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Five Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Six Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Seven Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Eight Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Nine Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Ten Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Eleven Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
    Photo Twelve Seen Grey has Telling "Elle est encore grise. Laisse-lui un moment, ou secoue-la."
}
Photos World In French speaks "fr".
