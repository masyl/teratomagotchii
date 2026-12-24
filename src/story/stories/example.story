// A small example, for the desk: Toma talks himself into letting Gotchii rest.
Fever {
    Gotchii is Sick, has a Fever.

    Not Looking Good is a Line,
        has Text "Oh, you don't look so good…"
        when { Gotchii has a Fever. Gotchii does not need Rest. Gotchii is not Inside Out. Toma is at the Desk. }
        then { Toma says "You're burning up. You need rest, and no light." Gotchii needs Rest. }

    Lights Out is a Line,
        has Text "Come on. Lights out."
        when { Gotchii needs Rest. }
        then { Lamp is not Lit. Gotchii is Inside Out. Gotchii does not need Rest. Toma says "There. Sleep it off." }

    Warm Skin
        when { Toma strokes Gotchii. Gotchii has a Fever. }
        then { Toma says "You're so warm…" }
    Warm Skin has Limit 1.
}

Fever In French {
    Not Looking Good has Text "Oh, t'as pas l'air bien…"
        when { Gotchii has a Fever. Gotchii does not need Rest. Gotchii is not Inside Out. Toma is at the Desk. }
        then { Toma says "T'es brûlant. Il te faut du repos, et pas de lumière." Gotchii needs Rest. }

    Lights Out has Text "Allez. On éteint."
        when { Gotchii needs Rest. }
        then { Lamp is not Lit. Gotchii is Inside Out. Gotchii does not need Rest. Toma says "Voilà. Dors, ça va passer." }

    Warm Skin
        when { Toma strokes Gotchii. Gotchii has a Fever. }
        then { Toma says "T'es tout chaud…" }
}
Fever In French speaks "fr".
