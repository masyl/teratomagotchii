// What comes out of Toma's pocket for one job and goes back into it (docs/ARCHITECTURE.md part 9.12): the razor, the two creams, a water tattoo on its way onto Gotchii.
// They lie nowhere: one of them is in a hand or put away. What is done with them is the room's in 3D (his hair: src/game/hair.js; the tattoos: src/game/tattoos.js).
Kit World {
    Razor is a Tool,
        has Text "the electric razor",
        has Words "razor, shaver, clippers",
        has Description "An electric razor, teal, with a cream band. It hums, and in hair it hums higher."
    Cream is a Tool,
        has Text "the hair cream",
        has Words "hair cream, cream, tube",
        has Description "A tube with a pink end. A dab of it, rubbed in, and hair grows there."
    Remover is a Tool,
        has Text "the hair removal cream",
        has Words "hair removal cream, removal cream, remover",
        has Description "A tube like the other one. A dab of this, and nothing grows there again."
    Water Tattoo is a Tool,
        has Text "the water tattoo",
        has Words "tattoo, water tattoo",
        has Description "A square of paper with a picture the wrong way round. It goes on his skin, with a wet sponge."

    Putting Away is an Action, has Text "Put … away", has Words "put … away, put away, stow",
        has Telling "You put … back into your pocket.",
        has Refusal "You do not hold …."
        when { Toma stows Something. It is a Tool. Toma holds It. }
        then { Toma does not hold It. }
    Razor Put Away On The Way
        when { Toma goes to Something. Toma holds the Razor. }
        then { Toma does not hold the Razor. }
    Cream Put Away On The Way
        when { Toma goes to Something. Toma holds the Cream. }
        then { Toma does not hold the Cream. }
    Remover Put Away On The Way
        when { Toma goes to Something. Toma holds the Remover. }
        then { Toma does not hold the Remover. }
    Water Tattoo Put Away On The Way
        when { Toma goes to Something. Toma holds the Water Tattoo. }
        then { Toma does not hold the Water Tattoo. }
}
Kit World In French speaks "fr".
Kit World In French {
    Razor has Text "le rasoir électrique",
        has Words "rasoir, tondeuse",
        has Description "Un rasoir électrique bleu canard, avec une bande crème. Il ronronne, et dans les cheveux il ronronne plus haut."
    Cream has Text "la crème capillaire",
        has Words "crème, tube",
        has Description "Un tube au bout rose. On en met une noisette, on frotte, et des cheveux poussent là."
    Remover has Text "la crème dépilatoire",
        has Words "crème dépilatoire, dépilatoire",
        has Description "Un tube comme l'autre. Une noisette de celle-là, et plus rien ne repousse à cet endroit."
    Water Tattoo has Text "le tatouage à l'eau",
        has Words "tatouage, décalcomanie",
        has Description "Un carré de papier avec une image à l'envers. Il se pose sur sa peau, avec une éponge mouillée."
    Putting Away has Text "Ranger …", has Words "ranger, range",
        has Telling "Tu remets … dans ta poche.",
        has Refusal "Tu ne tiens pas …."
}
